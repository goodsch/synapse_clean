# Qdrant Schema Management

**Status**: ✅ Complete (Task 19.2)
**Last Updated**: 2025-10-03
**Purpose**: Multi-source document ingestion with quality scoring and hierarchical organization

## Overview

The Qdrant Schema Management system provides a comprehensive framework for managing vector database schemas with support for multiple ingestion sources, quality scoring, and hierarchical document organization.

## Architecture

### Core Components

1. **Ingestion Sources** (`src/cortex/core/ingestion_sources.py`)
   - 7 predefined ingestion sources (Calibre, Readest, Logseq, Web Clipper, Manual, API, Filesystem)
   - Quality metrics calculation
   - Hierarchical path building
   - Source-specific metadata schemas

2. **Schema Manager** (`src/cortex/services/qdrant_schema_manager.py`)
   - Collection schema validation
   - Metadata field management
   - Point-level metadata updates
   - Bulk operations
   - Backup and migration support

3. **Configuration** (`src/cortex/core/config.py`)
   - Environment-based configuration
   - Source-specific settings
   - Quality thresholds
   - Processing parameters

4. **Migration Script** (`scripts/migrate-qdrant-schema.py`)
   - Automated schema migrations
   - Backup creation
   - Dry-run support
   - Rollback capability

## Metadata Schema

### Standard Metadata Fields

All collections support these standard fields:

| Field | Type | Description |
|-------|------|-------------|
| `source_type` | KEYWORD | Type of document/content |
| `quality_score` | FLOAT | Quality assessment (0-1) |
| `hierarchical_path` | KEYWORD | Organization path |
| `ingestion_source` | KEYWORD | Source of ingestion |
| `created_at` | DATETIME | Creation timestamp |
| `updated_at` | DATETIME | Last update timestamp |

### Collection-Specific Fields

#### Documents Collection
- `title` (TEXT)
- `author` (KEYWORD)
- `content_type` (KEYWORD)
- `word_count` (INTEGER)

#### Chunks Collection
- `document_id` (KEYWORD)
- `chunk_index` (INTEGER)
- `chunk_size` (INTEGER)

#### Concepts Collection
- `concept_type` (KEYWORD)
- `confidence` (FLOAT)
- `layer` (INTEGER)

#### Relationships Collection
- `relationship_type` (KEYWORD)
- `source_id` (KEYWORD)
- `target_id` (KEYWORD)
- `strength` (FLOAT)

## Ingestion Sources

### Supported Sources

1. **Calibre** - E-book library management
   - Priority: 3
   - Quality threshold: 0.8
   - Hierarchy: /calibre/{category}/{subcategory}
   - Metadata: title, author, isbn, publisher, series, tags

2. **Readest** - Reading and annotation tool
   - Priority: 2
   - Quality threshold: 0.75
   - Hierarchy: /readest/{path}
   - Metadata: title, file_path, reading_progress, highlights

3. **Logseq** - Knowledge management
   - Priority: 1 (highest)
   - Quality threshold: 0.7
   - Hierarchy: /logseq/{namespace}/{page}
   - Metadata: page_name, namespace, tags, references

4. **Web Clipper** - Web content capture
   - Priority: 4
   - Quality threshold: 0.65
   - Hierarchy: /web_clipper/{category}
   - Metadata: url, title, author, site_name, excerpt

5. **Manual** - Manual uploads
   - Priority: 5
   - Quality threshold: 0.6
   - No hierarchy by default
   - Metadata: title, description, tags

6. **API** - Programmatic ingestion
   - Priority: 3
   - Quality threshold: 0.75
   - Hierarchy: /api/{endpoint}/{category}
   - Metadata: source_id, content, timestamp, user_id

7. **Filesystem** - File system monitoring
   - Priority: 6
   - Quality threshold: 0.7
   - Hierarchy: mirrors file path
   - Metadata: file_path, file_size, mime_type, timestamps

## Quality Scoring

### Quality Metrics

Quality is assessed across four dimensions:

1. **Completeness** (30% weight)
   - Based on content length
   - <100 chars: 0.3
   - 100-500 chars: 0.6
   - 500-2000 chars: 0.8
   - 2000+ chars: 1.0

2. **Readability** (25% weight)
   - Optional readability analysis
   - Defaults to 1.0

3. **Structure** (25% weight)
   - Has structural elements: 1.0
   - Missing structure: 0.5

