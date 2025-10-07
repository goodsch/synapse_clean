"""
PDF API Routes for Synapse
Provides endpoints for PDF document ingestion and retrieval.
"""

from fastapi import APIRouter, HTTPException, UploadFile, File, Query, BackgroundTasks
from typing import List, Dict, Any, Optional
from datetime import datetime
from pydantic import BaseModel, Field
import os
import tempfile
import logging

from src.cortex.ingestion.pdf import PDFIngester
from src.cortex.models.content import Document
from src.cortex.core.ingestion_sources import IngestionSource
try:
    from src.cortex.api.middleware.rate_limit import rate_limit
except ImportError:
    # Fallback if rate limiting not available
    def rate_limit(key: str):
        def decorator(func):
            return func
        return decorator

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/pdf", tags=["pdf"])


# Pydantic models for request/response schemas
class PDFUploadResponse(BaseModel):
    """Response for PDF upload"""
    document_id: str = Field(..., description="Created document ID")
    title: str = Field(..., description="Document title")
    author: Optional[str] = Field(None, description="Document author")
    pages: int = Field(..., description="Number of pages")
    metadata: Dict[str, Any] = Field(..., description="Full document metadata")
    status: str = Field("success", description="Upload status")


class PDFLocalRequest(BaseModel):
    """Request for processing local PDF file"""
    file_path: str = Field(..., description="Absolute path to PDF file")
    metadata: Optional[Dict[str, Any]] = Field(None, description="Additional metadata")


class PDFMetadataResponse(BaseModel):
    """Response for PDF metadata"""
    document_id: str
    title: str
    author: Optional[str] = None
    creator: Optional[str] = None
    producer: Optional[str] = None
    creation_date: Optional[str] = None
    page_count: int
    total_words: int
    total_images: int
    pdf_type: str
    extraction_method: str
    file_name: str
    created_at: datetime
    metadata: Dict[str, Any]


class PageInfo(BaseModel):
    """Page information"""
    page_number: int
    word_count: int
    images_count: int
    content_preview: str = Field(..., description="First 200 chars of content")


class PDFPagesResponse(BaseModel):
    """Response for PDF pages with hierarchy"""
    document_id: str
    title: str
    total_pages: int
    total_chunks: int
    pages: List[Dict[str, Any]] = Field(..., description="Page-based structure")


# Global ingester instance
_pdf_ingester: Optional[PDFIngester] = None


def get_pdf_ingester() -> PDFIngester:
    """Get or create PDF ingester instance"""
    global _pdf_ingester

    if _pdf_ingester is None:
        _pdf_ingester = PDFIngester(
            chunk_size=1024,
            chunk_overlap=100,
            max_file_size=500 * 1024 * 1024,  # 500MB
            enable_hierarchical_chunking=True,
            pages_per_chunk=5,
        )

    return _pdf_ingester


@router.post("/upload", response_model=PDFUploadResponse)
@rate_limit("api:pdf:upload")
async def upload_pdf(
    file: UploadFile = File(..., description="PDF file to upload"),
    background_tasks: BackgroundTasks = None,
):
    """
    Upload and process a PDF file.

    Accepts:
    - multipart/form-data with PDF file
    - Max file size: 500MB

    Returns:
    - document_id for tracking
    - Extracted metadata (author, creator, creation date, etc.)
    - Page count and word count
    - Processing status
    """
    # Validate file extension
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(
            status_code=400,
            detail="Only PDF files are supported. Received: " + file.filename
        )

    # Validate MIME type
    content_type = file.content_type
    valid_types = ['application/pdf', 'application/octet-stream']
    if content_type and content_type not in valid_types:
        logger.warning(
            f"Unexpected MIME type: {content_type} for {file.filename}. "
            "Proceeding with validation by extension."
        )

    # Read file content
    try:
        file_content = await file.read()
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to read uploaded file: {str(e)}"
        )

    # Validate file size
    file_size = len(file_content)
    max_size = 500 * 1024 * 1024  # 500MB
    if file_size > max_size:
        raise HTTPException(
            status_code=413,
            detail=f"File size ({file_size} bytes) exceeds maximum ({max_size} bytes)"
        )

    if file_size == 0:
        raise HTTPException(
            status_code=400,
            detail="Uploaded file is empty"
        )

    # Validate PDF magic number
    if not file_content.startswith(b'%PDF-'):
        raise HTTPException(
            status_code=400,
            detail="File is not a valid PDF"
        )

    # Save to temporary file for processing
    temp_file = None
    try:
        with tempfile.NamedTemporaryFile(
            mode='wb',
            suffix='.pdf',
            delete=False
        ) as temp_file:
            temp_file.write(file_content)
            temp_path = temp_file.name

        # Ingest PDF
        ingester = get_pdf_ingester()
        document = await ingester.ingest(
            source=IngestionSource.PDF,
            data={
                "file_path": temp_path,
                "source_url": None,
                "metadata": {
                    "original_filename": file.filename,
                    "upload_timestamp": datetime.utcnow().isoformat(),
                },
            },
        )

        # Extract metadata from document
        metadata = document.metadata or {}

        return PDFUploadResponse(
            document_id=str(document.id),
            title=document.title,
            author=metadata.get("author"),
            pages=metadata.get("page_count", 0),
            metadata=metadata,
            status="success",
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"PDF upload failed: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail=f"PDF processing failed: {str(e)}"
        )
    finally:
        # Clean up temporary file
        if temp_file and os.path.exists(temp_path):
            try:
                os.unlink(temp_path)
            except Exception as e:
                logger.warning(f"Failed to delete temp file {temp_path}: {e}")


