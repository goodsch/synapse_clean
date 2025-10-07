"""
Neural middleware for API request processing.
Handles validation, rate limiting, performance monitoring, and error handling.
"""
import time
import json
import asyncio
from typing import Dict, Any, Optional, Callable, List
from datetime import datetime, timedelta
from fastapi import Request, Response, HTTPException
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.types import ASGIApp
import redis.asyncio as redis
from contextlib import asynccontextmanager
import logging
import traceback
from uuid import uuid4


# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class PerformanceMonitor:
    """Monitors API performance metrics."""
    
    def __init__(self):
        self.metrics: Dict[str, List[float]] = {}
        self.request_counts: Dict[str, int] = {}
        self.error_counts: Dict[str, int] = {}
    
    def record_request(self, endpoint: str, duration_ms: float, status_code: int):
        """Record request metrics."""
        if endpoint not in self.metrics:
            self.metrics[endpoint] = []
            self.request_counts[endpoint] = 0
            self.error_counts[endpoint] = 0
        
        self.metrics[endpoint].append(duration_ms)
        self.request_counts[endpoint] += 1
        
        if status_code >= 400:
            self.error_counts[endpoint] += 1
        
        # Keep only last 1000 measurements
        if len(self.metrics[endpoint]) > 1000:
            self.metrics[endpoint] = self.metrics[endpoint][-1000:]
    
    def get_stats(self, endpoint: str) -> Dict[str, Any]:
        """Get performance statistics for an endpoint."""
        if endpoint not in self.metrics:
            return {}
        
        durations = self.metrics[endpoint]
        if not durations:
            return {}
        
        return {
            "avg_response_time_ms": sum(durations) / len(durations),
            "min_response_time_ms": min(durations),
            "max_response_time_ms": max(durations),
            "total_requests": self.request_counts[endpoint],
            "error_count": self.error_counts[endpoint],
            "error_rate": self.error_counts[endpoint] / self.request_counts[endpoint],
            "last_updated": datetime.now().isoformat()
        }
    
    def get_all_stats(self) -> Dict[str, Dict[str, Any]]:
        """Get all performance statistics."""
        return {endpoint: self.get_stats(endpoint) for endpoint in self.metrics.keys()}


class RateLimiter:
    """Redis-based rate limiter with sliding window."""
    
    def __init__(self, redis_url: str = "redis://localhost:6379"):
        self.redis_url = redis_url
        self.redis_client: Optional[redis.Redis] = None
    
    async def connect(self):
        """Connect to Redis."""
        try:
            self.redis_client = redis.from_url(self.redis_url, decode_responses=True)
            await self.redis_client.ping()
            logger.info("Connected to Redis for rate limiting")
        except Exception as e:
            logger.warning(f"Failed to connect to Redis: {e}. Rate limiting disabled.")
            self.redis_client = None
    
    async def is_rate_limited(
        self, 
        key: str, 
        limit: int, 
        window_seconds: int = 3600
    ) -> tuple[bool, Dict[str, Any]]:
        """
        Check if a key is rate limited using sliding window.
        Returns (is_limited, info_dict)
        """
        if not self.redis_client:
            # If Redis is not available, allow all requests
            return False, {"requests_remaining": limit, "reset_time": time.time() + window_seconds}
        
        try:
            now = time.time()
            window_start = now - window_seconds
            
            # Use pipeline for atomic operations
            pipe = self.redis_client.pipeline()
            
            # Remove old entries
            await pipe.zremrangebyscore(key, 0, window_start)
            
            # Count current requests
            current_count = await pipe.zcard(key)
            
            if current_count >= limit:
                # Get the oldest entry to calculate reset time
                oldest_entries = await pipe.zrange(key, 0, 0, withscores=True)
                if oldest_entries:
                    reset_time = oldest_entries[0][1] + window_seconds
                else:
                    reset_time = now + window_seconds
                
                return True, {
                    "requests_remaining": 0,
                    "reset_time": reset_time,
                    "current_count": current_count
                }
            
            # Add current request
            await pipe.zadd(key, {str(uuid4()): now})
            await pipe.expire(key, window_seconds)
            await pipe.execute()
            
            return False, {
                "requests_remaining": limit - current_count - 1,
                "reset_time": now + window_seconds,
                "current_count": current_count + 1
            }
            
        except Exception as e:
            logger.error(f"Rate limiting error: {e}")
            # If Redis fails, allow request
            return False, {"requests_remaining": limit, "reset_time": time.time() + window_seconds}


