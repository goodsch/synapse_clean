"""
Optimized Logseq Sync Integration
Combines batch processing and incremental sync for maximum performance.
"""

import asyncio
import logging
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import List, Optional, Dict, Any
from uuid import UUID

from .batch_processor import BatchProcessor, BatchConfig, BatchMetrics
from .incremental_sync import (
    IncrementalSyncEngine,
    SyncCheckpoint,
    ChangeDetection,
    IncrementalSyncResult
)
from ..logseq_db import LogseqDatabase, LogseqPage
from ..sync_engine import LogseqSyncEngine, SyncResult, SyncStatus, SyncDirection

logger = logging.getLogger(__name__)


@dataclass
class OptimizedSyncConfig:
    """Configuration for optimized sync"""
    # Batch processing
    batch_size: int = 50
    max_parallel: int = 10
    batch_timeout: float = 1.0

    # Incremental sync
    enable_delta_encoding: bool = True
    enable_checksum_detection: bool = True

    # Performance targets
    target_throughput: int = 100  # pages/second
    max_sync_time: float = 10.0  # seconds


@dataclass
class OptimizedSyncResult:
    """Result of optimized sync operation"""
    sync_result: SyncResult
    batch_metrics: BatchMetrics
    incremental_metrics: IncrementalSyncResult
    performance_metrics: Dict[str, Any]


