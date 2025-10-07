# Testing Framework Architecture - Synapse Project

**Document Version:** 1.0
**Date:** 2025-10-04
**Author:** System Architecture Designer
**Target Coverage:** 80%+ overall, 95%+ for critical paths

---

## Executive Summary

This document defines a comprehensive testing framework architecture for the Synapse project, supporting multi-source ingestion (Karakeep, Reddit, Firecrawl), 15-layer neural processing, and complex database interactions (PostgreSQL, Neo4j, Qdrant, Redis).

**Key Design Principles:**
1. **Isolation** - Tests don't interfere with each other
2. **Repeatability** - Same inputs produce same outputs
3. **Performance** - Fast unit tests, optimized integration tests
4. **Coverage** - 80%+ overall, 95%+ for critical business logic
5. **Async-First** - Native support for async/await patterns

---

## 1. Test Structure Organization

### 1.1 Directory Structure

```
tests/
├── unit/                           # Fast, isolated tests
│   ├── cortex/
│   │   ├── api/                   # API route handlers
│   │   ├── services/              # Business logic services
│   │   ├── ingestion/             # Ingestion adapters
│   │   └── integrations/          # External API clients
│   ├── neurogarden/               # Frontend unit tests
│   └── neural_processor/          # Neural processing logic
│
├── integration/                    # Component interaction tests
│   ├── karakeep/                  # Karakeep integration flows
│   ├── reddit/                    # Reddit integration flows
│   ├── logseq_realtime/           # Logseq sync integration
│   ├── obsidian/                  # Obsidian integration
│   ├── cognee/                    # Cognee 15-layer pipeline
│   └── database/                  # Cross-database consistency
│
├── e2e/                           # End-to-end workflows
│   ├── test_complete_workflows.py
│   ├── test_ingestion_to_graph.py
│   └── test_search_to_retrieval.py
│
├── performance/                   # Performance benchmarks
│   ├── test_load_performance.py
│   ├── test_concurrent_ingestion.py
│   └── test_neural_processing_speed.py
│
├── security/                      # Security tests
│   ├── test_authentication.py
│   ├── test_authorization.py
│   ├── test_input_validation.py
│   └── test_api_security.py
│
├── resilience/                    # Resilience tests
│   ├── test_error_recovery.py
│   ├── test_circuit_breakers.py
│   └── test_retry_mechanisms.py
│
├── fixtures/                      # Shared test data
│   ├── karakeep/                  # Karakeep sample data
│   ├── reddit/                    # Reddit sample data
│   ├── logseq_test_data.py
│   └── migration_test_data.py
│
├── utils/                         # Test utilities
│   ├── mock_services.py           # Mock external services
│   ├── test_data_factory.py      # Test data generators
│   └── test_runner.py             # Custom test runners
│
└── conftest.py                    # Global pytest configuration
```

### 1.2 Test Categorization Strategy

| Category | Scope | Speed | Database | Coverage Target |
|----------|-------|-------|----------|-----------------|
| **Unit** | Single function/class | <100ms | None (mocked) | 85-90% |
| **Integration** | 2-4 components | <5s | Test DB | 75-80% |
| **E2E** | Full workflows | <30s | Test DB | 60-70% |
| **Performance** | System load | Variable | Test DB | 50-60% |
| **Security** | Vulnerabilities | <10s | Test DB | 90-95% |

---

## 2. Mock Strategy for External APIs

### 2.1 Comprehensive Mock Service Architecture

**Design Pattern:** Centralized mock factory with realistic behavior simulation

**Location:** `tests/utils/mock_services.py` (already implemented)

**Key Mock Services:**

#### 2.1.1 Karakeep API Mock
```python
class MockKarakeepClient:
    """Mock Karakeep API with realistic bookmark data"""

    Features:
    - Bookmark CRUD operations
    - Tag-based filtering
    - Quality scoring simulation
    - Pagination with cursors
    - Rate limiting simulation
    - Error injection (configurable failure rate)

    Usage:
    mock_client = create_mock_karakeep_client(failure_rate=0.1)
    bookmarks = await mock_client.get_bookmarks(limit=50)
```

#### 2.1.2 Reddit API Mock
```python
class MockRedditClient:
    """Mock Reddit API (PRAW/asyncpraw)"""

    Features:
    - Submission fetching
    - Comment tree with replace_more
    - Subreddit crawling (hot/new/top)
    - User content retrieval
    - Rate limiting (60/min)
    - NSFW filtering
    - Deleted content handling

    Usage:
    mock_reddit = create_mock_reddit_client()
    submissions = await mock_reddit.subreddit('MachineLearning').hot(limit=25)
```