4. **Metadata Richness** (20% weight)
   - Has metadata: 1.0
   - Missing metadata: 0.3

### Usage Example

```python
from cortex.core.ingestion_sources import calculate_quality_score

score = calculate_quality_score(
    content_length=1500,
    has_metadata=True,
    has_structure=True,
    readability_score=0.85
)
# Returns: 0.89
```

## Hierarchical Paths

### Path Structure

Hierarchical paths organize documents in a tree structure:

```
{source}/{category}/{subcategory1}/{subcategory2}/...
```

### Configuration

```python
from cortex.core.ingestion_sources import HierarchyConfig

config = HierarchyConfig(
    separator="/",
    max_depth=10,
    include_source=True,
    include_category=True
)
```

### Building Paths

```python
from cortex.core.ingestion_sources import (
    IngestionSource,
    build_hierarchical_path
)

path = build_hierarchical_path(
    source=IngestionSource.CALIBRE,
    category="books",
    subcategories=["technical", "programming", "python"]
)
# Returns: "calibre/books/technical/programming/python"
```

## Usage

### 1. Schema Validation

```python
from cortex.core.database import get_qdrant_config
from cortex.services.qdrant_schema_manager import QdrantSchemaManager
from qdrant_client import AsyncQdrantClient

# Initialize
config = get_qdrant_config()
client = AsyncQdrantClient(**config)
manager = QdrantSchemaManager(client)

# Validate collection
validation = await manager.validate_schema("documents")

if not validation["valid"]:
    print(f"Missing fields: {validation['missing_fields']}")
```

### 2. Add Metadata Fields

```python
# Add standard metadata fields
success = await manager.add_metadata_fields("documents")

# Add custom fields
from qdrant_client.models import PayloadSchemaType

custom_fields = {
    "custom_field": PayloadSchemaType.KEYWORD,
    "score": PayloadSchemaType.FLOAT
}

success = await manager.add_metadata_fields(
    "documents",
    fields=custom_fields
)
```

### 3. Update Point Metadata

```python
from cortex.core.ingestion_sources import IngestionSource

metadata = {
    "source_type": IngestionSource.CALIBRE.value,
    "quality_score": 0.92,
    "hierarchical_path": "calibre/books/technical/programming",
    "ingestion_source": IngestionSource.CALIBRE.value,
}

success = await manager.update_point_metadata(
    collection_name="documents",
    point_id="doc_123",
    metadata=metadata
)
```

### 4. Bulk Updates

```python
updates = {
    "doc_1": {
        "source_type": IngestionSource.CALIBRE.value,
        "quality_score": 0.95,
    },
    "doc_2": {
        "source_type": IngestionSource.READEST.value,
        "quality_score": 0.88,
    },
}

results = await manager.bulk_update_metadata("documents", updates)
print(f"Updated {results['successful']} / {results['total']}")
```

### 5. Filter by Source

```python
# Get all Calibre documents
calibre_docs = await manager.get_points_by_source(
    collection_name="documents",
    source_type=IngestionSource.CALIBRE,
    limit=100
)

for doc in calibre_docs:
    print(f"{doc['id']}: {doc['payload']['hierarchical_path']}")
```

### 6. Migrate Collection

```python
# Full migration with backup
results = await manager.migrate_collection_schema(
    collection_name="documents",
    backup_first=True
)

if results["success"]:
    print(f"Migration successful!")
    print(f"Fields added: {results['fields_added']}")
    print(f"Backup: {results.get('backup_path')}")
```

## Migration Script

### Command Line Usage

```bash
# Dry run (show what would be done)
python scripts/migrate-qdrant-schema.py --dry-run

# Migrate all standard collections
python scripts/migrate-qdrant-schema.py

# Migrate specific collection
python scripts/migrate-qdrant-schema.py --collection documents

# Skip backup (not recommended)
python scripts/migrate-qdrant-schema.py --skip-backup

# Force migration even if schema appears current
python scripts/migrate-qdrant-schema.py --force

# Verbose output
python scripts/migrate-qdrant-schema.py --verbose
```

### Example Output

