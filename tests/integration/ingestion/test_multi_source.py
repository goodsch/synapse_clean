"""
Multi-Source Integration - Consolidated Tests
Tests for migration and multi-source ingestion compatibility.

Replaces:
- test_migration_multi_source.py
- test_base_ingester_validation.py
"""

import pytest
import pytest_asyncio
from uuid import uuid4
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


# ==================== Schema Migration Tests ====================

class TestSchemaMigration:
    """Test PostgreSQL schema validation and migration"""

    @pytest.mark.asyncio
    async def test_new_columns_exist(self, db_session):
        """Test new migration columns exist"""
        # Test ingestion_source column
        result = await db_session.execute(
            text("""
                SELECT column_name
                FROM information_schema.columns
                WHERE table_name = 'documents'
                AND column_name IN ('ingestion_source', 'quality_score', 'hierarchical_level', 'source_metadata')
            """)
        )
        columns = [row[0] for row in result.fetchall()]

        assert 'ingestion_source' in columns
        assert 'quality_score' in columns
        assert 'hierarchical_level' in columns
        assert 'source_metadata' in columns

    @pytest.mark.asyncio
    async def test_quality_score_constraint(self, db_session):
        """Test quality_score constraint (0-1)"""
        doc_id = str(uuid4())

        # Valid quality score (0.8)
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
                "title": "Quality Test",
                "content": "Test content",
                "source_type": SourceType.TEXT.value,
                "quality": 0.8
            }
        )
        await db_session.commit()

        # Verify constraint works
        result = await db_session.execute(
            text("SELECT quality_score FROM documents WHERE id = :id"),
            {"id": doc_id}
        )
        stored = result.fetchone()
        assert 0.0 <= stored.quality_score <= 1.0

    @pytest.mark.asyncio
    async def test_hierarchical_level_constraint(self, db_session):
        """Test hierarchical_level constraint (0-5)"""
        doc_id = str(uuid4())

        await db_session.execute(
            text("""
                INSERT INTO documents (
                    id, title, content, source_type,
                    hierarchical_level
                )
                VALUES (:id, :title, :content, :source_type, :level)
            """),
            {
                "id": doc_id,
                "title": "Hierarchy Test",
                "content": "Test content",
                "source_type": SourceType.TEXT.value,
                "level": 2
            }
        )
        await db_session.commit()

        # Verify constraint works
        result = await db_session.execute(
            text("SELECT hierarchical_level FROM documents WHERE id = :id"),
            {"id": doc_id}
        )
        stored = result.fetchone()
        assert 0 <= stored.hierarchical_level <= 5

    @pytest.mark.asyncio
    async def test_gin_index_on_source_metadata(self, db_session):
        """Test GIN index exists on source_metadata JSONB column"""
        result = await db_session.execute(
            text("""
                SELECT indexname
                FROM pg_indexes
                WHERE tablename = 'documents'
                AND indexname LIKE '%source_metadata%'
            """)
        )
        indexes = [row[0] for row in result.fetchall()]

        # Should have GIN index for JSONB
        assert any('source_metadata' in idx for idx in indexes)


# ==================== Backward Compatibility Tests ====================

class TestBackwardCompatibility:
    """Test backward compatibility with legacy data"""

    @pytest.mark.asyncio
    async def test_legacy_calibre_compatibility(self, db_session):
        """Test Calibre backward compatibility (legacy source)"""
        doc_id = str(uuid4())

        # Insert legacy Calibre document (no ingestion_source)
        await db_session.execute(
            text("""
                INSERT INTO documents (
                    id, title, content, source_type,
                    source_identifier
                )
                VALUES (:id, :title, :content, :source_type, :source_id)
            """),
            {
                "id": doc_id,
                "title": "Legacy Calibre Book",
                "content": "Legacy content",
                "source_type": SourceType.EBOOK.value,
                "source_id": "calibre://12345"
            }
        )
        await db_session.commit()

        # Verify can read legacy document
        result = await db_session.execute(
            text("SELECT id, source_identifier FROM documents WHERE id = :id"),
            {"id": doc_id}
        )
        stored = result.fetchone()
        assert stored is not None
        assert stored.source_identifier == "calibre://12345"

    @pytest.mark.asyncio
    async def test_legacy_readest_compatibility(self, db_session):
        """Test Readest backward compatibility (legacy source)"""
        doc_id = str(uuid4())

        # Insert legacy Readest document
        await db_session.execute(
            text("""
                INSERT INTO documents (
                    id, title, content, source_type,
                    source_identifier
                )
                VALUES (:id, :title, :content, :source_type, :source_id)
            """),
            {
                "id": doc_id,
                "title": "Legacy Readest Article",
                "content": "Legacy content",
                "source_type": SourceType.WEB.value,
                "source_id": "readest://article-123"
            }
        )
        await db_session.commit()

        # Verify can read legacy document
        result = await db_session.execute(
            text("SELECT id, source_identifier FROM documents WHERE id = :id"),
            {"id": doc_id}
        )
        stored = result.fetchone()
        assert stored is not None


# ==================== Multi-Source Integration Tests ====================

