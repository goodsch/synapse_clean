"""
API Routes Package
"""
from .ingestion import router as ingestion_router
from .processing import router as processing_router
from .knowledge import router as knowledge_router

__all__ = [
    "ingestion_router",
    "processing_router",
    "knowledge_router"
]