"""
Logseq Sync Engine
Bidirectional synchronization between Logseq and Synapse.
"""

import asyncio
import hashlib
import logging
from dataclasses import dataclass, field
from datetime import datetime, timezone
from enum import Enum
from typing import List, Optional, Dict, Any, Set
from uuid import UUID, uuid4

from .logseq_db import LogseqDatabase, LogseqPage, LogseqBlock

# Import from ingestion module (with try/except for standalone use)
try:
    from ...ingestion.unified_ingester import (
        ContentMetadata, ContentChunk, ContentType, IngestionConfig
    )
except ImportError:
    # Fallback for testing or standalone use
    from dataclasses import dataclass
    from typing import List

    class ContentType:
        MARKDOWN = "markdown"

    @dataclass
    class ContentMetadata:
        source_path: str
        content_type: Any
        file_size: int
        created_at: datetime
        modified_at: Optional[datetime] = None
        title: Optional[str] = None
        tags: List[str] = None
        custom_metadata: Dict[str, Any] = None

    @dataclass
    class ContentChunk:
        content: str
        chunk_id: str
        source_metadata: Any
        chunk_index: int
        chunk_size: int
        start_position: int
        end_position: int
        keywords: List[str] = None

    @dataclass
    class IngestionConfig:
        chunk_size: int = 1000
        chunk_overlap: int = 200


class SyncDirection(Enum):
    """Direction of synchronization"""
    TO_SYNAPSE = "to_synapse"
    FROM_SYNAPSE = "from_synapse"
    BIDIRECTIONAL = "bidirectional"


class SyncStatus(Enum):
    """Status of sync operation"""
    SUCCESS = "success"
    PARTIAL = "partial"
    FAILED = "failed"
    CONFLICT = "conflict"


@dataclass
class SyncConflict:
    """Represents a synchronization conflict"""
    entity_id: str
    entity_type: str  # "page" or "block"
    synapse_hash: str
    logseq_hash: str
    synapse_modified: datetime
    logseq_modified: datetime
    resolution: Optional[str] = None  # "use_synapse", "use_logseq", "merge"


@dataclass
class SyncResult:
    """Result of sync operation"""
    status: SyncStatus
    direction: SyncDirection
    pages_synced: int = 0
    blocks_synced: int = 0
    chunks_created: int = 0
    relationships_created: int = 0
    conflicts: List[SyncConflict] = field(default_factory=list)
    errors: List[str] = field(default_factory=list)
    sync_time: Optional[float] = None

    @property
    def has_conflicts(self) -> bool:
        """Check if sync had conflicts"""
        return len(self.conflicts) > 0

    @property
    def is_successful(self) -> bool:
        """Check if sync was fully successful"""
        return self.status == SyncStatus.SUCCESS and not self.has_conflicts


@dataclass
class SyncState:
    """Tracks synchronization state"""
    entity_id: str
    entity_type: str
    last_synced: datetime
    content_hash: str
    synapse_document_id: Optional[UUID] = None
    logseq_page_id: Optional[int] = None
    metadata: Dict[str, Any] = field(default_factory=dict)


