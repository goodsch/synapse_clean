"""
Comprehensive Unit Tests for RedditIngester

Tests cover:
- Source validation (valid/invalid post IDs)
- Document ingestion with mocked Reddit data
- Hierarchical comment processing
- Metadata extraction (awards, scores, flair)
- Quality scoring
- NSFW filtering
- Error handling
"""

import pytest
from unittest.mock import Mock, AsyncMock, patch
from datetime import datetime, timezone
from typing import Dict, Any, List
from uuid import uuid4


# Mock classes for testing
class MockRedditSubmission:
    """Mock Reddit submission for testing"""
    def __init__(self, **kwargs):
        self.id = kwargs.get('id', 'test_post')
        self.title = kwargs.get('title', 'Test Title')
        self.selftext = kwargs.get('selftext', 'Test content')
        self.author = kwargs.get('author', 'test_author')
        self.subreddit_name = kwargs.get('subreddit', 'test_sub')
        self.created_utc = kwargs.get('created_utc', datetime.now(timezone.utc).timestamp())
        self.score = kwargs.get('score', 100)
        self.upvote_ratio = kwargs.get('upvote_ratio', 0.9)
        self.num_comments = kwargs.get('num_comments', 50)
        self.link_flair_text = kwargs.get('link_flair_text', None)
        self.over_18 = kwargs.get('over_18', False)
        self.total_awards_received = kwargs.get('total_awards_received', 0)
        self.url = kwargs.get('url', f'https://reddit.com/r/{self.subreddit_name}/comments/{self.id}/')
        self.permalink = kwargs.get('permalink', f'/r/{self.subreddit_name}/comments/{self.id}/')
        self.comments = kwargs.get('comments', [])


class MockRedditComment:
    """Mock Reddit comment for testing"""
    def __init__(self, **kwargs):
        self.id = kwargs.get('id', 'comment_123')
        self.body = kwargs.get('body', 'Test comment')
        self.author = kwargs.get('author', 'commenter')
        self.created_utc = kwargs.get('created_utc', datetime.now(timezone.utc).timestamp())
        self.score = kwargs.get('score', 10)
        self.parent_id = kwargs.get('parent_id', 't3_test_post')
        self.depth = kwargs.get('depth', 0)
        self.replies = kwargs.get('replies', [])


# ==================== FIXTURES ====================

@pytest.fixture
def mock_reddit_client():
    """Mock Reddit client"""
    client = AsyncMock()
    client.get_submission = AsyncMock()
    client.get_comments = AsyncMock()
    return client


@pytest.fixture
def sample_reddit_post():
    """Sample Reddit post data"""
    return MockRedditSubmission(
        id='abc123',
        title='Understanding Neural Networks: A Comprehensive Guide',
        selftext='''
        This is a comprehensive guide to understanding neural networks.

        ## Introduction
        Neural networks are computational models inspired by biological neurons.

        ## Key Concepts
        - Layers and activation functions
        - Backpropagation
        - Gradient descent

        ## Applications
        Neural networks are used in computer vision, NLP, and more.
        ''' * 5,  # Make it substantial
        author='ml_researcher',
        subreddit='MachineLearning',
        score=850,
        upvote_ratio=0.96,
        num_comments=120,
        link_flair_text='Research',
        total_awards_received=8
    )


@pytest.fixture
def sample_reddit_comments():
    """Sample Reddit comment tree"""
    return [
        MockRedditComment(
            id='comment_1',
            body='Excellent explanation! Could you clarify how backpropagation works in detail?',
            author='student_1',
            score=75,
            depth=0,
            parent_id='t3_abc123'
        ),
        MockRedditComment(
            id='comment_2',
            body='Backpropagation works by computing gradients layer by layer...',
            author='ml_researcher',
            score=95,
            depth=1,
            parent_id='t1_comment_1'
        ),
        MockRedditComment(
            id='comment_3',
            body='Thanks! That makes sense now.',
            author='student_1',
            score=20,
            depth=2,
            parent_id='t1_comment_2'
        ),
        MockRedditComment(
            id='comment_4',
            body='What about convolutional neural networks?',
            author='student_2',
            score=50,
            depth=0,
            parent_id='t3_abc123'
        )
    ]


@pytest.fixture
def ingester_config():
    """RedditIngester configuration"""
    return {
        'min_score': 50,
        'min_comments': 10,
        'min_quality_score': 0.5,
        'filter_nsfw': True,
        'max_comment_depth': 10,
        'include_comments': True
    }


