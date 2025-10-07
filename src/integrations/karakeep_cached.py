"""
Cached Karakeep Client

Wrapper around KarakeepClient with Redis caching for improved performance.
Caches expensive operations like bookmarks list, search results, and tag lookups.
"""

from typing import Dict, List, Optional, Any
from datetime import datetime, timedelta
import logging

from .karakeep import (
    KarakeepClient,
    KarakeepBookmark,
    BookmarkSelectionCriteria,
    BookmarkType,
)
from ..cortex.core.redis_cache import get_cache, make_cache_key, cached
from ..cortex.core.config import settings


logger = logging.getLogger(__name__)


class CachedKarakeepClient(KarakeepClient):
    """
    Karakeep client with Redis caching.

    Automatically caches:
    - Bookmark lists (5 min TTL)
    - Search results (10 min TTL)
    - Individual bookmarks (30 min TTL)
    - Tags and lists (1 hour TTL)

    Cache invalidation on:
    - Bookmark updates
    - Sync operations
    - Manual invalidation via API
    """

    def __init__(self, *args, **kwargs):
        """Initialize cached client."""
        super().__init__(*args, **kwargs)
        self._cache_enabled = True
        self._default_ttl = 300  # 5 minutes

    # ==================== Cache Control ====================

    def enable_cache(self) -> None:
        """Enable caching for this client."""
        self._cache_enabled = True
        logger.debug("Cache enabled for Karakeep client")

    def disable_cache(self) -> None:
        """Disable caching for this client."""
        self._cache_enabled = False
        logger.debug("Cache disabled for Karakeep client")

    async def invalidate_cache(
        self,
        bookmark_id: Optional[str] = None,
        clear_all: bool = False,
    ) -> int:
        """
        Invalidate cache entries.

        Args:
            bookmark_id: Specific bookmark to invalidate
            clear_all: Clear all Karakeep cache entries

        Returns:
            Number of cache entries cleared
        """
        cache = await get_cache()

        patterns = []

        if clear_all:
            # Clear everything
            patterns.append("karakeep:*")

        elif bookmark_id:
            # Clear specific bookmark and related data
            patterns.extend([
                f"karakeep:bookmark:{bookmark_id}",
                f"karakeep:bookmarks:*",  # Lists might include this bookmark
                f"karakeep:search:*",  # Search results might include this bookmark
            ])

        else:
            # Clear list caches (keep individual bookmarks)
            patterns.extend([
                "karakeep:bookmarks:*",
                "karakeep:search:*",
            ])

        total_deleted = await cache.invalidate_cache(patterns=patterns)

        logger.info(f"Invalidated {total_deleted} Karakeep cache entries")

        return total_deleted

    # ==================== Cached Operations ====================

    async def get_bookmarks(
        self,
        limit: int = 50,
        archived: Optional[bool] = None,
        favourited: Optional[bool] = None,
        include_content: bool = True,
        cursor: Optional[str] = None,
        sort_order: str = "desc",
    ) -> Dict[str, Any]:
        """
        Get bookmarks with caching.

        Cache key includes all parameters for precise matching.
        TTL: 5 minutes
        """
        if not self._cache_enabled:
            return await super().get_bookmarks(
                limit, archived, favourited, include_content, cursor, sort_order
            )

        cache = await get_cache()

        # Build cache key from parameters
        cache_key = make_cache_key(
            "karakeep", "bookmarks",
            f"l{limit}",
            f"a{archived}" if archived is not None else "aall",
            f"f{favourited}" if favourited is not None else "fall",
            f"c{include_content}",
            f"cur{cursor}" if cursor else "nocur",
            f"s{sort_order}",
        )

        # Try cache
        cached_result = await cache.get(cache_key)
        if cached_result is not None:
            logger.debug(f"Cache HIT for bookmarks list: {cache_key}")
            return cached_result

        # Cache miss - fetch from API
        logger.debug(f"Cache MISS for bookmarks list: {cache_key}")
        result = await super().get_bookmarks(
            limit, archived, favourited, include_content, cursor, sort_order
        )

        # Cache result
        await cache.set(cache_key, result, ttl=self._default_ttl)

        return result

    async def get_bookmark_by_id(self, bookmark_id: str) -> KarakeepBookmark:
        """
        Get specific bookmark with caching.

        TTL: 30 minutes (individual bookmarks change less frequently)
        """
        if not self._cache_enabled:
            return await super().get_bookmark_by_id(bookmark_id)

        cache = await get_cache()

        cache_key = make_cache_key("karakeep", "bookmark", bookmark_id)

        # Try cache
        cached_result = await cache.get(cache_key)
        if cached_result is not None:
            logger.debug(f"Cache HIT for bookmark: {bookmark_id}")
            # Reconstruct KarakeepBookmark from cached dict
            return self._parse_bookmark(cached_result)

        # Cache miss
        logger.debug(f"Cache MISS for bookmark: {bookmark_id}")
        bookmark = await super().get_bookmark_by_id(bookmark_id)

        # Cache as dict (JSON serializable)
        bookmark_dict = {
            "id": bookmark.id,
            "created_at": bookmark.created_at.isoformat() if bookmark.created_at else None,
            "modified_at": bookmark.modified_at.isoformat() if bookmark.modified_at else None,
            "title": bookmark.title,
            "archived": bookmark.archived,
            "favourited": bookmark.favourited,
            "tagging_status": bookmark.tagging_status,
            "summarization_status": bookmark.summarization_status,
            "note": bookmark.note,
            "summary": bookmark.summary,
            "tags": bookmark.tags,
            "content": bookmark.content,
            "assets": bookmark.assets,
        }

        await cache.set(cache_key, bookmark_dict, ttl=1800)  # 30 minutes

        return bookmark

    async def search_bookmarks(
        self,
        query: str,
        limit: int = 50,
        include_content: bool = True,
    ) -> List[KarakeepBookmark]:
        """
        Search bookmarks with caching.

        TTL: 10 minutes (search results can be cached longer)
        """
        if not self._cache_enabled:
            return await super().search_bookmarks(query, limit, include_content)

        cache = await get_cache()

        cache_key = make_cache_key(
            "karakeep", "search",
            query.lower().replace(" ", "_")[:50],  # Normalize and limit
            f"l{limit}",
            f"c{include_content}",
        )

        # Try cache
        cached_result = await cache.get(cache_key)
        if cached_result is not None:
            logger.debug(f"Cache HIT for search: {query}")
            return [self._parse_bookmark(b) for b in cached_result]

        # Cache miss
        logger.debug(f"Cache MISS for search: {query}")
        bookmarks = await super().search_bookmarks(query, limit, include_content)

        # Cache as list of dicts
        bookmark_dicts = [
            {
                "id": b.id,
                "created_at": b.created_at.isoformat() if b.created_at else None,
                "modified_at": b.modified_at.isoformat() if b.modified_at else None,
                "title": b.title,
                "archived": b.archived,
                "favourited": b.favourited,
                "tagging_status": b.tagging_status,
                "summarization_status": b.summarization_status,
                "note": b.note,
                "summary": b.summary,
                "tags": b.tags,
                "content": b.content,
                "assets": b.assets,
            }
            for b in bookmarks
        ]

        await cache.set(cache_key, bookmark_dicts, ttl=600)  # 10 minutes

        return bookmarks

    async def get_tags(self) -> List[Dict[str, Any]]:
        """
        Get all tags with caching.

        TTL: 1 hour (tags change infrequently)
        """
        if not self._cache_enabled:
            return await super().get_tags()

        cache = await get_cache()

        cache_key = make_cache_key("karakeep", "tags")

        # Try cache
        cached_result = await cache.get(cache_key)
        if cached_result is not None:
            logger.debug("Cache HIT for tags list")
            return cached_result

        # Cache miss
        logger.debug("Cache MISS for tags list")
        tags = await super().get_tags()

        await cache.set(cache_key, tags, ttl=3600)  # 1 hour

        return tags

    async def get_lists(self) -> List[Dict[str, Any]]:
        """
        Get all bookmark lists with caching.

        TTL: 1 hour (lists change infrequently)
        """
        if not self._cache_enabled:
            return await super().get_lists()

        cache = await get_cache()

        cache_key = make_cache_key("karakeep", "lists")

        # Try cache
        cached_result = await cache.get(cache_key)
        if cached_result is not None:
            logger.debug("Cache HIT for lists")
            return cached_result

        # Cache miss
        logger.debug("Cache MISS for lists")
        lists = await super().get_lists()

        await cache.set(cache_key, lists, ttl=3600)  # 1 hour

        return lists

    async def get_bookmarks_by_tag(self, tag_id: str) -> List[KarakeepBookmark]:
        """
        Get bookmarks by tag with caching.

        TTL: 10 minutes
        """
        if not self._cache_enabled:
            return await super().get_bookmarks_by_tag(tag_id)

        cache = await get_cache()

        cache_key = make_cache_key("karakeep", "tag", tag_id, "bookmarks")

        # Try cache
        cached_result = await cache.get(cache_key)
        if cached_result is not None:
            logger.debug(f"Cache HIT for tag bookmarks: {tag_id}")
            return [self._parse_bookmark(b) for b in cached_result]

        # Cache miss
        logger.debug(f"Cache MISS for tag bookmarks: {tag_id}")
        bookmarks = await super().get_bookmarks_by_tag(tag_id)

        # Cache as list of dicts
        bookmark_dicts = [
            {
                "id": b.id,
                "created_at": b.created_at.isoformat() if b.created_at else None,
                "modified_at": b.modified_at.isoformat() if b.modified_at else None,
                "title": b.title,
                "archived": b.archived,
                "favourited": b.favourited,
                "tagging_status": b.tagging_status,
                "summarization_status": b.summarization_status,
                "note": b.note,
                "summary": b.summary,
                "tags": b.tags,
                "content": b.content,
                "assets": b.assets,
            }
            for b in bookmarks
        ]

        await cache.set(cache_key, bookmark_dicts, ttl=600)  # 10 minutes

        return bookmarks


# ==================== Factory Functions ====================

def get_cached_karakeep_client(
    api_url: str = None,
    api_key: str = None,
    enable_cache: bool = True,
) -> CachedKarakeepClient:
    """
    Create cached Karakeep client instance.

    Args:
        api_url: Optional API URL
        api_key: Optional API key
        enable_cache: Whether to enable caching

    Returns:
        CachedKarakeepClient instance
    """
    client = CachedKarakeepClient(api_url, api_key)

    if not enable_cache:
        client.disable_cache()

    return client
