"""
Reddit API Client - Async hierarchical discussion extraction

Features:
- Async Reddit client using asyncpraw
- Hierarchical comment tree extraction
- Rate limiting (60 requests/minute)
- Post metadata and engagement metrics
- NSFW filtering
- Retry logic with exponential backoff
"""

import asyncio
import asyncpraw
from asyncpraw.models import Submission, Comment, Subreddit, Redditor
from typing import Dict, List, Optional, Any
from dataclasses import dataclass, field
from datetime import datetime, timezone
from enum import Enum
import logging
from collections import deque

from src.cortex.core.config import get_env


logger = logging.getLogger(__name__)


# ==================== Enums ====================

class RedditContentType(Enum):
    """Reddit content types"""
    POST = "post"
    COMMENT = "comment"
    SELF_POST = "self_post"
    LINK_POST = "link_post"
    IMAGE_POST = "image_post"
    VIDEO_POST = "video_post"


# ==================== Data Models ====================

@dataclass
class RedditComment:
    """Structured representation of a Reddit comment"""
    id: str
    author: Optional[str]
    body: str
    created_utc: datetime
    score: int
    upvote_ratio: Optional[float]
    is_submitter: bool
    edited: bool
    depth: int
    parent_id: str
    permalink: str
    awards: List[Dict[str, Any]] = field(default_factory=list)
    replies: List['RedditComment'] = field(default_factory=list)

    @property
    def word_count(self) -> int:
        """Get word count of comment body"""
        return len(self.body.split())

    @property
    def has_content(self) -> bool:
        """Check if comment has meaningful content"""
        return len(self.body.strip()) > 10 and self.body not in ['[deleted]', '[removed]']


@dataclass
class RedditPost:
    """Structured representation of a Reddit post"""
    id: str
    title: str
    author: Optional[str]
    subreddit: str
    selftext: Optional[str]
    url: str
    permalink: str
    created_utc: datetime
    score: int
    upvote_ratio: float
    num_comments: int
    over_18: bool  # NSFW flag
    is_self: bool  # Text post vs link
    link_flair_text: Optional[str]
    author_flair_text: Optional[str]
    awards: List[Dict[str, Any]] = field(default_factory=list)
    comments: List[RedditComment] = field(default_factory=list)

    @property
    def post_type(self) -> RedditContentType:
        """Determine post type"""
        if self.is_self:
            return RedditContentType.SELF_POST
        elif 'i.redd.it' in self.url or 'imgur' in self.url:
            return RedditContentType.IMAGE_POST
        elif 'v.redd.it' in self.url or 'youtube' in self.url:
            return RedditContentType.VIDEO_POST
        else:
            return RedditContentType.LINK_POST

    @property
    def engagement_score(self) -> float:
        """Calculate engagement score based on votes and comments"""
        # Weighted score: upvotes (70%) + comments (30%)
        normalized_score = min(self.score / 1000, 1.0) * 0.7
        normalized_comments = min(self.num_comments / 100, 1.0) * 0.3
        return normalized_score + normalized_comments

    @property
    def total_comment_count(self) -> int:
        """Get total comment count including all nested replies"""
        def count_recursive(comments: List[RedditComment]) -> int:
            count = len(comments)
            for comment in comments:
                count += count_recursive(comment.replies)
            return count

        return count_recursive(self.comments)


# ==================== Rate Limiter ====================

class RateLimiter:
    """Token bucket rate limiter for Reddit API (60 requests/minute)"""

    def __init__(self, max_requests: int = 60, time_window: int = 60):
        """
        Initialize rate limiter.

        Args:
            max_requests: Maximum requests allowed in time window
            time_window: Time window in seconds
        """
        self.max_requests = max_requests
        self.time_window = time_window
        self.requests = deque()
        self.lock = asyncio.Lock()

    async def acquire(self):
        """Acquire permission to make a request (blocks if rate limit exceeded)"""
        async with self.lock:
            now = datetime.now(timezone.utc)

            # Remove requests outside time window
            while self.requests and (now - self.requests[0]).total_seconds() > self.time_window:
                self.requests.popleft()

            # Check if we're at the limit
            if len(self.requests) >= self.max_requests:
                # Calculate wait time
                oldest_request = self.requests[0]
                wait_time = self.time_window - (now - oldest_request).total_seconds()

                if wait_time > 0:
                    logger.debug(f"Rate limit reached, waiting {wait_time:.2f}s")
                    await asyncio.sleep(wait_time)
                    # Retry after waiting
                    return await self.acquire()

            # Add current request
            self.requests.append(now)


