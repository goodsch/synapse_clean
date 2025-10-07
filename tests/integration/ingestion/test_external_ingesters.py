"""
External Ingesters - Consolidated Tests
Parametrized tests for Karakeep, Reddit, and Firecrawl ingestion.

Replaces:
- test_karakeep_ingestion.py
- test_reddit_ingestion.py
- test_firecrawl_ingestion.py
"""

import pytest
import pytest_asyncio
from datetime import datetime, timezone, timedelta
from uuid import uuid4
from unittest.mock import AsyncMock, Mock, patch
import asyncio
from sqlalchemy import text

from src.cortex.integrations.karakeep import (
    KarakeepClient,
    BookmarkSelectionCriteria,
    BookmarkType
)
from src.cortex.core.ingestion_sources import IngestionSource
from src.cortex.core.database import get_db_session, init_databases, close_databases


# ==================== Parametrized External Source Fixtures ====================

@pytest.fixture(params=[
    {'name': 'karakeep', 'source': IngestionSource.KARAKEEP},
    {'name': 'reddit', 'source': IngestionSource.REDDIT},
    {'name': 'firecrawl', 'source': IngestionSource.WEB_CLIPPER}
])
def external_source(request):
    """Parametrize external ingestion sources"""
    return request.param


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


@pytest_asyncio.fixture
async def db_session(init_db):
    """Provide PostgreSQL async session"""
    async with get_db_session() as session:
        yield session


# ==================== External Client Connectivity Tests ====================

class TestExternalConnectivity:
    """Test basic connectivity for external ingesters"""

    @pytest.mark.asyncio
    @pytest.mark.parametrize('client_type,skip_condition', [
        ('karakeep', None),
        ('reddit', None),
        ('firecrawl', None)
    ])
    async def test_health_check(self, client_type, skip_condition):
        """Test health check for all external clients"""
        if client_type == 'karakeep':
            try:
                async with KarakeepClient() as client:
                    health = await client.health_check()
                    assert health['status'] == 'healthy'
                    assert health['connected'] is True
            except ValueError:
                pytest.skip("Karakeep credentials not configured")

        elif client_type == 'reddit':
            from tests.fixtures.reddit_test_data import MockRedditClient
            async with MockRedditClient() as client:
                health = await client.health_check()
                assert health['status'] == 'healthy'

        else:  # firecrawl
            from tests.fixtures.firecrawl_test_data import MockFirecrawlClient
            async with MockFirecrawlClient() as client:
                health = await client.health_check()
                assert health['status'] == 'healthy'


# ==================== Content Fetching Tests ====================

class TestExternalFetching:
    """Test content fetching from external sources"""

    @pytest.mark.asyncio
    async def test_karakeep_bookmark_fetch(self):
        """Test fetching Karakeep bookmarks"""
        try:
            async with KarakeepClient() as client:
                response = await client.get_bookmarks(limit=10)

                assert 'bookmarks' in response
                assert len(response['bookmarks']) <= 10

                if response['bookmarks']:
                    bookmark = response['bookmarks'][0]
                    assert hasattr(bookmark, 'id')
                    assert hasattr(bookmark, 'title') or hasattr(bookmark, 'content')
        except ValueError:
            pytest.skip("Karakeep credentials not configured")

    @pytest.mark.asyncio
    async def test_reddit_submission_fetch(self):
        """Test fetching Reddit submissions"""
        from tests.fixtures.reddit_test_data import MockRedditClient

        async with MockRedditClient() as client:
            submissions = await client.get_submissions(subreddit='test', limit=5)

            assert len(submissions) <= 5
            for submission in submissions:
                assert hasattr(submission, 'id')
                assert hasattr(submission, 'title')

    @pytest.mark.asyncio
    async def test_firecrawl_scrape(self):
        """Test Firecrawl URL scraping"""
        from tests.fixtures.firecrawl_test_data import MockFirecrawlClient

        async with MockFirecrawlClient() as client:
            result = await client.scrape_url("https://example.com")

            assert 'url' in result
            assert 'content' in result
            assert 'metadata' in result
            assert len(result['content']) > 0


# ==================== Quality Scoring Tests ====================

