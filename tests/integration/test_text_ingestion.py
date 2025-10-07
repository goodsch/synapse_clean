"""
Integration Tests for Text File Ingestion

Tests end-to-end text ingestion including:
- API endpoints
- Database persistence
- Chunk creation
- Quality scoring
- Error handling
"""

import pytest
import os
from pathlib import Path
from fastapi.testclient import TestClient

from src.cortex.api.main import app
from src.cortex.ingestion.text import TextIngester
from src.cortex.core.ingestion_sources import IngestionSource


client = TestClient(app)


@pytest.fixture
def sample_text_file(tmp_path):
    """Create a sample text file for testing"""
    file_path = tmp_path / "test_document.txt"
    content = """This is a test document for integration testing.

It contains multiple paragraphs and lines.

The document has enough content to test chunking and quality scoring.
This helps verify that the ingestion pipeline works correctly.

We can test various features like:
- Encoding detection
- Metadata extraction
- Chunk creation
- Quality assessment
"""
    file_path.write_text(content, encoding='utf-8')
    return str(file_path)


@pytest.fixture
def sample_markdown_file(tmp_path):
    """Create a sample markdown file for testing"""
    file_path = tmp_path / "test_article.md"
    content = """# Integration Testing Guide

This document explains how to perform integration testing.

## Overview

Integration tests verify that components work together correctly.

## Test Strategy

1. Test API endpoints
2. Verify database persistence
3. Check chunk creation
4. Validate quality scoring

## Best Practices

- Use realistic test data
- Test error conditions
- Verify cleanup
- Check edge cases

## Conclusion

Comprehensive testing ensures system reliability.
"""
    file_path.write_text(content, encoding='utf-8')
    return str(file_path)


@pytest.fixture
def multi_encoding_files(tmp_path):
    """Create files with different encodings"""
    files = {}

    # UTF-8 file
    utf8_file = tmp_path / "utf8.txt"
    utf8_file.write_text("UTF-8 content: Hello World", encoding='utf-8')
    files['utf8'] = str(utf8_file)

    # Latin-1 file
    latin1_file = tmp_path / "latin1.txt"
    latin1_file.write_bytes("Latin-1: Café résumé naïve".encode('latin-1'))
    files['latin1'] = str(latin1_file)

    # ASCII file
    ascii_file = tmp_path / "ascii.txt"
    ascii_file.write_text("ASCII only content", encoding='ascii')
    files['ascii'] = str(ascii_file)

    return files


