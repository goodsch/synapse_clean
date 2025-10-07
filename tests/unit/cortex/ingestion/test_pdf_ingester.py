"""
Unit tests for PDFIngester
Tests PDF text extraction, metadata extraction, and hierarchical chunking.
"""

import pytest
import os
import tempfile
from pathlib import Path
from unittest.mock import Mock, patch, AsyncMock

from src.cortex.ingestion.pdf import PDFIngester, PDFProcessor
from src.cortex.core.ingestion_sources import IngestionSource
from src.cortex.models.content import SourceType


@pytest.fixture
def sample_pdf_metadata():
    """Sample PDF metadata"""
    return {
        'title': 'Test Document',
        'author': 'Test Author',
        'subject': 'Testing',
        'creator': 'PDF Creator',
        'producer': 'PDF Producer',
        'creation_date': '2024-01-01',
        'page_count': 3,
        'is_encrypted': False,
        'is_pdf': True,
    }


@pytest.fixture
def sample_pages_data():
    """Sample pages data"""
    return [
        {
            'page_number': 1,
            'text': 'This is page one content. ' * 20,
            'word_count': 100,
            'char_count': 500,
            'images_count': 1,
            'images': [{'index': 0, 'width': 100, 'height': 100}],
            'links_count': 0,
            'has_annotations': False,
            'bbox': [0, 0, 612, 792],
        },
        {
            'page_number': 2,
            'text': 'This is page two content. ' * 20,
            'word_count': 100,
            'char_count': 500,
            'images_count': 0,
            'images': [],
            'links_count': 2,
            'has_annotations': True,
            'bbox': [0, 0, 612, 792],
        },
        {
            'page_number': 3,
            'text': 'This is page three content. ' * 20,
            'word_count': 100,
            'char_count': 500,
            'images_count': 0,
            'images': [],
            'links_count': 0,
            'has_annotations': False,
            'bbox': [0, 0, 612, 792],
        },
    ]


@pytest.fixture
def pdf_ingester():
    """Create PDF ingester instance"""
    return PDFIngester(
        chunk_size=1024,
        chunk_overlap=100,
        enable_hierarchical_chunking=True,
    )


