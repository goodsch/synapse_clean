# Karakeep Integration

## Overview

The Karakeep integration enables seamless ingestion of bookmarks from your [Karakeep](https://karakeep.com) bookmark management system into Synapse's knowledge graph. This integration provides intelligent bookmark selection, quality filtering, and automated synchronization capabilities.

## Features

- **Comprehensive API Client**: Full-featured async client for Karakeep API
- **Smart Bookmark Selection**: Multiple selection strategies for intelligent ingestion
- **Quality Filtering**: Content quality scoring and threshold-based filtering
- **Flexible Querying**: Search, filter by tags, lists, dates, and custom criteria
- **Automated Sync**: Background sync with configurable intervals
- **Rich Metadata**: Preserve tags, notes, summaries, and bookmark relationships
- **Multi-Content Support**: Links, text notes, PDFs, and images

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                 Synapse Cortex                      │
│                                                     │
│  ┌────────────────────────────────────────────┐   │
│  │         Karakeep Integration Layer         │   │
│  │                                            │   │
│  │  ┌──────────────┐  ┌──────────────────┐   │   │
│  │  │   Client     │  │    Selector      │   │   │
│  │  │  (HTTP API)  │  │   (Strategies)   │   │   │
│  │  └──────────────┘  └──────────────────┘   │   │
│  │                                            │   │
│  │  ┌──────────────────────────────────────┐ │   │
│  │  │      API Routes (/api/karakeep)      │ │   │
│  │  └──────────────────────────────────────┘ │   │
│  └────────────────────────────────────────────┘   │
│                                                     │
│  ┌────────────────────────────────────────────┐   │
│  │         Ingestion Pipeline                 │   │
│  │  (15-layer processing + knowledge graph)   │   │
│  └────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────┘
                         ↑
                         │ HTTPS/Bearer Auth
                         ↓
              ┌──────────────────────┐
              │   Karakeep Server    │
              │   (Self-hosted)      │
              └──────────────────────┘
```

## Components

### 1. KarakeepClient (`src/integrations/karakeep.py`)

Async HTTP client for Karakeep API with comprehensive bookmark operations:

```python
from src.integrations.karakeep import KarakeepClient, BookmarkSelectionCriteria

# Initialize client
async with KarakeepClient(api_url, api_key) as client:
    # Get bookmarks
    bookmarks = await client.get_bookmarks(limit=50, favourited=True)

    # Search
    results = await client.search_bookmarks("machine learning")

    # Advanced criteria
    criteria = BookmarkSelectionCriteria(
        tags=["research", "ai"],
        min_content_length=1000,
        favourited_only=True
    )
    selected = await client.get_bookmarks_by_criteria(criteria)
```

### 2. KarakeepBookmarkSelector (`src/cortex/services/karakeep_selector.py`)

Intelligent bookmark selection with predefined strategies:

- **research_focused**: Academic and learning materials
- **recent_favorites**: Recently favorited quality content
- **learning_materials**: Tutorials, guides, documentation
- **high_quality**: Content with high quality scores
- **ai_tagged**: AI-processed bookmarks
- **comprehensive**: Broad selection across types

### 3. API Routes (`src/cortex/api/routes/karakeep.py`)

RESTful endpoints for bookmark management and ingestion:

- `GET /api/karakeep/health` - Check connection status
- `GET /api/karakeep/bookmarks` - List and filter bookmarks
- `POST /api/karakeep/bookmarks/select` - Select for ingestion
- `POST /api/karakeep/bookmarks/ingest` - Queue for processing
- `POST /api/karakeep/sync` - Manual sync trigger

### 4. Queue Integration (`src/cortex/ingestion/karakeep.py`)

Integrates with Synapse's ingestion queue for processing:

- Priority-based queuing
- Metadata preservation
- Batch processing support
- Progress tracking

## Quick Start

### 1. Prerequisites

- Karakeep server (self-hosted or cloud)
- API key with read access
- Synapse Cortex running

### 2. Configuration

Add to `.env`:

```bash
# Karakeep Connection
KARAKEEP_API_URL=http://your-karakeep-server:3000/api/v1
KARAKEEP_API_KEY=ak2_xxxxx_yyyyyy

# Sync Settings (optional)
KARAKEEP_SYNC_ENABLED=true
KARAKEEP_AUTO_SYNC_INTERVAL=3600
KARAKEEP_DEFAULT_CRITERIA=favourited_only
```

See [Configuration Guide](./configuration.md) for all options.

### 3. Test Connection

```bash
# Via API
curl http://localhost:8000/api/karakeep/health

# Via Python
python -c "
from src.integrations.karakeep import test_karakeep_connection
import asyncio
print(asyncio.run(test_karakeep_connection()))
"
```

### 4. Ingest Bookmarks

```bash
# Select bookmarks using strategy
curl -X POST http://localhost:8000/api/karakeep/bookmarks/select \
  -H "Content-Type: application/json" \
  -d '{
    "strategy": "research_focused",
    "limit": 50
  }'

# Ingest selected bookmarks
curl -X POST http://localhost:8000/api/karakeep/bookmarks/ingest \
  -H "Content-Type: application/json" \
  -d '{
    "bookmark_ids": ["bookmark-1", "bookmark-2"],
    "priority": "high"
  }'
