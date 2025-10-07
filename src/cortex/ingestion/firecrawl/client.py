"""
Firecrawl API Client Wrapper

Async wrapper for firecrawl-py with:
- Asyncio concurrency support
- Rate limit handling
- Depth-based crawling
- Tag/path filtering
- Multiple format extraction (markdown, HTML, links)
"""

import asyncio
import logging
import os
from typing import Dict, Any, Optional, List, Set
from datetime import datetime
from dataclasses import dataclass
from enum import Enum

try:
    from firecrawl import FirecrawlApp
except ImportError:
    FirecrawlApp = None

logger = logging.getLogger(__name__)


class CrawlFormat(str, Enum):
    """Output format for crawled content"""
    MARKDOWN = "markdown"
    HTML = "html"
    LINKS = "links"
    ALL = "all"


@dataclass
class CrawlResult:
    """Result from a single page crawl"""
    url: str
    title: str
    markdown: Optional[str] = None
    html: Optional[str] = None
    links: List[str] = None
    metadata: Dict[str, Any] = None
    crawled_at: datetime = None

    def __post_init__(self):
        if self.links is None:
            self.links = []
        if self.metadata is None:
            self.metadata = {}
        if self.crawled_at is None:
            self.crawled_at = datetime.utcnow()


@dataclass
class CrawlJob:
    """Crawl job tracking"""
    job_id: str
    url: str
    status: str  # 'pending', 'running', 'completed', 'failed'
    total_pages: int = 0
    pages_crawled: int = 0
    results: List[CrawlResult] = None
    error: Optional[str] = None
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None

    def __post_init__(self):
        if self.results is None:
            self.results = []


