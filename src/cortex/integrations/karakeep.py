"""
Karakeep Integration for Synapse Cortex
Comprehensive API client for Karakeep bookmark management with OAuth2 authentication.

Features:
- OAuth2 authentication with automatic token refresh
- Async operations throughout (aiohttp 3.9+)
- Full pagination support for all endpoints
- Multi-format content retrieval (links, PDFs, images)
- Asset management (screenshots, OCR text)
- Advanced bookmark filtering and selection
- Retry logic and comprehensive error handling
"""

import aiohttp
import asyncio
from typing import Dict, List, Optional, Any, Tuple
from datetime import datetime, timezone, timedelta
from dataclasses import dataclass, asdict
from enum import Enum
import logging
from urllib.parse import urljoin, urlencode
import json

from src.cortex.core.config import get_env


# ==================== Enums ====================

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


# ==================== Data Models ====================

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


# ==================== OAuth2 Token Manager ====================

class OAuth2TokenManager:
    """Manages OAuth2 token lifecycle with automatic refresh"""

    def __init__(self,
                 client_id: str,
                 client_secret: str,
                 token_url: str,
                 scope: Optional[str] = None):
        self.client_id = client_id
        self.client_secret = client_secret
        self.token_url = token_url
        self.scope = scope

        self.access_token: Optional[str] = None
        self.refresh_token: Optional[str] = None
        self.token_expiry: Optional[datetime] = None

        self.logger = logging.getLogger(__name__)

    async def get_access_token(self, session: aiohttp.ClientSession) -> str:
        """Get valid access token, refreshing if necessary"""
        if self._is_token_valid():
            return self.access_token

        if self.refresh_token:
            await self._refresh_access_token(session)
        else:
            await self._obtain_new_token(session)

        return self.access_token

    def _is_token_valid(self) -> bool:
        """Check if current access token is valid"""
        if not self.access_token or not self.token_expiry:
            return False

        # Consider token expired 5 minutes before actual expiry
        buffer = timedelta(minutes=5)
        return datetime.now(timezone.utc) < (self.token_expiry - buffer)

    async def _obtain_new_token(self, session: aiohttp.ClientSession):
        """Obtain new OAuth2 token"""
        data = {
            'grant_type': 'client_credentials',
            'client_id': self.client_id,
            'client_secret': self.client_secret,
        }

        if self.scope:
            data['scope'] = self.scope

        try:
            async with session.post(self.token_url, data=data) as response:
                response.raise_for_status()
                token_data = await response.json()

                self.access_token = token_data['access_token']
                self.refresh_token = token_data.get('refresh_token')

                # Calculate token expiry
                expires_in = token_data.get('expires_in', 3600)
                self.token_expiry = datetime.now(timezone.utc) + timedelta(seconds=expires_in)

                self.logger.info("Successfully obtained OAuth2 token")

        except aiohttp.ClientError as e:
            self.logger.error(f"Failed to obtain OAuth2 token: {e}")
            raise

    async def _refresh_access_token(self, session: aiohttp.ClientSession):
        """Refresh OAuth2 access token"""
        if not self.refresh_token:
            await self._obtain_new_token(session)
            return

        data = {
            'grant_type': 'refresh_token',
            'refresh_token': self.refresh_token,
            'client_id': self.client_id,
            'client_secret': self.client_secret,
        }

        try:
            async with session.post(self.token_url, data=data) as response:
                response.raise_for_status()
                token_data = await response.json()

                self.access_token = token_data['access_token']
                self.refresh_token = token_data.get('refresh_token', self.refresh_token)

                expires_in = token_data.get('expires_in', 3600)
                self.token_expiry = datetime.now(timezone.utc) + timedelta(seconds=expires_in)

                self.logger.info("Successfully refreshed OAuth2 token")

        except aiohttp.ClientError as e:
            self.logger.warning(f"Token refresh failed, obtaining new token: {e}")
            await self._obtain_new_token(session)


# ==================== Main Karakeep Client ====================

