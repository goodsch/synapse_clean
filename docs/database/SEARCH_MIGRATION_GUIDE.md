# Search Database Migration Guide - SYNAP-57

## Overview

This guide provides step-by-step instructions to apply the full-text search migration to the Synapse PostgreSQL database.

**What This Migration Does:**
- Adds tsvector columns for full-text search on documents, chunks, and concepts
- Creates GIN indexes for fast full-text and fuzzy search
- Adds helper functions for search with highlighting
- Creates composite indexes for common search patterns
- Provides search statistics view

**Safety:** This migration is fully idempotent - safe to run multiple times.

---

## Prerequisites

1. **PostgreSQL Container Running**
   ```bash
   docker ps | grep postgres
   # Should show: synapse-postgres (Up, healthy)
   ```

2. **Base Schema Applied**
   - The migration requires `src/database/01-schema.sql` to be applied first
   - Verify tables exist: `documents`, `chunks`, `concepts`

---

## Quick Start (Recommended)

### Option 1: Apply via Docker (Easiest)

```bash
# Apply the search migration
docker exec -i synapse-postgres psql -U cortex -d synapse < src/database/02-search-indexes.sql

# Verify it worked
docker exec -i synapse-postgres psql -U cortex -d synapse -c "SELECT * FROM search_statistics;"
```

### Option 2: Apply via psql (If psql installed locally)

```bash
# Connect and apply
psql -h localhost -p 5432 -U cortex -d synapse -f src/database/02-search-indexes.sql

# Verify
psql -h localhost -p 5432 -U cortex -d synapse -c "SELECT * FROM search_statistics;"
```

---

## Detailed Step-by-Step Guide

### Step 1: Verify Database Connection

```bash
# Test connection to PostgreSQL
docker exec -i synapse-postgres psql -U cortex -d synapse -c "SELECT version();"
```

**Expected Output:**
```
                                                 version
---------------------------------------------------------------------------------------------------------
 PostgreSQL 15.x on x86_64-pc-linux-musl, compiled by gcc (Alpine x.x.x) x.x.x, 64-bit
```

**If Connection Fails:**
- Check container is running: `docker ps | grep postgres`
- Check credentials in `.env` or `docker-compose.yml`
- Default: User=`cortex`, Password=`cortex`, DB=`synapse`

---

### Step 2: Verify Base Schema Exists

```bash
# Check that required tables exist
docker exec -i synapse-postgres psql -U cortex -d synapse -c "\dt"
```

**Expected Tables:**
- `documents`
- `chunks`
- `concepts`
- `relationships`
- `pathways`

**If Tables Missing:**
```bash
# Apply base schema first
docker exec -i synapse-postgres psql -U cortex -d synapse < src/database/01-schema.sql
```

---

### Step 3: Apply Search Migration

```bash
# Apply the migration (safe to run multiple times)
docker exec -i synapse-postgres psql -U cortex -d synapse < src/database/02-search-indexes.sql
```

**Expected Output:**
```
CREATE EXTENSION
CREATE EXTENSION
ALTER TABLE
COMMENT
ALTER TABLE
COMMENT
ALTER TABLE
COMMENT
CREATE INDEX
COMMENT
CREATE INDEX
COMMENT
CREATE INDEX
COMMENT
...
NOTICE:  Search indexes created successfully: 9 indexes
CREATE FUNCTION
COMMENT
CREATE FUNCTION
COMMENT
CREATE FUNCTION
COMMENT
CREATE VIEW
COMMENT
DO
```

**Key Success Indicators:**
- `NOTICE: Search indexes created successfully` message
- No ERROR messages
- All CREATE statements succeed

---

### Step 4: Verify Migration Success

#### 4.1 Check Search Statistics

```bash
docker exec -i synapse-postgres psql -U cortex -d synapse -c "SELECT * FROM search_statistics;"
```

**Expected Output:**
```
       metric        | count
--------------------+-------
 documents_with_tsv |     0
 chunks_with_tsv    |     0
 concepts_with_tsv  |     0
(3 rows)
```

(Counts will be 0 if no data, but view should exist)

#### 4.2 Verify Indexes Created

