"""
Unit Tests for Webpage Fetcher
Tests webpage ingestion, metadata extraction, and robots.txt compliance.
"""

import pytest
from unittest.mock import Mock, AsyncMock, patch, MagicMock
from bs4 import BeautifulSoup
import aiohttp

from src.cortex.ingestion.webpage import WebpageIngester
from src.cortex.core.ingestion_sources import IngestionSource


@pytest.fixture
def webpage_ingester():
    """Create webpage ingester instance"""
    return WebpageIngester(
        chunk_size=512,
        chunk_overlap=50,
        max_file_size=10 * 1024 * 1024,
        timeout=30,
        respect_robots_txt=True,
    )


@pytest.fixture
def sample_html():
    """Sample HTML content for testing"""
    return """
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <title>Sample Article</title>
        <meta name="description" content="This is a sample article for testing">
        <meta name="author" content="John Doe">
        <meta name="keywords" content="test, article, sample">
        <meta property="og:title" content="Sample Article OG Title">
        <meta property="og:description" content="OG Description">
        <meta property="article:published_time" content="2025-01-03T10:00:00Z">
        <link rel="canonical" href="https://example.com/article">
    </head>
    <body>
        <header>
            <nav>Navigation</nav>
        </header>
        <main>
            <article>
                <h1>Sample Article Title</h1>
                <p class="byline">By John Doe</p>
                <p>This is the first paragraph of the article.</p>
                <p>This is the second paragraph with more content.</p>
                <p>This is the third paragraph.</p>
            </article>
        </main>
        <footer>Footer content</footer>
        <script>console.log('test');</script>
    </body>
    </html>
    """


@pytest.fixture
def minimal_html():
    """Minimal HTML for edge case testing"""
    return """
    <html>
    <head><title>Minimal Page</title></head>
    <body>
        <p>Simple content.</p>
    </body>
    </html>
    """


class TestWebpageIngesterInit:
    """Test ingester initialization"""

    def test_init_default_values(self):
        """Test default initialization values"""
        ingester = WebpageIngester()
        assert ingester.chunk_size == 512
        assert ingester.respect_robots_txt is True
        assert ingester.user_agent.startswith("SynapseBot")
        assert ingester._session is None

    def test_init_custom_values(self):
        """Test custom initialization values"""
        ingester = WebpageIngester(
            chunk_size=1024,
            timeout=60,
            user_agent="CustomBot/1.0",
            respect_robots_txt=False,
        )
        assert ingester.chunk_size == 1024
        assert ingester.timeout.total == 60
        assert ingester.user_agent == "CustomBot/1.0"
        assert ingester.respect_robots_txt is False


class TestTitleExtraction:
    """Test title extraction from various HTML structures"""

    def test_extract_title_from_og_tag(self, webpage_ingester, sample_html):
        """Test title extraction from Open Graph tag"""
        soup = BeautifulSoup(sample_html, 'html.parser')
        title = webpage_ingester._extract_title(soup)
        assert title == "Sample Article OG Title"

    def test_extract_title_from_h1(self, webpage_ingester):
        """Test title extraction from H1 tag"""
        html = "<html><body><h1>Main Heading</h1></body></html>"
        soup = BeautifulSoup(html, 'html.parser')
        title = webpage_ingester._extract_title(soup)
        assert title == "Main Heading"

    def test_extract_title_from_title_tag(self, webpage_ingester, minimal_html):
        """Test title extraction from title tag"""
        soup = BeautifulSoup(minimal_html, 'html.parser')
        title = webpage_ingester._extract_title(soup)
        assert title == "Minimal Page"

    def test_extract_title_fallback(self, webpage_ingester):
        """Test title fallback for pages without title"""
        html = "<html><body><p>No title here</p></body></html>"
        soup = BeautifulSoup(html, 'html.parser')
        title = webpage_ingester._extract_title(soup)
        assert title == "Untitled Webpage"

    def test_extract_title_length_limit(self, webpage_ingester):
        """Test title length limiting"""
        long_title = "A" * 600
        html = f"<html><head><title>{long_title}</title></head></html>"
        soup = BeautifulSoup(html, 'html.parser')
        title = webpage_ingester._extract_title(soup)
        assert len(title) <= 500


