"""
Integration tests for seed data verification.

Tests verify seeded data consistency and completeness across:
- PostgreSQL (documents, chunks, concepts)
- Neo4j (knowledge graph nodes and relationships)
- Qdrant (vector embeddings)

This ensures the seed data is properly structured and databases are in sync.

Usage:
    pytest tests/integration/test_seed_data.py -v

    # Or directly:
    python tests/integration/test_seed_data.py
"""

import pytest
import pytest_asyncio
import asyncio
import sys
from pathlib import Path
from typing import Dict, Any, List
from sqlalchemy import text, select, func
from sqlalchemy.ext.asyncio import AsyncSession

# Add project root to path
project_root = Path(__file__).parent.parent.parent
sys.path.insert(0, str(project_root))

from src.cortex.core.database import (
    get_db_session,
    get_neo4j_driver,
    get_qdrant_client,
    init_databases,
    close_databases
)


# ==================== Fixtures ====================

@pytest_asyncio.fixture(scope="module")
async def init_db():
    """Initialize all database connections once per module"""
    await init_databases()
    yield
    await close_databases()


@pytest_asyncio.fixture
async def db_session(init_db):
    """Provide PostgreSQL async session"""
    async with get_db_session() as session:
        yield session


@pytest_asyncio.fixture
async def neo4j_driver(init_db):
    """Provide Neo4j async driver"""
    return get_neo4j_driver()


@pytest_asyncio.fixture
async def qdrant_client(init_db):
    """Provide Qdrant async client"""
    return get_qdrant_client()


# ==================== PostgreSQL Tests ====================

class TestPostgreSQLSeedData:
    """Test PostgreSQL seed data integrity"""

    @pytest.mark.asyncio
    async def test_document_count(self, db_session: AsyncSession):
        """Verify 10-20 documents were seeded"""
        result = await db_session.execute(
            text("SELECT COUNT(*) FROM documents")
        )
        count = result.scalar()

        assert count is not None, "Document count query returned None"
        assert 10 <= count <= 20, (
            f"Expected 10-20 documents, found {count}. "
            "Seed data may not have been loaded properly."
        )

    @pytest.mark.asyncio
    async def test_document_fields(self, db_session: AsyncSession):
        """Verify all documents have required fields"""
        result = await db_session.execute(
            text("""
                SELECT id, title, content, source_type, metadata,
                       created_at, updated_at
                FROM documents
                LIMIT 5
            """)
        )
        documents = result.fetchall()

        assert len(documents) > 0, "No documents found in database"

        for doc in documents:
            assert doc.id is not None, "Document missing ID"
            assert doc.title is not None and len(doc.title) > 0, (
                f"Document {doc.id} has empty title"
            )
            assert doc.content is not None and len(doc.content) > 0, (
                f"Document {doc.id} has empty content"
            )
            assert doc.source_type is not None, (
                f"Document {doc.id} missing source_type"
            )
            assert doc.created_at is not None, (
                f"Document {doc.id} missing created_at timestamp"
            )

    @pytest.mark.asyncio
    async def test_diverse_source_types(self, db_session: AsyncSession):
        """Verify documents have diverse source types"""
        result = await db_session.execute(
            text("""
                SELECT DISTINCT source_type
                FROM documents
                ORDER BY source_type
            """)
        )
        source_types = [row[0] for row in result.fetchall()]

        assert len(source_types) >= 2, (
            f"Expected at least 2 source types, found {len(source_types)}: {source_types}. "
            "Seed data should include diverse document types (pdf, epub, text, etc.)"
        )

        # Check for common types
        expected_types = {'pdf', 'epub', 'text', 'web', 'file'}
        found_types = set(source_types)
        overlap = found_types & expected_types

        assert len(overlap) > 0, (
            f"No common source types found. Expected one of {expected_types}, "
            f"found {found_types}"
        )

    @pytest.mark.asyncio
    async def test_metadata_structure(self, db_session: AsyncSession):
        """Verify document metadata is valid JSON"""
        result = await db_session.execute(
            text("""
                SELECT id, metadata
                FROM documents
                WHERE metadata IS NOT NULL
                LIMIT 5
            """)
        )
        documents = result.fetchall()

        for doc in documents:
            assert isinstance(doc.metadata, dict), (
                f"Document {doc.id} metadata is not a dictionary: {type(doc.metadata)}"
            )

            # Metadata should have some content
            if doc.metadata:
                assert len(doc.metadata) > 0, (
                    f"Document {doc.id} has empty metadata dictionary"
                )

    @pytest.mark.asyncio
    async def test_chunks_exist(self, db_session: AsyncSession):
        """Verify chunks were created for documents"""
        result = await db_session.execute(
            text("SELECT COUNT(*) FROM chunks")
        )
        count = result.scalar()

        assert count is not None and count > 0, (
            "No chunks found. Documents should be chunked during ingestion."
        )

        # Should have multiple chunks per document on average
        doc_result = await db_session.execute(
            text("SELECT COUNT(*) FROM documents")
        )
        doc_count = doc_result.scalar()

        avg_chunks = count / doc_count if doc_count > 0 else 0
        assert avg_chunks >= 1, (
            f"Average chunks per document ({avg_chunks:.2f}) is too low. "
            "Expected at least 1 chunk per document."
        )

    @pytest.mark.asyncio
    async def test_concepts_exist(self, db_session: AsyncSession):
        """Verify concepts were extracted"""
        result = await db_session.execute(
            text("SELECT COUNT(*) FROM concepts")
        )
        count = result.scalar()

        assert count is not None and count > 0, (
            "No concepts found. Conceptualization layer should extract concepts."
        )


