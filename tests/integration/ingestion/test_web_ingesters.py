"""
Web Ingesters - Consolidated Tests
Tests for webpage fetching and ingestion.

Replaces:
- test_webpage_ingestion.py
"""

import pytest
from fastapi.testclient import TestClient
from unittest.mock import patch, AsyncMock, Mock

from src.cortex.api.main import app
from src.cortex.ingestion.webpage import WebpageIngester
from src.cortex.core.ingestion_sources import IngestionSource


@pytest.fixture
def client():
    """Create test client"""
    return TestClient(app)


@pytest.fixture
def sample_html_response():
    """Sample HTML for mocked HTTP responses"""
    return """
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <title>Test Article</title>
        <meta name="description" content="Test description">
        <meta name="author" content="Test Author">
        <meta property="og:title" content="Test OG Title">
        <meta property="article:published_time" content="2025-01-03T10:00:00Z">
    </head>
    <body>
        <article>
            <h1>Test Article Heading</h1>
            <p>This is test content paragraph 1.</p>
            <p>This is test content paragraph 2.</p>
        </article>
    </body>
    </html>
    """


@pytest.fixture
def mock_http_response(sample_html_response):
    """Create mock aiohttp response"""
    mock_response = AsyncMock()
    mock_response.status = 200
    mock_response.headers = {
        'content-type': 'text/html; charset=utf-8',
        'content-length': str(len(sample_html_response))
    }
    mock_response.text = AsyncMock(return_value=sample_html_response)
    mock_response.raise_for_status = Mock()
    return mock_response


# ==================== Webpage Fetch Endpoint Tests ====================

class TestWebpageFetchEndpoint:
    """Test /api/v1/webpage/fetch endpoint"""

    def test_fetch_webpage_success(self, client, mock_http_response):
        """Test successful webpage fetch"""
        with patch('src.cortex.ingestion.webpage.WebpageIngester._get_session') as mock_session, \
             patch('src.cortex.ingestion.webpage.WebpageIngester._create_document') as mock_create:

            mock_session.return_value.get = AsyncMock(return_value=mock_http_response)

            mock_doc = Mock()
            mock_doc.id = "doc123"
            mock_doc.title = "Test OG Title"
            mock_doc.metadata = {
                "url": "https://example.com/article",
                "description": "Test description",
                "author": "Test Author",
                "publication_date": "2025-01-03T10:00:00Z",
                "word_count": 10,
            }
            mock_create.return_value = mock_doc

            response = client.post(
                "/api/v1/webpage/fetch",
                json={
                    "url": "https://example.com/article",
                    "respect_robots_txt": False,
                }
            )

            assert response.status_code == 200
            data = response.json()
            assert data["document_id"] == "doc123"
            assert data["title"] == "Test OG Title"
            assert data["status"] == "success"

    def test_fetch_webpage_invalid_url(self, client):
        """Test fetch with invalid URL"""
        response = client.post(
            "/api/v1/webpage/fetch",
            json={"url": "not-a-url"}
        )

        assert response.status_code == 422  # Validation error

    def test_fetch_webpage_with_metadata(self, client, mock_http_response):
        """Test fetch with additional metadata"""
        with patch('src.cortex.ingestion.webpage.WebpageIngester._get_session') as mock_session, \
             patch('src.cortex.ingestion.webpage.WebpageIngester._create_document') as mock_create:

            mock_session.return_value.get = AsyncMock(return_value=mock_http_response)

            mock_doc = Mock()
            mock_doc.id = "doc123"
            mock_doc.title = "Test Title"
            mock_doc.metadata = {"custom_field": "custom_value", "word_count": 10}
            mock_create.return_value = mock_doc

            response = client.post(
                "/api/v1/webpage/fetch",
                json={
                    "url": "https://example.com/article",
                    "metadata": {"custom_field": "custom_value"},
                    "respect_robots_txt": False,
                }
            )

            assert response.status_code == 200


# ==================== Webpage Batch Endpoint Tests ====================

