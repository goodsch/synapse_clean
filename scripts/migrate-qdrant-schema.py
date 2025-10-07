#!/usr/bin/env python3
"""
Qdrant Schema Migration Script

Migrates Qdrant collections to support multi-source ingestion metadata.

Usage:
    python migrate-qdrant-schema.py [--collection NAME] [--dry-run] [--skip-backup]

Options:
    --collection NAME    Migrate specific collection (default: all)
    --dry-run           Show what would be done without making changes
    --skip-backup       Skip creating backups (not recommended)
    --force             Force migration even if schema appears current
"""

import sys
import os
import asyncio
import argparse
import logging
from pathlib import Path
from datetime import datetime
from typing import List, Dict, Any

# Add parent directory to path for imports
sys.path.insert(0, str(Path(__file__).parent.parent / "src"))

from cortex.core.database import get_qdrant_config
from cortex.services.qdrant_schema_manager import QdrantSchemaManager
from qdrant_client import AsyncQdrantClient

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


# Standard collections to migrate
STANDARD_COLLECTIONS = ["documents", "chunks", "concepts", "relationships"]


async def verify_connection(client: AsyncQdrantClient) -> bool:
    """
    Verify Qdrant connection is working.

    Args:
        client: Qdrant client instance

    Returns:
        True if connection successful
    """
    try:
        collections = await client.get_collections()
        logger.info(f"Connected to Qdrant. Found {len(collections.collections)} collections")
        return True
    except Exception as e:
        logger.error(f"Failed to connect to Qdrant: {e}")
        return False


async def list_collections_with_stats(client: AsyncQdrantClient) -> List[Dict[str, Any]]:
    """
    List all collections with basic statistics.

    Args:
        client: Qdrant client instance

    Returns:
        List of collection info dicts
    """
    try:
        collections = await client.get_collections()
        stats = []

        for col in collections.collections:
            info = await client.get_collection(col.name)
            stats.append({
                "name": col.name,
                "points_count": info.points_count,
                "indexed_vectors_count": info.indexed_vectors_count,
                "payload_schema": len(info.payload_schema or {})
            })

        return stats
    except Exception as e:
        logger.error(f"Error listing collections: {e}")
        return []


async def migrate_collection(
    manager: QdrantSchemaManager,
    collection_name: str,
    dry_run: bool = False,
    skip_backup: bool = False,
    force: bool = False
) -> Dict[str, Any]:
    """
    Migrate a single collection.

    Args:
        manager: Schema manager instance
        collection_name: Name of collection to migrate
        dry_run: If True, only show what would be done
        skip_backup: If True, skip creating backup
        force: If True, force migration even if schema appears current

    Returns:
        Migration results
    """
    logger.info(f"\n{'='*60}")
    logger.info(f"Migrating collection: {collection_name}")
    logger.info(f"{'='*60}")

    try:
        # Validate current schema
        validation = await manager.validate_schema(collection_name)

        if not validation.get("valid") or force:
            logger.info(f"Collection '{collection_name}' requires migration")
            logger.info(f"  Missing fields: {validation.get('missing_fields', [])}")
            logger.info(f"  Present fields: {validation.get('present_fields', [])}")
            logger.info(f"  Total points: {validation.get('total_points', 0)}")

            if dry_run:
                logger.info(f"[DRY RUN] Would migrate '{collection_name}'")
                return {
                    "collection": collection_name,
                    "dry_run": True,
                    "would_migrate": True,
                    "validation": validation
                }

            # Perform migration
            results = await manager.migrate_collection_schema(
                collection_name=collection_name,
                backup_first=not skip_backup
            )

            if results.get("success"):
                logger.info(f"✓ Successfully migrated '{collection_name}'")
                logger.info(f"  Fields added: {results.get('fields_added', [])}")
                if results.get("backup_created"):
                    logger.info(f"  Backup created: {results.get('backup_path')}")
            else:
                logger.error(f"✗ Migration failed for '{collection_name}'")
                logger.error(f"  Errors: {results.get('errors', [])}")

            return results

        else:
            logger.info(f"✓ Collection '{collection_name}' schema is current")
            return {
                "collection": collection_name,
                "already_current": True,
                "validation": validation
            }

    except Exception as e:
        logger.error(f"Error migrating '{collection_name}': {e}")
        return {
            "collection": collection_name,
            "error": str(e),
            "success": False
        }