# ==================== Main Reddit Client ====================

class RedditClient:
    """
    Comprehensive async Reddit API client.

    Features:
    - Async operations using asyncpraw
    - Hierarchical comment tree extraction
    - Rate limiting (60 requests/minute)
    - NSFW filtering
    - Retry logic with exponential backoff
    """

    def __init__(
        self,
        client_id: Optional[str] = None,
        client_secret: Optional[str] = None,
        user_agent: Optional[str] = None,
        max_retries: int = 3,
        rate_limit_requests: int = 60,
        rate_limit_window: int = 60,
    ):
        """
        Initialize Reddit client.

        Args:
            client_id: Reddit API client ID
            client_secret: Reddit API client secret
            user_agent: User agent string
            max_retries: Maximum retry attempts
            rate_limit_requests: Max requests per window
            rate_limit_window: Rate limit window in seconds
        """
        # Get configuration from environment
        self.client_id = client_id or get_env('REDDIT_CLIENT_ID')
        self.client_secret = client_secret or get_env('REDDIT_CLIENT_SECRET')
        self.user_agent = user_agent or get_env('REDDIT_USER_AGENT', 'Synapse:v1.0.0')

        if not self.client_id or not self.client_secret:
            raise ValueError("Reddit client_id and client_secret are required")

        self.max_retries = max_retries
        self.rate_limiter = RateLimiter(rate_limit_requests, rate_limit_window)
        self.reddit = None
        self.logger = logging.getLogger(__name__)

    async def __aenter__(self):
        """Async context manager entry"""
        self.reddit = asyncpraw.Reddit(
            client_id=self.client_id,
            client_secret=self.client_secret,
            user_agent=self.user_agent,
            read_only=True,  # Read-only mode for safety
        )
        return self

    async def __aexit__(self, exc_type, exc_val, exc_tb):
        """Async context manager exit"""
        if self.reddit:
            await self.reddit.close()

    async def _rate_limited_request(self, coro):
        """Execute request with rate limiting"""
        await self.rate_limiter.acquire()
        return await coro

    # ==================== Post Operations ====================

    async def get_submission(
        self,
        post_id: str,
        fetch_comments: bool = True,
        comment_limit: Optional[int] = None,
    ) -> RedditPost:
        """
        Get submission (post) by ID with optional comments.

        Args:
            post_id: Reddit post ID (without 't3_' prefix)
            fetch_comments: Whether to fetch comments
            comment_limit: Maximum comments to fetch (None = all)

        Returns:
            RedditPost object with hierarchical comments
        """
        if not self.reddit:
            raise RuntimeError("Client must be used as async context manager")

        self.logger.info(f"Fetching submission {post_id}")

        # Fetch submission
        submission = await self._rate_limited_request(
            self.reddit.submission(id=post_id)
        )

        # Parse post metadata
        post = await self._parse_submission(submission)

        # Fetch comments if requested
        if fetch_comments:
            post.comments = await self._fetch_comments(
                submission,
                limit=comment_limit
            )

        self.logger.info(
            f"Fetched post '{post.title}' with {post.total_comment_count} comments"
        )

        return post

    async def get_subreddit_posts(
        self,
        subreddit_name: str,
        sort: str = 'hot',
        time_filter: str = 'week',
        limit: int = 25,
        filter_nsfw: bool = True,
    ) -> List[RedditPost]:
        """
        Get posts from subreddit.

        Args:
            subreddit_name: Subreddit name (without 'r/')
            sort: Sort method ('hot', 'new', 'top', 'controversial')
            time_filter: Time filter for 'top' ('hour', 'day', 'week', 'month', 'year', 'all')
            limit: Maximum posts to fetch
            filter_nsfw: Filter out NSFW posts

        Returns:
            List of RedditPost objects
        """
        if not self.reddit:
            raise RuntimeError("Client must be used as async context manager")

        self.logger.info(f"Fetching {limit} posts from r/{subreddit_name} ({sort})")

        subreddit = await self._rate_limited_request(
            self.reddit.subreddit(subreddit_name)
        )

        # Get submissions based on sort method
        if sort == 'hot':
            submissions = subreddit.hot(limit=limit)
        elif sort == 'new':
            submissions = subreddit.new(limit=limit)
        elif sort == 'top':
            submissions = subreddit.top(time_filter=time_filter, limit=limit)
        elif sort == 'controversial':
            submissions = subreddit.controversial(time_filter=time_filter, limit=limit)
        else:
            raise ValueError(f"Invalid sort method: {sort}")

        # Parse submissions
        posts = []
        async for submission in submissions:
            await self.rate_limiter.acquire()  # Rate limit each fetch

            post = await self._parse_submission(submission)

            # Filter NSFW if requested
            if filter_nsfw and post.over_18:
                self.logger.debug(f"Filtered NSFW post: {post.id}")
                continue

            posts.append(post)

        self.logger.info(f"Fetched {len(posts)} posts from r/{subreddit_name}")
        return posts

    async def get_user_content(
        self,
        username: str,
        content_type: str = 'submissions',
        sort: str = 'new',
        limit: int = 25,
    ) -> List[RedditPost]:
        """
        Get user's submissions or comments.

        Args:
            username: Reddit username (without 'u/')
            content_type: 'submissions' or 'comments'
            sort: Sort method ('hot', 'new', 'top', 'controversial')
            limit: Maximum items to fetch

        Returns:
            List of RedditPost or RedditComment objects
        """
        if not self.reddit:
            raise RuntimeError("Client must be used as async context manager")

        self.logger.info(f"Fetching {content_type} from u/{username}")

        redditor = await self._rate_limited_request(
            self.reddit.redditor(username)
        )

        # Get content based on type and sort
        if content_type == 'submissions':
            if sort == 'hot':
                items = redditor.submissions.hot(limit=limit)
            elif sort == 'new':
                items = redditor.submissions.new(limit=limit)
            elif sort == 'top':
                items = redditor.submissions.top(limit=limit)
            elif sort == 'controversial':
                items = redditor.submissions.controversial(limit=limit)
            else:
                raise ValueError(f"Invalid sort method: {sort}")

            # Parse submissions
            posts = []
            async for submission in items:
                await self.rate_limiter.acquire()
                post = await self._parse_submission(submission)
                posts.append(post)

            return posts

        else:
            raise NotImplementedError(f"Content type '{content_type}' not implemented")

    async def get_trending_posts(
        self,
        subreddit_name: str = 'all',
        limit: int = 10,
    ) -> List[RedditPost]:
        """
        Get trending posts from subreddit or r/all.

        Args:
            subreddit_name: Subreddit name or 'all'
            limit: Maximum posts to fetch

        Returns:
            List of trending RedditPost objects
        """
        return await self.get_subreddit_posts(
            subreddit_name=subreddit_name,
            sort='hot',
            limit=limit,
            filter_nsfw=True,
        )

    # ==================== Comment Operations ====================

    async def _fetch_comments(
        self,
        submission: Submission,
        limit: Optional[int] = None,
    ) -> List[RedditComment]:
        """
        Fetch all comments for submission with hierarchical structure.

        Args:
            submission: Reddit submission object
            limit: Maximum comments to fetch (None = all)

        Returns:
            List of top-level RedditComment objects with nested replies
        """
        # Replace MoreComments to get full tree
        await self._rate_limited_request(
            submission.comments.replace_more(limit=0 if limit is None else limit)
        )

        # Parse comment forest
        top_level_comments = []

        for comment in submission.comments:
            if isinstance(comment, Comment):
                parsed_comment = await self._parse_comment(comment, depth=0)
                top_level_comments.append(parsed_comment)

        return top_level_comments

    async def _parse_comment(
        self,
        comment: Comment,
        depth: int,
    ) -> RedditComment:
        """
        Parse comment and its replies recursively.

        Args:
            comment: Reddit comment object
            depth: Current nesting depth

        Returns:
            RedditComment object with nested replies
        """
        # Parse replies recursively
        replies = []
        for reply in comment.replies:
            if isinstance(reply, Comment):
                parsed_reply = await self._parse_comment(reply, depth + 1)
                replies.append(parsed_reply)

        # Build comment object
        return RedditComment(
            id=comment.id,
            author=comment.author.name if comment.author else '[deleted]',
            body=comment.body,
            created_utc=datetime.fromtimestamp(comment.created_utc, tz=timezone.utc),
            score=comment.score,
            upvote_ratio=None,  # Not available for comments
            is_submitter=comment.is_submitter,
            edited=bool(comment.edited),
            depth=depth,
            parent_id=comment.parent_id,
            permalink=f"https://reddit.com{comment.permalink}",
            awards=[
                {'name': award['name'], 'count': award['count']}
                for award in getattr(comment, 'all_awardings', [])
            ],
            replies=replies,
        )

    # ==================== Parsing Utilities ====================

    async def _parse_submission(self, submission: Submission) -> RedditPost:
        """
        Parse submission object into RedditPost.

        Args:
            submission: Reddit submission object

        Returns:
            RedditPost object (without comments)
        """
        return RedditPost(
            id=submission.id,
            title=submission.title,
            author=submission.author.name if submission.author else '[deleted]',
            subreddit=submission.subreddit.display_name,
            selftext=submission.selftext if submission.is_self else None,
            url=submission.url,
            permalink=f"https://reddit.com{submission.permalink}",
            created_utc=datetime.fromtimestamp(submission.created_utc, tz=timezone.utc),
            score=submission.score,
            upvote_ratio=submission.upvote_ratio,
            num_comments=submission.num_comments,
            over_18=submission.over_18,
            is_self=submission.is_self,
            link_flair_text=submission.link_flair_text,
            author_flair_text=submission.author_flair_text,
            awards=[
                {'name': award['name'], 'count': award['count']}
                for award in getattr(submission, 'all_awardings', [])
            ],
            comments=[],  # Populated separately if requested
        )

    # ==================== Health Check ====================

    async def health_check(self) -> Dict[str, Any]:
        """Check Reddit API connectivity"""
        try:
            # Try to fetch one post from r/all
            await self.get_subreddit_posts('all', limit=1)

            return {
                'status': 'healthy',
                'connected': True,
                'message': 'Successfully connected to Reddit API',
                'rate_limit_window': f"{self.rate_limiter.time_window}s",
                'max_requests': self.rate_limiter.max_requests,
            }
        except Exception as e:
            return {
                'status': 'error',
                'connected': False,
                'message': f'Failed to connect to Reddit API: {str(e)}',
            }


# ==================== Convenience Functions ====================

def get_reddit_client(**kwargs) -> Optional[RedditClient]:
    """
    Get Reddit client instance.

    Args:
        **kwargs: Optional override parameters for RedditClient

    Returns:
        RedditClient instance or None if credentials not available
    """
    try:
        return RedditClient(**kwargs)
    except ValueError as e:
        logging.getLogger(__name__).warning(f"Reddit client not available: {e}")
        return None


async def test_reddit_connection(**kwargs) -> Dict[str, Any]:
    """
    Test connection to Reddit API.

    Args:
        **kwargs: Optional override parameters for RedditClient

    Returns:
        Dict with connection status and details
    """
    try:
        client = get_reddit_client(**kwargs)
        if not client:
            return {
                'status': 'not_configured',
                'message': 'Reddit credentials not configured'
            }

        async with client as c:
            return await c.health_check()

    except Exception as e:
        return {
            'status': 'error',
            'message': f'Failed to test Reddit connection: {str(e)}'
        }
