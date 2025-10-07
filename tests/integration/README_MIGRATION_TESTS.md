# Migration Tests for Task 19 - Multi-Source Ingestion

## Overview

Comprehensive test suite for validating PostgreSQL and Qdrant schema migrations supporting multi-source document ingestion.

## Test Files

### 1. Test Fixtures (`tests/fixtures/migration_test_data.py`)

Sample data for migration testing:
- **Old Schema Documents**: Pre-migration documents (backward compatibility)
- **New Schema Documents**: Post-migration with new fields
- **Calibre Documents**: Existing Calibre library documents
- **Edge Cases**: Boundary conditions and special scenarios
- **Qdrant Chunks**: Vector embeddings for old/new schemas

### 2. Migration Tests (`tests/integration/test_migration_multi_source.py`)

Tests PostgreSQL migration:
- **Schema Changes**: New columns, indexes, constraints
- **Backward Compatibility**: Calibre ingestion with NULL new fields
- **New Source Types**: web_scraper, github, rss_feed, api_crawler
- **Data Validation**: Quality score, hierarchical level constraints
- **JSONB Querying**: GIN index on source_metadata

**Test Classes:**
- `TestPostgreSQLMigration`: Schema structure validation
- `TestCalibreBackwardCompatibility`: Existing workflow preservation
- `TestNewSourceIngestion`: New source types
- `TestQdrantSchemaUpdate`: Vector database metadata

### 3. End-to-End Tests (`tests/integration/test_end_to_end_ingestion.py`)

Full pipeline integration:
- **Complete Workflows**: Ingestion → Storage → Retrieval
- **All Source Types**: Calibre, web, GitHub, RSS, API
- **Quality Filtering**: Score-based document retrieval
- **Hierarchical Tracking**: Level-based organization
- **Cross-Database**: PostgreSQL + Qdrant + Neo4j consistency

**Test Classes:**
- `TestCompleteIngestionPipeline`: Full workflow validation
- `TestCrossDatabaseConsistency`: Multi-database sync
- `TestPipelinePerformance`: Performance benchmarks

## Running Tests

### Run All Migration Tests
```bash
pytest tests/integration/test_migration_multi_source.py -v
```

### Run End-to-End Tests
```bash
pytest tests/integration/test_end_to_end_ingestion.py -v
```

### Run Specific Test Class
```bash
pytest tests/integration/test_migration_multi_source.py::TestPostgreSQLMigration -v
```

### Run with Coverage
```bash
pytest tests/integration/test_migration_multi_source.py \
  tests/integration/test_end_to_end_ingestion.py \
  --cov=src/cortex \
  --cov-report=html
```

### Quick Validation (Skip Slow Tests)
```bash
pytest tests/integration/test_migration_multi_source.py -v -m "not slow"
```

## Test Coverage

### PostgreSQL Schema
- ✅ New columns: `ingestion_source`, `quality_score`, `hierarchical_level`, `source_metadata`
- ✅ Indexes: B-tree on scalar fields, GIN on JSONB
- ✅ Constraints: Quality score (0.0-1.0), hierarchical level (0-5)
- ✅ Triggers: `updated_at` auto-update

### Backward Compatibility
- ✅ Calibre ingestion with NULL new fields
- ✅ Existing documents unaffected
- ✅ Old schema queries still work

### New Features
- ✅ Web scraper ingestion
- ✅ GitHub repository ingestion
- ✅ RSS feed ingestion
- ✅ API crawler ingestion
- ✅ Quality-based filtering
- ✅ Hierarchical organization

### Qdrant Integration
- ✅ New metadata fields in vector payloads
- ✅ Existing chunks intact after migration
- ✅ Semantic search with enhanced metadata

### End-to-End Pipelines
- ✅ Complete web scraper workflow
- ✅ Calibre backward compatibility workflow
- ✅ Hierarchical relationship tracking
- ✅ Quality score filtering
- ✅ Cross-database consistency

## Key Test Scenarios

### 1. Migration Validation
```python
# Test new columns exist with correct types
test_new_columns_exist()

# Test indexes created (including GIN for JSONB)
test_indexes_created()

# Test CHECK constraints enforce ranges
test_quality_score_constraint()
test_hierarchical_level_constraint()
```

### 2. Backward Compatibility
```python
# Calibre documents ingest with NULL new fields
test_calibre_ingestion_with_null_fields()

# Existing data queries still work
test_existing_calibre_data_intact()
```

### 3. New Source Ingestion
```python
# Web scraper with quality scoring
test_web_scraper_ingestion()

# GitHub with source metadata
test_github_source_ingestion()

# Complex JSONB queries (GIN index)
test_source_metadata_jsonb_query()
```

### 4. End-to-End Workflows
```python
# Complete pipeline: ingest → chunk → store → retrieve
test_web_scraper_full_pipeline()

# Calibre maintains compatibility
test_calibre_backward_compatible_pipeline()

# Hierarchical relationships tracked
test_hierarchical_relationship_pipeline()

# Quality filtering works
test_quality_score_filtering_pipeline()
```

## Expected Results

All tests should pass with:
- PostgreSQL migration applied successfully
- Indexes created and used for queries
- Constraints enforced correctly
- Calibre ingestion backward compatible
- New sources ingest with full metadata
- Cross-database consistency maintained
- Performance within acceptable limits

## Troubleshooting

### Common Issues

**1. Migration Not Applied**
```bash
# Apply migration
alembic upgrade head

# Or run init script
python scripts/init-database-schema.py
```

**2. Test Database Permissions**
```bash
# Ensure test user has necessary permissions
psql -U cortex -d synapse -c "GRANT ALL ON ALL TABLES IN SCHEMA public TO cortex;"
```

**3. Qdrant Collection Missing**
```bash
# Tests will skip Qdrant checks if collection doesn't exist
# This is expected in minimal test environments
```

**4. Fixtures Import Errors**
```bash
# Ensure project root in Python path
export PYTHONPATH=/home/chris/dev/projects/claude/synapse:$PYTHONPATH
```

## Integration with CI/CD

Add to CI pipeline:
```yaml
- name: Run Migration Tests
  run: |
    pytest tests/integration/test_migration_multi_source.py -v --junitxml=migration-results.xml

- name: Run E2E Tests
  run: |
    pytest tests/integration/test_end_to_end_ingestion.py -v --junitxml=e2e-results.xml
```

## Notification Hooks

Tests automatically send Slack notifications:
- **Work Started**: When tests begin
- **Progress**: Migration tests → E2E tests
- **Test Results**: Pass/fail counts
- **Blockers**: If tests fail

## Maintenance

### Adding New Source Types
1. Add sample documents to `migration_test_data.py`
2. Create ingestion test in `test_migration_multi_source.py`
3. Add E2E workflow test in `test_end_to_end_ingestion.py`

### Updating Schema
1. Update migration fixtures
2. Add schema validation tests
3. Verify backward compatibility
4. Test data migration path

## Documentation

- Migration Design: `/docs/database-schema-migration.md`
- Multi-Source Architecture: `/docs/multi-source-ingestion.md`
- Test Strategy: `/tests/integration/README_SEED_TESTS.md`

## Contact

For questions or issues:
- Create task in Task Master
- Post in `#synapse-testing` Slack channel
- Tag `TASK-19` in related issues
