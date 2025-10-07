# Alembic Database Migrations for Synapse Cortex

This directory contains database migration scripts managed by Alembic for the Synapse Cortex PostgreSQL database.

## Directory Structure

```
migrations/
├── README.md              # This file
├── env.py                 # Alembic environment configuration (async PostgreSQL)
├── script.py.mako         # Template for generating new migrations
└── versions/              # Migration version files
    ├── 001_create_search_logs_table.py
    └── 20251003_002_add_multi_source_support.py
```

## Configuration

- **alembic.ini** - Main configuration file (in parent directory)
- **env.py** - Async PostgreSQL configuration using asyncpg
- Uses existing `core.database.get_postgres_url()` for connection

## Migration Files

### 001_create_search_logs_table.py
Creates the `search_logs` table for tracking user search behavior and analytics.

**Columns:**
- id, query, result_count, selected_result_id
- user_id, session_id, execution_time_ms
- metadata (JSONB), timestamp

### 20251003_002_add_multi_source_support.py
Adds multi-source ingestion support to the `documents` table.

**New Columns:**
- `ingestion_source` (VARCHAR(100)) - Source system identifier
- `source_metadata` (JSONB) - Source-specific metadata
- `quality_score` (FLOAT 0-1) - Document quality assessment
- `hierarchical_level` (INTEGER ≥0) - Nesting level

**Indexes Created:**
- `idx_documents_ingestion_source` - Filter by source
- `idx_documents_quality_score` - Quality-based ranking
- `idx_documents_hierarchical_level` - Hierarchical queries
- `idx_documents_source_metadata` - GIN index for JSONB
- `idx_documents_source_quality` - Composite source+quality
- `idx_documents_source_hierarchy` - Composite source+hierarchy

## Usage

### Prerequisites

Ensure environment variables are set:
```bash
export POSTGRES_HOST=localhost  # or postgres for Docker
export POSTGRES_PORT=5432
export POSTGRES_DB=synapse
export POSTGRES_USER=cortex
export DB_PASSWORD=cortex_secure_2024
```

### Running Migrations

```bash
# Change to cortex directory
cd /home/chris/dev/projects/claude/synapse/src/cortex

# Check current migration status
python -m alembic current

# Show migration history
python -m alembic history --verbose

# Upgrade to latest version
python -m alembic upgrade head

# Upgrade to specific revision
python -m alembic upgrade 002_multi_source

# Downgrade one revision
python -m alembic downgrade -1

# Downgrade to specific revision
python -m alembic downgrade 001_search_logs

# Show SQL without executing (dry run)
python -m alembic upgrade head --sql
```

### Creating New Migrations

```bash
# Auto-generate migration from model changes
python -m alembic revision --autogenerate -m "description of changes"

# Create empty migration template
python -m alembic revision -m "description of changes"

# Create migration with custom revision ID
python -m alembic revision -m "add new feature" --rev-id custom_id
```

### Testing Migrations

```bash
# Test upgrade
python -m alembic upgrade head

# Verify database state
psql -U cortex -d synapse -c "\d+ documents"

# Test downgrade (careful in production!)
python -m alembic downgrade -1

# Verify columns were removed
psql -U cortex -d synapse -c "\d+ documents"

# Re-upgrade
python -m alembic upgrade head
```

## Migration Best Practices

1. **Always Test Locally First**
   - Test both upgrade and downgrade paths
   - Verify data integrity after migrations

2. **Backup Before Production Migrations**
   ```bash
   pg_dump -U cortex synapse > backup_$(date +%Y%m%d_%H%M%S).sql
   ```

3. **Check for Breaking Changes**
   - Ensure backward compatibility
   - Use nullable columns or defaults
   - Add columns before removing old ones

4. **Review Generated SQL**
   ```bash
   python -m alembic upgrade head --sql > migration.sql
   # Review migration.sql before running
   ```

5. **Document Changes**
   - Add clear docstrings to migration files
   - Explain why the change is needed
   - Note any data transformations

## Troubleshooting

### Connection Errors
If you see "Temporary failure in name resolution":
- Check `POSTGRES_HOST` environment variable
- Ensure PostgreSQL is running
- Verify Docker network if using containers

### Migration Conflicts
If migrations are out of sync:
```bash
# Show current state
python -m alembic current

# Show pending migrations
python -m alembic history

# Stamp database with current revision
python -m alembic stamp head
```

### Rollback Failed Migration
```bash
# Mark migration as not applied
python -m alembic downgrade -1

# Fix the migration file
# Re-run upgrade
python -m alembic upgrade head
```

## Integration with Application

The migration system is integrated with the existing database utilities:

```python
from core.database import get_postgres_url, init_databases

# Database URL is automatically configured
# Migrations use the same connection settings
```

## Production Deployment

1. **Backup Database**
   ```bash
   pg_dump -U cortex -h production-host synapse > prod_backup.sql
   ```

2. **Run Migrations**
   ```bash
   python -m alembic upgrade head
   ```

3. **Verify Success**
   ```bash
   python -m alembic current
   psql -U cortex -h production-host synapse -c "\d+ documents"
   ```

4. **Rollback If Needed**
   ```bash
   python -m alembic downgrade -1
   psql -U cortex -h production-host synapse < prod_backup.sql
   ```

## Additional Resources

- [Alembic Documentation](https://alembic.sqlalchemy.org/)
- [Async PostgreSQL with Alembic](https://alembic.sqlalchemy.org/en/latest/cookbook.html#using-asyncio-with-alembic)
- [Migration Cookbook](https://alembic.sqlalchemy.org/en/latest/cookbook.html)