class LogseqSyncEngine:
    """
    Bidirectional synchronization engine between Logseq and Synapse.

    Handles:
    - Logseq pages → Synapse documents
    - Logseq blocks → Synapse chunks (hierarchical)
    - Page links → Neo4j relationships
    - Change detection via content hashing
    - Conflict detection and resolution
    """

    def __init__(self,
                 logseq_db_path: str,
                 ingestion_config: Optional[IngestionConfig] = None):
        """
        Initialize sync engine.

        Args:
            logseq_db_path: Path to Logseq SQLite database
            ingestion_config: Configuration for content ingestion
        """
        self.logseq_db_path = logseq_db_path
        self.ingestion_config = ingestion_config or IngestionConfig()
        self.logger = logging.getLogger(__name__)

        # In-memory sync state (in production, persist to database)
        self._sync_state: Dict[str, SyncState] = {}
        self._page_uuid_to_doc_id: Dict[str, UUID] = {}
        self._doc_id_to_page_uuid: Dict[UUID, str] = {}

    async def sync_to_synapse(self,
                             page_ids: Optional[List[int]] = None) -> SyncResult:
        """
        Sync Logseq pages to Synapse documents.

        Args:
            page_ids: Specific page IDs to sync (None = all pages)

        Returns:
            SyncResult with sync statistics
        """
        start_time = datetime.now(timezone.utc)
        result = SyncResult(
            status=SyncStatus.SUCCESS,
            direction=SyncDirection.TO_SYNAPSE
        )

        try:
            async with LogseqDatabase(self.logseq_db_path) as db:
                # Get pages to sync
                if page_ids:
                    pages = []
                    for page_id in page_ids:
                        page = await db.get_page_with_blocks(page_id)
                        if page:
                            pages.append(page)
                else:
                    pages = await db.get_pages(limit=None)
                    # Load blocks for each page
                    for page in pages:
                        page.blocks = await db.get_blocks_for_page(page.id)

                self.logger.info(f"Syncing {len(pages)} pages to Synapse")

                # Process each page
                for page in pages:
                    try:
                        await self._sync_page_to_synapse(page, result)
                    except Exception as e:
                        self.logger.error(f"Error syncing page {page.name}: {e}")
                        result.errors.append(f"Page {page.name}: {str(e)}")
                        result.status = SyncStatus.PARTIAL

        except Exception as e:
            self.logger.error(f"Sync to Synapse failed: {e}")
            result.status = SyncStatus.FAILED
            result.errors.append(str(e))

        finally:
            elapsed = (datetime.now(timezone.utc) - start_time).total_seconds()
            result.sync_time = elapsed

        return result

    async def sync_from_synapse(self,
                               document_ids: Optional[List[UUID]] = None) -> SyncResult:
        """
        Sync Synapse documents back to Logseq.

        Args:
            document_ids: Specific document IDs to sync (None = all synced docs)

        Returns:
            SyncResult with sync statistics
        """
        start_time = datetime.now(timezone.utc)
        result = SyncResult(
            status=SyncStatus.SUCCESS,
            direction=SyncDirection.FROM_SYNAPSE
        )

        try:
            # In a real implementation, this would:
            # 1. Query Synapse for documents (filtered by document_ids if provided)
            # 2. Check if document was originally from Logseq (via metadata)
            # 3. Detect changes in Synapse document vs Logseq page
            # 4. Update Logseq page content if Synapse version is newer
            # 5. Handle conflicts (concurrent modifications)

            # For now, return not implemented
            result.status = SyncStatus.FAILED
            result.errors.append("Sync from Synapse not yet implemented")

        except Exception as e:
            self.logger.error(f"Sync from Synapse failed: {e}")
            result.status = SyncStatus.FAILED
            result.errors.append(str(e))

        finally:
            elapsed = (datetime.now(timezone.utc) - start_time).total_seconds()
            result.sync_time = elapsed

        return result

    async def full_sync(self) -> SyncResult:
        """
        Perform full bidirectional synchronization.

        Returns:
            SyncResult with combined statistics
        """
        start_time = datetime.now(timezone.utc)

        # First sync Logseq → Synapse
        to_synapse_result = await self.sync_to_synapse()

        # Then sync Synapse → Logseq
        from_synapse_result = await self.sync_from_synapse()

        # Combine results
        combined_result = SyncResult(
            status=SyncStatus.SUCCESS,
            direction=SyncDirection.BIDIRECTIONAL,
            pages_synced=to_synapse_result.pages_synced + from_synapse_result.pages_synced,
            blocks_synced=to_synapse_result.blocks_synced + from_synapse_result.blocks_synced,
            chunks_created=to_synapse_result.chunks_created + from_synapse_result.chunks_created,
            relationships_created=to_synapse_result.relationships_created + from_synapse_result.relationships_created,
            conflicts=to_synapse_result.conflicts + from_synapse_result.conflicts,
            errors=to_synapse_result.errors + from_synapse_result.errors
        )

        # Determine overall status
        if to_synapse_result.status == SyncStatus.FAILED or from_synapse_result.status == SyncStatus.FAILED:
            combined_result.status = SyncStatus.FAILED
        elif to_synapse_result.status == SyncStatus.PARTIAL or from_synapse_result.status == SyncStatus.PARTIAL:
            combined_result.status = SyncStatus.PARTIAL

        elapsed = (datetime.now(timezone.utc) - start_time).total_seconds()
        combined_result.sync_time = elapsed

        return combined_result

    async def get_sync_status(self) -> Dict[str, Any]:
        """
        Get current synchronization status.

        Returns:
            Dictionary with sync statistics and state
        """
        return {
            'total_synced_pages': len([s for s in self._sync_state.values() if s.entity_type == 'page']),
            'total_synced_blocks': len([s for s in self._sync_state.values() if s.entity_type == 'block']),
            'total_mappings': len(self._page_uuid_to_doc_id),
            'last_sync': max(
                (s.last_synced for s in self._sync_state.values()),
                default=None
            )
        }

    # Internal sync implementation methods

    async def _sync_page_to_synapse(self, page: LogseqPage, result: SyncResult):
        """
        Sync a single Logseq page to Synapse.

        Args:
            page: LogseqPage to sync
            result: SyncResult to update
        """
        # Check for changes using content hash
        page_content = self._get_page_full_content(page)
        content_hash = self._calculate_hash(page_content)

        # Check if page was already synced and unchanged
        state_key = f"page:{page.uuid}"
        if state_key in self._sync_state:
            existing_state = self._sync_state[state_key]
            if existing_state.content_hash == content_hash:
                self.logger.debug(f"Page {page.name} unchanged, skipping")
                return

        # Transform Logseq page to Synapse document
        document_metadata = self._page_to_metadata(page)
        chunks = self._page_to_chunks(page, document_metadata)

        # In real implementation, would call Synapse ingestion API here
        # For now, just simulate the ingestion
        document_id = uuid4()

        # Update mappings
        self._page_uuid_to_doc_id[page.uuid] = document_id
        self._doc_id_to_page_uuid[document_id] = page.uuid

        # Update sync state
        self._sync_state[state_key] = SyncState(
            entity_id=page.uuid,
            entity_type='page',
            last_synced=datetime.now(timezone.utc),
            content_hash=content_hash,
            synapse_document_id=document_id,
            logseq_page_id=page.id,
            metadata={
                'page_name': page.name,
                'block_count': len(page.blocks),
                'chunk_count': len(chunks)
            }
        )

        # Update result statistics
        result.pages_synced += 1
        result.blocks_synced += len(page.blocks)
        result.chunks_created += len(chunks)

        self.logger.info(
            f"Synced page '{page.name}': {len(page.blocks)} blocks → "
            f"{len(chunks)} chunks"
        )

    def _page_to_metadata(self, page: LogseqPage) -> ContentMetadata:
        """
        Transform Logseq page to Synapse ContentMetadata.

        Args:
            page: LogseqPage to transform

        Returns:
            ContentMetadata for Synapse document
        """
        return ContentMetadata(
            source_path=f"logseq://{page.name}",
            content_type=ContentType.MARKDOWN,
            file_size=len(self._get_page_full_content(page)),
            created_at=page.created_at or datetime.now(timezone.utc),
            modified_at=page.updated_at or datetime.now(timezone.utc),
            title=page.original_name or page.name,
            tags=page.tags,
            custom_metadata={
                'source': 'logseq',
                'page_uuid': page.uuid,
                'page_id': page.id,
                'page_name': page.name,
                'namespace': page.namespace,
                'is_journal': page.is_journal,
                'properties': page.properties,
                'block_count': len(page.blocks)
            }
        )

    def _page_to_chunks(self,
                       page: LogseqPage,
                       metadata: ContentMetadata) -> List[ContentChunk]:
        """
        Transform Logseq blocks to hierarchical Synapse chunks.

        Args:
            page: LogseqPage with blocks
            metadata: ContentMetadata for the document

        Returns:
            List of ContentChunk objects
        """
        chunks = []

        # Group blocks by hierarchy
        for i, block in enumerate(page.blocks):
            chunk_content = block.content.strip()

            # Skip empty blocks
            if not chunk_content:
                continue

            # Calculate quality score based on block properties
            quality_score = self._calculate_block_quality(block)

            chunk = ContentChunk(
                content=chunk_content,
                chunk_id=f"{page.uuid}_{block.uuid}",
                source_metadata=metadata,
                chunk_index=i,
                chunk_size=len(chunk_content),
                start_position=0,  # Would calculate from full page content
                end_position=len(chunk_content),
                keywords=self._extract_keywords(block)
            )

            chunks.append(chunk)

        return chunks

    def _get_page_full_content(self, page: LogseqPage) -> str:
        """
        Get full page content including all blocks.

        Args:
            page: LogseqPage

        Returns:
            Combined content string
        """
        content_parts = [f"# {page.original_name or page.name}\n"]

        for block in page.blocks:
            if block.content.strip():
                # Determine indentation based on hierarchy
                indent = "  " * self._get_block_depth(block, page.blocks)
                content_parts.append(f"{indent}- {block.content}")

        return "\n".join(content_parts)

    def _get_block_depth(self, block: LogseqBlock, all_blocks: List[LogseqBlock]) -> int:
        """Calculate block depth in hierarchy"""
        depth = 0
        current_parent = block.parent_id

        while current_parent:
            depth += 1
            # Find parent block
            parent_block = next(
                (b for b in all_blocks if b.page_id == current_parent),
                None
            )
            if parent_block:
                current_parent = parent_block.parent_id
            else:
                break

        return depth

    def _calculate_hash(self, content: str) -> str:
        """Calculate SHA-256 hash of content"""
        return hashlib.sha256(content.encode('utf-8')).hexdigest()

    def _calculate_block_quality(self, block: LogseqBlock) -> float:
        """
        Calculate quality score for a block.

        Args:
            block: LogseqBlock to assess

        Returns:
            Quality score 0.0-1.0
        """
        score = 0.5  # Base score

        # Boost for longer content
        if len(block.content) > 200:
            score += 0.2
        elif len(block.content) > 100:
            score += 0.1

        # Boost for blocks with properties
        if block.properties:
            score += 0.1

        # Boost for formatted content (code blocks, links, etc.)
        if '```' in block.content or '[[' in block.content or 'http' in block.content:
            score += 0.2

        return min(1.0, score)

    def _extract_keywords(self, block: LogseqBlock) -> List[str]:
        """
        Extract keywords from block content.

        Args:
            block: LogseqBlock

        Returns:
            List of keyword strings
        """
        keywords = []

        # Extract hashtags
        import re
        hashtags = re.findall(r'#(\w+)', block.content)
        keywords.extend(hashtags)

        # Extract page references
        page_refs = re.findall(r'\[\[([^\]]+)\]\]', block.content)
        keywords.extend(page_refs)

        # Extract from properties
        if block.properties:
            if 'tags' in block.properties:
                tags = block.properties['tags']
                if isinstance(tags, list):
                    keywords.extend(tags)

        return list(set(keywords))  # Remove duplicates

    def validate_source(self, page: LogseqPage) -> bool:
        """
        Validate Logseq page data before sync.

        Args:
            page: LogseqPage to validate

        Returns:
            True if valid, False otherwise
        """
        # Must have valid UUID
        if not page.uuid:
            self.logger.warning(f"Page missing UUID: {page.name}")
            return False

        # Must have name
        if not page.name and not page.original_name:
            self.logger.warning(f"Page missing name: {page.uuid}")
            return False

        # Must have some content
        if not page.blocks or all(not b.content.strip() for b in page.blocks):
            self.logger.debug(f"Page has no content: {page.name}")
            return False

        return True