class KarakeepClient:
    """
    Comprehensive Karakeep API client with OAuth2 authentication.

    Features:
    - OAuth2 authentication with automatic token refresh
    - Full async support (aiohttp 3.9+)
    - Pagination for all list endpoints
    - Multi-format content retrieval
    - Advanced filtering and selection
    - Retry logic with exponential backoff
    """

    def __init__(self,
                 api_url: Optional[str] = None,
                 api_key: Optional[str] = None,
                 client_id: Optional[str] = None,
                 client_secret: Optional[str] = None,
                 token_url: Optional[str] = None,
                 timeout: int = 30,
                 max_retries: int = 3):

        # Get configuration from environment
        self.api_url = api_url or get_env('KARAKEEP_API_URL')
        self.api_key = api_key or get_env('KARAKEEP_API_KEY')

        # OAuth2 configuration (optional, fallback to API key)
        self.client_id = client_id or get_env('KARAKEEP_CLIENT_ID')
        self.client_secret = client_secret or get_env('KARAKEEP_CLIENT_SECRET')
        self.token_url = token_url or get_env('KARAKEEP_TOKEN_URL')

        if not self.api_url:
            raise ValueError("Karakeep API URL is required")

        # Ensure API URL ends properly
        self.api_url = self.api_url.rstrip('/')
        if not self.api_url.endswith('/api/v1'):
            if not self.api_url.endswith('/api'):
                self.api_url += '/api'
            self.api_url += '/v1'

        # Setup OAuth2 if credentials provided
        self.oauth2_manager = None
        if self.client_id and self.client_secret and self.token_url:
            self.oauth2_manager = OAuth2TokenManager(
                client_id=self.client_id,
                client_secret=self.client_secret,
                token_url=self.token_url
            )
        elif not self.api_key:
            raise ValueError("Either API key or OAuth2 credentials (client_id, client_secret, token_url) required")

        self.timeout = aiohttp.ClientTimeout(total=timeout)
        self.max_retries = max_retries
        self.session = None
        self.logger = logging.getLogger(__name__)

    async def __aenter__(self):
        """Async context manager entry"""
        self.session = aiohttp.ClientSession(timeout=self.timeout)
        return self

    async def __aexit__(self, exc_type, exc_val, exc_tb):
        """Async context manager exit"""
        if self.session:
            await self.session.close()

    async def _get_auth_headers(self) -> Dict[str, str]:
        """Get authentication headers (OAuth2 or API key)"""
        headers = {
            'Content-Type': 'application/json',
            'User-Agent': 'Synapse/1.0'
        }

        if self.oauth2_manager:
            # Use OAuth2
            token = await self.oauth2_manager.get_access_token(self.session)
            headers['Authorization'] = f'Bearer {token}'
        elif self.api_key:
            # Fallback to API key
            headers['Authorization'] = f'Bearer {self.api_key}'

        return headers

    async def _request(self, method: str, endpoint: str, retry_count: int = 0, **kwargs) -> Dict[str, Any]:
        """Make authenticated request with retry logic"""
        if not self.session:
            raise RuntimeError("Client must be used as async context manager")

        url = urljoin(self.api_url + '/', endpoint.lstrip('/'))
        headers = await self._get_auth_headers()

        try:
            self.logger.debug(f"{method.upper()} {url}")
            async with self.session.request(method, url, headers=headers, **kwargs) as response:
                response.raise_for_status()
                return await response.json()

        except aiohttp.ClientResponseError as e:
            if e.status == 401 and self.oauth2_manager and retry_count < self.max_retries:
                # Token might be expired, force refresh and retry
                self.logger.info("Received 401, refreshing token and retrying")
                self.oauth2_manager.access_token = None
                return await self._request(method, endpoint, retry_count + 1, **kwargs)

            self.logger.error(f"Karakeep API error {e.status}: {e.message}")
            raise

        except aiohttp.ClientError as e:
            if retry_count < self.max_retries:
                # Exponential backoff
                wait_time = 2 ** retry_count
                self.logger.warning(f"Request failed, retrying in {wait_time}s: {e}")
                await asyncio.sleep(wait_time)
                return await self._request(method, endpoint, retry_count + 1, **kwargs)

            self.logger.error(f"Karakeep API error after {retry_count} retries: {e}")
            raise

        except Exception as e:
            self.logger.error(f"Unexpected error calling Karakeep API: {e}")
            raise

    # ==================== Core Bookmark Operations ====================

    async def get_bookmarks(self,
                          limit: int = 50,
                          archived: Optional[bool] = None,
                          favourited: Optional[bool] = None,
                          include_content: bool = True,
                          cursor: Optional[str] = None,
                          sort_order: str = "desc") -> Dict[str, Any]:
        """
        Get bookmarks with filtering options and pagination.

        Args:
            limit: Maximum number of bookmarks to return
            archived: Filter by archived status (None = all)
            favourited: Filter by favourited status (None = all)
            include_content: Include full content in response
            cursor: Pagination cursor from previous response
            sort_order: Sort order ("asc" or "desc")

        Returns:
            Dict with 'bookmarks' list and 'nextCursor' for pagination
        """
        params = {
            'limit': limit,
            'includeContent': str(include_content).lower(),
            'sortOrder': sort_order
        }

        if archived is not None:
            params['archived'] = str(archived).lower()
        if favourited is not None:
            params['favourited'] = str(favourited).lower()
        if cursor:
            params['cursor'] = cursor

        endpoint = f"/bookmarks?{urlencode(params)}"
        response = await self._request('GET', endpoint)

        # Convert to structured bookmarks
        bookmarks = [
            self._parse_bookmark(bookmark_data)
            for bookmark_data in response.get('bookmarks', [])
        ]

        return {
            'bookmarks': bookmarks,
            'nextCursor': response.get('nextCursor'),
            'total': len(bookmarks)
        }

    async def get_all_bookmarks_paginated(self,
                                        max_total: int = 1000,
                                        **kwargs) -> List[KarakeepBookmark]:
        """
        Get all bookmarks using pagination.

        Args:
            max_total: Maximum total bookmarks to retrieve
            **kwargs: Arguments to pass to get_bookmarks

        Returns:
            List of all retrieved bookmarks
        """
        all_bookmarks = []
        cursor = None

        while len(all_bookmarks) < max_total:
            batch_limit = min(100, max_total - len(all_bookmarks))
            response = await self.get_bookmarks(
                limit=batch_limit,
                cursor=cursor,
                **kwargs
            )

            batch_bookmarks = response['bookmarks']
            if not batch_bookmarks:
                break

            all_bookmarks.extend(batch_bookmarks)
            cursor = response.get('nextCursor')

            if not cursor:
                break

        return all_bookmarks

    async def get_bookmark_by_id(self, bookmark_id: str) -> KarakeepBookmark:
        """Get specific bookmark with full content"""
        endpoint = f"/bookmarks/{bookmark_id}"
        response = await self._request('GET', endpoint)
        return self._parse_bookmark(response)

    async def search_bookmarks(self,
                             query: str,
                             limit: int = 50,
                             include_content: bool = True) -> List[KarakeepBookmark]:
        """
        Search bookmarks by text content.

        Args:
            query: Search query
            limit: Maximum results to return
            include_content: Include full content in results

        Returns:
            List of matching bookmarks
        """
        params = {
            'q': query,
            'limit': limit,
            'includeContent': str(include_content).lower()
        }

        endpoint = f"/bookmarks/search?{urlencode(params)}"
        response = await self._request('GET', endpoint)

        return [
            self._parse_bookmark(bookmark_data)
            for bookmark_data in response.get('bookmarks', [])
        ]

    # ==================== Tag Operations ====================

    async def get_tags(self) -> List[Dict[str, Any]]:
        """Get all available tags"""
        response = await self._request('GET', '/tags')
        return response.get('tags', [])

    async def get_bookmarks_by_tag(self, tag_id: str) -> List[KarakeepBookmark]:
        """Get bookmarks with specific tag"""
        endpoint = f"/tags/{tag_id}/bookmarks"
        response = await self._request('GET', endpoint)

        return [
            self._parse_bookmark(bookmark_data)
            for bookmark_data in response.get('bookmarks', [])
        ]

    # ==================== List Operations ====================

    async def get_lists(self) -> List[Dict[str, Any]]:
        """Get all bookmark lists"""
        response = await self._request('GET', '/lists')
        return response.get('lists', [])

    async def get_bookmarks_in_list(self, list_id: str) -> List[KarakeepBookmark]:
        """Get bookmarks from specific list"""
        endpoint = f"/lists/{list_id}/bookmarks"
        response = await self._request('GET', endpoint)

        return [
            self._parse_bookmark(bookmark_data)
            for bookmark_data in response.get('bookmarks', [])
        ]

    # ==================== Advanced Operations ====================

    async def get_bookmarks_by_criteria(self,
                                      criteria: BookmarkSelectionCriteria) -> List[KarakeepBookmark]:
        """
        Get bookmarks matching complex criteria.

        Args:
            criteria: BookmarkSelectionCriteria with filtering rules

        Returns:
            List of bookmarks matching all criteria
        """
        all_bookmarks = []
        cursor = None
        collected = 0

        while collected < criteria.limit:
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

        # Final limit enforcement
        if len(all_bookmarks) > criteria.limit:
            all_bookmarks = all_bookmarks[:criteria.limit]

        return all_bookmarks

    async def get_recent_bookmarks(self,
                                 since: Optional[datetime] = None,
                                 limit: int = 100) -> List[KarakeepBookmark]:
        """Get bookmarks created since a specific time"""
        criteria = BookmarkSelectionCriteria(
            limit=limit,
            date_range=(since, datetime.now(timezone.utc)) if since else None
        )
        return await self.get_bookmarks_by_criteria(criteria)

    # ==================== Health and Connectivity ====================

    async def health_check(self) -> Dict[str, Any]:
        """Check Karakeep server health and connectivity"""
        try:
            response = await self._request('GET', '/bookmarks?limit=1')
            return {
                'status': 'healthy',
                'connected': True,
                'api_url': self.api_url,
                'auth_method': 'oauth2' if self.oauth2_manager else 'api_key',
                'message': 'Successfully connected to Karakeep'
            }
        except Exception as e:
            return {
                'status': 'error',
                'connected': False,
                'api_url': self.api_url,
                'message': f'Failed to connect to Karakeep: {str(e)}'
            }

    # ==================== Utility Methods ====================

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
        except (ValueError, AttributeError):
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

            # Quality threshold
            quality_score = self._calculate_content_quality(bookmark)
            if quality_score < criteria.quality_threshold:
                continue

            filtered.append(bookmark)

        return filtered

    def _calculate_content_quality(self, bookmark: KarakeepBookmark) -> float:
        """
        Calculate content quality score (0-1).

        Factors:
        - Content length (30%)
        - Title quality (10%)
        - AI summary presence (20%)
        - Human tags (10%)
        - Favorited status (20%)
        - Personal notes (10%)
        """
        score = 0.0

        # Content length (max 0.3)
        content_length = bookmark.content_length
        if content_length > 2000:
            score += 0.3
        elif content_length > 1000:
            score += 0.2
        elif content_length > 500:
            score += 0.1

        # Title quality (max 0.1)
        if bookmark.title and len(bookmark.title) > 10:
            score += 0.1

        # AI summary (max 0.2)
        if bookmark.summary:
            score += 0.2

        # Human tags (max 0.1)
        if bookmark.human_tags:
            score += 0.1

        # Favorited (max 0.2)
        if bookmark.favourited:
            score += 0.2

        # Personal notes (max 0.1)
        if bookmark.note:
            score += 0.1

        return min(1.0, score)


