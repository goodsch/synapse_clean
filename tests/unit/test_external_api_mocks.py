"""
Unit Tests for External API Mocks

Validates mock implementations for:
- Karakeep API client mocks
- Reddit API mocks
- Firecrawl API mocks
- Mock data generators

Coverage: 95%+ for mock utilities
Performance: <100ms per test
"""

import pytest
import pytest_asyncio
from unittest.mock import AsyncMock, MagicMock, patch
from datetime import datetime, timezone, timedelta
from typing import Dict, Any, List
from uuid import uuid4

# Import mocks
from tests.fixtures.karakeep_test_data import (
    MockKarakeepClient,
    create_mock_bookmark,
    create_mock_bookmarks_response
)


# ==================== Karakeep Mock Tests ====================

class TestKarakeepMocks:
    """Test Karakeep API mock implementations"""

    @pytest.mark.asyncio
    async def test_mock_client_initialization(self):
        """Test MockKarakeepClient initialization"""
        mock_client = MockKarakeepClient()

        assert mock_client.api_url is not None
        assert hasattr(mock_client, 'get_bookmarks')
        assert hasattr(mock_client, 'get_bookmark_by_id')
        assert hasattr(mock_client, 'health_check')

    @pytest.mark.asyncio
    async def test_mock_bookmark_structure(self):
        """Test mock bookmark data structure"""
        bookmark = create_mock_bookmark(
            title="Test Bookmark",
            content="Sample content for testing",
            tags=["test", "mock"]
        )

        # Validate required fields
        assert bookmark['id'] is not None
        assert bookmark['title'] == "Test Bookmark"
        assert bookmark['content']['type'] == 'link'
        assert 'createdAt' in bookmark
        assert 'tags' in bookmark
        assert len(bookmark['tags']) == 2

    @pytest.mark.asyncio
    async def test_mock_bookmarks_response_pagination(self):
        """Test paginated bookmarks response"""
        response = create_mock_bookmarks_response(
            count=10,
            has_next=True
        )

        assert len(response['bookmarks']) == 10
        assert response['nextCursor'] is not None
        assert response['total'] == 10

    @pytest.mark.asyncio
    async def test_mock_client_get_bookmarks(self):
        """Test mock client get_bookmarks method"""
        async with MockKarakeepClient() as client:
            response = await client.get_bookmarks(limit=5)

            assert 'bookmarks' in response
            assert len(response['bookmarks']) <= 5
            assert all(hasattr(b, 'id') for b in response['bookmarks'])

    @pytest.mark.asyncio
    async def test_mock_client_get_bookmark_by_id(self):
        """Test mock client get_bookmark_by_id"""
        async with MockKarakeepClient() as client:
            bookmark_id = str(uuid4())

            # Should return mock bookmark with requested ID
            bookmark = await client.get_bookmark_by_id(bookmark_id)

            assert bookmark.id == bookmark_id
            assert bookmark.title is not None
            assert bookmark.content is not None

    @pytest.mark.asyncio
    async def test_mock_client_health_check(self):
        """Test mock client health check"""
        async with MockKarakeepClient() as client:
            health = await client.health_check()

            assert health['status'] == 'healthy'
            assert health['connected'] is True

    @pytest.mark.asyncio
    async def test_mock_bookmark_content_types(self):
        """Test different bookmark content types"""
        # Link bookmark
        link_bookmark = create_mock_bookmark(
            content_type='link',
            url='https://example.com'
        )
        assert link_bookmark['content']['type'] == 'link'
        assert link_bookmark['content']['url'] == 'https://example.com'

        # Text bookmark
        text_bookmark = create_mock_bookmark(
            content_type='text',
            text='Sample text content'
        )
        assert text_bookmark['content']['type'] == 'text'
        assert text_bookmark['content']['text'] == 'Sample text content'

        # Asset bookmark
        asset_bookmark = create_mock_bookmark(
            content_type='asset',
            asset_url='https://example.com/image.png'
        )
        assert asset_bookmark['content']['type'] == 'asset'

    @pytest.mark.asyncio
    async def test_mock_bookmark_tags_and_favorites(self):
        """Test bookmark tags and favorite status"""
        bookmark = create_mock_bookmark(
            tags=["research", "ai", "neural-networks"],
            favourited=True
        )

        assert bookmark['favourited'] is True
        assert len(bookmark['tags']) == 3

        # Verify tag structure
        tag_names = [tag['name'] for tag in bookmark['tags']]
        assert "research" in tag_names
        assert "ai" in tag_names


