# Testing Framework Quick Reference

Quick reference guide for developers working with the Synapse testing framework.

---

## Test Execution Commands

```bash
# Fast unit tests only (recommended for development)
pytest tests/unit -v

# Integration tests (requires databases)
pytest tests/integration -v

# All tests with coverage report
pytest tests/ -v --cov=src --cov-report=html

# Run specific test categories
pytest -m unit                    # Unit tests only
pytest -m integration             # Integration tests
pytest -m "not slow"              # Skip slow tests
pytest -m performance             # Performance benchmarks
pytest -m security                # Security tests
pytest -m "unit and not slow"     # Fast unit tests only

# Parallel execution (faster)
pytest tests/unit -n auto         # Use all CPU cores

# Development shortcuts
pytest tests/ -x                  # Stop on first failure
pytest tests/ --lf                # Re-run last failed
pytest tests/ --ff                # Failed first, then others
pytest tests/unit -k "test_karakeep"  # Run tests matching pattern

# Coverage reports
pytest --cov=src --cov-report=html     # HTML report in htmlcov/
pytest --cov=src --cov-report=term-missing  # Terminal report
open htmlcov/index.html           # View HTML coverage report
```

---

## Test Markers Reference

| Marker | Purpose | Example |
|--------|---------|---------|
| `@pytest.mark.unit` | Fast, isolated unit tests | `@pytest.mark.unit` |
| `@pytest.mark.integration` | Tests requiring databases | `@pytest.mark.integration` |
| `@pytest.mark.e2e` | End-to-end workflows | `@pytest.mark.e2e` |
| `@pytest.mark.performance` | Performance benchmarks | `@pytest.mark.performance` |
| `@pytest.mark.security` | Security tests | `@pytest.mark.security` |
| `@pytest.mark.slow` | Tests >1 second | `@pytest.mark.slow` |
| `@pytest.mark.asyncio` | Async test functions | `@pytest.mark.asyncio` |
| `@pytest.mark.postgres` | PostgreSQL tests | `@pytest.mark.postgres` |
| `@pytest.mark.neo4j` | Neo4j graph tests | `@pytest.mark.neo4j` |
| `@pytest.mark.qdrant` | Qdrant vector tests | `@pytest.mark.qdrant` |
| `@pytest.mark.redis` | Redis cache tests | `@pytest.mark.redis` |

---

## Common Test Patterns

### Unit Test Pattern (Mocked Dependencies)

```python
import pytest
from unittest.mock import AsyncMock

@pytest.mark.unit
@pytest.mark.asyncio
async def test_karakeep_ingester(mock_karakeep_api):
    """Test Karakeep ingestion with mocked API"""
    from src.cortex.ingestion.karakeep_ingester import KarakeepIngester

    ingester = KarakeepIngester(client=mock_karakeep_api)

    # Execute
    result = await ingester.ingest_bookmark("bm_123")

    # Assert
    assert result["status"] == "success"
    assert result["document_id"] is not None
```

### Integration Test Pattern (Real Databases)

```python
import pytest

@pytest.mark.integration
@pytest.mark.postgres
@pytest.mark.asyncio
async def test_document_storage(test_db_session, sample_document_data):
    """Test document storage in PostgreSQL"""
    from src.cortex.services.document_service import DocumentService

    service = DocumentService(db_session=test_db_session)

    # Execute
    doc = await service.create_document(sample_document_data)

    # Assert
    assert doc.id is not None
    assert doc.title == sample_document_data["title"]

    # Verify in database
    retrieved = await service.get_document(doc.id)
    assert retrieved.id == doc.id
```

### Multi-Database Test Pattern