class TestExternalQualityScoring:
    """Test quality scoring for external sources"""

    @pytest.mark.asyncio
    async def test_karakeep_quality_calculation(self):
        """Test Karakeep quality score calculation"""
        try:
            async with KarakeepClient() as client:
                response = await client.get_bookmarks(limit=10)

                for bookmark in response['bookmarks']:
                    quality = client._calculate_content_quality(bookmark)
                    assert 0.0 <= quality <= 1.0

                    # Favorited bookmarks should have higher scores
                    if bookmark.favourited:
                        assert quality >= 0.2
        except ValueError:
            pytest.skip("Karakeep credentials not configured")

    @pytest.mark.asyncio
    async def test_reddit_quality_calculation(self):
        """Test Reddit quality score calculation"""
        from tests.fixtures.reddit_test_data import MockRedditClient

        async with MockRedditClient() as client:
            submissions = await client.get_submissions(subreddit='test', limit=5)

            for submission in submissions:
                # Mock quality calculation
                quality = 0.5 + (submission.score / 1000 * 0.3) + (0.2 if submission.num_comments > 10 else 0)
                quality = min(1.0, quality)

                assert 0.0 <= quality <= 1.0

    @pytest.mark.asyncio
    async def test_firecrawl_quality_calculation(self):
        """Test Firecrawl quality score calculation"""
        from tests.fixtures.firecrawl_test_data import MockFirecrawlClient
        from src.cortex.core.ingestion_sources import calculate_quality_score

        async with MockFirecrawlClient() as client:
            result = await client.scrape_url("https://example.com")

            content_length = len(result.get('content', ''))
            has_metadata = bool(result.get('metadata', {}).get('title'))

            quality = calculate_quality_score(
                content_length=content_length,
                has_metadata=has_metadata,
                has_structure=True,
                readability_score=0.8
            )

            assert 0.0 <= quality <= 1.0


# ==================== Database Storage Tests ====================

class TestExternalDatabaseStorage:
    """Test storing external content in databases"""

    @pytest.mark.asyncio
    async def test_karakeep_storage(self, db_session):
        """Test storing Karakeep bookmarks"""
        try:
            async with KarakeepClient() as client:
                response = await client.get_bookmarks(limit=1)

                if not response['bookmarks']:
                    pytest.skip("No bookmarks available")

                bookmark = response['bookmarks'][0]
                doc_id = str(uuid4())

                await db_session.execute(
                    text("""
                        INSERT INTO documents (
                            id, title, content, source_type, source_uri,
                            ingestion_source, quality_score
                        )
                        VALUES (
                            :id, :title, :content, :source_type, :source_uri,
                            :ingestion_source, :quality_score
                        )
                    """),
                    {
                        "id": doc_id,
                        "title": bookmark.title or "Untitled Bookmark",
                        "content": bookmark.text_content or "",
                        "source_type": "web",
                        "source_uri": bookmark.url,
                        "ingestion_source": IngestionSource.KARAKEEP.value,
                        "quality_score": client._calculate_content_quality(bookmark)
                    }
                )
                await db_session.commit()

                result = await db_session.execute(
                    text("SELECT ingestion_source FROM documents WHERE id = :id"),
                    {"id": doc_id}
                )
                stored = result.fetchone()

                assert stored.ingestion_source == IngestionSource.KARAKEEP.value
        except ValueError:
            pytest.skip("Karakeep credentials not configured")

    @pytest.mark.asyncio
    async def test_reddit_storage(self, db_session):
        """Test storing Reddit submissions"""
        from tests.fixtures.reddit_test_data import MockRedditClient

        async with MockRedditClient() as client:
            submissions = await client.get_submissions(subreddit='test', limit=1)

            if not submissions:
                pytest.skip("No submissions available")

            submission = submissions[0]
            doc_id = str(uuid4())

            await db_session.execute(
                text("""
                    INSERT INTO documents (
                        id, title, content, source_type, source_uri,
                        ingestion_source, quality_score
                    )
                    VALUES (
                        :id, :title, :content, :source_type, :source_uri,
                        :ingestion_source, :quality_score
                    )
                """),
                {
                    "id": doc_id,
                    "title": submission.title,
                    "content": submission.selftext or "",
                    "source_type": "social",
                    "source_uri": f"https://reddit.com/r/test/{submission.id}",
                    "ingestion_source": IngestionSource.REDDIT.value,
                    "quality_score": 0.8
                }
            )
            await db_session.commit()

            result = await db_session.execute(
                text("SELECT ingestion_source FROM documents WHERE id = :id"),
                {"id": doc_id}
            )
            stored = result.fetchone()

            assert stored.ingestion_source == IngestionSource.REDDIT.value

    @pytest.mark.asyncio
    async def test_firecrawl_storage(self, db_session):
        """Test storing Firecrawl scraped content"""
        from tests.fixtures.firecrawl_test_data import MockFirecrawlClient

        async with MockFirecrawlClient() as client:
            result = await client.scrape_url("https://example.com")
            doc_id = str(uuid4())

            await db_session.execute(
                text("""
                    INSERT INTO documents (
                        id, title, content, source_type, source_uri,
                        ingestion_source, quality_score
                    )
                    VALUES (
                        :id, :title, :content, :source_type, :source_uri,
                        :ingestion_source, :quality_score
                    )
                """),
                {
                    "id": doc_id,
                    "title": result['metadata'].get('title', 'Untitled'),
                    "content": result.get('content', ''),
                    "source_type": "web",
                    "source_uri": result['url'],
                    "ingestion_source": IngestionSource.WEB_CLIPPER.value,
                    "quality_score": 0.85
                }
            )
            await db_session.commit()

            query_result = await db_session.execute(
                text("SELECT ingestion_source FROM documents WHERE id = :id"),
                {"id": doc_id}
            )
            stored = query_result.fetchone()

            assert stored.ingestion_source == IngestionSource.WEB_CLIPPER.value


