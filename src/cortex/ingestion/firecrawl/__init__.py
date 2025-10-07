"""
Firecrawl Documentation Crawler Ingestion Module

Provides web crawling and documentation ingestion using Firecrawl API.
"""

from src.cortex.ingestion.firecrawl.client import FirecrawlClient, get_firecrawl_client
from src.cortex.ingestion.firecrawl.ingester import FirecrawlIngester

__all__ = [
    "FirecrawlClient",
    "FirecrawlIngester",
    "get_firecrawl_client",
]
