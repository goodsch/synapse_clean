"""
Documents API Routes - Task 16

Provides document statistics and management endpoints.
"""

import logging
from typing import Dict, Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import text

from src.cortex.core.database import get_db_session
from ..websocket_manager import get_ws_manager

logger = logging.getLogger(__name__)

# Initialize router
router = APIRouter(prefix="/documents", tags=["Documents"])


# ==================== Response Models ====================


class DocumentStatistics(BaseModel):
    """Statistics for documents in the system"""
    total_documents: int = Field(..., ge=0, description="Total number of documents")
    total_words: int = Field(..., ge=0, description="Total word count across all documents")
    total_annotations: int = Field(..., ge=0, description="Total number of user annotations")


# ==================== Endpoints ====================


@router.get("/stats", response_model=DocumentStatistics)
async def get_document_statistics() -> DocumentStatistics:
    """
    Get comprehensive document statistics.

    **Features:**
    - Total document count from documents table
    - Aggregated word count across all documents
    - Total annotation count from users.annotations table

    **Returns:**
    - Document statistics with counts

    **Performance:**
    - Uses indexed queries for efficient aggregation
    - Response time target: <200ms
    """
    try:
        async with get_db_session() as session:
            # Query for document statistics
            # Note: documents table uses 'public' schema, annotations uses 'users' schema
            stats_query = text("""
                WITH document_stats AS (
                    SELECT
                        COUNT(*) as total_documents,
                        COALESCE(SUM(word_count), 0) as total_words
                    FROM documents
                    WHERE deleted_at IS NULL
                ),
                annotation_stats AS (
                    SELECT COUNT(*) as total_annotations
                    FROM users.annotations
                )
                SELECT
                    ds.total_documents,
                    ds.total_words,
                    ans.total_annotations
                FROM document_stats ds
                CROSS JOIN annotation_stats ans
            """)

            result = await session.execute(stats_query)
            row = result.fetchone()

            if not row:
                # Return zero statistics if no data
                return DocumentStatistics(
                    total_documents=0,
                    total_words=0,
                    total_annotations=0
                )

            logger.info(
                f"Document statistics: {row.total_documents} documents, "
                f"{row.total_words} words, {row.total_annotations} annotations"
            )

            stats = DocumentStatistics(
                total_documents=row.total_documents,
                total_words=row.total_words,
                total_annotations=row.total_annotations
            )

            # Emit real-time stats update via WebSocket
            try:
                ws_manager = get_ws_manager()
                await ws_manager.emit_stats_updated(
                    total_documents=stats.total_documents,
                    total_words=stats.total_words,
                    total_annotations=stats.total_annotations
                )
            except Exception as ws_error:
                logger.warning(f"Failed to emit stats update via WebSocket: {ws_error}")

            return stats

    except Exception as e:
        logger.error(f"Failed to fetch document statistics: {e}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail=f"Failed to fetch document statistics: {str(e)}"
        )
