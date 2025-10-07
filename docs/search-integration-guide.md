# Search API Integration Guide - SYNAP-57

## Quick Start

The search API has been integrated into Cortex and is ready to use. Follow these steps to get started.

## 1. Apply Database Migration

**Run the following SQL migration to enable full-text search:**

```bash
# Connect to PostgreSQL
psql -h postgres -U cortex -d synapse

# Or using Docker
docker exec -i synapse-postgres psql -U cortex -d synapse < src/database/02-search-indexes.sql

# Or using environment variable
PGPASSWORD=cortex_secure_2024 psql -h localhost -p 5432 -U cortex -d synapse -f src/database/02-search-indexes.sql
```

**What this migration does:**
- Adds `tsvector` columns to `documents`, `chunks`, and `concepts` tables
- Creates GIN indexes for fast full-text search
- Adds trigram indexes for fuzzy/autocomplete search
- Creates helper functions for search operations
- Adds statistics view for monitoring

**Verification:**
```sql
-- Check if indexes were created
SELECT indexname FROM pg_indexes
WHERE schemaname = 'public'
AND (indexname LIKE '%_tsv' OR indexname LIKE '%_trgm');

-- Should return at least 6 indexes
```

## 2. Verify Dependencies

All required Python dependencies are already in `requirements.txt`:

```
✅ fastapi==0.104.1
✅ uvicorn[standard]==0.24.0
✅ psycopg2-binary==2.9.9
✅ redis==5.0.1
✅ qdrant-client==1.6.9
```

If you need to reinstall:
```bash
pip install -r requirements.txt
```

## 3. Environment Configuration

Ensure these environment variables are set (should already be configured):

```bash
# PostgreSQL
DATABASE_URL=postgresql+asyncpg://cortex:cortex_secure_2024@postgres:5432/synapse
# or
POSTGRES_HOST=postgres
POSTGRES_PORT=5432
POSTGRES_DB=synapse
POSTGRES_USER=cortex
DB_PASSWORD=cortex_secure_2024

# Redis (for caching)
REDIS_HOST=redis
REDIS_PORT=6379
REDIS_PASSWORD=redis_secure_2024

# Qdrant (for semantic search - optional)
QDRANT_HOST=qdrant
QDRANT_PORT=6333
```

## 4. Start the Cortex API

```bash
# From project root
cd src/cortex/api

# Start API server
python main.py

# Or with uvicorn directly
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

The API will be available at:
- **API**: http://localhost:8000
- **Docs**: http://localhost:8000/docs
- **Search endpoints**: http://localhost:8000/api/v1/search/*

## 5. API Endpoints

### Full-Text Search
```bash
curl -X POST "http://localhost:8000/api/v1/search/text" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "neural pathways",
    "page": 1,
    "page_size": 20,
    "min_score": 0.1
  }'
```

**Features:**
- Searches document titles and chunk content
- Uses PostgreSQL GIN indexes for speed
- Ranks results by relevance (ts_rank)
- Supports pagination and filtering
- Caches results in Redis for 5 minutes

### Autocomplete Suggestions
```bash
curl "http://localhost:8000/api/v1/search/suggest?query=neural&limit=10"
```

**Features:**
- Fuzzy matching using trigram similarity
- Suggests document titles and concepts
- Fast response with GIN indexes

### Semantic Search (Future)
```bash
curl -X POST "http://localhost:8000/api/v1/search/semantic" \
  -d '{"query": "how do neural pathways work", "min_score": 0.7}'
```

**Status:** Requires embedding service (planned for future sprint)

### Hybrid Search
```bash
curl -X POST "http://localhost:8000/api/v1/search/hybrid" \
  -d '{
    "query": "neural pathways",
    "text_weight": 0.5,
    "semantic_weight": 0.5
  }'