class OptimizedLogseqSync:
    """
    High-performance Logseq sync combining batch processing and incremental sync.

    Performance Targets:
    - Bulk sync 1,289 pages: <10s (vs 30s baseline)
    - Incremental sync: <2s for typical changes
    - Batch throughput: 100+ pages/second
    - Memory usage: <500MB for full sync

    Features:
    - Windowed batching (50 items or 1s timeout)
    - Parallel processing (10 concurrent batches)
    - Checksum-based change detection
    - Delta encoding for changed content
    - Transaction grouping for atomic commits
    """

    def __init__(
        self,
        logseq_db_path: str,
        ingestion_config: Optional[Any] = None,
        config: Optional[OptimizedSyncConfig] = None
    ):
        """
        Initialize optimized sync engine.

        Args:
            logseq_db_path: Path to Logseq SQLite database
            ingestion_config: Configuration for content ingestion
            config: Optimization configuration
        """
        self.logseq_db_path = logseq_db_path
        self.config = config or OptimizedSyncConfig()

        # Base sync engine
        self.sync_engine = LogseqSyncEngine(logseq_db_path, ingestion_config)

        # Incremental sync engine
        self.incremental_engine = IncrementalSyncEngine(
            logseq_db_path,
            checkpoint_store={}  # In production, use persistent storage
        )

        # Batch processor
        self.batch_processor: Optional[BatchProcessor] = None

    async def sync_to_synapse_optimized(
        self,
        page_ids: Optional[List[int]] = None,
        force_full_sync: bool = False
    ) -> OptimizedSyncResult:
        """
        Optimized sync of Logseq pages to Synapse.

        Args:
            page_ids: Specific page IDs to sync (None = all pages)
            force_full_sync: Force full sync even if checkpoints exist

        Returns:
            OptimizedSyncResult with comprehensive metrics
        """
        start_time = datetime.now(timezone.utc)

        # Initialize result
        sync_result = SyncResult(
            status=SyncStatus.SUCCESS,
            direction=SyncDirection.TO_SYNAPSE
        )

        try:
            # Step 1: Detect changes (incremental sync)
            if force_full_sync:
                self.incremental_engine.clear_checkpoints()

            changes = await self.incremental_engine.detect_changes(page_ids)

            logger.info(
                f"Detected {len(changes.changed_pages)} changed pages, "
                f"{len(changes.new_pages)} new pages"
            )

            # Step 2: Determine pages to sync
            pages_to_sync = changes.changed_pages + changes.new_pages

            if not pages_to_sync:
                logger.info("No changes detected, skipping sync")
                sync_result.status = SyncStatus.SUCCESS
                return self._build_result(sync_result, BatchMetrics(), IncrementalSyncResult())

            # Step 3: Batch process pages
            batch_config = BatchConfig(
                max_batch_size=self.config.batch_size,
                max_wait_seconds=self.config.batch_timeout,
                max_parallel=self.config.max_parallel,
                enable_transactions=True
            )

            batch_metrics = await self._batch_sync_pages(
                pages_to_sync,
                sync_result,
                batch_config
            )

            # Step 4: Update checkpoints
            synapse_mappings = {}  # In real impl, get from sync_engine
            await self.incremental_engine.update_checkpoints(changes, synapse_mappings)

            # Step 5: Calculate incremental metrics
            incremental_metrics = IncrementalSyncResult(
                total_entities=len(changes.changed_pages) + len(changes.new_pages),
                changed_entities=len(changes.changed_pages),
                new_entities=len(changes.new_pages),
                unchanged_entities=len(changes.unchanged_pages)
            )

        except Exception as e:
            logger.error(f"Optimized sync failed: {e}")
            sync_result.status = SyncStatus.FAILED
            sync_result.errors.append(str(e))
            return self._build_result(sync_result, BatchMetrics(), IncrementalSyncResult())

        finally:
            elapsed = (datetime.now(timezone.utc) - start_time).total_seconds()
            sync_result.sync_time = elapsed

        # Calculate performance metrics
        performance_metrics = self._calculate_performance(
            batch_metrics,
            incremental_metrics,
            elapsed
        )

        return self._build_result(sync_result, batch_metrics, incremental_metrics, performance_metrics)

    async def _batch_sync_pages(
        self,
        pages: List[LogseqPage],
        sync_result: SyncResult,
        config: BatchConfig
    ) -> BatchMetrics:
        """Process pages in batches with parallel execution"""

        async def process_page_batch(batch: List[LogseqPage]) -> int:
            """Process a batch of pages"""
            count = 0
            for page in batch:
                try:
                    await self.sync_engine._sync_page_to_synapse(page, sync_result)
                    count += 1
                except Exception as e:
                    logger.error(f"Failed to sync page {page.original_name}: {e}")
                    sync_result.errors.append(f"Page {page.original_name}: {str(e)}")

            return count

        # Create batch processor
        processor = BatchProcessor(
            process_func=process_page_batch,
            config=config,
            progress_callback=self._log_progress
        )

        # Process pages
        async with processor:
            for page in pages:
                await processor.add(page)

        return processor.get_metrics()

    def _log_progress(self, metrics: BatchMetrics):
        """Log batch processing progress"""
        if metrics.processed_items % 100 == 0:
            logger.info(
                f"Progress: {metrics.processed_items}/{metrics.total_items} items, "
                f"{metrics.throughput_items_per_second:.1f} items/sec"
            )

    def _calculate_performance(
        self,
        batch_metrics: BatchMetrics,
        incremental_metrics: IncrementalSyncResult,
        elapsed_time: float
    ) -> Dict[str, Any]:
        """Calculate comprehensive performance metrics"""
        total_entities = batch_metrics.processed_items

        return {
            'total_sync_time': elapsed_time,
            'batch_throughput': batch_metrics.throughput_items_per_second,
            'average_batch_size': batch_metrics.average_batch_size,
            'total_batches': batch_metrics.batches_completed,
            'backpressure_events': batch_metrics.backpressure_events,
            'incremental_efficiency': (
                incremental_metrics.unchanged_entities /
                (incremental_metrics.total_entities + incremental_metrics.unchanged_entities)
                if (incremental_metrics.total_entities + incremental_metrics.unchanged_entities) > 0
                else 0
            ),
            'delta_compression_ratio': incremental_metrics.compression_ratio,
            'bytes_saved': incremental_metrics.bytes_saved,
            'target_met': elapsed_time <= self.config.max_sync_time,
            'throughput_target_met': (
                batch_metrics.throughput_items_per_second >= self.config.target_throughput
            )
        }

    def _build_result(
        self,
        sync_result: SyncResult,
        batch_metrics: BatchMetrics,
        incremental_metrics: IncrementalSyncResult,
        performance_metrics: Optional[Dict[str, Any]] = None
    ) -> OptimizedSyncResult:
        """Build comprehensive result object"""
        return OptimizedSyncResult(
            sync_result=sync_result,
            batch_metrics=batch_metrics,
            incremental_metrics=incremental_metrics,
            performance_metrics=performance_metrics or {}
        )


# Convenience functions

async def full_optimized_sync(
    logseq_db_path: str,
    batch_size: int = 50,
    max_parallel: int = 10
) -> OptimizedSyncResult:
    """
    Perform full optimized sync with default configuration.

    Args:
        logseq_db_path: Path to Logseq database
        batch_size: Batch size for processing
        max_parallel: Maximum parallel batches

    Returns:
        OptimizedSyncResult with metrics
    """
    config = OptimizedSyncConfig(
        batch_size=batch_size,
        max_parallel=max_parallel
    )

    sync = OptimizedLogseqSync(logseq_db_path, config=config)
    return await sync.sync_to_synapse_optimized()


async def incremental_optimized_sync(
    logseq_db_path: str,
    checkpoint_store: Dict[str, SyncCheckpoint]
) -> OptimizedSyncResult:
    """
    Perform incremental sync using stored checkpoints.

    Args:
        logseq_db_path: Path to Logseq database
        checkpoint_store: Persistent checkpoint storage

    Returns:
        OptimizedSyncResult with metrics
    """
    sync = OptimizedLogseqSync(logseq_db_path)
    sync.incremental_engine.checkpoints = checkpoint_store

    return await sync.sync_to_synapse_optimized()