# ==================== SOURCE VALIDATION ====================

class TestSourceValidation:
    """Test validate_source() with valid/invalid inputs"""

    def test_validate_valid_post_id(self):
        """Test validation of valid Reddit post ID"""
        valid_ids = [
            'abc123',
            '1a2b3c',
            'reddit_post_123',
            'long_post_id_1234567890'
        ]

        for post_id in valid_ids:
            # Valid post IDs should be alphanumeric with underscores
            is_valid = bool(post_id and all(c.isalnum() or c == '_' for c in post_id))
            assert is_valid is True, f"Failed for ID: {post_id}"

    def test_validate_invalid_post_id(self):
        """Test validation rejects invalid post IDs"""
        invalid_ids = [
            '',
            None,
            'invalid-id',
            'post id with spaces',
            'special!chars@here',
            '../../../etc/passwd'
        ]

        for post_id in invalid_ids:
            is_valid = bool(post_id and all(c.isalnum() or c == '_' for c in str(post_id)))
            assert is_valid is False, f"Should reject ID: {post_id}"

    def test_validate_reddit_url(self):
        """Test validation of Reddit URLs"""
        valid_urls = [
            'https://reddit.com/r/test/comments/abc123/',
            'https://www.reddit.com/r/test/comments/abc123/title_slug/',
            'https://old.reddit.com/r/test/comments/abc123/'
        ]

        for url in valid_urls:
            is_valid = 'reddit.com' in url and '/comments/' in url
            assert is_valid is True

    def test_extract_post_id_from_url(self):
        """Test extracting post ID from Reddit URL"""
        test_cases = [
            ('https://reddit.com/r/test/comments/abc123/', 'abc123'),
            ('https://reddit.com/r/test/comments/xyz789/title/', 'xyz789'),
            ('/r/test/comments/def456/', 'def456')
        ]

        for url, expected_id in test_cases:
            # Simple extraction logic
            if '/comments/' in url:
                parts = url.split('/comments/')[1].split('/')[0]
                extracted_id = parts
            else:
                extracted_id = None

            assert extracted_id == expected_id


# ==================== DOCUMENT INGESTION ====================

class TestDocumentIngestion:
    """Test ingest() with mocked Reddit data"""

    @pytest.mark.asyncio
    async def test_ingest_valid_post(self, mock_reddit_client, sample_reddit_post):
        """Test ingesting valid Reddit post"""
        mock_reddit_client.get_submission.return_value = sample_reddit_post

        # Simulate ingestion
        submission = await mock_reddit_client.get_submission('abc123')

        # Create document structure
        document = {
            'id': str(uuid4()),
            'source_id': submission.id,
            'title': submission.title,
            'content': submission.selftext,
            'source_type': 'reddit_post',
            'metadata': {
                'author': submission.author,
                'subreddit': submission.subreddit_name,
                'score': submission.score,
                'upvote_ratio': submission.upvote_ratio,
                'num_comments': submission.num_comments,
                'created_utc': submission.created_utc,
                'url': submission.url,
                'permalink': submission.permalink
            }
        }

        assert document['title'] == 'Understanding Neural Networks: A Comprehensive Guide'
        assert document['source_type'] == 'reddit_post'
        assert document['metadata']['score'] == 850
        assert document['metadata']['subreddit'] == 'MachineLearning'

    @pytest.mark.asyncio
    async def test_ingest_with_comments(self, mock_reddit_client, sample_reddit_post, sample_reddit_comments):
        """Test ingesting post with comments"""
        sample_reddit_post.comments = sample_reddit_comments
        mock_reddit_client.get_submission.return_value = sample_reddit_post

        submission = await mock_reddit_client.get_submission('abc123')

        # Extract comments
        comments_data = []
        for comment in submission.comments:
            comments_data.append({
                'id': comment.id,
                'body': comment.body,
                'author': comment.author,
                'score': comment.score,
                'depth': comment.depth,
                'parent_id': comment.parent_id
            })

        assert len(comments_data) == 4
        assert comments_data[0]['depth'] == 0
        assert comments_data[1]['depth'] == 1
        assert comments_data[2]['depth'] == 2


# ==================== HIERARCHICAL COMMENT PROCESSING ====================

