# Karakeep Integration for Synapse

Comprehensive bookmark management integration with OAuth2 authentication, async operations, and advanced filtering.

## Features

- **OAuth2 Authentication**: Automatic token refresh with fallback to API key
- **Async Throughout**: Built on aiohttp 3.9+ for high performance
- **Full Pagination**: Efficient retrieval of large bookmark collections
- **Multi-Format Support**: Links, PDFs, images, text snippets
- **Asset Management**: Screenshots, OCR text extraction
- **Advanced Filtering**: Tag-based, quality-based, content-based filtering
- **Retry Logic**: Exponential backoff for transient failures
- **Quality Scoring**: Intelligent content quality assessment

## Configuration

### Environment Variables

```bash
# Required - choose ONE authentication method:

# Option 1: API Key (simple)
KARAKEEP_API_URL=http://localhost:3000
KARAKEEP_API_KEY=your_api_key_here

# Option 2: OAuth2 (recommended for production)
KARAKEEP_API_URL=http://localhost:3000
KARAKEEP_CLIENT_ID=your_client_id
KARAKEEP_CLIENT_SECRET=your_client_secret
KARAKEEP_TOKEN_URL=http://localhost:3000/oauth/token
```

### Python Configuration

```python
from src.cortex.integrations.karakeep import (
    KarakeepClient,
    BookmarkSelectionCriteria,
    BookmarkType,
)

# Using environment variables
async with KarakeepClient() as client:
    bookmarks = await client.get_bookmarks(limit=10)

# Manual configuration
async with KarakeepClient(
    api_url='http://localhost:3000',
    api_key='your_key'
) as client:
    bookmarks = await client.get_bookmarks(limit=10)

# OAuth2 configuration
async with KarakeepClient(
    api_url='http://localhost:3000',
    client_id='your_client_id',
    client_secret='your_client_secret',
    token_url='http://localhost:3000/oauth/token'
) as client:
    bookmarks = await client.get_bookmarks(limit=10)
```

## Basic Usage

### Get Recent Bookmarks

```python
from src.cortex.integrations.karakeep import get_karakeep_client

async def fetch_recent_bookmarks():
    """Get recent bookmarks"""
    client = get_karakeep_client()
    if not client:
        print("Karakeep not configured")
        return

    async with client as c:
        result = await c.get_bookmarks(limit=20)
        for bookmark in result['bookmarks']:
            print(f"{bookmark.title} - {bookmark.url}")
```

### Search Bookmarks

```python
async def search_for_topic(topic: str):
    """Search bookmarks by topic"""
    async with KarakeepClient() as client:
        results = await client.search_bookmarks(
            query=topic,
            limit=25
        )

        for bookmark in results:
            print(f"[{bookmark.bookmark_type.value}] {bookmark.title}")
            print(f"  Tags: {', '.join(bookmark.all_tag_names)}")
            print(f"  Content length: {bookmark.content_length} chars")
            print()
```

### Get Specific Bookmark

```python
async def get_bookmark_details(bookmark_id: str):
    """Get full details for a specific bookmark"""
    async with KarakeepClient() as client:
        bookmark = await client.get_bookmark_by_id(bookmark_id)

        print(f"Title: {bookmark.title}")
        print(f"URL: {bookmark.url}")
        print(f"Summary: {bookmark.summary}")
        print(f"AI Tags: {bookmark.ai_tags}")
        print(f"Human Tags: {bookmark.human_tags}")
```

## Advanced Usage

### Pagination

```python
async def get_all_bookmarks():
    """Retrieve all bookmarks using pagination"""
    async with KarakeepClient() as client:
        all_bookmarks = await client.get_all_bookmarks_paginated(
            max_total=500,
            favourited=True,
            include_content=True
        )

        print(f"Retrieved {len(all_bookmarks)} bookmarks")
```

### Advanced Filtering

