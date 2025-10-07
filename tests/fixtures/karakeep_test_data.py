"""
Karakeep Test Data and Mock Fixtures

Provides mock Karakeep data for testing without live API access.
"""

from datetime import datetime, timezone, timedelta
from typing import List, Dict, Any, Optional
from uuid import uuid4
from dataclasses import asdict


# ==================== Mock Data Generators ====================

def create_mock_bookmark(
    bookmark_id: Optional[str] = None,
    title: Optional[str] = None,
    content: Optional[str] = None,
    content_type: str = 'link',
    url: Optional[str] = None,
    text: Optional[str] = None,
    tags: Optional[List[str]] = None,
    favourited: bool = False,
    archived: bool = False,
    has_summary: bool = False,
    asset_url: Optional[str] = None
) -> Dict[str, Any]:
    """Create mock Karakeep bookmark"""

    bookmark_id = bookmark_id or str(uuid4())
    created_at = datetime.now(timezone.utc) - timedelta(days=7)

    # Build content based on type
    if content_type == 'link':
        content_data = {
            'type': 'link',
            'url': url or f'https://example.com/article/{bookmark_id}',
            'htmlContent': content or f'<p>Mock content for {title or bookmark_id}</p>',
            'description': title or 'Mock bookmark description'
        }
    elif content_type == 'text':
        content_data = {
            'type': 'text',
            'text': text or content or 'Mock text content',
            'sourceUrl': url
        }
    elif content_type == 'asset':
        content_data = {
            'type': 'asset',
            'assetType': 'pdf' if asset_url and asset_url.endswith('.pdf') else 'image',
            'sourceUrl': asset_url or url or 'https://example.com/asset.pdf',
            'content': content or 'Mock OCR extracted content'
        }
    else:
        content_data = {'type': 'unknown'}

    # Build tags
    tag_list = []
    for tag_name in (tags or ['mock', 'test']):
        tag_list.append({
            'id': str(uuid4()),
            'name': tag_name,
            'attachedBy': 'human'
        })

    return {
        'id': bookmark_id,
        'createdAt': created_at.isoformat(),
        'modifiedAt': (created_at + timedelta(hours=1)).isoformat(),
        'title': title or f'Mock Bookmark {bookmark_id[:8]}',
        'archived': archived,
        'favourited': favourited,
        'taggingStatus': 'tagged',
        'summarizationStatus': 'summarized' if has_summary else 'pending',
        'note': 'Mock personal note' if favourited else None,
        'summary': 'Mock AI-generated summary' if has_summary else None,
        'tags': tag_list,
        'content': content_data,
        'assets': []
    }


def create_mock_bookmarks_response(
    count: int = 10,
    has_next: bool = False
) -> Dict[str, Any]:
    """Create mock bookmarks API response"""

    bookmarks = [
        create_mock_bookmark(
            title=f'Test Bookmark {i}',
            content=f'Mock content for bookmark {i}',
            tags=['test', f'category{i % 3}'],
            favourited=(i % 3 == 0)
        )
        for i in range(count)
    ]

    return {
        'bookmarks': bookmarks,
        'nextCursor': str(uuid4()) if has_next else None,
        'total': count
    }


# ==================== Mock Karakeep Client ====================

class MockKarakeepClient:
    """Mock Karakeep client for testing without live API"""

    def __init__(self):
        self.api_url = "https://mock-karakeep.example.com/api/v1"
        self.bookmarks_db = []

        # Generate sample bookmarks
        for i in range(50):
            bookmark = create_mock_bookmark(
                title=f'Sample Bookmark {i}',
                content=f'Sample content with {200 + i * 50} words...',
                tags=['sample', f'topic{i % 5}'],
                favourited=(i % 4 == 0),
                has_summary=(i % 3 == 0)
            )
            self.bookmarks_db.append(bookmark)

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc_val, exc_tb):
        pass

    async def get_bookmarks(
        self,
        limit: int = 50,
        archived: Optional[bool] = None,
        favourited: Optional[bool] = None,
        cursor: Optional[str] = None
    ) -> Dict[str, Any]:
        """Mock get_bookmarks"""

        # Filter bookmarks
        filtered = [
            b for b in self.bookmarks_db
            if (archived is None or b['archived'] == archived) and
               (favourited is None or b['favourited'] == favourited)
        ]

        # Apply pagination
        results = filtered[:limit]

        # Convert to KarakeepBookmark objects
        from src.cortex.integrations.karakeep import KarakeepBookmark

        bookmarks = [self._parse_bookmark(b) for b in results]

        return {
            'bookmarks': bookmarks,
            'nextCursor': str(uuid4()) if len(filtered) > limit else None,
            'total': len(results)
        }

    async def get_bookmark_by_id(self, bookmark_id: str):
        """Mock get_bookmark_by_id"""
        from src.cortex.integrations.karakeep import KarakeepBookmark

        # Return mock bookmark with specified ID
        bookmark_data = create_mock_bookmark(bookmark_id=bookmark_id)
        return self._parse_bookmark(bookmark_data)

    async def health_check(self) -> Dict[str, Any]:
        """Mock health check"""
        return {
            'status': 'healthy',
            'connected': True,
            'api_url': self.api_url,
            'message': 'Mock Karakeep client active'
        }

    async def get_bookmarks_by_criteria(self, criteria) -> List:
        """Mock criteria-based filtering"""
        from src.cortex.integrations.karakeep import KarakeepBookmark

        # Simple mock implementation
        response = await self.get_bookmarks(limit=criteria.limit)
        return response['bookmarks']

    async def get_tags(self) -> List[Dict[str, Any]]:
        """Mock get_tags"""
        return [
            {'id': str(uuid4()), 'name': f'topic{i}'}
            for i in range(5)
        ]

    def _parse_bookmark(self, data: Dict[str, Any]):
        """Parse bookmark data"""
        from src.cortex.integrations.karakeep import KarakeepBookmark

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
        """Parse datetime string"""
        if not dt_str:
            return None
        try:
            return datetime.fromisoformat(dt_str.replace('Z', '+00:00'))
        except (ValueError, AttributeError):
            return None

    def _calculate_content_quality(self, bookmark) -> float:
        """Mock quality calculation"""
        score = 0.0

        if bookmark.content_length > 1000:
            score += 0.3

        if bookmark.title:
            score += 0.1

        if bookmark.summary:
            score += 0.2

        if bookmark.human_tags:
            score += 0.1

        if bookmark.favourited:
            score += 0.2

        if bookmark.note:
            score += 0.1

        return min(1.0, score)