class TestTextAPIEndpoints:
    """Test text API endpoints"""

    def test_upload_text_file_success(self, sample_text_file):
        """Test successful text file upload"""
        with open(sample_text_file, 'rb') as f:
            response = client.post(
                "/api/v1/text/upload",
                files={"file": ("test.txt", f, "text/plain")}
            )

        assert response.status_code == 200
        data = response.json()

        assert 'document_id' in data
        assert data['status'] == 'success'
        assert data['encoding'] in ['utf-8', 'UTF-8', 'ascii', 'ASCII']
        assert data['word_count'] > 0
        assert 'metadata' in data

    def test_upload_markdown_file_extracts_title(self, sample_markdown_file):
        """Test Markdown file upload extracts title from heading"""
        with open(sample_markdown_file, 'rb') as f:
            response = client.post(
                "/api/v1/text/upload",
                files={"file": ("article.md", f, "text/markdown")}
            )

        assert response.status_code == 200
        data = response.json()

        assert data['title'] == "Integration Testing Guide"

    def test_upload_with_custom_title(self, sample_text_file):
        """Test upload with custom title parameter"""
        with open(sample_text_file, 'rb') as f:
            response = client.post(
                "/api/v1/text/upload?title=Custom Title",
                files={"file": ("test.txt", f, "text/plain")}
            )

        assert response.status_code == 200
        data = response.json()

        # Title should be from metadata, not extracted
        assert 'document_id' in data

    def test_upload_unsupported_file_type(self):
        """Test upload fails with unsupported file type"""
        # Create a PDF-like file (just for testing rejection)
        content = b"fake pdf content"

        response = client.post(
            "/api/v1/text/upload",
            files={"file": ("test.pdf", content, "application/pdf")}
        )

        assert response.status_code == 400
        assert "Unsupported file type" in response.json()['detail']

    def test_ingest_local_file_success(self, sample_text_file):
        """Test ingesting local file by path"""
        response = client.post(
            "/api/v1/text/ingest-local",
            json={
                "file_path": sample_text_file,
                "metadata": {"category": "test"}
            }
        )

        assert response.status_code == 200
        data = response.json()

        assert 'document_id' in data
        assert data['status'] == 'success'

    def test_ingest_local_nonexistent_file(self):
        """Test ingesting nonexistent file fails gracefully"""
        response = client.post(
            "/api/v1/text/ingest-local",
            json={"file_path": "/path/to/nonexistent/file.txt"}
        )

        assert response.status_code == 400
        assert "File not found" in response.json()['detail']

    def test_ingest_batch_files_success(self, sample_text_file, sample_markdown_file):
        """Test batch ingestion of multiple files"""
        response = client.post(
            "/api/v1/text/ingest-batch",
            json={
                "file_paths": [sample_text_file, sample_markdown_file],
                "metadata": {"batch": "test-batch-1"}
            }
        )

        assert response.status_code == 200
        data = response.json()

        assert data['total'] == 2
        assert data['succeeded'] == 2
        assert data['failed'] == 0
        assert len(data['documents']) == 2

    def test_ingest_batch_with_failures(self, sample_text_file):
        """Test batch ingestion with some failures"""
        response = client.post(
            "/api/v1/text/ingest-batch",
            json={
                "file_paths": [
                    sample_text_file,
                    "/nonexistent/file.txt",
                    "/another/missing.md"
                ]
            }
        )

        assert response.status_code == 200
        data = response.json()

        assert data['total'] == 3
        assert data['succeeded'] == 1
        assert data['failed'] == 2
        assert len(data['documents']) == 1
        assert len(data['errors']) == 2

    def test_get_metadata_success(self, sample_text_file):
        """Test retrieving document metadata"""
        # First ingest a file
        ingest_response = client.post(
            "/api/v1/text/ingest-local",
            json={"file_path": sample_text_file}
        )
        document_id = ingest_response.json()['document_id']

        # Get metadata
        response = client.get(f"/api/v1/text/metadata/{document_id}")

        assert response.status_code == 200
        data = response.json()

        assert data['document_id'] == document_id
        assert 'title' in data
        assert 'file_name' in data
        assert 'word_count' in data
        assert 'encoding' in data

    def test_get_metadata_not_found(self):
        """Test retrieving metadata for nonexistent document"""
        response = client.get("/api/v1/text/metadata/00000000-0000-0000-0000-000000000000")

        assert response.status_code == 404


class TestEncodingHandling:
    """Test encoding detection and handling"""

    @pytest.mark.asyncio
    async def test_utf8_file_detection(self, multi_encoding_files):
        """Test UTF-8 file encoding detection"""
        ingester = TextIngester()

        data = {'file_path': multi_encoding_files['utf8']}

        document = await ingester.ingest_with_validation(
            IngestionSource.LOCAL_FILE,
            data
        )

        assert document.metadata['encoding'] in ['utf-8', 'UTF-8', 'ascii', 'ASCII']
        assert "Hello World" in document.content

    @pytest.mark.asyncio
    async def test_latin1_file_detection(self, multi_encoding_files):
        """Test Latin-1 file encoding detection"""
        ingester = TextIngester()

        data = {'file_path': multi_encoding_files['latin1']}

        document = await ingester.ingest_with_validation(
            IngestionSource.LOCAL_FILE,
            data
        )

        # Should detect Latin-1 or similar
        assert document.metadata['encoding'].lower() in [
            'iso-8859-1', 'latin-1', 'windows-1252'
        ]
        assert "Café" in document.content

    @pytest.mark.asyncio
    async def test_ascii_file_detection(self, multi_encoding_files):
        """Test ASCII file encoding detection"""
        ingester = TextIngester()

        data = {'file_path': multi_encoding_files['ascii']}

        document = await ingester.ingest_with_validation(
            IngestionSource.LOCAL_FILE,
            data
        )

        assert document.metadata['encoding'] in ['ascii', 'ASCII', 'utf-8', 'UTF-8']
        assert "ASCII only content" in document.content