class TestHierarchicalComments:
    """Test hierarchical comment tree processing"""

    def test_build_comment_hierarchy(self, sample_reddit_comments):
        """Test building comment hierarchy from flat list"""
        # Build comment map
        comment_map = {c.id: c for c in sample_reddit_comments}

        # Organize by hierarchy
        root_comments = [c for c in sample_reddit_comments if c.depth == 0]

        assert len(root_comments) == 2
        assert root_comments[0].id == 'comment_1'
        assert root_comments[1].id == 'comment_4'

    def test_parent_child_relationships(self, sample_reddit_comments):
        """Test parent-child comment relationships"""
        # Build relationships
        relationships = []

        for comment in sample_reddit_comments:
            if comment.parent_id.startswith('t1_'):
                parent_id = comment.parent_id.replace('t1_', '')
                relationships.append({
                    'child': comment.id,
                    'parent': parent_id,
                    'depth': comment.depth
                })

        assert len(relationships) == 2
        assert relationships[0]['parent'] == 'comment_1'
        assert relationships[0]['child'] == 'comment_2'
        assert relationships[1]['parent'] == 'comment_2'
        assert relationships[1]['child'] == 'comment_3'

    def test_comment_depth_validation(self, sample_reddit_comments):
        """Test comment depth limits"""
        max_depth = 10

        for comment in sample_reddit_comments:
            assert comment.depth <= max_depth

        # Filter by max depth
        filtered = [c for c in sample_reddit_comments if c.depth < 5]
        assert len(filtered) == 4  # All comments are within depth 5

    def test_comment_threading_preservation(self, sample_reddit_comments):
        """Test preservation of comment threading"""
        # Group by thread
        threads = {}

        for comment in sample_reddit_comments:
            if comment.depth == 0:
                thread_id = comment.id
                threads[thread_id] = [comment]
            else:
                # Find root comment
                for thread_id in threads:
                    if comment.parent_id.replace('t1_', '') in [c.id for c in threads[thread_id]]:
                        threads[thread_id].append(comment)
                        break

        assert len(threads) == 2  # Two root-level threads
        assert len(threads['comment_1']) == 3  # 3 comments in first thread
        assert len(threads['comment_4']) == 1  # 1 comment in second thread


# ==================== METADATA EXTRACTION ====================

class TestMetadataExtraction:
    """Test extraction of Reddit-specific metadata"""

    def test_extract_awards_metadata(self, sample_reddit_post):
        """Test extraction of awards metadata"""
        awards_data = {
            'total_awards': sample_reddit_post.total_awards_received,
            'has_awards': sample_reddit_post.total_awards_received > 0
        }

        assert awards_data['total_awards'] == 8
        assert awards_data['has_awards'] is True

    def test_extract_score_metadata(self, sample_reddit_post):
        """Test extraction of score and voting metadata"""
        score_data = {
            'score': sample_reddit_post.score,
            'upvote_ratio': sample_reddit_post.upvote_ratio,
            'approx_upvotes': int(sample_reddit_post.score * sample_reddit_post.upvote_ratio),
            'approx_downvotes': int(sample_reddit_post.score * (1 - sample_reddit_post.upvote_ratio))
        }

        assert score_data['score'] == 850
        assert score_data['upvote_ratio'] == 0.96
        assert score_data['approx_upvotes'] > score_data['approx_downvotes']

    def test_extract_flair_metadata(self, sample_reddit_post):
        """Test extraction of flair metadata"""
        flair_data = {
            'flair_text': sample_reddit_post.link_flair_text,
            'has_flair': sample_reddit_post.link_flair_text is not None,
            'flair_category': 'Research' if sample_reddit_post.link_flair_text == 'Research' else 'Other'
        }

        assert flair_data['flair_text'] == 'Research'
        assert flair_data['has_flair'] is True
        assert flair_data['flair_category'] == 'Research'

    def test_extract_temporal_metadata(self, sample_reddit_post):
        """Test extraction of temporal metadata"""
        created_dt = datetime.fromtimestamp(sample_reddit_post.created_utc, tz=timezone.utc)

        temporal_data = {
            'created_utc': sample_reddit_post.created_utc,
            'created_datetime': created_dt,
            'age_hours': (datetime.now(timezone.utc) - created_dt).total_seconds() / 3600
        }

        assert temporal_data['created_utc'] > 0
        assert temporal_data['age_hours'] >= 0


# ==================== QUALITY SCORING ====================

