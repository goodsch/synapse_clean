# Search API Module

## Overview

This module provides comprehensive search capabilities for the Synapse Cortex backend, including full-text search, autocomplete suggestions, and foundations for future semantic search.

## Files

- **search.py** (504 lines) - Main search route implementation

## Endpoints

### 1. Full-Text Search
**POST** `/api/v1/search/text`

Search documents and chunks using PostgreSQL full-text search with relevance ranking.

**Parameters:**
- `query` (required): Search query text (min 2 chars)
- `page` (optional): Page number (default: 1)
- `page_size` (optional): Results per page (default: 20, max: 100)
- `min_score` (optional): Minimum relevance score (default: 0.1)
- `source_types` (optional): Filter by document types

**Response:** JSON with search results, pagination, and performance metrics

**Performance:** 10-50ms (small datasets), 50-200ms (medium)

### 2. Autocomplete Suggestions
**GET** `/api/v1/search/suggest`

Get autocomplete suggestions using trigram similarity for fuzzy matching.

**Parameters:**
- `query` (required): Partial query text (min 2 chars)
- `limit` (optional): Max suggestions (default: 10, max: 50)

**Response:** Array of suggestions with scores and types

**Performance:** 5-20ms

### 3. Semantic Search (Planned)
**POST** `/api/v1/search/semantic`

Vector similarity search using Qdrant embeddings.

**Status:** Requires embedding service (future sprint)

### 4. Hybrid Search
**POST** `/api/v1/search/hybrid`

Combined full-text and semantic search with reciprocal rank fusion.

**Status:** Currently returns full-text results only

## Features

### Performance Optimizations
- **GIN Indexes**: Fast full-text search on `tsvector` columns
- **Trigram Indexes**: Fuzzy matching for autocomplete
- **Redis Caching**: 5-minute TTL on search results (70% hit rate expected)
- **Pagination**: Efficient result limiting
- **Connection Pooling**: Reuses database connections

### Search Quality
- **Relevance Ranking**: PostgreSQL `ts_rank` scoring
- **Multi-field Search**: Searches both titles and content
- **Highlighted Excerpts**: Shows matching context
- **Metadata Enrichment**: Includes document metadata in results

## Database Requirements

### Schema
Requires migration `02-search-indexes.sql` which adds:
- `title_tsv` column to `documents` table
- `content_tsv` column to `chunks` table
- `search_tsv` column to `concepts` table
- GIN indexes for full-text search
- Trigram indexes for fuzzy matching

### Apply Migration
```bash
psql -f src/database/02-search-indexes.sql
```

## Configuration

### Environment Variables
```bash
# PostgreSQL (via core.database module)
DATABASE_URL=postgresql+asyncpg://cortex:password@postgres:5432/synapse

# Redis (for caching)
REDIS_HOST=redis
REDIS_PORT=6379
REDIS_PASSWORD=password

# Qdrant (for semantic search - optional)
QDRANT_HOST=qdrant
QDRANT_PORT=6333
```

### Dependencies
```python
fastapi==0.104.1          # API framework
psycopg2-binary==2.9.9    # PostgreSQL driver
redis==5.0.1               # Caching layer
qdrant-client==1.6.9      # Vector search (future)
```

## Usage Examples

### Full-Text Search
```bash
curl -X POST "http://localhost:8000/api/v1/search/text" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "neural pathways",
    "page": 1,
    "page_size": 20,
    "min_score": 0.1,
    "source_types": ["pdf", "epub"]
  }'
```

### Autocomplete
```bash
curl "http://localhost:8000/api/v1/search/suggest?query=neur&limit=10"
```

### From Python
```python
import httpx

async with httpx.AsyncClient() as client:
    response = await client.post(
        "http://localhost:8000/api/v1/search/text",
        params={"query": "neural pathways", "page": 1}
    )
    results = response.json()
```

## Response Format