```python
from datetime import datetime, timedelta, timezone

async def get_high_quality_recent_bookmarks():
    """Get high-quality bookmarks from the last week"""
    criteria = BookmarkSelectionCriteria(
        # Quality filters
        min_content_length=1000,
        quality_threshold=0.7,
        ai_summary_required=True,

        # Tag filters
        tags=['research', 'programming'],
        exclude_tags=['tutorial'],

        # Type filters
        content_types=[BookmarkType.LINK],

        # Time filters
        date_range=(
            datetime.now(timezone.utc) - timedelta(days=7),
            datetime.now(timezone.utc)
        ),

        # Preferences
        favourited_only=True,
        limit=50
    )

    async with KarakeepClient() as client:
        bookmarks = await client.get_bookmarks_by_criteria(criteria)

        for bookmark in bookmarks:
            quality = client._calculate_content_quality(bookmark)
            print(f"{bookmark.title} (quality: {quality:.2f})")
```

### Tag and List Operations

```python
async def organize_by_tags():
    """Get and organize bookmarks by tags"""
    async with KarakeepClient() as client:
        # Get all tags
        tags = await client.get_tags()
        print(f"Available tags: {len(tags)}")

        # Get bookmarks for specific tag
        for tag in tags[:5]:  # First 5 tags
            tag_bookmarks = await client.get_bookmarks_by_tag(tag['id'])
            print(f"  {tag['name']}: {len(tag_bookmarks)} bookmarks")

        # Get all lists
        lists = await client.get_lists()
        for lst in lists:
            list_bookmarks = await client.get_bookmarks_in_list(lst['id'])
            print(f"List '{lst['name']}': {len(list_bookmarks)} bookmarks")
```

### Retry and Error Handling

```python
async def robust_bookmark_fetch():
    """Fetch bookmarks with robust error handling"""
    client = KarakeepClient(
        max_retries=5,  # Retry up to 5 times
        timeout=60      # 60 second timeout
    )

    async with client:
        try:
            # Check connectivity first
            health = await client.health_check()
            if not health['connected']:
                print(f"Connection failed: {health['message']}")
                return

            # Fetch with automatic retries
            bookmarks = await client.get_bookmarks(limit=100)
            print(f"Successfully retrieved {len(bookmarks['bookmarks'])} bookmarks")

        except Exception as e:
            print(f"Error fetching bookmarks: {e}")
```

## Convenience Functions

### Test Connection

```python
from src.cortex.integrations.karakeep import test_karakeep_connection

async def check_connectivity():
    """Test Karakeep connection"""
    result = await test_karakeep_connection()

    print(f"Status: {result['status']}")
    print(f"Connected: {result['connected']}")
    print(f"Auth method: {result.get('auth_method', 'unknown')}")
    print(f"Message: {result['message']}")
```

### Get Recent Favorites

```python
from src.cortex.integrations.karakeep import get_recent_favourites

async def show_favorites():
    """Get recent favorited bookmarks"""
    favorites = await get_recent_favourites(limit=20)

    for bookmark in favorites:
        print(f"⭐ {bookmark.title}")
        print(f"   {bookmark.url}")
        if bookmark.summary:
            print(f"   Summary: {bookmark.summary[:100]}...")
```

### Research Bookmarks

```python
from src.cortex.integrations.karakeep import search_research_bookmarks

async def find_research(topic: str):
    """Find research-quality bookmarks on a topic"""
    research_bookmarks = await search_research_bookmarks(
        query=topic,
        limit=25
    )

    for bookmark in research_bookmarks:
        print(f"📚 {bookmark.title}")
        print(f"   Length: {bookmark.content_length} chars")
        print(f"   Tags: {', '.join(bookmark.all_tag_names)}")
        print(f"   Has summary: {bool(bookmark.summary)}")
```

## Bookmark Model

### Properties

```python
bookmark = KarakeepBookmark(...)

# Type and content
bookmark.bookmark_type          # BookmarkType enum (LINK, TEXT, ASSET)
bookmark.url                    # URL if applicable
bookmark.text_content           # Extracted text content
bookmark.content_length         # Content length in characters

# Tags
bookmark.ai_tags                # AI-generated tags
bookmark.human_tags             # Human-attached tags
bookmark.all_tag_names          # All tags combined

# Metadata
bookmark.title                  # Bookmark title
bookmark.summary                # AI-generated summary
bookmark.note                   # Personal notes
bookmark.created_at             # Creation timestamp
bookmark.modified_at            # Last modification timestamp

# Status
bookmark.archived               # Archived flag
bookmark.favourited             # Favorited flag
bookmark.tagging_status         # Tagging completion status
bookmark.summarization_status   # Summarization completion status
```