class FirecrawlClient:
    """
    Async Firecrawl API client with advanced crawling features.

    Features:
    - Depth-limited crawling
    - Tag include/exclude filtering
    - Path exclusion patterns
    - Asyncio concurrency
    - Rate limit handling
    - Multiple format extraction
    """

    def __init__(
        self,
        api_key: Optional[str] = None,
        max_depth: int = 3,
        max_pages: int = 100,
        concurrent_requests: int = 5,
        request_timeout: int = 30,
    ):
        """
        Initialize Firecrawl client.

        Args:
            api_key: Firecrawl API key (defaults to FIRECRAWL_API_KEY env var)
            max_depth: Maximum crawl depth
            max_pages: Maximum pages to crawl
            concurrent_requests: Max concurrent requests
            request_timeout: Request timeout in seconds
        """
        if FirecrawlApp is None:
            raise RuntimeError(
                "firecrawl-py not installed. Install with: pip install firecrawl-py>=0.0.5"
            )

        self.api_key = api_key or os.getenv("FIRECRAWL_API_KEY")
        if not self.api_key:
            raise ValueError(
                "Firecrawl API key required. Set FIRECRAWL_API_KEY environment variable "
                "or pass api_key parameter."
            )

        self.max_depth = max_depth
        self.max_pages = max_pages
        self.concurrent_requests = concurrent_requests
        self.request_timeout = request_timeout

        self._client = None
        self._semaphore = asyncio.Semaphore(concurrent_requests)
        self._active_jobs: Dict[str, CrawlJob] = {}

    async def __aenter__(self):
        """Async context manager entry"""
        self._client = FirecrawlApp(api_key=self.api_key)
        return self

    async def __aexit__(self, exc_type, exc_val, exc_tb):
        """Async context manager exit"""
        self._client = None

    async def crawl_url(
        self,
        url: str,
        formats: List[CrawlFormat] = None,
        exclude_tags: List[str] = None,
        include_tags: List[str] = None,
        exclude_paths: List[str] = None,
        depth: Optional[int] = None,
    ) -> CrawlResult:
        """
        Crawl single URL.

        Args:
            url: URL to crawl
            formats: List of output formats (markdown, html, links)
            exclude_tags: HTML tags to exclude
            include_tags: HTML tags to include
            exclude_paths: URL path patterns to exclude
            depth: Override default max_depth

        Returns:
            CrawlResult with extracted content
        """
        if formats is None:
            formats = [CrawlFormat.MARKDOWN, CrawlFormat.LINKS]

        async with self._semaphore:
            try:
                logger.info(f"Crawling URL: {url}")

                # Build scrape params
                params = {
                    "url": url,
                    "formats": [f.value for f in formats if f != CrawlFormat.ALL],
                }

                # Add filters if specified
                if exclude_tags:
                    params["excludeTags"] = exclude_tags
                if include_tags:
                    params["onlyIncludeTags"] = include_tags

                # Execute scrape
                loop = asyncio.get_event_loop()
                result = await loop.run_in_executor(
                    None,
                    lambda: self._client.scrape_url(**params)
                )

                # Parse result
                crawl_result = CrawlResult(
                    url=url,
                    title=result.get("metadata", {}).get("title", url),
                    markdown=result.get("markdown"),
                    html=result.get("html"),
                    links=result.get("links", []),
                    metadata=result.get("metadata", {}),
                )

                logger.info(f"Successfully crawled {url} ({len(crawl_result.markdown or '')} chars)")
                return crawl_result

            except Exception as e:
                logger.error(f"Failed to crawl {url}: {e}")
                raise

    async def crawl_site(
        self,
        url: str,
        max_depth: Optional[int] = None,
        max_pages: Optional[int] = None,
        formats: List[CrawlFormat] = None,
        exclude_tags: List[str] = None,
        include_tags: List[str] = None,
        exclude_paths: List[str] = None,
    ) -> CrawlJob:
        """
        Crawl entire site with depth and filtering.

        Args:
            url: Starting URL
            max_depth: Maximum crawl depth (default: self.max_depth)
            max_pages: Maximum pages to crawl (default: self.max_pages)
            formats: Output formats
            exclude_tags: HTML tags to exclude
            include_tags: HTML tags to include
            exclude_paths: URL path patterns to exclude

        Returns:
            CrawlJob with crawl status and results
        """
        if formats is None:
            formats = [CrawlFormat.MARKDOWN, CrawlFormat.LINKS]

        max_depth = max_depth or self.max_depth
        max_pages = max_pages or self.max_pages

        # Generate job ID
        job_id = f"crawl_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}_{url.split('//')[1].split('/')[0]}"

        # Create job
        job = CrawlJob(
            job_id=job_id,
            url=url,
            status="pending",
            started_at=datetime.utcnow(),
        )
        self._active_jobs[job_id] = job

        try:
            job.status = "running"
            logger.info(f"Starting site crawl: {url} (max_depth={max_depth}, max_pages={max_pages})")

            # Build crawl params
            params = {
                "url": url,
                "params": {
                    "limit": max_pages,
                    "maxDepth": max_depth,
                },
            }

            # Add format params
            if formats and CrawlFormat.ALL not in formats:
                params["params"]["formats"] = [f.value for f in formats]

            # Add filters
            if exclude_tags:
                params["params"]["excludeTags"] = exclude_tags
            if include_tags:
                params["params"]["onlyIncludeTags"] = include_tags
            if exclude_paths:
                params["params"]["excludePaths"] = exclude_paths

            # Execute crawl
            loop = asyncio.get_event_loop()
            crawl_response = await loop.run_in_executor(
                None,
                lambda: self._client.crawl_url(**params)
            )

            # Wait for crawl completion and get results
            crawl_id = crawl_response.get("id")
            results = await self._wait_for_crawl(crawl_id)

            # Parse results
            for item in results:
                crawl_result = CrawlResult(
                    url=item.get("url", url),
                    title=item.get("metadata", {}).get("title", item.get("url", "")),
                    markdown=item.get("markdown"),
                    html=item.get("html"),
                    links=item.get("links", []),
                    metadata=item.get("metadata", {}),
                )
                job.results.append(crawl_result)
                job.pages_crawled += 1

            job.total_pages = len(job.results)
            job.status = "completed"
            job.completed_at = datetime.utcnow()

            logger.info(
                f"Site crawl completed: {url} "
                f"({job.total_pages} pages in {(job.completed_at - job.started_at).total_seconds():.1f}s)"
            )

            return job

        except Exception as e:
            logger.error(f"Site crawl failed for {url}: {e}")
            job.status = "failed"
            job.error = str(e)
            job.completed_at = datetime.utcnow()
            raise

    async def _wait_for_crawl(
        self,
        crawl_id: str,
        poll_interval: int = 2,
        max_wait: int = 300,
    ) -> List[Dict[str, Any]]:
        """
        Wait for crawl job to complete.

        Args:
            crawl_id: Firecrawl crawl job ID
            poll_interval: Polling interval in seconds
            max_wait: Maximum wait time in seconds

        Returns:
            List of crawl results
        """
        loop = asyncio.get_event_loop()
        start_time = datetime.utcnow()

        while True:
            # Check timeout
            elapsed = (datetime.utcnow() - start_time).total_seconds()
            if elapsed > max_wait:
                raise TimeoutError(f"Crawl {crawl_id} exceeded max wait time ({max_wait}s)")

            # Check status
            status = await loop.run_in_executor(
                None,
                lambda: self._client.check_crawl_status(crawl_id)
            )

            if status.get("status") == "completed":
                return status.get("data", [])
            elif status.get("status") == "failed":
                raise RuntimeError(f"Crawl {crawl_id} failed: {status.get('error')}")

            # Wait before next poll
            await asyncio.sleep(poll_interval)

    async def get_job_status(self, job_id: str) -> Optional[CrawlJob]:
        """Get crawl job status"""
        return self._active_jobs.get(job_id)

    async def cancel_job(self, job_id: str) -> bool:
        """Cancel crawl job"""
        job = self._active_jobs.get(job_id)
        if job and job.status == "running":
            job.status = "cancelled"
            job.completed_at = datetime.utcnow()
            return True
        return False

    async def health_check(self) -> Dict[str, Any]:
        """Check Firecrawl API health"""
        try:
            # Test with simple scrape
            result = await self.crawl_url(
                "https://example.com",
                formats=[CrawlFormat.MARKDOWN]
            )

            return {
                "status": "healthy",
                "connected": True,
                "message": "Successfully connected to Firecrawl API",
                "api_key_valid": True,
            }
        except Exception as e:
            return {
                "status": "error",
                "connected": False,
                "message": f"Firecrawl API health check failed: {str(e)}",
                "api_key_valid": False,
            }


def get_firecrawl_client() -> Optional[FirecrawlClient]:
    """
    Get Firecrawl client instance.

    Returns:
        FirecrawlClient if API key configured, None otherwise
    """
    api_key = os.getenv("FIRECRAWL_API_KEY")
    if not api_key:
        logger.warning("FIRECRAWL_API_KEY not set. Firecrawl client unavailable.")
        return None

    return FirecrawlClient(api_key=api_key)