class TestContentExtraction:
    """Test content extraction from HTML"""

    def test_extract_content_from_article(self, webpage_ingester, sample_html):
        """Test content extraction from article tag"""
        soup = BeautifulSoup(sample_html, 'html.parser')
        content = webpage_ingester._extract_content(soup)

        assert "Sample Article Title" in content
        assert "first paragraph" in content
        assert "second paragraph" in content
        assert "Navigation" not in content  # Nav should be removed
        assert "Footer" not in content  # Footer should be removed
        assert "console.log" not in content  # Scripts should be removed

    def test_extract_content_removes_unwanted_elements(self, webpage_ingester):
        """Test removal of navigation, footer, etc."""
        html = """
        <html><body>
            <nav>Menu</nav>
            <article>
                <p>Good content</p>
            </article>
            <footer>Copyright</footer>
        </body></html>
        """
        soup = BeautifulSoup(html, 'html.parser')
        content = webpage_ingester._extract_content(soup)

        assert "Good content" in content
        assert "Menu" not in content
        assert "Copyright" not in content

    def test_extract_content_whitespace_cleanup(self, webpage_ingester):
        """Test whitespace cleanup in content"""
        html = """
        <html><body>
            <article>
                <p>Line 1</p>


                <p>Line 2</p>
            </article>
        </body></html>
        """
        soup = BeautifulSoup(html, 'html.parser')
        content = webpage_ingester._extract_content(soup)

        # Should have max 2 consecutive newlines
        assert "\n\n\n" not in content

    def test_extract_content_fallback_to_body(self, webpage_ingester, minimal_html):
        """Test content extraction fallback to body tag"""
        soup = BeautifulSoup(minimal_html, 'html.parser')
        content = webpage_ingester._extract_content(soup)
        assert "Simple content" in content


class TestMetadataExtraction:
    """Test metadata extraction from HTML"""

    def test_extract_basic_metadata(self, webpage_ingester, sample_html):
        """Test extraction of basic metadata fields"""
        soup = BeautifulSoup(sample_html, 'html.parser')
        metadata = webpage_ingester._extract_metadata(soup, "https://example.com")

        assert metadata["url"] == "https://example.com"
        assert metadata["description"] == "This is a sample article for testing"
        assert metadata["author"] == "John Doe"
        assert "fetched_at" in metadata

    def test_extract_opengraph_metadata(self, webpage_ingester, sample_html):
        """Test Open Graph metadata extraction"""
        soup = BeautifulSoup(sample_html, 'html.parser')
        metadata = webpage_ingester._extract_metadata(soup, "https://example.com")

        assert metadata["og:title"] == "Sample Article OG Title"
        assert metadata["og:description"] == "OG Description"

    def test_extract_publication_date(self, webpage_ingester, sample_html):
        """Test publication date extraction"""
        soup = BeautifulSoup(sample_html, 'html.parser')
        metadata = webpage_ingester._extract_metadata(soup, "https://example.com")

        assert metadata["publication_date"] == "2025-01-03T10:00:00Z"

    def test_extract_canonical_url(self, webpage_ingester, sample_html):
        """Test canonical URL extraction"""
        soup = BeautifulSoup(sample_html, 'html.parser')
        metadata = webpage_ingester._extract_metadata(soup, "https://example.com")

        assert metadata["canonical_url"] == "https://example.com/article"

    def test_extract_language(self, webpage_ingester, sample_html):
        """Test language extraction from html tag"""
        soup = BeautifulSoup(sample_html, 'html.parser')
        metadata = webpage_ingester._extract_metadata(soup, "https://example.com")

        assert metadata["language"] == "en"

    def test_extract_keywords(self, webpage_ingester, sample_html):
        """Test keywords extraction"""
        soup = BeautifulSoup(sample_html, 'html.parser')
        metadata = webpage_ingester._extract_metadata(soup, "https://example.com")

        assert "keywords" in metadata
        assert metadata["keywords"] == ["test", "article", "sample"]