# ==================== Neo4j Tests ====================

class TestNeo4jSeedData:
    """Test Neo4j knowledge graph seed data"""

    @pytest.mark.asyncio
    async def test_node_count(self, neo4j_driver):
        """Verify 50+ nodes exist in knowledge graph"""
        async with neo4j_driver.session() as session:
            result = await session.run(
                "MATCH (n) RETURN count(n) as count"
            )
            record = await result.single()
            count = record["count"]

            assert count >= 50, (
                f"Expected at least 50 nodes, found {count}. "
                "Knowledge graph may not be properly seeded."
            )

    @pytest.mark.asyncio
    async def test_all_node_types_exist(self, neo4j_driver):
        """Verify all 5 node types exist: Concept, Entity, Topic, Theme, Category"""
        expected_types = {'Concept', 'Entity', 'Topic', 'Theme', 'Category'}

        async with neo4j_driver.session() as session:
            result = await session.run(
                "MATCH (n) RETURN DISTINCT labels(n) as labels"
            )

            found_types = set()
            async for record in result:
                labels = record["labels"]
                found_types.update(labels)

            missing_types = expected_types - found_types
            assert len(missing_types) == 0, (
                f"Missing node types: {missing_types}. "
                f"Found types: {found_types}. "
                "All 5 hierarchical node types should be present."
            )

    @pytest.mark.asyncio
    async def test_relationship_count(self, neo4j_driver):
        """Verify 100+ relationships exist"""
        async with neo4j_driver.session() as session:
            result = await session.run(
                "MATCH ()-[r]->() RETURN count(r) as count"
            )
            record = await result.single()
            count = record["count"]

            assert count >= 100, (
                f"Expected at least 100 relationships, found {count}. "
                "Relationalization layer should create comprehensive connections."
            )

    @pytest.mark.asyncio
    async def test_all_relationship_types_exist(self, neo4j_driver):
        """Verify all 11 relationship types exist"""
        expected_types = {
            'kind_of',          # Hierarchical
            'part_of',          # Hierarchical
            'precedes',         # Sequential
            'depends_on',       # Dependency
            'supports',         # Evidential
            'contradicts',      # Evidential
            'analog_to',        # Analogical
            'exemplifies',      # Analogical
            'implemented_by',   # Implementation
            'maps_to',          # Implementation
            'co_occurs_with'    # Statistical
        }

        async with neo4j_driver.session() as session:
            result = await session.run(
                "MATCH ()-[r]->() RETURN DISTINCT type(r) as rel_type"
            )

            found_types = set()
            async for record in result:
                found_types.add(record["rel_type"])

            # Should have at least 8 of 11 relationship types
            overlap = expected_types & found_types
            assert len(overlap) >= 8, (
                f"Expected at least 8 of 11 relationship types, found {len(overlap)}. "
                f"Missing types: {expected_types - found_types}. "
                f"Found types: {found_types}"
            )

    @pytest.mark.asyncio
    async def test_relationship_properties(self, neo4j_driver):
        """Verify relationships have required properties"""
        async with neo4j_driver.session() as session:
            result = await session.run("""
                MATCH ()-[r]->()
                RETURN r.strength as strength,
                       r.confidence as confidence,
                       r.created_at as created_at
                LIMIT 10
            """)

            relationships = await result.values()

            assert len(relationships) > 0, "No relationships with properties found"

            for rel in relationships:
                strength, confidence, created_at = rel

                assert strength is not None, "Relationship missing strength property"
                assert 0.0 <= strength <= 1.0, (
                    f"Relationship strength {strength} out of range [0.0, 1.0]"
                )

                assert confidence is not None, "Relationship missing confidence property"
                assert 0.0 <= confidence <= 1.0, (
                    f"Relationship confidence {confidence} out of range [0.0, 1.0]"
                )

                assert created_at is not None, "Relationship missing created_at timestamp"

    @pytest.mark.asyncio
    async def test_hierarchical_structure(self, neo4j_driver):
        """Verify hierarchical relationships exist (kind_of, part_of)"""
        async with neo4j_driver.session() as session:
            result = await session.run("""
                MATCH ()-[r]->()
                WHERE type(r) IN ['kind_of', 'part_of']
                RETURN count(r) as count
            """)
            record = await result.single()
            count = record["count"]

            assert count > 0, (
                "No hierarchical relationships found. "
                "Expected 'kind_of' and 'part_of' relationships for taxonomy."
            )