```bash
docker exec -i synapse-postgres psql -U cortex -d synapse -c "
SELECT
    indexname,
    tablename,
    indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND (indexname LIKE '%_tsv' OR indexname LIKE '%_trgm')
ORDER BY tablename, indexname;
"
```

**Expected Indexes:**
- `idx_documents_title_tsv` on `documents`
- `idx_documents_title_trgm` on `documents`
- `idx_chunks_content_tsv` on `chunks`
- `idx_chunks_content_trgm` on `chunks`
- `idx_concepts_search_tsv` on `concepts`
- `idx_concepts_name_trgm` on `concepts`

#### 4.3 Verify tsvector Columns

```bash
docker exec -i synapse-postgres psql -U cortex -d synapse -c "
SELECT
    table_name,
    column_name,
    data_type
FROM information_schema.columns
WHERE column_name LIKE '%_tsv'
ORDER BY table_name, column_name;
"
```

**Expected Columns:**
- `documents.title_tsv` (tsvector)
- `chunks.content_tsv` (tsvector)
- `concepts.search_tsv` (tsvector)

#### 4.4 Verify Helper Functions

```bash
docker exec -i synapse-postgres psql -U cortex -d synapse -c "
SELECT
    proname,
    pg_get_function_identity_arguments(oid) as arguments
FROM pg_proc
WHERE proname LIKE 'search_%'
ORDER BY proname;
"
```

**Expected Functions:**
- `search_documents_with_highlight(text, integer)`
- `search_chunks_with_context(text, integer, real)`
- `search_all_content(text, integer)`

---

### Step 5: Test Search Functionality

#### 5.1 Test Document Search (with sample data)

```bash
docker exec -i synapse-postgres psql -U cortex -d synapse -c "
-- Insert test document
INSERT INTO documents (id, title, source_type, status)
VALUES (gen_random_uuid(), 'Neural Networks in Machine Learning', 'pdf', 'processed');

-- Test search
SELECT * FROM search_documents_with_highlight('neural');
"
```

#### 5.2 Test Chunk Search (if you have chunks)

```bash
docker exec -i synapse-postgres psql -U cortex -d synapse -c "
SELECT * FROM search_chunks_with_context('learning', 5);
"
```

#### 5.3 Test Combined Search

```bash
docker exec -i synapse-postgres psql -U cortex -d synapse -c "
SELECT * FROM search_all_content('machine', 10);
"
```

---

## Verification Checklist

Use this checklist to confirm successful migration:

- [ ] PostgreSQL container is running and healthy
- [ ] Base schema (01-schema.sql) is applied
- [ ] Search migration (02-search-indexes.sql) applied without errors
- [ ] `search_statistics` view returns results (even if counts are 0)
- [ ] At least 6 search indexes created (_tsv and _trgm)
- [ ] All 3 tsvector columns exist (title_tsv, content_tsv, search_tsv)
- [ ] All 3 helper functions exist (search_documents_*, search_chunks_*, search_all_*)
- [ ] Test searches execute without errors

---

## Troubleshooting

### Issue: "ERROR: relation does not exist"

**Cause:** Base schema not applied

**Fix:**
```bash
docker exec -i synapse-postgres psql -U cortex -d synapse < src/database/01-schema.sql
```

### Issue: "ERROR: extension does not exist"

**Cause:** PostgreSQL extensions not available

**Fix:**
```bash
# Install extensions manually
docker exec -i synapse-postgres psql -U cortex -d synapse -c "
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS btree_gin;
"
```

### Issue: "ERROR: permission denied"

**Cause:** Wrong database user or insufficient privileges

**Fix:**
```bash
# Use postgres superuser
docker exec -i synapse-postgres psql -U postgres -d synapse < src/database/02-search-indexes.sql
```

### Issue: "WARNING: Search index creation incomplete"

**Cause:** Partial migration failure

**Fix:**
```bash
# Check which indexes failed
docker exec -i synapse-postgres psql -U cortex -d synapse -c "
SELECT indexname FROM pg_indexes WHERE schemaname = 'public' AND (indexname LIKE '%_tsv' OR indexname LIKE '%_trgm');
"

# Re-run migration (safe - it's idempotent)
docker exec -i synapse-postgres psql -U cortex -d synapse < src/database/02-search-indexes.sql
```

