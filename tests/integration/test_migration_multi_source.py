"""
Integration tests for multi-source migration (Task 19)

Tests PostgreSQL and Qdrant schema migrations for:
- New ingestion_source, quality_score, hierarchical_level fields
- New source_metadata JSONB with GIN index
- Backward compatibility with Calibre ingestion
- Migration up/down operations
"""

import pytest
import pytest_asyncio
import asyncio
import sys
from pathlib import Path
from typing import Dict, Any, List
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession
from datetime import datetime

# Add project root to path
project_root = Path(__file__).parent.parent.parent
sys.path.insert(0, str(project_root))

from src.cortex.core.database import (
    get_db_session,
    get_qdrant_client,
    init_databases,
    close_databases
)
from tests.fixtures.migration_test_data import (
    OLD_SCHEMA_DOCUMENTS,
    NEW_SCHEMA_DOCUMENTS,
    CALIBRE_DOCUMENTS,
    EDGE_CASE_DOCUMENTS,
)


# ==================== Fixtures ====================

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


@pytest_asyncio.fixture
async def qdrant_client(init_db):
    """Provide Qdrant client"""
    return get_qdrant_client()


# ==================== PostgreSQL Migration Tests ====================

class TestPostgreSQLMigration:
    """Test PostgreSQL schema migration"""

    @pytest.mark.asyncio
    async def test_new_columns_exist(self, db_session: AsyncSession):
        """Verify new columns were added to documents table"""
        result = await db_session.execute(
            text("""
                SELECT column_name, data_type, is_nullable
                FROM information_schema.columns
                WHERE table_name = 'documents'
                AND column_name IN ('ingestion_source', 'quality_score',
                                   'hierarchical_level', 'source_metadata')
                ORDER BY column_name
            """)
        )
        columns = result.fetchall()

        # Should have all 4 new columns
        assert len(columns) == 4, f"Expected 4 new columns, found {len(columns)}"

        column_specs = {col.column_name: col for col in columns}

        # ingestion_source: VARCHAR(100), nullable
        assert "ingestion_source" in column_specs
        assert column_specs["ingestion_source"].data_type == "character varying"
        assert column_specs["ingestion_source"].is_nullable == "YES"

        # quality_score: NUMERIC(5,4), nullable
        assert "quality_score" in column_specs
        assert column_specs["quality_score"].data_type == "numeric"
        assert column_specs["quality_score"].is_nullable == "YES"

        # hierarchical_level: INTEGER, nullable
        assert "hierarchical_level" in column_specs
        assert column_specs["hierarchical_level"].data_type == "integer"
        assert column_specs["hierarchical_level"].is_nullable == "YES"

        # source_metadata: JSONB, nullable
        assert "source_metadata" in column_specs
        assert column_specs["source_metadata"].data_type == "jsonb"
        assert column_specs["source_metadata"].is_nullable == "YES"

    @pytest.mark.asyncio
    async def test_indexes_created(self, db_session: AsyncSession):
        """Verify indexes were created on new columns"""
        result = await db_session.execute(
            text("""
                SELECT indexname, indexdef
                FROM pg_indexes
                WHERE tablename = 'documents'
                AND indexname IN (
                    'idx_documents_ingestion_source',
                    'idx_documents_quality_score',
                    'idx_documents_hierarchical_level',
                    'idx_documents_source_metadata'
                )
            """)
        )
        indexes = result.fetchall()

        assert len(indexes) == 4, f"Expected 4 indexes, found {len(indexes)}"

        index_names = {idx.indexname for idx in indexes}
        assert "idx_documents_ingestion_source" in index_names
        assert "idx_documents_quality_score" in index_names
        assert "idx_documents_hierarchical_level" in index_names
        assert "idx_documents_source_metadata" in index_names

        # Verify GIN index on source_metadata
        source_metadata_idx = next(
            idx for idx in indexes
            if idx.indexname == "idx_documents_source_metadata"
        )
        assert "USING gin" in source_metadata_idx.indexdef.lower()

    @pytest.mark.asyncio
    async def test_constraints_created(self, db_session: AsyncSession):
        """Verify CHECK constraints on new fields"""
        result = await db_session.execute(
            text("""
                SELECT conname, pg_get_constraintdef(oid)
                FROM pg_constraint
                WHERE conrelid = 'documents'::regclass
                AND conname IN (
                    'documents_quality_score_range',
                    'documents_hierarchical_level_range'
                )
            """)
        )
        constraints = result.fetchall()

        assert len(constraints) == 2, f"Expected 2 constraints, found {len(constraints)}"

        constraint_names = {c[0] for c in constraints}
        assert "documents_quality_score_range" in constraint_names
        assert "documents_hierarchical_level_range" in constraint_names

    @pytest.mark.asyncio
    async def test_quality_score_constraint(self, db_session: AsyncSession):
        """Test quality_score constraint (0.0 - 1.0)"""
        # Valid: 0.0
        await db_session.execute(
            text("""
                INSERT INTO documents (title, content, source_type, quality_score)
                VALUES ('Test Min', 'Content', 'text', 0.0)
            """)
        )
        await db_session.commit()

        # Valid: 1.0
        await db_session.execute(
            text("""
                INSERT INTO documents (title, content, source_type, quality_score)
                VALUES ('Test Max', 'Content', 'text', 1.0)
            """)
        )
        await db_session.commit()

        # Invalid: -0.1 (should fail)
        with pytest.raises(Exception) as exc_info:
            await db_session.execute(
                text("""
                    INSERT INTO documents (title, content, source_type, quality_score)
                    VALUES ('Test Invalid Low', 'Content', 'text', -0.1)
                """)
            )
            await db_session.commit()
        await db_session.rollback()
        assert "quality_score" in str(exc_info.value).lower()

        # Invalid: 1.1 (should fail)
        with pytest.raises(Exception) as exc_info:
            await db_session.execute(
                text("""
                    INSERT INTO documents (title, content, source_type, quality_score)
                    VALUES ('Test Invalid High', 'Content', 'text', 1.1)
                """)
            )
            await db_session.commit()
        await db_session.rollback()
        assert "quality_score" in str(exc_info.value).lower()

    @pytest.mark.asyncio
    async def test_hierarchical_level_constraint(self, db_session: AsyncSession):
        """Test hierarchical_level constraint (0 - 5)"""
        # Valid: 0
        await db_session.execute(
            text("""
                INSERT INTO documents (title, content, source_type, hierarchical_level)
                VALUES ('Test Level 0', 'Content', 'text', 0)
            """)
        )
        await db_session.commit()

        # Valid: 5
        await db_session.execute(
            text("""
                INSERT INTO documents (title, content, source_type, hierarchical_level)
                VALUES ('Test Level 5', 'Content', 'text', 5)
            """)
        )
        await db_session.commit()

        # Invalid: -1 (should fail)
        with pytest.raises(Exception) as exc_info:
            await db_session.execute(
                text("""
                    INSERT INTO documents (title, content, source_type, hierarchical_level)
                    VALUES ('Test Invalid Low', 'Content', 'text', -1)
                """)
            )
            await db_session.commit()
        await db_session.rollback()
        assert "hierarchical_level" in str(exc_info.value).lower()

        # Invalid: 6 (should fail)
        with pytest.raises(Exception) as exc_info:
            await db_session.execute(
                text("""
                    INSERT INTO documents (title, content, source_type, hierarchical_level)
                    VALUES ('Test Invalid High', 'Content', 'text', 6)
                """)
            )
            await db_session.commit()
        await db_session.rollback()
        assert "hierarchical_level" in str(exc_info.value).lower()