#### 2.1.3 Firecrawl API Mock
```python
class MockFirecrawlClient:
    """Mock Firecrawl web scraping service"""

    Features:
    - URL scraping with metadata
    - Content extraction
    - JavaScript rendering simulation
    - Error handling (404, timeout, etc.)

    Usage:
    mock_firecrawl = create_mock_firecrawl_client()
    content = await mock_firecrawl.scrape('https://example.com')
```

#### 2.1.4 AI Service Mock (Anthropic Claude)
```python
class MockAnthropicClient:
    """Mock Anthropic API with contextual responses"""

    Features:
    - Context-aware response generation
    - Concept extraction (JSON structured)
    - Sentiment analysis
    - Quality assessment
    - Relationship identification
    - Configurable delays and failures

    Usage:
    mock_ai = create_mock_anthropic_client(failure_rate=0.05)
    response = await mock_ai.messages.create(
        model="claude-3-sonnet-20240229",
        messages=[{"role": "user", "content": "Analyze concepts"}]
    )
```

### 2.2 Mock Strategy Best Practices

**Principle 1: Realistic Behavior**
- Mock services simulate actual API behavior (delays, pagination, errors)
- Use representative sample data
- Include edge cases (empty results, rate limits, network errors)

**Principle 2: Deterministic by Default**
- Disable random failures by default (`failure_rate=0.0`)
- Enable for resilience testing only
- Seed random generators for reproducibility

**Principle 3: Environment-Based Configuration**
```python
# conftest.py
@pytest.fixture
def mock_environment(request):
    """Create mock environment based on test marker"""
    if 'resilience' in request.keywords:
        return create_full_mock_environment(error_rate=0.2)
    else:
        return create_full_mock_environment(error_rate=0.0)
```

**Principle 4: Hybrid Testing (Real + Mock)**
```python
# Use environment variables to toggle real vs mock APIs
KARAKEEP_TEST_MODE = os.getenv("KARAKEEP_TEST_MODE", "mock")  # mock | real

@pytest.fixture
async def karakeep_client():
    if KARAKEEP_TEST_MODE == "real":
        return KarakeepClient()  # Real API (for integration tests)
    else:
        return create_mock_karakeep_client()  # Mock (for unit tests)
```

---

## 3. Test Database Fixtures with Async Support

### 3.1 Multi-Database Fixture Architecture

**Challenge:** Synapse uses 4 database systems simultaneously:
1. PostgreSQL (structured data, documents)
2. Neo4j (knowledge graph, relationships)
3. Qdrant (vector embeddings, semantic search)
4. Redis (caching, rate limiting, state management)

**Solution:** Isolated test databases with async cleanup

### 3.2 PostgreSQL Fixtures

**Strategy:** In-memory SQLite for unit tests, Dockerized PostgreSQL for integration tests

```python
# tests/conftest.py

import pytest
import asyncio
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from src.cortex.database import Base

@pytest.fixture(scope="session")
def event_loop():
    """Create event loop for async tests"""
    loop = asyncio.get_event_loop_policy().new_event_loop()
    yield loop
    loop.close()


# UNIT TESTS: SQLite in-memory
@pytest.fixture(scope="function")
async def unit_test_db():
    """Fast in-memory database for unit tests"""
    engine = create_async_engine(
        "sqlite+aiosqlite:///:memory:",
        echo=False,
        connect_args={"check_same_thread": False}
    )

    # Create all tables
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    # Create session factory
    async_session = sessionmaker(
        engine, class_=AsyncSession, expire_on_commit=False
    )

    async with async_session() as session:
        yield session

    # Cleanup
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    await engine.dispose()


# INTEGRATION TESTS: Dockerized PostgreSQL
@pytest.fixture(scope="session")
async def integration_test_db():
    """PostgreSQL database for integration tests"""
    # Use Docker testcontainers or dedicated test database
    DATABASE_URL = "postgresql+asyncpg://test:test@localhost:5433/synapse_test"

    engine = create_async_engine(DATABASE_URL, echo=False)

    # Create all tables
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    yield engine

    # Cleanup
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    await engine.dispose()


@pytest.fixture(scope="function")
async def db_session(integration_test_db):
    """Database session with transaction rollback"""
    async_session = sessionmaker(
        integration_test_db, class_=AsyncSession, expire_on_commit=False
    )

    async with async_session() as session:
        # Begin nested transaction
        async with session.begin():
            yield session
            # Automatic rollback on exit
            await session.rollback()
```