class TestSourceValidation:
    """Test source validation"""

    @pytest.mark.asyncio
    async def test_validate_source_valid_url(self):
        """Test validation of valid HTTP URL"""
        # Create ingester with robots.txt disabled for validation test
        ingester = WebpageIngester(respect_robots_txt=False)
        is_valid = await ingester.validate_source(
            IngestionSource.WEBPAGE,
            {"url": "https://example.com/article"}
        )
        assert is_valid is True

    @pytest.mark.asyncio
    async def test_validate_source_missing_url(self):
        """Test validation fails for missing URL"""
        ingester = WebpageIngester(respect_robots_txt=False)
        with pytest.raises(ValueError, match="Missing required field: url"):
            await ingester.validate_source(
                IngestionSource.WEBPAGE,
                {}
            )

    @pytest.mark.asyncio
    async def test_validate_source_invalid_scheme(self):
        """Test validation fails for invalid URL scheme"""
        ingester = WebpageIngester(respect_robots_txt=False)
        with pytest.raises(ValueError, match="Invalid URL scheme"):
            await ingester.validate_source(
                IngestionSource.WEBPAGE,
                {"url": "ftp://example.com"}
            )

    @pytest.mark.asyncio
    async def test_validate_source_wrong_source_type(self):
        """Test validation fails for wrong source type"""
        ingester = WebpageIngester(respect_robots_txt=False)
        with pytest.raises(ValueError, match="Invalid source type"):
            await ingester.validate_source(
                IngestionSource.EBOOK,
                {"url": "https://example.com"}
            )


class TestRobotsTxt:
    """Test robots.txt compliance checking"""

    @pytest.mark.asyncio
    async def test_check_robots_txt_allowed(self, webpage_ingester):
        """Test robots.txt allows fetching"""
        mock_response = AsyncMock()
        mock_response.status = 200
        mock_response.text = AsyncMock(return_value="User-agent: *\nAllow: /")
        mock_response.__aenter__ = AsyncMock(return_value=mock_response)
        mock_response.__aexit__ = AsyncMock(return_value=None)

        mock_session = AsyncMock()
        mock_session.get = Mock(return_value=mock_response)

        with patch.object(webpage_ingester, '_get_session', return_value=mock_session):
            is_allowed = await webpage_ingester._check_robots_txt(
                "https://example.com/article"
            )
            assert is_allowed is True

    @pytest.mark.asyncio
    async def test_check_robots_txt_disallowed(self, webpage_ingester):
        """Test robots.txt blocks fetching"""
        mock_response = AsyncMock()
        mock_response.status = 200
        mock_response.text = AsyncMock(
            return_value="User-agent: *\nDisallow: /"
        )
        mock_response.__aenter__ = AsyncMock(return_value=mock_response)
        mock_response.__aexit__ = AsyncMock(return_value=None)

        mock_session = AsyncMock()
        mock_session.get = Mock(return_value=mock_response)

        with patch.object(webpage_ingester, '_get_session', return_value=mock_session):
            is_allowed = await webpage_ingester._check_robots_txt(
                "https://example.com/article"
            )
            assert is_allowed is False

    @pytest.mark.asyncio
    async def test_check_robots_txt_not_found(self, webpage_ingester):
        """Test robots.txt not found defaults to allow"""
        mock_response = AsyncMock()
        mock_response.status = 404
        mock_response.__aenter__ = AsyncMock(return_value=mock_response)
        mock_response.__aexit__ = AsyncMock(return_value=None)

        mock_session = AsyncMock()
        mock_session.get = Mock(return_value=mock_response)

        with patch.object(webpage_ingester, '_get_session', return_value=mock_session):
            is_allowed = await webpage_ingester._check_robots_txt(
                "https://example.com/article"
            )
            assert is_allowed is True

    @pytest.mark.asyncio
    async def test_check_robots_txt_disabled(self):
        """Test robots.txt checking can be disabled"""
        ingester = WebpageIngester(respect_robots_txt=False)

        is_allowed = await ingester._check_robots_txt(
            "https://example.com/article"
        )
        assert is_allowed is True


