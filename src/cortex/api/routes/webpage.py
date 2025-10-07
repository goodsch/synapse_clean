"""
Webpage API Routes for Synapse
Provides endpoints for webpage ingestion and retrieval.
"""

from fastapi import APIRouter, HTTPException, Query, BackgroundTasks
from typing import List, Dict, Any, Optional
from datetime import datetime
from pydantic import BaseModel, Field, HttpUrl
import logging

from src.cortex.ingestion.webpage import WebpageIngester
from src.cortex.models.content import Document
from src.cortex.core.ingestion_sources import IngestionSource
from src.cortex.api.middleware.rate_limit import rate_limit

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/webpage", tags=["webpage"])


# Pydantic models for request/response schemas
class WebpageFetchRequest(BaseModel):
    """Request for fetching a webpage"""
    url: HttpUrl = Field(..., description="URL of the webpage to fetch")
    metadata: Optional[Dict[str, Any]] = Field(None, description="Additional metadata")
    respect_robots_txt: bool = Field(True, description="Check robots.txt before fetching")


class WebpageFetchResponse(BaseModel):
    """Response for webpage fetch"""
    document_id: str = Field(..., description="Created document ID")
    title: str = Field(..., description="Page title")
    url: str = Field(..., description="Fetched URL")
    description: Optional[str] = Field(None, description="Page description")
    author: Optional[str] = Field(None, description="Page author")
    publication_date: Optional[str] = Field(None, description="Publication date")
    word_count: int = Field(..., description="Word count")
    metadata: Dict[str, Any] = Field(..., description="Full page metadata")
    status: str = Field("success", description="Fetch status")


class WebpageMetadataResponse(BaseModel):
    """Response for webpage metadata"""
    document_id: str
    title: str
    url: str
    canonical_url: Optional[str] = None
    description: Optional[str] = None
    author: Optional[str] = None
    publication_date: Optional[str] = None
    site_name: Optional[str] = None
    language: Optional[str] = None
    keywords: Optional[List[str]] = None
    word_count: int
    fetched_at: datetime
    metadata: Dict[str, Any]


class BatchWebpageRequest(BaseModel):
    """Request for batch webpage fetching"""
    urls: List[HttpUrl] = Field(..., description="List of URLs to fetch", max_items=10)
    respect_robots_txt: bool = Field(True, description="Check robots.txt before fetching")
    metadata: Optional[Dict[str, Any]] = Field(None, description="Metadata for all URLs")


class BatchWebpageResponse(BaseModel):
    """Response for batch webpage fetch"""
    total: int = Field(..., description="Total URLs requested")
    succeeded: int = Field(..., description="Successfully fetched")
    failed: int = Field(..., description="Failed to fetch")
    documents: List[WebpageFetchResponse] = Field(..., description="Fetched documents")
    errors: List[Dict[str, Any]] = Field(..., description="Error details")


# Global ingester instance
_webpage_ingester: Optional[WebpageIngester] = None


def get_webpage_ingester() -> WebpageIngester:
    """Get or create webpage ingester instance"""
    global _webpage_ingester

    if _webpage_ingester is None:
        _webpage_ingester = WebpageIngester(
            chunk_size=512,
            chunk_overlap=50,
            max_file_size=10 * 1024 * 1024,  # 10MB
            timeout=30,
            respect_robots_txt=True,
            enable_hierarchical_chunking=True,
        )

    return _webpage_ingester


@router.post("/fetch", response_model=WebpageFetchResponse)
@rate_limit("api:webpage:fetch")
async def fetch_webpage(
    request: WebpageFetchRequest,
    background_tasks: BackgroundTasks = None,
):
    """
    Fetch and process a webpage from URL.

    Features:
    - Async HTML fetching
    - Metadata extraction (title, author, description, date)
    - robots.txt compliance checking
    - Content cleaning and extraction
    - Hierarchical chunking

    Accepts:
    - url: Webpage URL to fetch
    - metadata: Optional additional metadata
    - respect_robots_txt: Check robots.txt (default: true)

    Returns:
    - document_id for tracking
    - Extracted metadata
    - Content statistics
    """
    url = str(request.url)

    try:
        # Ingest webpage
        ingester = get_webpage_ingester()

        # Override robots.txt setting if requested
        original_setting = ingester.respect_robots_txt
        ingester.respect_robots_txt = request.respect_robots_txt

        try:
            document = await ingester.ingest(
                source=IngestionSource.WEBPAGE,
                data={
                    "url": url,
                    "metadata": request.metadata or {},
                },
            )
        finally:
            # Restore original setting
            ingester.respect_robots_txt = original_setting

        # Extract metadata
        metadata = document.metadata or {}

        return WebpageFetchResponse(
            document_id=str(document.id),
            title=document.title,
            url=url,
            description=metadata.get("description"),
            author=metadata.get("author"),
            publication_date=metadata.get("publication_date"),
            word_count=metadata.get("word_count", 0),
            metadata=metadata,
            status="success",
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Webpage fetch failed for {url}: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail=f"Failed to fetch webpage: {str(e)}"
        )