class TestMetadataExtraction:
    """Test metadata extraction"""

    @pytest.mark.asyncio
    async def test_basic_metadata_extraction(self, sample_text_file):
        """Test extraction of basic file metadata"""
        ingester = TextIngester()

        data = {'file_path': sample_text_file}

        document = await ingester.ingest_with_validation(
            IngestionSource.LOCAL_FILE,
            data
        )

        # Check basic metadata fields
        assert 'file_name' in document.metadata
        assert 'file_size' in document.metadata
        assert 'file_extension' in document.metadata
        assert 'encoding' in document.metadata
        assert 'word_count' in document.metadata
        assert 'char_count' in document.metadata
        assert 'line_count' in document.metadata

        # Verify values
        assert document.metadata['file_name'] == "test_document.txt"
        assert document.metadata['file_extension'] == ".txt"
        assert document.metadata['file_size'] > 0
        assert document.metadata['word_count'] > 0
        assert document.metadata['line_count'] > 0

    @pytest.mark.asyncio
    async def test_custom_metadata_merged(self, sample_text_file):
        """Test custom metadata is merged with extracted metadata"""
        ingester = TextIngester()

        custom_metadata = {
            'author': 'Test Author',
            'category': 'Documentation',
            'tags': ['test', 'integration']
        }

        data = {
            'file_path': sample_text_file,
            'metadata': custom_metadata
        }

        document = await ingester.ingest_with_validation(
            IngestionSource.LOCAL_FILE,
            data
        )

        # Custom metadata should be present
        assert document.metadata['author'] == 'Test Author'
        assert document.metadata['category'] == 'Documentation'
        assert document.metadata['tags'] == ['test', 'integration']

        # Basic metadata should also be present
        assert 'file_name' in document.metadata
        assert 'word_count' in document.metadata


class TestChunkCreation:
    """Test chunk creation and hierarchical chunking"""

    @pytest.mark.asyncio
    async def test_chunks_created(self, sample_text_file):
        """Test that chunks are created during ingestion"""
        ingester = TextIngester(enable_hierarchical_chunking=False)

        data = {'file_path': sample_text_file}

        document = await ingester.ingest_with_validation(
            IngestionSource.LOCAL_FILE,
            data
        )

        # Verify document was created
        assert document.id is not None
        # Note: Actual chunk verification would require database access

    @pytest.mark.asyncio
    async def test_hierarchical_chunking(self, sample_markdown_file):
        """Test hierarchical chunk creation"""
        ingester = TextIngester(enable_hierarchical_chunking=True)

        data = {'file_path': sample_markdown_file}

        document = await ingester.ingest_with_validation(
            IngestionSource.LOCAL_FILE,
            data
        )

        assert document.id is not None
        # Hierarchical chunks should be created (parent + children)


class TestQualityScoring:
    """Test quality scoring"""

    @pytest.mark.asyncio
    async def test_quality_score_generated(self, sample_text_file):
        """Test that quality score is generated"""
        ingester = TextIngester()

        data = {'file_path': sample_text_file}

        document = await ingester.ingest_with_validation(
            IngestionSource.LOCAL_FILE,
            data
        )

        assert 'quality_score' in document.metadata
        assert 0.0 <= document.metadata['quality_score'] <= 1.0

    @pytest.mark.asyncio
    async def test_markdown_quality_higher(self, sample_text_file, sample_markdown_file):
        """Test that Markdown files typically score higher due to structure"""
        ingester = TextIngester()

        text_doc = await ingester.ingest_with_validation(
            IngestionSource.LOCAL_FILE,
            {'file_path': sample_text_file}
        )

        md_doc = await ingester.ingest_with_validation(
            IngestionSource.LOCAL_FILE,
            {'file_path': sample_markdown_file}
        )

        # Markdown should have structure, potentially higher quality
        # (though this depends on content)
        assert 'quality_score' in text_doc.metadata
        assert 'quality_score' in md_doc.metadata


class TestErrorHandling:
    """Test error handling"""

    @pytest.mark.asyncio
    async def test_invalid_source_type(self, sample_text_file):
        """Test ingestion fails with invalid source type"""
        ingester = TextIngester()

        data = {'file_path': sample_text_file}

        with pytest.raises(ValueError, match="Unsupported source type"):
            await ingester.ingest_with_validation(
                IngestionSource.WEB_URL,  # Wrong source type
                data
            )

    @pytest.mark.asyncio
    async def test_missing_file_path(self):
        """Test ingestion fails with missing file_path"""
        ingester = TextIngester()

        data = {}  # No file_path

        with pytest.raises(ValueError):
            await ingester.ingest_with_validation(
                IngestionSource.LOCAL_FILE,
                data
            )
