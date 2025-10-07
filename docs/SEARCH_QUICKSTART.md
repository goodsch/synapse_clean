# Search Quick Start Guide

Get search working in 5 minutes. Zero configuration needed if you followed the main setup.

## Prerequisites

Already running:
- ✅ PostgreSQL (with database created)
- ✅ Backend API server (port 8080)
- ✅ NeuroGarden UI (port 5173)

## Setup (3 Steps)

### 1. Apply Database Migration

The search indexes and functions are already defined. Apply them:

```bash
# From project root
cd /home/chris/dev/projects/claude/synapse

# Apply search migration
psql -d synapse -f src/database/02-search-indexes.sql
```

**Expected output:**
```
CREATE EXTENSION
ALTER TABLE
CREATE INDEX
CREATE FUNCTION
...
NOTICE: Search indexes created successfully: 6 indexes
```

### 2. Verify Search is Working

Test the database functions directly:

```bash
# Quick test
psql -d synapse -c "SELECT * FROM search_statistics;"
```

**Expected output:**
```
        metric         | count
-----------------------+-------
 documents_with_tsv    |     3
 chunks_with_tsv       |    45
 concepts_with_tsv     |     8
```

If you see counts > 0, search is ready! If all zeros, you need to upload some content first.

### 3. Use Search in the UI

```bash
# Open browser
open http://localhost:5173/search

# Or from NeuroGarden, click "Search" in navigation
```

Try searching for any text from your uploaded documents.

## Testing

### Test with Sample Data

If you have no content yet:

```bash
# Upload a test document via UI
# Go to http://localhost:5173/upload
# Upload any .txt, .md, or .epub file
# Wait for processing to complete (~5-10 seconds)
# Then try searching
```

### Test API Directly

```bash
# Full-text search
curl -X POST http://localhost:8080/api/v1/search/text \
  -H "Content-Type: application/json" \
  -d '{"query": "neural", "page": 1, "limit": 10}'
```

**Expected response:**
```json
{
  "query": "neural",
  "results": [
    {
      "result_type": "chunk",
      "document_id": "abc-123",
      "title": "Neural Networks Intro",
      "excerpt": "<b>Neural</b> networks are computational models...",
      "rank": 0.92,
      "created_at": "2025-09-30T10:00:00Z"
    }
  ],
  "total_found": 5,
  "page": 1,
  "page_size": 10,
  "search_type": "full_text"
}
```

## How It Works

### What's Implemented

1. **Full-text search** - Fast PostgreSQL text search with ranking
2. **Search highlighting** - Matched terms are highlighted in results
3. **Filters** - Filter by document type, date range, tags
4. **Pagination** - 20 results per page by default
5. **Search history** - Last 10 searches saved locally

### Database Functions

Three helper functions are available:

```sql
-- Search documents only
SELECT * FROM search_documents_with_highlight('machine learning', 20);

-- Search chunks (content) only
SELECT * FROM search_chunks_with_context('neural networks', 20);

-- Search everything (documents + chunks)
SELECT * FROM search_all_content('artificial intelligence', 20);
```

### Frontend Components

- `SearchView.vue` - Main search page at `/search`
- `SearchBar.vue` - Search input with autocomplete
- `SearchResults.vue` - Results display with pagination
- `SearchFilters.vue` - Filter sidebar

### API Endpoints

```
POST /api/v1/search/text
  - Full-text search across documents and chunks
  - Params: { query, page, limit, filters }
```

## Troubleshooting

### No results found

**Problem**: Search returns empty results

**Solutions**:
1. Upload some content first (go to `/upload`)
2. Check if documents are processed:
   ```sql
   SELECT id, title, status FROM documents;
   ```
3. Verify search indexes exist:
   ```sql
   SELECT * FROM pg_indexes WHERE tablename = 'documents' AND indexname LIKE '%tsv';
   ```

### API error: "Cannot POST /api/v1/search/text"

**Problem**: Backend route not found

**Solutions**:
1. Check backend is running: `curl http://localhost:8080/health`
2. Verify API base URL in UI:
   ```bash
   # Check NeuroGarden config
   cat src/neurogarden/.env.development
   # Should have: VITE_API_BASE_URL=http://localhost:8080
   ```
