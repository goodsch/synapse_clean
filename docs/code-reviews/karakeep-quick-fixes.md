# Karakeep Implementation - Quick Fix Guide

**Review Score**: 8.5/10
**Status**: APPROVED with minor revisions
**Estimated Fix Time**: 6 hours

---

## Priority 1: Critical Fixes (1 hour)

### Fix 1: Replace Print Statements with Logging

**File**: `src/cortex/api/routes/karakeep.py`
**Lines**: 629, 632

```python
# ❌ Current (lines 629-632)
print(f"Karakeep sync completed: queued {len(bookmarks_to_queue)} bookmarks")
print(f"Karakeep sync failed: {str(e)}")

# ✅ Fixed
logger.info(f"Karakeep sync completed: queued {len(bookmarks_to_queue)} bookmarks")
logger.error(f"Karakeep sync failed: {str(e)}", exc_info=True)
```

**Why**: Breaks logging consistency, no log levels, not captured by monitoring.

---

### Fix 2: Add API Key Validation

**File**: `src/cortex/integrations/karakeep.py`
**Location**: After line 293 in `__init__` method

```python
# Add this method to KarakeepClient class
def _validate_api_key(self, api_key: str) -> None:
    """
    Validate Karakeep API key format.

    Raises:
        ValueError: If API key format is invalid
    """
    import re

    # Karakeep uses ak1_* or ak2_* format
    pattern = r'^ak[12]_[a-zA-Z0-9_]+_[a-zA-Z0-9_]+$'

    if not re.match(pattern, api_key):
        raise ValueError(
            "Invalid Karakeep API key format. "
            "Expected 'ak1_id_secret' or 'ak2_id_secret'. "
            "Please check your KARAKEEP_API_KEY environment variable. "
            "See https://docs.karakeep.com/api#authentication for details."
        )

    self.logger.debug("API key format validated successfully")

# Call in __init__ after setting self.api_key (around line 267)
if self.api_key:
    self._validate_api_key(self.api_key)
```

**Why**: Provides clear error messages on misconfiguration, catches common mistakes early.

---

## Priority 2: Important Fixes (5 hours)

### Fix 3: Create Basic Test Suite

**New file**: `tests/unit/integrations/test_karakeep_client.py`

