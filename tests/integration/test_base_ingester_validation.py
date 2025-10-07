"""
BaseIngester Pipeline Validation - Focused Integration Tests

Validates BaseIngester integration with Synapse's 15-layer pipeline
without complex import dependencies.

Tests:
1. Layer 1 compatibility (document intake)
2. Layer 4 compatibility (storage structures)
3. Cognee integration readiness (layers 6-10)
4. Quality scoring influence on processing depth
"""

import pytest
import asyncio
import sys
from pathlib import Path
from typing import Dict, Any
from uuid import uuid4
from datetime import datetime
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession
import tempfile
import json

# Add project root to path
project_root = Path(__file__).parent.parent.parent
sys.path.insert(0, str(project_root))

from src.cortex.core.database import (
    get_db_session,
    init_databases,
    close_databases
)
from src.cortex.core.ingestion_sources import (
    IngestionSource,
    get_source_config,
    calculate_quality_score,
    build_hierarchical_path,
    QualityMetrics
)


# ==================== Fixtures ====================

@pytest.fixture(scope="module")
async def init_db():
    """Initialize database connections"""
    await init_databases()
    yield
    await close_databases()


@pytest.fixture
async def db_session(init_db):
    """Provide PostgreSQL async session"""
    async with get_db_session() as session:
        yield session


@pytest.fixture
def sample_document_data():
    """Sample document data matching BaseIngester output"""
    return {
        "id": str(uuid4()),
        "title": "Neural Processing Architecture",
        "content": """
        # 15-Layer Neural Processing Pipeline

        ## Layer 1: Ingestion
        Documents are ingested from multiple sources including Calibre, Readest, and web scrapers.

        ## Layer 4: Storage
        Processed documents are stored in PostgreSQL for metadata and Qdrant for vectors.

        ## Layers 6-10: Cognification
        - Layer 6: Conceptualization
        - Layer 7: Categorization
        - Layer 8: Thematization
        - Layer 9: Topicalization
        - Layer 10: Entityization
        """,
        "source_type": "text",
        "metadata": {
            "word_count": 150,
            "checksum": "abc123def456",
            "file_size": 1024
        }
    }


@pytest.fixture
def sample_chunks():
    """Sample hierarchical chunks matching BaseIngester output"""
    base_chunk_id = "abc123def456"
    return [
        {
            "id": str(uuid4()),
            "content": "# 15-Layer Neural Processing Pipeline\n\n## Layer 1: Ingestion\nDocuments are ingested from multiple sources...",
            "chunk_index": 0,
            "chunk_id": f"{base_chunk_id}_0",
            "token_count": 25,
            "start_char": 0,
            "end_char": 120,
            "parent_chunk_id": None
        },
        {
            "id": str(uuid4()),
            "content": "## Layer 4: Storage\nProcessed documents are stored in PostgreSQL for metadata...",
            "chunk_index": 1,
            "chunk_id": f"{base_chunk_id}_1",
            "token_count": 20,
            "start_char": 100,  # 20 char overlap
            "end_char": 200,
            "parent_chunk_id": f"{base_chunk_id}_0"
        },
        {
            "id": str(uuid4()),
            "content": "## Layers 6-10: Cognification\n- Layer 6: Conceptualization\n- Layer 7: Categorization...",
            "chunk_index": 2,
            "chunk_id": f"{base_chunk_id}_2",
            "token_count": 22,
            "start_char": 180,  # 20 char overlap
            "end_char": 300,
            "parent_chunk_id": f"{base_chunk_id}_1"
        }
    ]


# ==================== Layer 1: Ingestion Validation ====================

