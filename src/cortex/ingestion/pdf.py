"""
PDFIngester - PDF document ingestion with text extraction and hierarchical chunking

Extends BaseIngester to handle PDF ingestion with:
- Multi-backend PDF processing (PyMuPDF, PyPDF2)
- Page-based hierarchical chunking
- Metadata extraction (title, author, creation date, page count)
- Image and annotation detection
- Streaming for large files
- Quality assessment
"""

import logging
import hashlib
import os
from pathlib import Path
from typing import Dict, Any, Optional, List
from datetime import datetime
import asyncio

try:
    import fitz  # PyMuPDF
    PYMUPDF_AVAILABLE = True
except ImportError:
    PYMUPDF_AVAILABLE = False

try:
    from pypdf import PdfReader
    PYPDF_AVAILABLE = True
except ImportError:
    PYPDF_AVAILABLE = False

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
    QualityMetrics,
)
from .base import BaseIngester, ChunkHierarchy

logger = logging.getLogger(__name__)


class PDFProcessor:
    """PDF processing with multiple backends and streaming capabilities"""

    def __init__(self, chunk_size: int = 5):
        self.chunk_size = chunk_size  # Pages per processing chunk
        self.processed_pages = 0
        self.total_pages = 0
        self.error_count = 0
        self.warnings: List[str] = []

    def _detect_pdf_type(self, file_path: str) -> str:
        """Detect PDF characteristics"""
        try:
            with open(file_path, 'rb') as f:
                header = f.read(1024)

            if b'/Encrypt' in header:
                return "encrypted"
            if b'/XObject' in header and b'/Image' in header:
                return "image_based"
            if b'/AcroForm' in header or b'/XFA' in header:
                return "form_based"

            return "text_based"

        except Exception:
            return "unknown"

    async def process_with_pymupdf(self, file_path: str) -> Dict[str, Any]:
        """Process PDF using PyMuPDF with streaming support"""
        if not PYMUPDF_AVAILABLE:
            raise ImportError("PyMuPDF (fitz) not available")

        try:
            doc = fitz.open(file_path)
            self.total_pages = len(doc)

            pages_data = []
            full_text = []

            # Extract document metadata
            doc_metadata = doc.metadata
            metadata = {
                'title': doc_metadata.get('title', ''),
                'author': doc_metadata.get('author', ''),
                'subject': doc_metadata.get('subject', ''),
                'creator': doc_metadata.get('creator', ''),
                'producer': doc_metadata.get('producer', ''),
                'creation_date': doc_metadata.get('creationDate', ''),
                'modification_date': doc_metadata.get('modDate', ''),
                'keywords': doc_metadata.get('keywords', ''),
                'page_count': len(doc),
                'pdf_version': doc_metadata.get('format', ''),
                'is_encrypted': doc.is_encrypted,
                'is_pdf': True,
                'has_links': False,
                'has_annotations': False,
                'has_forms': False,
            }

            # Process pages in chunks
            for chunk_start in range(0, len(doc), self.chunk_size):
                chunk_end = min(chunk_start + self.chunk_size, len(doc))

                for page_num in range(chunk_start, chunk_end):
                    try:
                        page = doc[page_num]

                        # Extract text
                        text = page.get_text()

                        # Extract images
                        image_list = page.get_images()
                        page_images = []

                        for img_index, img in enumerate(image_list):
                            try:
                                xref = img[0]
                                pix = fitz.Pixmap(doc, xref)
                                if pix.n - pix.alpha < 4:  # GRAY or RGB
                                    page_images.append({
                                        'index': img_index,
                                        'width': pix.width,
                                        'height': pix.height,
                                        'has_alpha': bool(pix.alpha),
                                    })
                                pix = None  # Free memory
                            except Exception as e:
                                self.warnings.append(
                                    f"Failed to extract image {img_index} "
                                    f"from page {page_num + 1}: {str(e)}"
                                )

                        # Check for links
                        links = page.get_links()
                        if links:
                            metadata['has_links'] = True

                        # Check for annotations
                        if list(page.annots()):
                            metadata['has_annotations'] = True

                        # Check for forms
                        if page.widgets():
                            metadata['has_forms'] = True

                        # Store page data
                        page_data = {
                            'page_number': page_num + 1,
                            'text': text,
                            'word_count': len(text.split()),
                            'char_count': len(text),
                            'images_count': len(page_images),
                            'images': page_images,
                            'links_count': len(links),
                            'has_annotations': bool(list(page.annots())),
                            'bbox': list(page.rect),
                        }

                        pages_data.append(page_data)
                        full_text.append(text)

                        self.processed_pages = page_num + 1

                        # Yield control to event loop
                        await asyncio.sleep(0)

                    except Exception as e:
                        self.error_count += 1
                        self.warnings.append(f"Error processing page {page_num + 1}: {str(e)}")
                        continue

            doc.close()

            # Combine all text
            combined_text = '\n\n'.join(full_text)

            # Calculate metrics
            total_words = sum(page['word_count'] for page in pages_data)
            total_chars = sum(page['char_count'] for page in pages_data)
            total_images = sum(page['images_count'] for page in pages_data)

            metadata.update({
                'total_words': total_words,
                'total_characters': total_chars,
                'total_images': total_images,
                'average_words_per_page': total_words / len(pages_data) if pages_data else 0,
                'extraction_method': 'PyMuPDF',
                'processing_errors': self.error_count,
                'processing_warnings': len(self.warnings),
            })

            return {
                'text': combined_text,
                'pages': pages_data,
                'metadata': metadata,
            }

        except Exception as e:
            raise Exception(f"PyMuPDF processing failed: {str(e)}")

    async def process_with_pypdf(self, file_path: str) -> Dict[str, Any]:
        """Fallback processing using PyPDF"""
        if not PYPDF_AVAILABLE:
            raise ImportError("pypdf not available")

        try:
            with open(file_path, 'rb') as file:
                pdf_reader = PdfReader(file)

                self.total_pages = len(pdf_reader.pages)

                pages_data = []
                full_text = []

                # Extract document metadata
                metadata = {}
                if pdf_reader.metadata:
                    metadata.update({
                        'title': pdf_reader.metadata.get('/Title', ''),
                        'author': pdf_reader.metadata.get('/Author', ''),
                        'subject': pdf_reader.metadata.get('/Subject', ''),
                        'creator': pdf_reader.metadata.get('/Creator', ''),
                        'producer': pdf_reader.metadata.get('/Producer', ''),
                        'creation_date': str(pdf_reader.metadata.get('/CreationDate', '')),
                        'modification_date': str(pdf_reader.metadata.get('/ModDate', '')),
                    })

                metadata.update({
                    'page_count': len(pdf_reader.pages),
                    'is_encrypted': pdf_reader.is_encrypted,
                    'is_pdf': True,
                    'extraction_method': 'pypdf',
                })

                # Process pages
                for page_num, page in enumerate(pdf_reader.pages):
                    try:
                        text = page.extract_text()

                        page_data = {
                            'page_number': page_num + 1,
                            'text': text,
                            'word_count': len(text.split()),
                            'char_count': len(text),
                        }

                        pages_data.append(page_data)
                        full_text.append(text)

                        self.processed_pages = page_num + 1

                        # Yield control to event loop
                        await asyncio.sleep(0)

                    except Exception as e:
                        self.error_count += 1
                        self.warnings.append(f"Error processing page {page_num + 1}: {str(e)}")
                        continue

                # Combine all text
                combined_text = '\n\n'.join(full_text)

                # Calculate metrics
                total_words = sum(page['word_count'] for page in pages_data)
                total_chars = sum(page['char_count'] for page in pages_data)

                metadata.update({
                    'total_words': total_words,
                    'total_characters': total_chars,
                    'average_words_per_page': total_words / len(pages_data) if pages_data else 0,
                    'processing_errors': self.error_count,
                    'processing_warnings': len(self.warnings),
                })

                return {
                    'text': combined_text,
                    'pages': pages_data,
                    'metadata': metadata,
                }

        except Exception as e:
            raise Exception(f"pypdf processing failed: {str(e)}")