```

## Selection Strategies

### research_focused (Default)
Prioritizes academic and learning content:
- Tags: research, study, learning, reference, academic
- Minimum content: 800 chars
- Requires: AI summary or human tags
- Quality threshold: 0.6

### recent_favorites
Recent favorited bookmarks:
- Favorited within last 30 days
- Minimum content: 500 chars
- Quality threshold: 0.5

### learning_materials
Educational content:
- Tags: tutorial, guide, documentation, course
- Minimum content: 1000 chars
- Quality threshold: 0.5

### high_quality
Top-tier content:
- Quality score ≥ 0.7
- Content length ≥ 1500 chars
- Must have title and summary

### ai_tagged
AI-processed bookmarks:
- AI-generated tags required
- AI summary available
- Quality threshold: 0.5

### comprehensive
Broad selection:
- All content types
- Lower thresholds
- Maximum diversity

## Content Types

### Link Bookmarks
- Web pages with full HTML content
- Metadata extraction (title, description, images)
- Readability-optimized text content

### Text Notes
- Personal notes and highlights
- Markdown and plain text support
- Source URL preservation

### PDF Assets
- OCR-extracted text content
- Metadata from PDF properties
- File asset tracking

### Image Assets
- OCR text extraction (if available)
- Image metadata and descriptions
- Visual asset references

## Quality Scoring

Content quality is calculated based on:

| Factor | Weight | Criteria |
|--------|--------|----------|
| Content Length | 0.3 | >2000 chars = 0.3, >1000 = 0.2, >500 = 0.1 |
| Title Quality | 0.1 | Length > 10 chars |
| AI Summary | 0.2 | Summary exists |
| Human Tags | 0.1 | Manual tags present |
| Favorited | 0.2 | User-favorited |
| Personal Notes | 0.1 | Note exists |

**Maximum Score**: 1.0
**Default Threshold**: 0.5

## Advanced Usage

### Custom Selection Criteria

```python
from src.integrations.karakeep import BookmarkSelectionCriteria, BookmarkType
from datetime import datetime, timedelta

criteria = BookmarkSelectionCriteria(
    # Tag filters
    tags=["machine-learning", "python"],
    exclude_tags=["archived", "draft"],

    # Content filters
    content_types=[BookmarkType.LINK, BookmarkType.PDF],
    min_content_length=1500,

    # Quality filters
    quality_threshold=0.7,
    ai_summary_required=True,

    # Date filters
    date_range=(
        datetime.now() - timedelta(days=90),
        datetime.now()
    ),

    # Other filters
    favourited_only=True,
    search_terms=["neural network", "deep learning"],
    limit=100
)

async with KarakeepClient() as client:
    bookmarks = await client.get_bookmarks_by_criteria(criteria)
```

### Batch Ingestion

```python
from src.cortex.services.queue_manager import QueueManager
from src.cortex.models.queue import QueuePriority

queue = QueueManager()

for bookmark in selected_bookmarks:
    await queue.add_item(
        url=bookmark.url,
        title=bookmark.title,
        tags=bookmark.all_tag_names,
        priority=QueuePriority.HIGH,
        metadata={
            'karakeep_id': bookmark.id,
            'summary': bookmark.summary,
            'note': bookmark.note
        }
    )
```

### Automated Sync

```python
# Enable in config
KARAKEEP_SYNC_ENABLED=true
KARAKEEP_AUTO_SYNC_INTERVAL=3600  # 1 hour

# Manual trigger via API
POST /api/karakeep/sync?strategy=research_focused&limit=100
```

## API Reference

See [API Documentation](./api.md) for complete endpoint reference.

## Troubleshooting

See [Troubleshooting Guide](./troubleshooting.md) for common issues and solutions.

## Performance Considerations

- **Batch Size**: Default 50, max 500 per request
- **Rate Limiting**: Respects Karakeep server limits
- **Caching**: Client-side caching for repeated queries
- **Pagination**: Automatic cursor-based pagination
- **Timeout**: 30s default, configurable

## Security

- **API Key Storage**: Environment variables only
- **HTTPS**: Recommended for production
- **Token Format**: Bearer authentication
- **Validation**: Input sanitization and validation
- **Error Handling**: No sensitive data in error messages

## Integration with Neural Processing

Karakeep bookmarks flow through Synapse's 15-layer neural processing pipeline:

1. **Layers 1-5**: Basic ingestion and storage
2. **Layers 6-10**: Cognification (concepts, themes, topics)
3. **Layers 11-15**: Deep understanding (relationships, reasoning)

Bookmark metadata enriches:
- **Tags** → Concept nodes
- **Notes** → Contextual relationships
- **Summaries** → Theme clustering
- **Links** → Knowledge graph edges

## Related Documentation

- [Configuration Guide](./configuration.md) - Detailed configuration options
- [API Reference](./api.md) - Complete API documentation
- [Troubleshooting](./troubleshooting.md) - Common issues and solutions
- [Neural Processing](../../architecture/neural-processing.md) - Processing pipeline
- [Knowledge Graph](../../architecture/knowledge-graph.md) - Graph integration

## Examples

See example code in `/examples/karakeep/`:
- `basic_ingestion.py` - Simple bookmark ingestion
- `advanced_selection.py` - Custom selection criteria
- `batch_sync.py` - Automated batch synchronization
- `quality_filtering.py` - Quality-based filtering

## Support

- **Issues**: Report bugs via GitHub Issues
- **Questions**: #synapse-integrations Slack channel
- **Updates**: Follow changelog for new features
