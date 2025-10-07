"""
Enhanced Unified Content Ingester
Supports multiple content types with streaming, metadata extraction, and quality scoring.
"""

import asyncio
import logging
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum
from pathlib import Path
from typing import Any, AsyncGenerator, Dict, List, Optional, Union, Callable
from urllib.parse import urlparse
import hashlib
import mimetypes
import io

import aiofiles
from pydantic import BaseModel, validator
import pypdf
from bs4 import BeautifulSoup
import aiohttp
from ebooklib import epub
import magic


class ContentType(Enum):
    """Supported content types for ingestion."""
    TEXT = "text"
    PDF = "pdf" 
    EPUB = "epub"
    HTML = "html"
    WEB = "web"
    MARKDOWN = "markdown"
    JSON = "json"
    XML = "xml"
    CSV = "csv"


class IngestionStatus(Enum):
    """Status of ingestion process."""
    PENDING = "pending"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"


@dataclass
class ContentMetadata:
    """Rich metadata for ingested content."""
    source_path: str
    content_type: ContentType
    file_size: int
    created_at: datetime
    modified_at: Optional[datetime] = None
    title: Optional[str] = None
    author: Optional[str] = None
    description: Optional[str] = None
    language: Optional[str] = None
    tags: List[str] = field(default_factory=list)
    encoding: Optional[str] = None
    mime_type: Optional[str] = None
    checksum: Optional[str] = None
    page_count: Optional[int] = None
    word_count: Optional[int] = None
    quality_score: Optional[float] = None
    custom_metadata: Dict[str, Any] = field(default_factory=dict)


@dataclass
class ContentChunk:
    """A chunk of processed content with metadata."""
    content: str
    chunk_id: str
    source_metadata: ContentMetadata
    chunk_index: int
    chunk_size: int
    start_position: int
    end_position: int
    semantic_embedding: Optional[List[float]] = None
    keywords: List[str] = field(default_factory=list)
    summary: Optional[str] = None


class IngestionConfig(BaseModel):
    """Configuration for content ingestion."""
    max_file_size: int = 100 * 1024 * 1024  # 100MB
    streaming_threshold: int = 10 * 1024 * 1024  # 10MB
    chunk_size: int = 1000
    chunk_overlap: int = 200
    enable_quality_scoring: bool = True
    enable_semantic_analysis: bool = True
    enable_metadata_enrichment: bool = True
    supported_encodings: List[str] = ["utf-8", "utf-16", "latin-1", "cp1252"]
    timeout_seconds: int = 300
    max_concurrent_files: int = 5
    
    class Config:
        use_enum_values = True


class ContentProcessor(ABC):
    """Abstract base class for content processors."""
    
    @abstractmethod
    async def can_process(self, content_type: ContentType, source: Union[str, Path]) -> bool:
        """Check if this processor can handle the given content type."""
        pass
    
    @abstractmethod
    async def extract_metadata(self, source: Union[str, Path]) -> ContentMetadata:
        """Extract metadata from the content source."""
        pass
    
    @abstractmethod
    async def process_content(self, source: Union[str, Path], 
                            config: IngestionConfig) -> AsyncGenerator[ContentChunk, None]:
        """Process content and yield chunks."""
        pass