```

**Status:** Currently returns full-text results only until semantic search is implemented

## 6. Testing

### Quick Health Check
```bash
curl http://localhost:8000/health
```

Should return:
```json
{
  "postgres": {"status": "healthy"},
  "neo4j": {"status": "healthy"},
  "qdrant": {"status": "healthy"},
  "redis": {"status": "healthy"},
  "overall": "healthy"
}
```

### Test Full-Text Search
```bash
# First, ingest some test data
curl -X POST "http://localhost:8000/api/v1/ingest/text" \
  -H "Content-Type: application/json" \
  -d '{
    "text": "Neural pathways are fundamental to understanding how the brain processes information and forms memories.",
    "title": "Introduction to Neural Pathways",
    "metadata": {"author": "Test User"}
  }'

# Wait a few seconds for processing, then search
curl -X POST "http://localhost:8000/api/v1/search/text?query=neural&page=1&page_size=10"
```

### Verify Search Performance
```bash
# Check search statistics
psql -h localhost -U cortex -d synapse -c "SELECT * FROM search_statistics;"

# Should show counts of searchable items:
# - documents_with_tsv
# - chunks_with_tsv
# - concepts_with_tsv
```

## 7. Integration with NeuroGarden

To integrate search into the NeuroGarden frontend:

```javascript
// In NeuroGarden Vue components
import { cortexApi } from '@/services/cortex-api';

// Full-text search
const results = await cortexApi.search.fullText({
  query: "neural pathways",
  page: 1,
  pageSize: 20
});

// Autocomplete
const suggestions = await cortexApi.search.autocomplete({
  query: "neur",
  limit: 10
});
```

## Troubleshooting

### Migration Fails
**Issue:** "relation does not exist" or "column already exists"

**Solution:**
```bash
# Check current schema
psql -h localhost -U cortex -d synapse -c "\d documents"

# If tsvector columns already exist, migration is already applied
# If not, check migration file path and database connection
```

### Search Returns No Results
**Issue:** Search query returns empty results

**Checklist:**
1. ✓ Migration applied? Check with `SELECT * FROM search_statistics;`
2. ✓ Data ingested? Check with `SELECT COUNT(*) FROM documents;`
3. ✓ Indexes created? Check with `\di` in psql
4. ✓ Query syntax? Try simpler query like "test"

### Redis Connection Error
**Issue:** "Failed to cache results: Connection refused"

**Solution:**
```bash
# Check Redis is running
docker ps | grep redis

# If not running, start it
docker-compose up -d redis

# Verify connection
redis-cli -h localhost -p 6379 -a redis_secure_2024 ping
```

### Performance Issues
**Issue:** Search is slow

**Optimization checklist:**
1. ✓ GIN indexes created? (check with `\di *_tsv`)
2. ✓ PostgreSQL stats updated? Run `ANALYZE documents; ANALYZE chunks;`
3. ✓ Redis caching enabled? Check environment variables
4. ✓ Query too broad? Try more specific search terms

## Performance Characteristics

**Expected performance:**
- Full-text search: **10-50ms** for small datasets (<10K docs)
- Full-text search: **50-200ms** for medium datasets (10K-100K docs)
- Autocomplete: **5-20ms** (very fast with GIN indexes)
- Cache hit: **1-5ms** (Redis response time)

**Index sizes:**
- GIN indexes: ~30% of text column size
- Trigram indexes: ~50% of text column size
- Both are automatically maintained by PostgreSQL

## Next Steps

1. ✅ **Search API integrated** - Full-text search operational
2. ⏳ **Semantic search** - Requires embedding service (future sprint)
3. ⏳ **Hybrid search** - Combines both methods (future sprint)
4. ⏳ **Frontend integration** - Add search UI to NeuroGarden
5. ⏳ **Advanced features** - Filters, facets, suggestions

## Support

**Documentation:**
- API Docs: http://localhost:8000/docs
- Migration: `/src/database/02-search-indexes.sql`
- Source: `/src/cortex/api/routes/search.py`

**Issues:**
- Create Plane issue: SYNAP project
- Slack: #synapse-backend or #synapse-alerts
