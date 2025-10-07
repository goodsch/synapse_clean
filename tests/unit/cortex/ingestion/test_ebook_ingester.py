"""
Unit Tests for EbookIngester

Tests:
- EPUB parsing and metadata extraction
- Chapter detection and processing
- Hierarchical chunking (book → chapters → sections)
- Validation logic
- Quality scoring
- Error handling
"""

import pytest
from unittest.mock import Mock, patch, AsyncMock, MagicMock
from datetime import datetime
from uuid import uuid4

# Import fixtures
from tests.fixtures.ebook_test_data import (
    MOCK_EPUB_METADATA,
    MOCK_CHAPTERS,
    MockEpubBook,
    MockEpubItem,
    create_mock_epub_data,
    create_mock_ebook_document,
    create_malformed_ebook_data,
    create_minimal_ebook_data,
    calculate_expected_chunks,
)

# Import module under test
from src.cortex.ingestion.ebook_ingester import EbookIngester, EPUB_AVAILABLE
from src.cortex.models.content import SourceType
from src.cortex.core.ingestion_sources import IngestionSource


pytestmark = pytest.mark.skipif(
    not EPUB_AVAILABLE,
    reason="ebooklib not installed"
)


class TestEbookIngesterInit:
    """Test EbookIngester initialization"""

    def test_init_default_params(self):
        """Test initialization with default parameters"""
        ingester = EbookIngester()

        assert ingester.chunk_size == 512
        assert ingester.chunk_overlap == 50
        assert ingester.max_file_size == 50 * 1024 * 1024
        assert ingester.enable_hierarchical_chunking is True

        # Check ebook-specific hierarchy config
        assert ingester.hierarchy_config.parent_chunk_size == 2048
        assert ingester.hierarchy_config.child_chunk_size == 512
        assert ingester.hierarchy_config.parent_overlap == 100
        assert ingester.hierarchy_config.child_overlap == 50

    def test_init_custom_params(self):
        """Test initialization with custom parameters"""
        ingester = EbookIngester(
            chunk_size=1024,
            chunk_overlap=100,
            max_file_size=100 * 1024 * 1024,
            enable_hierarchical_chunking=False,
        )

        assert ingester.chunk_size == 1024
        assert ingester.chunk_overlap == 100
        assert ingester.max_file_size == 100 * 1024 * 1024
        assert ingester.enable_hierarchical_chunking is False


class TestValidateSource:
    """Test source validation"""

    @pytest.mark.asyncio
    async def test_validate_source_success(self):
        """Test successful validation"""
        ingester = EbookIngester()

        data = {'file_path': '/tmp/test.epub'}

        with patch('os.path.exists', return_value=True):
            with patch('os.path.getsize', return_value=1024 * 1024):  # 1MB
                result = await ingester.validate_source(
                    IngestionSource.EBOOK,
                    data
                )
                assert result is True

    @pytest.mark.asyncio
    async def test_validate_source_wrong_source_type(self):
        """Test validation fails with wrong source type"""
        ingester = EbookIngester()

        with pytest.raises(ValueError, match="Expected EBOOK source"):
            await ingester.validate_source(
                IngestionSource.REDDIT,
                {'file_path': '/tmp/test.epub'}
            )

    @pytest.mark.asyncio
    async def test_validate_source_missing_file(self):
        """Test validation fails with missing file data"""
        ingester = EbookIngester()

        with pytest.raises(ValueError, match="Missing 'file_path' or 'file_content'"):
            await ingester.validate_source(
                IngestionSource.EBOOK,
                {'metadata': {}}  # No file_path or file_content
            )

    @pytest.mark.asyncio
    async def test_validate_source_file_not_found(self):
        """Test validation fails when file doesn't exist"""
        ingester = EbookIngester()

        with patch('os.path.exists', return_value=False):
            with pytest.raises(ValueError, match="File not found"):
                await ingester.validate_source(
                    IngestionSource.EBOOK,
                    {'file_path': '/nonexistent/file.epub'}
                )

    @pytest.mark.asyncio
    async def test_validate_source_file_too_large(self):
        """Test validation fails when file exceeds size limit"""
        ingester = EbookIngester(max_file_size=1024 * 1024)  # 1MB limit

        with patch('os.path.exists', return_value=True):
            with patch('os.path.getsize', return_value=5 * 1024 * 1024):  # 5MB
                with pytest.raises(ValueError, match="exceeds maximum"):
                    await ingester.validate_source(
                        IngestionSource.EBOOK,
                        {'file_path': '/tmp/large.epub'}
                    )