class TextProcessor(ContentProcessor):
    """Processor for plain text content."""
    
    async def can_process(self, content_type: ContentType, source: Union[str, Path]) -> bool:
        return content_type in [ContentType.TEXT, ContentType.MARKDOWN]
    
    async def extract_metadata(self, source: Union[str, Path]) -> ContentMetadata:
        """Extract metadata from text file."""
        path = Path(source)
        stat = path.stat()
        
        # Detect encoding
        encoding = await self._detect_encoding(path)
        
        # Calculate checksum
        checksum = await self._calculate_checksum(path)
        
        # Basic content analysis
        async with aiofiles.open(path, 'r', encoding=encoding) as f:
            content = await f.read()
            word_count = len(content.split())
        
        return ContentMetadata(
            source_path=str(path),
            content_type=ContentType.TEXT,
            file_size=stat.st_size,
            created_at=datetime.fromtimestamp(stat.st_ctime),
            modified_at=datetime.fromtimestamp(stat.st_mtime),
            encoding=encoding,
            checksum=checksum,
            word_count=word_count,
            mime_type=mimetypes.guess_type(str(path))[0]
        )
    
    async def process_content(self, source: Union[str, Path], 
                            config: IngestionConfig) -> AsyncGenerator[ContentChunk, None]:
        """Process text content into chunks."""
        path = Path(source)
        metadata = await self.extract_metadata(path)
        
        if path.stat().st_size > config.streaming_threshold:
            # Stream large files
            async for chunk in self._stream_process(path, metadata, config):
                yield chunk
        else:
            # Load entire file for smaller files
            async with aiofiles.open(path, 'r', encoding=metadata.encoding) as f:
                content = await f.read()
            
            chunks = self._split_text(content, config.chunk_size, config.chunk_overlap)
            
            for i, chunk_text in enumerate(chunks):
                yield ContentChunk(
                    content=chunk_text,
                    chunk_id=f"{metadata.checksum}_{i}",
                    source_metadata=metadata,
                    chunk_index=i,
                    chunk_size=len(chunk_text),
                    start_position=i * (config.chunk_size - config.chunk_overlap),
                    end_position=i * (config.chunk_size - config.chunk_overlap) + len(chunk_text)
                )
    
    async def _detect_encoding(self, path: Path) -> str:
        """Detect file encoding."""
        try:
            async with aiofiles.open(path, 'rb') as f:
                raw_data = await f.read(1024)
            
            # Use magic library for encoding detection
            encoding = magic.from_buffer(raw_data, mime=True)
            if 'charset=' in encoding:
                return encoding.split('charset=')[1]
            
            # Fallback to utf-8
            return 'utf-8'
        except Exception:
            return 'utf-8'
    
    async def _calculate_checksum(self, path: Path) -> str:
        """Calculate SHA-256 checksum of file."""
        hash_sha256 = hashlib.sha256()
        async with aiofiles.open(path, 'rb') as f:
            async for chunk in self._read_chunks(f, 8192):
                hash_sha256.update(chunk)
        return hash_sha256.hexdigest()
    
    async def _read_chunks(self, file, chunk_size: int = 8192):
        """Async generator for reading file chunks."""
        while True:
            chunk = await file.read(chunk_size)
            if not chunk:
                break
            yield chunk
    
    async def _stream_process(self, path: Path, metadata: ContentMetadata, 
                            config: IngestionConfig) -> AsyncGenerator[ContentChunk, None]:
        """Stream process large text files."""
        chunk_buffer = ""
        chunk_index = 0
        position = 0
        
        async with aiofiles.open(path, 'r', encoding=metadata.encoding) as f:
            async for line in f:
                chunk_buffer += line
                
                if len(chunk_buffer) >= config.chunk_size:
                    # Extract chunk with overlap
                    chunk_text = chunk_buffer[:config.chunk_size]
                    
                    yield ContentChunk(
                        content=chunk_text,
                        chunk_id=f"{metadata.checksum}_{chunk_index}",
                        source_metadata=metadata,
                        chunk_index=chunk_index,
                        chunk_size=len(chunk_text),
                        start_position=position,
                        end_position=position + len(chunk_text)
                    )
                    
                    # Keep overlap for next chunk
                    chunk_buffer = chunk_buffer[config.chunk_size - config.chunk_overlap:]
                    position += config.chunk_size - config.chunk_overlap
                    chunk_index += 1
        
        # Process remaining buffer
        if chunk_buffer:
            yield ContentChunk(
                content=chunk_buffer,
                chunk_id=f"{metadata.checksum}_{chunk_index}",
                source_metadata=metadata,
                chunk_index=chunk_index,
                chunk_size=len(chunk_buffer),
                start_position=position,
                end_position=position + len(chunk_buffer)
            )
    
    def _split_text(self, text: str, chunk_size: int, overlap: int) -> List[str]:
        """Split text into overlapping chunks."""
        if len(text) <= chunk_size:
            return [text]
        
        chunks = []
        start = 0
        
        while start < len(text):
            end = start + chunk_size
            chunk = text[start:end]
            chunks.append(chunk)
            
            if end >= len(text):
                break
            
            start = end - overlap
        
        return chunks