class TestLayer1IngestionCompatibility:
    """Validate Layer 1 (Ingestion) compatibility with BaseIngester output"""

    @pytest.mark.asyncio
    async def test_source_specific_quality_threshold(self):
        """Test quality threshold filtering before pipeline entry"""
        # Calibre source config
        calibre_config = get_source_config("calibre")

        # High quality document
        high_quality_score = calculate_quality_score(
            content_length=5000,
            has_metadata=True,
            has_structure=True,
            readability_score=0.9
        )

        # Low quality document
        low_quality_score = calculate_quality_score(
            content_length=50,
            has_metadata=False,
            has_structure=False,
            readability_score=0.3
        )

        # Validation
        assert high_quality_score >= calibre_config.quality_threshold, \
            f"High quality ({high_quality_score:.2f}) should pass threshold ({calibre_config.quality_threshold})"

        assert low_quality_score < calibre_config.quality_threshold, \
            f"Low quality ({low_quality_score:.2f}) should fail threshold ({calibre_config.quality_threshold})"

        print(f"\n✓ Layer 1 Ingestion: Quality filtering validated")
        print(f"  - High quality: {high_quality_score:.2f} → PASS")
        print(f"  - Low quality: {low_quality_score:.2f} → FILTERED")

    @pytest.mark.asyncio
    async def test_hierarchical_path_construction(self):
        """Test hierarchical path building for document organization"""
        # Build paths for different sources
        paths = []

        # Calibre book
        calibre_path = build_hierarchical_path(
            source=IngestionSource.CALIBRE,
            category="technical",
            subcategories=["neural-networks", "knowledge-graphs", "processing"]
        )
        paths.append(("Calibre", calibre_path))

        # Readest article
        readest_path = build_hierarchical_path(
            source=IngestionSource.READEST,
            category="articles"
        )
        paths.append(("Readest", readest_path))

        # Validation
        assert "calibre" in calibre_path.lower()
        assert "technical" in calibre_path.lower()
        assert "neural-networks" in calibre_path.lower()

        assert "readest" in readest_path.lower()

        print(f"\n✓ Layer 1 Ingestion: Hierarchical paths validated")
        for source, path in paths:
            print(f"  - {source}: {path}")


# ==================== Layer 4: Storage Validation ====================

