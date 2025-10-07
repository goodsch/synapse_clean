# Database Migration Guide

## Overview

Synapse uses **Alembic** for managing PostgreSQL schema migrations, ensuring version-controlled database evolution across development, staging, and production environments.

**Key Features:**
- **Version Control** - Track all schema changes in Git
- **Automated Migrations** - Generate migrations from model changes
- **Rollback Support** - Safely revert problematic migrations
- **Multi-Environment** - Consistent deployments across all environments
- **Zero Downtime** - Support for live migrations with careful planning

---

## Quick Start

```bash
# Initialize Alembic (already done for Synapse)
alembic init alembic

# Create a new migration
alembic revision --autogenerate -m "Add multi-source support"

# Run migrations
alembic upgrade head

# Rollback last migration
alembic downgrade -1

# Check current version
alembic current

# View migration history
alembic history
```

---

## Alembic Setup

### Directory Structure

```
synapse/
├── alembic/
│   ├── versions/           # Migration files
│   │   └── 001_add_multi_source_support.py
│   ├── env.py             # Alembic environment config
│   └── script.py.mako     # Migration template
├── alembic.ini            # Alembic configuration
├── src/cortex/
│   ├── models/            # SQLAlchemy models
│   │   └── content.py
│   └── core/
│       └── database.py    # Database utilities
└── scripts/
    └── init-database-schema.py  # Initial schema setup
```

### Configuration Files

**alembic.ini** - Main configuration:
```ini
[alembic]
script_location = alembic
prepend_sys_path = .
version_path_separator = os
sqlalchemy.url = postgresql+asyncpg://cortex:cortex_secure_2024@localhost:5432/synapse

[post_write_hooks]
hooks = black
black.type = console_scripts
black.entrypoint = black
black.options = -l 100
```

**alembic/env.py** - Environment setup:
```python
from alembic import context
from sqlalchemy import engine_from_config, pool
from src.cortex.core.database import get_postgres_url
from src.cortex.models.content import Base

# Set target metadata for autogenerate
target_metadata = Base.metadata

# Get database URL from environment
config.set_main_option("sqlalchemy.url", get_postgres_url())

def run_migrations_online():
    """Run migrations in 'online' mode."""
    connectable = engine_from_config(
        config.get_section(config.config_ini_section),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            compare_type=True,
            compare_server_default=True,
        )

        with context.begin_transaction():
            context.run_migrations()
```

---

## Migration 001: Multi-Source Support

### What Changed

Migration `001_add_multi_source_support.py` adds four new columns to the `documents` table to support ingestion from multiple sources (Calibre, Readest, Logseq, Web Clipper).

### New Columns

| Column | Type | Nullable | Default | Purpose |
|--------|------|----------|---------|---------|
| `ingestion_source` | VARCHAR(100) | YES | NULL | Source system identifier (e.g., "calibre", "readest") |
| `source_metadata` | JSONB | YES | '{}' | Flexible source-specific data (book metadata, highlights) |
| `quality_score` | FLOAT | YES | NULL | Content quality metric (0.0-1.0) for relevance ranking |
| `hierarchical_level` | INTEGER | YES | NULL | Document hierarchy depth (0=top-level, 1+=nested) |

### Migration Code

```python
"""Add multi-source support

Revision ID: 001
Create Date: 2025-10-03
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = '001'
down_revision = None
branch_labels = None
depends_on = None

def upgrade():
    """Add columns for multi-source ingestion"""
    op.add_column('documents',
        sa.Column('ingestion_source', sa.String(100), nullable=True))

    op.add_column('documents',
        sa.Column('source_metadata', postgresql.JSONB, nullable=True,
                  server_default='{}'))

    op.add_column('documents',
        sa.Column('quality_score', sa.Float, nullable=True))

    op.add_column('documents',
        sa.Column('hierarchical_level', sa.Integer, nullable=True))

    # Add indexes for performance
    op.create_index('idx_documents_ingestion_source', 'documents',
                    ['ingestion_source'])
    op.create_index('idx_documents_quality_score', 'documents',
                    ['quality_score'])
    op.create_index('idx_documents_source_metadata', 'documents',
                    ['source_metadata'], postgresql_using='gin')

def downgrade():
    """Remove multi-source columns"""
    op.drop_index('idx_documents_source_metadata', table_name='documents')
    op.drop_index('idx_documents_quality_score', table_name='documents')
    op.drop_index('idx_documents_ingestion_source', table_name='documents')

    op.drop_column('documents', 'hierarchical_level')
    op.drop_column('documents', 'quality_score')
    op.drop_column('documents', 'source_metadata')
    op.drop_column('documents', 'ingestion_source')
```

### Qdrant Schema Updates

**Extended Metadata Fields:**
```python
# Qdrant point payload schema
{
    "document_id": str,           # PostgreSQL UUID
    "title": str,
    "source_type": str,           # Document type (pdf, epub, markdown)

    # NEW: Multi-source fields
    "ingestion_source": str,      # Source system (calibre, readest, logseq)
    "quality_score": float,       # 0.0-1.0
    "hierarchical_level": int,    # 0, 1, 2, ...
    "source_metadata": dict,      # Flexible JSONB

    "created_at": str,
    "chunk_index": int,
    "token_count": int
}
```

