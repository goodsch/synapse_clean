"""
Ebook Test Data and Mock Fixtures

Provides mock EPUB data for testing without real ebook files.
"""

from datetime import datetime, timezone, timedelta
from typing import List, Dict, Any, Optional
from uuid import uuid4
from io import BytesIO


# ==================== Mock EPUB Data ====================

MOCK_EPUB_METADATA = {
    'title': 'The Test Book: A Comprehensive Guide',
    'author': 'John Doe, Jane Smith',
    'publisher': 'Test Publishing House',
    'language': 'en',
    'isbn': 'ISBN:978-3-16-148410-0',
    'publication_date': '2024-01-15',
    'description': 'A comprehensive test book for validating EPUB ingestion.',
}

MOCK_CHAPTERS = [
    {
        'index': 0,
        'title': 'Introduction',
        'content': (
            'This is the introduction chapter. It provides an overview of the book\'s contents '
            'and sets the stage for the detailed discussions in later chapters. ' * 10
        ),
    },
    {
        'index': 1,
        'title': 'Chapter 1: Fundamentals',
        'content': (
            'Chapter 1 covers the fundamental concepts that form the foundation of this topic. '
            'We explore basic principles, key definitions, and essential terminology. '
            'Understanding these fundamentals is crucial for grasping advanced concepts. ' * 15
        ),
    },
    {
        'index': 2,
        'title': 'Chapter 2: Advanced Topics',
        'content': (
            'Building on the fundamentals, Chapter 2 delves into advanced topics. '
            'We examine complex scenarios, edge cases, and sophisticated applications. '
            'This chapter assumes familiarity with material from Chapter 1. ' * 15
        ),
    },
    {
        'index': 3,
        'title': 'Chapter 3: Practical Applications',
        'content': (
            'Chapter 3 demonstrates practical applications of the concepts covered. '
            'Through detailed examples and case studies, readers learn how to apply '
            'theoretical knowledge to real-world situations. ' * 15
        ),
    },
    {
        'index': 4,
        'title': 'Conclusion',
        'content': (
            'The conclusion synthesizes key insights from all chapters and provides '
            'recommendations for further study. It also discusses future directions '
            'and emerging trends in the field. ' * 10
        ),
    },
]


# ==================== Mock EPUB Structure ====================

class MockEpubItem:
    """Mock EPUB item (chapter/section)"""

    def __init__(self, title: str, content: str, item_type=1):  # ITEM_DOCUMENT = 1
        self.title = title
        self._content = content
        self._type = item_type
        self.href = f"{title.lower().replace(' ', '_')}.xhtml"

    def get_content(self) -> bytes:
        """Return HTML content"""
        html = f"""
        <html>
        <head><title>{self.title}</title></head>
        <body>
            <h1>{self.title}</h1>
            <p>{self._content}</p>
        </body>
        </html>
        """
        return html.encode('utf-8')

    def get_type(self):
        return self._type


class MockEpubBook:
    """Mock EpubBook for testing"""

    def __init__(
        self,
        metadata: Optional[Dict[str, Any]] = None,
        chapters: Optional[List[Dict[str, Any]]] = None
    ):
        self.metadata = metadata or MOCK_EPUB_METADATA
        self.chapters = chapters or MOCK_CHAPTERS
        self.toc = []
        self.items = []

        # Build TOC and items
        for chapter in self.chapters:
            item = MockEpubItem(
                title=chapter['title'],
                content=chapter['content']
            )
            self.items.append(item)
            self.toc.append(item)

    def get_metadata(self, namespace: str, name: str) -> List:
        """Mock get_metadata"""
        key_map = {
            ('DC', 'title'): 'title',
            ('DC', 'creator'): 'author',
            ('DC', 'publisher'): 'publisher',
            ('DC', 'language'): 'language',
            ('DC', 'identifier'): 'isbn',
            ('DC', 'date'): 'publication_date',
            ('DC', 'description'): 'description',
        }

        key = key_map.get((namespace, name))
        if key and key in self.metadata:
            value = self.metadata[key]
            # Return in expected format (list of tuples or strings)
            if key == 'author':
                authors = value.split(', ')
                return [author for author in authors]
            return [value]
        return []

    def get_items(self):
        """Return all items"""
        return self.items


# ==================== Mock Data Generators ====================

def create_mock_epub_data(
    file_path: Optional[str] = None,
    metadata: Optional[Dict[str, Any]] = None,
    chapters: Optional[List[Dict[str, Any]]] = None,
    include_content: bool = False,
) -> Dict[str, Any]:
    """
    Create mock ebook ingestion data.

    Args:
        file_path: Optional file path
        metadata: Optional metadata override
        chapters: Optional chapters override
        include_content: Include mock file content

    Returns:
        Ebook ingestion data dictionary
    """
    data = {}

    if file_path:
        data['file_path'] = file_path

    if include_content:
        # Create minimal EPUB bytes (not a real EPUB, just for testing)
        data['file_content'] = b'PK\x03\x04' + b'Mock EPUB content'

    if metadata:
        data['metadata'] = metadata

    return data


