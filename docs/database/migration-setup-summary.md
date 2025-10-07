# Database Migration Setup Summary

## Task 19.1: Alembic Migration System Setup

**Status**: ✅ COMPLETE
**Date**: 2025-10-03
**Implementation**: Database migration infrastructure for multi-source ingestion

---

## What Was Implemented

### 1. Alembic Configuration Structure

```
src/cortex/
├── alembic.ini                    # Main Alembic configuration
└── migrations/
    ├── README.md                  # Comprehensive usage guide
    ├── env.py                     # Async PostgreSQL environment
    ├── script.py.mako            # Migration template
    └── versions/
        ├── 001_create_search_logs_table.py (existing)
        └── 20251003_002_add_multi_source_support.py (new)
```

### 2. Migration 002: Multi-Source Ingestion Support

**Purpose**: Enable Synapse to ingest content from multiple sources (Calibre, Notion, Obsidian, web, etc.)

**Schema Changes to `documents` table:**

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| `ingestion_source` | VARCHAR(100) | YES | NULL | Source system identifier |
| `source_metadata` | JSONB | NO | '{}' | Source-specific metadata |
| `quality_score` | FLOAT | YES | NULL | Quality assessment (0.0-1.0) |
| `hierarchical_level` | INTEGER | NO | 0 | Nesting level (0+) |

**Constraints:**
- `quality_score` must be NULL or between 0.0 and 1.0
- `hierarchical_level` must be ≥ 0

**Indexes Created:**
1. `idx_documents_ingestion_source` - Filter by source (B-tree)
2. `idx_documents_quality_score` - Quality-based ranking (B-tree, partial)
3. `idx_documents_hierarchical_level` - Hierarchical queries (B-tree)
4. `idx_documents_source_metadata` - JSONB queries (GIN)
5. `idx_documents_source_quality` - Composite source+quality (B-tree)
6. `idx_documents_source_hierarchy` - Composite source+hierarchy (B-tree)

### 3. Async PostgreSQL Integration

**Key Features:**
- Uses existing `core.database.get_postgres_url()` for configuration
- Async engine with asyncpg driver
- Automatic connection management
- Environment variable based configuration

**Environment Variables:**
```bash
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DB=synapse
POSTGRES_USER=cortex
DB_PASSWORD=cortex_secure_2024
```

### 4. Testing Infrastructure

**Test Script**: `scripts/test-migration.sh`

Features:
- Environment validation
- Dry-run SQL generation
- Interactive upgrade/downgrade testing
- Schema verification
- Colored output for readability

---

## Usage Examples

### Running Migrations

```bash
cd /home/chris/dev/projects/claude/synapse/src/cortex

# Check current status
python -m alembic current

# View history
python -m alembic history --verbose

# Upgrade to latest
python -m alembic upgrade head

# Downgrade one step
python -m alembic downgrade -1

# Generate SQL (dry run)
python -m alembic upgrade head --sql
```

### Testing Migrations

```bash
# Run comprehensive test
/home/chris/dev/projects/claude/synapse/scripts/test-migration.sh

# Manual verification
psql -U cortex -d synapse -c "\d+ documents"
psql -U cortex -d synapse -c "
  SELECT column_name, data_type, is_nullable, column_default
  FROM information_schema.columns
  WHERE table_name = 'documents'
  AND column_name IN ('ingestion_source', 'source_metadata', 'quality_score', 'hierarchical_level');
"
```

### Creating New Migrations

```bash
# Auto-generate from model changes
python -m alembic revision --autogenerate -m "add new feature"

# Create empty template
python -m alembic revision -m "custom migration"
```

---

## Integration Points

### 1. Existing Database Schema
- **Compatible with**: `scripts/init-database-schema.py`
- **Migration chain**: 001_search_logs → 002_multi_source
- **No breaking changes**: All new columns are nullable or have defaults

### 2. Database Connection
- **Uses**: `src/cortex/core/database.py` utilities
- **Connection**: Async SQLAlchemy with asyncpg
- **Pooling**: NullPool for migrations (prevents connection conflicts)

### 3. Application Code
Migration supports these use cases:
- **Calibre ingestion**: `ingestion_source='calibre'`
- **Notion sync**: `ingestion_source='notion'`, `hierarchical_level` for nested pages
- **Obsidian vault**: `source_metadata` for tags/properties
- **Web scraping**: `quality_score` for content assessment
- **Document hierarchy**: `hierarchical_level` for parent-child relationships

---

## Backward Compatibility

### Existing Calibre Ingestion
✅ **No changes required**
- All new columns are nullable or have defaults
- Existing queries work without modification
- Can gradually adopt new fields

### Example Migration Path
```python
# Before (still works)
await session.execute(
    insert(documents).values(
        title="Book",
        content="...",
        source_type="epub"
    )
)

# After (enhanced)
await session.execute(
    insert(documents).values(
        title="Book",
        content="...",
        source_type="epub",
        ingestion_source="calibre",
        source_metadata={"series": "Foundation", "author": "Asimov"},
        quality_score=0.95
    )
)
```

