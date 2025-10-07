"""
Ebook API Routes for Synapse
Provides endpoints for EPUB ebook ingestion and retrieval.
"""

from fastapi import APIRouter, HTTPException, UploadFile, File, Query, BackgroundTasks
from typing import List, Dict, Any, Optional
from datetime import datetime
from pydantic import BaseModel, Field
import os
import tempfile
import logging

from src.cortex.ingestion.ebook import EbookIngester
from src.cortex.models.content import Document
from src.cortex.core.ingestion_sources import IngestionSource
from src.cortex.api.middleware.rate_limit import rate_limit

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/ebook", tags=["ebook"])


# Pydantic models for request/response schemas
class EbookUploadResponse(BaseModel):
    """Response for ebook upload"""
    document_id: str = Field(..., description="Created document ID")
    title: str = Field(..., description="Book title")
    author: Optional[str] = Field(None, description="Book author(s)")
    chapters: int = Field(..., description="Number of chapters")
    metadata: Dict[str, Any] = Field(..., description="Full book metadata")
    status: str = Field("success", description="Upload status")


class EbookLocalRequest(BaseModel):
    """Request for processing local EPUB file"""
    file_path: str = Field(..., description="Absolute path to EPUB file")
    metadata: Optional[Dict[str, Any]] = Field(None, description="Additional metadata")


class EbookMetadataResponse(BaseModel):
    """Response for ebook metadata"""
    document_id: str
    title: str
    author: Optional[str] = None
    publisher: Optional[str] = None
    publication_date: Optional[str] = None
    isbn: Optional[str] = None
    language: Optional[str] = None
    description: Optional[str] = None
    subjects: Optional[List[str]] = None
    chapters: int
    file_name: str
    created_at: datetime
    metadata: Dict[str, Any]


class ChapterInfo(BaseModel):
    """Chapter information"""
    chapter_number: int
    title: str
    content_preview: str = Field(..., description="First 200 chars of content")
    word_count: int


class EbookChunksResponse(BaseModel):
    """Response for ebook chunks with hierarchy"""
    document_id: str
    title: str
    total_chunks: int
    chapters: List[Dict[str, Any]] = Field(..., description="Hierarchical chapter structure")


# Global ingester instance
_ebook_ingester: Optional[EbookIngester] = None


def get_ebook_ingester() -> EbookIngester:
    """Get or create ebook ingester instance"""
    global _ebook_ingester

    if _ebook_ingester is None:
        _ebook_ingester = EbookIngester(
            chunk_size=1024,
            chunk_overlap=100,
            max_file_size=50 * 1024 * 1024,  # 50MB
            enable_hierarchical_chunking=True,
            preserve_toc=True,
        )

    return _ebook_ingester


