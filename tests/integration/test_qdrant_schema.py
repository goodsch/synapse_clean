"""
Integration tests for Qdrant schema management.

Tests schema validation, migration, and metadata operations.
"""

import pytest
import asyncio
from datetime import datetime
from typing import Dict, Any

from qdrant_client import AsyncQdrantClient
from qdrant_client.models import Distance, VectorParams

from src.cortex.core.database import get_qdrant_config
from src.cortex.services.qdrant_schema_manager import QdrantSchemaManager
from src.cortex.core.ingestion_sources import IngestionSource


@pytest.fixture
async def qdrant_client():
    """Create Qdrant client for testing"""
    config = get_qdrant_config()
    client = AsyncQdrantClient(
        host=config["host"],
        port=config["port"],
        grpc_port=config["grpc_port"],
        prefer_grpc=config["prefer_grpc"],
        timeout=30,
    )
    yield client
    await client.close()


@pytest.fixture
async def schema_manager(qdrant_client):
    """Create schema manager for testing"""
    return QdrantSchemaManager(qdrant_client)


@pytest.fixture
async def test_collection(qdrant_client):
    """Create a test collection"""
    collection_name = f"test_collection_{int(datetime.now().timestamp())}"

    # Create collection
    await qdrant_client.create_collection(
        collection_name=collection_name,
        vectors_config=VectorParams(size=384, distance=Distance.COSINE),
    )

    yield collection_name

    # Cleanup
    try:
        await qdrant_client.delete_collection(collection_name)
    except Exception:
        pass


@pytest.mark.asyncio
async def test_get_collection_info(schema_manager, test_collection):
    """Test retrieving collection information"""
    info = await schema_manager.get_collection_info(test_collection)

    assert info is not None
    assert info["name"] == test_collection
    assert "vectors_count" in info
    assert "payload_schema" in info


@pytest.mark.asyncio
async def test_list_collections(schema_manager):
    """Test listing all collections"""
    collections = await schema_manager.list_collections()

    assert isinstance(collections, list)
    assert len(collections) > 0
    # Should include standard collections
    assert any(col in collections for col in ["documents", "chunks", "concepts", "relationships"])


@pytest.mark.asyncio
async def test_validate_schema_new_collection(schema_manager, test_collection):
    """Test schema validation on new collection without metadata fields"""
    validation = await schema_manager.validate_schema(test_collection)

    assert validation is not None
    assert not validation["valid"]  # Should not be valid (missing fields)
    assert len(validation["missing_fields"]) > 0
    assert "source_type" in validation["missing_fields"]
    assert "quality_score" in validation["missing_fields"]


@pytest.mark.asyncio
async def test_add_metadata_fields(schema_manager, test_collection):
    """Test adding metadata fields to collection"""
    # Add standard metadata fields
    success = await schema_manager.add_metadata_fields(test_collection)

    assert success is True

    # Validate schema after adding fields
    validation = await schema_manager.validate_schema(test_collection)
    assert validation["valid"] is True
    assert len(validation["missing_fields"]) == 0


@pytest.mark.asyncio
async def test_update_point_metadata(schema_manager, test_collection, qdrant_client):
    """Test updating metadata for a specific point"""
    # First add metadata fields
    await schema_manager.add_metadata_fields(test_collection)

    # Insert a test point
    point_id = "test_point_1"
    await qdrant_client.upsert(
        collection_name=test_collection,
        points=[{
            "id": point_id,
            "vector": [0.1] * 384,
            "payload": {"initial_field": "value"}
        }]
    )

    # Update metadata
    metadata = {
        "source_type": IngestionSource.CALIBRE.value,
        "quality_score": 0.85,
        "hierarchical_path": "calibre/books/fiction",
        "ingestion_source": "calibre",
    }

    success = await schema_manager.update_point_metadata(
        test_collection, point_id, metadata
    )

    assert success is True

    # Verify metadata was updated
    points = await qdrant_client.retrieve(
        collection_name=test_collection,
        ids=[point_id],
        with_payload=True
    )

    assert len(points) == 1
    point = points[0]
    assert point.payload["source_type"] == IngestionSource.CALIBRE.value
    assert point.payload["quality_score"] == 0.85
    assert "updated_at" in point.payload