**Benefits:**
- **Filtered Search** - Filter by ingestion source or quality score
- **Relevance Ranking** - Use quality_score to boost high-value content
- **Hierarchical Navigation** - Browse documents by structure level

---

## Running Migrations

### Development Environment

```bash
# 1. Ensure PostgreSQL is running
docker-compose up -d postgres

# 2. Check current version
alembic current

# 3. Run all pending migrations
alembic upgrade head

# 4. Verify schema
psql -U cortex -d synapse -c "\d documents"
```

### Staging Environment

```bash
# 1. Test migration on a database snapshot first
pg_dump -h staging-db -U cortex synapse > staging_backup.sql

# 2. Run migration
alembic upgrade head

# 3. Smoke test critical queries
psql -U cortex -d synapse -c "SELECT COUNT(*) FROM documents WHERE ingestion_source IS NOT NULL;"

# 4. If issues occur, rollback
alembic downgrade -1

# 5. Restore from backup if needed
psql -U cortex -d synapse < staging_backup.sql
```

### Production Environment

**Pre-Migration Checklist:**
- [ ] Backup database (`pg_dump` with compression)
- [ ] Test migration on production snapshot in staging
- [ ] Schedule maintenance window (if downtime required)
- [ ] Notify team of migration timeline
- [ ] Have rollback plan ready

**Migration Procedure:**
```bash
# 1. Create production backup
pg_dump -Fc -h prod-db -U cortex synapse > prod_backup_$(date +%Y%m%d).dump

# 2. Run migration in transaction (safer)
alembic upgrade head

# 3. Verify data integrity
psql -U cortex -d synapse -f scripts/verify_migration_001.sql

# 4. Monitor application logs
tail -f /var/log/synapse/cortex.log
```

**Post-Migration Validation:**
```sql
-- Verify new columns exist
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'documents'
  AND column_name IN ('ingestion_source', 'source_metadata',
                      'quality_score', 'hierarchical_level');

-- Check existing data compatibility
SELECT
    COUNT(*) as total_docs,
    COUNT(ingestion_source) as docs_with_source,
    COUNT(quality_score) as docs_with_score,
    AVG(quality_score) as avg_quality
FROM documents;

-- Verify indexes created
SELECT indexname, indexdef
FROM pg_indexes
WHERE tablename = 'documents'
  AND indexname LIKE 'idx_documents_%source%';
```

---

## Rollback Procedures

### Immediate Rollback (Last Migration)

```bash
# Rollback last migration
alembic downgrade -1

# Verify rollback
alembic current

# Check schema
psql -U cortex -d synapse -c "\d documents"
```

### Rollback to Specific Version

```bash
# List migration history
alembic history

# Rollback to specific version
alembic downgrade <revision_id>

# Example: Rollback to base (before all migrations)
alembic downgrade base
```

### Data Loss Considerations

**Migration 001 Rollback:**
- **SAFE** - All new columns are nullable
- **DATA LOSS** - Any data in new columns will be lost
- **RECOMMENDATION** - Export data before rollback:

```sql
-- Export multi-source data before rollback
COPY (
    SELECT id, ingestion_source, source_metadata,
           quality_score, hierarchical_level
    FROM documents
    WHERE ingestion_source IS NOT NULL
) TO '/tmp/multi_source_data.csv' CSV HEADER;
```

### Emergency Recovery

**If migration fails mid-execution:**
```bash
# 1. Check alembic_version table
psql -U cortex -d synapse -c "SELECT * FROM alembic_version;"

# 2. If version is marked but migration incomplete, manually fix
alembic stamp <last_working_version>

# 3. Manually apply or rollback SQL as needed
psql -U cortex -d synapse < alembic/versions/001_add_multi_source_support.sql

# 4. Update alembic version
alembic stamp head
```

---

## Creating New Migrations

### Autogenerate from Models

```bash
# 1. Update SQLAlchemy models in src/cortex/models/content.py
# Example: Add new column to Document model
class Document(Base):
    # ... existing columns ...
    last_accessed_at = Column(DateTime(timezone=True), nullable=True)

# 2. Generate migration
alembic revision --autogenerate -m "Add last accessed timestamp"

# 3. Review generated migration in alembic/versions/
# Alembic may miss some changes - always review!

# 4. Edit migration if needed

# 5. Test migration
alembic upgrade head

# 6. Test rollback
alembic downgrade -1

# 7. Re-apply migration
alembic upgrade head
```

### Manual Migration Creation

```bash
# Create empty migration template
alembic revision -m "Custom data migration"

# Edit the generated file in alembic/versions/
# Add custom upgrade() and downgrade() logic
```

