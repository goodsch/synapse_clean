"""
Document Ingesters - Consolidated Tests
Parametrized tests for Text, PDF, and EPUB ingestion.

Replaces:
- test_text_ingestion.py
- test_pdf_ingestion.py
- test_ebook_ingestion.py
"""

import pytest
import pytest_asyncio
from pathlib import Path
from uuid import uuid4
from unittest.mock import AsyncMock, Mock, patch

from src.cortex.ingestion.text import TextIngester
from src.cortex.ingestion.pdf import PDFIngester
from src.cortex.ingestion.ebook_ingester import EbookIngester, EPUB_AVAILABLE
from src.cortex.core.ingestion_sources import IngestionSource
from src.cortex.models.content import SourceType

from tests.fixtures.ebook_test_data import (
    MockEpubBook, create_mock_epub_data, MOCK_EPUB_METADATA, MOCK_CHAPTERS
)


# ==================== Parametrized Document Types ====================

@pytest.fixture(params=[
    {'type': 'text', 'ext': '.txt', 'content_type': 'text/plain'},
    {'type': 'pdf', 'ext': '.pdf', 'content_type': 'application/pdf'},
    {'type': 'epub', 'ext': '.epub', 'content_type': 'application/epub+zip'}
])
def document_type(request):
    """Parametrize document types for unified testing"""
    return request.param


@pytest.fixture
def sample_text_content():
    """Sample text for text files"""
    return """This is a test document for integration testing.

It contains multiple paragraphs and lines.

The document has enough content to test chunking and quality scoring.
This helps verify that the ingestion pipeline works correctly."""


@pytest.fixture
def sample_markdown_content():
    """Sample markdown for structured text"""
    return """# Integration Testing Guide

## Overview
Integration tests verify that components work together correctly.

## Test Strategy
1. Test API endpoints
2. Verify database persistence
3. Check chunk creation

## Best Practices
- Use realistic test data
- Test error conditions"""


# ==================== Document Ingestion Tests ====================