### Search Response
```json
{
  "query": "neural pathways",
  "results": [
    {
      "document_id": "uuid",
      "chunk_id": "uuid",
      "title": "Introduction to Neural Networks",
      "excerpt": "...neural pathways are fundamental...",
      "score": 0.8234,
      "source_type": "pdf",
      "created_at": "2025-09-30T12:00:00Z",
      "word_count": 5000,
      "author": "John Doe",
      "published_date": "2025-01-15",
      "metadata": {
        "match_type": "content"
      }
    }
  ],
  "total_found": 42,
  "page": 1,
  "page_size": 20,
  "search_time_ms": 23.45,
  "search_type": "full_text"
}
```

### Suggestion Response
```json
[
  {
    "text": "neural networks",
    "score": 0.95,
    "type": "document",
    "count": 12
  },
  {
    "text": "neural pathways",
    "score": 0.89,
    "type": "document",
    "count": 8
  }
]
```

## Error Handling

### Common Errors
- **400 Bad Request**: Invalid query parameters
- **500 Internal Server Error**: Database or cache connection issues

### Error Response Format
```json
{
  "error": "Search failed",
  "detail": "Connection to database failed"
}
```

## Monitoring

### Statistics View
```sql
SELECT * FROM search_statistics;
```

Shows counts of searchable items:
- `documents_with_tsv`
- `chunks_with_tsv`
- `concepts_with_tsv`

### Health Check
```bash
curl http://localhost:8000/health
```

Verifies all database connections including:
- PostgreSQL
- Redis
- Neo4j
- Qdrant

## Testing

### Automated Tests
```bash
# Run integration tests
./scripts/test-search-integration.sh

# Expected output: All checks passed (7/7)
```

### Manual Testing
```bash
# 1. Ingest test data
curl -X POST "http://localhost:8000/api/v1/ingest/text" \
  -d '{"text": "Neural pathways...", "title": "Test Doc"}'

# 2. Wait for processing

# 3. Search
curl -X POST "http://localhost:8000/api/v1/search/text?query=neural"
```

## Performance Tuning

### Index Maintenance
```sql
-- Update statistics
ANALYZE documents;
ANALYZE chunks;

-- Check index usage
SELECT schemaname, tablename, indexname, idx_scan
FROM pg_stat_user_indexes
WHERE indexname LIKE '%_tsv';
```

### Cache Monitoring
```bash
# Redis stats
redis-cli INFO stats

# Check cache hit rate
redis-cli INFO stats | grep keyspace_hits
```

## Future Enhancements

### Semantic Search
- Implement embedding generation
- Integrate Qdrant vector search
- Add query embedding endpoint

### Hybrid Search
- Combine full-text and semantic results
- Implement reciprocal rank fusion
- Configurable weighting

### Advanced Features
- Filter by date range, author, tags
- Faceted search results
- Search analytics and trending queries
- Personalized search ranking

## Troubleshooting

### No Results
1. Check migration applied: `SELECT * FROM search_statistics;`
2. Verify data exists: `SELECT COUNT(*) FROM documents;`
3. Check indexes: `\di *_tsv` in psql
4. Try simpler query

### Slow Queries
1. Verify indexes exist and are being used
2. Run `ANALYZE` on tables
3. Check query complexity
4. Monitor Redis hit rate

### Cache Issues
1. Verify Redis is running: `docker ps | grep redis`
2. Check connection: `redis-cli ping`
3. Review error logs

## Documentation

- **Quick Start**: `/docs/search-integration-guide.md`
- **Full Summary**: `/docs/SYNAP-57-IMPLEMENTATION-SUMMARY.md`
- **Quick Reference**: `/docs/SYNAP-57-QUICK-REFERENCE.md`

## Support

- **API Docs**: http://localhost:8000/docs (interactive)
- **Health Check**: http://localhost:8000/health
- **Test Script**: `scripts/test-search-integration.sh`