### 3.3 Neo4j Fixtures

**Strategy:** Isolated Neo4j database with label-based cleanup

```python
# tests/fixtures/neo4j_fixtures.py

import pytest
from neo4j import AsyncGraphDatabase
import os

@pytest.fixture(scope="session")
async def neo4j_driver():
    """Neo4j driver for integration tests"""
    uri = os.getenv("NEO4J_TEST_URI", "bolt://localhost:7688")
    user = os.getenv("NEO4J_TEST_USER", "neo4j")
    password = os.getenv("NEO4J_TEST_PASSWORD", "test_password")

    driver = AsyncGraphDatabase.driver(uri, auth=(user, password))

    yield driver

    await driver.close()


@pytest.fixture(scope="function")
async def neo4j_session(neo4j_driver):
    """Neo4j session with automatic cleanup"""
    async with neo4j_driver.session() as session:
        # Mark all test data with special label
        await session.run("CREATE CONSTRAINT test_node_unique IF NOT EXISTS FOR (n:TestNode) REQUIRE n.test_id IS UNIQUE")

        yield session

        # Cleanup: Delete all nodes with TestNode label
        await session.run("MATCH (n:TestNode) DETACH DELETE n")


@pytest.fixture
async def clean_neo4j(neo4j_session):
    """Ensure clean Neo4j state before test"""
    # Delete all test relationships
    await neo4j_session.run("MATCH ()-[r:TEST_REL]->() DELETE r")

    yield

    # Additional cleanup if needed
    await neo4j_session.run("MATCH (n:TestNode) DETACH DELETE n")
```

### 3.4 Qdrant Fixtures

**Strategy:** Temporary collections with auto-deletion

```python
# tests/fixtures/qdrant_fixtures.py

import pytest
from qdrant_client import AsyncQdrantClient
from qdrant_client.models import Distance, VectorParams
import uuid

@pytest.fixture(scope="session")
async def qdrant_client():
    """Qdrant client for tests"""
    client = AsyncQdrantClient(
        host=os.getenv("QDRANT_TEST_HOST", "localhost"),
        port=int(os.getenv("QDRANT_TEST_PORT", 6334))
    )

    yield client

    await client.close()


@pytest.fixture(scope="function")
async def test_collection(qdrant_client):
    """Temporary Qdrant collection for test"""
    collection_name = f"test_{uuid.uuid4().hex[:8]}"

    # Create collection
    await qdrant_client.create_collection(
        collection_name=collection_name,
        vectors_config=VectorParams(size=384, distance=Distance.COSINE)
    )

    yield collection_name

    # Cleanup: Delete collection
    await qdrant_client.delete_collection(collection_name)


@pytest.fixture
async def seeded_collection(qdrant_client, test_collection):
    """Collection with sample vectors"""
    import numpy as np

    # Insert sample vectors
    vectors = [np.random.rand(384).tolist() for _ in range(10)]
    payloads = [{"text": f"Sample document {i}"} for i in range(10)]

    await qdrant_client.upsert(
        collection_name=test_collection,
        points=[
            {"id": i, "vector": vectors[i], "payload": payloads[i]}
            for i in range(10)
        ]
    )

    yield test_collection
```

### 3.5 Redis Fixtures

**Strategy:** Isolated Redis database with automatic flushing

```python
# tests/fixtures/redis_fixtures.py

import pytest
import redis.asyncio as redis

@pytest.fixture(scope="session")
async def redis_client():
    """Redis client for tests"""
    client = await redis.from_url(
        os.getenv("REDIS_TEST_URL", "redis://localhost:6380/15"),  # Use DB 15 for tests
        encoding="utf-8",
        decode_responses=True
    )

    yield client

    await client.close()


@pytest.fixture(scope="function")
async def clean_redis(redis_client):
    """Flush Redis before each test"""
    await redis_client.flushdb()

    yield redis_client

    # Cleanup
    await redis_client.flushdb()


@pytest.fixture
async def redis_with_cache(clean_redis):
    """Redis with pre-populated cache data"""
    # Insert sample cache entries
    await clean_redis.set("test:key1", "value1", ex=300)
    await clean_redis.set("test:key2", "value2", ex=300)

    yield clean_redis
```