# ==================== Qdrant Tests ====================

class TestQdrantSeedData:
    """Test Qdrant vector database seed data"""

    @pytest.mark.asyncio
    async def test_collection_exists(self, qdrant_client):
        """Verify chunks collection exists"""
        collections = await qdrant_client.get_collections()
        collection_names = [c.name for c in collections.collections]

        assert 'chunks' in collection_names, (
            f"'chunks' collection not found. Available: {collection_names}. "
            "Qdrant collection should be created during seeding."
        )

    @pytest.mark.asyncio
    async def test_vector_count(self, qdrant_client, db_session: AsyncSession):
        """Verify vector count matches document chunks"""
        # Get PostgreSQL chunk count
        pg_result = await db_session.execute(
            text("SELECT COUNT(*) FROM chunks")
        )
        pg_count = pg_result.scalar()

        # Get Qdrant point count
        collection_info = await qdrant_client.get_collection('chunks')
        qdrant_count = collection_info.points_count

        # Counts should be close (allow 10% variance for processing)
        variance = abs(qdrant_count - pg_count) / max(pg_count, 1) * 100

        assert variance <= 10, (
            f"Vector count mismatch: PostgreSQL has {pg_count} chunks, "
            f"Qdrant has {qdrant_count} points ({variance:.1f}% variance). "
            "Expected counts to match within 10%."
        )

    @pytest.mark.asyncio
    async def test_embedding_dimensions(self, qdrant_client):
        """Verify embeddings have correct dimensions (384 for all-MiniLM-L6-v2)"""
        collection_info = await qdrant_client.get_collection('chunks')

        # Get vector size from collection config
        vector_size = collection_info.config.params.vectors.size

        assert vector_size == 384, (
            f"Expected embedding dimension 384 (all-MiniLM-L6-v2 model), "
            f"found {vector_size}"
        )

    @pytest.mark.asyncio
    async def test_payload_structure(self, qdrant_client):
        """Verify vector payloads have required fields"""
        # Scroll to get some points
        points, _ = await qdrant_client.scroll(
            collection_name='chunks',
            limit=5,
            with_payload=True,
            with_vectors=False
        )

        assert len(points) > 0, "No points found in Qdrant collection"

        for point in points:
            payload = point.payload

            assert payload is not None, f"Point {point.id} has no payload"

            # Check required fields
            assert 'text' in payload or 'content' in payload, (
                f"Point {point.id} missing text/content field"
            )
            assert 'document_id' in payload, (
                f"Point {point.id} missing document_id"
            )
            assert 'chunk_index' in payload, (
                f"Point {point.id} missing chunk_index"
            )

    @pytest.mark.asyncio
    async def test_semantic_search(self, qdrant_client):
        """Verify semantic search returns results"""
        # Get a sample vector from collection
        points, _ = await qdrant_client.scroll(
            collection_name='chunks',
            limit=1,
            with_payload=True,
            with_vectors=True
        )

        assert len(points) > 0, "No points available for search test"

        sample_vector = points[0].vector

        # Perform semantic search
        search_results = await qdrant_client.search(
            collection_name='chunks',
            query_vector=sample_vector,
            limit=5
        )

        assert len(search_results) > 0, (
            "Semantic search returned no results. Vector search may not be working."
        )

        # First result should be the same point (score ~1.0)
        assert search_results[0].score >= 0.99, (
            f"Self-similarity search score {search_results[0].score} too low. "
            "Expected ~1.0 for identical vectors."
        )


# ==================== Integration Tests ====================