### Issue: Migration runs but no indexes appear

**Check index status:**
```bash
docker exec -i synapse-postgres psql -U cortex -d synapse -c "
SELECT schemaname, tablename, indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'public'
ORDER BY tablename, indexname;
"
```

---

## Rollback (If Needed)

If you need to remove the search features:

```bash
# Remove search migration changes
docker exec -i synapse-postgres psql -U cortex -d synapse << 'EOF'
-- Drop helper functions
DROP FUNCTION IF EXISTS search_documents_with_highlight(TEXT, INTEGER);
DROP FUNCTION IF EXISTS search_chunks_with_context(TEXT, INTEGER, REAL);
DROP FUNCTION IF EXISTS search_all_content(TEXT, INTEGER);

-- Drop view
DROP VIEW IF EXISTS search_statistics;

-- Drop indexes
DROP INDEX IF EXISTS idx_documents_title_tsv;
DROP INDEX IF EXISTS idx_documents_title_trgm;
DROP INDEX IF EXISTS idx_chunks_content_tsv;
DROP INDEX IF EXISTS idx_chunks_content_trgm;
DROP INDEX IF EXISTS idx_concepts_search_tsv;
DROP INDEX IF EXISTS idx_concepts_name_trgm;
DROP INDEX IF EXISTS idx_documents_search_filtered;
DROP INDEX IF EXISTS idx_chunks_search_with_doc;

-- Drop tsvector columns
ALTER TABLE documents DROP COLUMN IF EXISTS title_tsv;
ALTER TABLE chunks DROP COLUMN IF EXISTS content_tsv;
ALTER TABLE concepts DROP COLUMN IF EXISTS search_tsv;

-- Optionally drop extensions (be careful - other features might use these)
-- DROP EXTENSION IF EXISTS pg_trgm;
-- DROP EXTENSION IF EXISTS btree_gin;
EOF
```

---

## Performance Notes

### Index Building
- **Small databases (<10k documents)**: Instant
- **Medium databases (10k-100k)**: 1-5 minutes
- **Large databases (>100k)**: 10-30 minutes

The migration will continue working in background. Check progress:
```bash
docker exec -i synapse-postgres psql -U cortex -d synapse -c "
SELECT
    phase,
    blocks_done,
    blocks_total,
    ROUND(100.0 * blocks_done / NULLIF(blocks_total, 0), 2) as percent_done
FROM pg_stat_progress_create_index;
"
```

### Storage Impact
- **tsvector columns**: ~10-20% of text size
- **GIN indexes**: ~50-100% of tsvector size
- **Example**: 1GB of text → ~100-200MB additional storage

---

## Next Steps

After successful migration:

1. **Update API** - Add search endpoints in `src/api/routes/search.js`
2. **Update UI** - Integrate search in NeuroGarden
3. **Monitor Performance** - Use `EXPLAIN ANALYZE` to verify index usage
4. **Populate Data** - If database is empty, ingest documents
5. **Test Thoroughly** - Run comprehensive search tests

---

## Quick Reference Commands

```bash
# Apply migration
docker exec -i synapse-postgres psql -U cortex -d synapse < src/database/02-search-indexes.sql

# Verify success
docker exec -i synapse-postgres psql -U cortex -d synapse -c "SELECT * FROM search_statistics;"

# Test search
docker exec -i synapse-postgres psql -U cortex -d synapse -c "SELECT * FROM search_all_content('test', 10);"

# Check indexes
docker exec -i synapse-postgres psql -U cortex -d synapse -c "\di"

# Check functions
docker exec -i synapse-postgres psql -U cortex -d synapse -c "\df search_*"
```

---

## Support

**Created for:** SYNAP-57 - Search Database Schema
**Migration File:** `src/database/02-search-indexes.sql`
**Database:** PostgreSQL 15+ with pg_trgm and btree_gin extensions

For issues, check:
1. Container logs: `docker logs synapse-postgres`
2. Query logs: Enable in PostgreSQL config
3. Database connectivity: Verify network and credentials