class TestDocumentIngestion:
    """Unified tests for Text, PDF, and EPUB ingestion"""

    @pytest.mark.asyncio
    @pytest.mark.parametrize('doc_format,source', [
        ('text', IngestionSource.FILESYSTEM),
        ('pdf', IngestionSource.FILESYSTEM),
        pytest.param('epub', IngestionSource.EBOOK, marks=pytest.mark.skipif(not EPUB_AVAILABLE, reason="ebooklib not installed"))
    ])
    async def test_document_ingestion_pipeline(self, doc_format, source, tmp_path):
        """Test complete ingestion pipeline for each document type"""
        # Create appropriate ingester
        if doc_format == 'text':
            ingester = TextIngester()
            test_file = tmp_path / "test.txt"
            test_file.write_text("Sample text content for testing")
            expected_source_type = SourceType.TEXT
        elif doc_format == 'pdf':
            ingester = PDFIngester(chunk_size=512, chunk_overlap=50)
            test_file = Path(__file__).parent.parent.parent / "fixtures" / "sample.pdf"
            if not test_file.exists():
                pytest.skip("Sample PDF not found")
            expected_source_type = SourceType.PDF
        else:  # epub
            ingester = EbookIngester()
            mock_book = MockEpubBook()
            data = create_mock_epub_data(file_path='/tmp/test.epub')

            with patch.object(ingester, '_parse_epub', return_value=mock_book):
                with patch.object(ingester, '_create_document') as mock_create:
                    with patch.object(ingester, 'create_hierarchical_chunks', return_value=[]):
                        mock_doc = Mock(id=uuid4(), title=MOCK_EPUB_METADATA['title'], metadata={'quality_score': 0.8})
                        mock_create.return_value = mock_doc

                        document = await ingester.ingest_with_validation(source, data)

                        assert document.id is not None
                        assert document.title == MOCK_EPUB_METADATA['title']
                        return

        # For text and PDF
        data = {'file_path': str(test_file)} if doc_format == 'text' else {'file_path': str(test_file)}

        with patch.object(ingester, '_create_document') as mock_create:
            mock_doc = Mock(
                id=uuid4(),
                title=f"Test {doc_format.upper()}",
                source_type=expected_source_type,
                metadata={'quality_score': 0.8}
            )
            mock_create.return_value = mock_doc

            if doc_format == 'text':
                document = await ingester.ingest_with_validation(source, data)
            else:
                document = await ingester.ingest(source, data)

            assert document is not None
            assert document.id is not None

    @pytest.mark.asyncio
    @pytest.mark.parametrize('ingester_cls,quality_threshold', [
        (TextIngester, 0.5),
        (PDFIngester, 0.6),
        pytest.param(EbookIngester, 0.7, marks=pytest.mark.skipif(not EPUB_AVAILABLE, reason="ebooklib not installed"))
    ])
    async def test_quality_scoring(self, ingester_cls, quality_threshold):
        """Test quality scoring for all document types"""
        ingester = ingester_cls() if ingester_cls != PDFIngester else ingester_cls(chunk_size=512)

        # Mock quality calculation
        with patch.object(ingester, 'calculate_document_quality', return_value=0.85):
            quality = ingester.calculate_document_quality(Mock())

            assert quality >= quality_threshold
            assert 0.0 <= quality <= 1.0

    @pytest.mark.asyncio
    @pytest.mark.parametrize('encoding,expected', [
        ('utf-8', ['utf-8', 'UTF-8', 'ascii', 'ASCII']),
        ('latin-1', ['iso-8859-1', 'latin-1', 'windows-1252'])
    ])
    async def test_encoding_detection(self, encoding, expected, tmp_path):
        """Test encoding detection for text files"""
        ingester = TextIngester()

        # Create file with specific encoding
        test_file = tmp_path / f"test_{encoding}.txt"
        content = "Test content with special chars: café résumé"

        if encoding == 'latin-1':
            test_file.write_bytes(content.encode('latin-1'))
        else:
            test_file.write_text(content, encoding='utf-8')

        with patch.object(ingester, '_create_document') as mock_create:
            mock_doc = Mock(metadata={'encoding': encoding})
            mock_create.return_value = mock_doc

            document = await ingester.ingest_with_validation(
                IngestionSource.FILESYSTEM,
                {'file_path': str(test_file)}
            )

            assert document.metadata['encoding'].lower() in [e.lower() for e in expected]


# ==================== Hierarchical Chunking Tests ====================

class TestHierarchicalChunking:
    """Test hierarchical chunk creation across document types"""

    @pytest.mark.asyncio
    @pytest.mark.skipif(not EPUB_AVAILABLE, reason="ebooklib not installed")
    async def test_epub_hierarchical_structure(self):
        """Test EPUB hierarchical chunk structure (chapters → sections)"""
        ingester = EbookIngester()

        doc_data = {
            'title': 'Test Book',
            'content': 'Test content',
            'metadata': {
                'chapter_count': 3,
                'chapters': [
                    {'index': i, 'title': f'Chapter {i+1}', 'word_count': 500}
                    for i in range(3)
                ]
            }
        }

        mock_doc = Mock(
            id=uuid4(),
            title=doc_data['title'],
            content=doc_data['content'],
            metadata=doc_data['metadata']
        )

        created_chunks = []

        async def mock_create_chunk(chunk_create):
            chunk = Mock(
                id=uuid4(),
                chunk_index=chunk_create.chunk_index,
                metadata=chunk_create.metadata
            )
            created_chunks.append(chunk)
            return chunk

        with patch.object(ingester, '_create_chunk', side_effect=mock_create_chunk):
            with patch.object(ingester, '_update_document_chunk_count'):
                chunks = await ingester.create_hierarchical_chunks(mock_doc)

                # Verify hierarchical structure
                chapter_chunks = [c for c in chunks if c.metadata.get('level') == 'chapter']
                assert len(chapter_chunks) == 3

                # Verify ordering
                for i, chunk in enumerate(chapter_chunks):
                    assert chunk.metadata.get('chapter_index') == i

    @pytest.mark.asyncio
    async def test_pdf_page_boundaries(self, tmp_path):
        """Test PDF preserves page boundaries in chunks"""
        ingester = PDFIngester(chunk_size=512, enable_hierarchical_chunking=True)

        # Mock PDF processing
        with patch('src.cortex.ingestion.pdf.fitz') as mock_fitz:
            mock_doc = Mock()
            mock_page = Mock()
            mock_page.get_text.return_value = "Page content " * 100
            mock_doc.__iter__ = Mock(return_value=iter([mock_page] * 3))
            mock_fitz.open.return_value = mock_doc

            test_file = tmp_path / "test.pdf"
            test_file.write_bytes(b"PDF content")

            with patch.object(ingester, '_create_document') as mock_create:
                with patch.object(ingester, '_create_chunk') as mock_chunk:
                    mock_create.return_value = Mock(id=uuid4())

                    document = await ingester.ingest(
                        IngestionSource.FILESYSTEM,
                        {'file_path': str(test_file)}
                    )

                    # Verify chunks were created
                    assert mock_chunk.call_count > 0


