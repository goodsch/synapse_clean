"""
Pytest Configuration for Synapse Testing Framework

Provides comprehensive fixtures for:
- Async database sessions (PostgreSQL, Neo4j, Qdrant, Redis)
- External API mocks (Karakeep, Reddit, Firecrawl)
- Test data generation
- Performance benchmarking
- Security testing

All fixtures are centralized here to eliminate duplicates.
Specialized fixtures imported from tests/fixtures/
"""

import os
import pytest
import pytest_asyncio
import asyncio
from datetime import datetime
from uuid import uuid4
from typing import AsyncGenerator, Dict, Any
from unittest.mock import AsyncMock, MagicMock

# Ensure LOG_LEVEL is uppercase for Cognee compatibility
os.environ.setdefault("LOG_LEVEL", "INFO")

from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.pool import NullPool
from qdrant_client import AsyncQdrantClient
from qdrant_client.models import Distance, VectorParams, PointStruct
from neo4j import AsyncGraphDatabase
from redis.asyncio import Redis, ConnectionPool

# Import test fixtures and mocks
from tests.fixtures.database_fixtures import (
    create_test_postgres_db,
    create_test_qdrant_collection,
    create_test_neo4j_graph
)
from tests.mocks.external_apis import (
    MockKarakeepAPI,
    MockRedditAPI,
    MockFirecrawlAPI
)

# Import all centralized fixtures for automatic discovery
pytest_plugins = [
    "tests.fixtures.mock_fixtures",
    "tests.fixtures.logseq_fixtures",
    "tests.fixtures.obsidian_fixtures"
]


# ==================== Event Loop Configuration ====================

@pytest.fixture(scope="session")
def event_loop():
    """Create event loop for async tests"""
    loop = asyncio.get_event_loop_policy().new_event_loop()
    yield loop
    loop.close()


# ==================== PostgreSQL Test Fixtures ====================

@pytest_asyncio.fixture(scope="function")
async def test_postgres_engine():
    """Create async test PostgreSQL engine"""
    test_db_url = os.getenv(
        "TEST_DATABASE_URL",
        "postgresql+asyncpg://cortex:cortex_secure_2024@localhost:5432/synapse_test"
    )

    engine = create_async_engine(
        test_db_url,
        poolclass=NullPool,
        echo=False
    )

    yield engine

    await engine.dispose()


@pytest_asyncio.fixture(scope="function")
async def test_db_session(test_postgres_engine) -> AsyncGenerator[AsyncSession, None]:
    """Create async test database session with automatic rollback"""
    async_session_factory = async_sessionmaker(
        test_postgres_engine,
        class_=AsyncSession,
        expire_on_commit=False
    )

    async with async_session_factory() as session:
        async with session.begin():
            yield session
            await session.rollback()


@pytest_asyncio.fixture(scope="function")
async def populated_test_db(test_db_session):
    """Create test database with sample data"""
    await create_test_postgres_db(test_db_session)
    await test_db_session.commit()
    yield test_db_session
    await test_db_session.rollback()


# ==================== Qdrant Test Fixtures ====================

@pytest_asyncio.fixture(scope="function")
async def test_qdrant_client():
    """Create async test Qdrant client"""
    qdrant_host = os.getenv("TEST_QDRANT_HOST", "localhost")
    qdrant_port = int(os.getenv("TEST_QDRANT_PORT", "6333"))

    client = AsyncQdrantClient(
        host=qdrant_host,
        port=qdrant_port,
        timeout=30
    )

    yield client

    # Cleanup test collections
    try:
        collections = await client.get_collections()
        for collection in collections.collections:
            if collection.name.startswith("test_"):
                await client.delete_collection(collection.name)
    except Exception:
        pass

    await client.close()


@pytest_asyncio.fixture(scope="function")
async def test_qdrant_collection(test_qdrant_client):
    """Create test Qdrant collection with sample vectors"""
    collection_name = f"test_collection_{uuid4().hex[:8]}"

    await create_test_qdrant_collection(test_qdrant_client, collection_name)

    yield collection_name

    try:
        await test_qdrant_client.delete_collection(collection_name)
    except Exception:
        pass


# ==================== Neo4j Test Fixtures ====================

@pytest_asyncio.fixture(scope="function")
async def test_neo4j_driver():
    """Create async test Neo4j driver"""
    neo4j_uri = os.getenv("TEST_NEO4J_URI", "bolt://localhost:7687")
    neo4j_user = os.getenv("TEST_NEO4J_USER", "neo4j")
    neo4j_password = os.getenv("TEST_NEO4J_PASSWORD", "neo4j_secure_2024")

    driver = AsyncGraphDatabase.driver(
        neo4j_uri,
        auth=(neo4j_user, neo4j_password)
    )

    yield driver

    # Cleanup test data
    async with driver.session() as session:
        await session.run("MATCH (n:TestNode) DETACH DELETE n")

    await driver.close()


@pytest_asyncio.fixture(scope="function")
async def test_neo4j_graph(test_neo4j_driver):
    """Create test Neo4j graph with sample nodes and relationships"""
    async with test_neo4j_driver.session() as session:
        await create_test_neo4j_graph(session)
        yield session
        await session.run("MATCH (n:TestNode) DETACH DELETE n")


# ==================== Redis Test Fixtures ====================