# ==================== Convenience Functions ====================

def get_karakeep_client(**kwargs) -> Optional[KarakeepClient]:
    """
    Get Karakeep client instance.

    Args:
        **kwargs: Optional override parameters for KarakeepClient

    Returns:
        KarakeepClient instance or None if credentials not available
    """
    try:
        return KarakeepClient(**kwargs)
    except ValueError as e:
        logging.getLogger(__name__).warning(f"Karakeep client not available: {e}")
        return None


async def test_karakeep_connection(**kwargs) -> Dict[str, Any]:
    """
    Test connection to Karakeep server.

    Args:
        **kwargs: Optional override parameters for KarakeepClient

    Returns:
        Dict with connection status and details
    """
    try:
        client = get_karakeep_client(**kwargs)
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


async def get_recent_favourites(limit: int = 20, **kwargs) -> List[KarakeepBookmark]:
    """
    Convenience function to get recent favorite bookmarks.

    Args:
        limit: Maximum number of bookmarks to return
        **kwargs: Optional override parameters for KarakeepClient

    Returns:
        List of recent favorited bookmarks
    """
    client = get_karakeep_client(**kwargs)
    if not client:
        return []

    criteria = BookmarkSelectionCriteria(
        favourited_only=True,
        limit=limit,
        min_content_length=200
    )

    async with client as c:
        return await c.get_bookmarks_by_criteria(criteria)


async def search_research_bookmarks(query: str, limit: int = 25, **kwargs) -> List[KarakeepBookmark]:
    """
    Search for research-related bookmarks.

    Args:
        query: Search query
        limit: Maximum number of results
        **kwargs: Optional override parameters for KarakeepClient

    Returns:
        List of research-quality bookmarks matching query
    """
    client = get_karakeep_client(**kwargs)
    if not client:
        return []

    async with client as c:
        # Direct search
        search_results = await c.search_bookmarks(query, limit=limit * 2)  # Get more for filtering

        # Filter for research-quality content
        research_bookmarks = []
        research_indicators = ['research', 'study', 'analysis', 'paper', 'article', 'tutorial']

        for bookmark in search_results:
            content = f"{bookmark.title or ''} {' '.join(bookmark.all_tag_names)}".lower()

            if (bookmark.content_length > 1000 or
                bookmark.summary or
                any(indicator in content for indicator in research_indicators)):
                research_bookmarks.append(bookmark)

        return research_bookmarks[:limit]