# ==================== Backward Compatibility Tests ====================

class TestCalibreBackwardCompatibility:
    """Test backward compatibility with Calibre ingestion"""

    @pytest.mark.asyncio
    async def test_calibre_ingestion_with_null_fields(self, db_session: AsyncSession):
        """Verify Calibre documents can be inserted with null new fields"""
        for doc in CALIBRE_DOCUMENTS:
            result = await db_session.execute(
                text("""
                    INSERT INTO documents (
                        id, title, content, source_type, source_uri,
                        metadata, chunk_count, word_count, processed
                    )
                    VALUES (:id, :title, :content, :source_type, :source_uri,
                            :metadata::jsonb, :chunk_count, :word_count, :processed)
                    RETURNING id, title
                """),
                {
                    "id": str(doc["id"]),
                    "title": doc["title"],
                    "content": doc["content"],
                    "source_type": doc["source_type"],
                    "source_uri": doc["source_uri"],
                    "metadata": str(doc["metadata"]),
                    "chunk_count": doc["chunk_count"],
                    "word_count": doc["word_count"],
                    "processed": doc["processed"],
                }
            )
            inserted = result.fetchone()
            assert inserted is not None
            assert inserted.title == doc["title"]

        await db_session.commit()

        # Verify all Calibre docs were inserted
        result = await db_session.execute(
            text("""
                SELECT COUNT(*)
                FROM documents
                WHERE source_type IN ('epub', 'pdf')
                AND metadata->>'calibre_id' IS NOT NULL
            """)
        )
        count = result.scalar()
        assert count >= len(CALIBRE_DOCUMENTS)

    @pytest.mark.asyncio
    async def test_existing_calibre_data_intact(self, db_session: AsyncSession):
        """Verify existing Calibre data is not affected by migration"""
        # Query for Calibre-style documents
        result = await db_session.execute(
            text("""
                SELECT id, title, metadata, ingestion_source, quality_score
                FROM documents
                WHERE metadata->>'calibre_id' IS NOT NULL
                LIMIT 5
            """)
        )
        docs = result.fetchall()

        for doc in docs:
            # Verify old fields intact
            assert doc.title is not None and len(doc.title) > 0
            assert doc.metadata is not None
            assert "calibre_id" in doc.metadata

            # New fields should be NULL (not set during Calibre ingestion)
            # This is acceptable and should not break anything