class TestWebpageBatchEndpoint:
    """Test /api/v1/webpage/batch endpoint"""

    def test_batch_fetch_success(self, client, mock_http_response):
        """Test batch fetch of multiple URLs"""
        with patch('src.cortex.ingestion.webpage.WebpageIngester._get_session') as mock_session, \
             patch('src.cortex.ingestion.webpage.WebpageIngester._create_document') as mock_create:

            mock_session.return_value.get = AsyncMock(return_value=mock_http_response)

            mock_doc = Mock()
            mock_doc.id = "doc123"
            mock_doc.title = "Test Title"
            mock_doc.metadata = {"word_count": 10}
            mock_create.return_value = mock_doc

            response = client.post(
                "/api/v1/webpage/batch",
                json={
                    "urls": [
                        "https://example.com/article1",
                        "https://example.com/article2",
                    ],
                    "respect_robots_txt": False,
                }
            )

            assert response.status_code == 200
            data = response.json()
            assert data["total"] == 2
            assert data["succeeded"] == 2
            assert data["failed"] == 0

    def test_batch_fetch_too_many_urls(self, client):
        """Test batch fetch with too many URLs"""
        urls = [f"https://example.com/article{i}" for i in range(15)]

        response = client.post(
            "/api/v1/webpage/batch",
            json={"urls": urls, "respect_robots_txt": False}
        )

        assert response.status_code == 400
        assert "Maximum 10 URLs" in response.json()["detail"]

    def test_batch_fetch_partial_failure(self, client, mock_http_response):
        """Test batch fetch with some failures"""
        call_count = [0]

        def mock_get(*args, **kwargs):
            call_count[0] += 1
            if call_count[0] == 2:
                raise Exception("Network error")
            return mock_http_response

        with patch('src.cortex.ingestion.webpage.WebpageIngester._get_session') as mock_session, \
             patch('src.cortex.ingestion.webpage.WebpageIngester._create_document') as mock_create:

            mock_session.return_value.get = AsyncMock(side_effect=mock_get)

            mock_doc = Mock()
            mock_doc.id = "doc123"
            mock_doc.title = "Test Title"
            mock_doc.metadata = {"word_count": 10}
            mock_create.return_value = mock_doc

            response = client.post(
                "/api/v1/webpage/batch",
                json={
                    "urls": [
                        "https://example.com/article1",
                        "https://example.com/article2",
                        "https://example.com/article3",
                    ],
                    "respect_robots_txt": False,
                }
            )

            assert response.status_code == 200
            data = response.json()
            assert data["total"] == 3
            assert data["succeeded"] == 2
            assert data["failed"] == 1


# ==================== Webpage Metadata Endpoint Tests ====================

class TestWebpageMetadataEndpoint:
    """Test /api/v1/webpage/{document_id}/metadata endpoint"""

    def test_get_metadata_success(self, client):
        """Test successful metadata retrieval"""
        mock_doc = Mock()
        mock_doc.id = "doc123"
        mock_doc.title = "Test Article"
        mock_doc.source_type.value = "webpage"
        mock_doc.source_identifier = "https://example.com/article"
        mock_doc.created_at = "2025-01-03T10:00:00Z"
        mock_doc.metadata = {
            "url": "https://example.com/article",
            "canonical_url": "https://example.com/canonical",
            "description": "Test description",
            "author": "Test Author",
            "site_name": "Example Site",
            "language": "en",
            "keywords": ["test", "article"],
            "word_count": 250,
        }

        with patch('src.cortex.api.routes.webpage.get_document_by_id') as mock_get:
            mock_get.return_value = mock_doc

            response = client.get("/api/v1/webpage/doc123/metadata")

            assert response.status_code == 200
            data = response.json()
            assert data["document_id"] == "doc123"
            assert data["title"] == "Test Article"

    def test_get_metadata_not_found(self, client):
        """Test metadata retrieval for non-existent document"""
        with patch('src.cortex.api.routes.webpage.get_document_by_id') as mock_get:
            mock_get.return_value = None

            response = client.get("/api/v1/webpage/doc123/metadata")

            assert response.status_code == 404


# ==================== Webpage Ingester Integration Tests ====================

class TestWebpageIngesterIntegration:
    """Test webpage ingester with full pipeline"""

    @pytest.mark.asyncio
    async def test_full_ingestion_pipeline(self, mock_http_response):
        """Test complete ingestion workflow"""
        ingester = WebpageIngester(
            respect_robots_txt=False,
            enable_hierarchical_chunking=False,
        )

        with patch.object(ingester, '_get_session') as mock_session, \
             patch.object(ingester, '_create_document') as mock_create, \
             patch.object(ingester, 'enrich_metadata') as mock_enrich:

            mock_session.return_value.get = AsyncMock(return_value=mock_http_response)

            mock_enrich.return_value = {
                "url": "https://example.com/article",
                "enriched": True,
                "quality_score": 0.85,
            }

            mock_doc = Mock()
            mock_doc.id = "doc123"
            mock_doc.title = "Test OG Title"
            mock_doc.content = "Test content"
            mock_doc.metadata = {"enriched": True}
            mock_create.return_value = mock_doc

            document = await ingester.ingest(
                IngestionSource.WEBPAGE,
                {"url": "https://example.com/article"}
            )

            assert document.id == "doc123"
            assert document.title == "Test OG Title"

            # Verify metadata enrichment was called
            mock_enrich.assert_called_once()


if __name__ == "__main__":
    import subprocess

    subprocess.run([
        "bash", ".claude/hooks/smart-notify.sh",
        "progress", "TASK-34.4", "3", "6", "Running web ingester tests"
    ])

    exit_code = pytest.main([__file__, "-v", "--tb=short"])

    if exit_code == 0:
        subprocess.run([
            "bash", ".claude/hooks/smart-notify.sh",
            "test-results", "Web Ingesters", "ALL", "0"
        ])

    import sys
    sys.exit(exit_code)
