# Karakeep Integration Documentation

Complete documentation for Synapse's Karakeep bookmark management integration.

## Quick Links

- **[Overview & Setup](./README.md)** - Get started with Karakeep integration
- **[API Reference](./api.md)** - Complete API endpoint documentation
- **[Configuration Guide](./configuration.md)** - Environment variables and settings
- **[Troubleshooting](./troubleshooting.md)** - Common issues and solutions

## What is Karakeep?

Karakeep is a self-hosted bookmark management system that helps you organize, tag, and process web content. The Synapse integration enables seamless ingestion of your curated bookmarks into the knowledge graph for deep neural processing.

## Key Features

### Intelligent Selection
- **6 Pre-defined Strategies**: Research-focused, recent favorites, learning materials, high-quality, AI-tagged, comprehensive
- **Custom Criteria**: Fine-grained filtering by tags, content type, date range, quality score
- **Quality Scoring**: Automated content quality assessment (0-1 scale)

### Flexible Filtering
- **Content Types**: Links, text notes, PDFs, images
- **Tag-based**: Include/exclude by tags
- **Temporal**: Date range and recency filters
- **Quality**: Minimum content length and quality thresholds

### Automated Sync
- **Background Processing**: Configurable sync intervals
- **Priority Queuing**: Urgent, high, medium, low priorities
- **Batch Processing**: Efficient bulk operations
- **Progress Tracking**: Real-time sync status

### Rich Metadata
- **Tags Preservation**: Human and AI-generated tags
- **Personal Notes**: User annotations and highlights
- **AI Summaries**: Automated content summaries
- **Source Tracking**: Full bookmark provenance

## Architecture Overview

```
Karakeep Server
       ↓
  HTTP/Bearer Auth
       ↓
KarakeepClient (async)
       ↓
BookmarkSelector (strategies)
       ↓
API Routes (/api/karakeep/*)
       ↓
Queue Manager
       ↓
15-Layer Neural Processing
       ↓
Knowledge Graph (Neo4j + Qdrant)
```

## Quick Start

### 1. Prerequisites
- Karakeep server running (self-hosted or cloud)
- API key with read access
- Synapse Cortex operational

### 2. Configuration
```bash
# Add to .env
KARAKEEP_API_URL=http://karakeep:3000/api/v1
KARAKEEP_API_KEY=ak2_your_api_key_here
KARAKEEP_SYNC_ENABLED=true
```

### 3. Test Connection
```bash
curl http://localhost:8000/api/karakeep/health
```

### 4. Select & Ingest
```bash
# Select bookmarks
curl -X POST http://localhost:8000/api/karakeep/bookmarks/select \
  -H "Content-Type: application/json" \
  -d '{"strategy": "research_focused", "limit": 50}'

# Ingest selected
curl -X POST http://localhost:8000/api/karakeep/bookmarks/ingest \
  -H "Content-Type: application/json" \
  -d '{"bookmark_ids": ["id1", "id2"], "priority": "high"}'
```

## Documentation Structure

### [README.md](./README.md)
- Feature overview
- Architecture diagram
- Component descriptions
- Quick start guide
- Advanced usage examples
- Integration with neural processing

### [api.md](./api.md)
- Complete endpoint reference
- Request/response schemas
- Query parameters
- Error codes
- Rate limiting
- Pagination
- Code examples

### [configuration.md](./configuration.md)
- All environment variables
- Configuration categories
- Default values
- Validation rules
- Environment-specific examples
- Docker compose setup
- Security best practices

### [troubleshooting.md](./troubleshooting.md)
- Connection issues
- Authentication problems
- Data filtering issues
- Performance optimization
- Sync troubleshooting
- Debug tools
- Common error messages

## Core Components

### 1. KarakeepClient
**File**: `src/integrations/karakeep.py`

Async HTTP client for Karakeep API:
- Bookmark CRUD operations
- Search and filtering
- Tag and list management
- Advanced criteria matching
- Health checks

### 2. KarakeepBookmarkSelector
**File**: `src/cortex/services/karakeep_selector.py`

Intelligent bookmark selection:
- Strategy-based selection
- Custom criteria filtering
- Quality scoring
- Unprocessed detection

### 3. API Routes
**File**: `src/cortex/api/routes/karakeep.py`

RESTful endpoints:
- Health & configuration
- Bookmark browsing
- Selection & ingestion
- Synchronization
- Analytics

### 4. Queue Integration
**File**: `src/cortex/ingestion/karakeep.py`

Ingestion pipeline:
- Priority-based queuing
- Metadata preservation
- Batch processing
- Progress tracking

## Selection Strategies

