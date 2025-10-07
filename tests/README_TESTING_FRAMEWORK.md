# Synapse Testing Framework

Comprehensive testing infrastructure for Synapse with async database support, external API mocks, and extensive test markers.

## Quick Start

```bash
# Run all tests
pytest

# Run unit tests only
pytest -m unit

# Run integration tests
pytest -m integration

# Run with coverage
pytest --cov=src/cortex --cov=src/neurogarden

# Run specific test categories
pytest -m "neural or knowledge_graph"
pytest -m "database and postgres"
pytest -m "external_api"
```

## Test Structure

```
tests/
├── conftest.py                    # Main pytest configuration
├── fixtures/                      # Database test fixtures
│   ├── database_fixtures.py      # PostgreSQL, Qdrant, Neo4j fixtures
│   └── __init__.py
├── mocks/                         # External API mocks
│   ├── external_apis.py          # Karakeep, Reddit, Firecrawl mocks
│   └── __init__.py
├── integration/                   # Integration tests
├── unit/                          # Unit tests
└── test_framework_validation.py  # Framework validation tests
```

## Available Fixtures

### Database Fixtures

#### PostgreSQL
```python
async def test_postgres_example(test_db_session):
    """Use async PostgreSQL test session"""
    result = await test_db_session.execute(text("SELECT 1"))
    assert result is not None

async def test_populated_db(populated_test_db):
    """Use pre-populated test database"""
    # Database has sample documents and search logs
```

#### Qdrant
```python
async def test_qdrant_example(test_qdrant_client):
    """Use Qdrant test client"""
    collections = await test_qdrant_client.get_collections()

async def test_qdrant_collection(test_qdrant_client, test_qdrant_collection):
    """Use pre-created test collection with sample vectors"""
    results = await test_qdrant_client.search(
        collection_name=test_qdrant_collection,
        query_vector=[0.1] * 384,
        limit=5
    )
```

#### Neo4j
```python
async def test_neo4j_example(test_neo4j_driver):
    """Use Neo4j test driver"""
    async with test_neo4j_driver.session() as session:
        result = await session.run("RETURN 1")

async def test_neo4j_graph(test_neo4j_graph):
    """Use pre-populated test graph with 11 relationship types"""
    # Graph has concepts and relationships
```

#### Redis
```python
async def test_redis_example(test_redis_client):
    """Use Redis test client"""
    await test_redis_client.set("key", "value")
    value = await test_redis_client.get("key")
    assert value == "value"
```

### External API Mocks

#### Karakeep API
```python
async def test_karakeep(mock_karakeep_api):
    """Mock Karakeep API"""
    notes = await mock_karakeep_api.get_notes(limit=10)
    note = await mock_karakeep_api.create_note({
        "title": "Test",
        "content": "Content"
    })
    graph = await mock_karakeep_api.get_graph()
```

#### Reddit API
```python
async def test_reddit(mock_reddit_api):
    """Mock Reddit API"""
    posts = await mock_reddit_api.get_subreddit_posts("MachineLearning")
    results = await mock_reddit_api.search_posts("AI")
    comments = await mock_reddit_api.get_comments(post_id)
```

#### Firecrawl API
```python
async def test_firecrawl(mock_firecrawl_api):
    """Mock Firecrawl API"""
    result = await mock_firecrawl_api.crawl_url("https://example.com")
    batch = await mock_firecrawl_api.batch_crawl([url1, url2])
```

### Test Data Fixtures

```python
def test_search_logs(sample_search_log_data, multiple_search_logs):
    """Sample search log data"""
    assert sample_search_log_data["query"] == "test query"
    assert len(multiple_search_logs) == 10

def test_documents(sample_document_data):
    """Sample document data"""
    assert sample_document_data["title"] == "Test Document"

def test_knowledge_graph(sample_knowledge_graph_data):
    """Sample knowledge graph data"""
    assert "concepts" in sample_knowledge_graph_data
    assert "relationships" in sample_knowledge_graph_data
```

### Performance Testing

```python
def test_performance(performance_monitor):
    """Monitor performance metrics"""
    performance_monitor.start()
    # ... do work ...
    elapsed = performance_monitor.stop()

    assert elapsed < 1.0  # Must complete in under 1 second
    performance_monitor.record_metric("latency", elapsed)
```

### Security Testing

```python
def test_security(security_test_payloads):
    """Test against common attack vectors"""
    for payload in security_test_payloads["sql_injection"]:
        # Test SQL injection protection
        result = sanitize_input(payload)
        assert not contains_sql_injection(result)

    for payload in security_test_payloads["xss"]:
        # Test XSS protection
        result = sanitize_html(payload)
        assert not contains_xss(result)
```

## Test Markers

### Core Markers
- `@pytest.mark.unit` - Unit tests (fast, no external dependencies)
- `@pytest.mark.integration` - Integration tests (require databases)
- `@pytest.mark.e2e` - End-to-end tests (full workflows)

### Database Markers
- `@pytest.mark.database` - Any database test
- `@pytest.mark.postgres` - PostgreSQL tests
- `@pytest.mark.neo4j` - Neo4j tests
- `@pytest.mark.qdrant` - Qdrant tests
- `@pytest.mark.redis` - Redis tests

### Feature Markers
- `@pytest.mark.api` - API endpoint tests
- `@pytest.mark.neural` - Neural processing tests
- `@pytest.mark.knowledge_graph` - Knowledge graph tests
- `@pytest.mark.external_api` - External API mock tests

### Quality Markers
- `@pytest.mark.performance` - Performance benchmarks
- `@pytest.mark.security` - Security tests
- `@pytest.mark.slow` - Tests taking >1 second
- `@pytest.mark.concurrent` - Concurrent/async tests

### Example Usage
```python
@pytest.mark.unit
@pytest.mark.neural
async def test_neural_processing():
    """Unit test for neural processing"""
    pass

@pytest.mark.integration
@pytest.mark.database
@pytest.mark.postgres
async def test_database_integration(test_db_session):
    """Integration test with PostgreSQL"""
    pass

@pytest.mark.e2e
@pytest.mark.performance
@pytest.mark.slow
async def test_end_to_end_workflow(performance_monitor):
    """End-to-end performance test"""
    pass
```

## Coverage Configuration

**Target: 80% coverage minimum**

```bash
# Generate HTML coverage report
pytest --cov=src/cortex --cov-report=html

# View report
open htmlcov/index.html

# Generate XML for CI/CD
pytest --cov=src/cortex --cov-report=xml

# Show missing lines
pytest --cov=src/cortex --cov-report=term-missing
```

## Environment Variables

### Test Databases
```bash
# PostgreSQL
export TEST_DATABASE_URL="postgresql+asyncpg://user:pass@localhost:5432/synapse_test"

# Qdrant
export TEST_QDRANT_HOST="localhost"
export TEST_QDRANT_PORT="6333"

# Neo4j
export TEST_NEO4J_URI="bolt://localhost:7687"
export TEST_NEO4J_USER="neo4j"
export TEST_NEO4J_PASSWORD="password"

# Redis
export TEST_REDIS_HOST="localhost"
export TEST_REDIS_PORT="6379"
```

## Validation

Run framework validation tests to ensure everything is working:

```bash
pytest tests/test_framework_validation.py -v
```

Expected output:
- ✅ All fixture tests pass
- ✅ All mock API tests pass
- ✅ All database fixture tests pass
- ✅ All marker tests pass

## Support

For issues or questions about the testing framework:
1. Check this README
2. Review test examples in `tests/test_framework_validation.py`
3. Check pytest.ini configuration
4. Consult conftest.py for fixture implementations