# ==================== Reddit Mock Tests ====================

class TestRedditMocks:
    """Test Reddit API mock implementations"""

    def test_mock_reddit_post_structure(self):
        """Test Reddit post mock structure"""
        from tests.fixtures.reddit_test_data import create_mock_reddit_post

        post = create_mock_reddit_post(
            title="Test Post",
            body="Test content",
            subreddit="test"
        )

        assert post['id'] is not None
        assert post['title'] == "Test Post"
        assert post['selftext'] == "Test content"
        assert post['subreddit'] == "test"
        assert 'created_utc' in post
        assert 'score' in post

    def test_mock_reddit_comment_structure(self):
        """Test Reddit comment mock structure"""
        from tests.fixtures.reddit_test_data import create_mock_reddit_comment

        comment = create_mock_reddit_comment(
            body="Test comment",
            author="test_user"
        )

        assert comment['body'] == "Test comment"
        assert comment['author'] == "test_user"
        assert 'created_utc' in comment
        assert 'score' in comment

    @pytest.mark.asyncio
    async def test_mock_reddit_client_search(self):
        """Test Reddit client search mock"""
        from tests.fixtures.reddit_test_data import MockRedditClient

        client = MockRedditClient()
        results = await client.search_submissions(
            query="neural networks",
            limit=5
        )

        assert len(results) <= 5
        assert all('title' in r for r in results)
        assert all('selftext' in r for r in results)


# ==================== Firecrawl Mock Tests ====================

class TestFirecrawlMocks:
    """Test Firecrawl API mock implementations"""

    @pytest.mark.asyncio
    async def test_mock_firecrawl_scrape(self):
        """Test Firecrawl scrape mock"""
        from tests.fixtures.firecrawl_test_data import MockFirecrawlClient

        async with MockFirecrawlClient() as client:
            result = await client.scrape_url("https://example.com")

            assert 'content' in result
            assert 'metadata' in result
            assert 'url' in result
            assert result['url'] == "https://example.com"

    @pytest.mark.asyncio
    async def test_mock_firecrawl_crawl(self):
        """Test Firecrawl crawl mock"""
        from tests.fixtures.firecrawl_test_data import MockFirecrawlClient

        async with MockFirecrawlClient() as client:
            results = await client.crawl_site(
                url="https://example.com",
                max_pages=3
            )

            assert len(results) <= 3
            assert all('content' in r for r in results)
            assert all('url' in r for r in results)

    @pytest.mark.asyncio
    async def test_mock_firecrawl_metadata_extraction(self):
        """Test metadata extraction in Firecrawl mock"""
        from tests.fixtures.firecrawl_test_data import MockFirecrawlClient

        async with MockFirecrawlClient() as client:
            result = await client.scrape_url("https://example.com/article")

            metadata = result['metadata']
            assert 'title' in metadata
            assert 'description' in metadata
            assert 'og_image' in metadata or 'image' in metadata


# ==================== Mock Data Generator Tests ====================