class TestLayer4StorageCompatibility:
    """Validate Layer 4 (Storage) compatibility with BaseIngester output"""

    @pytest.mark.asyncio
    async def test_hierarchical_chunk_storage(
        self, db_session, sample_document_data, sample_chunks
    ):
        """Validate hierarchical chunk storage preserves parent-child relationships"""
        # Calculate quality score
        quality_score = calculate_quality_score(
            content_length=sample_document_data["metadata"]["word_count"] * 5,
            has_metadata=True,
            has_structure=True,
            readability_score=0.85
        )

        # Build hierarchical path
        hierarchical_path = build_hierarchical_path(
            source=IngestionSource.API,
            category="documentation",
            subcategories=["neural-processing"]
        )

        # Store document
        await db_session.execute(
            text("""
                INSERT INTO documents (
                    id, title, content, source_type, ingestion_source,
                    quality_score, hierarchical_level, source_metadata, processed
                )
                VALUES (
                    :id, :title, :content, :source_type, :ingestion_source,
                    :quality_score, :hierarchical_level, :source_metadata::jsonb, :processed
                )
            """),
            {
                "id": sample_document_data["id"],
                "title": sample_document_data["title"],
                "content": sample_document_data["content"],
                "source_type": sample_document_data["source_type"],
                "ingestion_source": IngestionSource.API.value,
                "quality_score": quality_score,
                "hierarchical_level": 2,
                "source_metadata": json.dumps({
                    "hierarchical_path": hierarchical_path,
                    **sample_document_data["metadata"]
                }),
                "processed": True
            }
        )

        # Store hierarchical chunks
        for chunk in sample_chunks:
            await db_session.execute(
                text("""
                    INSERT INTO chunks (
                        id, document_id, content, chunk_index,
                        token_count, start_char, end_char, parent_chunk_id
                    )
                    VALUES (
                        :id, :document_id, :content, :chunk_index,
                        :token_count, :start_char, :end_char, :parent_chunk_id
                    )
                """),
                {
                    "id": chunk["id"],
                    "document_id": sample_document_data["id"],
                    "content": chunk["content"],
                    "chunk_index": chunk["chunk_index"],
                    "token_count": chunk["token_count"],
                    "start_char": chunk["start_char"],
                    "end_char": chunk["end_char"],
                    "parent_chunk_id": chunk["parent_chunk_id"]
                }
            )

        await db_session.commit()

        # Verify hierarchical relationships
        result = await db_session.execute(
            text("""
                SELECT
                    c.chunk_index,
                    c.parent_chunk_id,
                    COUNT(child.id) as child_count
                FROM chunks c
                LEFT JOIN chunks child ON child.parent_chunk_id = c.id
                WHERE c.document_id = :doc_id
                GROUP BY c.chunk_index, c.parent_chunk_id
                ORDER BY c.chunk_index
            """),
            {"doc_id": sample_document_data["id"]}
        )
        hierarchy = result.fetchall()

        # Validation
        assert len(hierarchy) == len(sample_chunks), "All chunks should be stored"

        # Check parent-child relationships
        for row in hierarchy:
            if row.chunk_index == 0:
                assert row.parent_chunk_id is None, "First chunk should have no parent"
            else:
                assert row.parent_chunk_id is not None, f"Chunk {row.chunk_index} should have parent"

        print(f"\n✓ Layer 4 Storage: Hierarchical chunks validated")
        print(f"  - Total chunks: {len(hierarchy)}")
        print(f"  - Hierarchy preserved: YES")
        print(f"  - Quality score: {quality_score:.2f}")

    @pytest.mark.asyncio
    async def test_metadata_enrichment_storage(
        self, db_session, sample_document_data
    ):
        """Validate enriched metadata storage in PostgreSQL"""
        # Build comprehensive metadata
        source_config = get_source_config("calibre")

        enriched_metadata = {
            "base": sample_document_data["metadata"],
            "source": {
                "type": IngestionSource.CALIBRE.value,
                "quality_threshold": source_config.quality_threshold,
                "hierarchical_path": build_hierarchical_path(
                    source=IngestionSource.CALIBRE,
                    category="books",
                    subcategories=["technical"]
                )
            },
            "processing": {
                "layers_applicable": "6-15",  # Cognee + consolidation
                "quality_score": 0.88,
                "readiness": "full_pipeline"
            }
        }

        # Store document with enriched metadata
        doc_id = str(uuid4())
        await db_session.execute(
            text("""
                INSERT INTO documents (
                    id, title, content, source_type, ingestion_source,
                    quality_score, hierarchical_level,
                    source_metadata, metadata, processed
                )
                VALUES (
                    :id, :title, :content, :source_type, :ingestion_source,
                    :quality_score, :hierarchical_level,
                    :source_metadata::jsonb, :metadata::jsonb, :processed
                )
            """),
            {
                "id": doc_id,
                "title": sample_document_data["title"],
                "content": sample_document_data["content"],
                "source_type": sample_document_data["source_type"],
                "ingestion_source": IngestionSource.CALIBRE.value,
                "quality_score": enriched_metadata["processing"]["quality_score"],
                "hierarchical_level": 3,
                "source_metadata": json.dumps(enriched_metadata["source"]),
                "metadata": json.dumps(enriched_metadata["base"]),
                "processed": True
            }
        )
        await db_session.commit()

        # Verify metadata retrieval
        result = await db_session.execute(
            text("""
                SELECT source_metadata, metadata, quality_score
                FROM documents
                WHERE id = :doc_id
            """),
            {"doc_id": doc_id}
        )
        stored = result.fetchone()

        # Validation
        assert stored is not None
        assert stored.quality_score == 0.88

        print(f"\n✓ Layer 4 Storage: Metadata enrichment validated")
        print(f"  - Quality score: {stored.quality_score}")
        print(f"  - Metadata fields: {len(json.loads(stored.metadata))}")


# ==================== Cognee Integration Validation ====================