class PDFProcessor(ContentProcessor):
    """Processor for PDF documents."""
    
    async def can_process(self, content_type: ContentType, source: Union[str, Path]) -> bool:
        return content_type == ContentType.PDF
    
    async def extract_metadata(self, source: Union[str, Path]) -> ContentMetadata:
        """Extract metadata from PDF file."""
        path = Path(source)
        stat = path.stat()
        
        checksum = await self._calculate_checksum(path)
        
        # Extract PDF metadata
        async with aiofiles.open(path, 'rb') as f:
            pdf_data = await f.read()
        
        reader = pypdf.PdfReader(io.BytesIO(pdf_data))
        
        # Extract basic info
        info = reader.metadata
        page_count = len(reader.pages)
        
        # Extract text for word count
        text_content = ""
        for page in reader.pages:
            text_content += page.extract_text()
        
        word_count = len(text_content.split())
        
        return ContentMetadata(
            source_path=str(path),
            content_type=ContentType.PDF,
            file_size=stat.st_size,
            created_at=datetime.fromtimestamp(stat.st_ctime),
            modified_at=datetime.fromtimestamp(stat.st_mtime),
            title=info.title if info and info.title else None,
            author=info.author if info and info.author else None,
            checksum=checksum,
            page_count=page_count,
            word_count=word_count,
            mime_type="application/pdf"
        )
    
    async def process_content(self, source: Union[str, Path], 
                            config: IngestionConfig) -> AsyncGenerator[ContentChunk, None]:
        """Process PDF content into chunks."""
        path = Path(source)
        metadata = await self.extract_metadata(path)
        
        async with aiofiles.open(path, 'rb') as f:
            pdf_data = await f.read()
        
        reader = pypdf.PdfReader(io.BytesIO(pdf_data))
        
        full_text = ""
        for page_num, page in enumerate(reader.pages):
            page_text = page.extract_text()
            full_text += f"\n--- Page {page_num + 1} ---\n{page_text}"
        
        # Split into chunks
        processor = TextProcessor()
        chunks = processor._split_text(full_text, config.chunk_size, config.chunk_overlap)
        
        for i, chunk_text in enumerate(chunks):
            yield ContentChunk(
                content=chunk_text,
                chunk_id=f"{metadata.checksum}_{i}",
                source_metadata=metadata,
                chunk_index=i,
                chunk_size=len(chunk_text),
                start_position=i * (config.chunk_size - config.chunk_overlap),
                end_position=i * (config.chunk_size - config.chunk_overlap) + len(chunk_text)
            )
    
    async def _calculate_checksum(self, path: Path) -> str:
        """Calculate SHA-256 checksum of file."""
        hash_sha256 = hashlib.sha256()
        async with aiofiles.open(path, 'rb') as f:
            async for chunk in self._read_chunks(f, 8192):
                hash_sha256.update(chunk)
        return hash_sha256.hexdigest()
    
    async def _read_chunks(self, file, chunk_size: int = 8192):
        """Async generator for reading file chunks."""
        while True:
            chunk = await file.read(chunk_size)
            if not chunk:
                break
            yield chunk