class TestEpubParsing:
    """Test EPUB parsing methods"""

    def test_parse_epub_with_file_path(self):
        """Test parsing EPUB from file path"""
        ingester = EbookIngester()

        mock_book = MockEpubBook()

        with patch('ebooklib.epub.read_epub', return_value=mock_book) as mock_read:
            result = ingester._parse_epub(file_path='/tmp/test.epub')

            mock_read.assert_called_once_with('/tmp/test.epub')
            assert result == mock_book

    def test_parse_epub_with_file_content(self):
        """Test parsing EPUB from bytes"""
        ingester = EbookIngester()

        mock_book = MockEpubBook()
        file_content = b'PK\x03\x04mock epub content'

        with patch('ebooklib.epub.read_epub', return_value=mock_book) as mock_read:
            result = ingester._parse_epub(file_content=file_content)

            mock_read.assert_called_once()
            assert result == mock_book

    def test_parse_epub_no_input(self):
        """Test parsing fails without input"""
        ingester = EbookIngester()

        with pytest.raises(ValueError, match="Must provide file_path or file_content"):
            ingester._parse_epub()

    def test_extract_metadata(self):
        """Test metadata extraction from EPUB"""
        ingester = EbookIngester()
        mock_book = MockEpubBook()

        metadata = ingester._extract_metadata(mock_book)

        assert metadata['title'] == MOCK_EPUB_METADATA['title']
        assert metadata['author'] == MOCK_EPUB_METADATA['author']
        assert metadata['publisher'] == MOCK_EPUB_METADATA['publisher']
        assert metadata['language'] == MOCK_EPUB_METADATA['language']
        assert metadata['isbn'] == MOCK_EPUB_METADATA['isbn']

    def test_extract_metadata_missing_fields(self):
        """Test metadata extraction with missing fields"""
        ingester = EbookIngester()

        mock_book = MockEpubBook(metadata={'title': 'Test Book'})
        metadata = ingester._extract_metadata(mock_book)

        assert metadata['title'] == 'Test Book'
        assert 'author' not in metadata
        assert 'isbn' not in metadata

    def test_extract_chapters(self):
        """Test chapter extraction"""
        ingester = EbookIngester()
        mock_book = MockEpubBook()

        chapters = ingester._extract_chapters(mock_book)

        assert len(chapters) == len(MOCK_CHAPTERS)
        assert chapters[0]['title'] == 'Introduction'
        assert chapters[1]['title'] == 'Chapter 1: Fundamentals'
        assert all('content' in ch for ch in chapters)
        assert all('word_count' in ch for ch in chapters)

    def test_extract_chapters_with_toc(self):
        """Test chapter extraction using TOC"""
        ingester = EbookIngester()

        # Create mock book with TOC
        mock_book = MockEpubBook()
        chapters = ingester._extract_chapters(mock_book)

        # Should use TOC structure
        assert len(chapters) > 0
        for chapter in chapters:
            assert 'index' in chapter
            assert 'title' in chapter
            assert 'content' in chapter

    def test_extract_chapters_empty(self):
        """Test chapter extraction with no content"""
        ingester = EbookIngester()

        mock_book = MockEpubBook(chapters=[])
        mock_book.toc = []
        mock_book.items = []

        chapters = ingester._extract_chapters(mock_book)

        assert len(chapters) == 0