## Quality Scoring

Quality scores (0-1) are calculated based on:

- **Content length** (30%): Longer content scores higher
- **Title quality** (10%): Descriptive titles score higher
- **AI summary** (20%): Presence of summary increases score
- **Human tags** (10%): Human-curated tags add value
- **Favorited** (20%): User curation signal
- **Personal notes** (10%): User engagement indicator

```python
async def filter_by_quality():
    """Filter bookmarks by quality score"""
    async with KarakeepClient() as client:
        all_bookmarks = await client.get_all_bookmarks_paginated(max_total=200)

        # Calculate quality for each
        scored_bookmarks = [
            (bookmark, client._calculate_content_quality(bookmark))
            for bookmark in all_bookmarks
        ]

        # Sort by quality
        scored_bookmarks.sort(key=lambda x: x[1], reverse=True)

        # Show top 10
        print("Top 10 highest quality bookmarks:")
        for bookmark, score in scored_bookmarks[:10]:
            print(f"{score:.2f} - {bookmark.title}")
```

## Integration with Synapse Cortex

### Ingestion Pipeline

```python
from src.cortex.ingestion import BaseIngester
from src.cortex.integrations.karakeep import (
    KarakeepClient,
    BookmarkSelectionCriteria,
)

class KarakeepIngester(BaseIngester):
    """Ingest bookmarks from Karakeep into Synapse"""

    async def ingest(self):
        """Ingest high-quality bookmarks"""
        criteria = BookmarkSelectionCriteria(
            min_content_length=500,
            quality_threshold=0.6,
            favourited_only=False,
            limit=100
        )

        async with KarakeepClient() as client:
            bookmarks = await client.get_bookmarks_by_criteria(criteria)

            for bookmark in bookmarks:
                # Convert to Synapse document
                document = {
                    'title': bookmark.title,
                    'content': bookmark.text_content,
                    'url': bookmark.url,
                    'source': 'karakeep',
                    'metadata': {
                        'bookmark_id': bookmark.id,
                        'tags': bookmark.all_tag_names,
                        'summary': bookmark.summary,
                        'created_at': bookmark.created_at.isoformat(),
                        'favourited': bookmark.favourited,
                    }
                }

                # Process through Synapse pipeline
                await self.process_document(document)
```

## Testing

Run the test suite:

```bash
# Unit tests
pytest tests/unit/cortex/integrations/test_karakeep.py

# With coverage
pytest tests/unit/cortex/integrations/test_karakeep.py --cov=src.cortex.integrations.karakeep

# Integration tests (requires running Karakeep server)
pytest tests/unit/cortex/integrations/test_karakeep.py -m integration
```

## Troubleshooting

### OAuth2 Token Issues

```python
# Check token status
async with KarakeepClient() as client:
    if client.oauth2_manager:
        print(f"Token valid: {client.oauth2_manager._is_token_valid()}")
        print(f"Token expiry: {client.oauth2_manager.token_expiry}")
```

### Connection Problems

```python
from src.cortex.integrations.karakeep import test_karakeep_connection

result = await test_karakeep_connection()
if not result['connected']:
    print(f"Connection failed: {result['message']}")
    # Check:
    # 1. KARAKEEP_API_URL is correct
    # 2. Server is running
    # 3. Credentials are valid
    # 4. Network connectivity
```

### Rate Limiting

```python
# Implement rate limiting for large batches
import asyncio

async def fetch_with_rate_limit(bookmark_ids):
    """Fetch bookmarks with rate limiting"""
    async with KarakeepClient() as client:
        bookmarks = []

        for bookmark_id in bookmark_ids:
            bookmark = await client.get_bookmark_by_id(bookmark_id)
            bookmarks.append(bookmark)

            # Rate limit: 10 requests per second
            await asyncio.sleep(0.1)

        return bookmarks
```

## API Reference

See the [source code](../../src/cortex/integrations/karakeep.py) for complete API documentation with type hints and docstrings.

## License

Part of the Synapse project. See main project LICENSE.