def create_mock_ebook_document(
    title: Optional[str] = None,
    author: Optional[str] = None,
    chapter_count: int = 5,
    quality_score: float = 0.85,
) -> Dict[str, Any]:
    """
    Create mock ebook document data.

    Args:
        title: Book title
        author: Author name
        chapter_count: Number of chapters
        quality_score: Quality score (0-1)

    Returns:
        Document-like dictionary
    """
    title = title or MOCK_EPUB_METADATA['title']
    author = author or MOCK_EPUB_METADATA['author']

    chapters = MOCK_CHAPTERS[:chapter_count]
    full_content = '\n\n'.join([
        f"# {ch['title']}\n\n{ch['content']}"
        for ch in chapters
    ])

    return {
        'id': str(uuid4()),
        'title': title,
        'content': full_content,
        'source_type': 'ebook',
        'metadata': {
            'title': title,
            'author': author,
            'chapter_count': len(chapters),
            'total_word_count': sum(len(ch['content'].split()) for ch in chapters),
            'quality_score': quality_score,
            'format': 'epub',
            'chapters': [
                {
                    'index': ch['index'],
                    'title': ch['title'],
                    'word_count': len(ch['content'].split()),
                    'parent_index': None,
                    'sub_index': None,
                }
                for ch in chapters
            ],
            'ingestion_source': 'ebook',
            'ingested_at': datetime.now(timezone.utc).isoformat(),
        },
        'created_at': datetime.now(timezone.utc),
        'chunk_count': 0,
    }


# ==================== Edge Cases ====================

def create_large_ebook_data(chapters: int = 50) -> Dict[str, Any]:
    """Create mock data for large ebook (edge case)"""
    large_chapters = []
    for i in range(chapters):
        large_chapters.append({
            'index': i,
            'title': f'Chapter {i + 1}',
            'content': f'Content for chapter {i + 1}. ' * 500  # ~500 words each
        })

    return create_mock_epub_data(
        metadata={**MOCK_EPUB_METADATA, 'title': 'Large Test Book'},
        include_content=True,
    )


def create_malformed_ebook_data() -> Dict[str, Any]:
    """Create malformed ebook data (edge case)"""
    return {
        'file_content': b'Not a valid EPUB file',
        'metadata': {'title': 'Malformed Book'}
    }


def create_minimal_ebook_data() -> Dict[str, Any]:
    """Create minimal valid ebook data"""
    minimal_chapters = [MOCK_CHAPTERS[0]]  # Just introduction

    return create_mock_epub_data(
        metadata={
            'title': 'Minimal Book',
            'author': 'Test Author',
        },
        include_content=True,
    )


def create_missing_metadata_ebook() -> Dict[str, Any]:
    """Create ebook with missing metadata (edge case)"""
    return create_mock_epub_data(
        metadata={},  # Empty metadata
        include_content=True,
    )


# ==================== Test Helpers ====================

def calculate_expected_chunks(
    chapters: List[Dict[str, Any]],
    child_chunk_size: int = 512,
    child_overlap: int = 50,
) -> int:
    """
    Calculate expected number of chunks for hierarchical chunking.

    Args:
        chapters: List of chapter dictionaries
        child_chunk_size: Size of child chunks
        child_overlap: Overlap between child chunks

    Returns:
        Expected total chunk count (parents + children)
    """
    total = len(chapters)  # Parent chunks

    for chapter in chapters:
        word_count = len(chapter['content'].split())

        # Calculate child chunks for this chapter
        child_count = 0
        pos = 0
        while pos < word_count:
            child_count += 1
            pos += (child_chunk_size - child_overlap)

        total += child_count

    return total


def validate_hierarchical_structure(chunks: List) -> Dict[str, Any]:
    """
    Validate hierarchical chunk structure.

    Args:
        chunks: List of chunk objects

    Returns:
        Validation results dictionary
    """
    parent_chunks = [c for c in chunks if c.metadata.get('level') == 'chapter']
    child_chunks = [c for c in chunks if c.metadata.get('level') == 'section']

    # Check parent-child relationships
    orphaned_children = []
    for child in child_chunks:
        parent_id = child.metadata.get('parent_id')
        if not parent_id:
            orphaned_children.append(child.chunk_index)
            continue

        # Find parent
        parent_found = any(
            str(p.id) == parent_id for p in parent_chunks
        )
        if not parent_found:
            orphaned_children.append(child.chunk_index)

    return {
        'total_chunks': len(chunks),
        'parent_count': len(parent_chunks),
        'child_count': len(child_chunks),
        'orphaned_children': orphaned_children,
        'valid': len(orphaned_children) == 0,
    }
