#!/usr/bin/env python3
"""
Qdrant Schema Manager Usage Examples

Demonstrates common usage patterns for the QdrantSchemaManager.
"""

import sys
import asyncio
from pathlib import Path

# Add parent directory to path
sys.path.insert(0, str(Path(__file__).parent.parent / "src"))

from cortex.core.database import get_qdrant_config
from cortex.services.qdrant_schema_manager import QdrantSchemaManager
from cortex.core.ingestion_sources import IngestionSource
from qdrant_client import AsyncQdrantClient


async def example_validate_collection():
    """Example: Validate collection schema"""
    print("\n" + "="*60)
    print("Example: Validate Collection Schema")
    print("="*60)

    config = get_qdrant_config()
    client = AsyncQdrantClient(
        host=config["host"],
        port=config["port"],
        grpc_port=config["grpc_port"],
        prefer_grpc=config["prefer_grpc"],
    )

    manager = QdrantSchemaManager(client)

    # Validate documents collection
    validation = await manager.validate_schema("documents")

    print(f"\nCollection: {validation['collection']}")
    print(f"Valid: {validation['valid']}")
    print(f"Missing fields: {validation.get('missing_fields', [])}")
    print(f"Present fields: {validation.get('present_fields', [])}")
    print(f"Total points: {validation.get('total_points', 0)}")

    await client.close()


async def example_add_metadata_fields():
    """Example: Add metadata fields to collection"""
    print("\n" + "="*60)
    print("Example: Add Metadata Fields")
    print("="*60)

    config = get_qdrant_config()
    client = AsyncQdrantClient(
        host=config["host"],
        port=config["port"],
        grpc_port=config["grpc_port"],
        prefer_grpc=config["prefer_grpc"],
    )

    manager = QdrantSchemaManager(client)

    # Add standard metadata fields to documents collection
    success = await manager.add_metadata_fields("documents")

    if success:
        print("\n✓ Successfully added metadata fields to 'documents' collection")
    else:
        print("\n✗ Failed to add metadata fields")

    await client.close()


async def example_update_point_metadata():
    """Example: Update metadata for a specific point"""
    print("\n" + "="*60)
    print("Example: Update Point Metadata")
    print("="*60)

    config = get_qdrant_config()
    client = AsyncQdrantClient(
        host=config["host"],
        port=config["port"],
        grpc_port=config["grpc_port"],
        prefer_grpc=config["prefer_grpc"],
    )

    manager = QdrantSchemaManager(client)

    # Update metadata for a specific document
    metadata = {
        "source_type": IngestionSource.CALIBRE.value,
        "quality_score": 0.92,
        "hierarchical_path": "calibre/books/technical/programming",
        "ingestion_source": IngestionSource.CALIBRE.value,
    }

    point_id = "example_document_123"

    success = await manager.update_point_metadata(
        collection_name="documents",
        point_id=point_id,
        metadata=metadata
    )

    if success:
        print(f"\n✓ Updated metadata for point: {point_id}")
        print(f"  Source: {metadata['source_type']}")
        print(f"  Quality: {metadata['quality_score']}")
        print(f"  Path: {metadata['hierarchical_path']}")
    else:
        print(f"\n✗ Failed to update metadata for point: {point_id}")

    await client.close()


async def example_bulk_update():
    """Example: Bulk update metadata for multiple points"""
    print("\n" + "="*60)
    print("Example: Bulk Update Metadata")
    print("="*60)

    config = get_qdrant_config()
    client = AsyncQdrantClient(
        host=config["host"],
        port=config["port"],
        grpc_port=config["grpc_port"],
        prefer_grpc=config["prefer_grpc"],
    )

    manager = QdrantSchemaManager(client)

    # Prepare updates for multiple points
    updates = {
        "doc_1": {
            "source_type": IngestionSource.CALIBRE.value,
            "quality_score": 0.95,
            "hierarchical_path": "calibre/fiction/scifi",
        },
        "doc_2": {
            "source_type": IngestionSource.READEST.value,
            "quality_score": 0.88,
            "hierarchical_path": "readest/technical",
        },
        "doc_3": {
            "source_type": IngestionSource.LOGSEQ.value,
            "quality_score": 0.75,
            "hierarchical_path": "logseq/notes/daily",
        },
    }

    results = await manager.bulk_update_metadata("documents", updates)

    print(f"\nBulk update results:")
    print(f"  Total: {results['total']}")
    print(f"  ✓ Successful: {results['successful']}")
    print(f"  ✗ Failed: {results['failed']}")

    if results['errors']:
        print(f"\nErrors:")
        for error in results['errors']:
            print(f"  - {error}")

    await client.close()


