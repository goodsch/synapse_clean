"""
Firecrawl Test Data and Mock Fixtures

Provides mock Firecrawl data for testing without live API access.
"""

from datetime import datetime, timezone
from typing import List, Dict, Any, Optional
from uuid import uuid4
from urllib.parse import urlparse


# ==================== Mock Data Generators ====================

def create_mock_scrape_result(
    url: str,
    title: Optional[str] = None,
    content: Optional[str] = None,
    include_markdown: bool = True
) -> Dict[str, Any]:
    """Create mock Firecrawl scrape result"""

    parsed_url = urlparse(url)
    domain = parsed_url.netloc or "example.com"
    path = parsed_url.path or "/"

    return {
        'url': url,
        'metadata': {
            'title': title or f'Page at {path}',
            'description': f'Mock page description for {url}',
            'og_image': f'https://{domain}/og-image.png',
            'og_title': title or f'Page at {path}',
            'og_description': f'Mock Open Graph description',
            'language': 'en',
            'sourceURL': url,
            'statusCode': 200
        },
        'content': content or f'# {title or "Mock Page"}\n\nThis is mock content scraped from {url}.\n\n' + ('Mock paragraph text. ' * 20),
        'markdown': (content or f'# {title or "Mock Page"}\n\nMock markdown content.') if include_markdown else None,
        'html': f'<html><head><title>{title or "Mock"}</title></head><body><h1>{title or "Mock"}</h1><p>Mock HTML content</p></body></html>',
        'linksOnPage': [
            f'https://{domain}/page1',
            f'https://{domain}/page2',
            f'https://{domain}/page3'
        ],
        'screenshot': None
    }


def create_mock_crawl_result(
    base_url: str,
    num_pages: int = 5
) -> List[Dict[str, Any]]:
    """Create mock Firecrawl crawl result with multiple pages"""

    parsed_url = urlparse(base_url)
    domain = parsed_url.netloc or "example.com"

    results = []

    for i in range(num_pages):
        url = f'https://{domain}/page{i+1}'

        result = create_mock_scrape_result(
            url=url,
            title=f'Page {i+1}',
            content=f'# Page {i+1}\n\nContent for page {i+1}. ' + ('Mock text. ' * 30)
        )

        results.append(result)

    return results


# ==================== Mock Firecrawl Client ====================

class MockFirecrawlClient:
    """Mock Firecrawl client for testing without live API"""

    def __init__(self, api_key: str = "mock_api_key"):
        self.api_key = api_key
        self.api_url = "https://api.firecrawl.dev/v1"

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc_val, exc_tb):
        pass

    async def scrape_url(
        self,
        url: str,
        formats: Optional[List[str]] = None,
        include_tags: Optional[List[str]] = None,
        exclude_tags: Optional[List[str]] = None,
        wait_for: Optional[int] = None
    ) -> Dict[str, Any]:
        """Mock scrape single URL"""
        return create_mock_scrape_result(url)

    async def crawl_site(
        self,
        url: str,
        max_pages: int = 10,
        include_patterns: Optional[List[str]] = None,
        exclude_patterns: Optional[List[str]] = None,
        allow_backward_links: bool = False
    ) -> List[Dict[str, Any]]:
        """Mock crawl entire site"""
        return create_mock_crawl_result(url, min(max_pages, 10))

    async def batch_scrape(
        self,
        urls: List[str],
        formats: Optional[List[str]] = None
    ) -> List[Dict[str, Any]]:
        """Mock batch scrape multiple URLs"""
        return [create_mock_scrape_result(url) for url in urls]

    async def health_check(self) -> Dict[str, Any]:
        """Mock health check"""
        return {
            'status': 'healthy',
            'connected': True,
            'api_url': self.api_url,
            'message': 'Mock Firecrawl client active'
        }


def create_mock_firecrawl_webhook_payload(
    job_id: str,
    status: str = "completed",
    pages: int = 5
) -> Dict[str, Any]:
    """Create mock webhook payload from Firecrawl"""
    return {
        'jobId': job_id,
        'status': status,
        'current': pages,
        'total': pages,
        'data': create_mock_crawl_result("https://example.com", pages)
    }
