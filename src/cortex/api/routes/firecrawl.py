"""
Firecrawl API Routes - FastAPI endpoints for web documentation crawling
"""

from fastapi import APIRouter, HTTPException, Depends, BackgroundTasks
from typing import List
import logging

from src.cortex.api.models.firecrawl import (
    CrawlUrlRequest,
    CrawlUrlResponse,
    CrawlSiteRequest,
    CrawlSiteResponse,
    CrawlStatusResponse,
    HealthCheckResponse,
    CrawlJobStatus,
)
from src.cortex.ingestion.firecrawl import FirecrawlClient, FirecrawlIngester, get_firecrawl_client
from src.cortex.core.ingestion_sources import IngestionSource


logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/firecrawl", tags=["firecrawl"])


# ==================== Dependencies ====================

async def get_firecrawl_ingester() -> FirecrawlIngester:
    """Dependency to get Firecrawl ingester instance"""
    firecrawl_client = get_firecrawl_client()
    if not firecrawl_client:
        raise HTTPException(
            status_code=503,
            detail="Firecrawl client not configured. Check FIRECRAWL_API_KEY environment variable."
        )

    return FirecrawlIngester(
        firecrawl_client=firecrawl_client,
        enable_hierarchical_chunking=True,
        max_depth=3,
        max_pages=100,
    )


# ==================== Crawl Endpoints ====================

@router.post("/crawl/url", response_model=CrawlUrlResponse)
async def crawl_url(
    request: CrawlUrlRequest,
    ingester: FirecrawlIngester = Depends(get_firecrawl_ingester),
):
    """
    Crawl and ingest single URL.

    Args:
        request: URL crawl request parameters

    Returns:
        CrawlUrlResponse with document details
    """
    try:
        logger.info(f"Crawling URL: {request.url}")

        async with ingester.firecrawl_client as client:
            # Crawl URL
            result = await client.crawl_url(
                url=str(request.url),
                formats=request.formats,
                exclude_tags=request.exclude_tags,
                include_tags=request.include_tags,
            )

            # Ingest result
            document = await ingester.ingest_crawl_result(result)

        return CrawlUrlResponse(
            success=True,
            document_id=str(document.id),
            url=str(request.url),
            title=document.title,
            link_count=document.metadata.get("link_count", 0),
            quality_score=document.metadata.get("quality_score", 0.0),
            structure_score=document.metadata.get("structure_score", 0.0),
            message=f"Successfully crawled and ingested URL"
        )

    except ValueError as e:
        logger.error(f"Validation error crawling URL {request.url}: {e}")
        raise HTTPException(status_code=400, detail=str(e))

    except Exception as e:
        logger.error(f"Error crawling URL {request.url}: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to crawl URL: {str(e)}")


@router.post("/crawl/site", response_model=CrawlSiteResponse)
async def crawl_site(
    request: CrawlSiteRequest,
    background_tasks: BackgroundTasks,
    ingester: FirecrawlIngester = Depends(get_firecrawl_ingester),
):
    """
    Crawl and ingest entire site.

    Args:
        request: Site crawl request with depth and filtering options

    Returns:
        CrawlSiteResponse with ingestion summary
    """
    try:
        logger.info(
            f"Crawling site: {request.url} "
            f"(max_depth={request.max_depth}, max_pages={request.max_pages})"
        )

        async with ingester.firecrawl_client as client:
            # Start site crawl
            job = await client.crawl_site(
                url=str(request.url),
                max_depth=request.max_depth,
                max_pages=request.max_pages,
                formats=request.formats,
                exclude_tags=request.exclude_tags,
                include_tags=request.include_tags,
                exclude_paths=request.exclude_paths,
            )

            # Ingest all crawled pages
            documents = await ingester.batch_ingest_crawl_results(job.results)

        # Calculate average quality
        quality_scores = [
            doc.metadata.get("quality_score", 0.0)
            for doc in documents
        ]
        average_quality = sum(quality_scores) / len(quality_scores) if quality_scores else 0.0

        return CrawlSiteResponse(
            success=True,
            job_id=job.job_id,
            url=str(request.url),
            pages_crawled=job.pages_crawled,
            documents_created=len(documents),
            documents=[str(doc.id) for doc in documents],
            average_quality=average_quality,
            message=f"Successfully crawled {job.pages_crawled} pages and created {len(documents)} documents"
        )

    except ValueError as e:
        logger.error(f"Validation error crawling site {request.url}: {e}")
        raise HTTPException(status_code=400, detail=str(e))

    except Exception as e:
        logger.error(f"Error crawling site {request.url}: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to crawl site: {str(e)}")


@router.get("/crawl/status/{job_id}", response_model=CrawlStatusResponse)
async def get_crawl_status(
    job_id: str,
    ingester: FirecrawlIngester = Depends(get_firecrawl_ingester),
):
    """
    Get crawl job status.

    Args:
        job_id: Crawl job ID

    Returns:
        CrawlStatusResponse with job status
    """
    try:
        async with ingester.firecrawl_client as client:
            job = await client.get_job_status(job_id)

        if not job:
            raise HTTPException(
                status_code=404,
                detail=f"Crawl job {job_id} not found"
            )

        # Convert to response model
        job_status = CrawlJobStatus(
            job_id=job.job_id,
            url=job.url,
            status=job.status,
            total_pages=job.total_pages,
            pages_crawled=job.pages_crawled,
            started_at=job.started_at,
            completed_at=job.completed_at,
            error=job.error,
        )

        return CrawlStatusResponse(
            success=True,
            job=job_status,
            message=f"Crawl job status: {job.status}"
        )

    except HTTPException:
        raise

    except Exception as e:
        logger.error(f"Error getting crawl status for {job_id}: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get crawl status: {str(e)}")


# ==================== Health Check ====================

@router.get("/health", response_model=HealthCheckResponse)
async def health_check(
    ingester: FirecrawlIngester = Depends(get_firecrawl_ingester),
):
    """
    Check Firecrawl API connectivity and health.

    Returns:
        HealthCheckResponse with connection status
    """
    try:
        async with ingester.firecrawl_client as client:
            health = await client.health_check()

        return HealthCheckResponse(**health)

    except Exception as e:
        logger.error(f"Health check failed: {e}")
        return HealthCheckResponse(
            status="error",
            connected=False,
            message=f"Health check failed: {str(e)}",
            api_key_valid=False
        )