### 3.6 Combined Multi-Database Fixture

**Strategy:** Orchestrate all databases together

```python
# tests/conftest.py

@pytest.fixture(scope="function")
async def full_database_stack(db_session, neo4j_session, test_collection, clean_redis):
    """Complete database environment for integration tests"""
    return {
        "postgres": db_session,
        "neo4j": neo4j_session,
        "qdrant_collection": test_collection,
        "redis": clean_redis
    }


@pytest.fixture
async def seeded_database_stack(full_database_stack, sample_documents):
    """Database stack with sample data"""
    # Seed PostgreSQL
    for doc in sample_documents:
        full_database_stack["postgres"].add(doc)
    await full_database_stack["postgres"].commit()

    # Seed Neo4j knowledge graph
    await seed_neo4j_graph(full_database_stack["neo4j"], sample_documents)

    # Seed Qdrant vectors
    await seed_qdrant_vectors(full_database_stack["qdrant_collection"], sample_documents)

    yield full_database_stack
```

---

## 4. Coverage Configuration and CI/CD Integration

### 4.1 Coverage Configuration

**File:** `pytest.ini` (already configured, see analysis)

**Current Configuration:**
```ini
[pytest]
addopts =
    --cov=src/cortex
    --cov=src/neurogarden
    --cov-report=term-missing
    --cov-report=html:htmlcov
    --cov-report=xml
    --cov-fail-under=80
```

**Enhanced Coverage Strategy:**

```ini
# .coveragerc
[run]
source = src
omit =
    */tests/*
    */venv/*
    */migrations/*
    */__pycache__/*
    */conftest.py

[report]
precision = 2
show_missing = True
skip_covered = False

# Critical path coverage targets
fail_under = 80

[html]
directory = htmlcov

[xml]
output = coverage.xml
```

### 4.2 Coverage Targets by Module

| Module | Coverage Target | Rationale |
|--------|----------------|-----------|
| **Ingestion Pipeline** | 95% | Critical business logic |
| **API Routes** | 90% | User-facing endpoints |
| **Knowledge Graph** | 95% | Data integrity critical |
| **Neural Processing** | 90% | Complex algorithms |
| **Database Services** | 85% | CRUD operations |
| **External Integrations** | 80% | API client wrappers |
| **Utilities** | 75% | Helper functions |

### 4.3 CI/CD Pipeline Integration

**Platform:** GitHub Actions (or GitLab CI)

**Workflow:** `.github/workflows/test.yml`

```yaml
name: Test Suite

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest

    services:
      postgres:
        image: postgres:15
        env:
          POSTGRES_USER: test
          POSTGRES_PASSWORD: test
          POSTGRES_DB: synapse_test
        ports:
          - 5433:5432
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5

      neo4j:
        image: neo4j:5.15
        env:
          NEO4J_AUTH: neo4j/test_password
        ports:
          - 7688:7687

      qdrant:
        image: qdrant/qdrant:latest
        ports:
          - 6334:6333

      redis:
        image: redis:7-alpine
        ports:
          - 6380:6379

    steps:
      - uses: actions/checkout@v3

      - name: Set up Python
        uses: actions/setup-python@v4
        with:
          python-version: '3.10'

      - name: Install dependencies
        run: |
          pip install -r src/cortex/requirements.txt
          pip install pytest pytest-asyncio pytest-cov

      - name: Run unit tests
        run: |
          pytest tests/unit -v --cov=src --cov-report=xml
        env:
          DATABASE_URL: postgresql+asyncpg://test:test@localhost:5433/synapse_test
          NEO4J_URI: bolt://localhost:7688
          QDRANT_HOST: localhost
          QDRANT_PORT: 6334
          REDIS_URL: redis://localhost:6380

      - name: Run integration tests
        run: |
          pytest tests/integration -v --cov=src --cov-append --cov-report=xml

      - name: Run e2e tests
        run: |
          pytest tests/e2e -v --cov=src --cov-append --cov-report=xml

      - name: Upload coverage to Codecov
        uses: codecov/codecov-action@v3
        with:
          file: ./coverage.xml
          flags: unittests
          name: codecov-synapse
```

### 4.4 Pre-commit Hooks

**File:** `.pre-commit-config.yaml`