class RequestValidator:
    """Validates API requests."""
    
    @staticmethod
    def validate_content_length(request: Request, max_length: int = 1024 * 1024):  # 1MB default
        """Validate request content length."""
        content_length = request.headers.get("content-length")
        if content_length and int(content_length) > max_length:
            raise HTTPException(
                status_code=413,
                detail=f"Request too large. Maximum size: {max_length} bytes"
            )
    
    @staticmethod
    def validate_content_type(request: Request, allowed_types: List[str]):
        """Validate request content type."""
        content_type = request.headers.get("content-type", "").split(";")[0]
        if content_type not in allowed_types:
            raise HTTPException(
                status_code=415,
                detail=f"Unsupported content type: {content_type}. Allowed: {allowed_types}"
            )
    
    @staticmethod
    async def validate_json_payload(request: Request) -> Dict[str, Any]:
        """Validate and parse JSON payload."""
        try:
            body = await request.body()
            if not body:
                raise HTTPException(status_code=400, detail="Empty request body")
            
            return json.loads(body)
        except json.JSONDecodeError as e:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid JSON payload: {str(e)}"
            )
        except Exception as e:
            raise HTTPException(
                status_code=400,
                detail=f"Failed to parse request: {str(e)}"
            )


class ErrorHandler:
    """Centralized error handling."""
    
    @staticmethod
    def format_error_response(
        error: Exception,
        request_id: str,
        status_code: int = 500
    ) -> JSONResponse:
        """Format error response consistently."""
        error_detail = {
            "error": {
                "code": error.__class__.__name__,
                "message": str(error),
                "request_id": request_id,
                "timestamp": datetime.now().isoformat()
            }
        }
        
        # Add stack trace in debug mode
        if logger.level <= logging.DEBUG:
            error_detail["error"]["traceback"] = traceback.format_exc()
        
        return JSONResponse(
            status_code=status_code,
            content=error_detail
        )
    
    @staticmethod
    def format_validation_error(
        errors: List[Dict[str, Any]],
        request_id: str
    ) -> JSONResponse:
        """Format validation error response."""
        return JSONResponse(
            status_code=422,
            content={
                "error": {
                    "code": "ValidationError",
                    "message": "Request validation failed",
                    "request_id": request_id,
                    "timestamp": datetime.now().isoformat(),
                    "validation_errors": errors
                }
            }
        )


