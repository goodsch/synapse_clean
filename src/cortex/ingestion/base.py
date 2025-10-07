"""
Base Ingester - Multi-Source Document Ingestion

Extends IngestionManager with advanced features:
- Source-specific validation and ingestion
- Hierarchical chunking (parent/child chunks)
- Quality scoring with QualityMetrics
- Metadata enrichment from SourceConfig
"""

import logging
import hashlib
from abc import ABC, abstractmethod
from typing import Dict, Any, Optional, List, Tuple
from uuid import UUID, uuid4
from datetime import datetime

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
    SourceConfig,
    QualityMetrics,
    get_source_config,
    calculate_quality_score,
    build_hierarchical_path,
)
from src.cortex.services.ingestion import IngestionManager

logger = logging.getLogger(__name__)


class ChunkHierarchy:
    """Represents hierarchical chunk structure"""

    def __init__(
        self,
        parent_chunk_size: int = 1024,
        child_chunk_size: int = 256,
        parent_overlap: int = 50,
        child_overlap: int = 25,
    ):
        """
        Initialize chunk hierarchy configuration.

        Args:
            parent_chunk_size: Parent chunk size in tokens
            child_chunk_size: Child chunk size in tokens
            parent_overlap: Overlap between parent chunks in tokens
            child_overlap: Overlap between child chunks in tokens
        """
        self.parent_chunk_size = parent_chunk_size
        self.child_chunk_size = child_chunk_size
        self.parent_overlap = parent_overlap
        self.child_overlap = child_overlap