@pytest.mark.asyncio
async def test_bulk_update_metadata(schema_manager, test_collection, qdrant_client):
    """Test bulk updating metadata for multiple points"""
    # Add metadata fields
    await schema_manager.add_metadata_fields(test_collection)

    # Insert test points
    point_ids = ["bulk_1", "bulk_2", "bulk_3"]
    points = [
        {
            "id": pid,
            "vector": [0.1] * 384,
            "payload": {"initial": "data"}
        }
        for pid in point_ids
    ]
    await qdrant_client.upsert(collection_name=test_collection, points=points)

    # Bulk update metadata
    updates = {
        "bulk_1": {
            "source_type": IngestionSource.READEST.value,
            "quality_score": 0.9,
        },
        "bulk_2": {
            "source_type": IngestionSource.LOGSEQ.value,
            "quality_score": 0.75,
        },
        "bulk_3": {
            "source_type": IngestionSource.CALIBRE.value,
            "quality_score": 0.8,
        },
    }

    results = await schema_manager.bulk_update_metadata(test_collection, updates)

    assert results["total"] == 3
    assert results["successful"] == 3
    assert results["failed"] == 0


@pytest.mark.asyncio
async def test_migrate_collection_schema(schema_manager, test_collection):
    """Test full collection schema migration"""
    # Migrate collection (should add all required fields)
    results = await schema_manager.migrate_collection_schema(
        test_collection,
        backup_first=False  # Skip backup for test
    )

    assert results is not None
    assert results["collection"] == test_collection
    assert results["success"] is True
    assert len(results["fields_added"]) > 0

    # Verify final validation
    final_validation = results.get("final_validation")
    assert final_validation is not None
    assert final_validation["valid"] is True


@pytest.mark.asyncio
async def test_get_points_by_source(schema_manager, test_collection, qdrant_client):
    """Test filtering points by ingestion source"""
    # Add metadata fields
    await schema_manager.add_metadata_fields(test_collection)

    # Insert points with different sources
    points = [
        {
            "id": f"source_test_{i}",
            "vector": [0.1] * 384,
            "payload": {
                "ingestion_source": IngestionSource.CALIBRE.value if i % 2 == 0 else IngestionSource.READEST.value,
                "source_type": "test",
            }
        }
        for i in range(10)
    ]
    await qdrant_client.upsert(collection_name=test_collection, points=points)

    # Get points from CALIBRE source
    calibre_points = await schema_manager.get_points_by_source(
        test_collection,
        IngestionSource.CALIBRE
    )

    assert len(calibre_points) == 5  # Should be 5 CALIBRE points
    for point in calibre_points:
        assert point["payload"]["ingestion_source"] == IngestionSource.CALIBRE.value


@pytest.mark.asyncio
async def test_create_backup(schema_manager, test_collection, tmp_path):
    """Test creating collection backup"""
    backup_path = tmp_path / "test_backup.json"

    success = await schema_manager.create_backup(
        test_collection,
        str(backup_path)
    )

    assert success is True
    assert backup_path.exists()

    # Verify backup content
    import json
    with open(backup_path) as f:
        backup_data = json.load(f)

    assert backup_data["collection_name"] == test_collection
    assert "snapshot_name" in backup_data
    assert "created_at" in backup_data


@pytest.mark.asyncio
async def test_schema_validation_missing_collection(schema_manager):
    """Test schema validation for non-existent collection"""
    validation = await schema_manager.validate_schema("non_existent_collection")

    assert not validation["valid"]
    assert "error" in validation
    assert "not found" in validation["error"].lower()


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
