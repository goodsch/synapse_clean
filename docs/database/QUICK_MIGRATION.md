# Quick Migration Reference - SYNAP-57

## TL;DR - Copy & Paste This

```bash
# One-command application (recommended)
./scripts/apply-search-migration.sh

# Or manually
docker exec -i synapse-postgres psql -U cortex -d synapse < src/database/02-search-indexes.sql

# Verify it worked
./scripts/verify-search-migration.sh
```

---

## What Gets Created

✅ **3 tsvector columns** for full-text search
- `documents.title_tsv`
- `chunks.content_tsv`
- `concepts.search_tsv`

✅ **9+ indexes** for fast search
- GIN indexes on tsvector columns
- Trigram indexes for fuzzy search
- Composite indexes for filtered queries

✅ **3 helper functions** for search queries
- `search_documents_with_highlight(query, limit)`
- `search_chunks_with_context(query, limit, min_rank)`
- `search_all_content(query, limit)`

✅ **1 statistics view**
- `search_statistics` - Track searchable content

---

## Verify Success

```bash
# Check statistics
docker exec -i synapse-postgres psql -U cortex -d synapse -c "
SELECT * FROM search_statistics;
"

# Test search
docker exec -i synapse-postgres psql -U cortex -d synapse -c "
SELECT * FROM search_all_content('test', 5);
"

# List indexes
docker exec -i synapse-postgres psql -U cortex -d synapse -c "
SELECT indexname, tablename FROM pg_indexes
WHERE indexname LIKE '%_tsv' OR indexname LIKE '%_trgm'
ORDER BY tablename, indexname;
"
```

---

## If Something Goes Wrong

```bash
# Check container
docker ps | grep postgres

# Check base schema exists
docker exec -i synapse-postgres psql -U cortex -d synapse -c "\dt"

# Apply base schema if missing
docker exec -i synapse-postgres psql -U cortex -d synapse < src/database/01-schema.sql

# Re-run migration (safe - it's idempotent)
docker exec -i synapse-postgres psql -U cortex -d synapse < src/database/02-search-indexes.sql
```

---

## Rollback (If Needed)

```bash
docker exec -i synapse-postgres psql -U cortex -d synapse << 'EOF'
DROP FUNCTION IF EXISTS search_documents_with_highlight(TEXT, INTEGER);
DROP FUNCTION IF EXISTS search_chunks_with_context(TEXT, INTEGER, REAL);
DROP FUNCTION IF EXISTS search_all_content(TEXT, INTEGER);
DROP VIEW IF EXISTS search_statistics;
DROP INDEX IF EXISTS idx_documents_title_tsv;
DROP INDEX IF EXISTS idx_chunks_content_tsv;
DROP INDEX IF EXISTS idx_concepts_search_tsv;
ALTER TABLE documents DROP COLUMN IF EXISTS title_tsv;
ALTER TABLE chunks DROP COLUMN IF EXISTS content_tsv;
ALTER TABLE concepts DROP COLUMN IF EXISTS search_tsv;
EOF
```

---

## Full Documentation

For complete details, troubleshooting, and usage examples:
- `docs/database/SEARCH_MIGRATION_GUIDE.md` - Complete guide
- `src/database/README.md` - Migration overview
- `src/database/02-search-indexes.sql` - Migration source
