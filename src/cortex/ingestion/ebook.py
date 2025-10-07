"""
EbookIngester - EPUB and MOBI book ingestion

Extends BaseIngester to handle ebook ingestion with:
- EPUB format support
- Hierarchical chapter-based chunking
- Table of contents preservation
- Metadata extraction (author, publisher, ISBN)
- Multi-level chunking (book → chapter → section)
"""

import logging
import hashlib
import ebooklib
from ebooklib import epub
from bs4 import BeautifulSoup
from typing import Dict, Any, Optional, List, Tuple
from datetime import datetime
from uuid import uuid4
import os

# Local imports
from src.cortex.models.content import (
    Document,
    DocumentCreate,
    Chunk,
    ChunkCreate,
    SourceType,
)
from src.cortex.core.ingestion_sources import (
    IngestionSource,
    get_source_config,
    QualityMetrics,
    calculate_quality_score,
)
from .base import BaseIngester, ChunkHierarchy

logger = logging.getLogger(__name__)


class EbookChapter:
    """Represents an ebook chapter with metadata"""

    def __init__(
        self,
        title: str,
        content: str,
        chapter_number: int,
        file_name: str,
        level: int = 1,
    ):
        self.title = title
        self.content = content
        self.chapter_number = chapter_number
        self.file_name = file_name
        self.level = level
        self.sections: List['EbookChapter'] = []

    def add_section(self, section: 'EbookChapter'):
        """Add a subsection to this chapter"""
        self.sections.append(section)