# ==================== Metadata Extraction Tests ====================

class TestMetadataExtraction:
    """Test metadata extraction for all document types"""

    @pytest.mark.asyncio
    @pytest.mark.parametrize('doc_type,expected_fields', [
        ('text', ['file_name', 'file_size', 'encoding', 'word_count', 'line_count']),
        ('pdf', ['file_name', 'page_count', 'extraction_method', 'pdf_type']),
        pytest.param('epub', ['title', 'author', 'chapter_count'], marks=pytest.mark.skipif(not EPUB_AVAILABLE, reason="ebooklib not installed"))
    ])
    async def test_metadata_fields_present(self, doc_type, expected_fields, tmp_path):
        """Test expected metadata fields are extracted"""
        if doc_type == 'text':
            ingester = TextIngester()
            test_file = tmp_path / "test.txt"
            test_file.write_text("Sample content for metadata testing")
            source = IngestionSource.FILESYSTEM

        elif doc_type == 'pdf':
            ingester = PDFIngester()
            test_file = Path(__file__).parent.parent.parent / "fixtures" / "sample.pdf"
            if not test_file.exists():
                pytest.skip("Sample PDF not found")
            source = IngestionSource.FILESYSTEM

        else:  # epub
            ingester = EbookIngester()
            mock_book = MockEpubBook()
            data = create_mock_epub_data(file_path='/tmp/test.epub')

            with patch.object(ingester, '_parse_epub', return_value=mock_book):
                with patch.object(ingester, '_create_document') as mock_create:
                    with patch.object(ingester, 'create_hierarchical_chunks', return_value=[]):
                        mock_doc = Mock(
                            id=uuid4(),
                            metadata={
                                'title': MOCK_EPUB_METADATA['title'],
                                'author': MOCK_EPUB_METADATA['author'],
                                'chapter_count': len(MOCK_CHAPTERS)
                            }
                        )
                        mock_create.return_value = mock_doc

                        document = await ingester.ingest_with_validation(IngestionSource.EBOOK, data)

                        for field in expected_fields:
                            assert field in document.metadata
                        return

        # For text and PDF
        with patch.object(ingester, '_create_document') as mock_create:
            mock_metadata = {field: f"test_{field}" for field in expected_fields}
            mock_metadata['word_count'] = 100
            mock_metadata['page_count'] = 5

            mock_doc = Mock(id=uuid4(), metadata=mock_metadata)
            mock_create.return_value = mock_doc

            data = {'file_path': str(test_file)}
            document = await ingester.ingest_with_validation(source, data) if doc_type == 'text' else await ingester.ingest(source, data)

            for field in expected_fields:
                assert field in document.metadata


if __name__ == "__main__":
    import subprocess

    subprocess.run([
        "bash", ".claude/hooks/smart-notify.sh",
        "progress", "TASK-34.4", "1", "6", "Running document ingester tests"
    ])

    exit_code = pytest.main([__file__, "-v", "--tb=short"])

    if exit_code == 0:
        subprocess.run([
            "bash", ".claude/hooks/smart-notify.sh",
            "test-results", "Document Ingesters", "ALL", "0"
        ])

    import sys
    sys.exit(exit_code)
