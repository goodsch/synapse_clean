"""
KarakeepIngester - Multi-format bookmark ingestion

Extends BaseIngester to handle Karakeep bookmark ingestion with:
- Multi-format content (web links, PDFs, images)
- Asset handling (screenshots, OCR text)
- Tag-based categorization
- AI-generated summaries
- Hierarchical chunking
- Quality scoring
"""

import logging
import hashlib
from typing import Dict, Any, Optional, List
from datetime import datetime
from uuid import uuid4

# Local imports
from src.cortex.models.content import (
    Document,
    DocumentCreate,
    SourceType,
)
from src.cortex.core.ingestion_sources import (
    IngestionSource,
    get_source_config,
)
from src.cortex.ingestion.base import BaseIngester
from src.cortex.integrations.karakeep import (
    KarakeepBookmark,
    BookmarkType,
    KarakeepClient,
)

logger = logging.getLogger(__name__)


class KarakeepIngester(BaseIngester):
    """
    Karakeep bookmark ingester for multi-format content.

    Handles:
    - Link bookmarks (web pages with HTML content)
    - Text bookmarks (plain text notes)
    - Asset bookmarks (PDFs, images with OCR)
    - Screenshots and visual content
    - AI-generated summaries and tags
    - Hierarchical tag-based organization
    """

    def __init__(
        self,
        karakeep_client: Optional[KarakeepClient] = None,
        chunk_size: int = 512,
        chunk_overlap: int = 50,
        max_file_size: int = 50 * 1024 * 1024,
        enable_hierarchical_chunking: bool = True,
        enable_ocr: bool = True,
        **kwargs
    ):
        """
        Initialize Karakeep ingester.

        Args:
            karakeep_client: Optional KarakeepClient instance
            chunk_size: Target chunk size in tokens
            chunk_overlap: Overlap between chunks
            max_file_size: Maximum file size in bytes
            enable_hierarchical_chunking: Enable parent/child chunks
            enable_ocr: Enable OCR text extraction from images
            **kwargs: Additional arguments for BaseIngester
        """
        super().__init__(
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap,
            max_file_size=max_file_size,
            enable_hierarchical_chunking=enable_hierarchical_chunking,
            **kwargs
        )

        self.karakeep_client = karakeep_client
        self.enable_ocr = enable_ocr

    async def validate_source(
        self,
        source: IngestionSource,
        data: Dict[str, Any]
    ) -> bool:
        """
        Validate Karakeep bookmark data.

        Args:
            source: Must be IngestionSource.KARAKEEP
            data: Karakeep bookmark data

        Returns:
            True if validation passes

        Raises:
            ValueError: If validation fails
        """
        # Verify source type
        if source != IngestionSource.KARAKEEP:
            raise ValueError(f"Expected KARAKEEP source, got {source.value}")

        # Check required fields
        if "bookmark_id" not in data:
            raise ValueError("Missing required field: bookmark_id")

        if "title" not in data and "content" not in data:
            raise ValueError("Bookmark must have either title or content")

        # Validate bookmark type
        bookmark_type = data.get("bookmark_type")
        if bookmark_type:
            valid_types = [bt.value for bt in BookmarkType]
            if bookmark_type not in valid_types:
                raise ValueError(
                    f"Invalid bookmark_type: {bookmark_type}. "
                    f"Must be one of: {', '.join(valid_types)}"
                )

        # Validate content availability
        content = data.get("content")
        if not content or len(str(content).strip()) < 10:
            # Check if we have summary or note as fallback
            summary = data.get("summary")
            note = data.get("note")

            if not summary and not note:
                raise ValueError(
                    "Bookmark has insufficient content. "
                    "Need at least 10 characters in content, summary, or note"
                )

        # Warn about archived bookmarks
        if data.get("archived"):
            logger.warning(
                f"Ingesting archived bookmark {data.get('bookmark_id')}"
            )

        return True

    async def ingest(
        self,
        source: IngestionSource,
        data: Dict[str, Any],
    ) -> Document:
        """
        Ingest Karakeep bookmark into document system.

        Args:
            source: IngestionSource.KARAKEEP
            data: Bookmark data dictionary

        Returns:
            Created Document object

        Raises:
            ValueError: If ingestion fails
        """
        logger.info(f"Ingesting Karakeep bookmark: {data.get('bookmark_id')}")

        # Extract bookmark metadata
        bookmark_id = data["bookmark_id"]
        bookmark_type = data.get("bookmark_type", "unknown")
        title = data.get("title") or f"Karakeep Bookmark {bookmark_id}"

        # Build content from multiple sources
        content_parts = []

        # Add main content
        main_content = data.get("content")
        if main_content and isinstance(main_content, str):
            content_parts.append(main_content)

        # Add AI summary if available
        summary = data.get("summary")
        if summary:
            content_parts.append(f"\n\n## AI Summary\n{summary}")

        # Add personal note if available
        note = data.get("note")
        if note:
            content_parts.append(f"\n\n## Personal Notes\n{note}")

        # Add OCR text from assets if available
        ocr_text = data.get("ocr_text")
        if ocr_text:
            content_parts.append(f"\n\n## Extracted Text (OCR)\n{ocr_text}")

        # Combine all content
        full_content = "\n".join(content_parts).strip()

        if not full_content:
            raise ValueError(
                f"Failed to extract content from bookmark {bookmark_id}"
            )

        # Determine source type based on bookmark type
        source_type = self._map_bookmark_type_to_source(bookmark_type)

        # Build source URI
        source_uri = data.get("url") or f"karakeep://bookmark/{bookmark_id}"

        # Prepare base metadata
        base_metadata = {
            "bookmark_id": bookmark_id,
            "bookmark_type": bookmark_type,
            "favourited": data.get("favourited", False),
            "archived": data.get("archived", False),
            "created_at": data.get("created_at"),
            "modified_at": data.get("modified_at"),
        }

        # Add tags
        tags = data.get("tags", [])
        ai_tags = data.get("ai_tags", [])
        human_tags = data.get("human_tags", [])

        if tags:
            base_metadata["tags"] = tags
        if ai_tags:
            base_metadata["ai_tags"] = ai_tags
        if human_tags:
            base_metadata["human_tags"] = human_tags

        # Add status fields
        if "tagging_status" in data:
            base_metadata["tagging_status"] = data["tagging_status"]
        if "summarization_status" in data:
            base_metadata["summarization_status"] = data["summarization_status"]

        # Add asset information
        assets = data.get("assets", [])
        if assets:
            base_metadata["has_assets"] = True
            base_metadata["asset_count"] = len(assets)
            base_metadata["assets"] = assets

        # Add screenshot if available
        if "screenshot_url" in data:
            base_metadata["screenshot_url"] = data["screenshot_url"]

        # Build category from tags for hierarchical organization
        category = self._build_category_from_tags(tags, ai_tags, human_tags)
        if category:
            base_metadata["category"] = category

        # Enrich metadata with source-specific fields
        enriched_metadata = await self.enrich_metadata(
            source=source,
            base_metadata=base_metadata,
            content=full_content,
        )

        # Create document
        document = await self._create_document(DocumentCreate(
            title=title,
            content=full_content,
            source_type=source_type,
            source_uri=source_uri,
            metadata=enriched_metadata,
        ))

        logger.info(
            f"Successfully ingested Karakeep bookmark {bookmark_id} "
            f"as document {document.id}"
        )

        return document

    def _map_bookmark_type_to_source(self, bookmark_type: str) -> SourceType:
        """
        Map Karakeep bookmark type to SourceType.

        Args:
            bookmark_type: Karakeep bookmark type

        Returns:
            Appropriate SourceType enum value
        """
        mapping = {
            "link": SourceType.WEB,
            "text": SourceType.TEXT,
            "asset": SourceType.FILE,
        }

        return mapping.get(bookmark_type, SourceType.API)

    def _build_category_from_tags(
        self,
        all_tags: List[str],
        ai_tags: List[str],
        human_tags: List[str]
    ) -> Optional[str]:
        """
        Build hierarchical category from tags.

        Prioritizes human tags over AI tags for categorization.

        Args:
            all_tags: All tag names
            ai_tags: AI-generated tags
            human_tags: Human-attached tags

        Returns:
            Category string or None
        """
        # Prioritize human tags
        priority_tags = human_tags if human_tags else ai_tags

        if not priority_tags:
            priority_tags = all_tags

        if not priority_tags:
            return None

        # Use first tag as primary category
        # Could be enhanced with tag hierarchies or frequency analysis
        return priority_tags[0] if priority_tags else None

    async def ingest_bookmark(
        self,
        bookmark: KarakeepBookmark,
    ) -> Document:
        """
        Ingest KarakeepBookmark object directly.

        Convenience method that converts bookmark to data dict.

        Args:
            bookmark: KarakeepBookmark instance

        Returns:
            Created Document object
        """
        # Convert bookmark to data dictionary
        data = {
            "bookmark_id": bookmark.id,
            "bookmark_type": bookmark.bookmark_type.value,
            "title": bookmark.title,
            "content": bookmark.text_content,
            "url": bookmark.url,
            "note": bookmark.note,
            "summary": bookmark.summary,
            "favourited": bookmark.favourited,
            "archived": bookmark.archived,
            "tags": bookmark.all_tag_names,
            "ai_tags": bookmark.ai_tags,
            "human_tags": bookmark.human_tags,
            "assets": bookmark.assets,
            "tagging_status": bookmark.tagging_status,
            "summarization_status": bookmark.summarization_status,
            "created_at": bookmark.created_at.isoformat() if bookmark.created_at else None,
            "modified_at": bookmark.modified_at.isoformat() if bookmark.modified_at else None,
        }

        return await self.ingest_with_validation(
            source=IngestionSource.KARAKEEP,
            data=data
        )

    async def batch_ingest_bookmarks(
        self,
        bookmarks: List[KarakeepBookmark],
    ) -> List[Document]:
        """
        Batch ingest multiple Karakeep bookmarks.

        Args:
            bookmarks: List of KarakeepBookmark objects

        Returns:
            List of created Document objects
        """
        logger.info(f"Batch ingesting {len(bookmarks)} Karakeep bookmarks")

        # Convert bookmarks to data dicts
        data_batch = []
        for bookmark in bookmarks:
            data = {
                "bookmark_id": bookmark.id,
                "bookmark_type": bookmark.bookmark_type.value,
                "title": bookmark.title,
                "content": bookmark.text_content,
                "url": bookmark.url,
                "note": bookmark.note,
                "summary": bookmark.summary,
                "favourited": bookmark.favourited,
                "archived": bookmark.archived,
                "tags": bookmark.all_tag_names,
                "ai_tags": bookmark.ai_tags,
                "human_tags": bookmark.human_tags,
                "assets": bookmark.assets,
                "tagging_status": bookmark.tagging_status,
                "summarization_status": bookmark.summarization_status,
                "created_at": bookmark.created_at.isoformat() if bookmark.created_at else None,
                "modified_at": bookmark.modified_at.isoformat() if bookmark.modified_at else None,
            }
            data_batch.append(data)

        # Use parent batch_ingest method
        return await self.batch_ingest(
            source=IngestionSource.KARAKEEP,
            data_batch=data_batch
        )

    async def sync_favourites(
        self,
        limit: int = 50,
        min_content_length: int = 200,
    ) -> List[Document]:
        """
        Sync favorite bookmarks from Karakeep.

        Convenience method to fetch and ingest favorite bookmarks.

        Args:
            limit: Maximum number of bookmarks to sync
            min_content_length: Minimum content length filter

        Returns:
            List of created Document objects

        Raises:
            RuntimeError: If Karakeep client not configured
        """
        if not self.karakeep_client:
            raise RuntimeError(
                "Karakeep client not configured. "
                "Pass KarakeepClient to constructor or use ingest() method."
            )

        logger.info(
            f"Syncing up to {limit} favorite bookmarks "
            f"with min length {min_content_length}"
        )

        # Fetch bookmarks
        async with self.karakeep_client as client:
            from integrations.karakeep import BookmarkSelectionCriteria

            criteria = BookmarkSelectionCriteria(
                favourited_only=True,
                limit=limit,
                min_content_length=min_content_length,
                quality_threshold=0.5,
            )

            bookmarks = await client.get_bookmarks_by_criteria(criteria)

        logger.info(f"Found {len(bookmarks)} bookmarks matching criteria")

        # Batch ingest
        return await self.batch_ingest_bookmarks(bookmarks)

    async def sync_by_tag(
        self,
        tag_name: str,
        limit: int = 50,
    ) -> List[Document]:
        """
        Sync bookmarks with specific tag from Karakeep.

        Args:
            tag_name: Tag name to filter by
            limit: Maximum number of bookmarks

        Returns:
            List of created Document objects

        Raises:
            RuntimeError: If Karakeep client not configured
        """
        if not self.karakeep_client:
            raise RuntimeError(
                "Karakeep client not configured. "
                "Pass KarakeepClient to constructor or use ingest() method."
            )

        logger.info(f"Syncing bookmarks with tag '{tag_name}'")

        async with self.karakeep_client as client:
            from integrations.karakeep import BookmarkSelectionCriteria

            criteria = BookmarkSelectionCriteria(
                tags=[tag_name],
                limit=limit,
                min_content_length=100,
            )

            bookmarks = await client.get_bookmarks_by_criteria(criteria)

        logger.info(f"Found {len(bookmarks)} bookmarks with tag '{tag_name}'")

        return await self.batch_ingest_bookmarks(bookmarks)
