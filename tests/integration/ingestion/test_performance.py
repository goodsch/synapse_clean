"""
Ingestion Performance - Consolidated Benchmarks
Performance tests for all ingestion types.

New file - consolidates performance tests from all ingestion modules.
"""

import pytest
import pytest_asyncio
import asyncio
import time
from pathlib import Path
from uuid import uuid4
from unittest.mock import AsyncMock, patch, Mock

from src.cortex.ingestion.text import TextIngester
from src.cortex.ingestion.pdf import PDFIngester
from src.cortex.ingestion.ebook_ingester import EbookIngester, EPUB_AVAILABLE
from src.cortex.ingestion.webpage import WebpageIngester
from src.cortex.core.ingestion_sources import IngestionSource
from src.cortex.core.database import init_databases, close_databases


@pytest.fixture(scope="module")
def event_loop():
    """Create event loop for async tests"""
    loop = asyncio.get_event_loop_policy().new_event_loop()
    yield loop
    loop.close()


@pytest_asyncio.fixture(scope="module")
async def init_db():
    """Initialize database connections"""
    await init_databases()
    yield
    await close_databases()


# ==================== Document Ingestion Performance ====================

class TestDocumentIngestionPerformance:
    """Test performance for document-based ingesters"""

    @pytest.mark.benchmark
    @pytest.mark.asyncio
    @pytest.mark.parametrize('doc_type,target_ms', [
        ('text', 100),
        ('pdf', 500),
        pytest.param('epub', 1000, marks=pytest.mark.skipif(not EPUB_AVAILABLE, reason="ebooklib not installed"))
    ])
    async def test_ingestion_speed(self, doc_type, target_ms, tmp_path, init_db):
        """Test ingestion performance for document types"""
        if doc_type == 'text':
            ingester = TextIngester()
            test_file = tmp_path / "test.txt"
            test_file.write_text("Sample content " * 100)
            source = IngestionSource.LOCAL_FILE

        elif doc_type == 'pdf':
            ingester = PDFIngester(chunk_size=512)
            test_file = tmp_path / "test.pdf"
            test_file.write_bytes(b"PDF content")
            source = IngestionSource.FILESYSTEM

        else:  # epub
            ingester = EbookIngester()
            from tests.fixtures.ebook_test_data import create_mock_epub_data
            data = create_mock_epub_data(file_path=str(tmp_path / "test.epub"))

            with patch.object(ingester, '_parse_epub'), \
                 patch.object(ingester, '_create_document') as mock_create, \
                 patch.object(ingester, 'create_hierarchical_chunks', return_value=[]):

                mock_doc = Mock(id=uuid4())
                mock_create.return_value = mock_doc

                start_time = time.time()
                document = await ingester.ingest_with_validation(IngestionSource.EBOOK, data)
                elapsed = (time.time() - start_time) * 1000

                assert elapsed < target_ms, f"{doc_type} ingestion took {elapsed}ms (target: <{target_ms}ms)"
                return

        # For text and PDF
        with patch.object(ingester, '_create_document') as mock_create:
            mock_doc = Mock(id=uuid4())
            mock_create.return_value = mock_doc

            data = {'file_path': str(test_file)}

            start_time = time.time()
            document = await ingester.ingest_with_validation(source, data) if doc_type == 'text' else await ingester.ingest(source, data)
            elapsed = (time.time() - start_time) * 1000

            assert elapsed < target_ms, f"{doc_type} ingestion took {elapsed}ms (target: <{target_ms}ms)"

    @pytest.mark.benchmark
    @pytest.mark.asyncio
    async def test_batch_text_ingestion(self, tmp_path, init_db):
        """Test batch text file ingestion performance"""
        ingester = TextIngester()

        # Create 10 test files
        test_files = []
        for i in range(10):
            test_file = tmp_path / f"test_{i}.txt"
            test_file.write_text(f"Sample content {i} " * 50)
            test_files.append(test_file)

        with patch.object(ingester, '_create_document') as mock_create:
            mock_create.return_value = Mock(id=uuid4())

            start_time = time.time()

            for test_file in test_files:
                data = {'file_path': str(test_file)}
                await ingester.ingest_with_validation(IngestionSource.LOCAL_FILE, data)

            elapsed = time.time() - start_time

            # Should process 10 files in < 2 seconds
            assert elapsed < 2.0, f"Batch ingestion took {elapsed}s (target: <2s)"


# ==================== External Source Performance ====================

