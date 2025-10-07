# Logseq Bidirectional Sync Test Suite

## Overview

Comprehensive test suite for Logseq bidirectional sync integration covering unit tests, integration tests, API tests, and performance benchmarks.

## Test Structure

### 1. Unit Tests (17 tests)

#### Database Operations (6 tests)
- `test_create_page` - Create Logseq page in SQLite
- `test_read_page` - Read page with properties
- `test_update_page` - Update page name and timestamp
- `test_delete_page` - Delete page from database
- `test_create_blocks` - Create blocks linked to page
- `test_cascade_delete_blocks` - Verify cascade deletion

#### Data Transformation (4 tests)
- `test_logseq_page_to_synapse_document` - Page → Document conversion
- `test_logseq_block_to_synapse_chunk` - Block → Chunk conversion
- `test_synapse_document_to_logseq_page` - Document → Page conversion
- `test_synapse_chunk_to_logseq_block` - Chunk → Block conversion

#### Conflict Detection (5 tests)
- `test_detect_timestamp_conflict` - Detect conflicting timestamps
- `test_detect_content_conflict` - Detect content differences
- `test_resolve_conflict_prefer_latest` - Prefer latest timestamp
- `test_resolve_conflict_merge_properties` - Merge properties
- `test_no_conflict_when_only_one_updated` - No conflict on single update

#### Search Functionality (2 tests)
- `test_fts_search_logseq_content` - Full-text search in SQLite
- `test_vector_search_simulation` - Vector similarity search

### 2. Integration Tests (10 tests)

#### Sync to Synapse (2 tests)
- `test_sync_pages_to_documents` - Pages → Documents ingestion
- `test_sync_blocks_to_chunks` - Blocks → Chunks ingestion

#### Sync to Logseq (2 tests)
- `test_sync_documents_to_pages` - Documents → Pages export
- `test_sync_chunks_to_blocks` - Chunks → Blocks export

#### Bidirectional Sync (2 tests)
- `test_round_trip_consistency` - Data consistency round-trip
- `test_incremental_sync` - Only sync changed items

#### Neo4j Relationships (2 tests)
- `test_create_page_link_relationship` - Create graph relationships
- `test_delete_page_link_relationship` - Delete relationships

#### Concurrent Operations (2 tests)
- `test_concurrent_page_updates` - Handle concurrent updates
- `test_sync_locking_mechanism` - Verify locking mechanism

### 3. API Tests (8 tests)

#### Endpoint Structure (5 tests)
- `test_sync_to_synapse_endpoint_structure` - Logseq → Synapse API
- `test_sync_from_synapse_endpoint_structure` - Synapse → Logseq API
- `test_full_sync_endpoint_structure` - Bidirectional sync API
- `test_search_endpoint_structure` - Search API
- `test_stats_endpoint_structure` - Statistics API

#### Error Handling (3 tests)
- `test_invalid_db_path_error` - Invalid DB path handling
- `test_sync_conflict_error` - Conflict error response
- `test_rate_limit_error` - Rate limiting

### 4. Performance Tests (2 tests)

- `test_large_dataset_sync` - 1000 pages, 5000 blocks (< 5s)
- `test_incremental_sync_performance` - Changed items only (< 0.1s)

## Running Tests

### Run All Tests
```bash
pytest tests/integration/test_logseq_sync.py -v
```

### Run Specific Test Categories
```bash
# Unit tests only
pytest tests/integration/test_logseq_sync.py -k "TestLogseqDatabaseOperations or TestDataTransformation"

# Integration tests only
pytest tests/integration/test_logseq_sync.py -k "TestSyncToSynapse or TestSyncToLogseq"

# API tests only
pytest tests/integration/test_logseq_sync.py -k "TestSyncAPIEndpoints or TestAPIErrorHandling"

# Performance tests only
pytest tests/integration/test_logseq_sync.py -k "TestPerformance" -m benchmark
```

### Run with Coverage
```bash
pytest tests/integration/test_logseq_sync.py --cov=src/cortex/integrations/logseq --cov-report=html
```

## Test Fixtures

### Database Fixtures
- `test_logseq_db` - Temporary SQLite database with schema
- `sample_logseq_page` - Sample page data
- `sample_logseq_blocks` - Sample block data
- `sample_synapse_document` - Sample Synapse document
- `sample_synapse_chunks` - Sample chunks

### Test Data Generation
See `tests/fixtures/logseq_test_data.py` for:
- `generate_sample_pages(count)` - Generate N pages
- `generate_sample_blocks(page_id, count)` - Generate N blocks
- `generate_sample_synapse_documents(count)` - Generate N documents
- `generate_sample_synapse_chunks(doc_id, count)` - Generate N chunks
- `generate_mock_neo4j_relationships(count)` - Generate relationships

## Expected Results

### Coverage Targets
- Overall: 85%+
- Database operations: 90%+
- Data transformation: 95%+
- Sync logic: 80%+

### Performance Benchmarks
- Page creation: < 1ms per page
- Block insertion: < 0.5ms per block
- Full sync (1000 pages): < 5 seconds
- Incremental sync (10 changes): < 100ms
- Search query: < 50ms

## Test Data Scenarios

See `SYNC_SCENARIOS` in `tests/fixtures/logseq_test_data.py`:
1. **simple_page_sync** - Single page, no blocks
2. **page_with_blocks** - Page with 5 blocks
3. **multiple_pages** - 10 pages with 50 blocks
4. **incremental_sync** - 100 pages, 10 changed
5. **conflict_resolution** - 3 conflicted pages
6. **large_dataset** - 1000 pages, 5000 blocks

## Dependencies

Required packages:
```python
pytest>=8.0.0
pytest-asyncio>=0.21.0
aiosqlite>=0.19.0
sqlalchemy>=2.0.0
```

## Next Steps

1. Implement actual sync service matching test expectations
2. Add real Neo4j integration tests (currently mocked)
3. Add API endpoint implementations
4. Add authentication tests when auth is implemented
5. Add WebSocket real-time sync tests
6. Add conflict resolution UI tests

## Notes

- Tests use in-memory SQLite for speed
- Async fixtures require pytest-asyncio
- Performance tests marked with `@pytest.mark.benchmark`
- Neo4j tests currently test data structures (integration pending)
- API tests validate request/response structure (endpoints pending)