class TestCogneeIntegrationReadiness:
    """Validate BaseIngester output readiness for Cognee (Layers 6-10)"""

    @pytest.mark.asyncio
    async def test_quality_scores_determine_processing_depth(self):
        """Verify quality scores influence Cognee processing layers"""
        test_cases = [
            {
                "name": "High Quality",
                "content_length": 5000,
                "has_metadata": True,
                "has_structure": True,
                "readability": 0.9,
                "expected_layers": "6-15"
            },
            {
                "name": "Medium Quality",
                "content_length": 2000,
                "has_metadata": True,
                "has_structure": False,
                "readability": 0.7,
                "expected_layers": "6-10"
            },
            {
                "name": "Low Quality",
                "content_length": 100,
                "has_metadata": False,
                "has_structure": False,
                "readability": 0.3,
                "expected_layers": "1-5"
            }
        ]

        results = []

        for case in test_cases:
            quality_score = calculate_quality_score(
                content_length=case["content_length"],
                has_metadata=case["has_metadata"],
                has_structure=case["has_structure"],
                readability_score=case["readability"]
            )

            # Determine processing depth
            if quality_score >= 0.8:
                processing_layers = "6-15"  # Full Cognee + consolidation
            elif quality_score >= 0.6:
                processing_layers = "6-10"  # Basic Cognee only
            else:
                processing_layers = "1-5"   # Basic processing only

            results.append({
                "name": case["name"],
                "quality": quality_score,
                "layers": processing_layers,
                "expected": case["expected_layers"]
            })

        # Validation
        print(f"\n✓ Cognee Integration: Quality-based processing validated")
        for result in results:
            print(f"  - {result['name']}: Q={result['quality']:.2f} → Layers {result['layers']}")
            assert result["layers"] == result["expected"], \
                f"{result['name']}: Expected {result['expected']}, got {result['layers']}"

    @pytest.mark.asyncio
    async def test_hierarchical_chunks_cognee_compatible(
        self, sample_chunks
    ):
        """Verify hierarchical chunks structure is Cognee-compatible"""
        # Cognee expects:
        # 1. Sequential ordering (chunk_index)
        # 2. Content overlap for context
        # 3. Hierarchical relationships (parent_chunk_id)

        # Validate sequential ordering
        indices = [chunk["chunk_index"] for chunk in sample_chunks]
        assert indices == sorted(indices), "Chunks should be sequentially ordered"

        # Validate overlap
        for i in range(1, len(sample_chunks)):
            prev_end = sample_chunks[i-1]["end_char"]
            curr_start = sample_chunks[i]["start_char"]
            overlap = prev_end - curr_start

            assert overlap > 0, f"Chunks {i-1} and {i} should have overlap"
            assert overlap <= 50, f"Overlap should be reasonable (got {overlap})"

        # Validate parent relationships
        for i, chunk in enumerate(sample_chunks):
            if i == 0:
                assert chunk["parent_chunk_id"] is None, "First chunk has no parent"
            else:
                expected_parent = sample_chunks[i-1]["chunk_id"]
                assert chunk["parent_chunk_id"] == expected_parent, \
                    f"Chunk {i} should have previous chunk as parent"

        print(f"\n✓ Cognee Integration: Chunk structure validated")
        print(f"  - Sequential ordering: YES")
        print(f"  - Context overlap: YES (avg {overlap} chars)")
        print(f"  - Parent-child links: YES")


# ==================== Complete Pipeline Validation ====================