class TestIngestion:
    """Test ebook ingestion"""

    @pytest.mark.asyncio
    async def test_ingest_success(self):
        """Test successful ebook ingestion"""
        ingester = EbookIngester()

        mock_book = MockEpubBook()
        data = create_mock_epub_data(file_path='/tmp/test.epub')

        # Mock document creation
        mock_doc_id = uuid4()
        mock_doc = Mock(
            id=mock_doc_id,
            title=MOCK_EPUB_METADATA['title'],
            content='Mock content',
            metadata={},
        )

        with patch.object(ingester, '_parse_epub', return_value=mock_book):
            with patch.object(ingester, '_create_document', return_value=mock_doc) as mock_create:
                with patch.object(ingester, 'enrich_metadata', new_callable=AsyncMock) as mock_enrich:
                    mock_enrich.return_value = {
                        **MOCK_EPUB_METADATA,
                        'quality_score': 0.85,
                    }

                    result = await ingester.ingest(IngestionSource.EBOOK, data)

                    assert result == mock_doc
                    mock_create.assert_called_once()

                    # Check enriched metadata
                    call_args = mock_create.call_args[0][0]
                    assert call_args.title == MOCK_EPUB_METADATA['title']
                    assert call_args.source_type == SourceType.EBOOK
                    assert 'chapter_count' in call_args.metadata
                    assert 'chapters' in call_args.metadata

    @pytest.mark.asyncio
    async def test_ingest_no_chapters(self):
        """Test ingestion fails when no chapters found"""
        ingester = EbookIngester()

        mock_book = MockEpubBook(chapters=[])
        mock_book.toc = []
        mock_book.items = []

        data = create_mock_epub_data(file_path='/tmp/empty.epub')

        with patch.object(ingester, '_parse_epub', return_value=mock_book):
            with pytest.raises(ValueError, match="No chapters found"):
                await ingester.ingest(IngestionSource.EBOOK, data)

    @pytest.mark.asyncio
    async def test_ingest_with_metadata_override(self):
        """Test ingestion with metadata override"""
        ingester = EbookIngester()

        mock_book = MockEpubBook()
        custom_metadata = {
            'category': 'technical',
            'tags': ['programming', 'python'],
        }
        data = create_mock_epub_data(
            file_path='/tmp/test.epub',
            metadata=custom_metadata
        )

        mock_doc = Mock(id=uuid4(), metadata={})

        with patch.object(ingester, '_parse_epub', return_value=mock_book):
            with patch.object(ingester, '_create_document', return_value=mock_doc):
                with patch.object(ingester, 'enrich_metadata', new_callable=AsyncMock) as mock_enrich:
                    mock_enrich.return_value = {'quality_score': 0.85}

                    await ingester.ingest(IngestionSource.EBOOK, data)

                    # Check that custom metadata was passed to enrich_metadata
                    enrich_call = mock_enrich.call_args
                    base_metadata = enrich_call[1]['base_metadata']
                    assert base_metadata['category'] == 'technical'
                    assert base_metadata['tags'] == ['programming', 'python']


class TestHierarchicalChunking:
    """Test hierarchical chunking for ebooks"""

    @pytest.mark.asyncio
    async def test_create_hierarchical_chunks(self):
        """Test hierarchical chunking with chapters"""
        ingester = EbookIngester()

        # Create mock document with chapter metadata
        doc_data = create_mock_ebook_document()
        mock_doc = Mock(
            id=uuid4(),
            title=doc_data['title'],
            content=doc_data['content'],
            metadata=doc_data['metadata'],
        )

        # Mock chunk creation
        created_chunks = []

        async def mock_create_chunk(chunk_create):
            chunk = Mock(
                id=uuid4(),
                document_id=chunk_create.document_id,
                content=chunk_create.content,
                chunk_index=chunk_create.chunk_index,
                metadata=chunk_create.metadata,
            )
            created_chunks.append(chunk)
            return chunk

        with patch.object(ingester, '_create_chunk', side_effect=mock_create_chunk):
            with patch.object(ingester, '_update_document_chunk_count', new_callable=AsyncMock):
                chunks = await ingester.create_hierarchical_chunks(mock_doc)

                # Should create parent (chapter) + child (section) chunks
                assert len(chunks) > 0

                parent_chunks = [c for c in chunks if c.metadata['level'] == 'chapter']
                child_chunks = [c for c in chunks if c.metadata['level'] == 'section']

                # Should have 5 chapters
                assert len(parent_chunks) == 5

                # Should have multiple sections per chapter
                assert len(child_chunks) > len(parent_chunks)

                # Check parent-child relationships
                for child in child_chunks:
                    assert 'parent_id' in child.metadata
                    assert child.metadata['parent_id'] is not None
                    assert 'chapter_index' in child.metadata

    @pytest.mark.asyncio
    async def test_hierarchical_chunks_disabled(self):
        """Test fallback to standard chunking when hierarchy disabled"""
        from src.cortex.ingestion.base import BaseIngester

        ingester = EbookIngester(enable_hierarchical_chunking=False)

        doc_data = create_mock_ebook_document()
        mock_doc = Mock(
            id=uuid4(),
            content=doc_data['content'],
            metadata=doc_data['metadata'],
        )

        # Mock parent method
        expected_chunks = [Mock(id=uuid4()) for _ in range(10)]

        with patch.object(
            BaseIngester,
            'create_hierarchical_chunks',
            new_callable=AsyncMock,
            return_value=expected_chunks
        ) as mock_parent:
            chunks = await ingester.create_hierarchical_chunks(mock_doc)

            # Should call parent implementation
            mock_parent.assert_called_once_with(mock_doc)
            assert chunks == expected_chunks

    @pytest.mark.asyncio
    async def test_hierarchical_chunks_chapter_ordering(self):
        """Test chapter ordering in hierarchical chunks"""
        ingester = EbookIngester()

        doc_data = create_mock_ebook_document(chapter_count=3)
        mock_doc = Mock(
            id=uuid4(),
            title=doc_data['title'],
            content=doc_data['content'],
            metadata=doc_data['metadata'],
        )

        created_chunks = []

        async def mock_create_chunk(chunk_create):
            chunk = Mock(
                id=uuid4(),
                metadata=chunk_create.metadata,
                chunk_index=chunk_create.chunk_index,
            )
            created_chunks.append(chunk)
            return chunk

        with patch.object(ingester, '_create_chunk', side_effect=mock_create_chunk):
            with patch.object(ingester, '_update_document_chunk_count', new_callable=AsyncMock):
                chunks = await ingester.create_hierarchical_chunks(mock_doc)

                parent_chunks = [c for c in chunks if c.metadata['level'] == 'chapter']

                # Check chapter indices are sequential
                chapter_indices = [c.metadata['chapter_index'] for c in parent_chunks]
                assert chapter_indices == [0, 1, 2]