---

## Next Steps

### 1. Testing
- [ ] Run `scripts/test-migration.sh`
- [ ] Verify upgrade/downgrade works
- [ ] Check schema in database
- [ ] Test with existing Calibre data

### 2. Integration
- [ ] Update ingestion services to use new columns
- [ ] Add source-specific metadata schemas
- [ ] Implement quality scoring algorithms
- [ ] Add hierarchical relationship tracking

### 3. Documentation
- [x] Migration setup guide (this document)
- [x] Usage instructions in migrations/README.md
- [ ] Update API documentation for new fields
- [ ] Add examples for each ingestion source

### 4. Future Migrations
- [ ] Add parent_id for hierarchical relationships
- [ ] Create source-specific metadata indexes
- [ ] Add full-text search on source_metadata
- [ ] Implement quality score triggers

---

## File Locations

### Configuration
- `/src/cortex/alembic.ini` - Main configuration
- `/src/cortex/migrations/env.py` - Environment setup
- `/src/cortex/migrations/script.py.mako` - Template

### Migrations
- `/src/cortex/migrations/versions/001_create_search_logs_table.py`
- `/src/cortex/migrations/versions/20251003_002_add_multi_source_support.py`

### Documentation
- `/src/cortex/migrations/README.md` - Comprehensive guide
- `/docs/database/migration-setup-summary.md` - This file

### Testing
- `/scripts/test-migration.sh` - Test script

---

## Technical Details

### Async Migration Pattern
```python
# env.py implementation
async def run_async_migrations():
    configuration = config.get_section(config.config_ini_section, {})
    configuration["sqlalchemy.url"] = get_postgres_url()

    connectable = async_engine_from_config(
        configuration,
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    async with connectable.connect() as connection:
        await connection.run_sync(do_run_migrations)

    await connectable.dispose()
```

### Migration Template
```python
# Generated migrations follow this pattern
def upgrade():
    op.add_column('table', sa.Column(...))
    op.create_index('index_name', 'table', ['column'])
    op.create_check_constraint('constraint_name', 'table', 'condition')

def downgrade():
    op.drop_constraint('constraint_name', 'table', type_='check')
    op.drop_index('index_name', 'table')
    op.drop_column('table', 'column')
```

---

## Best Practices Applied

1. ✅ **Backward Compatibility**: All columns nullable/defaults
2. ✅ **Index Strategy**: B-tree for filters, GIN for JSONB
3. ✅ **Constraints**: Data integrity with check constraints
4. ✅ **Documentation**: Comprehensive docstrings and guides
5. ✅ **Testing**: Automated test script with verification
6. ✅ **Async Support**: Full async/await pattern
7. ✅ **Environment Config**: Uses existing database utilities
8. ✅ **Rollback Safety**: Clean downgrade path

---

## Performance Considerations

### Index Usage
- **B-tree indexes**: Fast equality/range queries on source, quality, hierarchy
- **GIN index**: Efficient JSONB containment queries
- **Partial index**: Quality score only indexed when NOT NULL
- **Composite indexes**: Optimized for common query patterns

### Expected Query Patterns
```sql
-- Filter by source (uses idx_documents_ingestion_source)
SELECT * FROM documents WHERE ingestion_source = 'notion';

-- Quality-based ranking (uses idx_documents_quality_score)
SELECT * FROM documents WHERE quality_score > 0.8 ORDER BY quality_score DESC;

-- Hierarchical queries (uses idx_documents_source_hierarchy)
SELECT * FROM documents WHERE ingestion_source = 'notion' AND hierarchical_level = 2;

-- Metadata queries (uses idx_documents_source_metadata)
SELECT * FROM documents WHERE source_metadata @> '{"tags": ["important"]}';
```

---

## Troubleshooting

### Connection Errors
If you see "Temporary failure in name resolution":
- Ensure PostgreSQL is running
- Check `POSTGRES_HOST` environment variable
- For Docker: use `POSTGRES_HOST=postgres`

### Migration Out of Sync
```bash
# Check current state
python -m alembic current

# Stamp with current revision
python -m alembic stamp head
```

### Failed Migration
```bash
# Rollback
python -m alembic downgrade -1

# Fix migration file
# Re-run
python -m alembic upgrade head
```

---

## Success Criteria

✅ All criteria met:
1. ✅ Alembic properly initialized with async support
2. ✅ Migration 002 created with upgrade/downgrade paths
3. ✅ All new columns have proper constraints
4. ✅ Indexes created for common query patterns
5. ✅ Backward compatible with existing code
6. ✅ Documentation comprehensive and clear
7. ✅ Test infrastructure in place
8. ✅ Environment configuration integrated

---

**Implementation Complete**: Ready for testing and integration with ingestion services.