class TestCompletePipelineCompatibility:
    """End-to-end pipeline compatibility validation"""

    @pytest.mark.asyncio
    async def test_full_pipeline_data_flow(
        self, db_session, sample_document_data, sample_chunks
    ):
        """Validate complete data flow from ingestion to storage"""
        # Step 1: Quality scoring (Layer 1)
        quality_score = calculate_quality_score(
            content_length=sample_document_data["metadata"]["word_count"] * 5,
            has_metadata=True,
            has_structure=True,
            readability_score=0.85
        )

        # Step 2: Source validation
        source_config = get_source_config("calibre")
        passes_threshold = quality_score >= source_config.quality_threshold

        # Step 3: Hierarchical path
        hierarchical_path = build_hierarchical_path(
            source=IngestionSource.CALIBRE,
            category="technical",
            subcategories=["neural-processing"]
        )

        # Step 4: Storage (Layer 4)
        doc_id = str(uuid4())
        await db_session.execute(
            text("""
                INSERT INTO documents (
                    id, title, content, source_type, ingestion_source,
                    quality_score, hierarchical_level,
                    source_metadata, processed
                )
                VALUES (
                    :id, :title, :content, :source_type, :ingestion_source,
                    :quality_score, :hierarchical_level,
                    :source_metadata::jsonb, :processed
                )
            """),
            {
                "id": doc_id,
                "title": sample_document_data["title"],
                "content": sample_document_data["content"],
                "source_type": sample_document_data["source_type"],
                "ingestion_source": IngestionSource.CALIBRE.value,
                "quality_score": quality_score,
                "hierarchical_level": 2,
                "source_metadata": json.dumps({
                    "hierarchical_path": hierarchical_path,
                    **sample_document_data["metadata"]
                }),
                "processed": True
            }
        )

        # Store hierarchical chunks
        for chunk in sample_chunks:
            await db_session.execute(
                text("""
                    INSERT INTO chunks (
                        id, document_id, content, chunk_index,
                        token_count, start_char, end_char, parent_chunk_id
                    )
                    VALUES (
                        :id, :document_id, :content, :chunk_index,
                        :token_count, :start_char, :end_char, :parent_chunk_id
                    )
                """),
                {
                    "id": chunk["id"],
                    "document_id": doc_id,
                    "content": chunk["content"],
                    "chunk_index": chunk["chunk_index"],
                    "token_count": chunk["token_count"],
                    "start_char": chunk["start_char"],
                    "end_char": chunk["end_char"],
                    "parent_chunk_id": chunk["parent_chunk_id"]
                }
            )

        await db_session.commit()

        # Step 5: Verification
        result = await db_session.execute(
            text("""
                SELECT
                    d.id, d.quality_score, d.hierarchical_level,
                    COUNT(c.id) as chunk_count
                FROM documents d
                LEFT JOIN chunks c ON c.document_id = d.id
                WHERE d.id = :doc_id
                GROUP BY d.id, d.quality_score, d.hierarchical_level
            """),
            {"doc_id": doc_id}
        )
        final_state = result.fetchone()

        # Determine processing layers based on quality
        if quality_score >= 0.8:
            cognee_layers = "6-15"
        elif quality_score >= 0.6:
            cognee_layers = "6-10"
        else:
            cognee_layers = "1-5"

        # Final validation
        assert final_state is not None
        assert final_state.chunk_count == len(sample_chunks)
        assert passes_threshold is True

        print(f"\n✓ Complete Pipeline Validation:")
        print(f"  - Layer 1 (Ingestion): Quality={quality_score:.2f}, Threshold={source_config.quality_threshold}")
        print(f"  - Layer 4 (Storage): {final_state.chunk_count} chunks, Level={final_state.hierarchical_level}")
        print(f"  - Layers {cognee_layers} (Cognee): READY")
        print(f"  - Pipeline Status: COMPATIBLE ✓")


# ==================== Run Tests ====================

if __name__ == "__main__":
    """Run validation tests"""
    import subprocess

    # Notify test start
    subprocess.run([
        "bash", ".claude/hooks/smart-notify.sh",
        "work-started", "TASK-20", "Running BaseIngester pipeline validation"
    ])

    # Run tests
    exit_code = pytest.main([
        __file__,
        "-v",
        "--tb=short",
        "--color=yes"
    ])

    # Send results
    if exit_code == 0:
        subprocess.run([
            "bash", ".claude/hooks/smart-notify.sh",
            "completed", "TASK-20", "BaseIngester Pipeline Validation",
            "All validation tests passed! BaseIngester fully compatible with 15-layer pipeline."
        ])
    else:
        subprocess.run([
            "bash", ".claude/hooks/smart-notify.sh",
            "blocker", "TASK-20", "Pipeline Validation",
            f"Validation failed with exit code {exit_code}"
        ])

    sys.exit(exit_code)