```yaml
repos:
  - repo: local
    hooks:
      - id: pytest-check
        name: pytest-check
        entry: pytest tests/unit -x  # Fast unit tests only
        language: system
        pass_filenames: false
        always_run: true

      - id: coverage-check
        name: coverage-check
        entry: pytest --cov=src --cov-fail-under=80
        language: system
        pass_filenames: false
        always_run: true
```

---

## 5. Performance and Security Testing Approach

### 5.1 Performance Testing Strategy

**Framework:** pytest + pytest-benchmark + locust

**Objectives:**
1. **Latency Testing** - API response times <500ms
2. **Throughput Testing** - Handle 100 concurrent ingestions
3. **Load Testing** - 1000 requests/second sustained
4. **Neural Processing Speed** - <30s for 10-page document

#### 5.1.1 API Performance Tests

```python
# tests/performance/test_api_performance.py

import pytest
from httpx import AsyncClient
import asyncio

@pytest.mark.performance
@pytest.mark.asyncio
async def test_ingestion_endpoint_latency(benchmark):
    """Test ingestion API latency under load"""
    async with AsyncClient(base_url="http://localhost:8000") as client:

        async def ingest_document():
            response = await client.post(
                "/api/v1/ingest",
                json={"url": "https://example.com/article"}
            )
            return response.json()

        # Benchmark: should complete in <2s
        result = benchmark(asyncio.run, ingest_document())
        assert benchmark.stats.median < 2.0  # 2 seconds max


@pytest.mark.performance
@pytest.mark.asyncio
async def test_concurrent_ingestion(db_session):
    """Test system under concurrent ingestion load"""
    tasks = []

    for i in range(100):  # 100 concurrent ingestions
        task = ingest_document_async(f"https://example.com/doc{i}")
        tasks.append(task)

    results = await asyncio.gather(*tasks)

    # Assert: All completed successfully
    assert len(results) == 100
    assert all(r["status"] == "success" for r in results)
```

#### 5.1.2 Neural Processing Performance

```python
# tests/performance/test_neural_processing_speed.py

import pytest
import time
from src.cortex.services.neural_engine import NeuralProcessor

@pytest.mark.performance
@pytest.mark.asyncio
async def test_15_layer_pipeline_speed():
    """Test 15-layer neural processing pipeline speed"""
    processor = NeuralProcessor()

    # 10-page document (~5000 words)
    sample_doc = generate_sample_document(pages=10, words_per_page=500)

    start = time.time()
    result = await processor.process_all_layers(sample_doc)
    elapsed = time.time() - start

    # Target: <30 seconds for 10-page document
    assert elapsed < 30.0, f"Processing took {elapsed}s (target: <30s)"

    # Verify all 15 layers completed
    assert result["layers_completed"] == 15
```

#### 5.1.3 Load Testing with Locust

```python
# tests/performance/locustfile.py

from locust import HttpUser, task, between
import random

class SynapseUser(HttpUser):
    wait_time = between(1, 3)

    @task(3)
    def search_documents(self):
        """Search for documents (high frequency)"""
        query = random.choice(["machine learning", "neural networks", "AI"])
        self.client.get(f"/api/v1/search?q={query}")

    @task(2)
    def fetch_document(self):
        """Fetch specific document (medium frequency)"""
        doc_id = random.randint(1, 1000)
        self.client.get(f"/api/v1/documents/{doc_id}")

    @task(1)
    def ingest_bookmark(self):
        """Ingest new bookmark (low frequency)"""
        self.client.post(
            "/api/v1/ingest/karakeep",
            json={"bookmark_id": f"bm_{random.randint(1, 10000)}"}
        )

# Run: locust -f tests/performance/locustfile.py --host http://localhost:8000
```

### 5.2 Security Testing Strategy

**Framework:** pytest + safety + bandit + OWASP ZAP

**Objectives:**
1. **Authentication** - Verify JWT token validation
2. **Authorization** - Test role-based access control
3. **Input Validation** - SQL injection, XSS prevention
4. **API Security** - Rate limiting, CORS, CSRF protection

#### 5.2.1 Authentication Tests

