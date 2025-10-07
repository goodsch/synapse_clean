"""
Text File API Routes for Synapse

Provides endpoints for plain text and Markdown file ingestion.
"""

from fastapi import APIRouter, HTTPException, UploadFile, File, BackgroundTasks
from typing import Dict, Any, Optional, List
from datetime import datetime
from pydantic import BaseModel, Field
import os
import tempfile
import logging

from src.cortex.ingestion.text import TextIngester
from src.cortex.models.content import Document
from src.cortex.core.ingestion_sources import IngestionSource

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/text", tags=["text"])


# Pydantic models for request/response
class TextUploadResponse(BaseModel):
    """Response for text file upload"""
    document_id: str = Field(..., description="Created document ID")
    title: str = Field(..., description="Document title")
    encoding: str = Field(..., description="Detected file encoding")
    word_count: int = Field(..., description="Word count")
    metadata: Dict[str, Any] = Field(..., description="Full document metadata")
    status: str = Field("success", description="Upload status")


class TextLocalRequest(BaseModel):
    """Request for processing local text file"""
    file_path: str = Field(..., description="Absolute path to text file")
    title: Optional[str] = Field(None, description="Custom title (optional)")
    metadata: Optional[Dict[str, Any]] = Field(None, description="Additional metadata")


class TextMetadataResponse(BaseModel):
    """Response for text file metadata"""
    document_id: str
    title: str
    file_name: str
    file_size: int
    encoding: str
    word_count: int
    char_count: int
    line_count: int
    created_at: datetime
    metadata: Dict[str, Any]


class BatchTextRequest(BaseModel):
    """Request for batch text file processing"""
    file_paths: List[str] = Field(..., description="List of file paths to ingest")
    metadata: Optional[Dict[str, Any]] = Field(None, description="Shared metadata")


class BatchTextResponse(BaseModel):
    """Response for batch text file processing"""
    total: int = Field(..., description="Total files processed")
    succeeded: int = Field(..., description="Successfully ingested files")
    failed: int = Field(..., description="Failed ingestions")
    documents: List[Dict[str, Any]] = Field(..., description="Created documents")
    errors: List[Dict[str, Any]] = Field(..., description="Error details")


# Global ingester instance
_text_ingester: Optional[TextIngester] = None


def get_text_ingester() -> TextIngester:
    """Get or create text ingester instance"""
    global _text_ingester

    if _text_ingester is None:
        _text_ingester = TextIngester(
            chunk_size=512,
            chunk_overlap=50,
            max_file_size=50 * 1024 * 1024,  # 50MB
            enable_hierarchical_chunking=True,
        )

    return _text_ingester


@router.post("/upload", response_model=TextUploadResponse)
async def upload_text_file(
    file: UploadFile = File(..., description="Text file to upload"),
    title: Optional[str] = None,
    background_tasks: BackgroundTasks = None,
):
    """
    Upload and ingest a text file.

    Supported formats: .txt, .md, .markdown, .text, .rst

    Args:
        file: Uploaded file
        title: Custom title (optional, extracted from content if not provided)
        background_tasks: FastAPI background tasks

    Returns:
        TextUploadResponse with document details
    """
    ingester = get_text_ingester()
    temp_file_path = None

    try:
        # Validate file extension
        file_ext = os.path.splitext(file.filename)[1].lower()
        if file_ext not in TextIngester.SUPPORTED_EXTENSIONS:
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported file type: {file_ext}. "
                       f"Supported: {', '.join(TextIngester.SUPPORTED_EXTENSIONS)}"
            )

        # Save uploaded file to temp location
        with tempfile.NamedTemporaryFile(
            mode='wb',
            suffix=file_ext,
            delete=False
        ) as temp_file:
            temp_file_path = temp_file.name
            content = await file.read()
            temp_file.write(content)

        logger.info(f"Saved uploaded file to: {temp_file_path}")

        # Prepare ingestion data
        ingestion_data = {
            'file_path': temp_file_path,
            'metadata': {
                'original_filename': file.filename,
                'upload_timestamp': datetime.utcnow().isoformat(),
            }
        }

        if title:
            ingestion_data['metadata']['title'] = title

        # Ingest file
        document = await ingester.ingest_with_validation(
            source=IngestionSource.LOCAL_FILE,
            data=ingestion_data
        )

        # Schedule cleanup
        if background_tasks and temp_file_path:
            background_tasks.add_task(
                _cleanup_temp_file,
                temp_file_path
            )

        return TextUploadResponse(
            document_id=str(document.id),
            title=document.title,
            encoding=document.metadata.get('encoding', 'utf-8'),
            word_count=document.metadata.get('word_count', 0),
            metadata=document.metadata,
        )

    except Exception as e:
        logger.error(f"Text file upload failed: {e}")

        # Cleanup on error
        if temp_file_path and os.path.exists(temp_file_path):
            try:
                os.unlink(temp_file_path)
            except Exception as cleanup_error:
                logger.error(f"Failed to cleanup temp file: {cleanup_error}")

        raise HTTPException(
            status_code=500,
            detail=f"Failed to process text file: {str(e)}"
        )