class NeuralMiddleware(BaseHTTPMiddleware):
    """Main middleware for neural API processing."""
    
    def __init__(
        self,
        app: ASGIApp,
        redis_url: str = "redis://localhost:6379",
        rate_limits: Dict[str, Dict[str, int]] = None
    ):
        super().__init__(app)
        self.performance_monitor = PerformanceMonitor()
        self.rate_limiter = RateLimiter(redis_url)
        self.request_validator = RequestValidator()
        self.error_handler = ErrorHandler()
        
        # Default rate limits
        self.rate_limits = rate_limits or {
            "/process": {"limit": 100, "window": 3600},  # 100 requests per hour
            "/analyze": {"limit": 50, "window": 3600},   # 50 requests per hour
            "/search": {"limit": 200, "window": 3600},   # 200 requests per hour
            "/ingest": {"limit": 20, "window": 3600},    # 20 requests per hour
        }
        
        # Initialize rate limiter connection (deferred until first use)
        # Note: Connection will be established lazily on first request
        self._rate_limiter_connected = False
    
    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        """Process HTTP request through middleware pipeline."""
        request_id = str(uuid4())
        request.state.request_id = request_id
        start_time = time.time()
        
        try:
            # Pre-processing validation
            await self._validate_request(request)
            
            # Rate limiting check
            await self._check_rate_limit(request)
            
            # Process request
            response = await call_next(request)
            
            # Post-processing
            duration_ms = (time.time() - start_time) * 1000
            self.performance_monitor.record_request(
                str(request.url.path),
                duration_ms,
                response.status_code
            )
            
            # Add response headers
            response.headers["X-Request-ID"] = request_id
            response.headers["X-Response-Time"] = f"{duration_ms:.2f}ms"
            
            return response
            
        except HTTPException as e:
            duration_ms = (time.time() - start_time) * 1000
            self.performance_monitor.record_request(
                str(request.url.path),
                duration_ms,
                e.status_code
            )
            
            return self.error_handler.format_error_response(e, request_id, e.status_code)
            
        except Exception as e:
            duration_ms = (time.time() - start_time) * 1000
            self.performance_monitor.record_request(
                str(request.url.path),
                duration_ms,
                500
            )
            
            logger.error(f"Unhandled error in request {request_id}: {e}")
            return self.error_handler.format_error_response(e, request_id, 500)
    
    async def _validate_request(self, request: Request):
        """Validate incoming request."""
        # Check content length
        self.request_validator.validate_content_length(request, max_length=10 * 1024 * 1024)  # 10MB
        
        # Check content type for POST/PUT requests
        if request.method in ["POST", "PUT", "PATCH"]:
            allowed_types = ["application/json", "multipart/form-data"]
            if request.headers.get("content-type", "").split(";")[0] not in allowed_types:
                # Only validate if content-type is specified
                content_type = request.headers.get("content-type")
                if content_type:
                    self.request_validator.validate_content_type(request, allowed_types)
    
    async def _check_rate_limit(self, request: Request):
        """Check rate limiting for the request."""
        path = str(request.url.path)
        
        # Find matching rate limit rule
        rate_limit_config = None
        for pattern, config in self.rate_limits.items():
            if path.startswith(pattern):
                rate_limit_config = config
                break
        
        if not rate_limit_config:
            return  # No rate limiting for this endpoint
        
        # Generate rate limit key (could be based on IP, user ID, API key, etc.)
        client_ip = request.client.host if request.client else "unknown"
        rate_limit_key = f"rate_limit:{path}:{client_ip}"
        
        is_limited, info = await self.rate_limiter.is_rate_limited(
            rate_limit_key,
            rate_limit_config["limit"],
            rate_limit_config["window"]
        )
        
        if is_limited:
            raise HTTPException(
                status_code=429,
                detail="Rate limit exceeded",
                headers={
                    "X-RateLimit-Limit": str(rate_limit_config["limit"]),
                    "X-RateLimit-Remaining": "0",
                    "X-RateLimit-Reset": str(int(info["reset_time"])),
                }
            )
        else:
            # Add rate limit headers to successful requests
            request.state.rate_limit_info = info


# Utility functions for middleware integration
@asynccontextmanager
async def neural_middleware_lifespan(app):
    """Lifespan context manager for middleware."""
    # Startup
    logger.info("Starting neural middleware")
    yield
    # Shutdown
    logger.info("Shutting down neural middleware")


def create_middleware_stack(
    app: ASGIApp,
    redis_url: str = "redis://localhost:6379",
    custom_rate_limits: Optional[Dict[str, Dict[str, int]]] = None
) -> NeuralMiddleware:
    """Create configured middleware stack."""
    return NeuralMiddleware(
        app=app,
        redis_url=redis_url,
        rate_limits=custom_rate_limits
    )