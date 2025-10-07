"""
Ingestion Manager for Synapse Cortex

Handles document ingestion from multiple sources including files, URLs, and text.
Implements chunking, metadata extraction, and database persistence.
"""

import logging
import re
import hashlib
from pathlib import Path
from typing import List, Dict, Any, Optional, AsyncGenerator
from uuid import UUID, uuid4
from datetime import datetime
import mimetypes

# Third-party imports for file processing
import aiofiles
from bs4 import BeautifulSoup
import httpx
from pypdf import PdfReader
import ebooklib
from ebooklib import epub

# Local imports
from src.cortex.models.content import (
    Document,
    DocumentCreate,
    Chunk,
    ChunkCreate,
    ProcessingJob,
    ProcessingJobCreate,
    ProcessingJobUpdate,
    SourceType,
    ProcessingStatus,
)
from src.cortex.core.database import get_db_session, get_redis_client

logger = logging.getLogger(__name__)


class IngestionManager:
    """
    Manages document ingestion and preprocessing.

    Supports multiple source types:
    - Files: PDF, EPUB, TXT, MD
    - URLs: Web scraping
    - Text: Direct text input
    - API: External API data
    """

    def __init__(
        self,
        chunk_size: int = 512,
        chunk_overlap: int = 50,
        max_file_size: int = 50 * 1024 * 1024,  # 50MB
    ):
        """
        Initialize ingestion manager.

        Args:
            chunk_size: Target chunk size in tokens
            chunk_overlap: Overlap between chunks in tokens
            max_file_size: Maximum file size in bytes
        """
        self.chunk_size = chunk_size
        self.chunk_overlap = chunk_overlap
        self.max_file_size = max_file_size
        self.http_client = httpx.AsyncClient(timeout=30.0)

    async def close(self):
        """Cleanup resources"""
        await self.http_client.aclose()

    # ==================== File Upload ====================

    async def ingest_file(
        self,
        file_path: str,
        title: Optional[str] = None,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> Document:
        """
        Ingest a file from local filesystem or uploaded content.

        Args:
            file_path: Path to the file
            title: Optional document title (auto-detected if not provided)
            metadata: Additional metadata

        Returns:
            Created Document object
        """
        path = Path(file_path)

        # Validate file
        if not path.exists():
            raise FileNotFoundError(f"File not found: {file_path}")

        if path.stat().st_size > self.max_file_size:
            raise ValueError(f"File too large: {path.stat().st_size} bytes (max {self.max_file_size})")

        # Detect source type
        source_type = self._detect_source_type(path)

        # Extract content based on file type
        if source_type == SourceType.PDF:
            content = await self._extract_pdf_content(path)
            extracted_title = await self._extract_pdf_metadata(path)
        elif source_type == SourceType.EPUB:
            content = await self._extract_epub_content(path)
            extracted_title = await self._extract_epub_metadata(path)
        elif source_type in (SourceType.TEXT, SourceType.FILE):
            content = await self._extract_text_content(path)
            extracted_title = path.stem
        else:
            raise ValueError(f"Unsupported file type: {path.suffix}")

        # Prepare document data
        doc_title = title or extracted_title or path.name
        doc_metadata = metadata or {}
        doc_metadata.update({
            "filename": path.name,
            "file_size": path.stat().st_size,
            "file_extension": path.suffix,
        })

        # Create document
        doc_create = DocumentCreate(
            title=doc_title,
            content=content,
            source_type=source_type,
            source_uri=str(path.absolute()),
            metadata=doc_metadata,
        )

        # Persist to database using schema adapter
        from src.cortex.services.ingestion_adapter import create_document_with_schema, create_processing_job_with_schema

        document = await create_document_with_schema(
            title=doc_title,
            content=content,
            source_type=source_type.value if hasattr(source_type, 'value') else str(source_type),
            source_uri=str(path.absolute()),
            metadata=doc_metadata
        )

        # Create processing job
        await create_processing_job_with_schema(document.id)

        logger.info(f"Ingested file: {path.name} -> Document ID: {document.id}")
        return document

    # ==================== URL Scraping ====================

    async def ingest_url(
        self,
        url: str,
        title: Optional[str] = None,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> Document:
        """
        Ingest content from a URL.

        Args:
            url: URL to scrape
            title: Optional document title
            metadata: Additional metadata

        Returns:
            Created Document object
        """
        try:
            response = await self.http_client.get(url)
            response.raise_for_status()
        except httpx.HTTPError as e:
            raise ValueError(f"Failed to fetch URL: {e}")

        # Parse HTML content
        soup = BeautifulSoup(response.text, 'html.parser')

        # Extract title
        extracted_title = None
        if soup.title:
            extracted_title = soup.title.string.strip()
        elif soup.find('h1'):
            extracted_title = soup.find('h1').get_text().strip()

        # Extract main content
        # Remove script, style elements
        for element in soup(['script', 'style', 'nav', 'header', 'footer']):
            element.decompose()

        # Get text content
        content = soup.get_text(separator='\n', strip=True)

        # Clean up whitespace
        content = re.sub(r'\n\s*\n', '\n\n', content)

        # Prepare document data
        doc_title = title or extracted_title or url
        doc_metadata = metadata or {}
        doc_metadata.update({
            "url": url,
            "scraped_at": datetime.utcnow().isoformat(),
            "content_type": response.headers.get("content-type"),
        })

        # Create document
        doc_create = DocumentCreate(
            title=doc_title,
            content=content,
            source_type=SourceType.URL,
            source_uri=url,
            metadata=doc_metadata,
        )

        document = await self._create_document(doc_create)
        await self._create_processing_job(document.id)

        logger.info(f"Ingested URL: {url} -> Document ID: {document.id}")
        return document

    # ==================== Text Ingestion ====================

    async def ingest_text(
        self,
        text: str,
        title: str,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> Document:
        """
        Ingest direct text content.

        Args:
            text: Text content
            title: Document title
            metadata: Additional metadata

        Returns:
            Created Document object
        """
        if not text or not text.strip():
            raise ValueError("Text content cannot be empty")

        doc_metadata = metadata or {}
        doc_metadata["ingestion_method"] = "direct_text"

        doc_create = DocumentCreate(
            title=title,
            content=text.strip(),
            source_type=SourceType.TEXT,
            source_uri=None,
            metadata=doc_metadata,
        )

        # Use schema adapter
        from services.ingestion_adapter import create_document_with_schema, create_processing_job_with_schema

        document = await create_document_with_schema(
            title=title,
            content=text.strip(),
            source_type=SourceType.TEXT.value,
            source_uri=None,
            metadata=doc_metadata
        )
        await create_processing_job_with_schema(document.id)

        logger.info(f"Ingested text: {title} -> Document ID: {document.id}")
        return document

    # ==================== Text Chunking ====================

    async def chunk_document(
        self,
        document: Document,
    ) -> List[Chunk]:
        """
        Chunk document content using sliding window with overlap.

        Args:
            document: Document to chunk

        Returns:
            List of created Chunk objects
        """
        content = document.content
        chunks = []

        # Simple word-based chunking (can be enhanced with tiktoken for token-accurate chunking)
        words = content.split()

        chunk_index = 0
        start_pos = 0

        while start_pos < len(words):
            # Get chunk words
            end_pos = min(start_pos + self.chunk_size, len(words))
            chunk_words = words[start_pos:end_pos]
            chunk_text = ' '.join(chunk_words)

            # Calculate character positions in original text
            start_char = content.find(chunk_words[0], start_pos)
            end_char = start_char + len(chunk_text)

            # Create chunk
            chunk_create = ChunkCreate(
                document_id=document.id,
                content=chunk_text,
                chunk_index=chunk_index,
                token_count=len(chunk_words),  # Approximate token count
                start_char=max(0, start_char),
                end_char=min(len(content), end_char),
                metadata={
                    "document_title": document.title,
                    "chunk_method": "sliding_window",
                },
            )

            chunk = await self._create_chunk(chunk_create)
            chunks.append(chunk)

            chunk_index += 1
            start_pos += (self.chunk_size - self.chunk_overlap)

        # Update document chunk count
        await self._update_document_chunk_count(document.id, len(chunks))

        logger.info(f"Created {len(chunks)} chunks for document {document.id}")
        return chunks

    # ==================== Metadata Extraction ====================

    def _detect_source_type(self, path: Path) -> SourceType:
        """Detect source type from file extension"""
        suffix = path.suffix.lower()

        mapping = {
            '.pdf': SourceType.PDF,
            '.epub': SourceType.EPUB,
            '.txt': SourceType.TEXT,
            '.md': SourceType.TEXT,
            '.html': SourceType.WEB,
            '.htm': SourceType.WEB,
        }

        return mapping.get(suffix, SourceType.FILE)

    async def _extract_pdf_content(self, path: Path) -> str:
        """Extract text content from PDF"""
        try:
            reader = PdfReader(str(path))
            text_parts = []

            for page in reader.pages:
                text_parts.append(page.extract_text())

            return '\n\n'.join(text_parts)
        except Exception as e:
            logger.error(f"Failed to extract PDF content: {e}")
            raise ValueError(f"Invalid PDF file: {e}")

    async def _extract_pdf_metadata(self, path: Path) -> Optional[str]:
        """Extract title from PDF metadata"""
        try:
            reader = PdfReader(str(path))
            if reader.metadata and reader.metadata.title:
                return reader.metadata.title
        except Exception:
            pass
        return None

    async def _extract_epub_content(self, path: Path) -> str:
        """Extract text content from EPUB"""
        try:
            book = epub.read_epub(str(path))
            text_parts = []

            for item in book.get_items_of_type(ebooklib.ITEM_DOCUMENT):
                soup = BeautifulSoup(item.get_content(), 'html.parser')
                text_parts.append(soup.get_text(separator='\n', strip=True))

            return '\n\n'.join(text_parts)
        except Exception as e:
            logger.error(f"Failed to extract EPUB content: {e}")
            raise ValueError(f"Invalid EPUB file: {e}")

    async def _extract_epub_metadata(self, path: Path) -> Optional[str]:
        """Extract title from EPUB metadata"""
        try:
            book = epub.read_epub(str(path))
            return book.get_metadata('DC', 'title')[0][0] if book.get_metadata('DC', 'title') else None
        except Exception:
            return None

    async def _extract_text_content(self, path: Path) -> str:
        """Extract content from text file"""
        async with aiofiles.open(path, 'r', encoding='utf-8', errors='ignore') as f:
            return await f.read()

    # ==================== Database Operations ====================

    async def _create_document(self, doc_create: DocumentCreate) -> Document:
        """Create document in database"""
        from sqlalchemy import text
        import json

        async with get_db_session() as session:
            # Insert document
            query = text("""
                INSERT INTO documents (id, title, content, source_type, source_uri, metadata, processed, chunk_count)
                VALUES (:id, :title, :content, :source_type, :source_uri, CAST(:metadata AS jsonb), :processed, :chunk_count)
                RETURNING id, title, content, source_type, source_uri, metadata, created_at, updated_at, processed, chunk_count
            """)

            doc_id = uuid4()
            # Handle source_type - could be enum or string
            source_type_value = doc_create.source_type.value if hasattr(doc_create.source_type, 'value') else doc_create.source_type

            result = await session.execute(
                query,
                {
                    "id": doc_id,
                    "title": doc_create.title,
                    "content": doc_create.content,
                    "source_type": source_type_value,
                    "source_uri": doc_create.source_uri,
                    "metadata": json.dumps(doc_create.metadata or {}),
                    "processed": False,
                    "chunk_count": 0,
                }
            )

            row = result.fetchone()
            await session.commit()

            return Document(
                id=row.id,
                title=row.title,
                content=row.content,
                source_type=SourceType(row.source_type),
                source_uri=row.source_uri,
                metadata=row.metadata or {},
                created_at=row.created_at,
                updated_at=row.updated_at,
                processed=row.processed,
                chunk_count=row.chunk_count,
            )

    async def _create_chunk(self, chunk_create: ChunkCreate) -> Chunk:
        """Create chunk in database"""
        from sqlalchemy import text
        import json

        async with get_db_session() as session:
            query = text("""
                INSERT INTO chunks (id, document_id, content, chunk_index, token_count, start_char, end_char, metadata)
                VALUES (:id, :document_id, :content, :chunk_index, :token_count, :start_char, :end_char, CAST(:metadata AS jsonb))
                RETURNING id, document_id, content, chunk_index, token_count, start_char, end_char, embedding_id, metadata, created_at
            """)

            chunk_id = uuid4()
            result = await session.execute(
                query,
                {
                    "id": chunk_id,
                    "document_id": chunk_create.document_id,
                    "content": chunk_create.content,
                    "chunk_index": chunk_create.chunk_index,
                    "token_count": chunk_create.token_count,
                    "start_char": chunk_create.start_char,
                    "end_char": chunk_create.end_char,
                    "metadata": json.dumps(chunk_create.metadata or {}),
                }
            )

            row = result.fetchone()
            await session.commit()

            return Chunk(
                id=row.id,
                document_id=row.document_id,
                content=row.content,
                chunk_index=row.chunk_index,
                token_count=row.token_count,
                start_char=row.start_char,
                end_char=row.end_char,
                embedding_id=row.embedding_id,
                metadata=row.metadata or {},
                created_at=row.created_at,
            )

    async def _create_processing_job(self, document_id: UUID) -> ProcessingJob:
        """Create processing job for document"""
        from sqlalchemy import text
        import json

        async with get_db_session() as session:
            query = text("""
                INSERT INTO processing_jobs (id, document_id, status, progress, metadata)
                VALUES (:id, :document_id, :status, :progress, CAST(:metadata AS jsonb))
                RETURNING id, document_id, status, progress, error_message, metadata, created_at, updated_at, started_at, completed_at
            """)

            job_id = uuid4()
            result = await session.execute(
                query,
                {
                    "id": job_id,
                    "document_id": document_id,
                    "status": ProcessingStatus.PENDING.value,
                    "progress": 0.0,
                    "metadata": json.dumps({}),
                }
            )

            row = result.fetchone()
            await session.commit()

            return ProcessingJob(
                id=row.id,
                document_id=row.document_id,
                status=ProcessingStatus(row.status),
                progress=row.progress,
                error_message=row.error_message,
                metadata=row.metadata or {},
                created_at=row.created_at,
                updated_at=row.updated_at,
                started_at=row.started_at,
                completed_at=row.completed_at,
            )

    async def _update_document_chunk_count(self, document_id: UUID, chunk_count: int):
        """Update document chunk count"""
        from sqlalchemy import text

        async with get_db_session() as session:
            query = text("""
                UPDATE documents
                SET chunk_count = :chunk_count, updated_at = NOW()
                WHERE id = :document_id
            """)

            await session.execute(
                query,
                {"document_id": document_id, "chunk_count": chunk_count}
            )
            await session.commit()

    # ==================== Queue Processing ====================

    async def queue_document_processing(self, document_id: UUID, priority: int = 5):
        """
        Queue document for asynchronous processing.

        Args:
            document_id: Document to process
            priority: Priority level (1-10, higher = more priority)
        """
        redis = await get_redis_client()

        try:
            # Add to processing queue
            await redis.zadd(
                "cortex:processing_queue",
                {str(document_id): priority}
            )

            logger.info(f"Queued document {document_id} for processing (priority: {priority})")
        finally:
            await redis.close()

    async def get_queued_documents(self, limit: int = 10) -> List[UUID]:
        """Get documents from processing queue"""
        redis = await get_redis_client()

        try:
            # Get highest priority documents
            results = await redis.zrevrange(
                "cortex:processing_queue",
                0,
                limit - 1
            )

            return [UUID(doc_id) for doc_id in results]
        finally:
            await redis.close()