```python
"""Unit tests for KarakeepClient"""
import pytest
import asyncio
from unittest.mock import Mock, AsyncMock, patch
from datetime import datetime, timezone, timedelta

from src.cortex.integrations.karakeep import (
    KarakeepClient,
    OAuth2TokenManager,
    KarakeepBookmark,
    BookmarkType
)


class TestOAuth2TokenManager:
    """Test OAuth2 token lifecycle"""

    @pytest.mark.asyncio
    async def test_token_refresh_before_expiry(self):
        """Test token refreshes 5 minutes before expiry"""
        manager = OAuth2TokenManager(
            client_id="test_id",
            client_secret="test_secret",
            token_url="https://api.test/oauth/token"
        )

        # Set token expiring in 4 minutes
        manager.access_token = "old_token"
        manager.token_expiry = datetime.now(timezone.utc) + timedelta(minutes=4)

        # Should return False (token invalid due to 5-min buffer)
        assert not manager._is_token_valid()

    @pytest.mark.asyncio
    async def test_token_refresh_on_401(self):
        """Test automatic token refresh on 401 Unauthorized"""
        client = KarakeepClient(
            api_url="https://api.test",
            client_id="test_id",
            client_secret="test_secret",
            token_url="https://api.test/oauth/token"
        )

        with patch('aiohttp.ClientSession') as mock_session:
            # First request: 401 error
            mock_response_401 = AsyncMock()
            mock_response_401.status = 401
            mock_response_401.raise_for_status.side_effect = aiohttp.ClientResponseError(
                request_info=Mock(),
                history=(),
                status=401
            )

            # Second request: Success after token refresh
            mock_response_200 = AsyncMock()
            mock_response_200.status = 200
            mock_response_200.json = AsyncMock(return_value={"data": "success"})

            mock_session.return_value.__aenter__.return_value.request.side_effect = [
                mock_response_401,
                mock_response_200
            ]

            async with client:
                # Should retry and succeed
                result = await client._request('GET', '/test')
                assert result == {"data": "success"}


class TestKarakeepClient:
    """Test KarakeepClient core functionality"""

    @pytest.mark.asyncio
    async def test_pagination_fetches_all_pages(self):
        """Test pagination cursor handling"""
        client = KarakeepClient(api_url="https://api.test", api_key="test_key")

        # Mock 3 pages of results
        mock_responses = [
            {
                'bookmarks': [{'id': f'bm{i}'} for i in range(100)],
                'nextCursor': 'cursor_page2'
            },
            {
                'bookmarks': [{'id': f'bm{i}'} for i in range(100, 200)],
                'nextCursor': 'cursor_page3'
            },
            {
                'bookmarks': [{'id': f'bm{i}'} for i in range(200, 250)],
                'nextCursor': None  # Last page
            }
        ]

        with patch.object(client, 'get_bookmarks', side_effect=mock_responses):
            async with client:
                all_bookmarks = await client.get_all_bookmarks_paginated(max_total=300)

                # Should fetch all 250 bookmarks across 3 pages
                assert len(all_bookmarks) == 250
                assert all_bookmarks[0]['id'] == 'bm0'
                assert all_bookmarks[-1]['id'] == 'bm249'

    @pytest.mark.asyncio
    async def test_exponential_backoff_on_network_error(self):
        """Test retry with exponential backoff"""
        client = KarakeepClient(api_url="https://api.test", api_key="test_key", max_retries=3)

        with patch('aiohttp.ClientSession') as mock_session:
            # Simulate network errors then success
            mock_session.return_value.__aenter__.return_value.request.side_effect = [
                aiohttp.ClientError("Network error"),  # Retry 0: fail
                aiohttp.ClientError("Network error"),  # Retry 1: fail (wait 2s)
                AsyncMock(json=AsyncMock(return_value={"success": True}))  # Retry 2: succeed (wait 4s)
            ]

            start_time = asyncio.get_event_loop().time()

            async with client:
                result = await client._request('GET', '/test')

            elapsed = asyncio.get_event_loop().time() - start_time

            # Should have waited ~6 seconds (2^0 + 2^1 + 2^2 = 1 + 2 + 4 = 7s, allow margin)
            assert 5 < elapsed < 8
            assert result == {"success": True}


class TestKarakeepBookmark:
    """Test bookmark model methods"""

    def test_bookmark_type_detection(self):
        """Test bookmark type property"""
        # Link bookmark
        link_bookmark = KarakeepBookmark(
            id="bm1",
            created_at=datetime.now(timezone.utc),
            modified_at=None,
            title="Test Link",
            archived=False,
            favourited=False,
            tagging_status=None,
            summarization_status=None,
            note=None,
            summary=None,
            tags=[],
            content={'type': 'link', 'url': 'https://example.com'},
            assets=[]
        )

        assert link_bookmark.bookmark_type == BookmarkType.LINK
        assert link_bookmark.url == 'https://example.com'

    def test_content_extraction(self):
        """Test text content extraction from different bookmark types"""
        # Link with HTML content
        link_bookmark = KarakeepBookmark(
            id="bm1",
            created_at=datetime.now(timezone.utc),
            modified_at=None,
            title="Article",
            archived=False,
            favourited=False,
            tagging_status=None,
            summarization_status=None,
            note=None,
            summary=None,
            tags=[],
            content={'type': 'link', 'htmlContent': '<p>Article text</p>'},
            assets=[]
        )

        assert link_bookmark.text_content == '<p>Article text</p>'
        assert link_bookmark.content_length == len('<p>Article text</p>')

    def test_tag_filtering(self):
        """Test AI vs human tag separation"""
        bookmark = KarakeepBookmark(
            id="bm1",
            created_at=datetime.now(timezone.utc),
            modified_at=None,
            title="Tagged Bookmark",
            archived=False,
            favourited=False,
            tagging_status=None,
            summarization_status=None,
            note=None,
            summary=None,
            tags=[
                {'name': 'ai-tag', 'attachedBy': 'ai'},
                {'name': 'human-tag', 'attachedBy': 'human'}
            ],
            content={'type': 'text', 'text': 'Content'},
            assets=[]
        )

        assert bookmark.ai_tags == ['ai-tag']
        assert bookmark.human_tags == ['human-tag']
        assert set(bookmark.all_tag_names) == {'ai-tag', 'human-tag'}


if __name__ == '__main__':
    pytest.main([__file__, '-v'])
```

**Coverage Target**: 60% (core functionality)