| Strategy | Focus | Min Length | Quality | Tags |
|----------|-------|------------|---------|------|
| **research_focused** | Academic content | 800 | 0.6 | research, study, learning |
| **recent_favorites** | Recent favorites | 500 | 0.5 | Any |
| **learning_materials** | Educational | 1000 | 0.5 | tutorial, guide, docs |
| **high_quality** | Top-tier content | 1500 | 0.7 | Any |
| **ai_tagged** | AI-processed | 500 | 0.5 | AI tags required |
| **comprehensive** | Broad selection | 200 | 0.3 | Any |

## API Endpoint Categories

### Health & Config
- `GET /health` - Connection status
- `GET /config` - Current configuration
- `POST /config` - Test configuration

### Bookmarks
- `GET /bookmarks` - List with filters
- `GET /bookmarks/{id}` - Bookmark details
- `GET /tags` - All tags
- `GET /lists` - All lists

### Selection
- `GET /selection/strategies` - Available strategies
- `POST /bookmarks/select` - Select for ingestion
- `GET /bookmarks/unprocessed` - Unprocessed bookmarks

### Ingestion
- `POST /bookmarks/ingest` - Queue for processing

### Sync
- `POST /sync` - Manual sync trigger
- `GET /sync/status` - Sync status

### Analytics
- `GET /analytics/bookmarks` - Bookmark statistics

## Environment Variables Quick Reference

### Required
```bash
KARAKEEP_API_URL=http://karakeep:3000/api/v1
KARAKEEP_API_KEY=ak2_xxxxx_yyyyyy
```

### Sync (Optional)
```bash
KARAKEEP_SYNC_ENABLED=true
KARAKEEP_AUTO_SYNC_INTERVAL=3600
KARAKEEP_DEFAULT_CRITERIA=favourited_only
```

### Quality (Optional)
```bash
KARAKEEP_MIN_QUALITY_SCORE=0.5
KARAKEEP_MIN_CONTENT_LENGTH=500
KARAKEEP_REQUIRE_AI_SUMMARY=false
```

### Processing (Optional)
```bash
KARAKEEP_BATCH_SIZE=50
KARAKEEP_MAX_CONCURRENT_REQUESTS=5
KARAKEEP_DEFAULT_PRIORITY=medium
```

See [configuration.md](./configuration.md) for complete list.

## Common Use Cases

### 1. Research Library Ingestion
```bash
# Strategy: research_focused
# Tags: research, academic, papers
# Quality: 0.7+
# Content: Links and PDFs only
```

### 2. Learning Materials
```bash
# Strategy: learning_materials
# Tags: tutorial, guide, documentation
# Quality: 0.5+
# Content: All types
```

### 3. High-Quality Curation
```bash
# Strategy: high_quality
# Quality: 0.7+
# Favorited: true
# AI Summary: required
```

### 4. Recent Discoveries
```bash
# Strategy: recent_favorites
# Since: Last 30 days
# Favorited: true
# Quality: 0.5+
```

## Integration with Neural Processing

Karakeep bookmarks flow through Synapse's 15-layer pipeline:

### Layers 1-5: Basic Processing
- Ingestion, extraction, normalization
- PostgreSQL and Qdrant storage
- Semantic search indexing

### Layers 6-10: Cognification (Cognee)
- Concept extraction from tags and content
- Category and theme identification
- Topic clustering
- Entity recognition

### Layers 11-15: Deep Understanding
- Relationship mapping (11 types)
- Context building
- Knowledge synthesis
- Logical reasoning
- Memory consolidation

### Metadata Enrichment
- **Tags** → Concept nodes in knowledge graph
- **Notes** → Contextual relationships
- **Summaries** → Theme clustering
- **Links** → Knowledge graph edges
- **Favorites** → Importance weighting

## Performance Characteristics

- **Batch Size**: 50 default, 500 max
- **Rate Limiting**: Respects Karakeep server limits
- **Timeout**: 30s default, configurable
- **Caching**: 5-minute TTL default
- **Concurrent Requests**: 5 default, 10 max

## Security

- **API Key Storage**: Environment variables only
- **HTTPS**: Recommended for production
- **Authentication**: Bearer token
- **Input Validation**: All endpoints
- **Error Handling**: No sensitive data in errors

## Support & Resources

### Documentation
- [Karakeep Official Docs](https://docs.karakeep.com)
- [Synapse Architecture](../../architecture/)
- [Neural Processing](../../architecture/neural-processing.md)
- [Knowledge Graph](../../architecture/knowledge-graph.md)

### Community
- GitHub Issues: Bug reports and features
- Slack: `#synapse-integrations`
- Email: support@synapse.dev

### Related Integrations
- Readest (reading library)
- Logseq (note-taking)
- Calibre (ebook library)
- Raindrop (bookmarks)

## Changelog

### v1.0.0 (2025-01-03)
- Initial release
- 6 selection strategies
- Quality scoring system
- Automated sync
- Comprehensive API
- Full documentation

## License

Part of Synapse Neural Network System
See main project LICENSE for details
