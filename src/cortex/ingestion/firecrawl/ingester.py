"""
FirecrawlIngester - Web Documentation Crawler Ingestion

Extends BaseIngester to handle web documentation with:
- Depth-limited site crawling
- Tag/path filtering
- Multiple format extraction (markdown, HTML, links)
- Link relationship mapping (precedes, maps_to, depends_on)
- Quality scoring based on structure
"""

import logging
from typing import Dict, Any, Optional, List
from datetime import datetime
import re
from urllib.parse import urlparse, urljoin

# Local imports
from src.cortex.models.content import (
    Document,
    DocumentCreate,
    SourceType,
)
from src.cortex.core.ingestion_sources import (
    IngestionSource,
    get_source_config,
)
from src.cortex.ingestion.base import BaseIngester
from src.cortex.ingestion.firecrawl.client import (
    FirecrawlClient,
    CrawlResult,
    CrawlFormat,
)

logger = logging.getLogger(__name__)


class FirecrawlIngester(BaseIngester):
    """
    Web documentation crawler ingester.

    Handles:
    - Documentation site crawling
    - Markdown/HTML extraction
    - Link relationship mapping
    - Depth-limited crawling
    - Tag/path filtering
    - Neo4j relationship mapping:
      - precedes: Sequential page order
      - maps_to: URL redirects/aliases
      - depends_on: Required reading order
      - part_of: Section hierarchy
    """

    def __init__(
        self,
        firecrawl_client: Optional[FirecrawlClient] = None,
        chunk_size: int = 512,
        chunk_overlap: int = 50,
        max_file_size: int = 50 * 1024 * 1024,
        enable_hierarchical_chunking: bool = True,
        max_depth: int = 3,
        max_pages: int = 100,
        **kwargs
    ):
        """
        Initialize Firecrawl ingester.

        Args:
            firecrawl_client: Optional FirecrawlClient instance
            chunk_size: Target chunk size in tokens
            chunk_overlap: Overlap between chunks
            max_file_size: Maximum file size in bytes
            enable_hierarchical_chunking: Enable parent/child chunks
            max_depth: Maximum crawl depth
            max_pages: Maximum pages to crawl
            **kwargs: Additional arguments for BaseIngester
        """
        super().__init__(
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap,
            max_file_size=max_file_size,
            enable_hierarchical_chunking=enable_hierarchical_chunking,
            **kwargs
        )

        self.firecrawl_client = firecrawl_client
        self.max_depth = max_depth
        self.max_pages = max_pages

    async def validate_source(
        self,
        source: IngestionSource,
        data: Dict[str, Any]
    ) -> bool:
        """
        Validate Firecrawl crawl data.

        Args:
            source: Must be IngestionSource.WEB_CLIPPER
            data: Crawl data

        Returns:
            True if validation passes

        Raises:
            ValueError: If validation fails
        """
        # Verify source type
        if source != IngestionSource.WEB_CLIPPER:
            raise ValueError(f"Expected WEB_CLIPPER source, got {source.value}")

        # Check required fields
        if "url" not in data:
            raise ValueError("Must provide URL to crawl")

        # Validate URL format
        url = data["url"]
        parsed = urlparse(url)
        if not parsed.scheme or not parsed.netloc:
            raise ValueError(f"Invalid URL format: {url}")

        # Validate content availability
        if "markdown" not in data and "html" not in data:
            raise ValueError("Must have either markdown or HTML content")

        return True

    async def ingest(
        self,
        source: IngestionSource,
        data: Dict[str, Any],
    ) -> Document:
        """
        Ingest web page/documentation into document system.

        Args:
            source: IngestionSource.WEB_CLIPPER
            data: Crawl data dictionary

        Returns:
            Created Document object

        Raises:
            ValueError: If ingestion fails
        """
        logger.info(f"Ingesting web page: {data.get('url', 'unknown')}")

        # Extract metadata
        url = data.get("url")
        title = data.get("title", self._extract_title_from_url(url))

        # Build content from markdown or HTML
        content = data.get("markdown") or data.get("html", "")

        # Add metadata section
        content_parts = [f"# {title}\n"]

        # Add source URL
        content_parts.append(f"**Source:** {url}\n")

        # Add crawl metadata
        metadata_lines = []
        if data.get("crawled_at"):
            metadata_lines.append(f"**Crawled:** {data['crawled_at']}")

        if metadata_lines:
            content_parts.append("\n".join(metadata_lines))
            content_parts.append("\n---\n")

        # Add main content
        content_parts.append(content)

        # Combine all content
        full_content = "\n".join(content_parts).strip()

        if not full_content or len(full_content) < 50:
            raise ValueError(f"Failed to extract sufficient content from {url}")

        # Determine source type
        source_type = SourceType.WEB

        # Prepare base metadata
        base_metadata = {
            "url": url,
            "title": title,
            "content_type": "documentation",
            "crawl_depth": data.get("depth", 0),
            "domain": urlparse(url).netloc,
        }

        # Add optional metadata
        if data.get("metadata"):
            base_metadata.update(data["metadata"])

        # Extract and store links
        links = data.get("links", [])
        if links:
            base_metadata["links"] = links
            base_metadata["link_count"] = len(links)

        # Calculate structure score
        structure_score = self._calculate_structure_score(full_content)
        base_metadata["structure_score"] = structure_score

        # Build category from URL path
        category = self._build_category_from_url(url)
        if category:
            base_metadata["category"] = category

        # Neo4j relationship data (for link navigation)
        base_metadata["neo4j_relationships"] = self._build_relationship_data(url, links, data)

        # Enrich metadata with source-specific fields
        enriched_metadata = await self.enrich_metadata(
            source=source,
            base_metadata=base_metadata,
            content=full_content,
        )

        # Create document
        document = await self._create_document(DocumentCreate(
            title=title,
            content=full_content,
            source_type=source_type,
            source_uri=url,
            metadata=enriched_metadata,
        ))

        logger.info(
            f"Successfully ingested web page {url} "
            f"as document {document.id} ({len(links)} links)"
        )

        return document

    def _extract_title_from_url(self, url: str) -> str:
        """Extract human-readable title from URL"""
        parsed = urlparse(url)
        path = parsed.path.rstrip('/')

        if path:
            # Get last path segment
            title = path.split('/')[-1]
            # Replace hyphens/underscores with spaces
            title = re.sub(r'[-_]', ' ', title)
            # Capitalize words
            title = title.title()
            return title

        # Fallback to domain
        return parsed.netloc

    def _calculate_structure_score(self, content: str) -> float:
        """
        Calculate structure quality score (0-1) for web content.

        Factors:
        - Headings (30%)
        - Lists (20%)
        - Code blocks (20%)
        - Links (15%)
        - Paragraphs (15%)

        Args:
            content: Page content

        Returns:
            Structure score (0-1)
        """
        score = 0.0

        # Headings (max 0.3)
        heading_count = len(re.findall(r'^#{1,6}\s', content, re.MULTILINE))
        if heading_count > 5:
            score += 0.3
        elif heading_count > 3:
            score += 0.2
        elif heading_count > 0:
            score += 0.1

        # Lists (max 0.2)
        list_count = len(re.findall(r'^\s*[-*+]\s', content, re.MULTILINE))
        if list_count > 10:
            score += 0.2
        elif list_count > 5:
            score += 0.1

        # Code blocks (max 0.2)
        code_count = len(re.findall(r'```[\s\S]*?```', content))
        inline_code_count = len(re.findall(r'`[^`]+`', content))
        if code_count > 3 or inline_code_count > 10:
            score += 0.2
        elif code_count > 0 or inline_code_count > 5:
            score += 0.1

        # Links (max 0.15)
        link_count = len(re.findall(r'\[([^\]]+)\]\(([^)]+)\)', content))
        if link_count > 10:
            score += 0.15
        elif link_count > 5:
            score += 0.1
        elif link_count > 0:
            score += 0.05

        # Paragraphs (max 0.15)
        paragraph_count = len(re.split(r'\n\n+', content))
        if paragraph_count > 5:
            score += 0.15
        elif paragraph_count > 2:
            score += 0.1
        elif paragraph_count > 0:
            score += 0.05

        return min(1.0, score)

    def _build_category_from_url(self, url: str) -> Optional[str]:
        """
        Build category from URL path.

        Args:
            url: Page URL

        Returns:
            Category string (e.g., "docs/api/authentication")
        """
        parsed = urlparse(url)
        path = parsed.path.strip('/')

        if not path:
            return parsed.netloc

        # Build hierarchical category
        parts = path.split('/')
        # Skip common prefixes
        filtered_parts = [p for p in parts if p not in ['index', 'index.html', 'index.md']]

        if filtered_parts:
            return '/'.join(filtered_parts[:3])  # Max 3 levels

        return parsed.netloc

    def _build_relationship_data(
        self,
        url: str,
        links: List[str],
        data: Dict[str, Any],
    ) -> Dict[str, List[Dict[str, str]]]:
        """
        Build Neo4j relationship data for link navigation.

        Relationships:
        - precedes: Sequential page order (from sitemap/TOC)
        - maps_to: URL redirects/aliases
        - depends_on: Required reading order (prerequisites)
        - part_of: Section/chapter hierarchy

        Args:
            url: Current page URL
            links: Extracted links
            data: Additional crawl data

        Returns:
            Dict of relationship types to relationship lists
        """
        relationships = {
            "precedes": [],
            "maps_to": [],
            "depends_on": [],
            "part_of": [],
        }

        base_url = f"{urlparse(url).scheme}://{urlparse(url).netloc}"

        # Process internal links
        for link in links:
            # Normalize link
            if not link.startswith('http'):
                link = urljoin(url, link)

            # Only internal links
            if not link.startswith(base_url):
                continue

            # Sequential order (precedes) for same-level pages
            if self._is_sibling_page(url, link):
                relationships["precedes"].append({
                    "source": url,
                    "target": link,
                    "type": "navigation"
                })

            # Parent-child hierarchy (part_of)
            if self._is_child_page(url, link):
                relationships["part_of"].append({
                    "source": link,
                    "target": url,
                    "type": "section"
                })

            # Detect prerequisites (depends_on)
            # Simple heuristic: links to "getting-started", "intro", "basics"
            link_lower = link.lower()
            if any(keyword in link_lower for keyword in ['getting-started', 'introduction', 'basics', 'overview']):
                relationships["depends_on"].append({
                    "source": url,
                    "target": link,
                    "type": "prerequisite"
                })

        return relationships

    def _is_sibling_page(self, url1: str, url2: str) -> bool:
        """Check if two URLs are sibling pages (same depth, same parent)"""
        path1 = urlparse(url1).path.strip('/').split('/')
        path2 = urlparse(url2).path.strip('/').split('/')

        # Same depth
        if len(path1) != len(path2):
            return False

        # Same parent (all but last segment match)
        return path1[:-1] == path2[:-1]

    def _is_child_page(self, parent_url: str, child_url: str) -> bool:
        """Check if child_url is a child of parent_url"""
        parent_path = urlparse(parent_url).path.strip('/')
        child_path = urlparse(child_url).path.strip('/')

        return (
            child_path.startswith(parent_path) and
            child_path != parent_path and
            len(child_path.split('/')) == len(parent_path.split('/')) + 1
        )

    async def ingest_crawl_result(
        self,
        result: CrawlResult,
    ) -> Document:
        """
        Ingest CrawlResult object directly.

        Args:
            result: CrawlResult instance

        Returns:
            Created Document object
        """
        # Convert result to data dictionary
        data = {
            "url": result.url,
            "title": result.title,
            "markdown": result.markdown,
            "html": result.html,
            "links": result.links,
            "metadata": result.metadata,
            "crawled_at": result.crawled_at.isoformat(),
        }

        return await self.ingest_with_validation(
            source=IngestionSource.WEB_CLIPPER,
            data=data
        )

    async def batch_ingest_crawl_results(
        self,
        results: List[CrawlResult],
    ) -> List[Document]:
        """
        Batch ingest multiple crawl results.

        Args:
            results: List of CrawlResult objects

        Returns:
            List of created Document objects
        """
        logger.info(f"Batch ingesting {len(results)} crawl results")

        # Convert results to data dicts
        data_batch = []
        for result in results:
            data = {
                "url": result.url,
                "title": result.title,
                "markdown": result.markdown,
                "html": result.html,
                "links": result.links,
                "metadata": result.metadata,
                "crawled_at": result.crawled_at.isoformat(),
            }
            data_batch.append(data)

        # Use parent batch_ingest method
        return await self.batch_ingest(
            source=IngestionSource.WEB_CLIPPER,
            data_batch=data_batch
        )

    async def crawl_and_ingest_site(
        self,
        url: str,
        max_depth: Optional[int] = None,
        max_pages: Optional[int] = None,
        exclude_paths: Optional[List[str]] = None,
    ) -> List[Document]:
        """
        Crawl entire site and ingest all pages.

        Args:
            url: Starting URL
            max_depth: Maximum crawl depth (default: self.max_depth)
            max_pages: Maximum pages to crawl (default: self.max_pages)
            exclude_paths: URL path patterns to exclude

        Returns:
            List of created Document objects

        Raises:
            RuntimeError: If Firecrawl client not configured
        """
        if not self.firecrawl_client:
            raise RuntimeError(
                "Firecrawl client not configured. "
                "Pass FirecrawlClient to constructor."
            )

        max_depth = max_depth or self.max_depth
        max_pages = max_pages or self.max_pages

        logger.info(f"Crawling and ingesting site: {url} (max_depth={max_depth}, max_pages={max_pages})")

        async with self.firecrawl_client as client:
            job = await client.crawl_site(
                url=url,
                max_depth=max_depth,
                max_pages=max_pages,
                formats=[CrawlFormat.MARKDOWN, CrawlFormat.LINKS],
                exclude_paths=exclude_paths,
            )

        logger.info(f"Crawled {len(job.results)} pages from {url}")

        return await self.batch_ingest_crawl_results(job.results)