```python
# tests/security/test_authentication.py

import pytest
from httpx import AsyncClient
import jwt

@pytest.mark.security
@pytest.mark.asyncio
async def test_jwt_token_validation():
    """Test JWT token validation"""
    async with AsyncClient(base_url="http://localhost:8000") as client:

        # Valid token
        valid_token = generate_test_jwt(user_id=1, role="user")
        response = await client.get(
            "/api/v1/documents",
            headers={"Authorization": f"Bearer {valid_token}"}
        )
        assert response.status_code == 200

        # Invalid token
        invalid_token = "invalid.jwt.token"
        response = await client.get(
            "/api/v1/documents",
            headers={"Authorization": f"Bearer {invalid_token}"}
        )
        assert response.status_code == 401

        # Expired token
        expired_token = generate_test_jwt(user_id=1, exp=-3600)  # Expired 1 hour ago
        response = await client.get(
            "/api/v1/documents",
            headers={"Authorization": f"Bearer {expired_token}"}
        )
        assert response.status_code == 401


@pytest.mark.security
@pytest.mark.asyncio
async def test_unauthorized_access():
    """Test unauthorized access is blocked"""
    async with AsyncClient(base_url="http://localhost:8000") as client:

        # No token
        response = await client.get("/api/v1/admin/users")
        assert response.status_code == 401

        # Valid token but insufficient role
        user_token = generate_test_jwt(user_id=2, role="user")
        response = await client.get(
            "/api/v1/admin/users",
            headers={"Authorization": f"Bearer {user_token}"}
        )
        assert response.status_code == 403  # Forbidden
```

#### 5.2.2 Input Validation Tests

```python
# tests/security/test_input_validation.py

import pytest
from httpx import AsyncClient

@pytest.mark.security
@pytest.mark.asyncio
async def test_sql_injection_prevention():
    """Test SQL injection prevention"""
    async with AsyncClient(base_url="http://localhost:8000") as client:

        # SQL injection attempts
        malicious_queries = [
            "' OR '1'='1",
            "1; DROP TABLE documents--",
            "1' UNION SELECT * FROM users--"
        ]

        for query in malicious_queries:
            response = await client.get(f"/api/v1/search?q={query}")

            # Should return normal response, not execute SQL
            assert response.status_code in [200, 400]
            assert "DROP TABLE" not in str(response.json())


@pytest.mark.security
@pytest.mark.asyncio
async def test_xss_prevention():
    """Test XSS prevention"""
    async with AsyncClient(base_url="http://localhost:8000") as client:

        # XSS payloads
        xss_payloads = [
            "<script>alert('XSS')</script>",
            "<img src=x onerror=alert('XSS')>",
            "javascript:alert('XSS')"
        ]

        for payload in xss_payloads:
            response = await client.post(
                "/api/v1/documents",
                json={"title": payload, "content": "test"}
            )

            # Check response is sanitized
            doc = response.json()
            assert "<script>" not in doc["title"]
            assert "onerror=" not in doc["title"]


@pytest.mark.security
@pytest.mark.asyncio
async def test_rate_limiting():
    """Test API rate limiting"""
    async with AsyncClient(base_url="http://localhost:8000") as client:

        # Send 100 requests rapidly
        responses = []
        for i in range(100):
            response = await client.get("/api/v1/search?q=test")
            responses.append(response)

        # Some requests should be rate limited (429 Too Many Requests)
        status_codes = [r.status_code for r in responses]
        assert 429 in status_codes

        # Check rate limit headers
        limited_response = next(r for r in responses if r.status_code == 429)
        assert "X-RateLimit-Limit" in limited_response.headers
        assert "Retry-After" in limited_response.headers
```

#### 5.2.3 Dependency Security Scanning

```yaml
# .github/workflows/security.yml

name: Security Scan

on: [push, pull_request]

jobs:
  security:
    runs-on: ubuntu-latest

    steps:
      - uses: actions/checkout@v3

      - name: Run Safety (dependency vulnerability scan)
        run: |
          pip install safety
          safety check --file src/cortex/requirements.txt

      - name: Run Bandit (code security scan)
        run: |
          pip install bandit
          bandit -r src/ -f json -o bandit-report.json

      - name: Run Trivy (container security scan)
        uses: aquasecurity/trivy-action@master
        with:
          scan-type: 'fs'
          scan-ref: '.'
          format: 'sarif'
          output: 'trivy-results.sarif'
```

---

## 6. Test Execution and Reporting

### 6.1 Test Execution Commands

