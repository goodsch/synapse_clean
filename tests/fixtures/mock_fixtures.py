"""
Mock Fixtures for External Dependencies

Provides centralized mock objects for:
- Database clients (PostgreSQL, Neo4j, Qdrant, Redis)
- External APIs (Karakeep, Reddit, Firecrawl)
- File operations
- Embedding services
"""

import pytest
from unittest.mock import AsyncMock, MagicMock
from typing import Dict, Any, List


# ==================== Database Mocks ====================

@pytest.fixture
def mock_db_session():
    """Mock async PostgreSQL database session."""
    session = AsyncMock()
    session.execute = AsyncMock()
    session.commit = AsyncMock()
    session.rollback = AsyncMock()
    session.close = AsyncMock()
    session.add = MagicMock()
    session.query = MagicMock()
    session.begin = MagicMock()
    return session


@pytest.fixture
def mock_qdrant_client():
    """Mock Qdrant vector database client."""
    client = AsyncMock()
    client.upsert = AsyncMock()
    client.search = AsyncMock(return_value=[])
    client.delete = AsyncMock()
    client.create_collection = AsyncMock()
    client.delete_collection = AsyncMock()
    client.get_collection = AsyncMock()
    client.get_collections = AsyncMock(return_value=MagicMock(collections=[]))
    client.close = AsyncMock()
    return client


@pytest.fixture
def mock_neo4j_driver():
    """Mock Neo4j driver for graph database operations."""
    driver = AsyncMock()
    driver.session = MagicMock(return_value=AsyncMock())
    driver.close = AsyncMock()
    return driver


@pytest.fixture
def mock_neo4j_session(mock_neo4j_driver):
    """Mock Neo4j session."""
    session = mock_neo4j_driver.session()
    session.run = AsyncMock(return_value=AsyncMock())
    session.close = AsyncMock()
    session.begin_transaction = AsyncMock()
    return session


@pytest.fixture
def mock_redis_client():
    """Mock Redis client for caching and locks."""
    redis_mock = AsyncMock()
    redis_mock.get = AsyncMock(return_value=None)
    redis_mock.set = AsyncMock(return_value=True)
    redis_mock.delete = AsyncMock(return_value=1)
    redis_mock.eval = AsyncMock(return_value=1)
    redis_mock.flushdb = AsyncMock()
    redis_mock.close = AsyncMock()
    return redis_mock


# ==================== External API Mocks ====================

@pytest.fixture
def mock_karakeep_api():
    """Mock Karakeep API for testing."""
    from tests.mocks.external_apis import MockKarakeepAPI
    return MockKarakeepAPI()


@pytest.fixture
def mock_reddit_api():
    """Mock Reddit API for testing."""
    from tests.mocks.external_apis import MockRedditAPI
    return MockRedditAPI()


@pytest.fixture
def mock_firecrawl_api():
    """Mock Firecrawl API for testing."""
    from tests.mocks.external_apis import MockFirecrawlAPI
    return MockFirecrawlAPI()


@pytest.fixture
def all_api_mocks(mock_karakeep_api, mock_reddit_api, mock_firecrawl_api):
    """Provide all API mocks together."""
    return {
        "karakeep": mock_karakeep_api,
        "reddit": mock_reddit_api,
        "firecrawl": mock_firecrawl_api
    }


# ==================== Service Mocks ====================

@pytest.fixture
def mock_embedder():
    """Mock text embedding service."""
    embedder = AsyncMock()
    embedder.embed_text = AsyncMock(return_value=[0.1] * 384)
    embedder.embed_batch = AsyncMock(return_value=[[0.1] * 384])
    embedder.generate_embedding = AsyncMock(return_value=[0.1] * 384)
    embedder.batch_generate_embeddings = AsyncMock(return_value=[[0.1] * 384] * 5)
    return embedder


@pytest.fixture
def mock_embedding_service():
    """Alias for mock_embedder for compatibility."""
    return mock_embedder()


@pytest.fixture
def mock_file_operations():
    """Mock file I/O operations."""
    ops = AsyncMock()
    ops.read_text = AsyncMock(return_value="# Test\n\nContent")
    ops.write_text = AsyncMock()
    ops.unlink = AsyncMock()
    ops.exists = MagicMock(return_value=True)
    ops.mkdir = MagicMock()
    ops.glob = MagicMock(return_value=[])
    return ops


@pytest.fixture
def mock_yaml_parser():
    """Mock YAML parser for frontmatter."""
    parser = MagicMock()
    parser.safe_load = MagicMock(return_value={"key": "value"})
    parser.safe_dump = MagicMock(return_value="key: value\n")
    return parser


# ==================== Neural Processor Mocks ====================

@pytest.fixture
def mock_neural_engine():
    """Mock neural engine for testing."""
    engine = AsyncMock()
    engine.process = AsyncMock(return_value={"status": "success"})
    engine.shutdown = AsyncMock()
    return engine


@pytest.fixture
def mock_pathway_manager():
    """Mock pathway manager for testing."""
    manager = AsyncMock()
    manager.create_pathway = AsyncMock()
    manager.strengthen_pathway = AsyncMock()
    manager.calculate_decay = AsyncMock(return_value=0.1)
    manager.shutdown = AsyncMock()
    return manager


# ==================== Concept and Graph Mocks ====================

@pytest.fixture
def mock_neo4j_concept_fetcher():
    """Mock Neo4j concept fetcher."""
    fetcher = AsyncMock()
    fetcher.get_concept = AsyncMock(return_value={
        "id": "concept_001",
        "name": "Test Concept",
        "description": "Test description"
    })
    fetcher.get_concepts_batch = AsyncMock(return_value=[])
    fetcher.get_relationships = AsyncMock(return_value=[])
    return fetcher


@pytest.fixture
def mock_concept_exporter():
    """Mock ConceptExporter instance."""
    exporter = AsyncMock()
    exporter.export_concept = AsyncMock(return_value="concept_001.md")
    exporter.export_batch = AsyncMock(return_value={"exported": 10, "failed": 0})
    exporter.update_indexes = AsyncMock()
    return exporter


@pytest.fixture
def mock_obsidian_vault():
    """Mock ObsidianVault instance."""
    from pathlib import Path
    vault = AsyncMock()
    vault.vault_path = Path("/mock/vault")
    vault.concepts_folder = "Concepts"
    vault.indexes_folder = "Indexes"
    vault.create_note = AsyncMock(return_value="note_001.md")
    vault.update_note = AsyncMock()
    vault.delete_note = AsyncMock()
    vault.get_note = AsyncMock(return_value={"title": "Test", "content": "Content"})
    vault.list_notes = AsyncMock(return_value=["note1.md", "note2.md"])
    return vault