class WebProcessor(ContentProcessor):
    """Processor for web content."""
    
    async def can_process(self, content_type: ContentType, source: Union[str, Path]) -> bool:
        return content_type in [ContentType.WEB, ContentType.HTML]
    
    async def extract_metadata(self, source: Union[str, Path]) -> ContentMetadata:
        """Extract metadata from web URL or HTML file."""
        if isinstance(source, str) and source.startswith(('http://', 'https://')):
            return await self._extract_web_metadata(source)
        else:
            return await self._extract_html_file_metadata(Path(source))
    
    async def _extract_web_metadata(self, url: str) -> ContentMetadata:
        """Extract metadata from web URL."""
        async with aiohttp.ClientSession() as session:
            async with session.get(url) as response:
                content = await response.text()
                content_length = len(content.encode('utf-8'))
        
        soup = BeautifulSoup(content, 'html.parser')
        
        # Extract metadata
        title = soup.find('title').text.strip() if soup.find('title') else None
        description = None
        author = None
        
        # Meta tags
        meta_desc = soup.find('meta', attrs={'name': 'description'})
        if meta_desc:
            description = meta_desc.get('content')
        
        meta_author = soup.find('meta', attrs={'name': 'author'})
        if meta_author:
            author = meta_author.get('content')
        
        # Calculate checksum
        checksum = hashlib.sha256(content.encode('utf-8')).hexdigest()
        
        # Word count
        text_content = soup.get_text()
        word_count = len(text_content.split())
        
        return ContentMetadata(
            source_path=url,
            content_type=ContentType.WEB,
            file_size=content_length,
            created_at=datetime.now(),
            title=title,
            author=author,
            description=description,
            checksum=checksum,
            word_count=word_count,
            mime_type="text/html"
        )
    
    async def _extract_html_file_metadata(self, path: Path) -> ContentMetadata:
        """Extract metadata from HTML file."""
        stat = path.stat()
        
        async with aiofiles.open(path, 'r', encoding='utf-8') as f:
            content = await f.read()
        
        soup = BeautifulSoup(content, 'html.parser')
        
        # Extract metadata
        title = soup.find('title').text.strip() if soup.find('title') else None
        description = None
        author = None
        
        # Meta tags
        meta_desc = soup.find('meta', attrs={'name': 'description'})
        if meta_desc:
            description = meta_desc.get('content')
        
        meta_author = soup.find('meta', attrs={'name': 'author'})
        if meta_author:
            author = meta_author.get('content')
        
        # Calculate checksum
        checksum = hashlib.sha256(content.encode('utf-8')).hexdigest()
        
        # Word count
        text_content = soup.get_text()
        word_count = len(text_content.split())
        
        return ContentMetadata(
            source_path=str(path),
            content_type=ContentType.HTML,
            file_size=stat.st_size,
            created_at=datetime.fromtimestamp(stat.st_ctime),
            modified_at=datetime.fromtimestamp(stat.st_mtime),
            title=title,
            author=author,
            description=description,
            checksum=checksum,
            word_count=word_count,
            mime_type="text/html"
        )
    
    async def process_content(self, source: Union[str, Path], 
                            config: IngestionConfig) -> AsyncGenerator[ContentChunk, None]:
        """Process web/HTML content into chunks."""
        metadata = await self.extract_metadata(source)
        
        if isinstance(source, str) and source.startswith(('http://', 'https://')):
            # Web URL
            async with aiohttp.ClientSession() as session:
                async with session.get(source) as response:
                    content = await response.text()
        else:
            # HTML file
            async with aiofiles.open(source, 'r', encoding='utf-8') as f:
                content = await f.read()
        
        soup = BeautifulSoup(content, 'html.parser')
        text_content = soup.get_text()
        
        # Clean up text
        lines = text_content.split('\n')
        cleaned_lines = [line.strip() for line in lines if line.strip()]
        clean_text = '\n'.join(cleaned_lines)
        
        # Split into chunks
        processor = TextProcessor()
        chunks = processor._split_text(clean_text, config.chunk_size, config.chunk_overlap)
        
        for i, chunk_text in enumerate(chunks):
            yield ContentChunk(
                content=chunk_text,
                chunk_id=f"{metadata.checksum}_{i}",
                source_metadata=metadata,
                chunk_index=i,
                chunk_size=len(chunk_text),
                start_position=i * (config.chunk_size - config.chunk_overlap),
                end_position=i * (config.chunk_size - config.chunk_overlap) + len(chunk_text)
            )


