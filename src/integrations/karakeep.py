"""
Karakeep Integration for Second Brain
Comprehensive API client for Karakeep bookmark management system.
"""

import aiohttp
import asyncio
from typing import Dict, List, Optional, Any, Tuple
from datetime import datetime, timezone
from dataclasses import dataclass, asdict
from enum import Enum
import logging
from urllib.parse import urljoin, urlencode

from src.cortex.core.config import settings


class BookmarkType(Enum):
    """Karakeep bookmark types"""
    LINK = "link"
    TEXT = "text"  
    ASSET = "asset"
    UNKNOWN = "unknown"


class AssetType(Enum):
    """Asset types in Karakeep"""
    IMAGE = "image"
    PDF = "pdf"


class TagSource(Enum):
    """Tag attachment source"""
    AI = "ai"
    HUMAN = "human"


@dataclass
class BookmarkSelectionCriteria:
    """Criteria for selecting bookmarks for ingestion"""
    tags: Optional[List[str]] = None              # Must have these tags
    lists: Optional[List[str]] = None             # Must be in these lists
    min_content_length: int = 500                 # Minimum content length
    content_types: Optional[List[BookmarkType]] = None  # Bookmark types to include
    date_range: Optional[Tuple[datetime, datetime]] = None  # Date range filter
    favourited_only: bool = False                 # Only favorited bookmarks
    exclude_tags: Optional[List[str]] = None      # Exclude bookmarks with these tags
    ai_summary_required: bool = False             # Must have AI-generated summary
    search_terms: Optional[List[str]] = None      # Content must contain these terms
    limit: int = 100                              # Maximum bookmarks to return
    include_archived: bool = False                # Include archived bookmarks
    quality_threshold: float = 0.5               # Content quality threshold (0-1)


@dataclass
class KarakeepBookmark:
    """Structured representation of a Karakeep bookmark"""
    id: str
    created_at: datetime
    modified_at: Optional[datetime]
    title: Optional[str]
    archived: bool
    favourited: bool
    tagging_status: Optional[str]
    summarization_status: Optional[str]
    note: Optional[str]
    summary: Optional[str]
    tags: List[Dict[str, Any]]
    content: Dict[str, Any]
    assets: List[Dict[str, Any]]
    
    @property
    def bookmark_type(self) -> BookmarkType:
        """Get the bookmark type"""
        content_type = self.content.get('type', 'unknown')
        try:
            return BookmarkType(content_type)
        except ValueError:
            return BookmarkType.UNKNOWN
    
    @property
    def url(self) -> Optional[str]:
        """Get URL for link bookmarks"""
        if self.bookmark_type == BookmarkType.LINK:
            return self.content.get('url')
        elif self.bookmark_type == BookmarkType.TEXT:
            return self.content.get('sourceUrl')
        elif self.bookmark_type == BookmarkType.ASSET:
            return self.content.get('sourceUrl')
        return None
    
    @property
    def text_content(self) -> Optional[str]:
        """Get text content based on bookmark type"""
        if self.bookmark_type == BookmarkType.LINK:
            return self.content.get('htmlContent') or self.content.get('description')
        elif self.bookmark_type == BookmarkType.TEXT:
            return self.content.get('text')
        elif self.bookmark_type == BookmarkType.ASSET:
            return self.content.get('content')  # OCR extracted text
        return None
    
    @property
    def content_length(self) -> int:
        """Get estimated content length"""
        text = self.text_content
        return len(text) if text else 0
    
    @property
    def ai_tags(self) -> List[str]:
        """Get AI-generated tags"""
        return [tag['name'] for tag in self.tags if tag.get('attachedBy') == 'ai']
    
    @property  
    def human_tags(self) -> List[str]:
        """Get human-attached tags"""
        return [tag['name'] for tag in self.tags if tag.get('attachedBy') == 'human']
    
    @property
    def all_tag_names(self) -> List[str]:
        """Get all tag names"""
        return [tag['name'] for tag in self.tags]