@router.post("/batch", response_model=BatchWebpageResponse)
@rate_limit("api:webpage:batch")
async def batch_fetch_webpages(
    request: BatchWebpageRequest,
    background_tasks: BackgroundTasks = None,
):
    """
    Fetch multiple webpages in batch.

    Accepts:
    - urls: List of URLs (max 10)
    - respect_robots_txt: Check robots.txt for all URLs
    - metadata: Common metadata for all pages

    Returns:
    - List of successfully fetched documents
    - Error details for failed fetches
    - Statistics
    """
    if len(request.urls) > 10:
        raise HTTPException(
            status_code=400,
            detail="Maximum 10 URLs per batch request"
        )

    ingester = get_webpage_ingester()
    documents = []
    errors = []

    # Override robots.txt setting if requested
    original_setting = ingester.respect_robots_txt
    ingester.respect_robots_txt = request.respect_robots_txt

    try:
        for idx, url in enumerate(request.urls):
            try:
                document = await ingester.ingest(
                    source=IngestionSource.WEBPAGE,
                    data={
                        "url": str(url),
                        "metadata": request.metadata or {},
                    },
                )

                metadata = document.metadata or {}
                documents.append(WebpageFetchResponse(
                    document_id=str(document.id),
                    title=document.title,
                    url=str(url),
                    description=metadata.get("description"),
                    author=metadata.get("author"),
                    publication_date=metadata.get("publication_date"),
                    word_count=metadata.get("word_count", 0),
                    metadata=metadata,
                    status="success",
                ))

            except Exception as e:
                logger.error(f"Failed to fetch URL {url}: {str(e)}")
                errors.append({
                    "index": idx,
                    "url": str(url),
                    "error": str(e),
                })

    finally:
        # Restore original setting
        ingester.respect_robots_txt = original_setting

    return BatchWebpageResponse(
        total=len(request.urls),
        succeeded=len(documents),
        failed=len(errors),
        documents=documents,
        errors=errors,
    )


@router.get("/{document_id}/metadata", response_model=WebpageMetadataResponse)
async def get_webpage_metadata(document_id: str):
    """
    Retrieve complete metadata for an ingested webpage.

    Returns:
    - Full page metadata (title, author, description, etc.)
    - Publication details
    - Content statistics
    - Fetch timestamp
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

        # Verify it's a webpage
        if document.source_type.value != "webpage":
            raise HTTPException(
                status_code=400,
                detail=f"Document {document_id} is not a webpage (type: {document.source_type.value})"
            )

        metadata = document.metadata or {}

        return WebpageMetadataResponse(
            document_id=str(document.id),
            title=document.title,
            url=metadata.get("url", document.source_identifier),
            canonical_url=metadata.get("canonical_url"),
            description=metadata.get("description"),
            author=metadata.get("author"),
            publication_date=metadata.get("publication_date"),
            site_name=metadata.get("site_name"),
            language=metadata.get("language"),
            keywords=metadata.get("keywords"),
            word_count=metadata.get("word_count", 0),
            fetched_at=document.created_at,
            metadata=metadata,
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to fetch webpage metadata: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail=f"Failed to retrieve metadata: {str(e)}"
        )


@router.get("/health")
async def webpage_health():
    """
    Health check for webpage ingestion service.

    Returns:
    - Service status
    - Session state
    """
    ingester = get_webpage_ingester()

    session_state = "closed"
    if ingester._session and not ingester._session.closed:
        session_state = "open"

    return {
        "status": "healthy",
        "service": "webpage_ingestion",
        "session_state": session_state,
        "robots_cache_size": len(ingester._robots_cache),
        "respect_robots_txt": ingester.respect_robots_txt,
    }