class BaseIngester(IngestionManager, ABC):
    """
    Base class for multi-source document ingestion.

    Extends IngestionManager with:
    - Source-specific validation and processing
    - Hierarchical chunking (parent/child structure)
    - Quality assessment using QualityMetrics
    - Metadata enrichment from SourceConfig

    Subclasses must implement:
    - validate_source: Source-specific validation logic
    - ingest: Source-specific ingestion logic
    """

    def __init__(
        self,
        chunk_size: int = 512,
        chunk_overlap: int = 50,
        max_file_size: int = 50 * 1024 * 1024,
        enable_hierarchical_chunking: bool = True,
        hierarchy_config: Optional[ChunkHierarchy] = None,
    ):
        """
        Initialize base ingester.

        Args:
            chunk_size: Target chunk size in tokens (for backward compatibility)
            chunk_overlap: Overlap between chunks in tokens
            max_file_size: Maximum file size in bytes
            enable_hierarchical_chunking: Enable parent/child chunk hierarchy
            hierarchy_config: Hierarchical chunking configuration
        """
        super().__init__(chunk_size, chunk_overlap, max_file_size)

        self.enable_hierarchical_chunking = enable_hierarchical_chunking
        self.hierarchy_config = hierarchy_config or ChunkHierarchy()

    @abstractmethod
    async def validate_source(
        self,
        source: IngestionSource,
        data: Dict[str, Any]
    ) -> bool:
        """
        Validate source-specific data before ingestion.

        Args:
            source: Ingestion source type
            data: Source-specific data to validate

        Returns:
            True if validation passes, False otherwise

        Raises:
            ValueError: If validation fails with specific error message
        """
        pass

    @abstractmethod
    async def ingest(
        self,
        source: IngestionSource,
        data: Dict[str, Any],
    ) -> Document:
        """
        Ingest document from specific source.

        Args:
            source: Ingestion source type
            data: Source-specific ingestion data

        Returns:
            Created Document object

        Raises:
            ValueError: If ingestion fails
        """
        pass

    async def validate_with_config(
        self,
        source: IngestionSource,
        data: Dict[str, Any],
    ) -> Tuple[bool, Optional[str]]:
        """
        Validate data against source configuration.

        Args:
            source: Ingestion source type
            data: Data to validate

        Returns:
            Tuple of (is_valid, error_message)
        """
        try:
            # Get source configuration
            config = get_source_config(source.value)

            # Check if source is enabled
            if not config.enabled:
                return False, f"Source {source.value} is disabled"

            # Validate required fields
            metadata_schema = config.metadata_schema
            missing_fields = []

            for field in metadata_schema.required_fields:
                if field not in data:
                    missing_fields.append(field)

            if missing_fields:
                return False, f"Missing required fields: {', '.join(missing_fields)}"

            # Call source-specific validation
            await self.validate_source(source, data)

            return True, None

        except Exception as e:
            logger.error(f"Validation failed for source {source.value}: {e}")
            return False, str(e)

    async def calculate_document_quality(
        self,
        content: str,
        metadata: Dict[str, Any],
        source: IngestionSource,
    ) -> float:
        """
        Calculate quality score for document.

        Args:
            content: Document content
            metadata: Document metadata
            source: Ingestion source

        Returns:
            Quality score (0-1)
        """
        # Calculate content metrics
        content_length = len(content)
        has_metadata = bool(metadata and len(metadata) > 0)

        # Check for structural elements (headings, lists, etc.)
        has_structure = any([
            '\n#' in content,  # Markdown headings
            '\n-' in content,  # Markdown lists
            '<h' in content.lower(),  # HTML headings
            '\n\n' in content,  # Paragraphs
        ])

        # Calculate base quality score
        quality_score = calculate_quality_score(
            content_length=content_length,
            has_metadata=has_metadata,
            has_structure=has_structure,
        )

        # Get source config and check against threshold
        config = get_source_config(source.value)

        logger.info(
            f"Quality score for {source.value}: {quality_score:.3f} "
            f"(threshold: {config.quality_threshold})"
        )

        return quality_score

    async def enrich_metadata(
        self,
        source: IngestionSource,
        base_metadata: Dict[str, Any],
        content: str,
    ) -> Dict[str, Any]:
        """
        Enrich metadata with source-specific fields.

        Args:
            source: Ingestion source
            base_metadata: Base metadata dictionary
            content: Document content

        Returns:
            Enriched metadata dictionary
        """
        config = get_source_config(source.value)
        enriched = base_metadata.copy()

        # Add source information
        enriched["ingestion_source"] = source.value
        enriched["ingested_at"] = datetime.utcnow().isoformat()

        # Add quality metrics
        quality_score = await self.calculate_document_quality(
            content=content,
            metadata=base_metadata,
            source=source,
        )
        enriched["quality_score"] = quality_score

        # Add hierarchy path if enabled
        if config.enable_hierarchy:
            category = base_metadata.get("category")
            subcategories = base_metadata.get("subcategories", [])

            hierarchy_path = build_hierarchical_path(
                source=source,
                category=category,
                subcategories=subcategories,
                config=config.hierarchy_config,
            )
            enriched["hierarchy_path"] = hierarchy_path

        # Add custom fields from config
        for field_name, field_type in config.metadata_schema.custom_fields.items():
            if field_name not in enriched:
                enriched[field_name] = None

        # Add content hash for deduplication
        content_hash = hashlib.sha256(content.encode()).hexdigest()
        enriched["content_hash"] = content_hash

        # Add word count
        word_count = len(content.split())
        enriched["word_count"] = word_count

        return enriched

    async def create_hierarchical_chunks(
        self,
        document: Document,
    ) -> List[Chunk]:
        """
        Create hierarchical parent/child chunks.

        Parent chunks: 1024 tokens, 50 token overlap
        Child chunks: 256 tokens, 25 token overlap within parent

        Args:
            document: Document to chunk

        Returns:
            List of created Chunk objects (parents + children)
        """
        if not self.enable_hierarchical_chunking:
            # Fall back to standard chunking
            return await self.chunk_document(document)

        content = document.content
        words = content.split()
        all_chunks = []

        # Create parent chunks
        parent_index = 0
        parent_start = 0

        while parent_start < len(words):
            # Get parent chunk words
            parent_end = min(
                parent_start + self.hierarchy_config.parent_chunk_size,
                len(words)
            )
            parent_words = words[parent_start:parent_end]
            parent_text = ' '.join(parent_words)

            # Calculate character positions
            parent_start_char = content.find(parent_words[0], parent_start) if parent_words else 0
            parent_end_char = parent_start_char + len(parent_text)

            # Create parent chunk
            parent_chunk = await self._create_chunk(ChunkCreate(
                document_id=document.id,
                content=parent_text,
                chunk_index=parent_index,
                token_count=len(parent_words),
                start_char=max(0, parent_start_char),
                end_char=min(len(content), parent_end_char),
                metadata={
                    "document_title": document.title,
                    "chunk_method": "hierarchical",
                    "level": "parent",
                    "parent_id": None,
                },
            ))
            all_chunks.append(parent_chunk)

            # Create child chunks within parent
            child_start = 0
            child_index = 0

            while child_start < len(parent_words):
                child_end = min(
                    child_start + self.hierarchy_config.child_chunk_size,
                    len(parent_words)
                )
                child_words = parent_words[child_start:child_end]
                child_text = ' '.join(child_words)

                # Calculate character positions within parent
                child_start_char = parent_text.find(child_words[0], child_start) if child_words else 0
                child_end_char = child_start_char + len(child_text)

                # Create child chunk
                child_chunk = await self._create_chunk(ChunkCreate(
                    document_id=document.id,
                    content=child_text,
                    chunk_index=parent_index * 1000 + child_index,  # Unique indexing
                    token_count=len(child_words),
                    start_char=max(0, parent_start_char + child_start_char),
                    end_char=min(len(content), parent_start_char + child_end_char),
                    metadata={
                        "document_title": document.title,
                        "chunk_method": "hierarchical",
                        "level": "child",
                        "parent_id": str(parent_chunk.id),
                        "parent_index": parent_index,
                        "child_index": child_index,
                    },
                ))
                all_chunks.append(child_chunk)

                child_index += 1
                child_start += (
                    self.hierarchy_config.child_chunk_size -
                    self.hierarchy_config.child_overlap
                )

            parent_index += 1
            parent_start += (
                self.hierarchy_config.parent_chunk_size -
                self.hierarchy_config.parent_overlap
            )

        # Update document chunk count
        await self._update_document_chunk_count(document.id, len(all_chunks))

        logger.info(
            f"Created {len(all_chunks)} hierarchical chunks for document {document.id} "
            f"({sum(1 for c in all_chunks if c.metadata.get('level') == 'parent')} parents, "
            f"{sum(1 for c in all_chunks if c.metadata.get('level') == 'child')} children)"
        )

        return all_chunks

    async def ingest_with_validation(
        self,
        source: IngestionSource,
        data: Dict[str, Any],
    ) -> Document:
        """
        Ingest document with validation and quality checks.

        Args:
            source: Ingestion source
            data: Source-specific data

        Returns:
            Created Document object

        Raises:
            ValueError: If validation or quality checks fail
        """
        # Validate source data
        is_valid, error_msg = await self.validate_with_config(source, data)
        if not is_valid:
            raise ValueError(f"Validation failed: {error_msg}")

        # Perform source-specific ingestion
        document = await self.ingest(source, data)

        # Check quality threshold
        quality_score = document.metadata.get("quality_score", 0.0)
        config = get_source_config(source.value)

        if quality_score < config.quality_threshold:
            logger.warning(
                f"Document {document.id} quality ({quality_score:.3f}) below "
                f"threshold ({config.quality_threshold})"
            )

        # Create hierarchical chunks
        chunks = await self.create_hierarchical_chunks(document)

        logger.info(
            f"Successfully ingested document {document.id} from {source.value} "
            f"with {len(chunks)} chunks (quality: {quality_score:.3f})"
        )

        return document

    async def batch_ingest(
        self,
        source: IngestionSource,
        data_batch: List[Dict[str, Any]],
    ) -> List[Document]:
        """
        Ingest multiple documents from same source.

        Args:
            source: Ingestion source
            data_batch: List of source-specific data dictionaries

        Returns:
            List of created Document objects
        """
        documents = []
        errors = []

        for idx, data in enumerate(data_batch):
            try:
                document = await self.ingest_with_validation(source, data)
                documents.append(document)
            except Exception as e:
                logger.error(f"Failed to ingest batch item {idx}: {e}")
                errors.append({"index": idx, "error": str(e)})

        logger.info(
            f"Batch ingestion complete: {len(documents)} succeeded, "
            f"{len(errors)} failed"
        )

        if errors:
            logger.warning(f"Batch errors: {errors}")

        return documents