class EbookIngester(BaseIngester):
    """
    EPUB ebook ingester with hierarchical chapter-based chunking.

    Handles:
    - EPUB file parsing and validation
    - Metadata extraction (title, author, publisher, ISBN)
    - Table of contents preservation
    - Hierarchical chunking: book → chapters → sections
    - HTML content cleaning and text extraction
    - Quality assessment based on content structure
    """

    def __init__(
        self,
        chunk_size: int = 1024,
        chunk_overlap: int = 100,
        max_file_size: int = 50 * 1024 * 1024,
        enable_hierarchical_chunking: bool = True,
        preserve_toc: bool = True,
        **kwargs
    ):
        """
        Initialize ebook ingester.

        Args:
            chunk_size: Target chunk size for sections
            chunk_overlap: Overlap between section chunks
            max_file_size: Maximum file size (50MB default)
            enable_hierarchical_chunking: Enable book → chapter → section hierarchy
            preserve_toc: Preserve table of contents structure
            **kwargs: Additional arguments for BaseIngester
        """
        # Configure hierarchical chunking for ebooks
        hierarchy_config = ChunkHierarchy(
            parent_chunk_size=2048,  # Chapter level
            child_chunk_size=512,    # Section level
            parent_overlap=100,
            child_overlap=50,
        )

        super().__init__(
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap,
            max_file_size=max_file_size,
            enable_hierarchical_chunking=enable_hierarchical_chunking,
            hierarchy_config=hierarchy_config,
            **kwargs
        )

        self.preserve_toc = preserve_toc

    async def validate_source(
        self,
        source: IngestionSource,
        data: Dict[str, Any]
    ) -> bool:
        """
        Validate ebook data before ingestion.

        Args:
            source: Must be IngestionSource.EBOOK
            data: Ebook data with file_path or file_content

        Returns:
            True if validation passes

        Raises:
            ValueError: If validation fails
        """
        # Verify source type
        if source != IngestionSource.EBOOK:
            raise ValueError(f"Expected EBOOK source, got {source.value}")

        # Check for file_path or file_content
        if "file_path" not in data and "file_content" not in data:
            raise ValueError("Missing required field: file_path or file_content")

        # Validate file path exists
        if "file_path" in data:
            file_path = data["file_path"]
            if not os.path.exists(file_path):
                raise ValueError(f"File not found: {file_path}")

            # Check file extension
            if not file_path.lower().endswith('.epub'):
                raise ValueError("Only EPUB format is currently supported")

            # Check file size
            file_size = os.path.getsize(file_path)
            if file_size > self.max_file_size:
                raise ValueError(
                    f"File size ({file_size} bytes) exceeds maximum "
                    f"({self.max_file_size} bytes)"
                )

        return True

    async def ingest(
        self,
        source: IngestionSource,
        data: Dict[str, Any],
    ) -> Document:
        """
        Ingest EPUB ebook with hierarchical chunking.

        Args:
            source: Ingestion source (must be EBOOK)
            data: Contains file_path or file_content, optional metadata

        Returns:
            Created Document with hierarchical chunks

        Raises:
            ValueError: If ingestion fails
        """
        # Validate source
        await self.validate_source(source, data)

        logger.info(f"Starting ebook ingestion from {source.value}")

        # Extract ebook content and metadata
        file_path = data.get("file_path")
        file_content = data.get("file_content")

        if file_path:
            book = epub.read_epub(file_path)
            file_name = os.path.basename(file_path)
        else:
            # TODO: Handle file_content (bytes)
            raise NotImplementedError("file_content ingestion not yet implemented")

        # Extract metadata
        metadata = self._extract_metadata(book)
        metadata.update(data.get("metadata", {}))

        # Extract chapters with hierarchy
        chapters = self._extract_chapters(book)

        # Build full text for document
        full_text = self._build_full_text(chapters)

        # Calculate content hash
        content_hash = hashlib.sha256(full_text.encode()).hexdigest()

        # Calculate quality metrics
        quality_metrics = self._calculate_quality_metrics(
            full_text, chapters, metadata
        )

        # Create document
        doc_create = DocumentCreate(
            title=metadata.get("title", file_name),
            content=full_text,
            source_type=SourceType.EPUB,
            source_url=data.get("source_url"),
            content_hash=content_hash,
            metadata={
                **metadata,
                "chapters": len(chapters),
                "file_name": file_name,
                "quality_metrics": quality_metrics.dict() if quality_metrics else None,
            },
        )

        # Store document
        document = await self._create_document(doc_create)

        # Create hierarchical chunks
        if self.enable_hierarchical_chunking:
            await self._create_hierarchical_chunks(document, chapters)
        else:
            # Fallback to simple chunking
            await self._create_simple_chunks(document, full_text)

        logger.info(
            f"Successfully ingested ebook '{document.title}' "
            f"with {len(chapters)} chapters"
        )

        return document

    def _extract_metadata(self, book: epub.EpubBook) -> Dict[str, Any]:
        """Extract metadata from EPUB book"""
        metadata = {}

        # Basic metadata
        if book.get_metadata('DC', 'title'):
            metadata['title'] = book.get_metadata('DC', 'title')[0][0]

        if book.get_metadata('DC', 'creator'):
            authors = [author[0] for author in book.get_metadata('DC', 'creator')]
            metadata['author'] = ', '.join(authors)
            metadata['authors'] = authors

        if book.get_metadata('DC', 'publisher'):
            metadata['publisher'] = book.get_metadata('DC', 'publisher')[0][0]

        if book.get_metadata('DC', 'date'):
            metadata['publication_date'] = book.get_metadata('DC', 'date')[0][0]

        if book.get_metadata('DC', 'identifier'):
            identifiers = book.get_metadata('DC', 'identifier')
            for identifier in identifiers:
                if 'ISBN' in str(identifier[1]):
                    metadata['isbn'] = identifier[0]

        if book.get_metadata('DC', 'language'):
            metadata['language'] = book.get_metadata('DC', 'language')[0][0]

        if book.get_metadata('DC', 'description'):
            metadata['description'] = book.get_metadata('DC', 'description')[0][0]

        if book.get_metadata('DC', 'subject'):
            subjects = [subj[0] for subj in book.get_metadata('DC', 'subject')]
            metadata['subjects'] = subjects
            metadata['tags'] = subjects  # Alias for consistency

        return metadata

    def _extract_chapters(self, book: epub.EpubBook) -> List[EbookChapter]:
        """Extract chapters from EPUB with hierarchy"""
        chapters = []
        chapter_number = 1

        # Get all document items (chapters)
        for item in book.get_items():
            if item.get_type() == ebooklib.ITEM_DOCUMENT:
                # Parse HTML content
                soup = BeautifulSoup(item.get_content(), 'html.parser')

                # Extract title (from h1, h2, or filename)
                title = None
                for heading_tag in ['h1', 'h2', 'h3']:
                    heading = soup.find(heading_tag)
                    if heading:
                        title = heading.get_text(strip=True)
                        break

                if not title:
                    title = item.get_name().replace('.xhtml', '').replace('.html', '')

                # Extract text content
                # Remove script and style elements
                for element in soup(['script', 'style']):
                    element.decompose()

                text = soup.get_text(separator='\n', strip=True)

                # Skip if content is too short (likely non-content pages)
                if len(text.strip()) < 100:
                    continue

                chapter = EbookChapter(
                    title=title,
                    content=text,
                    chapter_number=chapter_number,
                    file_name=item.get_name(),
                    level=1,
                )

                chapters.append(chapter)
                chapter_number += 1

        return chapters

    def _build_full_text(self, chapters: List[EbookChapter]) -> str:
        """Build full text from chapters"""
        parts = []

        for chapter in chapters:
            parts.append(f"# {chapter.title}\n\n{chapter.content}\n\n")

        return '\n'.join(parts)

    def _calculate_quality_metrics(
        self,
        full_text: str,
        chapters: List[EbookChapter],
        metadata: Dict[str, Any],
    ) -> Optional[QualityMetrics]:
        """Calculate quality metrics for ebook content"""
        # Calculate various quality indicators
        has_author = 'author' in metadata or 'authors' in metadata
        has_isbn = 'isbn' in metadata
        has_publisher = 'publisher' in metadata
        has_description = 'description' in metadata

        # Content quality
        avg_chapter_length = len(full_text) / len(chapters) if chapters else 0
        has_good_structure = len(chapters) > 0 and avg_chapter_length > 500

        # Calculate overall score
        metadata_score = sum([has_author, has_isbn, has_publisher, has_description]) / 4
        structure_score = 1.0 if has_good_structure else 0.5

        overall_score = (metadata_score * 0.3) + (structure_score * 0.7)

        return QualityMetrics(
            completeness_score=overall_score,
            has_metadata=has_author and has_publisher,
            has_structure=has_good_structure,
            content_length=len(full_text),
            has_author=has_author,
            has_isbn=has_isbn,
            chapter_count=len(chapters),
        )

    async def _create_hierarchical_chunks(
        self,
        document: Document,
        chapters: List[EbookChapter],
    ) -> List[Chunk]:
        """Create hierarchical chunks: book → chapters → sections"""
        chunks = []

        for chapter in chapters:
            # Create parent chunk for chapter
            parent_chunk_create = ChunkCreate(
                document_id=document.id,
                content=chapter.content[:self.hierarchy_config.parent_chunk_size],
                chunk_index=chapter.chapter_number - 1,
                metadata={
                    "chapter_number": chapter.chapter_number,
                    "chapter_title": chapter.title,
                    "level": "chapter",
                    "file_name": chapter.file_name,
                },
                parent_chunk_id=None,
            )

            parent_chunk = await self._create_chunk(parent_chunk_create)
            chunks.append(parent_chunk)

            # Create child chunks for sections within chapter
            section_chunks = self._chunk_text(
                chapter.content,
                self.hierarchy_config.child_chunk_size,
                self.hierarchy_config.child_overlap,
            )

            for i, section_content in enumerate(section_chunks):
                section_chunk_create = ChunkCreate(
                    document_id=document.id,
                    content=section_content,
                    chunk_index=i,
                    metadata={
                        "chapter_number": chapter.chapter_number,
                        "chapter_title": chapter.title,
                        "section_number": i + 1,
                        "level": "section",
                    },
                    parent_chunk_id=parent_chunk.id,
                )

                section_chunk = await self._create_chunk(section_chunk_create)
                chunks.append(section_chunk)

        return chunks

    async def _create_simple_chunks(
        self,
        document: Document,
        text: str,
    ) -> List[Chunk]:
        """Create simple linear chunks (fallback)"""
        chunks = []
        chunk_texts = self._chunk_text(text, self.chunk_size, self.chunk_overlap)

        for i, chunk_content in enumerate(chunk_texts):
            chunk_create = ChunkCreate(
                document_id=document.id,
                content=chunk_content,
                chunk_index=i,
                metadata={"chunk_type": "simple"},
            )

            chunk = await self._create_chunk(chunk_create)
            chunks.append(chunk)

        return chunks

    def _chunk_text(
        self,
        text: str,
        chunk_size: int,
        overlap: int,
    ) -> List[str]:
        """Split text into chunks with overlap"""
        words = text.split()
        chunks = []
        start = 0

        while start < len(words):
            end = start + chunk_size
            chunk_words = words[start:end]
            chunks.append(' '.join(chunk_words))

            # Move to next chunk with overlap
            start = end - overlap if end < len(words) else len(words)

        return chunks