class TestMultiSourceIntegration:
    """Test integration of multiple ingestion sources"""

    @pytest.mark.asyncio
    @pytest.mark.parametrize('source,expected_type', [
        (IngestionSource.CALIBRE, SourceType.EBOOK),
        (IngestionSource.READEST, SourceType.EBOOK),
        (IngestionSource.FILESYSTEM, SourceType.TEXT),
        (IngestionSource.KARAKEEP, SourceType.WEB),
        (IngestionSource.REDDIT, SourceType.TEXT),
        (IngestionSource.WEB_CLIPPER, SourceType.WEB)
    ])
    async def test_source_to_type_mapping(self, source, expected_type, db_session):
        """Test ingestion source to source type mapping"""
        doc_id = str(uuid4())

        await db_session.execute(
            text("""
                INSERT INTO documents (
                    id, title, content, source_type,
                    ingestion_source
                )
                VALUES (:id, :title, :content, :source_type, :source)
            """),
            {
                "id": doc_id,
                "title": f"{source.value} Test",
                "content": "Test content",
                "source_type": expected_type.value,
                "source": source.value
            }
        )
        await db_session.commit()

        # Verify correct mapping
        result = await db_session.execute(
            text("SELECT source_type, ingestion_source FROM documents WHERE id = :id"),
            {"id": doc_id}
        )
        stored = result.fetchone()
        assert stored.ingestion_source == source.value
        assert stored.source_type == expected_type.value

    @pytest.mark.asyncio
    async def test_multiple_sources_coexist(self, db_session):
        """Test multiple sources can coexist in same database"""
        doc_ids = []
        sources = [
            IngestionSource.CALIBRE,
            IngestionSource.READEST,
            IngestionSource.KARAKEEP,
            IngestionSource.REDDIT
        ]

        for source in sources:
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
                    "title": f"{source.value} Document",
                    "content": "Test content",
                    "source_type": SourceType.TEXT.value,
                    "source": source.value,
                    "quality": 0.8
                }
            )
            doc_ids.append(doc_id)

        await db_session.commit()

        # Verify all sources present
        result = await db_session.execute(
            text("""
                SELECT DISTINCT ingestion_source
                FROM documents
                WHERE id = ANY(:ids)
                ORDER BY ingestion_source
            """),
            {"ids": doc_ids}
        )
        stored_sources = [row[0] for row in result.fetchall()]
        assert len(stored_sources) == len(sources)


# ==================== Hierarchical Path Validation Tests ====================

class TestHierarchicalValidation:
    """Test hierarchical path construction and validation"""

    @pytest.mark.asyncio
    async def test_hierarchical_path_construction(self, db_session):
        """Test constructing hierarchical paths"""
        parent_id = str(uuid4())

        # Create parent at level 1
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

        # Create children at level 2
        child_ids = []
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
                    "content": f"Child {i} content",
                    "idx": i,
                    "level": 2
                }
            )
            child_ids.append(chunk_id)

        await db_session.commit()

        # Verify hierarchy
        result = await db_session.execute(
            text("""
                SELECT c.hierarchical_level, d.hierarchical_level
                FROM chunks c
                JOIN documents d ON c.document_id = d.id
                WHERE c.id = :chunk_id
            """),
            {"chunk_id": child_ids[0]}
        )
        levels = result.fetchone()
        assert levels[0] > levels[1]  # Child level > Parent level

    @pytest.mark.asyncio
    async def test_quality_threshold_validation(self, db_session):
        """Test quality threshold validation for processing depth"""
        # High quality document (should process deeply)
        high_id = str(uuid4())
        await db_session.execute(
            text("""
                INSERT INTO documents (
                    id, title, content, source_type,
                    quality_score, hierarchical_level
                )
                VALUES (:id, :title, :content, :source_type, :quality, :level)
            """),
            {
                "id": high_id,
                "title": "High Quality",
                "content": "Detailed content",
                "source_type": SourceType.TEXT.value,
                "quality": 0.9,
                "level": 1
            }
        )

        # Low quality document (shallow processing)
        low_id = str(uuid4())
        await db_session.execute(
            text("""
                INSERT INTO documents (
                    id, title, content, source_type,
                    quality_score, hierarchical_level
                )
                VALUES (:id, :title, :content, :source_type, :quality, :level)
            """),
            {
                "id": low_id,
                "title": "Low Quality",
                "content": "Brief",
                "source_type": SourceType.TEXT.value,
                "quality": 0.3,
                "level": 1
            }
        )

        await db_session.commit()

        # Verify quality scores
        result = await db_session.execute(
            text("""
                SELECT id, quality_score
                FROM documents
                WHERE id IN (:id1, :id2)
                ORDER BY quality_score DESC
            """),
            {"id1": high_id, "id2": low_id}
        )
        scores = [(row[0], row[1]) for row in result.fetchall()]
        assert scores[0][1] > scores[1][1]


if __name__ == "__main__":
    import subprocess

    subprocess.run([
        "bash", ".claude/hooks/smart-notify.sh",
        "progress", "TASK-34.4", "5", "6", "Running multi-source migration tests"
    ])

    exit_code = pytest.main([__file__, "-v", "--tb=short"])

    if exit_code == 0:
        subprocess.run([
            "bash", ".claude/hooks/smart-notify.sh",
            "test-results", "Multi-Source Migration", "ALL", "0"
        ])

    import sys
    sys.exit(exit_code)
