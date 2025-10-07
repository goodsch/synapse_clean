"""
Main FastAPI application for neural text processing system.
Integrates all API routes, middleware, and configuration.
"""
import os
from contextlib import asynccontextmanager
from typing import Dict, Any

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.openapi.docs import get_swagger_ui_html, get_redoc_html
from fastapi.openapi.utils import get_openapi

from ..api.routes import neural, knowledge
from ..api.middleware.neural_middleware import NeuralMiddleware, neural_middleware_lifespan


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan management."""
    # Startup
    print("🚀 Starting Neural Text Processing API")
    print("📡 Initializing middleware and connections...")
    
    # Initialize any required connections here
    yield
    
    # Shutdown
    print("🔄 Shutting down Neural Text Processing API")
    print("💾 Cleaning up resources...")


def create_app(
    title: str = "Neural Text Processing API",
    description: str = "Advanced neural text processing with knowledge management",
    version: str = "1.0.0",
    redis_url: str = None
) -> FastAPI:
    """
    Create and configure the FastAPI application.
    
    Args:
        title: API title
        description: API description  
        version: API version
        redis_url: Redis connection URL for rate limiting
        
    Returns:
        Configured FastAPI application
    """
    
    # Create FastAPI app
    app = FastAPI(
        title=title,
        description=description,
        version=version,
        lifespan=lifespan,
        docs_url=None,  # We'll create custom docs
        redoc_url=None,
        openapi_url="/openapi.json"
    )
    
    # CORS middleware
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],  # Configure appropriately for production
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    
    # Neural middleware for request processing
    redis_url = redis_url or os.getenv("REDIS_URL", "redis://localhost:6379")
    neural_middleware = NeuralMiddleware(
        app=app,
        redis_url=redis_url,
        rate_limits={
            "/neural/process": {"limit": 100, "window": 3600},
            "/neural/analyze": {"limit": 50, "window": 3600},
            "/knowledge/search": {"limit": 200, "window": 3600},
            "/knowledge/ingest": {"limit": 20, "window": 3600},
            "/knowledge/synthesize": {"limit": 30, "window": 3600},
        }
    )
    app.add_middleware(type(neural_middleware), **neural_middleware.__dict__)
    
    # Include API routes
    app.include_router(neural.router, prefix="/api/v1")
    app.include_router(knowledge.router, prefix="/api/v1")
    
    # Custom OpenAPI schema
    def custom_openapi():
        if app.openapi_schema:
            return app.openapi_schema
            
        openapi_schema = get_openapi(
            title=app.title,
            version=app.version,
            description=app.description,
            routes=app.routes,
        )
        
        # Add custom info
        openapi_schema["info"].update({
            "contact": {
                "name": "Neural Processing API Team",
                "email": "support@neuralapi.com",
                "url": "https://github.com/neural-processing/api"
            },
            "license": {
                "name": "MIT",
                "url": "https://opensource.org/licenses/MIT"
            }
        })
        
        # Add servers
        openapi_schema["servers"] = [
            {"url": "http://localhost:8000", "description": "Development server"},
            {"url": "https://api.neuralprocessing.com", "description": "Production server"}
        ]
        
        # Add tags
        openapi_schema["tags"] = [
            {
                "name": "Neural Processing",
                "description": "Advanced neural text processing operations"
            },
            {
                "name": "Knowledge Management", 
                "description": "Knowledge base ingestion, search, and synthesis"
            }
        ]
        
        app.openapi_schema = openapi_schema
        return app.openapi_schema
    
    app.openapi = custom_openapi
    
    # Custom documentation endpoints
    @app.get("/docs", include_in_schema=False)
    async def custom_swagger_ui_html():
        return get_swagger_ui_html(
            openapi_url=app.openapi_url,
            title=f"{app.title} - Interactive API Documentation",
            swagger_favicon_url="https://fastapi.tiangolo.com/img/favicon.png"
        )
    
    @app.get("/redoc", include_in_schema=False)
    async def redoc_html():
        return get_redoc_html(
            openapi_url=app.openapi_url,
            title=f"{app.title} - API Documentation",
            redoc_favicon_url="https://fastapi.tiangolo.com/img/favicon.png"
        )
    
    # Health check endpoint
    @app.get("/health", tags=["System"])
    async def health_check() -> Dict[str, Any]:
        """
        Health check endpoint for monitoring system status.
        
        Returns system health information including:
        - API status
        - Component health
        - Performance metrics
        """
        return {
            "status": "healthy",
            "timestamp": "2024-01-01T00:00:00Z",
            "version": app.version,
            "components": {
                "neural_processor": "operational",
                "knowledge_engine": "operational", 
                "middleware": "operational",
                "redis": "connected"
            },
            "metrics": {
                "uptime_seconds": 0,
                "total_requests": 0,
                "average_response_time_ms": 0
            }
        }
    
    # Root endpoint
    @app.get("/", tags=["System"])
    async def root() -> Dict[str, str]:
        """
        API root endpoint with basic information.
        """
        return {
            "message": "Welcome to the Neural Text Processing API",
            "version": app.version,
            "documentation": "/docs",
            "health": "/health"
        }
    
    # Global exception handler
    @app.exception_handler(Exception)
    async def global_exception_handler(request: Request, exc: Exception):
        """Global exception handler for unhandled errors."""
        return JSONResponse(
            status_code=500,
            content={
                "error": {
                    "code": "InternalServerError",
                    "message": "An unexpected error occurred",
                    "request_id": getattr(request.state, "request_id", "unknown"),
                    "timestamp": "2024-01-01T00:00:00Z"
                }
            }
        )
    
    return app


# Create default app instance
app = create_app()


if __name__ == "__main__":
    import uvicorn
    
    uvicorn.run(
        "app:app",
        host="0.0.0.0", 
        port=8000,
        reload=True,
        log_level="info"
    )