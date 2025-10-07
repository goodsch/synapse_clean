# Database Migrations

This directory contains SQL migration files for the Synapse database schema.

## Migration Files

### 01-schema.sql
**Base schema** - Creates all core tables, relationships, and initial indexes.
- Documents, chunks, concepts, relationships, pathways tables
- Enum types for document types, relationship types
- Basic indexes for performance
- Triggers for updated_at timestamps

### 02-search-indexes.sql
**Search optimization** (SYNAP-57) - Adds full-text search capabilities.
- tsvector columns for documents, chunks, concepts
- GIN indexes for fast full-text search
- Trigram indexes for fuzzy search
- Helper functions for search with highlighting
- Composite indexes for filtered searches
- Search statistics view

## Quick Start

### Apply All Migrations

```bash
# Method 1: Use the quick-apply script (recommended)
./scripts/apply-search-migration.sh

# Method 2: Apply manually via Docker
docker exec -i synapse-postgres psql -U cortex -d synapse < src/database/01-schema.sql
docker exec -i synapse-postgres psql -U cortex -d synapse < src/database/02-search-indexes.sql

# Method 3: Apply via psql (if installed locally)
psql -h localhost -p 5432 -U cortex -d synapse -f src/database/01-schema.sql
psql -h localhost -p 5432 -U cortex -d synapse -f src/database/02-search-indexes.sql
```

### Verify Migrations

```bash
# Run verification script
./scripts/verify-search-migration.sh

# Or manually check
docker exec -i synapse-postgres psql -U cortex -d synapse -c "SELECT * FROM search_statistics;"
```

## Migration Order

**IMPORTANT**: Migrations must be applied in order:
1. `01-schema.sql` - Base tables and relationships
2. `02-search-indexes.sql` - Search features (depends on base schema)

## Idempotency

All migrations are idempotent and safe to run multiple times:
- `CREATE TABLE IF NOT EXISTS`
- `CREATE INDEX IF NOT EXISTS`
- `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`
- `CREATE OR REPLACE FUNCTION`

## Documentation

For detailed migration guides, see:
- `docs/database/SEARCH_MIGRATION_GUIDE.md` - Comprehensive search migration guide
- `docs/database/schema-reference.md` - Database schema documentation (if exists)

## Database Connection Details

**Docker Environment:**
- Container: `synapse-postgres`
- User: `cortex`
- Password: `cortex` (development) / see `.env` (production)
- Database: `synapse`
- Port: `5432`

**Connection String:**
```
postgresql://cortex:cortex@localhost:5432/synapse
```

## Troubleshooting

### Migration Fails

```bash
# Check container status
docker ps | grep postgres

# Check logs
docker logs synapse-postgres

# Test connection
docker exec -i synapse-postgres psql -U cortex -d synapse -c "SELECT version();"
```

### Rollback Search Migration

```bash
# See SEARCH_MIGRATION_GUIDE.md for rollback SQL
# Or manually drop indexes and columns
docker exec -i synapse-postgres psql -U cortex -d synapse -c "
DROP INDEX IF EXISTS idx_documents_title_tsv CASCADE;
ALTER TABLE documents DROP COLUMN IF EXISTS title_tsv;
"
```

## Performance Notes

### Index Building Times
- Small database (<10k docs): Instant
- Medium (10k-100k): 1-5 minutes
- Large (>100k): 10-30 minutes

### Storage Impact
- tsvector columns: ~10-20% of text size
- GIN indexes: ~50-100% of tsvector size

## Next Steps

After applying migrations:
1. Verify with `./scripts/verify-search-migration.sh`
2. Ingest sample documents to test search
3. Integrate search API in application
4. Monitor performance and optimize as needed

## Support

For issues:
1. Check verification script output
2. Review migration guide: `docs/database/SEARCH_MIGRATION_GUIDE.md`
3. Check container logs: `docker logs synapse-postgres`
4. Verify base schema is applied first
