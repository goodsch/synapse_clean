# Alembic Migration Quick Start

## Task 19.1 Complete ✅

Database migration system is now set up and ready for use.

---

## Quick Command Reference

### 1. Check Migration Status
```bash
cd /home/chris/dev/projects/claude/synapse/src/cortex
python -m alembic current
python -m alembic history --verbose
```

### 2. Run Test Script (Recommended First Step)
```bash
# This script will:
# - Validate configuration
# - Show what SQL will run
# - Interactively upgrade/downgrade
# - Verify schema changes
bash /home/chris/dev/projects/claude/synapse/scripts/test-migration.sh
```

### 3. Apply Migrations (Production)
```bash
cd /home/chris/dev/projects/claude/synapse/src/cortex

# Preview SQL without executing
python -m alembic upgrade head --sql

# Apply migrations
python -m alembic upgrade head

# Verify
python -m alembic current
psql -U cortex -d synapse -c "\d+ documents"
```

### 4. Rollback If Needed
```bash
# Downgrade one revision
python -m alembic downgrade -1

# Downgrade to specific revision
python -m alembic downgrade 001_search_logs

# Re-upgrade
python -m alembic upgrade head
```

---

## What Was Added

### New `documents` Table Columns

| Column | Type | Description | Example |
|--------|------|-------------|---------|
| `ingestion_source` | VARCHAR(100) | Source system | 'calibre', 'notion', 'obsidian' |
| `source_metadata` | JSONB | Source-specific data | `{"tags": ["ai", "ml"], "author": "Smith"}` |
| `quality_score` | FLOAT | Quality (0.0-1.0) | 0.85 |
| `hierarchical_level` | INTEGER | Nesting level | 0 (root), 1 (child), 2 (grandchild) |

### 6 New Indexes for Performance
1. By source: `idx_documents_ingestion_source`
2. By quality: `idx_documents_quality_score`
3. By hierarchy: `idx_documents_hierarchical_level`
4. JSONB metadata: `idx_documents_source_metadata`
5. Composite source+quality: `idx_documents_source_quality`
6. Composite source+hierarchy: `idx_documents_source_hierarchy`

---

## Usage Examples

### Inserting Documents from Different Sources

#### Calibre (Existing - Still Works)
```python
from sqlalchemy import insert
from models.content import documents

await session.execute(
    insert(documents).values(
        title="Foundation",
        content="...",
        source_type="epub",
        # NEW: Can add these fields
        ingestion_source="calibre",
        source_metadata={"series": "Foundation", "author": "Asimov"},
        quality_score=0.95
    )
)
```

#### Notion Pages
```python
await session.execute(
    insert(documents).values(
        title="Project Planning",
        content="...",
        source_type="notion",
        ingestion_source="notion",
        source_metadata={
            "workspace": "Personal",
            "database": "Projects",
            "tags": ["planning", "active"]
        },
        hierarchical_level=1,  # Level 1 = sub-page
        quality_score=0.88
    )
)
```

#### Obsidian Notes
```python
await session.execute(
    insert(documents).values(
        title="AI Research Notes",
        content="...",
        source_type="markdown",
        ingestion_source="obsidian",
        source_metadata={
            "vault": "Research",
            "folder": "AI/Machine Learning",
            "tags": ["ai", "ml", "research"],
            "properties": {"status": "active", "priority": "high"}
        },
        quality_score=0.92
    )
)
```

### Querying with New Fields

#### Filter by Source
```python
from sqlalchemy import select

# Get all Notion documents
result = await session.execute(
    select(documents).where(documents.c.ingestion_source == 'notion')
)
```

#### Quality-Based Ranking
```python
# Get high-quality documents
result = await session.execute(
    select(documents)
    .where(documents.c.quality_score > 0.8)
    .order_by(documents.c.quality_score.desc())
)
```

#### Hierarchical Queries
```python
# Get root-level Notion pages
result = await session.execute(
    select(documents).where(
        documents.c.ingestion_source == 'notion',
        documents.c.hierarchical_level == 0
    )
)
```

#### Metadata Search
```python
# Find documents with specific tags
result = await session.execute(
    select(documents).where(
        documents.c.source_metadata['tags'].astext.contains('ai')
    )
)
```

---

## File Locations

### Configuration
```
src/cortex/
├── alembic.ini                    # Main config
└── migrations/
    ├── README.md                  # Full documentation
    ├── env.py                     # Async PostgreSQL setup
    ├── script.py.mako            # Migration template
    └── versions/
        ├── 001_create_search_logs_table.py
        └── 20251003_002_add_multi_source_support.py
```

### Documentation
```
docs/database/
├── MIGRATION-QUICK-START.md      # This file
├── migration-setup-summary.md    # Full implementation details
└── migrations/README.md           # Comprehensive guide
```

### Testing
```
scripts/
└── test-migration.sh              # Interactive test script
```

---

## Environment Variables

Make sure these are set before running migrations:

```bash
export POSTGRES_HOST=localhost      # or 'postgres' for Docker
export POSTGRES_PORT=5432
export POSTGRES_DB=synapse
export POSTGRES_USER=cortex
export DB_PASSWORD=cortex_secure_2024
```

Or use Docker:
```bash
docker-compose up -d postgres
export POSTGRES_HOST=localhost
```

---

## Troubleshooting

### "Temporary failure in name resolution"
PostgreSQL not reachable. Check:
```bash
# Is PostgreSQL running?
docker-compose ps postgres

# Can we connect?
psql -U cortex -h localhost -d synapse -c "SELECT 1"

# Environment correct?
echo $POSTGRES_HOST
```

### "Table 'documents' does not exist"
Run schema initialization first:
```bash
python /home/chris/dev/projects/claude/synapse/scripts/init-database-schema.py
```

### Migration out of sync
```bash
# Check current state
python -m alembic current

# If needed, stamp with current version
python -m alembic stamp head
```

---

## Next Steps

1. **Test the migration**:
   ```bash
   bash /home/chris/dev/projects/claude/synapse/scripts/test-migration.sh
   ```

2. **Update ingestion services** to use new fields:
   - Calibre: Add `ingestion_source='calibre'`
   - Notion: Implement with `hierarchical_level`
   - Obsidian: Use `source_metadata` for tags/properties

3. **Implement quality scoring**:
   - Content length analysis
   - Metadata richness
   - Link/reference count

4. **Add hierarchical relationships**:
   - Parent-child document links
   - Navigation breadcrumbs
   - Nested content support

---

## Success Criteria ✅

All complete:
- [x] Alembic configured with async PostgreSQL
- [x] Migration 002 created for multi-source support
- [x] Backward compatible with existing code
- [x] Indexes optimized for common queries
- [x] Test infrastructure in place
- [x] Documentation comprehensive
- [x] Environment integration working

**Status**: Ready for production testing!