@router.post("/ingest-local", response_model=TextUploadResponse)
async def ingest_local_text_file(request: TextLocalRequest):
    """
    Ingest a local text file by path.

    Args:
        request: TextLocalRequest with file_path and optional metadata

    Returns:
        TextUploadResponse with document details
    """
    ingester = get_text_ingester()

    try:
        # Prepare ingestion data
        ingestion_data = {
            'file_path': request.file_path,
            'metadata': request.metadata or {}
        }

        if request.title:
            ingestion_data['metadata']['title'] = request.title

        # Ingest file
        document = await ingester.ingest_with_validation(
            source=IngestionSource.LOCAL_FILE,
            data=ingestion_data
        )

        return TextUploadResponse(
            document_id=str(document.id),
            title=document.title,
            encoding=document.metadata.get('encoding', 'utf-8'),
            word_count=document.metadata.get('word_count', 0),
            metadata=document.metadata,
        )

    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Local text file ingestion failed: {e}")
        raise HTTPException(
            status_code=500,
            detail=f"Failed to process text file: {str(e)}"
        )


@router.post("/ingest-batch", response_model=BatchTextResponse)
async def ingest_batch_text_files(request: BatchTextRequest):
    """
    Ingest multiple text files in batch.

    Args:
        request: BatchTextRequest with file paths and optional metadata

    Returns:
        BatchTextResponse with results and errors
    """
    ingester = get_text_ingester()

    documents = []
    errors = []

    for idx, file_path in enumerate(request.file_paths):
        try:
            ingestion_data = {
                'file_path': file_path,
                'metadata': request.metadata or {}
            }

            document = await ingester.ingest_with_validation(
                source=IngestionSource.LOCAL_FILE,
                data=ingestion_data
            )

            documents.append({
                'document_id': str(document.id),
                'title': document.title,
                'file_path': file_path,
                'encoding': document.metadata.get('encoding', 'utf-8'),
                'word_count': document.metadata.get('word_count', 0),
            })

        except Exception as e:
            logger.error(f"Batch item {idx} ({file_path}) failed: {e}")
            errors.append({
                'index': idx,
                'file_path': file_path,
                'error': str(e)
            })

    return BatchTextResponse(
        total=len(request.file_paths),
        succeeded=len(documents),
        failed=len(errors),
        documents=documents,
        errors=errors,
    )


@router.get("/metadata/{document_id}", response_model=TextMetadataResponse)
async def get_text_metadata(document_id: str):
    """
    Get metadata for a text document.

    Args:
        document_id: Document ID

    Returns:
        TextMetadataResponse with document metadata
    """
    ingester = get_text_ingester()

    try:
        # Fetch document
        document = await ingester._get_document_by_id(document_id)

        if not document:
            raise HTTPException(
                status_code=404,
                detail=f"Document not found: {document_id}"
            )

        return TextMetadataResponse(
            document_id=str(document.id),
            title=document.title,
            file_name=document.metadata.get('file_name', 'unknown'),
            file_size=document.metadata.get('file_size', 0),
            encoding=document.metadata.get('encoding', 'utf-8'),
            word_count=document.metadata.get('word_count', 0),
            char_count=document.metadata.get('char_count', 0),
            line_count=document.metadata.get('line_count', 0),
            created_at=document.created_at,
            metadata=document.metadata,
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to fetch metadata for {document_id}: {e}")
        raise HTTPException(
            status_code=500,
            detail=f"Failed to fetch metadata: {str(e)}"
        )


def _cleanup_temp_file(file_path: str):
    """Background task to cleanup temporary file"""
    try:
        if os.path.exists(file_path):
            os.unlink(file_path)
            logger.debug(f"Cleaned up temp file: {file_path}")
    except Exception as e:
        logger.error(f"Failed to cleanup temp file {file_path}: {e}")
