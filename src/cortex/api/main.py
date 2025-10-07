"""
Main FastAPI Application for Synapse Cortex API

Provides REST API endpoints for:
- Document ingestion (text, files, URLs)
- Knowledge graph operations
- Semantic search
- Processing status tracking
- Karakeep bookmark ingestion
- Logseq synchronization
"""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .routes import (
    ingestion,
    processing,
    knowledge_new as knowledge,
    search,
    knowledge_graph,
    decay,
    analytics,
    chat,
    karakeep,
    # logseq,  # Disabled: missing logseq_sync service implementation
    documents,
    graph_visualization,
    firecrawl,
    reddit,
    ebook,
    pdf,
    text,
    webpage
)
from src.cortex.core.database import init_databases, close_databases
from .websocket_manager import get_ws_manager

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

        # Initialize knowledge graph service (optional - chat works without it)
        try:
            from .routes.knowledge_new import get_kg_service
            await get_kg_service()
            logger.info("Knowledge graph service initialized")
        except Exception as kg_error:
            logger.warning(f"Knowledge graph service not available: {kg_error}. Chat service will still work.")

        # Initialize WebSocket manager
        ws_manager = get_ws_manager()
        logger.info(f"WebSocket manager initialized (Socket.IO ready at /socket.io)")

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
    - **Ebook Integration**: Upload and process EPUB files with hierarchical chunking
    - **Firecrawl Integration**: Crawl and ingest documentation sites
    - **Reddit Integration**: Ingest Reddit posts and discussions
    - **Karakeep Integration**: Sync and import bookmarks from Karakeep
    - **Logseq Synchronization**: Bidirectional sync with Logseq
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
    2. Upload an ebook: `POST /api/v1/ebook/upload`
    3. Crawl documentation site: `POST /api/firecrawl/crawl/site`
    4. Ingest Reddit post: `POST /api/reddit/ingest/post/{post_id}`
    5. Sync Karakeep bookmarks: `POST /api/karakeep/sync`
    6. Sync with Logseq: `POST /api/v1/logseq/full-sync`
    7. Check processing status: `GET /api/v1/processing/status/{job_id}`
    8. Search knowledge: `POST /api/v1/knowledge/search`
    9. Visualize graph: `GET /api/v1/knowledge/graph`
    """,
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)


# Configure CORS for NeuroGarden frontend
# Allow all origins for now - restrict in production later
import os

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Include routers
app.include_router(ingestion.router, prefix="/api/v1")
app.include_router(processing.router, prefix="/api/v1")
app.include_router(knowledge.router, prefix="/api/v1")
app.include_router(knowledge_graph.router)  # Already has /api/knowledge prefix
app.include_router(search.router, prefix="/api/v1")
app.include_router(decay.router)  # Already has /api/decay prefix
app.include_router(analytics.router, prefix="/api/v1")  # Task 9.1: Analytics API
app.include_router(chat.router)  # Already has /chat prefix
app.include_router(karakeep.router)  # Already has /api/karakeep prefix - Task 24
# app.include_router(logseq.router)  # Disabled: missing logseq_sync service implementation - Task 23
app.include_router(documents.router, prefix="/api/v1")  # Task 16: Documents API
app.include_router(graph_visualization.router)  # Already has /api/v1/graph prefix - Task 31
app.include_router(firecrawl.router)  # Already has /api/firecrawl prefix - Task 25
app.include_router(reddit.router)  # Already has /api/reddit prefix - Task 22
app.include_router(ebook.router)  # Already has /api/v1/ebook prefix - Task 26
app.include_router(pdf.router)  # Already has /api/v1/pdf prefix - Task 27
app.include_router(webpage.router)  # Already has /api/v1/webpage prefix - Task 28
app.include_router(text.router)  # Already has /api/v1/text prefix - Task 29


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
            "ebook": "/api/v1/ebook",
            "webpage": "/api/v1/webpage",
            "karakeep": "/api/karakeep",
            "logseq": "/api/v1/logseq",
            "processing": "/api/v1/processing",
            "knowledge": "/api/v1/knowledge",
            "search": "/api/v1/search",
            "decay": "/api/decay",
            "analytics": "/api/v1/analytics",
            "chat": "/chat",
            "documents": "/api/v1/documents",
            "graph_visualization": "/api/v1/graph/visualization",
            "firecrawl": "/api/firecrawl",
            "reddit": "/api/reddit"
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


# Mount Socket.IO to FastAPI app
# This wraps the FastAPI app with Socket.IO ASGI middleware
from .websocket_manager import mount_websocket
socket_app = mount_websocket(app)


if __name__ == "__main__":
    import uvicorn

    # Run the Socket.IO-wrapped app
    uvicorn.run(
        "main:socket_app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info"
    )
