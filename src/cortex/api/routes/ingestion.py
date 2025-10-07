"""
Ingestion API Routes for Synapse Cortex

Provides endpoints for document ingestion from multiple sources:
- Text content (direct input)
- File uploads (PDF, EPUB, TXT, MD)
- URL scraping
- Processing status tracking
"""

import logging
from typing import Optional, Dict, Any
from uuid import UUID

from fastapi import APIRouter, HTTPException, UploadFile, File, BackgroundTasks
from pydantic import BaseModel, HttpUrl

from src.cortex.api.models.ingestion import (
    IngestionResponse,
    ProcessingStatusResponse,
    TextIngestionRequest,
    UrlIngestionRequest,
)
from src.cortex.services.ingestion import IngestionManager
from src.cortex.models.content import ProcessingStatus
from src.cortex.core.database import get_db_session
from ..websocket_manager import get_ws_manager

logger = logging.getLogger(__name__)

# Initialize router
router = APIRouter(prefix="/ingest", tags=["Ingestion"])

# Global ingestion manager (initialized on startup)
ingestion_manager: Optional[IngestionManager] = None


async def get_ingestion_manager() -> IngestionManager:
    """Get or create ingestion manager instance"""
    global ingestion_manager
    if ingestion_manager is None:
        ingestion_manager = IngestionManager(
            chunk_size=512,
            chunk_overlap=50,
            max_file_size=50 * 1024 * 1024,  # 50MB
        )
    return ingestion_manager


async def process_document_async(document_id: UUID, manager: IngestionManager):
    """Background task to process document chunks"""
    try:
        from src.cortex.core.database import get_db_session
        from sqlalchemy import text

        # Get document
        async with get_db_session() as session:
            result = await session.execute(
                text("SELECT * FROM documents WHERE id = :id"),
                {"id": document_id}
            )
            doc_row = result.fetchone()

            if not doc_row:
                logger.error(f"Document {document_id} not found")
                return

            # Import Document model
            from src.cortex.models.content import Document, SourceType
            document = Document(
                id=doc_row.id,
                title=doc_row.title,
                content=doc_row.content,
                source_type=SourceType(doc_row.source_type),
                source_uri=doc_row.source_uri,
                metadata=doc_row.metadata or {},
                created_at=doc_row.created_at,
                updated_at=doc_row.updated_at,
                processed=doc_row.processed,
                chunk_count=doc_row.chunk_count,
            )

        # Chunk the document
        chunks = await manager.chunk_document(document)

        # Update processing job status
        async with get_db_session() as session:
            await session.execute(
                text("""
                    UPDATE processing_jobs
                    SET status = :status, progress = 1.0, completed_at = NOW()
                    WHERE document_id = :document_id
                """),
                {"status": ProcessingStatus.COMPLETED.value, "document_id": document_id}
            )
            await session.commit()

        logger.info(f"Document {document_id} processed successfully with {len(chunks)} chunks")

    except Exception as e:
        logger.error(f"Error processing document {document_id}: {e}")

        # Update job status to failed
        try:
            async with get_db_session() as session:
                await session.execute(
                    text("""
                        UPDATE processing_jobs
                        SET status = :status, error_message = :error, completed_at = NOW()
                        WHERE document_id = :document_id
                    """),
                    {
                        "status": ProcessingStatus.FAILED.value,
                        "error": str(e),
                        "document_id": document_id
                    }
                )
                await session.commit()
        except Exception as update_error:
            logger.error(f"Failed to update job status: {update_error}")