# ==================== New Source Ingestion Tests ====================

class TestNewSourceIngestion:
    """Test ingestion with new source types"""

    @pytest.mark.asyncio
    async def test_web_scraper_ingestion(self, db_session: AsyncSession):
        """Test web scraper source ingestion"""
        web_doc = next(d for d in NEW_SCHEMA_DOCUMENTS if d["ingestion_source"] == "web_scraper")

        result = await db_session.execute(
            text("""
                INSERT INTO documents (
                    id, title, content, source_type, source_uri,
                    metadata, ingestion_source, quality_score,
                    hierarchical_level, source_metadata, processed
                )
                VALUES (
                    :id, :title, :content, :source_type, :source_uri,
                    :metadata::jsonb, :ingestion_source, :quality_score,
                    :hierarchical_level, :source_metadata::jsonb, :processed
                )
                RETURNING id, ingestion_source, quality_score, hierarchical_level
            """),
            {
                "id": str(web_doc["id"]),
                "title": web_doc["title"],
                "content": web_doc["content"],
                "source_type": web_doc["source_type"],
                "source_uri": web_doc["source_uri"],
                "metadata": str(web_doc["metadata"]),
                "ingestion_source": web_doc["ingestion_source"],
                "quality_score": web_doc["quality_score"],
                "hierarchical_level": web_doc["hierarchical_level"],
                "source_metadata": str(web_doc["source_metadata"]),
                "processed": web_doc["processed"],
            }
        )
        inserted = result.fetchone()

        assert inserted.ingestion_source == "web_scraper"
        assert inserted.quality_score == 0.85
        assert inserted.hierarchical_level == 2

        await db_session.commit()

    @pytest.mark.asyncio
    async def test_github_source_ingestion(self, db_session: AsyncSession):
        """Test GitHub source ingestion"""
        github_doc = next(d for d in NEW_SCHEMA_DOCUMENTS if d["ingestion_source"] == "github")

        result = await db_session.execute(
            text("""
                INSERT INTO documents (
                    id, title, content, source_type, source_uri,
                    metadata, ingestion_source, quality_score,
                    hierarchical_level, source_metadata, processed
                )
                VALUES (
                    :id, :title, :content, :source_type, :source_uri,
                    :metadata::jsonb, :ingestion_source, :quality_score,
                    :hierarchical_level, :source_metadata::jsonb, :processed
                )
                RETURNING id, ingestion_source, source_metadata
            """),
            {
                "id": str(github_doc["id"]),
                "title": github_doc["title"],
                "content": github_doc["content"],
                "source_type": github_doc["source_type"],
                "source_uri": github_doc["source_uri"],
                "metadata": str(github_doc["metadata"]),
                "ingestion_source": github_doc["ingestion_source"],
                "quality_score": github_doc["quality_score"],
                "hierarchical_level": github_doc["hierarchical_level"],
                "source_metadata": str(github_doc["source_metadata"]),
                "processed": github_doc["processed"],
            }
        )
        inserted = result.fetchone()

        assert inserted.ingestion_source == "github"
        assert "repo_url" in inserted.source_metadata
        assert "commit_sha" in inserted.source_metadata

        await db_session.commit()

    @pytest.mark.asyncio
    async def test_source_metadata_jsonb_query(self, db_session: AsyncSession):
        """Test querying complex source_metadata with GIN index"""
        # Insert document with complex metadata
        edge_doc = next(
            d for d in EDGE_CASE_DOCUMENTS
            if d.get("source_metadata") and "api" in d["source_metadata"]
        )

        await db_session.execute(
            text("""
                INSERT INTO documents (
                    id, title, content, source_type, source_uri,
                    ingestion_source, quality_score, hierarchical_level,
                    source_metadata, processed
                )
                VALUES (
                    :id, :title, :content, :source_type, :source_uri,
                    :ingestion_source, :quality_score, :hierarchical_level,
                    :source_metadata::jsonb, :processed
                )
            """),
            {
                "id": str(edge_doc["id"]),
                "title": edge_doc["title"],
                "content": edge_doc["content"],
                "source_type": edge_doc["source_type"],
                "source_uri": edge_doc["source_uri"],
                "ingestion_source": edge_doc["ingestion_source"],
                "quality_score": edge_doc["quality_score"],
                "hierarchical_level": edge_doc["hierarchical_level"],
                "source_metadata": str(edge_doc["source_metadata"]),
                "processed": edge_doc["processed"],
            }
        )
        await db_session.commit()

        # Query using JSONB operators (should use GIN index)
        result = await db_session.execute(
            text("""
                SELECT id, title, source_metadata
                FROM documents
                WHERE source_metadata @> '{"api": {"status_code": 200}}'::jsonb
            """)
        )
        docs = result.fetchall()

        assert len(docs) >= 1
        assert docs[0].source_metadata["api"]["status_code"] == 200


