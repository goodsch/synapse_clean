"""
Reddit Test Data and Mock Fixtures

Provides mock Reddit data for testing without live API access.
"""

from datetime import datetime, timezone, timedelta
from typing import List, Dict, Any, Optional
from uuid import uuid4
import random


# ==================== Mock Data Generators ====================

def create_mock_reddit_post(
    post_id: Optional[str] = None,
    title: Optional[str] = None,
    body: Optional[str] = None,
    subreddit: str = "test",
    author: str = "test_user",
    score: int = 10,
    num_comments: int = 5
) -> Dict[str, Any]:
    """Create mock Reddit post"""

    post_id = post_id or f"t3_{uuid4().hex[:10]}"
    created_time = datetime.now(timezone.utc) - timedelta(days=random.randint(1, 30))

    return {
        'id': post_id,
        'title': title or f'Mock Reddit Post {post_id[:6]}',
        'selftext': body or 'Mock post content for testing.',
        'subreddit': subreddit,
        'author': author,
        'score': score,
        'num_comments': num_comments,
        'created_utc': int(created_time.timestamp()),
        'permalink': f'/r/{subreddit}/comments/{post_id}/',
        'url': f'https://reddit.com/r/{subreddit}/comments/{post_id}/',
        'is_self': True,
        'link_flair_text': 'Discussion',
        'over_18': False,
        'spoiler': False,
        'stickied': False
    }


def create_mock_reddit_comment(
    comment_id: Optional[str] = None,
    body: Optional[str] = None,
    author: str = "test_commenter",
    score: int = 5
) -> Dict[str, Any]:
    """Create mock Reddit comment"""

    comment_id = comment_id or f"t1_{uuid4().hex[:10]}"
    created_time = datetime.now(timezone.utc) - timedelta(hours=random.randint(1, 24))

    return {
        'id': comment_id,
        'body': body or 'Mock comment content for testing.',
        'author': author,
        'score': score,
        'created_utc': int(created_time.timestamp()),
        'permalink': f'/r/test/comments/post123/{comment_id}/',
        'is_submitter': False,
        'parent_id': f't3_{uuid4().hex[:10]}'
    }


# ==================== Mock Reddit Client ====================

class MockRedditClient:
    """Mock Reddit client for testing without live API"""

    def __init__(self):
        self.posts_db = []
        self.comments_db = []

        # Generate sample posts
        subreddits = ['MachineLearning', 'artificial', 'neuralnetworks', 'deeplearning']

        for i in range(50):
            post = create_mock_reddit_post(
                title=f'Interesting ML Post {i}',
                body=f'This is a detailed post about machine learning topic {i}. ' * 10,
                subreddit=random.choice(subreddits),
                score=random.randint(10, 1000),
                num_comments=random.randint(5, 50)
            )
            self.posts_db.append(post)

        # Generate sample comments
        for i in range(100):
            comment = create_mock_reddit_comment(
                body=f'Thoughtful comment about ML {i}.',
                score=random.randint(1, 100)
            )
            self.comments_db.append(comment)

    async def search_submissions(
        self,
        query: str,
        subreddit: Optional[str] = None,
        sort: str = "relevance",
        time_filter: str = "all",
        limit: int = 25
    ) -> List[Dict[str, Any]]:
        """Mock search submissions"""

        # Filter posts
        filtered = [
            post for post in self.posts_db
            if (subreddit is None or post['subreddit'] == subreddit) and
               (query.lower() in post['title'].lower() or query.lower() in post['selftext'].lower())
        ]

        # Sort results
        if sort == "top":
            filtered.sort(key=lambda x: x['score'], reverse=True)
        elif sort == "new":
            filtered.sort(key=lambda x: x['created_utc'], reverse=True)

        return filtered[:limit]

    async def get_submission(self, submission_id: str) -> Dict[str, Any]:
        """Mock get submission by ID"""
        # Return mock post
        return create_mock_reddit_post(post_id=submission_id)

    async def get_subreddit_hot(
        self,
        subreddit: str,
        limit: int = 25
    ) -> List[Dict[str, Any]]:
        """Mock get hot posts from subreddit"""
        filtered = [
            post for post in self.posts_db
            if post['subreddit'] == subreddit
        ]

        filtered.sort(key=lambda x: x['score'], reverse=True)
        return filtered[:limit]


def create_mock_reddit_response(
    count: int = 10,
    subreddit: str = "test"
) -> List[Dict[str, Any]]:
    """Create mock Reddit API response with multiple posts"""
    return [
        create_mock_reddit_post(
            title=f'Test Post {i}',
            body=f'Test content for post {i}',
            subreddit=subreddit
        )
        for i in range(count)
    ]