class TestSessionManagement:
    """Test aiohttp session management"""

    @pytest.mark.asyncio
    async def test_get_session_creates_session(self, webpage_ingester):
        """Test session creation"""
        assert webpage_ingester._session is None

        session = await webpage_ingester._get_session()
        assert session is not None
        assert isinstance(session, aiohttp.ClientSession)

        await webpage_ingester.close()

    @pytest.mark.asyncio
    async def test_close_session(self, webpage_ingester):
        """Test session closing"""
        session = await webpage_ingester._get_session()
        assert not session.closed

        await webpage_ingester.close()
        assert session.closed

    @pytest.mark.asyncio
    async def test_context_manager(self):
        """Test async context manager"""
        async with WebpageIngester() as ingester:
            assert ingester._session is not None
            assert not ingester._session.closed

        # Session should be closed after context exit
        assert ingester._session.closed


class TestIngestion:
    """Test full ingestion workflow"""

    @pytest.mark.asyncio
    async def test_ingest_success(self, webpage_ingester, sample_html):
        """Test successful webpage ingestion"""
        mock_response = AsyncMock()
        mock_response.status = 200
        mock_response.headers = {
            'content-type': 'text/html',
            'content-length': str(len(sample_html))
        }
        mock_response.text = AsyncMock(return_value=sample_html)
        mock_response.raise_for_status = Mock()
        mock_response.__aenter__ = AsyncMock(return_value=mock_response)
        mock_response.__aexit__ = AsyncMock(return_value=None)

        mock_session = AsyncMock()
        mock_session.get = Mock(return_value=mock_response)

        with patch.object(webpage_ingester, '_get_session', return_value=mock_session), \
             patch.object(webpage_ingester, '_create_document') as mock_create, \
             patch.object(webpage_ingester, 'enrich_metadata') as mock_enrich:

            mock_enrich.return_value = {"enriched": True}
            mock_create.return_value = Mock(
                id="doc123",
                title="Sample Article OG Title",
                content="content",
                metadata={"enriched": True}
            )

            document = await webpage_ingester.ingest(
                IngestionSource.WEBPAGE,
                {"url": "https://example.com/article"}
            )

            assert document.id == "doc123"
            assert document.title == "Sample Article OG Title"
            mock_create.assert_called_once()

    @pytest.mark.asyncio
    async def test_ingest_size_limit_exceeded(self, webpage_ingester):
        """Test ingestion fails for oversized content"""
        large_html = "<html><body>" + ("A" * 20_000_000) + "</body></html>"

        mock_response = AsyncMock()
        mock_response.status = 200
        mock_response.headers = {
            'content-type': 'text/html',
            'content-length': str(len(large_html))
        }
        mock_response.text = AsyncMock(return_value=large_html)
        mock_response.raise_for_status = Mock()
        mock_response.__aenter__ = AsyncMock(return_value=mock_response)
        mock_response.__aexit__ = AsyncMock(return_value=None)

        mock_session = AsyncMock()
        mock_session.get = Mock(return_value=mock_response)

        with patch.object(webpage_ingester, '_get_session', return_value=mock_session):
            with pytest.raises(ValueError, match="too large"):
                await webpage_ingester.ingest(
                    IngestionSource.WEBPAGE,
                    {"url": "https://example.com/article"}
                )

    @pytest.mark.asyncio
    async def test_ingest_network_error(self, webpage_ingester):
        """Test ingestion handles network errors"""
        mock_session = AsyncMock()
        mock_session.get = Mock(side_effect=aiohttp.ClientError("Network error"))

        with patch.object(webpage_ingester, '_get_session', return_value=mock_session):
            with pytest.raises(ValueError, match="Failed to fetch webpage"):
                await webpage_ingester.ingest(
                    IngestionSource.WEBPAGE,
                    {"url": "https://example.com/article"}
                )