3. Restart backend server

### Search is slow (>2 seconds)

**Problem**: Search takes too long

**Solutions**:
1. Verify indexes are created:
   ```sql
   \d documents  -- Should show idx_documents_title_tsv
   \d chunks     -- Should show idx_chunks_content_tsv
   ```
2. Run `ANALYZE` to update statistics:
   ```sql
   ANALYZE documents;
   ANALYZE chunks;
   ```
3. Check database load:
   ```sql
   SELECT * FROM pg_stat_activity WHERE state = 'active';
   ```

### PostgreSQL extension error

**Problem**: `ERROR: extension "pg_trgm" does not exist`

**Solution**:
```bash
# Install PostgreSQL contrib package
sudo apt-get install postgresql-contrib  # Ubuntu/Debian
brew install postgresql@15               # macOS

# Connect as superuser
psql -d synapse -U postgres
CREATE EXTENSION pg_trgm;
CREATE EXTENSION btree_gin;
```

### Frontend console errors

**Problem**: "searchContent is not a function"

**Solution**:
```bash
# Restart NeuroGarden dev server
cd src/neurogarden
npm run dev
```

## Configuration (Optional)

### Change Results Per Page

Edit `src/neurogarden/src/stores/search.js`:

```javascript
const pagination = ref({
  currentPage: 1,
  perPage: 20,  // ← Change this (10, 20, 50)
  totalResults: 0
})
```

### Enable Redis Caching

For production, add Redis caching to the search route:

```javascript
// In backend search route
const redis = require('redis');
const client = redis.createClient({ url: 'redis://localhost:6379' });

// Cache search results for 5 minutes
const cacheKey = `search:${query}:${page}`;
const cached = await client.get(cacheKey);
if (cached) return JSON.parse(cached);

// ... perform search ...

await client.setEx(cacheKey, 300, JSON.stringify(results));
```

### Customize Search Ranking

Edit database function in `src/database/02-search-indexes.sql`:

```sql
-- Change ranking weights
ts_rank(
  '{0.1, 0.2, 0.4, 1.0}',  -- Weights: D-label, C-label, B-label, A-label
  title_tsv,
  query
)
```

## What's Not Yet Implemented

For personal use, these are future enhancements:

- ❌ **Semantic search** - Vector similarity search (requires Qdrant integration)
- ❌ **Autocomplete** - Search suggestions as you type
- ❌ **Advanced filters** - Filter by pathway count, activation level
- ❌ **Search analytics** - Track popular queries
- ❌ **Saved searches** - Save and reuse complex queries

These can be added later if needed. Full-text search covers 90% of use cases.

## Performance Expectations

For typical personal use (< 1000 documents):

- **Search response time**: < 200ms
- **Index size**: ~20% of total text size
- **Concurrent searches**: 10+ simultaneous users
- **Results per page**: 20 (configurable)

## Quick Reference Commands

```bash
# Apply migration
psql -d synapse -f src/database/02-search-indexes.sql

# Test search function
psql -d synapse -c "SELECT * FROM search_all_content('test', 5);"

# Check index usage
psql -d synapse -c "SELECT * FROM pg_stat_user_indexes WHERE indexrelname LIKE '%tsv%';"

# View search statistics
psql -d synapse -c "SELECT * FROM search_statistics;"

# Test API endpoint
curl -X POST http://localhost:8080/api/v1/search/text \
  -H "Content-Type: application/json" \
  -d '{"query": "test", "page": 1, "limit": 10}'
```

## Next Steps

Once search is working:

1. **Upload more content** - Go to `/upload` and add documents
2. **Try filters** - Use the sidebar to filter by type, date, tags
3. **Check performance** - Monitor search response times
4. **Add semantic search** - Integrate Qdrant for vector similarity (optional)

## Support

If you encounter issues:

1. Check backend logs: `pm2 logs` or server console
2. Check browser console for frontend errors
3. Verify database connection: `psql -d synapse -c '\dt'`
4. Test with simple query first: `SELECT * FROM documents LIMIT 1;`

---

**That's it!** Search should now be working. Try searching for any text from your uploaded documents.

**Quick test**: Upload a .txt file with the word "neural", then search for "neural" - you should see results with highlighting.