class KarakeepClient:
    """Comprehensive Karakeep API client"""
    
    def __init__(self, 
                 api_url: str = None, 
                 api_key: str = None,
                 timeout: int = 30):
        self.api_url = (api_url or getattr(settings, 'karakeep_api_url', None))
        self.api_key = (api_key or getattr(settings, 'karakeep_api_key', None))
        
        if not self.api_url or not self.api_key:
            raise ValueError("Karakeep API URL and API key are required")
        
        # Ensure API URL ends properly
        self.api_url = self.api_url.rstrip('/')
        if not self.api_url.endswith('/api/v1'):
            if not self.api_url.endswith('/api'):
                self.api_url += '/api'
            self.api_url += '/v1'
        
        self.timeout = aiohttp.ClientTimeout(total=timeout)
        self.session = None
        self.logger = logging.getLogger(__name__)
    
    async def __aenter__(self):
        self.session = aiohttp.ClientSession(
            timeout=self.timeout,
            headers={
                'Authorization': f'Bearer {self.api_key}',
                'Content-Type': 'application/json',
                'User-Agent': 'SecondBrain/1.0'
            }
        )
        return self
    
    async def __aexit__(self, exc_type, exc_val, exc_tb):
        if self.session:
            await self.session.close()
    
    async def _request(self, method: str, endpoint: str, **kwargs) -> Dict[str, Any]:
        """Make authenticated request to Karakeep API"""
        if not self.session:
            raise RuntimeError("Client must be used as async context manager")
        
        url = urljoin(self.api_url + '/', endpoint.lstrip('/'))
        
        try:
            self.logger.debug(f"{method.upper()} {url}")
            async with self.session.request(method, url, **kwargs) as response:
                response.raise_for_status()
                return await response.json()
                
        except aiohttp.ClientError as e:
            self.logger.error(f"Karakeep API error: {e}")
            raise
        except Exception as e:
            self.logger.error(f"Unexpected error calling Karakeep API: {e}")
            raise
    
    # Core bookmark operations
    async def get_bookmarks(self,
                          limit: int = 50,
                          archived: Optional[bool] = None,
                          favourited: Optional[bool] = None,
                          include_content: bool = True,
                          cursor: Optional[str] = None,
                          sort_order: str = "desc") -> Dict[str, Any]:
        """
        Get bookmarks with filtering options.
        
        Returns:
            Dict with 'bookmarks' list and 'nextCursor' for pagination
        """
        params = {
            'limit': limit,
            'includeContent': str(include_content).lower(),
            'sortOrder': sort_order
        }
        
        # Only include boolean filters if they are not None
        if archived is not None:
            params['archived'] = str(archived).lower()
        if favourited is not None:
            params['favourited'] = str(favourited).lower()
        if cursor:
            params['cursor'] = cursor
        
        endpoint = f"/bookmarks?{urlencode(params)}"
        response = await self._request('GET', endpoint)
        
        # Convert to structured bookmarks
        bookmarks = []
        for bookmark_data in response.get('bookmarks', []):
            bookmark = self._parse_bookmark(bookmark_data)
            bookmarks.append(bookmark)
        
        return {
            'bookmarks': bookmarks,
            'nextCursor': response.get('nextCursor'),
            'total': len(bookmarks)
        }
    
    async def get_bookmark_by_id(self, bookmark_id: str) -> KarakeepBookmark:
        """Get specific bookmark with full content"""
        endpoint = f"/bookmarks/{bookmark_id}"
        response = await self._request('GET', endpoint)
        return self._parse_bookmark(response)
    
    async def search_bookmarks(self, 
                             query: str, 
                             limit: int = 50,
                             include_content: bool = True) -> List[KarakeepBookmark]:
        """Search bookmarks by text content"""
        params = {
            'q': query,
            'limit': limit,
            'includeContent': include_content
        }
        
        endpoint = f"/bookmarks/search?{urlencode(params)}"
        response = await self._request('GET', endpoint)
        
        bookmarks = []
        for bookmark_data in response.get('bookmarks', []):
            bookmark = self._parse_bookmark(bookmark_data)
            bookmarks.append(bookmark)
        
        return bookmarks
    
    # Tag operations
    async def get_tags(self) -> List[Dict[str, Any]]:
        """Get all available tags"""
        response = await self._request('GET', '/tags')
        return response.get('tags', [])
    
    async def get_bookmarks_by_tag(self, tag_id: str) -> List[KarakeepBookmark]:
        """Get bookmarks with specific tag"""
        endpoint = f"/tags/{tag_id}/bookmarks"
        response = await self._request('GET', endpoint)
        
        bookmarks = []
        for bookmark_data in response.get('bookmarks', []):
            bookmark = self._parse_bookmark(bookmark_data)
            bookmarks.append(bookmark)
        
        return bookmarks
    
    # List operations  
    async def get_lists(self) -> List[Dict[str, Any]]:
        """Get all bookmark lists"""
        response = await self._request('GET', '/lists')
        return response.get('lists', [])
    
    async def get_bookmarks_in_list(self, list_id: str) -> List[KarakeepBookmark]:
        """Get bookmarks from specific list"""
        endpoint = f"/lists/{list_id}/bookmarks"
        response = await self._request('GET', endpoint)
        
        bookmarks = []
        for bookmark_data in response.get('bookmarks', []):
            bookmark = self._parse_bookmark(bookmark_data)
            bookmarks.append(bookmark)
        
        return bookmarks
    
    # Advanced operations
    async def get_bookmarks_by_criteria(self, 
                                      criteria: BookmarkSelectionCriteria) -> List[KarakeepBookmark]:
        """Get bookmarks matching complex criteria"""
        all_bookmarks = []
        cursor = None
        collected = 0
        
        while collected < criteria.limit:
            # Get batch of bookmarks
            batch_limit = min(100, criteria.limit - collected)
            response = await self.get_bookmarks(
                limit=batch_limit,
                archived=criteria.include_archived,
                favourited=criteria.favourited_only if criteria.favourited_only else None,
                include_content=True,
                cursor=cursor
            )
            
            batch_bookmarks = response['bookmarks']
            if not batch_bookmarks:
                break
            
            # Apply criteria filtering
            filtered_bookmarks = self._filter_bookmarks_by_criteria(batch_bookmarks, criteria)
            all_bookmarks.extend(filtered_bookmarks)
            
            collected += len(batch_bookmarks)
            cursor = response.get('nextCursor')
            
            if not cursor:
                break
        
        # Final limit enforcement and sorting
        if len(all_bookmarks) > criteria.limit:
            all_bookmarks = all_bookmarks[:criteria.limit]
        
        return all_bookmarks
    
    async def get_recent_bookmarks(self, 
                                 since: datetime = None,
                                 limit: int = 100) -> List[KarakeepBookmark]:
        """Get bookmarks created since a specific time"""
        criteria = BookmarkSelectionCriteria(
            limit=limit,
            date_range=(since, datetime.now(timezone.utc)) if since else None
        )
        return await self.get_bookmarks_by_criteria(criteria)
    
    # Health and connectivity
    async def health_check(self) -> Dict[str, Any]:
        """Check Karakeep server health and connectivity"""
        try:
            # Try to get a minimal response
            response = await self._request('GET', '/bookmarks?limit=1')
            return {
                'status': 'healthy',
                'connected': True,
                'api_url': self.api_url,
                'message': 'Successfully connected to Karakeep'
            }
        except Exception as e:
            return {
                'status': 'error',
                'connected': False,
                'api_url': self.api_url,
                'message': f'Failed to connect to Karakeep: {str(e)}'
            }
    
    # Utility methods
    def _parse_bookmark(self, data: Dict[str, Any]) -> KarakeepBookmark:
        """Parse raw bookmark data into structured object"""
        return KarakeepBookmark(
            id=data['id'],
            created_at=self._parse_datetime(data['createdAt']),
            modified_at=self._parse_datetime(data.get('modifiedAt')),
            title=data.get('title'),
            archived=data.get('archived', False),
            favourited=data.get('favourited', False),
            tagging_status=data.get('taggingStatus'),
            summarization_status=data.get('summarizationStatus'),
            note=data.get('note'),
            summary=data.get('summary'),
            tags=data.get('tags', []),
            content=data.get('content', {}),
            assets=data.get('assets', [])
        )
    
    def _parse_datetime(self, dt_str: Optional[str]) -> Optional[datetime]:
        """Parse datetime string to datetime object"""
        if not dt_str:
            return None
        try:
            return datetime.fromisoformat(dt_str.replace('Z', '+00:00'))
        except ValueError:
            return None
    
    def _filter_bookmarks_by_criteria(self, 
                                    bookmarks: List[KarakeepBookmark],
                                    criteria: BookmarkSelectionCriteria) -> List[KarakeepBookmark]:
        """Apply criteria filtering to bookmark list"""
        filtered = []
        
        for bookmark in bookmarks:
            # Content type filter
            if criteria.content_types and bookmark.bookmark_type not in criteria.content_types:
                continue
            
            # Tag inclusion filter
            if criteria.tags:
                bookmark_tags = set(bookmark.all_tag_names)
                required_tags = set(criteria.tags)
                if not required_tags.issubset(bookmark_tags):
                    continue
            
            # Tag exclusion filter
            if criteria.exclude_tags:
                bookmark_tags = set(bookmark.all_tag_names)
                excluded_tags = set(criteria.exclude_tags)
                if bookmark_tags.intersection(excluded_tags):
                    continue
            
            # Content length filter
            if bookmark.content_length < criteria.min_content_length:
                continue
            
            # AI summary requirement
            if criteria.ai_summary_required and not bookmark.summary:
                continue
            
            # Search terms filter
            if criteria.search_terms:
                content_text = (bookmark.text_content or '').lower()
                title_text = (bookmark.title or '').lower()
                combined_text = f"{title_text} {content_text}"
                
                if not all(term.lower() in combined_text for term in criteria.search_terms):
                    continue
            
            # Date range filter
            if criteria.date_range:
                start_date, end_date = criteria.date_range
                if not (start_date <= bookmark.created_at <= end_date):
                    continue
            
            # Quality threshold (basic implementation)
            quality_score = self._calculate_content_quality(bookmark)
            if quality_score < criteria.quality_threshold:
                continue
            
            filtered.append(bookmark)
        
        return filtered
    
    def _calculate_content_quality(self, bookmark: KarakeepBookmark) -> float:
        """Calculate a basic content quality score (0-1)"""
        score = 0.0
        
        # Base score from content length
        content_length = bookmark.content_length
        if content_length > 2000:
            score += 0.3
        elif content_length > 1000:
            score += 0.2
        elif content_length > 500:
            score += 0.1
        
        # Boost for having title
        if bookmark.title and len(bookmark.title) > 10:
            score += 0.1
        
        # Boost for AI summary
        if bookmark.summary:
            score += 0.2
        
        # Boost for human tags
        if bookmark.human_tags:
            score += 0.1
        
        # Boost for being favorited
        if bookmark.favourited:
            score += 0.2
        
        # Boost for having personal notes
        if bookmark.note:
            score += 0.1
        
        return min(1.0, score)