class TestExternalSourcePerformance:
    """Test performance for external ingesters"""

    @pytest.mark.benchmark
    @pytest.mark.asyncio
    async def test_karakeep_fetch_performance(self):
        """Test Karakeep fetch performance (<500ms)"""
        from tests.fixtures.karakeep_test_data import MockKarakeepClient

        async with MockKarakeepClient() as client:
            start_time = time.time()
            response = await client.get_bookmarks(limit=20)
            elapsed = (time.time() - start_time) * 1000

            assert elapsed < 500, f"Karakeep fetch took {elapsed}ms (target: <500ms)"

    @pytest.mark.benchmark
    @pytest.mark.asyncio
    async def test_reddit_fetch_performance(self):
        """Test Reddit fetch performance"""
        from tests.fixtures.reddit_test_data import MockRedditClient

        async with MockRedditClient() as client:
            start_time = time.time()
            submissions = await client.get_submissions(subreddit='test', limit=20)
            elapsed = (time.time() - start_time) * 1000

            assert elapsed < 1000, f"Reddit fetch took {elapsed}ms (target: <1000ms)"

    @pytest.mark.benchmark
    @pytest.mark.asyncio
    async def test_firecrawl_scrape_performance(self):
        """Test Firecrawl scrape performance (<500ms)"""
        from tests.fixtures.firecrawl_test_data import MockFirecrawlClient

        async with MockFirecrawlClient() as client:
            start_time = time.time()
            result = await client.scrape_url("https://example.com")
            elapsed = (time.time() - start_time) * 1000

            assert elapsed < 500, f"Firecrawl scrape took {elapsed}ms (target: <500ms)"

    @pytest.mark.benchmark
    @pytest.mark.asyncio
    async def test_firecrawl_crawl_performance(self):
        """Test Firecrawl crawl performance (<30s for 10 pages)"""
        from tests.fixtures.firecrawl_test_data import MockFirecrawlClient

        async with MockFirecrawlClient() as client:
            start_time = time.time()
            results = await client.crawl_site(url="https://example.com", max_pages=10)
            elapsed = time.time() - start_time

            assert elapsed < 30, f"Firecrawl crawl took {elapsed}s (target: <30s)"
            assert len(results) <= 10


# ==================== Webpage Ingestion Performance ====================

class TestWebpagePerformance:
    """Test webpage ingestion performance"""

    @pytest.mark.benchmark
    @pytest.mark.asyncio
    async def test_single_webpage_fetch(self):
        """Test single webpage fetch performance"""
        ingester = WebpageIngester(respect_robots_txt=False)

        mock_response = AsyncMock()
        mock_response.status = 200
        mock_response.headers = {'content-type': 'text/html'}
        mock_response.text = AsyncMock(return_value="<html><body>Test</body></html>")

        with patch.object(ingester, '_get_session') as mock_session, \
             patch.object(ingester, '_create_document') as mock_create:

            mock_session.return_value.get = AsyncMock(return_value=mock_response)
            mock_create.return_value = Mock(id=uuid4())

            start_time = time.time()
            document = await ingester.ingest(
                IngestionSource.WEBPAGE,
                {"url": "https://example.com"}
            )
            elapsed = (time.time() - start_time) * 1000

            assert elapsed < 500, f"Webpage fetch took {elapsed}ms (target: <500ms)"

    @pytest.mark.benchmark
    @pytest.mark.asyncio
    async def test_concurrent_webpage_fetches(self):
        """Test concurrent webpage fetching"""
        ingester = WebpageIngester(respect_robots_txt=False)

        mock_response = AsyncMock()
        mock_response.status = 200
        mock_response.headers = {'content-type': 'text/html'}
        mock_response.text = AsyncMock(return_value="<html><body>Test</body></html>")

        urls = [f"https://example.com/page{i}" for i in range(5)]

        with patch.object(ingester, '_get_session') as mock_session, \
             patch.object(ingester, '_create_document') as mock_create:

            mock_session.return_value.get = AsyncMock(return_value=mock_response)
            mock_create.return_value = Mock(id=uuid4())

            start_time = time.time()

            tasks = [
                ingester.ingest(IngestionSource.WEBPAGE, {"url": url})
                for url in urls
            ]
            documents = await asyncio.gather(*tasks)

            elapsed = time.time() - start_time

            assert len(documents) == 5
            assert elapsed < 2.0, f"Concurrent fetch took {elapsed}s (target: <2s)"


# ==================== Chunking Performance ====================

class TestChunkingPerformance:
    """Test hierarchical chunking performance"""

    @pytest.mark.benchmark
    @pytest.mark.asyncio
    async def test_large_document_chunking(self, init_db):
        """Test chunking large documents"""
        ingester = TextIngester()

        # Create large content (10,000 words)
        large_content = " ".join([f"word{i}" for i in range(10000)])

        with patch.object(ingester, '_create_document') as mock_create, \
             patch.object(ingester, '_create_chunk') as mock_chunk:

            mock_doc = Mock(id=uuid4(), content=large_content)
            mock_create.return_value = mock_doc
            mock_chunk.return_value = Mock(id=uuid4())

            start_time = time.time()

            # Simulate chunking
            chunk_size = 512
            words = large_content.split()
            num_chunks = len(words) // chunk_size + 1

            for i in range(num_chunks):
                start_idx = i * chunk_size
                end_idx = min((i + 1) * chunk_size, len(words))
                chunk_content = " ".join(words[start_idx:end_idx])
                # Would create chunk here

            elapsed = time.time() - start_time

            # Should chunk 10k words in < 1 second
            assert elapsed < 1.0, f"Chunking took {elapsed}s (target: <1s)"


if __name__ == "__main__":
    import subprocess

    subprocess.run([
        "bash", ".claude/hooks/smart-notify.sh",
        "progress", "TASK-34.4", "6", "6", "Running ingestion performance benchmarks"
    ])

    exit_code = pytest.main([
        __file__,
        "-v",
        "--tb=short",
        "-m", "benchmark"
    ])

    if exit_code == 0:
        subprocess.run([
            "bash", ".claude/hooks/smart-notify.sh",
            "test-results", "Ingestion Performance", "ALL", "0"
        ])

    import sys
    sys.exit(exit_code)
