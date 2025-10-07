"""
Unit Tests for Text Ingester

Tests text file ingestion functionality including:
- Encoding detection
- File validation
- Content extraction
- Metadata generation
- Error handling
"""

import pytest
import os
import tempfile
from pathlib import Path
from unittest.mock import patch, MagicMock

from src.cortex.ingestion.text import TextIngester
from src.cortex.core.ingestion_sources import IngestionSource


@pytest.fixture
def text_ingester():
    """Create text ingester instance"""
    return TextIngester(
        chunk_size=512,
        chunk_overlap=50,
        max_file_size=50 * 1024 * 1024,
        enable_hierarchical_chunking=True,
    )


@pytest.fixture
def sample_text_file(tmp_path):
    """Create a sample text file"""
    file_path = tmp_path / "sample.txt"
    content = "This is a test file.\nIt has multiple lines.\nLine 3 is here."
    file_path.write_text(content, encoding='utf-8')
    return str(file_path)


@pytest.fixture
def sample_markdown_file(tmp_path):
    """Create a sample markdown file"""
    file_path = tmp_path / "sample.md"
    content = """# Test Document

This is a markdown document.

## Section 1
Content in section 1.

## Section 2
Content in section 2.
"""
    file_path.write_text(content, encoding='utf-8')
    return str(file_path)


@pytest.fixture
def latin1_encoded_file(tmp_path):
    """Create a Latin-1 encoded file"""
    file_path = tmp_path / "latin1.txt"
    content = "Café résumé naïve"  # Contains Latin-1 characters
    file_path.write_bytes(content.encode('latin-1'))
    return str(file_path)


class TestTextIngesterValidation:
    """Test source validation"""

    @pytest.mark.asyncio
    async def test_validate_source_success(self, text_ingester, sample_text_file):
        """Test successful validation"""
        data = {'file_path': sample_text_file}
        result = await text_ingester.validate_source(
            IngestionSource.LOCAL_FILE,
            data
        )
        assert result is True

    @pytest.mark.asyncio
    async def test_validate_missing_file_path(self, text_ingester):
        """Test validation fails with missing file_path"""
        data = {}
        with pytest.raises(ValueError, match="Missing 'file_path'"):
            await text_ingester.validate_source(
                IngestionSource.LOCAL_FILE,
                data
            )

    @pytest.mark.asyncio
    async def test_validate_nonexistent_file(self, text_ingester):
        """Test validation fails with nonexistent file"""
        data = {'file_path': '/path/to/nonexistent/file.txt'}
        with pytest.raises(ValueError, match="File not found"):
            await text_ingester.validate_source(
                IngestionSource.LOCAL_FILE,
                data
            )

    @pytest.mark.asyncio
    async def test_validate_unsupported_extension(self, text_ingester, tmp_path):
        """Test validation fails with unsupported extension"""
        file_path = tmp_path / "test.pdf"
        file_path.write_text("content")

        data = {'file_path': str(file_path)}
        with pytest.raises(ValueError, match="Unsupported file extension"):
            await text_ingester.validate_source(
                IngestionSource.LOCAL_FILE,
                data
            )

    @pytest.mark.asyncio
    async def test_validate_empty_file(self, text_ingester, tmp_path):
        """Test validation fails with empty file"""
        file_path = tmp_path / "empty.txt"
        file_path.write_text("")

        data = {'file_path': str(file_path)}
        with pytest.raises(ValueError, match="File is empty"):
            await text_ingester.validate_source(
                IngestionSource.LOCAL_FILE,
                data
            )

    @pytest.mark.asyncio
    async def test_validate_file_too_large(self, text_ingester, tmp_path):
        """Test validation fails with oversized file"""
        # Create ingester with small max size
        small_ingester = TextIngester(max_file_size=100)

        file_path = tmp_path / "large.txt"
        file_path.write_text("x" * 200)  # 200 bytes

        data = {'file_path': str(file_path)}
        with pytest.raises(ValueError, match="File too large"):
            await small_ingester.validate_source(
                IngestionSource.LOCAL_FILE,
                data
            )


class TestEncodingDetection:
    """Test encoding detection"""

    @pytest.mark.asyncio
    async def test_detect_utf8_encoding(self, text_ingester, sample_text_file):
        """Test UTF-8 encoding detection"""
        encoding = await text_ingester._detect_encoding(sample_text_file)
        assert encoding in ['utf-8', 'UTF-8', 'ascii', 'ASCII']

    @pytest.mark.asyncio
    async def test_detect_latin1_encoding(self, text_ingester, latin1_encoded_file):
        """Test Latin-1 encoding detection"""
        encoding = await text_ingester._detect_encoding(latin1_encoded_file)
        # chardet might detect various Latin-1 variants
        assert encoding.lower() in ['iso-8859-1', 'iso-8859-9', 'latin-1', 'windows-1252']

    @pytest.mark.asyncio
    async def test_encoding_detection_fallback(self, text_ingester, sample_text_file):
        """Test encoding detection fallback without chardet"""
        with patch('src.cortex.ingestion.text.chardet', None):
            encoding = await text_ingester._detect_encoding(sample_text_file)
            assert encoding == 'utf-8'