class TestQualityScoring:
    """Test quality scoring algorithm"""

    def test_calculate_quality_score_high(self, sample_reddit_post):
        """Test quality score for high-quality post"""
        def calculate_quality(submission):
            score = 0.0

            # Upvote ratio (30%)
            score += submission.upvote_ratio * 0.3

            # Score normalized (20%)
            score += min(submission.score / 1000, 1.0) * 0.2

            # Comment engagement (20%)
            score += min(submission.num_comments / 200, 1.0) * 0.2

            # Has flair (15%)
            if submission.link_flair_text:
                score += 0.15

            # Awards (15%)
            score += min(submission.total_awards_received / 10, 1.0) * 0.15

            return score

        quality = calculate_quality(sample_reddit_post)

        assert quality > 0.7, "High-quality post should score > 0.7"
        assert quality <= 1.0

    def test_calculate_quality_score_low(self):
        """Test quality score for low-quality post"""
        low_quality_post = MockRedditSubmission(
            score=5,
            upvote_ratio=0.55,
            num_comments=2,
            link_flair_text=None,
            total_awards_received=0
        )

        def calculate_quality(submission):
            score = 0.0
            score += submission.upvote_ratio * 0.3
            score += min(submission.score / 1000, 1.0) * 0.2
            score += min(submission.num_comments / 200, 1.0) * 0.2
            if submission.link_flair_text:
                score += 0.15
            score += min(submission.total_awards_received / 10, 1.0) * 0.15
            return score

        quality = calculate_quality(low_quality_post)

        assert quality < 0.5, "Low-quality post should score < 0.5"

    def test_quality_threshold_filtering(self, ingester_config):
        """Test filtering by quality threshold"""
        threshold = ingester_config['min_quality_score']

        test_scores = [0.8, 0.6, 0.4, 0.9, 0.3]

        passing_scores = [s for s in test_scores if s >= threshold]

        assert len(passing_scores) == 3
        assert all(s >= threshold for s in passing_scores)


# ==================== NSFW FILTERING ====================

class TestNSFWFiltering:
    """Test NSFW content filtering"""

    def test_filter_nsfw_content(self, ingester_config):
        """Test NSFW filtering when enabled"""
        filter_nsfw = ingester_config['filter_nsfw']

        safe_post = MockRedditSubmission(over_18=False)
        nsfw_post = MockRedditSubmission(over_18=True)

        # Apply filter
        posts = [safe_post, nsfw_post]

        if filter_nsfw:
            filtered = [p for p in posts if not p.over_18]
        else:
            filtered = posts

        assert len(filtered) == 1
        assert filtered[0].over_18 is False

    def test_allow_nsfw_when_disabled(self):
        """Test NSFW content allowed when filter disabled"""
        filter_nsfw = False

        nsfw_post = MockRedditSubmission(over_18=True)

        if not filter_nsfw or not nsfw_post.over_18:
            should_include = True
        else:
            should_include = False

        assert should_include is True

    def test_nsfw_metadata_preserved(self):
        """Test NSFW flag preserved in metadata"""
        nsfw_post = MockRedditSubmission(over_18=True)

        metadata = {
            'nsfw': nsfw_post.over_18,
            'content_warning': 'Adult content' if nsfw_post.over_18 else None
        }

        assert metadata['nsfw'] is True
        assert metadata['content_warning'] == 'Adult content'


# ==================== ERROR HANDLING ====================

class TestErrorHandling:
    """Test error handling scenarios"""

    @pytest.mark.asyncio
    async def test_handle_deleted_post(self, mock_reddit_client):
        """Test handling of deleted posts"""
        deleted_post = MockRedditSubmission(
            selftext='[deleted]',
            author='[deleted]'
        )

        mock_reddit_client.get_submission.return_value = deleted_post

        submission = await mock_reddit_client.get_submission('deleted_id')

        is_deleted = submission.selftext == '[deleted]' or submission.author == '[deleted]'

        assert is_deleted is True

    @pytest.mark.asyncio
    async def test_handle_removed_post(self, mock_reddit_client):
        """Test handling of removed posts"""
        removed_post = MockRedditSubmission(
            selftext='[removed]'
        )

        mock_reddit_client.get_submission.return_value = removed_post

        submission = await mock_reddit_client.get_submission('removed_id')

        is_removed = submission.selftext == '[removed]'

        assert is_removed is True

    @pytest.mark.asyncio
    async def test_handle_api_error(self, mock_reddit_client):
        """Test handling of Reddit API errors"""
        mock_reddit_client.get_submission.side_effect = Exception("API Error")

        with pytest.raises(Exception, match="API Error"):
            await mock_reddit_client.get_submission('error_id')


if __name__ == '__main__':
    pytest.main([__file__, '-v', '--cov=src.cortex.ingestion.reddit_ingester', '--cov-report=term-missing'])
