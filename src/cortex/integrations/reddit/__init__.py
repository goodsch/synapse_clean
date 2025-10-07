"""
Reddit Integration for Synapse Cortex
Comprehensive Reddit API client for discussion extraction.
"""

from .client import (
    RedditClient,
    RedditPost,
    RedditComment,
    get_reddit_client,
    test_reddit_connection,
)

__all__ = [
    'RedditClient',
    'RedditPost',
    'RedditComment',
    'get_reddit_client',
    'test_reddit_connection',
]