@pytest_asyncio.fixture(scope="function")
async def test_redis_client():
    """Create async test Redis client"""
    redis_host = os.getenv("TEST_REDIS_HOST", "localhost")
    redis_port = int(os.getenv("TEST_REDIS_PORT", "6379"))

    client = Redis(
        host=redis_host,
        port=redis_port,
        db=15,  # Use separate DB for tests
        decode_responses=True
    )

    yield client

    # Cleanup test keys
    await client.flushdb()
    await client.close()


# ==================== External API Mocks ====================

@pytest.fixture(scope="function")
def mock_karakeep_api():
    """Mock Karakeep API for testing"""
    return MockKarakeepAPI()


@pytest.fixture(scope="function")
def mock_reddit_api():
    """Mock Reddit API for testing"""
    return MockRedditAPI()


@pytest.fixture(scope="function")
def mock_firecrawl_api():
    """Mock Firecrawl API for testing"""
    return MockFirecrawlAPI()


@pytest.fixture(scope="function")
def all_api_mocks(mock_karakeep_api, mock_reddit_api, mock_firecrawl_api):
    """Provide all API mocks together"""
    return {
        "karakeep": mock_karakeep_api,
        "reddit": mock_reddit_api,
        "firecrawl": mock_firecrawl_api
    }


# ==================== Test Data Fixtures ====================

@pytest.fixture
def sample_search_log_data():
    """Generate sample search log data"""
    return {
        "query": "test query",
        "user_id": str(uuid4()),
        "session_id": f"session-{uuid4()}",
        "results_count": 10,
        "response_time_ms": 150.0,
        "filters_applied": {"source_type": "pdf"},
        "selected_result_id": str(uuid4())
    }


@pytest.fixture
def sample_document_data():
    """Generate sample document data"""
    return {
        "id": str(uuid4()),
        "title": "Test Document",
        "content": "This is test content for document processing.",
        "source": "test",
        "source_id": f"test_{uuid4().hex[:8]}",
        "metadata": {
            "author": "Test Author",
            "tags": ["test", "sample"],
            "created_at": datetime.utcnow().isoformat()
        }
    }


@pytest.fixture
def sample_knowledge_graph_data():
    """Generate sample knowledge graph data"""
    return {
        "concepts": [
            {"id": "concept_1", "name": "Neural Networks", "type": "technology"},
            {"id": "concept_2", "name": "Deep Learning", "type": "technology"}
        ],
        "relationships": [
            {
                "source": "concept_1",
                "target": "concept_2",
                "type": "kind_of",
                "strength": 0.9
            }
        ]
    }


@pytest.fixture
def multiple_search_logs():
    """Generate multiple search logs for testing"""
    logs = []
    for i in range(10):
        logs.append({
            "query": f"test query {i}",
            "user_id": str(uuid4()),
            "session_id": f"session-{i}",
            "results_count": i + 1,
            "response_time_ms": 100.0 + i * 10,
            "created_at": datetime.utcnow()
        })
    return logs


# ==================== Performance Testing Fixtures ====================

@pytest.fixture
def performance_monitor():
    """Monitor performance metrics during tests"""
    import time

    class PerformanceMonitor:
        def __init__(self):
            self.start_time = None
            self.end_time = None
            self.metrics = {}

        def start(self):
            self.start_time = time.perf_counter()

        def stop(self):
            self.end_time = time.perf_counter()
            return self.elapsed_time

        @property
        def elapsed_time(self):
            if self.start_time and self.end_time:
                return self.end_time - self.start_time
            return None

        def record_metric(self, name: str, value: float):
            self.metrics[name] = value

    return PerformanceMonitor()


# ==================== Security Testing Fixtures ====================

@pytest.fixture
def security_test_payloads():
    """Common security test payloads"""
    return {
        "sql_injection": [
            "' OR '1'='1",
            "'; DROP TABLE users--",
            "1' UNION SELECT * FROM users--"
        ],
        "xss": [
            "<script>alert('XSS')</script>",
            "<img src=x onerror=alert('XSS')>",
            "javascript:alert('XSS')"
        ],
        "path_traversal": [
            "../../../etc/passwd",
            "..\\..\\..\\windows\\system32",
            "....//....//....//etc/passwd"
        ],
        "command_injection": [
            "; ls -la",
            "| cat /etc/passwd",
            "`whoami`"
        ]
    }


# ==================== FastAPI Test Client ====================

@pytest.fixture
def client():
    """Create FastAPI test client for API endpoint testing"""
    from fastapi.testclient import TestClient
    from src.cortex.api.main import app
    return TestClient(app)


# ==================== Pytest Markers Configuration ====================

def pytest_configure(config):
    """Configure pytest markers"""
    markers = [
        "unit: Unit tests for individual functions/methods",
        "integration: Integration tests requiring real databases",
        "e2e: End-to-end tests for complete workflows",
        "performance: Performance and benchmark tests",
        "security: Security and vulnerability tests",
        "slow: Tests that take more than 1 second",
        "concurrent: Tests involving concurrent operations",
        "neural: Neural processing pipeline tests",
        "knowledge_graph: Knowledge graph tests",
        "api: API endpoint tests",
        "database: Database interaction tests",
        "external_api: Tests requiring external API mocks",
        "benchmark: Performance benchmark tests"
    ]

    for marker in markers:
        config.addinivalue_line("markers", marker)
