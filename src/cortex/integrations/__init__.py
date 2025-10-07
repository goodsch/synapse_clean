"""Integration modules for external services."""

from .karakeep import (
    KarakeepClient,
    KarakeepBookmark,
    BookmarkSelectionCriteria,
    BookmarkType,
    AssetType,
    TagSource,
    get_karakeep_client,
    test_karakeep_connection,
    get_recent_favourites,
    search_research_bookmarks,
)

__all__ = [
    'cognee_processor',
    'KarakeepClient',
    'KarakeepBookmark',
    'BookmarkSelectionCriteria',
    'BookmarkType',
    'AssetType',
    'TagSource',
    'get_karakeep_client',
    'test_karakeep_connection',
    'get_recent_favourites',
    'search_research_bookmarks',
]
