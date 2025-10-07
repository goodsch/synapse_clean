"""
Ebook Ingester - EPUB/MOBI Document Processing

Supports:
- EPUB format via ebooklib
- Hierarchical chunking (book → chapters → sections)
- Metadata extraction (title, author, publisher, ISBN)
- Neo4j relationship mapping (part_of, precedes)
- Quality scoring based on content richness
"""

import logging
import hashlib
from typing import Dict, Any, Optional, List
from datetime import datetime
import io

# Third-party imports
try:
    import ebooklib
    from ebooklib import epub
    from bs4 import BeautifulSoup
    EPUB_AVAILABLE = True
except ImportError:
    EPUB_AVAILABLE = False
    logging.warning("ebooklib not installed. EPUB support disabled.")

# Local imports
from src.cortex.ingestion.base import BaseIngester, ChunkHierarchy
from src.cortex.models.content import (
    Document,
    DocumentCreate,
    SourceType,
)
from src.cortex.core.ingestion_sources import IngestionSource

logger = logging.getLogger(__name__)


class EbookIngester(BaseIngester):
    """
    Ebook ingestion with hierarchical chunking.

    Features:
    - EPUB parsing via ebooklib
    - Hierarchical structure: book → chapters → sections
    - Metadata extraction (title, author, ISBN, publisher)
    - TOC-based chapter detection
    - Quality scoring
    """

    def __init__(
        self,
        chunk_size: int = 512,
        chunk_overlap: int = 50,
        max_file_size: int = 50 * 1024 * 1024,  # 50MB
        enable_hierarchical_chunking: bool = True,
    ):
        """
        Initialize ebook ingester.

        Args:
            chunk_size: Target chunk size in tokens
            chunk_overlap: Overlap between chunks in tokens
            max_file_size: Maximum file size in bytes
            enable_hierarchical_chunking: Enable chapter-based hierarchy
        """
        # Use ebook-specific hierarchy config
        hierarchy_config = ChunkHierarchy(
            parent_chunk_size=2048,  # Chapter-level chunks
            child_chunk_size=512,    # Section-level chunks
            parent_overlap=100,
            child_overlap=50,
        )

        super().__init__(
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap,
            max_file_size=max_file_size,
            enable_hierarchical_chunking=enable_hierarchical_chunking,
            hierarchy_config=hierarchy_config,
        )

    async def validate_source(
        self,
        source: IngestionSource,
        data: Dict[str, Any]
    ) -> bool:
        """
        Validate ebook-specific data.

        Args:
            source: Must be EBOOK
            data: Must contain 'file_path' or 'file_content'

        Returns:
            True if valid

        Raises:
            ValueError: If validation fails
        """
        if source != IngestionSource.EBOOK:
            raise ValueError(f"Expected EBOOK source, got {source.value}")

        if not EPUB_AVAILABLE:
            raise ValueError("ebooklib not installed. Cannot process ebooks.")

        # Check for file data
        if 'file_path' not in data and 'file_content' not in data:
            raise ValueError("Missing 'file_path' or 'file_content'")

        # Check file size if path provided
        if 'file_path' in data:
            import os
            if not os.path.exists(data['file_path']):
                raise ValueError(f"File not found: {data['file_path']}")

            file_size = os.path.getsize(data['file_path'])
            if file_size > self.max_file_size:
                raise ValueError(
                    f"File size {file_size} exceeds maximum {self.max_file_size}"
                )

        return True

    def _parse_epub(self, file_path: Optional[str] = None, file_content: Optional[bytes] = None) -> epub.EpubBook:
        """
        Parse EPUB file.

        Args:
            file_path: Path to EPUB file
            file_content: Raw EPUB bytes

        Returns:
            Parsed EpubBook object
        """
        if file_path:
            book = epub.read_epub(file_path)
        elif file_content:
            book = epub.read_epub(io.BytesIO(file_content))
        else:
            raise ValueError("Must provide file_path or file_content")

        return book

    def _extract_metadata(self, book: epub.EpubBook) -> Dict[str, Any]:
        """
        Extract metadata from EPUB.

        Args:
            book: Parsed EpubBook

        Returns:
            Metadata dictionary
        """
        metadata = {}

        # Title
        title = book.get_metadata('DC', 'title')
        if title:
            metadata['title'] = title[0][0] if isinstance(title[0], tuple) else title[0]

        # Author
        authors = book.get_metadata('DC', 'creator')
        if authors:
            author_names = []
            for author in authors:
                author_names.append(author[0] if isinstance(author, tuple) else author)
            metadata['author'] = ', '.join(author_names)

        # Publisher
        publisher = book.get_metadata('DC', 'publisher')
        if publisher:
            metadata['publisher'] = publisher[0][0] if isinstance(publisher[0], tuple) else publisher[0]

        # Language
        language = book.get_metadata('DC', 'language')
        if language:
            metadata['language'] = language[0][0] if isinstance(language[0], tuple) else language[0]

        # ISBN
        identifiers = book.get_metadata('DC', 'identifier')
        if identifiers:
            for identifier in identifiers:
                id_value = identifier[0] if isinstance(identifier, tuple) else identifier
                if 'isbn' in str(id_value).lower():
                    metadata['isbn'] = id_value
                    break

        # Publication date
        date = book.get_metadata('DC', 'date')
        if date:
            metadata['publication_date'] = date[0][0] if isinstance(date[0], tuple) else date[0]

        # Description
        description = book.get_metadata('DC', 'description')
        if description:
            metadata['description'] = description[0][0] if isinstance(description[0], tuple) else description[0]

        return metadata

    def _extract_chapters(self, book: epub.EpubBook) -> List[Dict[str, Any]]:
        """
        Extract chapters with hierarchical structure.

        Args:
            book: Parsed EpubBook

        Returns:
            List of chapter dictionaries with content and metadata
        """
        chapters = []

        # Try to use TOC first for better structure
        toc_items = list(book.toc)

        if toc_items:
            for idx, item in enumerate(toc_items):
                if isinstance(item, tuple):
                    # Section with subsections
                    section, subsections = item
                    chapter_data = self._process_toc_item(section, idx)
                    if chapter_data:
                        chapters.append(chapter_data)

                    # Process subsections
                    for sub_idx, subsection in enumerate(subsections):
                        sub_data = self._process_toc_item(
                            subsection,
                            idx,
                            parent_index=idx,
                            sub_index=sub_idx
                        )
                        if sub_data:
                            chapters.append(sub_data)
                else:
                    # Single item
                    chapter_data = self._process_toc_item(item, idx)
                    if chapter_data:
                        chapters.append(chapter_data)
        else:
            # Fallback: Use all document items
            for idx, item in enumerate(book.get_items()):
                if item.get_type() == ebooklib.ITEM_DOCUMENT:
                    content = item.get_content()
                    soup = BeautifulSoup(content, 'html.parser')
                    text = soup.get_text(separator=' ', strip=True)

                    if text and len(text) > 100:  # Only meaningful chapters
                        chapters.append({
                            'index': idx,
                            'title': f'Chapter {idx + 1}',
                            'content': text,
                            'word_count': len(text.split()),
                            'parent_index': None,
                        })

        return chapters

    def _process_toc_item(
        self,
        item,
        index: int,
        parent_index: Optional[int] = None,
        sub_index: Optional[int] = None
    ) -> Optional[Dict[str, Any]]:
        """
        Process a single TOC item.

        Args:
            item: TOC item (Link or Section)
            index: Chapter index
            parent_index: Parent chapter index (for subsections)
            sub_index: Subsection index

        Returns:
            Chapter data dictionary or None
        """
        try:
            # Get title
            if hasattr(item, 'title'):
                title = item.title
            else:
                title = f'Chapter {index + 1}'

            # Get content
            if hasattr(item, 'href'):
                # This is a Link object
                content_item = item
            else:
                # Try to get content from item
                content_item = item

            # Extract text content
            if hasattr(content_item, 'get_content'):
                content = content_item.get_content()
                soup = BeautifulSoup(content, 'html.parser')
                text = soup.get_text(separator=' ', strip=True)
            else:
                return None

            if not text or len(text) < 100:
                return None

            return {
                'index': index,
                'sub_index': sub_index,
                'title': title,
                'content': text,
                'word_count': len(text.split()),
                'parent_index': parent_index,
            }
        except Exception as e:
            logger.warning(f"Failed to process TOC item {index}: {e}")
            return None

    async def ingest(
        self,
        source: IngestionSource,
        data: Dict[str, Any],
    ) -> Document:
        """
        Ingest EPUB document.

        Args:
            source: EBOOK source
            data: Contains 'file_path' or 'file_content', optional 'metadata'

        Returns:
            Created Document with hierarchical chapters
        """
        # Parse EPUB
        file_path = data.get('file_path')
        file_content = data.get('file_content')

        book = self._parse_epub(file_path=file_path, file_content=file_content)

        # Extract metadata
        book_metadata = self._extract_metadata(book)

        # Merge with provided metadata
        provided_metadata = data.get('metadata', {})
        metadata = {**book_metadata, **provided_metadata}

        # Extract chapters
        chapters = self._extract_chapters(book)

        if not chapters:
            raise ValueError("No chapters found in ebook")

        # Combine all chapter content
        full_content = '\n\n'.join([
            f"# {ch['title']}\n\n{ch['content']}"
            for ch in chapters
        ])

        # Enrich metadata
        enriched_metadata = await self.enrich_metadata(
            source=source,
            base_metadata=metadata,
            content=full_content,
        )

        # Add ebook-specific metadata
        enriched_metadata['chapter_count'] = len(chapters)
        enriched_metadata['total_word_count'] = sum(ch['word_count'] for ch in chapters)
        enriched_metadata['format'] = 'epub'
        enriched_metadata['chapters'] = [
            {
                'index': ch['index'],
                'title': ch['title'],
                'word_count': ch['word_count'],
                'parent_index': ch.get('parent_index'),
                'sub_index': ch.get('sub_index'),
            }
            for ch in chapters
        ]

        # Create document
        title = metadata.get('title', file_path or 'Unknown Ebook')

        document = await self._create_document(DocumentCreate(
            title=title,
            content=full_content,
            source_type=SourceType.EBOOK,
            metadata=enriched_metadata,
        ))

        logger.info(
            f"Ingested ebook '{title}' with {len(chapters)} chapters "
            f"({enriched_metadata['total_word_count']} words)"
        )

        return document

    async def create_hierarchical_chunks(
        self,
        document: Document,
    ) -> List:
        """
        Override to use chapter-based chunking.

        Creates hierarchy:
        - Book (document)
          - Chapter (parent chunk)
            - Section (child chunk)
        """
        chapters = document.metadata.get('chapters', [])

        if not chapters or not self.enable_hierarchical_chunking:
            # Fall back to standard chunking
            return await super().create_hierarchical_chunks(document)

        # Import Chunk models
        from src.cortex.models.content import ChunkCreate

        all_chunks = []
        content = document.content

        # Process each chapter
        for chapter_info in chapters:
            chapter_index = chapter_info['index']
            chapter_title = chapter_info['title']

            # Find chapter content in full text
            chapter_marker = f"# {chapter_title}\n\n"
            chapter_start = content.find(chapter_marker)

            if chapter_start == -1:
                logger.warning(f"Could not find chapter: {chapter_title}")
                continue

            # Find next chapter or end of content
            next_chapter_start = len(content)
            for next_ch in chapters:
                if next_ch['index'] > chapter_index:
                    next_marker = f"# {next_ch['title']}\n\n"
                    next_pos = content.find(next_marker, chapter_start + 1)
                    if next_pos != -1:
                        next_chapter_start = next_pos
                        break

            chapter_content = content[chapter_start:next_chapter_start].strip()
            chapter_words = chapter_content.split()

            # Create parent chunk for chapter
            parent_chunk = await self._create_chunk(ChunkCreate(
                document_id=document.id,
                content=chapter_content,
                chunk_index=chapter_index,
                token_count=len(chapter_words),
                start_char=chapter_start,
                end_char=next_chapter_start,
                metadata={
                    'document_title': document.title,
                    'chunk_method': 'hierarchical_chapter',
                    'level': 'chapter',
                    'chapter_title': chapter_title,
                    'chapter_index': chapter_index,
                    'parent_id': None,
                },
            ))
            all_chunks.append(parent_chunk)

            # Create child chunks (sections) within chapter
            section_start = 0
            section_index = 0

            while section_start < len(chapter_words):
                section_end = min(
                    section_start + self.hierarchy_config.child_chunk_size,
                    len(chapter_words)
                )
                section_words = chapter_words[section_start:section_end]
                section_text = ' '.join(section_words)

                # Calculate character positions
                section_start_char = chapter_content.find(
                    section_words[0],
                    section_start
                ) if section_words else 0
                section_end_char = section_start_char + len(section_text)

                # Create child chunk
                child_chunk = await self._create_chunk(ChunkCreate(
                    document_id=document.id,
                    content=section_text,
                    chunk_index=chapter_index * 1000 + section_index,
                    token_count=len(section_words),
                    start_char=chapter_start + section_start_char,
                    end_char=chapter_start + section_end_char,
                    metadata={
                        'document_title': document.title,
                        'chunk_method': 'hierarchical_chapter',
                        'level': 'section',
                        'chapter_title': chapter_title,
                        'chapter_index': chapter_index,
                        'section_index': section_index,
                        'parent_id': str(parent_chunk.id),
                    },
                ))
                all_chunks.append(child_chunk)

                section_index += 1
                section_start += (
                    self.hierarchy_config.child_chunk_size -
                    self.hierarchy_config.child_overlap
                )

        # Update document chunk count
        await self._update_document_chunk_count(document.id, len(all_chunks))

        logger.info(
            f"Created {len(all_chunks)} hierarchical chunks for ebook {document.id} "
            f"({len(chapters)} chapters, "
            f"{sum(1 for c in all_chunks if c.metadata.get('level') == 'section')} sections)"
        )

        return all_chunks