class TestContentReading:
    """Test file content reading"""

    @pytest.mark.asyncio
    async def test_read_small_file_sync(self, text_ingester, sample_text_file):
        """Test reading small file (sync path)"""
        content = await text_ingester._read_file_content(
            sample_text_file,
            'utf-8'
        )
        assert "This is a test file" in content
        assert "Line 3 is here" in content

    @pytest.mark.asyncio
    async def test_read_latin1_file(self, text_ingester, latin1_encoded_file):
        """Test reading Latin-1 encoded file"""
        content = await text_ingester._read_file_content(
            latin1_encoded_file,
            'latin-1'
        )
        assert "Café" in content
        assert "résumé" in content

    @pytest.mark.asyncio
    async def test_read_with_fallback_encoding(self, text_ingester, latin1_encoded_file):
        """Test reading with fallback encoding when primary fails"""
        # Try to read Latin-1 file as UTF-8 (should fail, then fallback)
        content = await text_ingester._read_file_content(
            latin1_encoded_file,
            'utf-8'
        )
        assert "Café" in content or "Caf" in content  # May have encoding issues

    @pytest.mark.asyncio
    async def test_read_large_file_streaming(self, text_ingester, tmp_path):
        """Test reading large file with streaming"""
        # Create file larger than streaming threshold
        file_path = tmp_path / "large.txt"
        large_content = "x" * (6 * 1024 * 1024)  # 6MB
        file_path.write_text(large_content, encoding='utf-8')

        content = await text_ingester._read_file_content(
            str(file_path),
            'utf-8'
        )
        assert len(content) == len(large_content)


class TestTitleExtraction:
    """Test title extraction"""

    @pytest.mark.asyncio
    async def test_extract_title_from_markdown_heading(self, text_ingester, sample_markdown_file):
        """Test extracting title from Markdown # heading"""
        content = Path(sample_markdown_file).read_text()
        file_path = Path(sample_markdown_file)

        title = await text_ingester._extract_title(content, file_path, {})
        assert title == "Test Document"

    @pytest.mark.asyncio
    async def test_extract_title_from_metadata(self, text_ingester, sample_text_file):
        """Test using title from metadata"""
        content = Path(sample_text_file).read_text()
        file_path = Path(sample_text_file)
        metadata = {'title': 'Custom Title'}

        title = await text_ingester._extract_title(content, file_path, metadata)
        assert title == "Custom Title"

    @pytest.mark.asyncio
    async def test_extract_title_fallback_to_filename(self, text_ingester, sample_text_file):
        """Test fallback to filename when no title found"""
        content = "No heading here"
        file_path = Path(sample_text_file)

        title = await text_ingester._extract_title(content, file_path, {})
        assert title == "sample"


class TestIngestion:
    """Test full ingestion flow"""

    @pytest.mark.asyncio
    async def test_ingest_text_file_success(self, text_ingester, sample_text_file):
        """Test successful text file ingestion"""
        data = {
            'file_path': sample_text_file,
            'metadata': {'category': 'test'}
        }

        document = await text_ingester.ingest(
            IngestionSource.LOCAL_FILE,
            data
        )

        assert document is not None
        assert document.title == "sample"
        assert "This is a test file" in document.content
        assert document.metadata['file_name'] == "sample.txt"
        assert document.metadata['encoding'] in ['utf-8', 'UTF-8', 'ascii', 'ASCII']
        assert document.metadata['word_count'] > 0
        assert document.metadata['line_count'] == 3

    @pytest.mark.asyncio
    async def test_ingest_markdown_file_success(self, text_ingester, sample_markdown_file):
        """Test successful Markdown file ingestion"""
        data = {'file_path': sample_markdown_file}

        document = await text_ingester.ingest(
            IngestionSource.LOCAL_FILE,
            data
        )

        assert document is not None
        assert document.title == "Test Document"
        assert "# Test Document" in document.content
        assert document.metadata['file_extension'] == ".md"

    @pytest.mark.asyncio
    async def test_ingest_with_custom_metadata(self, text_ingester, sample_text_file):
        """Test ingestion with custom metadata"""
        custom_metadata = {
            'author': 'Test Author',
            'category': 'Documentation',
            'tags': ['test', 'sample']
        }

        data = {
            'file_path': sample_text_file,
            'metadata': custom_metadata
        }

        document = await text_ingester.ingest(
            IngestionSource.LOCAL_FILE,
            data
        )

        assert document.metadata['author'] == 'Test Author'
        assert document.metadata['category'] == 'Documentation'
        assert document.metadata['tags'] == ['test', 'sample']

    @pytest.mark.asyncio
    async def test_ingest_generates_quality_score(self, text_ingester, sample_text_file):
        """Test that ingestion generates quality score"""
        data = {'file_path': sample_text_file}

        document = await text_ingester.ingest(
            IngestionSource.LOCAL_FILE,
            data
        )

        # Should be enriched with quality score
        assert 'quality_score' in document.metadata
        assert 0.0 <= document.metadata['quality_score'] <= 1.0


class TestSupportedExtensions:
    """Test various file extensions"""

    @pytest.mark.asyncio
    @pytest.mark.parametrize("extension", [".txt", ".md", ".markdown", ".text", ".rst"])
    async def test_supported_extensions(self, text_ingester, tmp_path, extension):
        """Test all supported extensions"""
        file_path = tmp_path / f"test{extension}"
        file_path.write_text("Test content", encoding='utf-8')

        data = {'file_path': str(file_path)}

        result = await text_ingester.validate_source(
            IngestionSource.LOCAL_FILE,
            data
        )
        assert result is True
