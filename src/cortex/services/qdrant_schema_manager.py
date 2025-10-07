"""
Qdrant Schema Manager

Manages Qdrant collection schemas, migrations, and metadata updates
for multi-source document ingestion.
"""

import logging
from typing import Dict, Any, List, Optional, Set
from datetime import datetime
import json

from qdrant_client import AsyncQdrantClient
from qdrant_client.models import (
    Distance,
    VectorParams,
    PayloadSchemaType,
    CreateCollection,
    UpdateCollection,
    PointStruct,
    Filter,
    FieldCondition,
    MatchValue,
)
from qdrant_client.http.exceptions import UnexpectedResponse

from src.cortex.core.ingestion_sources import IngestionSource

logger = logging.getLogger(__name__)


class QdrantSchemaManager:
    """
    Manages Qdrant collection schemas and migrations.

    Handles:
    - Schema validation and updates
    - Metadata field management
    - Collection backups and rollbacks
    - Index creation for new fields
    """

    # Standard metadata fields for all collections
    STANDARD_METADATA_FIELDS = {
        "source_type": PayloadSchemaType.KEYWORD,
        "quality_score": PayloadSchemaType.FLOAT,
        "hierarchical_path": PayloadSchemaType.KEYWORD,
        "ingestion_source": PayloadSchemaType.KEYWORD,
        "created_at": PayloadSchemaType.DATETIME,
        "updated_at": PayloadSchemaType.DATETIME,
    }

    # Collection-specific metadata fields
    COLLECTION_SPECIFIC_FIELDS = {
        "documents": {
            "title": PayloadSchemaType.TEXT,
            "author": PayloadSchemaType.KEYWORD,
            "content_type": PayloadSchemaType.KEYWORD,
            "word_count": PayloadSchemaType.INTEGER,
        },
        "chunks": {
            "document_id": PayloadSchemaType.KEYWORD,
            "chunk_index": PayloadSchemaType.INTEGER,
            "chunk_size": PayloadSchemaType.INTEGER,
        },
        "concepts": {
            "concept_type": PayloadSchemaType.KEYWORD,
            "confidence": PayloadSchemaType.FLOAT,
            "layer": PayloadSchemaType.INTEGER,
        },
        "relationships": {
            "relationship_type": PayloadSchemaType.KEYWORD,
            "source_id": PayloadSchemaType.KEYWORD,
            "target_id": PayloadSchemaType.KEYWORD,
            "strength": PayloadSchemaType.FLOAT,
        }
    }

    def __init__(self, client: AsyncQdrantClient):
        """
        Initialize schema manager.

        Args:
            client: Async Qdrant client instance
        """
        self.client = client

    async def get_collection_info(self, collection_name: str) -> Optional[Dict[str, Any]]:
        """
        Get detailed information about a collection.

        Args:
            collection_name: Name of the collection

        Returns:
            Collection info dict or None if not found
        """
        try:
            info = await self.client.get_collection(collection_name)
            return {
                "name": collection_name,
                "vectors_count": info.points_count,
                "indexed_vectors_count": info.indexed_vectors_count,
                "payload_schema": info.payload_schema or {},
                "optimizer_status": info.optimizer_status,
            }
        except UnexpectedResponse as e:
            if "Not found" in str(e):
                return None
            raise
        except Exception as e:
            logger.error(f"Error getting collection info: {e}")
            return None

    async def list_collections(self) -> List[str]:
        """
        List all available collections.

        Returns:
            List of collection names
        """
        try:
            collections = await self.client.get_collections()
            return [col.name for col in collections.collections]
        except Exception as e:
            logger.error(f"Error listing collections: {e}")
            return []

    async def validate_schema(self, collection_name: str) -> Dict[str, Any]:
        """
        Validate collection schema against required fields.

        Args:
            collection_name: Name of collection to validate

        Returns:
            Validation results with missing and present fields
        """
        info = await self.get_collection_info(collection_name)
        if not info:
            return {
                "valid": False,
                "error": f"Collection '{collection_name}' not found"
            }

        current_schema = info.get("payload_schema", {})
        required_fields = set(self.STANDARD_METADATA_FIELDS.keys())

        # Add collection-specific fields
        if collection_name in self.COLLECTION_SPECIFIC_FIELDS:
            required_fields.update(self.COLLECTION_SPECIFIC_FIELDS[collection_name].keys())

        present_fields = set(current_schema.keys())
        missing_fields = required_fields - present_fields
        extra_fields = present_fields - required_fields

        return {
            "valid": len(missing_fields) == 0,
            "collection": collection_name,
            "missing_fields": list(missing_fields),
            "present_fields": list(present_fields),
            "extra_fields": list(extra_fields),
            "total_points": info.get("vectors_count", 0)
        }

    async def add_metadata_fields(
        self,
        collection_name: str,
        fields: Optional[Dict[str, PayloadSchemaType]] = None
    ) -> bool:
        """
        Add metadata fields to collection schema.

        Args:
            collection_name: Name of collection to update
            fields: Optional custom fields to add (uses standard if None)

        Returns:
            True if successful, False otherwise
        """
        if fields is None:
            # Use standard metadata fields
            fields = self.STANDARD_METADATA_FIELDS.copy()

            # Add collection-specific fields
            if collection_name in self.COLLECTION_SPECIFIC_FIELDS:
                fields.update(self.COLLECTION_SPECIFIC_FIELDS[collection_name])

        try:
            # Create payload indexes for each field
            for field_name, field_type in fields.items():
                try:
                    await self.client.create_payload_index(
                        collection_name=collection_name,
                        field_name=field_name,
                        field_schema=field_type
                    )
                    logger.info(f"Added index for field '{field_name}' in '{collection_name}'")
                except Exception as e:
                    # Index might already exist, log warning but continue
                    logger.warning(f"Could not add index for '{field_name}': {e}")

            return True

        except Exception as e:
            logger.error(f"Error adding metadata fields to '{collection_name}': {e}")
            return False

    async def update_point_metadata(
        self,
        collection_name: str,
        point_id: str,
        metadata: Dict[str, Any]
    ) -> bool:
        """
        Update metadata for a specific point.

        Args:
            collection_name: Name of collection
            point_id: ID of point to update
            metadata: Metadata to set/update

        Returns:
            True if successful, False otherwise
        """
        try:
            # Add timestamp
            metadata["updated_at"] = datetime.utcnow().isoformat()

            await self.client.set_payload(
                collection_name=collection_name,
                payload=metadata,
                points=[point_id]
            )
            return True

        except Exception as e:
            logger.error(f"Error updating point metadata: {e}")
            return False

    async def bulk_update_metadata(
        self,
        collection_name: str,
        updates: Dict[str, Dict[str, Any]]
    ) -> Dict[str, Any]:
        """
        Bulk update metadata for multiple points.

        Args:
            collection_name: Name of collection
            updates: Dict mapping point_id to metadata updates

        Returns:
            Results summary with success/failure counts
        """
        results = {
            "total": len(updates),
            "successful": 0,
            "failed": 0,
            "errors": []
        }

        for point_id, metadata in updates.items():
            try:
                success = await self.update_point_metadata(
                    collection_name, point_id, metadata
                )
                if success:
                    results["successful"] += 1
                else:
                    results["failed"] += 1
                    results["errors"].append(f"Failed to update point {point_id}")

            except Exception as e:
                results["failed"] += 1
                results["errors"].append(f"Point {point_id}: {str(e)}")

        return results

    async def create_backup(self, collection_name: str, backup_path: str) -> bool:
        """
        Create a snapshot backup of a collection.

        Args:
            collection_name: Name of collection to backup
            backup_path: Path to store backup metadata

        Returns:
            True if successful, False otherwise
        """
        try:
            # Get collection info
            info = await self.get_collection_info(collection_name)
            if not info:
                logger.error(f"Collection '{collection_name}' not found")
                return False

            # Create snapshot
            snapshot = await self.client.create_snapshot(collection_name)

            # Save snapshot metadata
            backup_metadata = {
                "collection_name": collection_name,
                "snapshot_name": snapshot.name,
                "created_at": datetime.utcnow().isoformat(),
                "points_count": info["vectors_count"],
                "payload_schema": info["payload_schema"]
            }

            with open(backup_path, 'w') as f:
                json.dump(backup_metadata, f, indent=2)

            logger.info(f"Created backup of '{collection_name}' at {backup_path}")
            return True

        except Exception as e:
            logger.error(f"Error creating backup: {e}")
            return False

    async def migrate_collection_schema(
        self,
        collection_name: str,
        backup_first: bool = True
    ) -> Dict[str, Any]:
        """
        Migrate collection schema to include new metadata fields.

        Args:
            collection_name: Name of collection to migrate
            backup_first: Whether to create backup before migration

        Returns:
            Migration results summary
        """
        results = {
            "collection": collection_name,
            "backup_created": False,
            "schema_updated": False,
            "fields_added": [],
            "errors": []
        }

        try:
            # Validate current schema
            validation = await self.validate_schema(collection_name)
            if not validation.get("valid"):
                logger.info(f"Schema validation found missing fields: {validation.get('missing_fields')}")

            # Create backup if requested
            if backup_first:
                backup_path = f"/tmp/qdrant_backup_{collection_name}_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}.json"
                results["backup_created"] = await self.create_backup(
                    collection_name, backup_path
                )
                if results["backup_created"]:
                    results["backup_path"] = backup_path

            # Add missing metadata fields
            missing_fields = validation.get("missing_fields", [])
            if missing_fields:
                fields_to_add = {}

                # Add standard fields
                for field in missing_fields:
                    if field in self.STANDARD_METADATA_FIELDS:
                        fields_to_add[field] = self.STANDARD_METADATA_FIELDS[field]

                # Add collection-specific fields
                if collection_name in self.COLLECTION_SPECIFIC_FIELDS:
                    for field in missing_fields:
                        if field in self.COLLECTION_SPECIFIC_FIELDS[collection_name]:
                            fields_to_add[field] = self.COLLECTION_SPECIFIC_FIELDS[collection_name][field]

                if fields_to_add:
                    success = await self.add_metadata_fields(collection_name, fields_to_add)
                    results["schema_updated"] = success
                    results["fields_added"] = list(fields_to_add.keys())

            # Validate final schema
            final_validation = await self.validate_schema(collection_name)
            results["final_validation"] = final_validation
            results["success"] = final_validation.get("valid", False)

            return results

        except Exception as e:
            logger.error(f"Error during migration: {e}")
            results["errors"].append(str(e))
            results["success"] = False
            return results

    async def get_points_by_source(
        self,
        collection_name: str,
        source_type: IngestionSource,
        limit: int = 100
    ) -> List[Dict[str, Any]]:
        """
        Retrieve points filtered by ingestion source.

        Args:
            collection_name: Name of collection
            source_type: Ingestion source to filter by
            limit: Maximum number of points to return

        Returns:
            List of points with their payloads
        """
        try:
            # Search with filter
            points = await self.client.scroll(
                collection_name=collection_name,
                scroll_filter=Filter(
                    must=[
                        FieldCondition(
                            key="ingestion_source",
                            match=MatchValue(value=source_type.value)
                        )
                    ]
                ),
                limit=limit,
                with_payload=True,
                with_vectors=False
            )

            return [
                {
                    "id": point.id,
                    "payload": point.payload
                }
                for point in points[0]
            ]

        except Exception as e:
            logger.error(f"Error retrieving points by source: {e}")
            return []
