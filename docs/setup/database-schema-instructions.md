# PostgreSQL Database Schema Installation

## Schema Location

The PostgreSQL schema has been created at:
- **Primary Location**: `/home/chris/dev/projects/claude/synapse/src/database/01-schema.sql`
- **For Docker Init**: Needs to be copied to `/home/chris/dev/projects/claude/synapse/src/database/init/01-schema.sql`

## Schema Contents

The schema includes 10 core tables:
1. **documents** - Core content storage with neural pathway metadata
2. **chunks** - Text segmentation with embeddings
3. **processing_jobs** - Pipeline tracking and metrics
4. **concepts** - Knowledge entities with hierarchical structure
5. **relationships** - Typed concept connections (11 relationship types)
6. **embeddings** - Vector representations catalog
7. **document_chunks** - Document-chunk junction table
8. **concept_mentions** - Track concept appearances in text
9. **pathway_events** - Audit trail for neural pathway changes
10. **processing_metrics** - System-wide performance metrics

## Installation Methods

### Method 1: Docker Auto-Init (Recommended)

1. Copy schema to Docker init directory:
   ```bash
   sudo cp /home/chris/dev/projects/claude/synapse/src/database/01-schema.sql \
           /home/chris/dev/projects/claude/synapse/src/database/init/01-schema.sql
   sudo chown chris:chris /home/chris/dev/projects/claude/synapse/src/database/init/01-schema.sql
   ```

2. Restart PostgreSQL container:
   ```bash
   docker-compose restart synapse-postgres
   ```

   The schema will be automatically loaded on container startup.

### Method 2: Direct psql Execution

```bash
# Connect to PostgreSQL
docker exec -i synapse-postgres psql -U synapse -d synapse < \
  /home/chris/dev/projects/claude/synapse/src/database/01-schema.sql

# Or from host
psql -h localhost -p 5432 -U synapse -d synapse -f \
  /home/chris/dev/projects/claude/synapse/src/database/01-schema.sql
```

### Method 3: Via API Initialization

Create an initialization endpoint in the Cortex API:
```python
@app.post("/admin/init-database")
async def init_database():
    schema_path = Path(__file__).parent.parent / "database" / "01-schema.sql"
    with open(schema_path) as f:
        schema_sql = f.read()
    
    async with get_db() as conn:
        await conn.execute(schema_sql)
    
    return {"status": "success", "message": "Database schema initialized"}
```

## Verification

After installation, verify the schema:

```sql
-- Check table count
SELECT COUNT(*) FROM information_schema.tables 
WHERE table_schema = 'public' AND table_type = 'BASE TABLE';
-- Should return 10

-- List all tables
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
ORDER BY table_name;

-- Check views
SELECT table_name FROM information_schema.views 
WHERE table_schema = 'public';
-- Should include: active_documents, processing_queue, strong_pathways, concept_hierarchy

-- Check functions
SELECT proname FROM pg_proc 
WHERE proname IN ('apply_neural_decay', 'strengthen_pathway', 'get_related_concepts', 'find_documents_by_concept');
```

## Schema Features

### 1. Neural Pathway Tracking
- Strength values (0.0-1.0) with temporal decay
- 4 decay types: temporal, usage_based, semantic, confidence_based
- Automatic decay calculation and logging

### 2. Knowledge Graph Support
- 11 relationship types for comprehensive knowledge mapping
- Hierarchical concept organization (4 levels)
- Materialized path for efficient hierarchy queries

### 3. Vector Embeddings
- pgvector support for semantic search
- 1536-dimensional vectors (OpenAI ada-002 compatible)
- Separate embeddings table for flexibility

### 4. Performance Optimizations
- B-tree indexes on frequently queried columns
- GIN indexes for full-text search (trigrams)
- Partial indexes for soft-deleted records
- Composite indexes for common query patterns

### 5. Data Integrity
- Comprehensive CHECK constraints
- Foreign key relationships with appropriate cascade rules
- Unique constraints for deduplication
- Automatic timestamp updates via triggers

### 6. Audit Trail
- pathway_events table for all strength changes
- processing_metrics for system performance
- Triggered by updates to neural strength values

## Next Steps

After schema installation:

1. **Test Connectivity**:
   ```bash
   node /home/chris/dev/projects/claude/synapse/src/database/test-connections.js
   ```

2. **Initialize Qdrant Collections**:
   Create matching vector collections in Qdrant for semantic search

3. **Initialize Neo4j Schema**:
   Create node labels and relationship types in Neo4j

4. **Implement Data Models**:
   Create Pydantic models in Cortex that match this schema

5. **Build Service Layer**:
   Implement database access functions for CRUD operations

## Troubleshooting

### Permission Denied on init Directory
The `init/` directory is owned by root from Docker volume creation:
```bash
sudo chown -R chris:chris /home/chris/dev/projects/claude/synapse/src/database/init/
```

### Vector Extension Not Found
If pgvector is not installed:
```bash
# Install in container
docker exec -it synapse-postgres bash
apt-get update && apt-get install -y postgresql-15-pgvector
```

Or uncomment vector index creation in schema after installation.

### Schema Already Exists
Drop and recreate:
```sql
DROP SCHEMA public CASCADE;
CREATE SCHEMA public;
GRANT ALL ON SCHEMA public TO synapse;
GRANT ALL ON SCHEMA public TO public;
```

Then re-run schema initialization.

## Production Considerations

Before deploying to production:

1. **Review Indexes**: Uncomment vector indexes if pgvector is installed
2. **Set Connection Pooling**: Configure appropriate pool sizes
3. **Enable Query Logging**: Track slow queries for optimization
4. **Set Up Backups**: Automated daily backups with retention policy
5. **Monitor Performance**: Set up alerts for table sizes and query performance
6. **Security Audit**: Review user permissions and SSL requirements