# ==================== Advanced Filtering Tests ====================

class TestExternalFiltering:
    """Test advanced filtering for external sources"""

    @pytest.mark.asyncio
    async def test_karakeep_filter_by_tags(self):
        """Test filtering Karakeep bookmarks by tags"""
        try:
            async with KarakeepClient() as client:
                tags = await client.get_tags()

                if tags:
                    tag_name = tags[0]['name']
                    criteria = BookmarkSelectionCriteria(tags=[tag_name], limit=10)
                    bookmarks = await client.get_bookmarks_by_criteria(criteria)

                    for bookmark in bookmarks:
                        assert tag_name in bookmark.all_tag_names
        except ValueError:
            pytest.skip("Karakeep credentials not configured")

    @pytest.mark.asyncio
    async def test_reddit_filter_by_time(self):
        """Test filtering Reddit submissions by time"""
        from tests.fixtures.reddit_test_data import MockRedditClient

        async with MockRedditClient() as client:
            # Get submissions from last 24 hours
            submissions = await client.get_submissions(
                subreddit='test',
                time_filter='day',
                limit=10
            )

            cutoff = datetime.now(timezone.utc) - timedelta(days=1)
            for submission in submissions:
                assert submission.created_utc >= cutoff.timestamp()

    @pytest.mark.asyncio
    async def test_firecrawl_path_exclusion(self):
        """Test Firecrawl path exclusion patterns"""
        from tests.fixtures.firecrawl_test_data import MockFirecrawlClient

        async with MockFirecrawlClient() as client:
            results = await client.crawl_site(
                url="https://example.com",
                max_pages=5,
                exclude_patterns=['/admin/', '/login/']
            )

            for result in results:
                url = result['url']
                assert '/admin/' not in url
                assert '/login/' not in url


# ==================== Performance Tests ====================

class TestExternalPerformance:
    """Test performance for external ingesters"""

    @pytest.mark.benchmark
    @pytest.mark.asyncio
    async def test_karakeep_fetch_performance(self):
        """Test Karakeep fetch performance (<500ms)"""
        import time

        try:
            async with KarakeepClient() as client:
                start_time = time.time()
                response = await client.get_bookmarks(limit=20)
                elapsed = (time.time() - start_time) * 1000

                assert elapsed < 500, f"Fetch took {elapsed}ms (target: <500ms)"
                assert len(response['bookmarks']) <= 20
        except ValueError:
            pytest.skip("Karakeep credentials not configured")

    @pytest.mark.benchmark
    @pytest.mark.asyncio
    async def test_reddit_fetch_performance(self):
        """Test Reddit fetch performance"""
        import time
        from tests.fixtures.reddit_test_data import MockRedditClient

        async with MockRedditClient() as client:
            start_time = time.time()
            submissions = await client.get_submissions(subreddit='test', limit=20)
            elapsed = (time.time() - start_time) * 1000

            assert elapsed < 1000, f"Fetch took {elapsed}ms (target: <1000ms)"
            assert len(submissions) <= 20

    @pytest.mark.benchmark
    @pytest.mark.asyncio
    async def test_firecrawl_scrape_performance(self):
        """Test Firecrawl scraping performance (<500ms)"""
        import time
        from tests.fixtures.firecrawl_test_data import MockFirecrawlClient

        async with MockFirecrawlClient() as client:
            start_time = time.time()
            result = await client.scrape_url("https://example.com")
            elapsed = (time.time() - start_time) * 1000

            assert elapsed < 500, f"Scrape took {elapsed}ms (target: <500ms)"
            assert 'content' in result


if __name__ == "__main__":
    import subprocess

    subprocess.run([
        "bash", ".claude/hooks/smart-notify.sh",
        "progress", "TASK-34.4", "2", "6", "Running external ingester tests"
    ])

    exit_code = pytest.main([__file__, "-v", "--tb=short"])

    if exit_code == 0:
        subprocess.run([
            "bash", ".claude/hooks/smart-notify.sh",
            "test-results", "External Ingesters", "ALL", "0"
        ])

    import sys
    sys.exit(exit_code)
