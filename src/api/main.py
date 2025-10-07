"""
Main FastAPI Application for Synapse Cortex API

Provides REST API endpoints for:
- Document ingestion (text, files, URLs)
- Knowledge graph operations
- Semantic search
- Processing status tracking
"""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .routes import ingestion, processing, knowledge_new as knowledge
from ..cortex.core.database import init_databases, close_databases

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Application lifespan manager.

    Handles startup and shutdown events:
    - Initialize database connections
    - Setup services
    - Cleanup resources on shutdown
    """
    # Startup
    logger.info("Starting Synapse Cortex API...")

    try:
        # Initialize all database connections
        await init_databases()
        logger.info("Database connections initialized")

        # Initialize ingestion manager
        from .routes.ingestion import get_ingestion_manager
        await get_ingestion_manager()
        logger.info("Ingestion manager initialized")

        # Initialize knowledge graph service
        from .routes.knowledge_new import get_kg_service
        await get_kg_service()
        logger.info("Knowledge graph service initialized")

        logger.info("Synapse Cortex API started successfully")

    except Exception as e:
        logger.error(f"Failed to start application: {e}")
        raise

    yield

    # Shutdown
    logger.info("Shutting down Synapse Cortex API...")

    try:
        # Cleanup ingestion manager
        from .routes.ingestion import cleanup_ingestion_manager
        await cleanup_ingestion_manager()
        logger.info("Ingestion manager cleaned up")

        # Close database connections
        await close_databases()
        logger.info("Database connections closed")

        logger.info("Synapse Cortex API shutdown complete")

    except Exception as e:
        logger.error(f"Error during shutdown: {e}")


# Create FastAPI application
app = FastAPI(
    title="Synapse Cortex API",
    description="""
    # Synapse Cortex API

    Neural text processing and knowledge management system with biological-inspired pathways.

    ## Features

    - **Document Ingestion**: Process text, files (PDF, EPUB), and web URLs
    - **Knowledge Graph**: Neo4j-powered concept relationships and traversal
    - **Semantic Search**: Qdrant vector similarity search
    - **Processing Pipeline**: Async job processing with status tracking

    ## Databases

    - **PostgreSQL**: Document and metadata storage
    - **Neo4j**: Knowledge graph and relationships
    - **Qdrant**: Vector embeddings for semantic search
    - **Redis**: Caching and job queues

    ## Getting Started

    1. Ingest a document: `POST /api/v1/ingest/text`
    2. Check processing status: `GET /api/v1/processing/status/{job_id}`
    3. Search knowledge: `POST /api/v1/knowledge/search`
    4. Visualize graph: `GET /api/v1/knowledge/graph`
    """,
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)


# Configure CORS for NeuroGarden frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",  # NeuroGarden dev server
        "http://localhost:3000",  # Alternative frontend port
        "http://127.0.0.1:5173",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Include routers
app.include_router(ingestion.router, prefix="/api/v1")
app.include_router(processing.router, prefix="/api/v1")
app.include_router(knowledge.router, prefix="/api/v1")


# Root endpoint
@app.get("/")
async def root():
    """API root endpoint with service information"""
    return {
        "service": "Synapse Cortex API",
        "version": "1.0.0",
        "status": "operational",
        "documentation": "/docs",
        "endpoints": {
            "ingestion": "/api/v1/ingest",
            "processing": "/api/v1/processing",
            "knowledge": "/api/v1/knowledge",
        }
    }


# Health check endpoint
@app.get("/health")
async def health_check():
    """
    Comprehensive health check for all system components.

    Returns status of:
    - API server
    - Database connections (PostgreSQL, Neo4j, Qdrant, Redis)
    - Processing queue
    """
    from .routes.processing import health_check as processing_health_check

    try:
        health_result = await processing_health_check()
        return health_result
    except Exception as e:
        logger.error(f"Health check failed: {e}")
        return JSONResponse(
            status_code=503,
            content={
                "status": "unhealthy",
                "error": str(e)
            }
        )


# Error handlers
@app.exception_handler(404)
async def not_found_handler(request, exc):
    """Handle 404 errors"""
    return JSONResponse(
        status_code=404,
        content={
            "error": "Not Found",
            "message": f"The requested resource was not found: {request.url.path}",
            "documentation": "/docs"
        }
    )


@app.exception_handler(500)
async def internal_error_handler(request, exc):
    """Handle 500 errors"""
    logger.error(f"Internal server error: {exc}")
    return JSONResponse(
        status_code=500,
        content={
            "error": "Internal Server Error",
            "message": "An unexpected error occurred. Please try again later."
        }
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info"
    )