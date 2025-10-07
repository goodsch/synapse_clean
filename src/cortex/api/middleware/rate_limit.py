"""
FastAPI Rate Limiting Middleware

Provides request rate limiting middleware for API endpoints.
Supports per-IP, per-user, per-endpoint, and per-token rate limits.
"""

from typing import Optional, Callable
import logging

from fastapi import Request, Response, HTTPException, status
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.types import ASGIApp

from src.cortex.core.rate_limiter import (
    RateLimiter,
    RateLimitConfig,
    get_rate_limiter,
    get_rate_limit_config,
)


logger = logging.getLogger(__name__)


class RateLimitMiddleware(BaseHTTPMiddleware):
    """
    Rate limiting middleware for FastAPI.

    Checks rate limits before processing requests and adds
    rate limit headers to all responses.
    """

    def __init__(
        self,
        app: ASGIApp,
        limiter: Optional[RateLimiter] = None,
        enabled: bool = True,
    ):
        """
        Initialize rate limit middleware.

        Args:
            app: ASGI application
            limiter: Optional RateLimiter instance
            enabled: Whether rate limiting is enabled
        """
        super().__init__(app)
        self.limiter = limiter
        self.enabled = enabled

    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        """
        Process request with rate limiting.

        Args:
            request: FastAPI request
            call_next: Next middleware/handler

        Returns:
            Response with rate limit headers
        """
        # Skip if disabled
        if not self.enabled:
            return await call_next(request)

        # Skip health checks and docs
        if request.url.path in ["/health", "/docs", "/redoc", "/openapi.json"]:
            return await call_next(request)

        # Get limiter instance
        if self.limiter is None:
            self.limiter = await get_rate_limiter()

        # Determine identifier and scope
        identifier = self._get_identifier(request)
        scope = self._get_scope(request)

        # Get rate limit config for this scope
        try:
            config = get_rate_limit_config(scope)
        except KeyError:
            # No specific limit for this scope, use default
            config = get_rate_limit_config("api:default")

        # Check rate limit
        result = await self.limiter.check_limit(
            identifier=identifier,
            config=config,
            scope=scope,
        )

        # Block if rate limit exceeded
        if not result.allowed:
            logger.warning(
                f"Rate limit exceeded for {identifier} on {scope} "
                f"(retry after {result.retry_after}s)"
            )

            return JSONResponse(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                content={
                    "error": "rate_limit_exceeded",
                    "message": "Too many requests. Please try again later.",
                    "retry_after": result.retry_after,
                },
                headers=result.headers,
            )

        # Process request
        response = await call_next(request)

        # Add rate limit headers to response
        for header, value in result.headers.items():
            response.headers[header] = value

        return response

    def _get_identifier(self, request: Request) -> str:
        """
        Get unique identifier for rate limiting.

        Priority:
        1. API token (if present)
        2. User ID (if authenticated)
        3. Client IP address

        Args:
            request: FastAPI request

        Returns:
            Unique identifier string
        """
        # Check for API token in header
        api_token = request.headers.get("X-API-Key") or request.headers.get("Authorization")
        if api_token:
            # Use token hash for identifier
            return f"token:{hash(api_token) % 10**8}"

        # Check for authenticated user
        user = getattr(request.state, "user", None)
        if user:
            user_id = getattr(user, "id", None)
            if user_id:
                return f"user:{user_id}"

        # Fall back to IP address
        client_host = request.client.host if request.client else "unknown"

        # Check for proxy headers
        forwarded_for = request.headers.get("X-Forwarded-For")
        if forwarded_for:
            client_host = forwarded_for.split(",")[0].strip()

        return f"ip:{client_host}"

    def _get_scope(self, request: Request) -> str:
        """
        Determine rate limit scope from request.

        Maps endpoints to specific rate limit configurations.

        Args:
            request: FastAPI request

        Returns:
            Scope string for rate limit config lookup
        """
        path = request.url.path

        # Karakeep endpoints
        if path.startswith("/api/karakeep"):
            if "/sync" in path:
                return "api:karakeep:sync"
            elif "/search" in path:
                return "api:karakeep:search"
            elif "/ingest" in path:
                return "api:karakeep:ingest"
            elif "/bookmarks" in path:
                return "api:karakeep:list"
            else:
                return "api:karakeep:list"

        # Ingestion endpoints
        if path.startswith("/api/ingest"):
            return "ingestion:default"

        # Default API limit
        return "api:default"


# ==================== Endpoint-Specific Rate Limit Decorator ====================

def rate_limit(
    limit_key: str,
    identifier_func: Optional[Callable[[Request], str]] = None,
):
    """
    Decorator for endpoint-specific rate limiting.

    Args:
        limit_key: Rate limit configuration key
        identifier_func: Optional custom identifier function

    Returns:
        Decorator function

    Example:
        @router.post("/sync")
        @rate_limit("api:karakeep:sync")
        async def sync_bookmarks():
            ...
    """
    def decorator(func: Callable):
        async def wrapper(request: Request, *args, **kwargs):
            # Get limiter
            limiter = await get_rate_limiter()

            # Get identifier
            if identifier_func:
                identifier = identifier_func(request)
            else:
                # Default: IP address
                client_host = request.client.host if request.client else "unknown"
                identifier = f"ip:{client_host}"

            # Get config
            config = get_rate_limit_config(limit_key)

            # Check limit
            result = await limiter.check_limit(
                identifier=identifier,
                config=config,
                scope=limit_key,
            )

            # Block if exceeded
            if not result.allowed:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail={
                        "error": "rate_limit_exceeded",
                        "message": "Too many requests. Please try again later.",
                        "retry_after": result.retry_after,
                    },
                    headers=result.headers,
                )

            # Execute function
            response = await func(request, *args, **kwargs)

            # Add headers if response supports it
            if hasattr(response, "headers"):
                for header, value in result.headers.items():
                    response.headers[header] = value

            return response

        return wrapper
    return decorator