@router.post("/local", response_model=PDFUploadResponse)
@rate_limit("api:pdf:upload")
async def process_local_pdf(request: PDFLocalRequest):
    """
    Process a PDF file from local filesystem.

    Requires:
    - file_path: Absolute path to PDF file
    - Optional metadata overrides

    Returns:
    - document_id for tracking
    - Extracted metadata
    - Page count
    """
    # Validate file path
    if not os.path.isabs(request.file_path):
        raise HTTPException(
            status_code=400,
            detail="file_path must be an absolute path"
        )

    if not os.path.exists(request.file_path):
        raise HTTPException(
            status_code=404,
            detail=f"File not found: {request.file_path}"
        )

    if not request.file_path.lower().endswith('.pdf'):
        raise HTTPException(
            status_code=400,
            detail="Only PDF files are supported"
        )

    try:
        # Ingest PDF
        ingester = get_pdf_ingester()
        document = await ingester.ingest(
            source=IngestionSource.FILESYSTEM,
            data={
                "file_path": request.file_path,
                "source_url": None,
                "metadata": request.metadata or {},
            },
        )

        # Extract metadata
        metadata = document.metadata or {}

        return PDFUploadResponse(
            document_id=str(document.id),
            title=document.title,
            author=metadata.get("author"),
            pages=metadata.get("page_count", 0),
            metadata=metadata,
            status="success",
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Local PDF processing failed: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail=f"PDF processing failed: {str(e)}"
        )


@router.get("/{document_id}/metadata", response_model=PDFMetadataResponse)
async def get_pdf_metadata(document_id: str):
    """
    Retrieve complete metadata for an ingested PDF.

    Returns:
    - Full document metadata (author, creator, dates, etc.)
    - Page count and word count
    - Quality metrics
    - Extraction method
    - Timestamps
    """
    try:
        from src.cortex.core.database import get_document_by_id

        # Fetch document
        document = await get_document_by_id(document_id)

        if not document:
            raise HTTPException(
                status_code=404,
                detail=f"Document not found: {document_id}"
            )

        # Verify it's a PDF
        if document.source_type.value != "pdf":
            raise HTTPException(
                status_code=400,
                detail=f"Document {document_id} is not a PDF (type: {document.source_type.value})"
            )

        metadata = document.metadata or {}

        return PDFMetadataResponse(
            document_id=str(document.id),
            title=document.title,
            author=metadata.get("author"),
            creator=metadata.get("creator"),
            producer=metadata.get("producer"),
            creation_date=metadata.get("creation_date"),
            page_count=metadata.get("page_count", 0),
            total_words=metadata.get("total_words", 0),
            total_images=metadata.get("total_images", 0),
            pdf_type=metadata.get("pdf_type", "unknown"),
            extraction_method=metadata.get("extraction_method", "unknown"),
            file_name=metadata.get("file_name", "unknown.pdf"),
            created_at=document.created_at,
            metadata=metadata,
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to fetch PDF metadata: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail=f"Failed to retrieve metadata: {str(e)}"
        )


@router.get("/pages/{document_id}", response_model=PDFPagesResponse)
async def get_pdf_pages(
    document_id: str,
    include_content: bool = Query(False, description="Include full page content")
):
    """
    Get page-based chunks for a PDF.

    Returns:
    - Document → Pages → Sections structure
    - Page metadata (word count, images, annotations)
    - Page previews (or full content if include_content=true)
    """
    try:
        from src.cortex.core.database import get_document_by_id, get_chunks_by_document

        # Fetch document
        document = await get_document_by_id(document_id)

        if not document:
            raise HTTPException(
                status_code=404,
                detail=f"Document not found: {document_id}"
            )

        # Fetch chunks
        chunks = await get_chunks_by_document(document_id)

        if not chunks:
            raise HTTPException(
                status_code=404,
                detail=f"No chunks found for document {document_id}"
            )

        # Organize chunks by page
        pages_dict = {}

        for chunk in chunks:
            chunk_metadata = chunk.metadata or {}
            level = chunk_metadata.get("level", "unknown")

            if level == "page":
                page_num = chunk_metadata.get("page_number", 0)
                pages_dict[page_num] = {
                    "page_number": page_num,
                    "word_count": chunk_metadata.get("word_count", 0),
                    "images_count": chunk_metadata.get("images_count", 0),
                    "has_annotations": chunk_metadata.get("has_annotations", False),
                    "content_preview": chunk.content[:200] if not include_content else chunk.content,
                    "sections": [],
                }
            elif level == "section":
                page_num = chunk_metadata.get("page_number", 0)
                if page_num in pages_dict:
                    pages_dict[page_num]["sections"].append({
                        "section_number": chunk_metadata.get("section_number", 0),
                        "content": chunk.content if include_content else chunk.content[:200],
                        "chunk_id": str(chunk.id),
                    })

        # Convert to sorted list
        pages = [pages_dict[num] for num in sorted(pages_dict.keys())]

        return PDFPagesResponse(
            document_id=str(document.id),
            title=document.title,
            total_pages=len(pages),
            total_chunks=len(chunks),
            pages=pages,
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to fetch PDF pages: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail=f"Failed to retrieve pages: {str(e)}"
        )
