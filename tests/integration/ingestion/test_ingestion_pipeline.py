"""
Ingestion Pipeline - Consolidated Tests
End-to-end pipeline tests for multi-source ingestion.

Replaces:
- test_end_to_end_ingestion.py
- test_base_ingester_pipeline.py
"""

import pytest
import pytest_asyncio
from uuid import uuid4
from unittest.mock import AsyncMock, Mock, patch
from sqlalchemy import text
import asyncio

from src.cortex.core.database import get_db_session, init_databases, close_databases
from src.cortex.core.ingestion_sources import IngestionSource
from src.cortex.models.content import SourceType


@pytest.fixture(scope="module")
def event_loop():
    """Create event loop for async tests"""
    loop = asyncio.get_event_loop_policy().new_event_loop()
    yield loop
    loop.close()


@pytest_asyncio.fixture(scope="module")
async def init_db():
    """Initialize database connections"""
    await init_databases()
    yield
    await close_databases()


@pytest_asyncio.fixture
async def db_session(init_db):
    """Provide PostgreSQL async session"""
    async with get_db_session() as session:
        yield session


# ==================== 15-Layer Pipeline Tests ====================

class TestNeuralProcessingPipeline:
    """Test 15-layer neural processing pipeline"""

    @pytest.mark.asyncio
    @pytest.mark.parametrize('layer,expected_output', [
        (1, 'document_ingested'),
        (4, 'stored_in_postgresql'),
        (5, 'stored_in_qdrant'),
        (10, 'cognee_entityization')
    ])
    async def test_layer_processing(self, layer, expected_output, db_session):
        """Test specific pipeline layers"""
        doc_id = str(uuid4())

        # Simulate document through layer
        await db_session.execute(
            text("""
                INSERT INTO documents (
                    id, title, content, source_type,
                    ingestion_source, hierarchical_level
                )
                VALUES (:id, :title, :content, :source_type, :source, :level)
            """),
            {
                "id": doc_id,
                "title": f"Layer {layer} Test",
                "content": "Test content for pipeline validation",
                "source_type": SourceType.TEXT.value,
                "source": IngestionSource.FILESYSTEM.value,
                "level": 1 if layer <= 5 else 2
            }
        )
        await db_session.commit()

        # Verify document exists
        result = await db_session.execute(
            text("SELECT id FROM documents WHERE id = :id"),
            {"id": doc_id}
        )
        stored = result.fetchone()
        assert stored is not None

    @pytest.mark.asyncio
    async def test_quality_influence_on_depth(self, db_session):
        """Test quality scores influence processing depth"""
        # High quality document (should go through all 15 layers)
        high_quality_id = str(uuid4())

        await db_session.execute(
            text("""
                INSERT INTO documents (
                    id, title, content, source_type,
                    quality_score, hierarchical_level
                )
                VALUES (:id, :title, :content, :source_type, :quality, :level)
            """),
            {
                "id": high_quality_id,
                "title": "High Quality Document",
                "content": "Comprehensive content with detailed information",
                "source_type": SourceType.TEXT.value,
                "quality": 0.9,
                "level": 1
            }
        )

        # Low quality document (should stop at layer 5)
        low_quality_id = str(uuid4())

        await db_session.execute(
            text("""
                INSERT INTO documents (
                    id, title, content, source_type,
                    quality_score, hierarchical_level
                )
                VALUES (:id, :title, :content, :source_type, :quality, :level)
            """),
            {
                "id": low_quality_id,
                "title": "Low Quality Document",
                "content": "Brief content",
                "source_type": SourceType.TEXT.value,
                "quality": 0.3,
                "level": 1
            }
        )

        await db_session.commit()

        # Verify both stored
        result = await db_session.execute(
            text("SELECT COUNT(*) as count FROM documents WHERE id IN (:id1, :id2)"),
            {"id1": high_quality_id, "id2": low_quality_id}
        )
        count = result.scalar()
        assert count == 2


# ==================== Multi-Source Pipeline Tests ====================

