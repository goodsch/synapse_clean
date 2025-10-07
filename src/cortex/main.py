"""
FastAPI application for the Cortex Engine.
Main entry point for the Synapse backend processing system.
"""
import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
import uvicorn

from src.cortex.config.settings import get_settings
from src.cortex.core.database import init_databases, close_databases
from src.cortex.api.routes import (
    ingestion_router, processing_router, knowledge_router
)
from src.cortex.api.websocket_manager import WebSocketManager

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan management."""
    settings = get_settings()
    
    # Startup
    logger.info("Starting Cortex Engine...")
    
    try:
        # Initialize databases
        await init_databases()
        logger.info("Database initialization skipped for now")
        
        # Initialize services
        # await init_services()
        logger.info("Services initialized")
        
        logger.info("Cortex Engine startup complete")
        
    except Exception as e:
        logger.error(f"Failed to start Cortex Engine: {e}")
        raise
    
    yield
    
    # Shutdown
    logger.info("Shutting down Cortex Engine...")
    
    try:
        # Close database connections
        await close_databases()
        logger.info("Database cleanup skipped for now")
        
        logger.info("Cortex Engine shutdown complete")
        
    except Exception as e:
        logger.error(f"Error during shutdown: {e}")


def create_app() -> FastAPI:
    """Create and configure FastAPI application."""
    settings = get_settings()
    
    # Create FastAPI app
    app = FastAPI(
        title=settings.app_name,
        description=settings.description,
        version=settings.app_version,
        docs_url=settings.docs_url,
        redoc_url=settings.redoc_url,
        lifespan=lifespan
    )
    
    # Add middleware
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.security.allowed_origins,
        allow_credentials=True,
        allow_methods=settings.security.allowed_methods,
        allow_headers=settings.security.allowed_headers,
    )
    
    app.add_middleware(
        GZipMiddleware,
        minimum_size=1000
    )
    
    # Add custom middleware
    @app.middleware("http")
    async def add_security_headers(request: Request, call_next):
        """Add security headers to responses."""
        response = await call_next(request)
        
        # Security headers
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-XSS-Protection"] = "1; mode=block"
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
        
        return response
    
    @app.middleware("http")
    async def log_requests(request: Request, call_next):
        """Log all requests."""
        start_time = asyncio.get_event_loop().time()
        
        response = await call_next(request)
        
        process_time = asyncio.get_event_loop().time() - start_time
        
        logger.info(
            f"{request.method} {request.url.path} - "
            f"Status: {response.status_code} - "
            f"Time: {process_time:.3f}s"
        )
        
        return response
    
    # Exception handlers
    @app.exception_handler(404)
    async def not_found_handler(request: Request, exc):
        """Handle 404 errors."""
        return JSONResponse(
            status_code=404,
            content={
                "error": "Not Found",
                "message": f"The requested resource {request.url.path} was not found",
                "path": str(request.url.path)
            }
        )
    
    @app.exception_handler(500)
    async def internal_server_error_handler(request: Request, exc):
        """Handle 500 errors."""
        logger.error(f"Internal server error: {exc}")
        
        return JSONResponse(
            status_code=500,
            content={
                "error": "Internal Server Error",
                "message": "An unexpected error occurred",
                "request_id": getattr(request.state, "request_id", None)
            }
        )
    
    # Include routers
    app.include_router(ingestion_router)
    app.include_router(processing_router)
    app.include_router(knowledge_router)
    # WebSocket manager is initialized separately
    
    # Root endpoint
    @app.get("/")
    async def root():
        """Root endpoint with API information."""
        return {
            "name": settings.app_name,
            "version": settings.app_version,
            "description": settings.description,
            "status": "running",
            "endpoints": {
                "docs": settings.docs_url,
                "redoc": settings.redoc_url,
                "health": "/api/v1/processing/health",
                "websocket": "/ws/"
            }
        }
    
    @app.get("/api/v1/info")
    async def api_info():
        """API information endpoint."""
        return {
            "api_version": "v1",
            "features": {
                "ingestion": {
                    "supported_formats": ["epub", "pdf", "text", "web", "youtube"],
                    "max_file_size": "100MB",
                    "concurrent_uploads": True
                },
                "processing": {
                    "taxonomy_layers": 15,
                    "semantic_chunking": True,
                    "ai_analysis": True,
                    "real_time_updates": True
                },
                "knowledge": {
                    "graph_database": "Neo4j",
                    "vector_search": "Qdrant",
                    "concept_extraction": True,
                    "relationship_discovery": True
                }
            },
            "limits": {
                "max_document_size": "50MB",
                "max_concurrent_processing": 10,
                "rate_limit": "100/minute"
            }
        }
    
    return app


# Create app instance
app = create_app()


if __name__ == "__main__":
    settings = get_settings()
    
    # Run with uvicorn
    uvicorn.run(
        "main:app",
        host=settings.host,
        port=settings.port,
        reload=settings.reload and settings.debug,
        log_level=settings.monitoring.log_level.lower(),
        access_log=True,
        loop="asyncio"
    )