async def example_filter_by_source():
    """Example: Retrieve points by ingestion source"""
    print("\n" + "="*60)
    print("Example: Filter Points by Source")
    print("="*60)

    config = get_qdrant_config()
    client = AsyncQdrantClient(
        host=config["host"],
        port=config["port"],
        grpc_port=config["grpc_port"],
        prefer_grpc=config["prefer_grpc"],
    )

    manager = QdrantSchemaManager(client)

    # Get all Calibre documents
    calibre_docs = await manager.get_points_by_source(
        collection_name="documents",
        source_type=IngestionSource.CALIBRE,
        limit=10
    )

    print(f"\nFound {len(calibre_docs)} Calibre documents:")
    for doc in calibre_docs[:5]:  # Show first 5
        payload = doc.get("payload", {})
        print(f"  - {doc['id']}")
        print(f"    Quality: {payload.get('quality_score', 'N/A')}")
        print(f"    Path: {payload.get('hierarchical_path', 'N/A')}")

    await client.close()


async def example_migrate_collection():
    """Example: Full collection migration"""
    print("\n" + "="*60)
    print("Example: Migrate Collection Schema")
    print("="*60)

    config = get_qdrant_config()
    client = AsyncQdrantClient(
        host=config["host"],
        port=config["port"],
        grpc_port=config["grpc_port"],
        prefer_grpc=config["prefer_grpc"],
    )

    manager = QdrantSchemaManager(client)

    # Migrate documents collection
    print("\nMigrating 'documents' collection...")

    results = await manager.migrate_collection_schema(
        collection_name="documents",
        backup_first=True  # Create backup before migration
    )

    print(f"\nMigration results:")
    print(f"  Success: {results['success']}")
    print(f"  Backup created: {results.get('backup_created', False)}")
    print(f"  Schema updated: {results.get('schema_updated', False)}")
    print(f"  Fields added: {results.get('fields_added', [])}")

    if results.get('backup_path'):
        print(f"  Backup location: {results['backup_path']}")

    if results.get('errors'):
        print(f"\nErrors:")
        for error in results['errors']:
            print(f"  - {error}")

    await client.close()


async def example_list_collections():
    """Example: List all collections with statistics"""
    print("\n" + "="*60)
    print("Example: List Collections")
    print("="*60)

    config = get_qdrant_config()
    client = AsyncQdrantClient(
        host=config["host"],
        port=config["port"],
        grpc_port=config["grpc_port"],
        prefer_grpc=config["prefer_grpc"],
    )

    manager = QdrantSchemaManager(client)

    # List all collections
    collections = await manager.list_collections()

    print(f"\nFound {len(collections)} collections:")
    for collection_name in collections:
        info = await manager.get_collection_info(collection_name)
        if info:
            print(f"\n  {collection_name}:")
            print(f"    Points: {info['vectors_count']}")
            print(f"    Indexed: {info['indexed_vectors_count']}")
            print(f"    Schema fields: {len(info.get('payload_schema', {}))}")

    await client.close()


async def main():
    """Run all examples"""
    print("\n" + "="*60)
    print("Qdrant Schema Manager Usage Examples")
    print("="*60)

    try:
        # Run examples
        await example_list_collections()
        await example_validate_collection()
        # await example_add_metadata_fields()
        # await example_update_point_metadata()
        # await example_bulk_update()
        # await example_filter_by_source()
        # await example_migrate_collection()

        print("\n" + "="*60)
        print("Examples completed successfully!")
        print("="*60 + "\n")

    except Exception as e:
        print(f"\nError running examples: {e}")
        import traceback
        traceback.print_exc()


if __name__ == "__main__":
    asyncio.run(main())