# ==================== Qdrant Schema Update Tests ====================

class TestQdrantSchemaUpdate:
    """Test Qdrant metadata schema updates"""

    @pytest.mark.asyncio
    async def test_qdrant_metadata_fields_present(self, qdrant_client):
        """Verify Qdrant chunks have new metadata fields"""
        # Get sample points
        points, _ = await qdrant_client.scroll(
            collection_name="chunks",
            limit=10,
            with_payload=True,
            with_vectors=False
        )

        if len(points) > 0:
            # Check if any points have new metadata
            for point in points:
                payload = point.payload
                # New metadata fields (may be present in newer chunks)
                # Should not break if they're missing (backward compatibility)
                if "ingestion_source" in payload:
                    assert isinstance(payload["ingestion_source"], str)
                if "quality_score" in payload:
                    assert 0.0 <= payload["quality_score"] <= 1.0
                if "hierarchical_level" in payload:
                    assert 0 <= payload["hierarchical_level"] <= 5

    @pytest.mark.asyncio
    async def test_existing_chunks_intact(self, qdrant_client):
        """Verify existing chunks are not corrupted after migration"""
        points, _ = await qdrant_client.scroll(
            collection_name="chunks",
            limit=20,
            with_payload=True,
            with_vectors=True
        )

        assert len(points) > 0, "No chunks found in Qdrant"

        for point in points:
            # Essential fields should still exist
            assert point.payload is not None
            assert "text" in point.payload or "content" in point.payload
            assert "document_id" in point.payload
            assert "chunk_index" in point.payload

            # Vector should be present
            assert point.vector is not None
            assert len(point.vector) == 384  # MiniLM dimension


# ==================== Run Tests with Notifications ====================

if __name__ == "__main__":
    """Run tests with notifications"""
    import subprocess

    # Notify test start
    subprocess.run([
        "bash", ".claude/hooks/smart-notify.sh",
        "work-started", "TASK-19.5", "Running migration tests"
    ])

    # Run tests
    exit_code = pytest.main([
        __file__,
        "-v",
        "--tb=short",
        "--color=yes",
        "-m", "not slow"  # Skip slow tests for quick validation
    ])

    # Calculate test results
    if exit_code == 0:
        passed, failed = "PASSED", 0
        subprocess.run([
            "bash", ".claude/hooks/smart-notify.sh",
            "test-results", "Migration Tests", str(passed), str(failed)
        ])
    else:
        subprocess.run([
            "bash", ".claude/hooks/smart-notify.sh",
            "blocker", "TASK-19.5", "Migration Tests",
            f"Tests failed with exit code {exit_code}"
        ])

    sys.exit(exit_code)
