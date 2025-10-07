"""
Webpage Ingester - HTML Document Fetching and Parsing

Features:
- Async HTTP requests with aiohttp
- HTML parsing with BeautifulSoup4
- Metadata extraction (title, description, author, date)
- robots.txt compliance checking
- Content cleaning and extraction
- Structured data extraction (JSON-LD, Open Graph, Twitter Cards)
"""

import logging
import re
from typing import Dict, Any, Optional
from urllib.parse import urljoin, urlparse, urlunparse
from datetime import datetime
from urllib.robotparser import RobotFileParser

import aiohttp
from bs4 import BeautifulSoup

from .base import BaseIngester
from src.cortex.models.content import Document, DocumentCreate, SourceType
from src.cortex.core.ingestion_sources import IngestionSource

logger = logging.getLogger(__name__)


class WebpageIngester(BaseIngester):
    """
    Ingester for web pages and HTML articles.

    Supports:
    - Async HTML fetching with aiohttp
    - Content extraction from various HTML structures
    - Metadata extraction from meta tags, Open Graph, Twitter Cards
    - robots.txt compliance checking
    - Configurable user agent and timeout
    """

    def __init__(
        self,
        chunk_size: int = 512,
        chunk_overlap: int = 50,
        max_file_size: int = 10 * 1024 * 1024,  # 10MB for HTML
        timeout: int = 30,
        user_agent: str = "SynapseBot/1.0 (https://synapse.ai)",
        respect_robots_txt: bool = True,
        enable_hierarchical_chunking: bool = True,
    ):
        """
        Initialize webpage ingester.

        Args:
            chunk_size: Target chunk size in tokens
            chunk_overlap: Overlap between chunks
            max_file_size: Maximum HTML size to process
            timeout: Request timeout in seconds
            user_agent: User agent string for requests
            respect_robots_txt: Check robots.txt before fetching
            enable_hierarchical_chunking: Enable parent/child chunking
        """
        super().__init__(
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap,
            max_file_size=max_file_size,
            enable_hierarchical_chunking=enable_hierarchical_chunking,
        )

        self.timeout = aiohttp.ClientTimeout(total=timeout)
        self.user_agent = user_agent
        self.respect_robots_txt = respect_robots_txt
        self._session: Optional[aiohttp.ClientSession] = None
        self._robots_cache: Dict[str, RobotFileParser] = {}

    async def _get_session(self) -> aiohttp.ClientSession:
        """Get or create aiohttp session"""
        if self._session is None or self._session.closed:
            self._session = aiohttp.ClientSession(
                timeout=self.timeout,
                headers={
                    'User-Agent': self.user_agent,
                    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                    'Accept-Language': 'en-US,en;q=0.5',
                    'Accept-Encoding': 'gzip, deflate',
                    'DNT': '1',
                    'Connection': 'keep-alive',
                    'Upgrade-Insecure-Requests': '1',
                }
            )
        return self._session

    async def close(self):
        """Close aiohttp session"""
        if self._session and not self._session.closed:
            await self._session.close()

    async def _check_robots_txt(self, url: str) -> bool:
        """
        Check if URL is allowed by robots.txt.

        Args:
            url: URL to check

        Returns:
            True if allowed, False if disallowed
        """
        if not self.respect_robots_txt:
            return True

        try:
            parsed = urlparse(url)
            robots_url = urlunparse((
                parsed.scheme,
                parsed.netloc,
                '/robots.txt',
                '', '', ''
            ))

            # Check cache
            if robots_url in self._robots_cache:
                rp = self._robots_cache[robots_url]
            else:
                # Fetch and parse robots.txt
                rp = RobotFileParser()
                rp.set_url(robots_url)

                session = await self._get_session()
                try:
                    async with session.get(robots_url) as response:
                        if response.status == 200:
                            robots_content = await response.text()
                            rp.parse(robots_content.splitlines())
                        else:
                            # No robots.txt or error - allow by default
                            return True
                except Exception as e:
                    logger.warning(f"Failed to fetch robots.txt from {robots_url}: {e}")
                    return True

                self._robots_cache[robots_url] = rp

            # Check if URL is allowed
            is_allowed = rp.can_fetch(self.user_agent, url)

            if not is_allowed:
                logger.warning(f"URL blocked by robots.txt: {url}")

            return is_allowed

        except Exception as e:
            logger.error(f"Error checking robots.txt for {url}: {e}")
            return True  # Default to allowing on error

    async def validate_source(
        self,
        source: IngestionSource,
        data: Dict[str, Any]
    ) -> bool:
        """
        Validate webpage source.

        Args:
            source: Must be IngestionSource.WEBPAGE
            data: Must contain 'url' field

        Returns:
            True if valid

        Raises:
            ValueError: If validation fails
        """
        if source != IngestionSource.WEBPAGE:
            raise ValueError(f"Invalid source type: {source}. Expected WEBPAGE")

        url = data.get("url")
        if not url:
            raise ValueError("Missing required field: url")

        # Validate URL format
        try:
            parsed = urlparse(str(url))
            if not parsed.scheme in ['http', 'https']:
                raise ValueError(f"Invalid URL scheme: {parsed.scheme}. Must be http or https")
            if not parsed.netloc:
                raise ValueError("Invalid URL: missing domain")
        except Exception as e:
            raise ValueError(f"Invalid URL format: {e}")

        # Check robots.txt
        if not await self._check_robots_txt(str(url)):
            raise ValueError(f"URL blocked by robots.txt: {url}")

        return True

    async def ingest(
        self,
        source: IngestionSource,
        data: Dict[str, Any],
    ) -> Document:
        """
        Ingest webpage from URL.

        Args:
            source: Must be IngestionSource.WEBPAGE
            data: Must contain:
                - url: Webpage URL to fetch
                - metadata: Optional additional metadata

        Returns:
            Created Document object

        Raises:
            ValueError: If ingestion fails
        """
        url = data["url"]
        additional_metadata = data.get("metadata", {})

        try:
            # Fetch HTML
            session = await self._get_session()
            async with session.get(url) as response:
                response.raise_for_status()

                # Check content type
                content_type = response.headers.get('content-type', '').lower()
                if 'html' not in content_type:
                    logger.warning(f"Non-HTML content type: {content_type}")

                # Check size
                content_length = response.headers.get('content-length')
                if content_length and int(content_length) > self.max_file_size:
                    raise ValueError(
                        f"Content too large: {content_length} bytes "
                        f"(max: {self.max_file_size})"
                    )

                html_content = await response.text()

            # Validate size
            if len(html_content) > self.max_file_size:
                raise ValueError(
                    f"HTML content too large: {len(html_content)} bytes "
                    f"(max: {self.max_file_size})"
                )

            # Parse HTML
            soup = BeautifulSoup(html_content, 'html.parser')

            # Remove unwanted elements
            for element in soup(['script', 'style', 'noscript', 'iframe']):
                element.decompose()

            # Extract components
            title = self._extract_title(soup)
            content = self._extract_content(soup)
            metadata = self._extract_metadata(soup, url)

            # Merge with additional metadata
            metadata.update(additional_metadata)

            # Enrich metadata with source config
            enriched_metadata = await self.enrich_metadata(
                source=source,
                base_metadata=metadata,
                content=content,
            )

            # Create document
            document = await self._create_document(DocumentCreate(
                title=title,
                content=content,
                source_type=SourceType.WEBPAGE,
                source_identifier=url,
                metadata=enriched_metadata,
            ))

            logger.info(
                f"Successfully ingested webpage: {url} "
                f"(document_id: {document.id}, content_length: {len(content)})"
            )

            return document

        except aiohttp.ClientError as e:
            raise ValueError(f"Failed to fetch webpage: {e}")
        except Exception as e:
            logger.error(f"Webpage ingestion failed for {url}: {e}", exc_info=True)
            raise ValueError(f"Webpage ingestion failed: {e}")

    def _extract_title(self, soup: BeautifulSoup) -> str:
        """Extract title from HTML using multiple strategies"""
        # Priority order for title extraction
        strategies = [
            # Open Graph
            lambda: soup.find('meta', property='og:title'),
            # Twitter Card
            lambda: soup.find('meta', {'name': 'twitter:title'}),
            # H1 heading
            lambda: soup.find('h1'),
            # HTML title tag
            lambda: soup.find('title'),
            # Class-based selectors
            lambda: soup.find(class_='title'),
            lambda: soup.find(class_='headline'),
            lambda: soup.find(class_='post-title'),
        ]

        for strategy in strategies:
            try:
                element = strategy()
                if element:
                    # Get content from meta tag or text from element
                    title = element.get('content') or element.get_text(strip=True)
                    if title:
                        return title[:500]  # Limit length
            except Exception:
                continue

        return "Untitled Webpage"

    def _extract_content(self, soup: BeautifulSoup) -> str:
        """Extract main content from HTML"""
        # Priority order for content containers
        selectors = [
            'article',
            'main',
            '[role="main"]',
            '.post-content',
            '.entry-content',
            '.article-content',
            '.content',
            '#content',
            '.post-body',
            '.article-body',
        ]

        content_element = None
        for selector in selectors:
            element = soup.select_one(selector)
            if element:
                content_element = element
                break

        # Fallback to body
        if not content_element:
            content_element = soup.find('body')

        if not content_element:
            return soup.get_text(strip=True)

        # Remove unwanted elements from content
        for unwanted in content_element.select(
            'nav, header, footer, aside, .sidebar, .navigation, .menu, '
            '.related, .comments, .advertisement, .ad, .social-share'
        ):
            unwanted.decompose()

        # Extract text with paragraph separation
        paragraphs = []
        for p in content_element.find_all(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li']):
            text = p.get_text(strip=True)
            if text:
                paragraphs.append(text)

        if paragraphs:
            content = '\n\n'.join(paragraphs)
        else:
            content = content_element.get_text(separator='\n', strip=True)

        # Clean up whitespace
        content = re.sub(r'\n\s*\n\s*\n', '\n\n', content)
        content = re.sub(r'[ \t]+', ' ', content)

        return content.strip()

    def _extract_metadata(self, soup: BeautifulSoup, url: str) -> Dict[str, Any]:
        """Extract comprehensive metadata from HTML"""
        metadata = {
            'url': url,
            'fetched_at': datetime.utcnow().isoformat(),
        }

        # Extract all meta tags
        for meta in soup.find_all('meta'):
            name = meta.get('name') or meta.get('property')
            content = meta.get('content')
            if name and content:
                metadata[name] = content

        # Extract specific metadata fields
        # Description
        desc_tags = [
            soup.find('meta', {'name': 'description'}),
            soup.find('meta', property='og:description'),
            soup.find('meta', {'name': 'twitter:description'}),
        ]
        for tag in desc_tags:
            if tag and tag.get('content'):
                metadata['description'] = tag.get('content')
                break

        # Author
        author_tags = [
            soup.find('meta', {'name': 'author'}),
            soup.find('meta', property='article:author'),
            soup.find('meta', {'name': 'twitter:creator'}),
            soup.select_one('.author'),
            soup.select_one('.byline'),
            soup.select_one('[rel="author"]'),
        ]
        for tag in author_tags:
            if tag:
                author = tag.get('content') or tag.get_text(strip=True)
                if author:
                    metadata['author'] = author
                    break

        # Publication date
        date_tags = [
            soup.find('meta', property='article:published_time'),
            soup.find('meta', {'name': 'publish_date'}),
            soup.find('meta', {'name': 'date'}),
            soup.find('time', {'datetime': True}),
        ]
        for tag in date_tags:
            if tag:
                pub_date = tag.get('content') or tag.get('datetime')
                if pub_date:
                    metadata['publication_date'] = pub_date
                    break

        # Canonical URL
        canonical = soup.find('link', rel='canonical')
        if canonical and canonical.get('href'):
            metadata['canonical_url'] = canonical.get('href')

        # Language
        html_tag = soup.find('html')
        if html_tag and html_tag.get('lang'):
            metadata['language'] = html_tag.get('lang')

        # Keywords
        keywords_tag = soup.find('meta', {'name': 'keywords'})
        if keywords_tag and keywords_tag.get('content'):
            keywords = [k.strip() for k in keywords_tag.get('content').split(',')]
            metadata['keywords'] = keywords

        # Site name
        site_name_tag = soup.find('meta', property='og:site_name')
        if site_name_tag and site_name_tag.get('content'):
            metadata['site_name'] = site_name_tag.get('content')

        return metadata

    async def __aenter__(self):
        """Async context manager entry"""
        await self._get_session()
        return self

    async def __aexit__(self, exc_type, exc_val, exc_tb):
        """Async context manager exit"""
        await self.close()