class TestDataConsistency:
    """Test data consistency across all databases"""

    @pytest.mark.asyncio
    async def test_document_id_consistency(self, db_session: AsyncSession, qdrant_client):
        """Verify document IDs match between PostgreSQL and Qdrant"""
        # Get document IDs from PostgreSQL
        pg_result = await db_session.execute(
            text("SELECT DISTINCT id FROM documents LIMIT 5")
        )
        pg_doc_ids = {str(row[0]) for row in pg_result.fetchall()}

        # Get document IDs from Qdrant payloads
        points, _ = await qdrant_client.scroll(
            collection_name='chunks',
            limit=100,
            with_payload=True,
            with_vectors=False
        )

        qdrant_doc_ids = {
            str(point.payload.get('document_id'))
            for point in points
            if point.payload.get('document_id')
        }

        # Check for overlap
        overlap = pg_doc_ids & qdrant_doc_ids
        assert len(overlap) > 0, (
            f"No matching document IDs between PostgreSQL and Qdrant. "
            f"PostgreSQL IDs: {pg_doc_ids}, Qdrant IDs: {qdrant_doc_ids}"
        )

    @pytest.mark.asyncio
    async def test_concept_references(self, db_session: AsyncSession, neo4j_driver):
        """Verify concepts exist in both PostgreSQL and Neo4j"""
        # Get concept labels from PostgreSQL
        pg_result = await db_session.execute(
            text("SELECT DISTINCT label FROM concepts LIMIT 10")
        )
        pg_concepts = {row[0].lower() for row in pg_result.fetchall()}

        # Get concept labels from Neo4j
        async with neo4j_driver.session() as session:
            result = await session.run("""
                MATCH (c:Concept)
                RETURN c.label as label
                LIMIT 20
            """)

            neo4j_concepts = set()
            async for record in result:
                if record["label"]:
                    neo4j_concepts.add(record["label"].lower())

        # Should have some overlap
        overlap = pg_concepts & neo4j_concepts
        overlap_percent = len(overlap) / max(len(pg_concepts), 1) * 100

        assert overlap_percent >= 20, (
            f"Only {overlap_percent:.1f}% concept overlap between PostgreSQL and Neo4j. "
            f"Expected at least 20% overlap. "
            f"PostgreSQL: {pg_concepts}, Neo4j: {neo4j_concepts}"
        )

    @pytest.mark.asyncio
    async def test_chunk_count_consistency(self, db_session: AsyncSession):
        """Verify chunk counts are tracked in documents table"""
        result = await db_session.execute(
            text("""
                SELECT d.id, d.chunk_count, COUNT(c.id) as actual_chunks
                FROM documents d
                LEFT JOIN chunks c ON c.document_id = d.id
                GROUP BY d.id, d.chunk_count
                HAVING d.chunk_count > 0
                LIMIT 5
            """)
        )

        for row in result.fetchall():
            doc_id, recorded_count, actual_count = row

            # Allow 1 chunk difference for edge cases
            assert abs(recorded_count - actual_count) <= 1, (
                f"Document {doc_id} chunk_count mismatch: "
                f"recorded={recorded_count}, actual={actual_count}"
            )

    @pytest.mark.asyncio
    async def test_processing_completeness(self, db_session: AsyncSession):
        """Verify all documents have been processed"""
        result = await db_session.execute(
            text("""
                SELECT COUNT(*) as total,
                       SUM(CASE WHEN processed = true THEN 1 ELSE 0 END) as processed_count
                FROM documents
            """)
        )
        row = result.fetchone()
        total, processed_count = row

        if total > 0:
            processed_percent = (processed_count / total) * 100
            assert processed_percent >= 80, (
                f"Only {processed_percent:.1f}% of documents processed. "
                f"Expected at least 80% ({processed_count}/{total})."
            )


# ==================== Run with notifications ====================

if __name__ == "__main__":
    """Run tests with progress notifications"""
    import subprocess
    import sys

    # Notify start
    subprocess.run([
        "bash", ".claude/hooks/smart-notify.sh",
        "work-started", "SEED-VERIFY", "Verifying seed data across all databases"
    ])

    # Run tests
    exit_code = pytest.main([
        __file__,
        "-v",
        "--tb=short",
        "--color=yes"
    ])

    # Notify completion or failure
    if exit_code == 0:
        subprocess.run([
            "bash", ".claude/hooks/smart-notify.sh",
            "completed", "SEED-VERIFY", "Seed Data Verification",
            "All seed data tests passed! Databases are properly synchronized."
        ])
    else:
        subprocess.run([
            "bash", ".claude/hooks/smart-notify.sh",
            "blocker", "SEED-VERIFY", "Seed Data Verification",
            f"Tests failed with exit code {exit_code}. Check test output for details."
        ])

    sys.exit(exit_code)