class PDFIngester(BaseIngester):
    """
    PDF ingester with hierarchical page-based chunking.

    Handles:
    - PDF file parsing and validation
    - Multi-backend processing (PyMuPDF, pypdf)
    - Metadata extraction (title, author, dates, page count)
    - Page-based hierarchical chunking: document → pages → sections
    - Image and annotation detection
    - Quality assessment
    """

    def __init__(
        self,
        chunk_size: int = 1024,
        chunk_overlap: int = 100,
        max_file_size: int = 500 * 1024 * 1024,  # 500MB
        enable_hierarchical_chunking: bool = True,
        pages_per_chunk: int = 5,
        **kwargs
    ):
        """
        Initialize PDF ingester.

        Args:
            chunk_size: Target chunk size for sections
            chunk_overlap: Overlap between section chunks
            max_file_size: Maximum file size (500MB default)
            enable_hierarchical_chunking: Enable document → page → section hierarchy
            pages_per_chunk: Pages to process per batch (streaming)
            **kwargs: Additional arguments for BaseIngester
        """
        # Configure hierarchical chunking for PDFs
        hierarchy_config = ChunkHierarchy(
            parent_chunk_size=2048,  # Page level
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

        self.pages_per_chunk = pages_per_chunk

    async def validate_source(
        self,
        source: IngestionSource,
        data: Dict[str, Any]
    ) -> bool:
        """
        Validate PDF data before ingestion.

        Args:
            source: Must be IngestionSource.PDF or LOCAL_FILE
            data: PDF data with file_path

        Returns:
            True if validation passes

        Raises:
            ValueError: If validation fails
        """
        # Verify source type (use LOCAL_FILE for PDFs)
        if source != IngestionSource.FILESYSTEM:
            raise ValueError(f"Expected FILESYSTEM source, got {source.value}")

        # Check for file_path
        if "file_path" not in data:
            raise ValueError("Missing required field: file_path")

        file_path = data["file_path"]

        # Validate file exists
        if not os.path.exists(file_path):
            raise ValueError(f"File not found: {file_path}")

        # Check file extension
        if not file_path.lower().endswith('.pdf'):
            raise ValueError("Only PDF format is supported")

        # Check file size
        file_size = os.path.getsize(file_path)
        if file_size > self.max_file_size:
            raise ValueError(
                f"File size ({file_size} bytes) exceeds maximum "
                f"({self.max_file_size} bytes)"
            )

        if file_size == 0:
            raise ValueError("PDF file is empty")

        # Check magic number for PDF
        try:
            with open(file_path, 'rb') as f:
                header = f.read(8)
                if not header.startswith(b'%PDF-'):
                    raise ValueError("File is not a valid PDF")
        except Exception as e:
            raise ValueError(f"Failed to validate PDF: {str(e)}")

        return True

    async def ingest(
        self,
        source: IngestionSource,
        data: Dict[str, Any],
    ) -> Document:
        """
        Ingest PDF with hierarchical chunking.

        Args:
            source: Ingestion source (PDF or LOCAL_FILE)
            data: Contains file_path, optional metadata

        Returns:
            Created Document with hierarchical chunks

        Raises:
            ValueError: If ingestion fails
        """
        # Validate source
        await self.validate_source(source, data)

        logger.info(f"Starting PDF ingestion from {source.value}")

        file_path = data["file_path"]
        file_stats = os.stat(file_path)

        # Create processor
        processor = PDFProcessor(chunk_size=self.pages_per_chunk)

        # Detect PDF type
        pdf_type = processor._detect_pdf_type(file_path)

        # Try processing with available backends
        processing_error = None
        result = None

        # Try PyMuPDF first (more robust)
        if PYMUPDF_AVAILABLE:
            try:
                logger.info(f"Processing PDF with PyMuPDF: {file_path}")
                result = await processor.process_with_pymupdf(file_path)
            except Exception as e:
                processing_error = e
                logger.warning(f"PyMuPDF failed for {file_path}: {str(e)}")

        # Fallback to pypdf
        if not result and PYPDF_AVAILABLE:
            try:
                logger.info(f"Fallback to pypdf for: {file_path}")
                processor = PDFProcessor(chunk_size=self.pages_per_chunk)
                result = await processor.process_with_pypdf(file_path)
            except Exception as e:
                processing_error = e
                logger.warning(f"pypdf also failed for {file_path}: {str(e)}")

        if not result:
            error_msg = "No PDF processing backend available or all failed"
            if processing_error:
                error_msg += f". Last error: {str(processing_error)}"
            raise Exception(error_msg)

        # Extract title
        title = data.get("title")
        if not title:
            title = result['metadata'].get('title', '')
            if not title:
                title = Path(file_path).stem

        # Build full text
        full_text = result['text']

        # Calculate content hash
        content_hash = hashlib.sha256(full_text.encode()).hexdigest()

        # Calculate quality metrics
        quality_metrics = self._calculate_quality_metrics(
            full_text, result['pages'], result['metadata']
        )

        # Prepare final metadata
        final_metadata = {
            'file_path': file_path,
            'file_size': file_stats.st_size,
            'file_name': Path(file_path).name,
            'pdf_type': pdf_type,
            'extraction_backend': result['metadata']['extraction_method'],
            'quality_metrics': quality_metrics.dict() if quality_metrics else None,
            **result['metadata'],
            **(data.get("metadata", {})),
        }

        # Create document
        doc_create = DocumentCreate(
            title=title,
            content=full_text,
            source_type=SourceType.PDF,
            source_url=data.get("source_url"),
            content_hash=content_hash,
            metadata=final_metadata,
        )

        # Store document
        document = await self._create_document(doc_create)

        # Create hierarchical chunks
        if self.enable_hierarchical_chunking:
            await self._create_hierarchical_chunks(document, result['pages'])
        else:
            await self._create_simple_chunks(document, full_text)

        logger.info(
            f"Successfully ingested PDF '{document.title}' "
            f"with {len(result['pages'])} pages"
        )

        return document

    def _calculate_quality_metrics(
        self,
        full_text: str,
        pages: List[Dict[str, Any]],
        metadata: Dict[str, Any],
    ) -> Optional[QualityMetrics]:
        """Calculate quality metrics for PDF content"""
        has_author = bool(metadata.get('author'))
        has_title = bool(metadata.get('title'))
        has_metadata = has_author or has_title

        # Content quality
        avg_words_per_page = metadata.get('average_words_per_page', 0)
        has_good_structure = len(pages) > 0 and avg_words_per_page > 50

        # Calculate overall score
        metadata_score = sum([has_author, has_title]) / 2
        structure_score = 1.0 if has_good_structure else 0.5

        overall_score = (metadata_score * 0.3) + (structure_score * 0.7)

        return QualityMetrics(
            completeness_score=overall_score,
            has_metadata=has_metadata,
            has_structure=has_good_structure,
            content_length=len(full_text),
            has_author=has_author,
            page_count=len(pages),
        )

    async def _create_hierarchical_chunks(
        self,
        document: Document,
        pages: List[Dict[str, Any]],
    ) -> List[Chunk]:
        """Create hierarchical chunks: document → pages → sections"""
        chunks = []

        for page in pages:
            if not page['text'].strip():
                continue

            # Create parent chunk for page
            page_num = page['page_number']
            parent_chunk_create = ChunkCreate(
                document_id=document.id,
                content=page['text'][:self.hierarchy_config.parent_chunk_size],
                chunk_index=page_num - 1,
                metadata={
                    "page_number": page_num,
                    "level": "page",
                    "word_count": page['word_count'],
                    "images_count": page.get('images_count', 0),
                    "has_annotations": page.get('has_annotations', False),
                },
                parent_chunk_id=None,
            )

            parent_chunk = await self._create_chunk(parent_chunk_create)
            chunks.append(parent_chunk)

            # Create child chunks for sections within page
            if len(page['text']) > self.hierarchy_config.parent_chunk_size:
                section_chunks = self._chunk_text(
                    page['text'],
                    self.hierarchy_config.child_chunk_size,
                    self.hierarchy_config.child_overlap,
                )

                for i, section_content in enumerate(section_chunks):
                    section_chunk_create = ChunkCreate(
                        document_id=document.id,
                        content=section_content,
                        chunk_index=i,
                        metadata={
                            "page_number": page_num,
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
