"""
Integration tests for PDF ingestion
Tests end-to-end PDF processing with database and chunking.
"""

import pytest
import os
from pathlib import Path

from src.cortex.ingestion.pdf import PDFIngester
from src.cortex.core.ingestion_sources import IngestionSource
from src.cortex.models.content import SourceType


@pytest.fixture
def pdf_ingester():
    """Create PDF ingester with database connection"""
    return PDFIngester(
        chunk_size=512,
        chunk_overlap=50,
        enable_hierarchical_chunking=True,
        pages_per_chunk=2,
    )


@pytest.mark.integration
@pytest.mark.asyncio
class TestPDFIngestionIntegration:
    """Integration tests for PDF ingestion"""

    async def test_ingest_sample_pdf(self, pdf_ingester, test_db):
        """Test ingestion of a real PDF file"""
        # Note: This requires a sample PDF file in tests/fixtures/
        sample_pdf = Path(__file__).parent.parent / "fixtures" / "sample.pdf"

        if not sample_pdf.exists():
            pytest.skip("Sample PDF file not found")

        data = {
            "file_path": str(sample_pdf),
            "metadata": {
                "test_source": "integration_test"
            }
        }

        document = await pdf_ingester.ingest(IngestionSource.FILESYSTEM, data)

        # Verify document created
        assert document is not None
        assert document.id is not None
        assert document.title
        assert document.source_type == SourceType.PDF

        # Verify metadata
        metadata = document.metadata
        assert metadata is not None
        assert metadata.get("page_count", 0) > 0
        assert metadata.get("extraction_method") in ["PyMuPDF", "pypdf"]

        # Verify content
        assert len(document.content) > 0

    async def test_ingest_creates_hierarchical_chunks(self, pdf_ingester, test_db):
        """Test that hierarchical chunks are created"""
        sample_pdf = Path(__file__).parent.parent / "fixtures" / "sample.pdf"

        if not sample_pdf.exists():
            pytest.skip("Sample PDF file not found")

        data = {"file_path": str(sample_pdf)}
        document = await pdf_ingester.ingest(IngestionSource.FILESYSTEM, data)

        # Fetch chunks from database
        from src.cortex.core.database import get_chunks_by_document
        chunks = await get_chunks_by_document(str(document.id))

        # Verify chunks created
        assert len(chunks) > 0

        # Verify hierarchical structure
        page_chunks = [c for c in chunks if c.metadata.get("level") == "page"]
        section_chunks = [c for c in chunks if c.metadata.get("level") == "section"]

        assert len(page_chunks) > 0
        # Sections only created for long pages

        # Verify parent-child relationships
        for section in section_chunks:
            assert section.parent_chunk_id is not None

    async def test_ingest_with_quality_metrics(self, pdf_ingester, test_db):
        """Test quality metrics are calculated"""
        sample_pdf = Path(__file__).parent.parent / "fixtures" / "sample.pdf"

        if not sample_pdf.exists():
            pytest.skip("Sample PDF file not found")

        data = {"file_path": str(sample_pdf)}
        document = await pdf_ingester.ingest(IngestionSource.FILESYSTEM, data)

        metadata = document.metadata
        quality_metrics = metadata.get("quality_metrics")

        assert quality_metrics is not None
        assert "completeness_score" in quality_metrics
        assert "has_metadata" in quality_metrics
        assert "has_structure" in quality_metrics

    async def test_ingest_handles_metadata_extraction(self, pdf_ingester, test_db):
        """Test metadata extraction from PDF"""
        sample_pdf = Path(__file__).parent.parent / "fixtures" / "sample.pdf"

        if not sample_pdf.exists():
            pytest.skip("Sample PDF file not found")

        data = {"file_path": str(sample_pdf)}
        document = await pdf_ingester.ingest(IngestionSource.FILESYSTEM, data)

        metadata = document.metadata

        # Verify expected metadata fields
        assert "file_name" in metadata
        assert "file_size" in metadata
        assert "page_count" in metadata
        assert "pdf_type" in metadata
        assert "extraction_method" in metadata

        # Verify PDF-specific metadata
        assert metadata.get("is_pdf") is True
        assert isinstance(metadata.get("page_count"), int)
        assert metadata.get("page_count") > 0

    async def test_ingest_preserves_page_boundaries(self, pdf_ingester, test_db):
        """Test that page boundaries are preserved in chunks"""
        sample_pdf = Path(__file__).parent.parent / "fixtures" / "sample.pdf"

        if not sample_pdf.exists():
            pytest.skip("Sample PDF file not found")

        data = {"file_path": str(sample_pdf)}
        document = await pdf_ingester.ingest(IngestionSource.FILESYSTEM, data)

        from src.cortex.core.database import get_chunks_by_document
        chunks = await get_chunks_by_document(str(document.id))

        # Verify page chunks have page numbers
        page_chunks = [c for c in chunks if c.metadata.get("level") == "page"]

        for chunk in page_chunks:
            assert "page_number" in chunk.metadata
            assert isinstance(chunk.metadata["page_number"], int)
            assert chunk.metadata["page_number"] > 0

    async def test_ingest_with_custom_metadata(self, pdf_ingester, test_db):
        """Test custom metadata is preserved"""
        sample_pdf = Path(__file__).parent.parent / "fixtures" / "sample.pdf"

        if not sample_pdf.exists():
            pytest.skip("Sample PDF file not found")

        custom_metadata = {
            "category": "research",
            "tags": ["test", "integration"],
            "custom_field": "custom_value"
        }

        data = {
            "file_path": str(sample_pdf),
            "metadata": custom_metadata
        }

        document = await pdf_ingester.ingest(IngestionSource.FILESYSTEM, data)

        # Verify custom metadata preserved
        for key, value in custom_metadata.items():
            assert document.metadata.get(key) == value