```python
import pytest

@pytest.mark.integration
@pytest.mark.asyncio
async def test_full_ingestion_pipeline(
    test_db_session,
    test_neo4j_graph,
    test_qdrant_collection,
    test_redis_client
):
    """Test complete ingestion across all databases"""
    from src.cortex.services.ingestion_pipeline import IngestionPipeline

    pipeline = IngestionPipeline(
        postgres=test_db_session,
        neo4j=test_neo4j_graph,
        qdrant_collection=test_qdrant_collection,
        redis=test_redis_client
    )

    # Execute
    result = await pipeline.ingest_document({
        "title": "Test Document",
        "content": "Test content...",
        "source": "test"
    })

    # Assert PostgreSQL
    assert result["postgres_doc_id"] is not None

    # Assert Neo4j
    graph_node = await test_neo4j_graph.run(
        "MATCH (n:Document {id: $id}) RETURN n",
        id=result["postgres_doc_id"]
    )
    assert graph_node is not None

    # Assert Qdrant
    # ... vector search validation

    # Assert Redis cache
    cached = await test_redis_client.get(f"doc:{result['postgres_doc_id']}")
    assert cached is not None
```

---

## Fixture Reference

### Database Fixtures

```python
# PostgreSQL
test_postgres_engine        # Async SQLAlchemy engine
test_db_session            # Async session with rollback
populated_test_db          # Pre-seeded with sample data

# Neo4j
test_neo4j_driver          # Async Neo4j driver
test_neo4j_graph           # Session with sample graph data

# Qdrant
test_qdrant_client         # Async Qdrant client
test_qdrant_collection     # Temporary test collection

# Redis
test_redis_client          # Async Redis client with auto-flush
```

### Mock Fixtures

```python
# External APIs
mock_karakeep_api          # Mock Karakeep client
mock_reddit_api            # Mock Reddit client
mock_firecrawl_api         # Mock Firecrawl client
all_api_mocks              # All mocks combined

# Test Data
sample_document_data       # Sample document
sample_search_log_data     # Sample search log
sample_knowledge_graph_data  # Sample graph data
multiple_search_logs       # Multiple search logs
```

### Utility Fixtures

```python
performance_monitor        # Performance metrics tracker
security_test_payloads     # Common security attack payloads
```

---

## Writing New Tests

### 1. Choose Test Category

**Unit Test** - Fast, no external dependencies
```python
# tests/unit/cortex/services/test_my_service.py
import pytest

@pytest.mark.unit
def test_my_function():
    # Arrange
    input_data = {"key": "value"}

    # Act
    result = my_function(input_data)

    # Assert
    assert result == expected_output
```

**Integration Test** - Real databases, component interaction
```python
# tests/integration/test_my_integration.py
import pytest

@pytest.mark.integration
@pytest.mark.asyncio
async def test_my_integration(test_db_session):
    # Test with real database
    pass
```

**E2E Test** - Full workflow
```python
# tests/e2e/test_my_workflow.py
import pytest

@pytest.mark.e2e
@pytest.mark.asyncio
async def test_complete_workflow(full_database_stack):
    # Test end-to-end flow
    pass
```

### 2. Use Appropriate Fixtures

- **Unit tests:** Use mocks (`mock_karakeep_api`, `mock_reddit_api`)
- **Integration tests:** Use real databases (`test_db_session`, `test_neo4j_graph`)
- **E2E tests:** Use `full_database_stack` or `seeded_database_stack`

### 3. Follow AAA Pattern

```python
@pytest.mark.unit
def test_example():
    # Arrange - Set up test data and mocks
    input_data = {"key": "value"}

    # Act - Execute the function being tested
    result = function_under_test(input_data)

    # Assert - Verify the result
    assert result == expected_output
```

---

## Debugging Tests

### Run Single Test

```bash
# Run specific test file
pytest tests/unit/cortex/test_karakeep.py -v

# Run specific test function
pytest tests/unit/cortex/test_karakeep.py::test_karakeep_client_init -v

# Run specific test class
pytest tests/unit/cortex/test_karakeep.py::TestKarakeepClient -v
```

### Debugging with PDB

```python
@pytest.mark.unit
def test_with_debugger():
    import pdb; pdb.set_trace()  # Breakpoint
    result = function_under_test()
    assert result == expected
```

Or use pytest's built-in debugger:

```bash
# Drop into debugger on failure
pytest tests/ --pdb

# Drop into debugger on first failure
pytest tests/ --pdb -x
```

### Verbose Output