**Example: Data Migration**
```python
def upgrade():
    """Populate quality_score for existing documents"""
    from sqlalchemy import text

    # Use batch updates for large datasets
    op.execute(text("""
        UPDATE documents
        SET quality_score = CASE
            WHEN word_count > 1000 THEN 0.9
            WHEN word_count > 500 THEN 0.7
            ELSE 0.5
        END
        WHERE quality_score IS NULL;
    """))

def downgrade():
    """Clear quality_score values"""
    op.execute(text("UPDATE documents SET quality_score = NULL;"))
```

---

## Troubleshooting

### Common Issues

#### Issue: "Target database is not up to date"

**Cause:** Alembic version table doesn't match migration files

**Solution:**
```bash
# Check current version
alembic current

# Check migration history
alembic history

# Stamp database with current version
alembic stamp head
```

#### Issue: "Multiple heads detected"

**Cause:** Parallel development created conflicting migrations

**Solution:**
```bash
# List heads
alembic heads

# Merge heads
alembic merge heads -m "Merge parallel migrations"

# Apply merged migration
alembic upgrade head
```

#### Issue: "Column already exists"

**Cause:** Migration previously applied manually or partially

**Solution:**
```bash
# Option 1: Skip failing operation in migration
# Edit migration file to check if column exists:
def upgrade():
    from sqlalchemy import inspect
    conn = op.get_bind()
    inspector = inspect(conn)
    columns = [col['name'] for col in inspector.get_columns('documents')]

    if 'ingestion_source' not in columns:
        op.add_column('documents', sa.Column('ingestion_source', sa.String(100)))

# Option 2: Stamp as applied
alembic stamp head
```

#### Issue: "Migration timeout"

**Cause:** Large data migration taking too long

**Solution:**
```python
# Add connection timeout to migration
def upgrade():
    op.execute("SET statement_timeout = '10min';")

    # ... migration operations ...

    op.execute("SET statement_timeout = DEFAULT;")
```

#### Issue: "Qdrant metadata out of sync"

**Cause:** PostgreSQL migrated but Qdrant collection schema not updated

**Solution:**
```python
# Run Qdrant schema update script
from qdrant_client import QdrantClient

client = QdrantClient(host="localhost", port=6333)

# Update collection with new fields
client.update_collection(
    collection_name="documents",
    vectors_config={...},
    # Qdrant is schemaless - just add fields to new points
)
```

---

## Best Practices

### Migration Design

1. **Make migrations reversible** - Always implement `downgrade()`
2. **Use transactions** - Wrap operations in context managers when possible
3. **Batch large operations** - Process in chunks to avoid locks
4. **Test on snapshots** - Never test directly on production
5. **Add indexes concurrently** - Use `postgresql_concurrently=True` for large tables

**Example: Concurrent Index**
```python
def upgrade():
    op.create_index(
        'idx_documents_large_column',
        'documents',
        ['large_column'],
        postgresql_concurrently=True
    )
```

### Naming Conventions

- **Migration files:** `NNN_short_description.py` (e.g., `001_add_multi_source_support.py`)
- **Index names:** `idx_{table}_{column}` (e.g., `idx_documents_ingestion_source`)
- **Constraint names:** `{table}_{column}_{type}` (e.g., `documents_quality_score_range`)

### Code Review Checklist

- [ ] Migration has descriptive message
- [ ] `upgrade()` and `downgrade()` both implemented
- [ ] Tested on development database
- [ ] Tested rollback works
- [ ] No data loss on rollback (or documented)
- [ ] Indexes created for new filterable columns
- [ ] Large operations use batching
- [ ] Migration time estimated (< 5 min preferred)

---

## Integration with Synapse

### Automated Migration on Startup

**docker-compose.yml** (optional):
```yaml
services:
  cortex:
    # ... other config ...
    command: >
      sh -c "
        alembic upgrade head &&
        python -m src.cortex.api.main
      "
```

### Migration Health Check

**src/cortex/core/database.py** - Add health check:
```python
async def check_migrations():
    """Verify database migrations are current"""
    from alembic.config import Config
    from alembic import command
    from alembic.script import ScriptDirectory
    from alembic.runtime.migration import MigrationContext

    config = Config("alembic.ini")
    script = ScriptDirectory.from_config(config)

    async with get_db_session() as session:
        context = MigrationContext.configure(session.connection())
        current = context.get_current_revision()
        head = script.get_current_head()

        if current != head:
            logger.warning(f"Migrations out of date: {current} vs {head}")
            return {"status": "degraded", "current": current, "head": head}

        return {"status": "healthy", "version": current}
```

---

## Resources

- **Alembic Documentation:** https://alembic.sqlalchemy.org/
- **PostgreSQL Migration Guide:** https://www.postgresql.org/docs/current/ddl-alter.html
- **Synapse Schema Reference:** `/docs/database/schema-reference.md`
- **Multi-Source Ingestion Guide:** `/docs/database/multi-source-ingestion.md`

---

## Version History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2025-10-03 | Documentation Engineer | Initial migration guide |
| 1.1 | 2025-10-03 | Documentation Engineer | Add Migration 001 details |