```
============================================================
Qdrant Schema Migration Tool
============================================================
Started: 2025-10-03 14:30:00
Mode: LIVE MIGRATION
Backup: ENABLED
============================================================

Connected to Qdrant. Found 4 collections

Current collections:
  - documents: 1523 points, 4 schema fields
  - chunks: 8941 points, 3 schema fields
  - concepts: 456 points, 2 schema fields
  - relationships: 892 points, 2 schema fields

Collections to migrate: ['documents', 'chunks', 'concepts', 'relationships']

============================================================
Migrating collection: documents
============================================================
Collection 'documents' requires migration
  Missing fields: ['source_type', 'quality_score', 'hierarchical_path']
  Present fields: ['title', 'author', 'content_type', 'word_count']
  Total points: 1523

✓ Successfully migrated 'documents'
  Fields added: ['source_type', 'quality_score', 'hierarchical_path', 'ingestion_source']
  Backup created: /tmp/qdrant_backup_documents_20251003_143005.json

============================================================
Migration Summary
============================================================
Total collections: 4
  ✓ Successful: 4
  ✓ Already current: 0

Completed: 2025-10-03 14:30:45
============================================================
```

## Configuration

### Environment Variables

```bash
# Qdrant connection
QDRANT_HOST=qdrant
QDRANT_PORT=6333
QDRANT_GRPC_PORT=6334
QDRANT_PREFER_GRPC=true

# Quality scoring
MIN_QUALITY_SCORE=0.5
QUALITY_WEIGHT_COMPLETENESS=0.3
QUALITY_WEIGHT_READABILITY=0.25
QUALITY_WEIGHT_STRUCTURE=0.25
QUALITY_WEIGHT_METADATA=0.2

# Hierarchy
MAX_HIERARCHY_DEPTH=10
HIERARCHY_SEPARATOR=/
HIERARCHY_INCLUDE_SOURCE=true
HIERARCHY_INCLUDE_CATEGORY=true

# Source-specific overrides
INGESTION_CALIBRE_ENABLED=true
INGESTION_CALIBRE_QUALITY_THRESHOLD=0.8
INGESTION_READEST_ENABLED=true
INGESTION_LOGSEQ_ENABLED=true
```

### Python Configuration

```python
from cortex.core.config import (
    get_ingestion_config,
    is_source_enabled,
    get_quality_threshold,
    get_all_enabled_sources,
)

# Get specific source config
calibre_config = get_ingestion_config("calibre")
print(f"Calibre threshold: {calibre_config.quality_threshold}")

# Check if source is enabled
if is_source_enabled("calibre"):
    print("Calibre ingestion is enabled")

# Get all enabled sources
enabled_sources = get_all_enabled_sources()
for name, config in enabled_sources.items():
    print(f"{name}: priority {config.priority}")
```

## Testing

### Integration Tests

```bash
# Run Qdrant schema tests
pytest tests/integration/test_qdrant_schema.py -v

# Run specific test
pytest tests/integration/test_qdrant_schema.py::test_validate_schema -v
```

### Usage Examples

```bash
# Run interactive examples
python scripts/usage-example-qdrant-schema.py
```

## Best Practices

1. **Always create backups** before schema migrations in production
2. **Use dry-run** to preview migration changes
3. **Validate schema** after migrations
4. **Monitor quality scores** to identify low-quality ingestion
5. **Organize with hierarchies** for better discoverability
6. **Batch metadata updates** for better performance
7. **Filter by source** for source-specific operations

## Troubleshooting

### Collection Not Found

```python
validation = await manager.validate_schema("unknown_collection")
# Returns: {"valid": False, "error": "Collection 'unknown_collection' not found"}
```

### Migration Fails

1. Check Qdrant connection
2. Verify collection exists
3. Check permissions
4. Review error messages in migration results
5. Use `--verbose` flag for detailed logs

### Metadata Update Fails

1. Ensure schema fields exist (run migration first)
2. Verify point ID exists
3. Check field types match schema
4. Review payload size limits

## Future Enhancements

- [ ] Automatic quality score calculation on ingestion
- [ ] Hierarchical path suggestions based on content
- [ ] Source-specific preprocessing pipelines
- [ ] Quality trend tracking and analytics
- [ ] Automated schema evolution detection
- [ ] Cross-source duplicate detection

## References

- [Qdrant Documentation](https://qdrant.tech/documentation/)
- [Task 19: Multi-Source Ingestion](../../.taskmaster/tasks/19.md)
- [Ingestion Sources Configuration](../../src/cortex/core/ingestion_sources.py)
- [Schema Manager Implementation](../../src/cortex/services/qdrant_schema_manager.py)