```bash
# Show print statements
pytest tests/ -v -s

# Show local variables on failure
pytest tests/ -v --showlocals

# Show full diff on assertion failures
pytest tests/ -v --tb=long
```

---

## Coverage Troubleshooting

### Check Coverage for Specific Module

```bash
pytest tests/ --cov=src/cortex/services/karakeep_service.py --cov-report=term-missing
```

### Generate Coverage Report

```bash
# Generate HTML report
pytest tests/ --cov=src --cov-report=html

# Open in browser
open htmlcov/index.html

# View uncovered lines
pytest tests/ --cov=src --cov-report=term-missing
```

### Exclude Files from Coverage

Edit `.coveragerc`:
```ini
[run]
omit =
    */tests/*
    */migrations/*
    */venv/*
```

---

## CI/CD Integration

### Local Pre-commit Check

```bash
# Run fast unit tests before commit
pytest tests/unit -x

# Check coverage threshold
pytest tests/ --cov=src --cov-fail-under=80
```

### GitHub Actions Workflow

Tests run automatically on:
- Push to any branch
- Pull requests
- Manual workflow dispatch

**Services available in CI:**
- PostgreSQL on port 5433
- Neo4j on port 7688
- Qdrant on port 6334
- Redis on port 6380

---

## Performance Testing

### Run Performance Benchmarks

```bash
# Run all performance tests
pytest tests/performance -v

# Run with benchmark plugin
pytest tests/performance --benchmark-only

# Generate benchmark report
pytest tests/performance --benchmark-autosave
```

### Load Testing

```bash
# Install Locust
pip install locust

# Run load tests
cd tests/performance
locust -f locustfile.py --host http://localhost:8000

# Open Locust UI
# Navigate to http://localhost:8089
```

---

## Security Testing

### Run Security Tests

```bash
# Run all security tests
pytest tests/security -v

# Test authentication
pytest tests/security/test_authentication.py -v

# Test input validation
pytest tests/security/test_input_validation.py -v
```

### Dependency Security Scan

```bash
# Install safety
pip install safety

# Scan dependencies
safety check --file src/cortex/requirements.txt

# Scan code with Bandit
pip install bandit
bandit -r src/ -f json -o bandit-report.json
```

---

## Common Issues and Solutions

### Issue: `ImportError: attempted relative import with no known parent package`

**Solution:** Run pytest from project root:
```bash
cd /path/to/synapse
pytest tests/unit/cortex/test_module.py
```

### Issue: `asyncio.run() cannot be called from a running event loop`

**Solution:** Use `@pytest.mark.asyncio` instead of `asyncio.run()`:
```python
@pytest.mark.asyncio
async def test_my_async_function():
    result = await my_async_function()
    assert result == expected
```

### Issue: Database tests fail with connection errors

**Solution:** Ensure databases are running:
```bash
# Check PostgreSQL
docker ps | grep postgres

# Check Neo4j
docker ps | grep neo4j

# Check Qdrant
docker ps | grep qdrant

# Check Redis
docker ps | grep redis
```

### Issue: Tests pass locally but fail in CI

**Solution:** Check environment variables and database URLs in CI configuration.

---

## Best Practices

1. **Keep tests independent** - No test should depend on another test's execution
2. **Use descriptive names** - `test_karakeep_client_handles_rate_limiting` not `test_karakeep_1`
3. **One assertion per test** - Easier to debug failures
4. **Mock external dependencies** - Don't call real APIs in unit tests
5. **Clean up after tests** - Use fixtures with teardown logic
6. **Test error cases** - Not just happy paths
7. **Use parametrize for similar tests** - DRY principle
8. **Keep tests fast** - Unit tests <100ms, integration <5s
9. **Document complex tests** - Add docstrings explaining "why"
10. **Update tests with code changes** - Keep tests in sync

---

## Additional Resources

- **Full Architecture:** `docs/testing/TESTING_FRAMEWORK_ARCHITECTURE.md`
- **Mock Services:** `tests/utils/mock_services.py`
- **Fixtures Reference:** `tests/conftest.py`
- **Pytest Documentation:** https://docs.pytest.org/
- **pytest-asyncio:** https://pytest-asyncio.readthedocs.io/