@pytest.mark.asyncio
class TestPDFIngester:
    """Test PDFIngester functionality"""

    async def test_validate_source_valid_pdf(self, pdf_ingester, tmp_path):
        """Test validation of valid PDF file"""
        # Create temporary PDF file
        pdf_file = tmp_path / "test.pdf"
        pdf_file.write_bytes(b'%PDF-1.4\n')

        data = {"file_path": str(pdf_file)}

        result = await pdf_ingester.validate_source(IngestionSource.FILESYSTEM, data)
        assert result is True

    async def test_validate_source_missing_file(self, pdf_ingester):
        """Test validation fails for missing file"""
        data = {"file_path": "/nonexistent/file.pdf"}

        with pytest.raises(ValueError, match="File not found"):
            await pdf_ingester.validate_source(IngestionSource.FILESYSTEM, data)

    async def test_validate_source_wrong_extension(self, pdf_ingester, tmp_path):
        """Test validation fails for wrong extension"""
        txt_file = tmp_path / "test.txt"
        txt_file.write_text("Not a PDF")

        data = {"file_path": str(txt_file)}

        with pytest.raises(ValueError, match="Only PDF format is supported"):
            await pdf_ingester.validate_source(IngestionSource.FILESYSTEM, data)

    async def test_validate_source_empty_file(self, pdf_ingester, tmp_path):
        """Test validation fails for empty file"""
        pdf_file = tmp_path / "empty.pdf"
        pdf_file.write_bytes(b'')

        data = {"file_path": str(pdf_file)}

        with pytest.raises(ValueError, match="PDF file is empty"):
            await pdf_ingester.validate_source(IngestionSource.FILESYSTEM, data)

    async def test_validate_source_invalid_magic_number(self, pdf_ingester, tmp_path):
        """Test validation fails for invalid PDF magic number"""
        pdf_file = tmp_path / "fake.pdf"
        pdf_file.write_bytes(b'This is not a PDF')

        data = {"file_path": str(pdf_file)}

        with pytest.raises(ValueError, match="File is not a valid PDF"):
            await pdf_ingester.validate_source(IngestionSource.FILESYSTEM, data)

    @patch('src.cortex.ingestion.pdf.PDFProcessor.process_with_pymupdf')
    @patch('src.cortex.ingestion.pdf.PYMUPDF_AVAILABLE', True)
    async def test_ingest_with_pymupdf(
        self,
        mock_process,
        pdf_ingester,
        sample_pdf_metadata,
        sample_pages_data,
        tmp_path
    ):
        """Test PDF ingestion using PyMuPDF backend"""
        # Create temporary PDF
        pdf_file = tmp_path / "test.pdf"
        pdf_file.write_bytes(b'%PDF-1.4\n')

        # Mock processor result
        full_text = '\n\n'.join([p['text'] for p in sample_pages_data])
        mock_process.return_value = {
            'text': full_text,
            'pages': sample_pages_data,
            'metadata': {
                **sample_pdf_metadata,
                'total_words': 300,
                'total_characters': 1500,
                'total_images': 1,
                'extraction_method': 'PyMuPDF',
            }
        }

        # Mock database operations
        with patch.object(pdf_ingester, '_create_document') as mock_create_doc, \
             patch.object(pdf_ingester, '_create_hierarchical_chunks') as mock_create_chunks:

            mock_doc = Mock()
            mock_doc.id = "test-doc-123"
            mock_doc.title = "Test Document"
            mock_create_doc.return_value = mock_doc
            mock_create_chunks.return_value = []

            data = {"file_path": str(pdf_file)}
            document = await pdf_ingester.ingest(IngestionSource.FILESYSTEM, data)

            assert document.id == "test-doc-123"
            assert document.title == "Test Document"
            mock_create_doc.assert_called_once()
            mock_create_chunks.assert_called_once()

    @patch('src.cortex.ingestion.pdf.PDFProcessor.process_with_pypdf')
    @patch('src.cortex.ingestion.pdf.PYMUPDF_AVAILABLE', False)
    @patch('src.cortex.ingestion.pdf.PYPDF_AVAILABLE', True)
    async def test_ingest_with_pypdf_fallback(
        self,
        mock_process,
        pdf_ingester,
        sample_pdf_metadata,
        sample_pages_data,
        tmp_path
    ):
        """Test PDF ingestion falls back to pypdf when PyMuPDF unavailable"""
        # Create temporary PDF
        pdf_file = tmp_path / "test.pdf"
        pdf_file.write_bytes(b'%PDF-1.4\n')

        # Mock processor result
        full_text = '\n\n'.join([p['text'] for p in sample_pages_data])
        mock_process.return_value = {
            'text': full_text,
            'pages': sample_pages_data,
            'metadata': {
                **sample_pdf_metadata,
                'total_words': 300,
                'extraction_method': 'pypdf',
            }
        }

        with patch.object(pdf_ingester, '_create_document') as mock_create_doc, \
             patch.object(pdf_ingester, '_create_simple_chunks') as mock_create_chunks:

            mock_doc = Mock()
            mock_doc.id = "test-doc-456"
            mock_doc.title = "Test Document"
            mock_create_doc.return_value = mock_doc
            mock_create_chunks.return_value = []

            data = {"file_path": str(pdf_file)}
            pdf_ingester.enable_hierarchical_chunking = False
            document = await pdf_ingester.ingest(IngestionSource.FILESYSTEM, data)

            assert document.id == "test-doc-456"
            mock_process.assert_called_once()

    def test_chunk_text(self, pdf_ingester):
        """Test text chunking with overlap"""
        text = ' '.join([f"word{i}" for i in range(20)])

        chunks = pdf_ingester._chunk_text(text, chunk_size=5, overlap=1)

        assert len(chunks) > 1
        assert all(isinstance(chunk, str) for chunk in chunks)
        # Verify overlap
        assert chunks[0].split()[-1] == chunks[1].split()[0]

    def test_calculate_quality_metrics(self, pdf_ingester, sample_pages_data, sample_pdf_metadata):
        """Test quality metrics calculation"""
        full_text = '\n\n'.join([p['text'] for p in sample_pages_data])

        metadata = {
            **sample_pdf_metadata,
            'average_words_per_page': 100,
        }

        quality = pdf_ingester._calculate_quality_metrics(
            full_text, sample_pages_data, metadata
        )

        assert quality is not None
        assert 0 <= quality.completeness <= 1
        assert 0 <= quality.readability <= 1
        assert 0 <= quality.structure <= 1
        assert 0 <= quality.metadata_richness <= 1


@pytest.mark.asyncio
class TestPDFProcessor:
    """Test PDFProcessor functionality"""

    def test_detect_pdf_type_text_based(self, tmp_path):
        """Test detection of text-based PDF"""
        pdf_file = tmp_path / "text.pdf"
        pdf_file.write_bytes(b'%PDF-1.4\nSome text content')

        processor = PDFProcessor()
        pdf_type = processor._detect_pdf_type(str(pdf_file))

        assert pdf_type == "text_based"

    def test_detect_pdf_type_encrypted(self, tmp_path):
        """Test detection of encrypted PDF"""
        pdf_file = tmp_path / "encrypted.pdf"
        pdf_file.write_bytes(b'%PDF-1.4\n/Encrypt <</Filter /Standard>>')

        processor = PDFProcessor()
        pdf_type = processor._detect_pdf_type(str(pdf_file))

        assert pdf_type == "encrypted"

    def test_detect_pdf_type_form_based(self, tmp_path):
        """Test detection of form-based PDF"""
        pdf_file = tmp_path / "form.pdf"
        pdf_file.write_bytes(b'%PDF-1.4\n/AcroForm <</Fields []>>')

        processor = PDFProcessor()
        pdf_type = processor._detect_pdf_type(str(pdf_file))

        assert pdf_type == "form_based"