async def main():
    """Main migration script"""
    parser = argparse.ArgumentParser(
        description="Migrate Qdrant collections for multi-source ingestion"
    )
    parser.add_argument(
        "--collection",
        type=str,
        help="Migrate specific collection (default: all standard collections)"
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Show what would be done without making changes"
    )
    parser.add_argument(
        "--skip-backup",
        action="store_true",
        help="Skip creating backups (not recommended)"
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Force migration even if schema appears current"
    )
    parser.add_argument(
        "--verbose",
        action="store_true",
        help="Enable verbose logging"
    )

    args = parser.parse_args()

    if args.verbose:
        logging.getLogger().setLevel(logging.DEBUG)

    # Print header
    print("\n" + "="*60)
    print("Qdrant Schema Migration Tool")
    print("="*60)
    print(f"Started: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    print(f"Mode: {'DRY RUN' if args.dry_run else 'LIVE MIGRATION'}")
    print(f"Backup: {'DISABLED' if args.skip_backup else 'ENABLED'}")
    print("="*60 + "\n")

    # Initialize Qdrant client
    try:
        config = get_qdrant_config()
        client = AsyncQdrantClient(
            host=config["host"],
            port=config["port"],
            grpc_port=config["grpc_port"],
            prefer_grpc=config["prefer_grpc"],
            timeout=30,
        )

        # Verify connection
        if not await verify_connection(client):
            logger.error("Cannot proceed without Qdrant connection")
            return 1

        # List collections
        logger.info("\nCurrent collections:")
        stats = await list_collections_with_stats(client)
        for stat in stats:
            logger.info(
                f"  - {stat['name']}: {stat['points_count']} points, "
                f"{stat['payload_schema']} schema fields"
            )

        # Initialize schema manager
        manager = QdrantSchemaManager(client)

        # Determine collections to migrate
        if args.collection:
            collections_to_migrate = [args.collection]
        else:
            # Use standard collections
            available = [stat["name"] for stat in stats]
            collections_to_migrate = [
                col for col in STANDARD_COLLECTIONS
                if col in available
            ]

        if not collections_to_migrate:
            logger.warning("No collections to migrate")
            return 0

        logger.info(f"\nCollections to migrate: {collections_to_migrate}\n")

        # Migrate each collection
        results = []
        for collection_name in collections_to_migrate:
            result = await migrate_collection(
                manager=manager,
                collection_name=collection_name,
                dry_run=args.dry_run,
                skip_backup=args.skip_backup,
                force=args.force
            )
            results.append(result)

        # Print summary
        print("\n" + "="*60)
        print("Migration Summary")
        print("="*60)

        successful = sum(1 for r in results if r.get("success", False))
        already_current = sum(1 for r in results if r.get("already_current", False))
        failed = sum(1 for r in results if not r.get("success", False) and not r.get("already_current", False))

        print(f"Total collections: {len(results)}")
        print(f"  ✓ Successful: {successful}")
        print(f"  ✓ Already current: {already_current}")
        if failed > 0:
            print(f"  ✗ Failed: {failed}")

        if args.dry_run:
            print("\n[DRY RUN] No changes were made")
        else:
            print(f"\nCompleted: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")

        print("="*60 + "\n")

        # Exit code based on failures
        return 0 if failed == 0 else 1

    except KeyboardInterrupt:
        logger.warning("\nMigration interrupted by user")
        return 130
    except Exception as e:
        logger.error(f"Migration failed with error: {e}", exc_info=True)
        return 1
    finally:
        # Close client
        if 'client' in locals():
            await client.close()


if __name__ == "__main__":
    try:
        exit_code = asyncio.run(main())
        sys.exit(exit_code)
    except Exception as e:
        logger.error(f"Fatal error: {e}", exc_info=True)
        sys.exit(1)
