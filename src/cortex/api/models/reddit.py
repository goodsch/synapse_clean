"""
Pydantic models for Reddit API endpoints
"""

from pydantic import BaseModel, Field, validator
from typing import Optional, List
from datetime import datetime
from enum import Enum


class RedditSortMethod(str, Enum):
    """Reddit sort methods"""
    HOT = "hot"
    NEW = "new"
    TOP = "top"
    CONTROVERSIAL = "controversial"


class RedditTimeFilter(str, Enum):
    """Time filters for top/controversial"""
    HOUR = "hour"
    DAY = "day"
    WEEK = "week"
    MONTH = "month"
    YEAR = "year"
    ALL = "all"


# ==================== Request Models ====================

class IngestPostRequest(BaseModel):
    """Request to ingest single Reddit post"""
    post_id: str = Field(..., description="Reddit post ID (without 't3_' prefix)")
    fetch_comments: bool = Field(default=True, description="Whether to fetch comments")
    comment_limit: Optional[int] = Field(default=None, description="Maximum comments to fetch")

    @validator('post_id')
    def validate_post_id(cls, v):
        """Validate post ID format"""
        # Remove 't3_' prefix if present
        if v.startswith('t3_'):
            v = v[3:]
        if not v.strip():
            raise ValueError("post_id cannot be empty")
        return v.strip()


class IngestSubredditRequest(BaseModel):
    """Request to ingest posts from subreddit"""
    subreddit: str = Field(..., description="Subreddit name (without 'r/')")
    sort: RedditSortMethod = Field(default=RedditSortMethod.HOT, description="Sort method")
    time_filter: RedditTimeFilter = Field(default=RedditTimeFilter.WEEK, description="Time filter")
    limit: int = Field(default=25, ge=1, le=100, description="Number of posts to fetch")
    filter_nsfw: bool = Field(default=True, description="Filter NSFW posts")
    fetch_comments: bool = Field(default=False, description="Fetch comments for each post")

    @validator('subreddit')
    def validate_subreddit(cls, v):
        """Validate subreddit name"""
        # Remove 'r/' prefix if present
        if v.startswith('r/'):
            v = v[2:]
        if not v.strip():
            raise ValueError("subreddit cannot be empty")
        return v.strip()


class IngestUserContentRequest(BaseModel):
    """Request to ingest user's content"""
    username: str = Field(..., description="Reddit username (without 'u/')")
    content_type: str = Field(default="submissions", description="Content type")
    sort: RedditSortMethod = Field(default=RedditSortMethod.NEW, description="Sort method")
    limit: int = Field(default=25, ge=1, le=100, description="Number of items to fetch")

    @validator('username')
    def validate_username(cls, v):
        """Validate username"""
        # Remove 'u/' prefix if present
        if v.startswith('u/'):
            v = v[2:]
        if not v.strip():
            raise ValueError("username cannot be empty")
        return v.strip()

    @validator('content_type')
    def validate_content_type(cls, v):
        """Validate content type"""
        if v not in ['submissions', 'comments']:
            raise ValueError("content_type must be 'submissions' or 'comments'")
        return v


class TrendingPostsRequest(BaseModel):
    """Request for trending posts"""
    subreddit: str = Field(default="all", description="Subreddit name or 'all'")
    limit: int = Field(default=10, ge=1, le=50, description="Number of posts to fetch")


# ==================== Response Models ====================

class RedditCommentResponse(BaseModel):
    """Reddit comment response"""
    id: str
    author: str
    body: str
    created_utc: datetime
    score: int
    depth: int
    parent_id: str
    permalink: str
    is_submitter: bool
    edited: bool
    awards: List[dict] = []
    replies_count: int = Field(default=0, description="Number of replies")

    class Config:
        json_schema_extra = {
            "example": {
                "id": "abc123",
                "author": "example_user",
                "body": "This is a comment",
                "created_utc": "2025-01-03T12:00:00Z",
                "score": 42,
                "depth": 0,
                "parent_id": "t3_xyz789",
                "permalink": "/r/example/comments/xyz789/post_title/abc123/",
                "is_submitter": False,
                "edited": False,
                "awards": [],
                "replies_count": 3
            }
        }


class RedditPostResponse(BaseModel):
    """Reddit post response"""
    id: str
    title: str
    author: str
    subreddit: str
    url: str
    permalink: str
    created_utc: datetime
    score: int
    upvote_ratio: float
    num_comments: int
    over_18: bool
    is_self: bool
    selftext: Optional[str] = None
    link_flair_text: Optional[str] = None
    author_flair_text: Optional[str] = None
    awards: List[dict] = []
    engagement_score: Optional[float] = None
    top_comments: List[RedditCommentResponse] = []

    class Config:
        json_schema_extra = {
            "example": {
                "id": "xyz789",
                "title": "Example Reddit Post",
                "author": "example_user",
                "subreddit": "example",
                "url": "https://reddit.com/r/example/comments/xyz789/",
                "permalink": "/r/example/comments/xyz789/example_reddit_post/",
                "created_utc": "2025-01-03T12:00:00Z",
                "score": 1234,
                "upvote_ratio": 0.95,
                "num_comments": 56,
                "over_18": False,
                "is_self": True,
                "selftext": "This is a self post",
                "engagement_score": 0.78,
                "top_comments": []
            }
        }


class IngestPostResponse(BaseModel):
    """Response from post ingestion"""
    success: bool
    document_id: str
    post_id: str
    title: str
    subreddit: str
    comment_count: int
    quality_score: float
    message: str

    class Config:
        json_schema_extra = {
            "example": {
                "success": True,
                "document_id": "doc_123",
                "post_id": "xyz789",
                "title": "Example Reddit Post",
                "subreddit": "example",
                "comment_count": 56,
                "quality_score": 0.82,
                "message": "Successfully ingested Reddit post"
            }
        }


class IngestSubredditResponse(BaseModel):
    """Response from subreddit ingestion"""
    success: bool
    subreddit: str
    posts_fetched: int
    posts_ingested: int
    posts_filtered: int
    documents: List[str] = Field(default_factory=list, description="Document IDs")
    message: str

    class Config:
        json_schema_extra = {
            "example": {
                "success": True,
                "subreddit": "example",
                "posts_fetched": 25,
                "posts_ingested": 22,
                "posts_filtered": 3,
                "documents": ["doc_1", "doc_2", "doc_3"],
                "message": "Successfully ingested 22 posts from r/example"
            }
        }


class TrendingPostsResponse(BaseModel):
    """Response with trending posts"""
    success: bool
    subreddit: str
    posts: List[RedditPostResponse]
    total: int
    message: str

    class Config:
        json_schema_extra = {
            "example": {
                "success": True,
                "subreddit": "all",
                "posts": [],
                "total": 10,
                "message": "Successfully fetched 10 trending posts"
            }
        }


class HealthCheckResponse(BaseModel):
    """Reddit API health check response"""
    status: str
    connected: bool
    message: str
    rate_limit_window: Optional[str] = None
    max_requests: Optional[int] = None

    class Config:
        json_schema_extra = {
            "example": {
                "status": "healthy",
                "connected": True,
                "message": "Successfully connected to Reddit API",
                "rate_limit_window": "60s",
                "max_requests": 60
            }
        }