---

### Fix 4: Optimize Tag Node Creation (Batch Operations)

**File**: `src/cortex/services/karakeep_knowledge_graph.py`
**Location**: Before line 516

```python
# Add this method to KarakeepKnowledgeGraphService class
async def _batch_create_tag_nodes(self, tag_names: List[str]) -> Dict[str, Dict]:
    """
    Batch create tag nodes to avoid N+1 queries.

    Args:
        tag_names: List of tag names to create

    Returns:
        Dict mapping tag names to created nodes
    """
    if not tag_names:
        return {}

    # Remove duplicates while preserving order
    unique_tags = list(dict.fromkeys(tag_names))

    query = """
    UNWIND $tag_names AS tag_name
    MERGE (t:Tag {name: tag_name})
    ON CREATE SET
        t.created_at = datetime(),
        t.usage_count = 1
    ON MATCH SET
        t.usage_count = t.usage_count + 1
    RETURN t
    """

    async with self.neo4j_driver.session() as session:
        result = await session.run(query, tag_names=unique_tags)
        records = await result.data()

        tag_nodes = {record['t']['name']: dict(record['t']) for record in records}

        logger.info(f"Batch created/updated {len(tag_nodes)} tag nodes")
        return tag_nodes

# Update create_tag_cooccurrence method (line 516)
async def create_tag_cooccurrence(
    self,
    bookmarks: List[Dict[str, Any]],
    min_cooccurrence: int = 2
) -> List[Dict[str, Any]]:
    """Create co_occurs_with relationships for frequently co-occurring tags."""
    # Count tag co-occurrences (existing code)
    cooccurrence_counts = defaultdict(int)

    for bookmark in bookmarks:
        tags = bookmark.get("tags", [])
        tag_names = [t if isinstance(t, str) else t.get("name") for t in tags]

        for i, tag1 in enumerate(tag_names):
            for tag2 in tag_names[i + 1:]:
                pair = tuple(sorted([tag1, tag2]))
                cooccurrence_counts[pair] += 1

    # ✅ NEW: Batch create all tag nodes first
    all_tags = set()
    for (tag1, tag2) in cooccurrence_counts.keys():
        all_tags.update([tag1, tag2])

    await self._batch_create_tag_nodes(list(all_tags))

    # Create relationships (no more individual tag node creation needed)
    relationships = []

    for (tag1, tag2), count in cooccurrence_counts.items():
        if count >= min_cooccurrence:
            confidence = min(0.9, 0.4 + (count * 0.1))

            rel = await self.relationship_handler.create_co_occurs_with(
                concept1_id=tag1,
                concept2_id=tag2,
                occurrence_count=count,
                confidence=confidence
            )
            relationships.append(rel)

    logger.info(f"Created {len(relationships)} tag co-occurrence relationships")
    return relationships
```

**Performance Improvement**: Reduces N tag node operations to 1 batch operation.

---

## Verification Checklist

After applying fixes:

```bash
# 1. Run syntax check
python3 -m py_compile src/cortex/integrations/karakeep.py
python3 -m py_compile src/cortex/api/routes/karakeep.py
python3 -m py_compile src/cortex/services/karakeep_knowledge_graph.py

# 2. Run tests
pytest tests/unit/integrations/test_karakeep_client.py -v

# 3. Check for print statements
grep -n "print(" src/cortex/api/routes/karakeep.py
# Should return no results

# 4. Test API key validation
python3 << EOF
from src.cortex.integrations.karakeep import KarakeepClient

# This should raise ValueError
try:
    client = KarakeepClient(api_url="https://test.com", api_key="invalid_key")
except ValueError as e:
    print(f"✓ Validation working: {e}")
EOF

# 5. Run full test suite
pytest tests/ -v -m "not integration"
```

---

## Expected Outcomes

After fixes:
- ✅ No print statements in production code
- ✅ Clear error messages for API key misconfiguration
- ✅ 60%+ test coverage for core client functionality
- ✅ Improved Neo4j batch operation performance

**Estimated Production Readiness**: After P1 fixes (1 hour)
**Recommended Timeline**: Complete all fixes within 1 sprint

---

## Support

For questions or issues applying these fixes:
- Review full report: `docs/code-reviews/karakeep-implementation-review.md`
- Slack: `#synapse-dev`
- Documentation: `docs/api/karakeep-*.md`