class TestQualityScoring:
    """Test quality scoring for ebooks"""

    @pytest.mark.asyncio
    async def test_calculate_document_quality(self):
        """Test quality calculation for ebook content"""
        ingester = EbookIngester()

        # Rich content with structure
        content = """
        # Chapter 1: Introduction

        This is a well-structured book chapter with multiple paragraphs.

        ## Section 1.1

        - List item 1
        - List item 2

        More content here with proper formatting.
        """

        metadata = {
            'title': 'Test Book',
            'author': 'Test Author',
            'isbn': '978-3-16-148410-0',
        }

        with patch('src.cortex.core.ingestion_sources.get_source_config') as mock_config:
            mock_config.return_value = Mock(quality_threshold=0.5)

            score = await ingester.calculate_document_quality(
                content=content,
                metadata=metadata,
                source=IngestionSource.EBOOK,
            )

            # Should have high quality due to structure and metadata
            assert 0.0 <= score <= 1.0
            assert score > 0.5  # Above threshold


class TestEdgeCases:
    """Test edge cases and error handling"""

    @pytest.mark.asyncio
    async def test_malformed_epub(self):
        """Test handling of malformed EPUB"""
        ingester = EbookIngester()

        data = create_malformed_ebook_data()

        with patch('ebooklib.epub.read_epub', side_effect=Exception("Invalid EPUB")):
            with pytest.raises(Exception):
                await ingester.ingest(IngestionSource.EBOOK, data)

    @pytest.mark.asyncio
    async def test_minimal_epub(self):
        """Test handling of minimal EPUB (single chapter)"""
        ingester = EbookIngester()

        mock_book = MockEpubBook(chapters=MOCK_CHAPTERS[:1])  # Just introduction
        data = create_minimal_ebook_data()

        mock_doc = Mock(id=uuid4(), metadata={})

        with patch.object(ingester, '_parse_epub', return_value=mock_book):
            with patch.object(ingester, '_create_document', return_value=mock_doc):
                with patch.object(ingester, 'enrich_metadata', new_callable=AsyncMock) as mock_enrich:
                    mock_enrich.return_value = {'quality_score': 0.6}

                    result = await ingester.ingest(IngestionSource.EBOOK, data)

                    assert result == mock_doc

    @pytest.mark.asyncio
    async def test_large_ebook(self):
        """Test handling of large ebook with many chapters"""
        ingester = EbookIngester()

        # Create 50 chapters
        large_chapters = [
            {
                'index': i,
                'title': f'Chapter {i + 1}',
                'content': f'Content for chapter {i + 1}. ' * 500
            }
            for i in range(50)
        ]

        mock_book = MockEpubBook(chapters=large_chapters)
        data = create_mock_epub_data(file_path='/tmp/large.epub')

        mock_doc = Mock(id=uuid4(), metadata={})

        with patch.object(ingester, '_parse_epub', return_value=mock_book):
            with patch.object(ingester, '_create_document', return_value=mock_doc):
                with patch.object(ingester, 'enrich_metadata', new_callable=AsyncMock) as mock_enrich:
                    mock_enrich.return_value = {'quality_score': 0.8}

                    result = await ingester.ingest(IngestionSource.EBOOK, data)

                    # Check metadata includes all chapters
                    create_call = ingester._create_document.call_args[0][0]
                    assert create_call.metadata['chapter_count'] == 50