@router.post("/text", response_model=IngestionResponse)
async def ingest_text(
    request: TextIngestionRequest,
    background_tasks: BackgroundTasks
) -> IngestionResponse:
    """
    Ingest text content directly.

    **Request Body:**
    - `text`: Text content to ingest
    - `title`: Document title
    - `metadata`: Optional metadata dictionary

    **Response:**
    - Created document with ID and processing job ID

    **Example:**
    ```json
    {
        "text": "This is my document content...",
        "title": "My Document",
        "metadata": {"author": "John Doe", "tags": ["research"]}
    }
    ```
    """
    try:
        manager = await get_ingestion_manager()

        # Ingest text
        document = await manager.ingest_text(
            text=request.text,
            title=request.title,
            metadata=request.metadata,
        )

        # Queue for background processing
        background_tasks.add_task(process_document_async, document.id, manager)

        # Get processing job ID
        from sqlalchemy import text
        async with get_db_session() as session:
            result = await session.execute(
                text("SELECT id FROM processing_jobs WHERE document_id = :doc_id"),
                {"doc_id": document.id}
            )
            job_row = result.fetchone()
            job_id = job_row.id if job_row else None

        logger.info(f"Text ingested successfully: {document.id}")

        # Emit real-time document:added event via WebSocket
        try:
            ws_manager = get_ws_manager()
            await ws_manager.emit_document_added(
                document_id=document.id,
                title=document.title,
                source_type=document.source_type.value,
                metadata=document.metadata
            )
        except Exception as ws_error:
            logger.warning(f"Failed to emit document:added event via WebSocket: {ws_error}")

        return IngestionResponse(
            document_id=document.id,
            job_id=job_id,
            status=ProcessingStatus.PENDING,
            message=f"Document '{document.title}' ingested successfully"
        )

    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Text ingestion failed: {e}")
        raise HTTPException(status_code=500, detail=f"Text ingestion failed: {str(e)}")


@router.post("/file", response_model=IngestionResponse)
async def ingest_file(
    file: UploadFile = File(...),
    title: Optional[str] = None,
    background_tasks: BackgroundTasks = None
) -> IngestionResponse:
    """
    Ingest content from uploaded file.

    **Supported Formats:**
    - PDF (`.pdf`)
    - EPUB (`.epub`)
    - Text files (`.txt`, `.md`)

    **Parameters:**
    - `file`: File to upload (multipart/form-data)
    - `title`: Optional custom title (auto-extracted if not provided)

    **Response:**
    - Created document with ID and processing job ID

    **Example:**
    ```bash
    curl -X POST "http://localhost:8000/api/v1/ingest/file" \
         -H "accept: application/json" \
         -F "file=@document.pdf" \
         -F "title=My Document"
    ```
    """
    try:
        manager = await get_ingestion_manager()

        # Validate file type
        if not file.filename:
            raise HTTPException(status_code=400, detail="Filename is required")

        file_ext = file.filename.split('.')[-1].lower()
        supported_exts = ['pdf', 'epub', 'txt', 'md', 'html', 'htm']

        if file_ext not in supported_exts:
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported file type: .{file_ext}. Supported: {', '.join(supported_exts)}"
            )

        # Save uploaded file temporarily
        import tempfile
        from pathlib import Path

        temp_dir = Path(tempfile.gettempdir())
        temp_file = temp_dir / f"cortex_upload_{file.filename}"

        try:
            # Write uploaded file
            content = await file.read()
            temp_file.write_bytes(content)

            # Ingest file
            document = await manager.ingest_file(
                file_path=str(temp_file),
                title=title,
                metadata={"original_filename": file.filename}
            )

            # Queue for background processing
            if background_tasks:
                background_tasks.add_task(process_document_async, document.id, manager)

            # Get processing job ID
            from sqlalchemy import text
            async with get_db_session() as session:
                result = await session.execute(
                    text("SELECT id FROM processing_jobs WHERE document_id = :doc_id"),
                    {"doc_id": document.id}
                )
                job_row = result.fetchone()
                job_id = job_row.id if job_row else None

            logger.info(f"File ingested successfully: {file.filename} -> {document.id}")

            # Emit real-time document:added event via WebSocket
            try:
                ws_manager = get_ws_manager()
                await ws_manager.emit_document_added(
                    document_id=document.id,
                    title=document.title,
                    source_type=document.source_type.value,
                    metadata=document.metadata
                )
            except Exception as ws_error:
                logger.warning(f"Failed to emit document:added event via WebSocket: {ws_error}")

            return IngestionResponse(
                document_id=document.id,
                job_id=job_id,
                status=ProcessingStatus.PENDING,
                message=f"File '{file.filename}' ingested successfully"
            )

        finally:
            # Cleanup temp file
            if temp_file.exists():
                temp_file.unlink()

    except HTTPException:
        raise
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"File ingestion failed: {e}")
        raise HTTPException(status_code=500, detail=f"File ingestion failed: {str(e)}")