@router.post("/upload", response_model=EbookUploadResponse)
@rate_limit("api:ebook:upload")
async def upload_ebook(
    file: UploadFile = File(..., description="EPUB file to upload"),
    background_tasks: BackgroundTasks = None,
):
    """
    Upload and process an EPUB file.

    Accepts:
    - multipart/form-data with EPUB file
    - Max file size: 50MB

    Returns:
    - document_id for tracking
    - Extracted metadata (author, publisher, ISBN, etc.)
    - Chapter count
    - Processing status
    """
    # Validate file extension
    if not file.filename.lower().endswith('.epub'):
        raise HTTPException(
            status_code=400,
            detail="Only EPUB files are supported. Received: " + file.filename
        )

    # Validate MIME type
    content_type = file.content_type
    valid_types = ['application/epub+zip', 'application/octet-stream']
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
    max_size = 50 * 1024 * 1024  # 50MB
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

    # Save to temporary file for processing
    temp_file = None
    try:
        with tempfile.NamedTemporaryFile(
            mode='wb',
            suffix='.epub',
            delete=False
        ) as temp_file:
            temp_file.write(file_content)
            temp_path = temp_file.name

        # Ingest ebook
        ingester = get_ebook_ingester()
        document = await ingester.ingest(
            source=IngestionSource.EBOOK,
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

        return EbookUploadResponse(
            document_id=str(document.id),
            title=document.title,
            author=metadata.get("author"),
            chapters=metadata.get("chapters", 0),
            metadata=metadata,
            status="success",
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Ebook upload failed: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail=f"Ebook processing failed: {str(e)}"
        )
    finally:
        # Clean up temporary file
        if temp_file and os.path.exists(temp_path):
            try:
                os.unlink(temp_path)
            except Exception as e:
                logger.warning(f"Failed to delete temp file {temp_path}: {e}")


@router.post("/local", response_model=EbookUploadResponse)
@rate_limit("api:ebook:upload")
async def process_local_ebook(request: EbookLocalRequest):
    """
    Process an EPUB file from local filesystem.

    Requires:
    - file_path: Absolute path to EPUB file
    - Optional metadata overrides

    Returns:
    - document_id for tracking
    - Extracted metadata
    - Chapter count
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

    if not request.file_path.lower().endswith('.epub'):
        raise HTTPException(
            status_code=400,
            detail="Only EPUB files are supported"
        )

    try:
        # Ingest ebook
        ingester = get_ebook_ingester()
        document = await ingester.ingest(
            source=IngestionSource.EBOOK,
            data={
                "file_path": request.file_path,
                "source_url": None,
                "metadata": request.metadata or {},
            },
        )

        # Extract metadata
        metadata = document.metadata or {}

        return EbookUploadResponse(
            document_id=str(document.id),
            title=document.title,
            author=metadata.get("author"),
            chapters=metadata.get("chapters", 0),
            metadata=metadata,
            status="success",
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Local ebook processing failed: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail=f"Ebook processing failed: {str(e)}"
        )


@router.get("/{document_id}/metadata", response_model=EbookMetadataResponse)
async def get_ebook_metadata(document_id: str):
    """
    Retrieve complete metadata for an ingested ebook.

    Returns:
    - Full bibliographic metadata (author, publisher, ISBN, etc.)
    - Chapter count and structure info
    - Quality metrics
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

        # Verify it's an ebook
        if document.source_type.value != "ebook":
            raise HTTPException(
                status_code=400,
                detail=f"Document {document_id} is not an ebook (type: {document.source_type.value})"
            )

        metadata = document.metadata or {}

        return EbookMetadataResponse(
            document_id=str(document.id),
            title=document.title,
            author=metadata.get("author"),
            publisher=metadata.get("publisher"),
            publication_date=metadata.get("publication_date"),
            isbn=metadata.get("isbn"),
            language=metadata.get("language"),
            description=metadata.get("description"),
            subjects=metadata.get("subjects"),
            chapters=metadata.get("chapters", 0),
            file_name=metadata.get("file_name", "unknown.epub"),
            created_at=document.created_at,
            metadata=metadata,
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to fetch ebook metadata: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail=f"Failed to retrieve metadata: {str(e)}"
        )


@router.get("/chunks/{document_id}", response_model=EbookChunksResponse)
async def get_ebook_chunks(
    document_id: str,
    include_content: bool = Query(False, description="Include full chunk content")
):
    """
    Get hierarchical chunks for an ebook.

    Returns:
    - Book → Chapters → Sections structure
    - Chapter metadata
    - Section previews (or full content if include_content=true)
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

        # Organize chunks hierarchically
        chapters_dict = {}

        for chunk in chunks:
            chunk_metadata = chunk.metadata or {}
            level = chunk_metadata.get("level", "unknown")

            if level == "chapter":
                chapter_num = chunk_metadata.get("chapter_number", 0)
                chapters_dict[chapter_num] = {
                    "chapter_number": chapter_num,
                    "title": chunk_metadata.get("chapter_title", f"Chapter {chapter_num}"),
                    "content_preview": chunk.content[:200] if not include_content else chunk.content,
                    "sections": [],
                }
            elif level == "section":
                chapter_num = chunk_metadata.get("chapter_number", 0)
                if chapter_num in chapters_dict:
                    chapters_dict[chapter_num]["sections"].append({
                        "section_number": chunk_metadata.get("section_number", 0),
                        "content": chunk.content if include_content else chunk.content[:200],
                        "chunk_id": str(chunk.id),
                    })

        # Convert to sorted list
        chapters = [chapters_dict[num] for num in sorted(chapters_dict.keys())]

        return EbookChunksResponse(
            document_id=str(document.id),
            title=document.title,
            total_chunks=len(chunks),
            chapters=chapters,
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to fetch ebook chunks: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail=f"Failed to retrieve chunks: {str(e)}"
        )