# Global client instance (initialized when credentials are available)
karakeep_client = None

def get_karakeep_client() -> Optional[KarakeepClient]:
    """Get Karakeep client instance if credentials are available"""
    try:
        return KarakeepClient()
    except ValueError:
        # Credentials not available
        return None


# Convenience functions
async def test_karakeep_connection() -> Dict[str, Any]:
    """Test connection to Karakeep server"""
    try:
        client = get_karakeep_client()
        if not client:
            return {
                'status': 'not_configured',
                'message': 'Karakeep credentials not configured'
            }
        
        async with client as c:
            return await c.health_check()
            
    except Exception as e:
        return {
            'status': 'error',
            'message': f'Failed to test Karakeep connection: {str(e)}'
        }


async def get_recent_favourites(limit: int = 20) -> List[KarakeepBookmark]:
    """Convenience function to get recent favorite bookmarks"""
    client = get_karakeep_client()
    if not client:
        return []
    
    criteria = BookmarkSelectionCriteria(
        favourited_only=True,
        limit=limit,
        min_content_length=200
    )
    
    async with client as c:
        return await c.get_bookmarks_by_criteria(criteria)


async def search_research_bookmarks(query: str, limit: int = 25) -> List[KarakeepBookmark]:
    """Search for research-related bookmarks"""
    client = get_karakeep_client()
    if not client:
        return []
    
    async with client as c:
        # First try direct search
        search_results = await c.search_bookmarks(query, limit=limit)
        
        # Filter for research-quality content
        research_bookmarks = []
        for bookmark in search_results:
            # Simple research quality indicators
            research_indicators = ['research', 'study', 'analysis', 'paper', 'article', 'tutorial']
            content = f"{bookmark.title or ''} {' '.join(bookmark.all_tag_names)}".lower()
            
            if (bookmark.content_length > 1000 or 
                bookmark.summary or 
                any(indicator in content for indicator in research_indicators)):
                research_bookmarks.append(bookmark)
        
        return research_bookmarks[:limit]