class UnifiedIngester:
    """Main ingester that coordinates all content processors."""
    
    def __init__(self, config: Optional[IngestionConfig] = None):
        self.config = config or IngestionConfig()
        self.processors: List[ContentProcessor] = [
            TextProcessor(),
            PDFProcessor(),
            WebProcessor(),
        ]
        self.logger = logging.getLogger(__name__)
    
    def add_processor(self, processor: ContentProcessor):
        """Add a custom content processor."""
        self.processors.append(processor)
    
    async def detect_content_type(self, source: Union[str, Path]) -> ContentType:
        """Detect content type from source."""
        if isinstance(source, str) and source.startswith(('http://', 'https://')):
            return ContentType.WEB
        
        path = Path(source)
        
        if not path.exists():
            raise FileNotFoundError(f"Source not found: {source}")
        
        # Check by extension first
        ext = path.suffix.lower()
        extension_map = {
            '.txt': ContentType.TEXT,
            '.md': ContentType.MARKDOWN,
            '.pdf': ContentType.PDF,
            '.epub': ContentType.EPUB,
            '.html': ContentType.HTML,
            '.htm': ContentType.HTML,
            '.json': ContentType.JSON,
            '.xml': ContentType.XML,
            '.csv': ContentType.CSV,
        }
        
        if ext in extension_map:
            return extension_map[ext]
        
        # Use magic library for more accurate detection
        try:
            mime_type = magic.from_file(str(path), mime=True)
            mime_map = {
                'text/plain': ContentType.TEXT,
                'text/markdown': ContentType.MARKDOWN,
                'application/pdf': ContentType.PDF,
                'text/html': ContentType.HTML,
                'application/json': ContentType.JSON,
                'application/xml': ContentType.XML,
                'text/xml': ContentType.XML,
                'text/csv': ContentType.CSV,
            }
            
            if mime_type in mime_map:
                return mime_map[mime_type]
        except Exception as e:
            self.logger.warning(f"Could not detect MIME type for {source}: {e}")
        
        # Default to text
        return ContentType.TEXT
    
    async def find_processor(self, content_type: ContentType, 
                           source: Union[str, Path]) -> Optional[ContentProcessor]:
        """Find a processor that can handle the content type."""
        for processor in self.processors:
            if await processor.can_process(content_type, source):
                return processor
        return None
    
    async def ingest_single(self, source: Union[str, Path]) -> AsyncGenerator[ContentChunk, None]:
        """Ingest content from a single source."""
        try:
            content_type = await self.detect_content_type(source)
            processor = await self.find_processor(content_type, source)
            
            if not processor:
                raise ValueError(f"No processor found for content type: {content_type}")
            
            self.logger.info(f"Processing {source} as {content_type.value}")
            
            async for chunk in processor.process_content(source, self.config):
                yield chunk
                
        except Exception as e:
            self.logger.error(f"Error ingesting {source}: {e}")
            raise
    
    async def ingest_batch(self, sources: List[Union[str, Path]], 
                          progress_callback: Optional[Callable[[str, float], None]] = None) -> AsyncGenerator[ContentChunk, None]:
        """Ingest content from multiple sources concurrently."""
        semaphore = asyncio.Semaphore(self.config.max_concurrent_files)
        
        async def process_source(source):
            async with semaphore:
                chunks = []
                async for chunk in self.ingest_single(source):
                    chunks.append(chunk)
                    yield chunk
                
                if progress_callback:
                    progress_callback(str(source), 1.0)
        
        # Process all sources concurrently
        tasks = [process_source(source) for source in sources]
        
        for task in asyncio.as_completed(tasks):
            async for chunk in await task:
                yield chunk
    
    async def get_metadata(self, source: Union[str, Path]) -> ContentMetadata:
        """Extract metadata without processing content."""
        content_type = await self.detect_content_type(source)
        processor = await self.find_processor(content_type, source)
        
        if not processor:
            raise ValueError(f"No processor found for content type: {content_type}")
        
        return await processor.extract_metadata(source)


# Example usage
async def main():
    """Example usage of the unified ingester."""
    config = IngestionConfig(
        chunk_size=1000,
        chunk_overlap=200,
        enable_quality_scoring=True,
        enable_semantic_analysis=True
    )
    
    ingester = UnifiedIngester(config)
    
    # Single file ingestion
    source = "example.pdf"
    
    try:
        chunks = []
        async for chunk in ingester.ingest_single(source):
            chunks.append(chunk)
            print(f"Processed chunk {chunk.chunk_index}: {len(chunk.content)} chars")
        
        print(f"Total chunks generated: {len(chunks)}")
        
    except Exception as e:
        print(f"Error: {e}")


if __name__ == "__main__":
    asyncio.run(main())