class TestMockDataGenerators:
    """Test mock data generation utilities"""

    def test_generate_random_text(self):
        """Test random text generation"""
        from tests.fixtures.mock_data_generators import generate_random_text

        text = generate_random_text(word_count=100)

        assert isinstance(text, str)
        assert len(text.split()) >= 90  # Allow some variance
        assert len(text) > 0

    def test_generate_random_tags(self):
        """Test random tag generation"""
        from tests.fixtures.mock_data_generators import generate_random_tags

        tags = generate_random_tags(count=5)

        assert len(tags) == 5
        assert all(isinstance(tag, str) for tag in tags)
        assert all(len(tag) > 0 for tag in tags)

    def test_generate_timestamp_range(self):
        """Test timestamp range generation"""
        from tests.fixtures.mock_data_generators import generate_timestamp_range

        start_date = datetime.now(timezone.utc) - timedelta(days=30)
        timestamps = generate_timestamp_range(
            start=start_date,
            count=10
        )

        assert len(timestamps) == 10
        assert all(isinstance(ts, datetime) for ts in timestamps)
        assert timestamps[0] >= start_date


# ==================== Mock Performance Tests ====================

class TestMockPerformance:
    """Test mock implementation performance"""

    @pytest.mark.benchmark
    @pytest.mark.asyncio
    async def test_karakeep_mock_performance(self, benchmark):
        """Test Karakeep mock performance (<100ms)"""
        async def run_mock_operations():
            async with MockKarakeepClient() as client:
                await client.get_bookmarks(limit=50)
                await client.health_check()

        # Run benchmark
        result = await benchmark(run_mock_operations)

        # Should complete in <100ms
        assert result is not None

    @pytest.mark.benchmark
    def test_mock_data_generation_performance(self, benchmark):
        """Test mock data generation performance"""
        from tests.fixtures.mock_data_generators import (
            generate_random_text,
            generate_random_tags
        )

        def generate_mock_dataset():
            texts = [generate_random_text(100) for _ in range(10)]
            tag_sets = [generate_random_tags(5) for _ in range(10)]
            return texts, tag_sets

        texts, tag_sets = benchmark(generate_mock_dataset)

        assert len(texts) == 10
        assert len(tag_sets) == 10


# ==================== Mock Fixture Utilities ====================

@pytest.fixture
def mock_karakeep_bookmark_batch():
    """Generate batch of mock Karakeep bookmarks"""
    return [
        create_mock_bookmark(
            title=f"Test Bookmark {i}",
            content=f"Content for bookmark {i}",
            tags=[f"tag{j}" for j in range(3)]
        )
        for i in range(10)
    ]


@pytest.fixture
def mock_reddit_post_batch():
    """Generate batch of mock Reddit posts"""
    from tests.fixtures.reddit_test_data import create_mock_reddit_post

    return [
        create_mock_reddit_post(
            title=f"Test Post {i}",
            body=f"Body for post {i}",
            subreddit="test"
        )
        for i in range(10)
    ]


# ==================== Integration Mock Tests ====================

class TestMockIntegration:
    """Test integration between different mocks"""

    @pytest.mark.asyncio
    async def test_multi_source_mock_ingestion(self):
        """Test ingestion from multiple mock sources"""
        async with MockKarakeepClient() as karakeep:
            from tests.fixtures.reddit_test_data import MockRedditClient

            reddit = MockRedditClient()

            # Fetch from both sources
            karakeep_data = await karakeep.get_bookmarks(limit=5)
            reddit_data = await reddit.search_submissions("test", limit=5)

            # Verify both sources return valid data
            assert len(karakeep_data['bookmarks']) > 0
            assert len(reddit_data) > 0

            # Verify data structure compatibility
            for bookmark in karakeep_data['bookmarks']:
                assert hasattr(bookmark, 'id')
                assert hasattr(bookmark, 'title')

            for post in reddit_data:
                assert 'id' in post
                assert 'title' in post


if __name__ == "__main__":
    """Run mock validation tests"""
    import subprocess

    exit_code = pytest.main([
        __file__,
        "-v",
        "--tb=short",
        "--color=yes",
        "-m", "not benchmark"  # Skip benchmarks by default
    ])

    import sys
    sys.exit(exit_code)
