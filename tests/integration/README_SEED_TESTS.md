# Seed Data Verification Tests

Comprehensive integration tests to verify seed data across PostgreSQL, Neo4j, and Qdrant databases.

## Test Coverage

### PostgreSQL Tests (6 tests)
- ✅ Document count (10-20 documents)
- ✅ Document field validation
- ✅ Diverse source types (pdf, epub, text, web)
- ✅ Metadata structure validation
- ✅ Chunks existence and distribution
- ✅ Concepts extraction verification

### Neo4j Tests (5 tests)
- ✅ Node count (50+ nodes)
- ✅ All 5 node types exist (Concept, Entity, Topic, Theme, Category)
- ✅ Relationship count (100+ relationships)
- ✅ All 11 relationship types exist
- ✅ Relationship properties validation (strength, confidence, created_at)
- ✅ Hierarchical structure (kind_of, part_of)

### Qdrant Tests (5 tests)
- ✅ Collection exists
- ✅ Vector count matches PostgreSQL chunks
- ✅ Embedding dimensions (384 for all-MiniLM-L6-v2)
- ✅ Payload structure validation
- ✅ Semantic search functionality

### Integration Tests (4 tests)
- ✅ Document ID consistency (PostgreSQL ↔ Qdrant)
- ✅ Concept references (PostgreSQL ↔ Neo4j)
- ✅ Chunk count consistency
- ✅ Processing completeness (80%+ processed)

## Prerequisites

### 1. Ensure databases are running

```bash
# Check Docker containers
docker-compose ps

# Start if needed
docker-compose up -d postgres neo4j qdrant redis
```

### 2. Run seed data script

```bash
# Execute seed data script (once created)
python scripts/seed_test_data.py
```

### 3. Verify database connections

```bash
# PostgreSQL
psql -h localhost -U cortex -d synapse -c "SELECT COUNT(*) FROM documents;"

# Neo4j
docker exec -it synapse-neo4j-1 cypher-shell -u neo4j -p neo4j_secure_2024 "MATCH (n) RETURN count(n);"

# Qdrant
curl http://localhost:6333/collections
```

## Running Tests

### Run all seed data tests

```bash
pytest tests/integration/test_seed_data.py -v
```

### Run specific test categories

```bash
# PostgreSQL tests only
pytest tests/integration/test_seed_data.py::TestPostgreSQLSeedData -v

# Neo4j tests only
pytest tests/integration/test_seed_data.py::TestNeo4jSeedData -v

# Qdrant tests only
pytest tests/integration/test_seed_data.py::TestQdrantSeedData -v

# Consistency tests only
pytest tests/integration/test_seed_data.py::TestDataConsistency -v
```

### Run with notifications

```bash
# Run with Slack notifications
python tests/integration/test_seed_data.py
```

### Run with detailed output

```bash
pytest tests/integration/test_seed_data.py -vv --tb=long
```

## Test Markers

Tests are marked for easy filtering:

```bash
# Run only PostgreSQL tests
pytest tests/integration/test_seed_data.py -m postgres

# Run only consistency tests
pytest tests/integration/test_seed_data.py -m consistency
```

## Expected Results

### All tests pass when:

1. **PostgreSQL** contains 10-20 documents with:
   - Valid titles and content
   - At least 2 diverse source types
   - Proper metadata structure
   - Chunks created for each document
   - Concepts extracted

2. **Neo4j** knowledge graph contains:
   - 50+ nodes of 5 types (Concept, Entity, Topic, Theme, Category)
   - 100+ relationships of 11 types
   - Proper relationship properties (strength: 0-1, confidence: 0-1)
   - Hierarchical structure (kind_of, part_of relationships)

3. **Qdrant** vector database contains:
   - 'chunks' collection exists
   - Vector count matches PostgreSQL chunks (±10%)
   - Embeddings are 384-dimensional
   - Valid payloads with text, document_id, chunk_index
   - Semantic search works

4. **Cross-database consistency**:
   - Document IDs match between PostgreSQL and Qdrant
   - Concepts exist in both PostgreSQL and Neo4j (20%+ overlap)
   - Chunk counts are accurate in documents table
   - 80%+ of documents are marked as processed

## Troubleshooting

### Test fails: "No documents found"
→ Run seed data script first

### Test fails: "Connection refused"
→ Start databases with `docker-compose up -d`

### Test fails: "Module not found"
→ Ensure you're running from project root

### Test fails: "Collection not found"
→ Qdrant collection needs to be created during seeding

### Test fails: "No relationships found"
→ Ensure relationalization layer (Layer 11) is working

## Integration with CI/CD

Add to `.github/workflows/test.yml`:

```yaml
- name: Run Seed Data Tests
  run: |
    docker-compose up -d postgres neo4j qdrant redis
    python scripts/seed_test_data.py
    pytest tests/integration/test_seed_data.py -v
  env:
    DATABASE_URL: postgresql+asyncpg://cortex:cortex_secure_2024@localhost:5432/synapse
    NEO4J_URI: bolt://localhost:7687
    QDRANT_HOST: localhost
    REDIS_HOST: localhost
```

## Files Created

1. **tests/integration/test_seed_data.py** - Main test file (20+ tests)
2. **tests/integration/conftest.py** - Pytest configuration for integration tests
3. **tests/integration/README_SEED_TESTS.md** - This documentation

## Related Documentation

- [15-Layer Pipeline Architecture](../../docs/integration/cognee/README.md)
- [11 Relationship Types](../../src/cortex/services/neo4j_handlers/relationship_handler.py)
- [Database Configuration](../../src/cortex/core/database.py)

## Next Steps

1. Create seed data generation script at `scripts/seed_test_data.py`
2. Run seed script to populate databases
3. Execute test suite to verify data integrity
4. Use test results to validate 15-layer pipeline