@router.post("/url", response_model=IngestionResponse)
async def ingest_url(
    request: UrlIngestionRequest,
    background_tasks: BackgroundTasks
) -> IngestionResponse:
    """
    Ingest content from a URL (web scraping).

    **Request Body:**
    - `url`: URL to scrape
    - `title`: Optional custom title (auto-extracted if not provided)
    - `metadata`: Optional metadata dictionary

    **Response:**
    - Created document with ID and processing job ID

    **Example:**
    ```json
    {
        "url": "https://example.com/article",
        "title": "Example Article",
        "metadata": {"source": "web"}
    }
    ```
    """
    try:
        manager = await get_ingestion_manager()

        # Ingest URL
        document = await manager.ingest_url(
            url=str(request.url),
            title=request.title,
            metadata=request.metadata,
        )

        # Queue for background processing
        background_tasks.add_task(process_document_async, document.id, manager)

        # Get processing job ID
        from sqlalchemy import text
        async with get_db_session() as session:
            result = await session.execute(
                text("SELECT id FROM processing_jobs WHERE document_id = :doc_id"),
                {"doc_id": document.id}
            )
            job_row = result.fetchone()
            job_id = job_row.id if job_row else None

        logger.info(f"URL ingested successfully: {request.url} -> {document.id}")

        # Emit real-time document:added event via WebSocket
        try:
            ws_manager = get_ws_manager()
            await ws_manager.emit_document_added(
                document_id=document.id,
                title=document.title,
                source_type=document.source_type.value,
                metadata=document.metadata
            )
        except Exception as ws_error:
            logger.warning(f"Failed to emit document:added event via WebSocket: {ws_error}")

        return IngestionResponse(
            document_id=document.id,
            job_id=job_id,
            status=ProcessingStatus.PENDING,
            message=f"URL '{request.url}' ingested successfully"
        )

    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"URL ingestion failed: {e}")
        raise HTTPException(status_code=500, detail=f"URL ingestion failed: {str(e)}")


@router.get("/status/{job_id}", response_model=ProcessingStatusResponse)
async def get_processing_status(job_id: UUID) -> ProcessingStatusResponse:
    """
    Get processing status for a job.

    **Parameters:**
    - `job_id`: Processing job UUID

    **Response:**
    - Job status, progress, error message (if failed)

    **Status Values:**
    - `pending`: Waiting to be processed
    - `processing`: Currently being processed
    - `completed`: Successfully completed
    - `failed`: Processing failed (check error_message)
    """
    try:
        from sqlalchemy import text

        async with get_db_session() as session:
            result = await session.execute(
                text("""
                    SELECT id, document_id, status, progress, error_message, created_at, updated_at, completed_at
                    FROM processing_jobs
                    WHERE id = :job_id
                """),
                {"job_id": job_id}
            )

            row = result.fetchone()

            if not row:
                raise HTTPException(status_code=404, detail=f"Job {job_id} not found")

            return ProcessingStatusResponse(
                job_id=row.id,
                document_id=row.document_id,
                status=ProcessingStatus(row.status),
                progress=row.progress,
                error_message=row.error_message,
                created_at=row.created_at,
                updated_at=row.updated_at,
                completed_at=row.completed_at,
            )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get job status: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get job status: {str(e)}")


# Cleanup on shutdown
async def cleanup_ingestion_manager():
    """Cleanup ingestion manager resources"""
    global ingestion_manager
    if ingestion_manager:
        await ingestion_manager.close()
        ingestion_manager = None