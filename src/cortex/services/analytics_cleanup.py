"""
Analytics Cleanup Service

Implements 30-day retention policy for search logs and provides cleanup utilities.
"""

import logging
from datetime import datetime, timedelta, timezone
from typing import Dict, Any, Optional

from sqlalchemy import text, select, func
from sqlalchemy.ext.asyncio import AsyncSession

from src.cortex.core.database import get_db_session

logger = logging.getLogger(__name__)


class AnalyticsCleanupService:
    """Service for managing search log retention and cleanup"""

    # Default retention period (30 days)
    DEFAULT_RETENTION_DAYS = 30

    # Batch size for deletion (prevent long-running transactions)
    BATCH_SIZE = 1000

    def __init__(self, retention_days: int = DEFAULT_RETENTION_DAYS):
        """
        Initialize cleanup service

        Args:
            retention_days: Number of days to retain search logs (default: 30)
        """
        self.retention_days = retention_days
        logger.info(f"Analytics cleanup service initialized with {retention_days}-day retention")

    async def cleanup_old_logs(self, dry_run: bool = False) -> Dict[str, Any]:
        """
        Delete search logs older than retention period

        Args:
            dry_run: If True, only count logs to be deleted without deleting

        Returns:
            Dictionary with cleanup statistics
        """
        cutoff_date = datetime.now(timezone.utc) - timedelta(days=self.retention_days)

        stats = {
            "cutoff_date": cutoff_date.isoformat(),
            "retention_days": self.retention_days,
            "dry_run": dry_run,
            "deleted_count": 0,
            "batches_processed": 0,
            "errors": []
        }

        try:
            async with get_db_session() as session:
                # Count total logs to delete
                count_query = text(
                    "SELECT COUNT(*) FROM search_logs WHERE timestamp < :cutoff_date"
                )
                result = await session.execute(count_query, {"cutoff_date": cutoff_date})
                total_to_delete = result.scalar() or 0

                stats["total_to_delete"] = total_to_delete

                if total_to_delete == 0:
                    logger.info("No search logs to delete")
                    return stats

                logger.info(f"Found {total_to_delete} search logs older than {cutoff_date}")

                if dry_run:
                    logger.info("Dry run mode - no logs deleted")
                    return stats

                # Delete in batches to avoid long-running transactions
                deleted_count = 0
                batch_num = 0

                while deleted_count < total_to_delete:
                    batch_num += 1

                    # Delete batch
                    delete_query = text(
                        """
                        DELETE FROM search_logs
                        WHERE id IN (
                            SELECT id FROM search_logs
                            WHERE timestamp < :cutoff_date
                            ORDER BY timestamp ASC
                            LIMIT :batch_size
                        )
                        """
                    )

                    result = await session.execute(
                        delete_query,
                        {"cutoff_date": cutoff_date, "batch_size": self.BATCH_SIZE}
                    )

                    batch_deleted = result.rowcount
                    deleted_count += batch_deleted

                    await session.commit()

                    logger.info(
                        f"Batch {batch_num}: Deleted {batch_deleted} logs "
                        f"({deleted_count}/{total_to_delete})"
                    )

                    if batch_deleted == 0:
                        # No more logs to delete
                        break

                stats["deleted_count"] = deleted_count
                stats["batches_processed"] = batch_num

                logger.info(
                    f"Cleanup completed: Deleted {deleted_count} search logs in {batch_num} batches"
                )

        except Exception as e:
            error_msg = f"Error during cleanup: {str(e)}"
            logger.error(error_msg)
            stats["errors"].append(error_msg)
            raise

        return stats

    async def get_retention_stats(self) -> Dict[str, Any]:
        """
        Get statistics about current search log retention

        Returns:
            Dictionary with retention statistics
        """
        cutoff_date = datetime.now(timezone.utc) - timedelta(days=self.retention_days)

        stats = {
            "cutoff_date": cutoff_date.isoformat(),
            "retention_days": self.retention_days,
        }

        try:
            async with get_db_session() as session:
                # Total logs count
                total_query = text("SELECT COUNT(*) FROM search_logs")
                result = await session.execute(total_query)
                stats["total_logs"] = result.scalar() or 0

                # Logs within retention period
                retained_query = text(
                    "SELECT COUNT(*) FROM search_logs WHERE timestamp >= :cutoff_date"
                )
                result = await session.execute(retained_query, {"cutoff_date": cutoff_date})
                stats["retained_logs"] = result.scalar() or 0

                # Logs older than retention period
                expired_query = text(
                    "SELECT COUNT(*) FROM search_logs WHERE timestamp < :cutoff_date"
                )
                result = await session.execute(expired_query, {"cutoff_date": cutoff_date})
                stats["expired_logs"] = result.scalar() or 0

                # Oldest log timestamp
                oldest_query = text(
                    "SELECT MIN(timestamp) FROM search_logs"
                )
                result = await session.execute(oldest_query)
                oldest_timestamp = result.scalar()
                stats["oldest_log"] = oldest_timestamp.isoformat() if oldest_timestamp else None

                # Newest log timestamp
                newest_query = text(
                    "SELECT MAX(timestamp) FROM search_logs"
                )
                result = await session.execute(newest_query)
                newest_timestamp = result.scalar()
                stats["newest_log"] = newest_timestamp.isoformat() if newest_timestamp else None

                # Storage size estimate
                size_query = text(
                    "SELECT pg_total_relation_size('search_logs') as size"
                )
                result = await session.execute(size_query)
                size_bytes = result.scalar() or 0
                stats["storage_size_bytes"] = size_bytes
                stats["storage_size_mb"] = round(size_bytes / (1024 * 1024), 2)

        except Exception as e:
            logger.error(f"Error getting retention stats: {e}")
            raise

        return stats

    async def vacuum_table(self) -> Dict[str, Any]:
        """
        Run VACUUM on search_logs table to reclaim space after deletions

        Returns:
            Dictionary with vacuum operation results
        """
        stats = {
            "operation": "vacuum",
            "success": False,
            "error": None
        }

        try:
            async with get_db_session() as session:
                # Get size before vacuum
                size_query = text("SELECT pg_total_relation_size('search_logs') as size")
                result = await session.execute(size_query)
                size_before = result.scalar() or 0
                stats["size_before_mb"] = round(size_before / (1024 * 1024), 2)

                # Run VACUUM ANALYZE
                await session.execute(text("VACUUM ANALYZE search_logs"))
                await session.commit()

                # Get size after vacuum
                result = await session.execute(size_query)
                size_after = result.scalar() or 0
                stats["size_after_mb"] = round(size_after / (1024 * 1024), 2)
                stats["reclaimed_mb"] = round((size_before - size_after) / (1024 * 1024), 2)

                stats["success"] = True
                logger.info(
                    f"VACUUM completed: Reclaimed {stats['reclaimed_mb']} MB "
                    f"({stats['size_before_mb']} MB -> {stats['size_after_mb']} MB)"
                )

        except Exception as e:
            error_msg = f"Error during vacuum: {str(e)}"
            logger.error(error_msg)
            stats["error"] = error_msg
            raise

        return stats


async def cleanup_expired_logs(retention_days: int = 30, dry_run: bool = False) -> Dict[str, Any]:
    """
    Convenience function to cleanup expired search logs

    Args:
        retention_days: Number of days to retain logs (default: 30)
        dry_run: If True, only count logs without deleting

    Returns:
        Dictionary with cleanup statistics
    """
    service = AnalyticsCleanupService(retention_days=retention_days)
    return await service.cleanup_old_logs(dry_run=dry_run)


async def get_retention_statistics(retention_days: int = 30) -> Dict[str, Any]:
    """
    Convenience function to get retention statistics

    Args:
        retention_days: Number of days to retain logs (default: 30)

    Returns:
        Dictionary with retention statistics
    """
    service = AnalyticsCleanupService(retention_days=retention_days)
    return await service.get_retention_stats()
