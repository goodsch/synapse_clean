"""
Text File Ingester - Plain Text and Markdown Ingestion

Supports plain text files (.txt, .md, .markdown) with:
- Async file I/O using aiofiles
- Automatic encoding detection (UTF-8, ASCII, Latin-1, etc.)
- Metadata extraction (filename, size, modified date, encoding)
- Hierarchical chunking support
- Quality scoring based on content structure
"""

import logging
import os
import asyncio
from pathlib import Path
from typing import Dict, Any, Optional
from datetime import datetime
import hashlib

# Encoding detection
try:
    import chardet
except ImportError:
    chardet = None
    logging.warning("chardet not available - encoding detection will be limited")

# Async file operations
try:
    import aiofiles
except ImportError:
    aiofiles = None
    logging.warning("aiofiles not available - falling back to sync I/O")

from .base import BaseIngester
from src.cortex.models.content import Document, DocumentCreate, SourceType
from src.cortex.core.ingestion_sources import IngestionSource

logger = logging.getLogger(__name__)


class TextIngester(BaseIngester):
    """
    Ingester for plain text files (TXT, MD, Markdown).

    Features:
    - Automatic encoding detection using chardet
    - Async file I/O with aiofiles
    - Support for multiple encodings
    - Metadata extraction (filename, size, modified date, encoding)
    - Title extraction from Markdown headers
    - Hierarchical chunking support
    """

    SUPPORTED_EXTENSIONS = ['.txt', '.md', '.markdown', '.text', '.rst']

    # Fallback encodings if primary detection fails
    FALLBACK_ENCODINGS = ['utf-8', 'latin-1', 'cp1252', 'ascii', 'utf-16']

    # Streaming threshold (5MB)
    STREAMING_THRESHOLD = 5 * 1024 * 1024

    def __init__(
        self,
        chunk_size: int = 512,
        chunk_overlap: int = 50,
        max_file_size: int = 50 * 1024 * 1024,
        enable_hierarchical_chunking: bool = True,
    ):
        """
        Initialize text ingester.

        Args:
            chunk_size: Target chunk size in tokens
            chunk_overlap: Overlap between chunks in tokens
            max_file_size: Maximum file size in bytes (default 50MB)
            enable_hierarchical_chunking: Enable parent/child chunk hierarchy
        """
        super().__init__(
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap,
            max_file_size=max_file_size,
            enable_hierarchical_chunking=enable_hierarchical_chunking,
        )

    async def validate_source(
        self,
        source: IngestionSource,
        data: Dict[str, Any]
    ) -> bool:
        """
        Validate text file source.

        Args:
            source: Ingestion source type
            data: Source data containing 'file_path'

        Returns:
            True if valid, False otherwise

        Raises:
            ValueError: If validation fails with specific error
        """
        # Check source type
        if source != IngestionSource.LOCAL_FILE:
            raise ValueError(f"Unsupported source type: {source}")

        # Check file path exists
        file_path = data.get('file_path')
        if not file_path:
            raise ValueError("Missing 'file_path' in data")

        if not os.path.exists(file_path):
            raise ValueError(f"File not found: {file_path}")

        # Check file extension
        file_ext = Path(file_path).suffix.lower()
        if file_ext not in self.SUPPORTED_EXTENSIONS:
            raise ValueError(
                f"Unsupported file extension: {file_ext}. "
                f"Supported: {', '.join(self.SUPPORTED_EXTENSIONS)}"
            )

        # Check file size
        file_size = os.path.getsize(file_path)
        if file_size > self.max_file_size:
            raise ValueError(
                f"File too large: {file_size} bytes "
                f"(max: {self.max_file_size} bytes)"
            )

        if file_size == 0:
            raise ValueError("File is empty")

        return True

    async def _detect_encoding(self, file_path: str) -> str:
        """
        Detect file encoding asynchronously.

        Args:
            file_path: Path to file

        Returns:
            Detected encoding (e.g., 'utf-8', 'latin-1')
        """
        if not chardet:
            logger.warning("chardet not available, defaulting to utf-8")
            return 'utf-8'

        try:
            # Read sample for detection
            loop = asyncio.get_event_loop()

            def detect():
                with open(file_path, 'rb') as f:
                    # Read up to 8KB for detection
                    sample_size = min(8192, os.path.getsize(file_path))
                    raw_data = f.read(sample_size)
                    result = chardet.detect(raw_data)

                    # Only trust high-confidence detections
                    if result and result.get('confidence', 0) > 0.7:
                        return result['encoding']

                    return 'utf-8'  # Default fallback

            encoding = await loop.run_in_executor(None, detect)
            logger.debug(f"Detected encoding: {encoding} for {file_path}")
            return encoding

        except Exception as e:
            logger.warning(f"Encoding detection failed for {file_path}: {e}")
            return 'utf-8'

    async def _read_file_content(
        self,
        file_path: str,
        encoding: str
    ) -> str:
        """
        Read file content with specified encoding.

        Args:
            file_path: Path to file
            encoding: File encoding

        Returns:
            File content as string
        """
        file_size = os.path.getsize(file_path)
        use_streaming = file_size > self.STREAMING_THRESHOLD

        try:
            if aiofiles and use_streaming:
                # Use async streaming for large files
                return await self._read_file_streaming(file_path, encoding)
            else:
                # Use sync reading for small files
                return await self._read_file_sync(file_path, encoding)

        except UnicodeDecodeError as e:
            logger.warning(
                f"Failed to decode with {encoding}: {e}. "
                f"Trying fallback encodings..."
            )

            # Try fallback encodings
            for fallback_encoding in self.FALLBACK_ENCODINGS:
                if fallback_encoding == encoding:
                    continue  # Skip already tried encoding

                try:
                    logger.info(f"Attempting fallback encoding: {fallback_encoding}")

                    if aiofiles and use_streaming:
                        return await self._read_file_streaming(
                            file_path,
                            fallback_encoding
                        )
                    else:
                        return await self._read_file_sync(
                            file_path,
                            fallback_encoding
                        )

                except Exception:
                    continue

            # All encodings failed
            raise ValueError(
                f"Could not decode file with any supported encoding: {file_path}"
            )

    async def _read_file_sync(self, file_path: str, encoding: str) -> str:
        """Read file synchronously in executor."""
        loop = asyncio.get_event_loop()

        def read():
            with open(file_path, 'r', encoding=encoding) as f:
                return f.read()

        return await loop.run_in_executor(None, read)

    async def _read_file_streaming(self, file_path: str, encoding: str) -> str:
        """Read file using async streaming (for large files)."""
        if not aiofiles:
            # Fallback to sync
            return await self._read_file_sync(file_path, encoding)

        content_parts = []
        chunk_size = 64 * 1024  # 64KB chunks

        async with aiofiles.open(file_path, 'r', encoding=encoding) as f:
            while True:
                chunk = await f.read(chunk_size)
                if not chunk:
                    break
                content_parts.append(chunk)

                # Allow other tasks to run
                await asyncio.sleep(0)

        return ''.join(content_parts)

    async def _extract_title(
        self,
        content: str,
        file_path: Path,
        metadata: Dict[str, Any]
    ) -> str:
        """
        Extract title from content or metadata.

        For Markdown files, tries to extract from first # heading.
        Otherwise uses filename.

        Args:
            content: File content
            file_path: Path object for file
            metadata: Additional metadata

        Returns:
            Extracted or generated title
        """
        # Check if title provided in metadata
        if metadata.get('title'):
            return metadata['title']

        # Try to extract from Markdown heading
        if file_path.suffix.lower() in ['.md', '.markdown']:
            lines = content.splitlines()
            for line in lines:
                stripped = line.strip()
                if stripped.startswith('# '):
                    # Extract title from heading
                    title = stripped[2:].strip()
                    if title:
                        return title

        # Fallback to filename without extension
        return file_path.stem

    async def ingest(
        self,
        source: IngestionSource,
        data: Dict[str, Any],
    ) -> Document:
        """
        Ingest text file and create document.

        Args:
            source: Ingestion source type
            data: Source data with 'file_path' and optional 'metadata'

        Returns:
            Created Document object

        Raises:
            ValueError: If ingestion fails
        """
        file_path = data['file_path']
        additional_metadata = data.get('metadata', {})

        file_path_obj = Path(file_path)
        file_stats = os.stat(file_path)

        logger.info(f"Starting text file ingestion: {file_path}")

        # Detect encoding
        encoding = await self._detect_encoding(file_path)

        # Read file content
        content = await self._read_file_content(file_path, encoding)

        # Extract title
        title = await self._extract_title(content, file_path_obj, additional_metadata)

        # Build metadata
        base_metadata = {
            'file_name': file_path_obj.name,
            'file_path': str(file_path_obj.absolute()),
            'file_size': file_stats.st_size,
            'file_extension': file_path_obj.suffix.lower(),
            'encoding': encoding,
            'modified_at': datetime.fromtimestamp(file_stats.st_mtime).isoformat(),
            'word_count': len(content.split()),
            'char_count': len(content),
            'line_count': len(content.splitlines()),
        }

        # Merge with additional metadata
        base_metadata.update(additional_metadata)

        # Enrich metadata with quality score and source info
        enriched_metadata = await self.enrich_metadata(
            source=source,
            base_metadata=base_metadata,
            content=content,
        )

        # Create document
        document = await self._create_document(DocumentCreate(
            title=title,
            content=content,
            source_type=SourceType.TEXT_FILE,
            source_identifier=str(file_path_obj.absolute()),
            metadata=enriched_metadata,
        ))

        logger.info(
            f"Successfully ingested text file {file_path}: "
            f"document_id={document.id}, "
            f"encoding={encoding}, "
            f"size={file_stats.st_size} bytes, "
            f"words={enriched_metadata['word_count']}"
        )

        return document