```bash
# Unit tests only (fast)
pytest tests/unit -v

# Integration tests
pytest tests/integration -v

# All tests with coverage
pytest tests/ -v --cov=src --cov-report=html

# Run specific test markers
pytest -m unit                    # Unit tests only
pytest -m integration             # Integration tests only
pytest -m "not slow"              # Skip slow tests
pytest -m performance             # Performance tests only
pytest -m security                # Security tests only

# Parallel execution (pytest-xdist)
pytest tests/ -n auto             # Use all CPU cores

# Stop on first failure
pytest tests/ -x

# Re-run failed tests
pytest --lf                       # Last failed
pytest --ff                       # Failed first, then others
```

### 6.2 Test Reporting

**Coverage Report:**
```bash
# Generate HTML coverage report
pytest --cov=src --cov-report=html

# Open in browser
open htmlcov/index.html
```

**Test Results Dashboard:**
- **pytest-html:** Generate HTML test report
- **Allure:** Advanced test reporting with history

```bash
# Install Allure
pip install allure-pytest

# Run tests with Allure
pytest tests/ --alluredir=allure-results

# Generate Allure report
allure serve allure-results
```

---

## 7. Implementation Roadmap

### Phase 1: Foundation (Week 1)
- [ ] Set up test database fixtures (PostgreSQL, Neo4j, Qdrant, Redis)
- [ ] Create comprehensive mock services for external APIs
- [ ] Configure pytest.ini with all markers
- [ ] Set up CI/CD pipeline with database services

### Phase 2: Unit Tests (Week 2-3)
- [ ] Write unit tests for ingestion adapters (Karakeep, Reddit, Firecrawl)
- [ ] Write unit tests for API routes
- [ ] Write unit tests for business logic services
- [ ] Achieve 85%+ coverage for unit tests

### Phase 3: Integration Tests (Week 4-5)
- [ ] Write integration tests for ingestion pipelines
- [ ] Write integration tests for 15-layer neural processing
- [ ] Write integration tests for knowledge graph operations
- [ ] Test cross-database consistency

### Phase 4: E2E and Performance (Week 6)
- [ ] Write end-to-end workflow tests
- [ ] Implement performance benchmarks
- [ ] Set up load testing with Locust
- [ ] Optimize slow operations

### Phase 5: Security and Resilience (Week 7)
- [ ] Implement security tests (auth, input validation, rate limiting)
- [ ] Implement resilience tests (error recovery, retries, circuit breakers)
- [ ] Run security scans (Safety, Bandit, Trivy)
- [ ] Address security vulnerabilities

### Phase 6: Reporting and Documentation (Week 8)
- [ ] Set up Allure test reporting
- [ ] Generate coverage reports
- [ ] Document testing best practices
- [ ] Create test data factories and utilities

---

## 8. Key Architectural Decisions

### ADR-001: Async-First Testing
**Decision:** Use pytest-asyncio for all tests, even for sync code
**Rationale:** Synapse is heavily async; consistent async testing simplifies fixtures and mocking
**Impact:** All fixtures and test functions use `async def`

### ADR-002: Multi-Database Test Isolation
**Decision:** Use separate database instances for tests (not production DBs)
**Rationale:** Prevents test data pollution, enables parallel test execution
**Impact:** Requires Docker or testcontainers for integration tests

### ADR-003: Mock-First for External APIs
**Decision:** Mock all external APIs by default; use real APIs only for dedicated integration tests
**Rationale:** Faster tests, no network dependencies, deterministic behavior
**Impact:** Need to maintain realistic mock implementations

### ADR-004: Coverage-Driven Development
**Decision:** Enforce 80%+ overall coverage, 95%+ for critical paths
**Rationale:** High coverage ensures code reliability; critical paths (ingestion, graph) need extra rigor
**Impact:** CI/CD fails if coverage drops below threshold

### ADR-005: Performance Benchmarking
**Decision:** Include performance benchmarks in CI/CD pipeline
**Rationale:** Catch performance regressions early
**Impact:** Longer CI/CD runs, but prevents production performance issues

---

## 9. Conclusion

This testing framework architecture provides a comprehensive, scalable foundation for ensuring Synapse's reliability, security, and performance. By following the principles of isolation, repeatability, and coverage-driven development, we can maintain high code quality while supporting rapid feature development.

**Next Steps:**
1. Review and approve architecture
2. Begin Phase 1 implementation (database fixtures)
3. Iterate based on lessons learned

**Success Metrics:**
- 80%+ overall test coverage
- 95%+ coverage for critical paths (ingestion, knowledge graph, neural processing)
- All tests pass in CI/CD before merge
- <10 minute CI/CD pipeline execution time
- Zero critical security vulnerabilities