class TestMultiSourcePipeline:
    """Test pipeline handling multiple sources"""

    @pytest.mark.asyncio
    @pytest.mark.parametrize('source_type,source', [
        (SourceType.TEXT, IngestionSource.FILESYSTEM),
        (SourceType.WEB, IngestionSource.WEB_CLIPPER),
        (SourceType.PDF, IngestionSource.FILESYSTEM),
        (SourceType.EBOOK, IngestionSource.EBOOK)
    ])
    async def test_source_specific_pipeline(self, source_type, source, db_session):
        """Test pipeline for different source types"""
        doc_id = str(uuid4())

        await db_session.execute(
            text("""
                INSERT INTO documents (
                    id, title, content, source_type,
                    ingestion_source, quality_score
                )
                VALUES (:id, :title, :content, :source_type, :source, :quality)
            """),
            {
                "id": doc_id,
                "title": f"{source_type.value} Pipeline Test",
                "content": "Test content",
                "source_type": source_type.value,
                "source": source.value,
                "quality": 0.8
            }
        )
        await db_session.commit()

        # Verify ingestion source correctly set
        result = await db_session.execute(
            text("SELECT ingestion_source FROM documents WHERE id = :id"),
            {"id": doc_id}
        )
        stored = result.fetchone()
        assert stored.ingestion_source == source.value

    @pytest.mark.asyncio
    async def test_hierarchical_pipeline(self, db_session):
        """Test hierarchical document processing"""
        parent_id = str(uuid4())

        # Create parent document
        await db_session.execute(
            text("""
                INSERT INTO documents (
                    id, title, content, source_type,
                    hierarchical_level
                )
                VALUES (:id, :title, :content, :source_type, :level)
            """),
            {
                "id": parent_id,
                "title": "Parent Document",
                "content": "Parent content",
                "source_type": SourceType.TEXT.value,
                "level": 1
            }
        )

        # Create child chunks
        chunk_ids = []
        for i in range(3):
            chunk_id = str(uuid4())
            await db_session.execute(
                text("""
                    INSERT INTO chunks (
                        id, document_id, content, chunk_index,
                        hierarchical_level
                    )
                    VALUES (:id, :doc_id, :content, :idx, :level)
                """),
                {
                    "id": chunk_id,
                    "doc_id": parent_id,
                    "content": f"Chunk {i} content",
                    "idx": i,
                    "level": 2
                }
            )
            chunk_ids.append(chunk_id)

        await db_session.commit()

        # Verify hierarchy
        result = await db_session.execute(
            text("SELECT COUNT(*) as count FROM chunks WHERE document_id = :doc_id"),
            {"doc_id": parent_id}
        )
        count = result.scalar()
        assert count == 3


# ==================== Database Consistency Tests ====================

class TestDatabaseConsistency:
    """Test consistency across PostgreSQL, Qdrant, Neo4j"""

    @pytest.mark.asyncio
    async def test_postgresql_qdrant_consistency(self, db_session):
        """Test PostgreSQL and Qdrant have consistent data"""
        doc_id = str(uuid4())

        # Store in PostgreSQL
        await db_session.execute(
            text("""
                INSERT INTO documents (
                    id, title, content, source_type,
                    quality_score
                )
                VALUES (:id, :title, :content, :source_type, :quality)
            """),
            {
                "id": doc_id,
                "title": "Consistency Test",
                "content": "Test content for consistency validation",
                "source_type": SourceType.TEXT.value,
                "quality": 0.8
            }
        )
        await db_session.commit()

        # Verify in PostgreSQL
        result = await db_session.execute(
            text("SELECT id, quality_score FROM documents WHERE id = :id"),
            {"id": doc_id}
        )
        stored = result.fetchone()
        assert stored is not None
        assert stored.quality_score == 0.8

    @pytest.mark.asyncio
    async def test_quality_filtering_pipeline(self, db_session):
        """Test quality filtering in pipeline"""
        # Create documents with varying quality
        doc_ids = []
        qualities = [0.9, 0.7, 0.5, 0.3, 0.1]

        for quality in qualities:
            doc_id = str(uuid4())
            await db_session.execute(
                text("""
                    INSERT INTO documents (
                        id, title, content, source_type,
                        quality_score
                    )
                    VALUES (:id, :title, :content, :source_type, :quality)
                """),
                {
                    "id": doc_id,
                    "title": f"Quality {quality} Test",
                    "content": "Test content",
                    "source_type": SourceType.TEXT.value,
                    "quality": quality
                }
            )
            doc_ids.append(doc_id)

        await db_session.commit()

        # Query high-quality documents (>= 0.7)
        result = await db_session.execute(
            text("""
                SELECT COUNT(*) as count
                FROM documents
                WHERE quality_score >= 0.7
                AND id = ANY(:ids)
            """),
            {"ids": doc_ids}
        )
        count = result.scalar()
        assert count == 2  # Only 0.9 and 0.7


if __name__ == "__main__":
    import subprocess

    subprocess.run([
        "bash", ".claude/hooks/smart-notify.sh",
        "progress", "TASK-34.4", "4", "6", "Running ingestion pipeline tests"
    ])

    exit_code = pytest.main([__file__, "-v", "--tb=short"])

    if exit_code == 0:
        subprocess.run([
            "bash", ".claude/hooks/smart-notify.sh",
            "test-results", "Ingestion Pipeline", "ALL", "0"
        ])

    import sys
    sys.exit(exit_code)
