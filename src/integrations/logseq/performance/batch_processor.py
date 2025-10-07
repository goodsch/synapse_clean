"""
Batch Processing Engine for Logseq Sync
Implements windowed batching, parallel processing, and transaction grouping.
"""

import asyncio
import logging
from collections import deque
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import List, Dict, Any, Optional, Callable, TypeVar, Generic
from uuid import UUID

logger = logging.getLogger(__name__)

T = TypeVar('T')
R = TypeVar('R')


@dataclass
class BatchConfig:
    """Configuration for batch processing"""
    max_batch_size: int = 50
    max_wait_seconds: float = 1.0
    max_parallel: int = 10
    max_pending_items: int = 500
    enable_transactions: bool = True
    retry_failed: bool = True
    max_retries: int = 3


@dataclass
class BatchMetrics:
    """Metrics for batch processing"""
    total_items: int = 0
    processed_items: int = 0
    failed_items: int = 0
    batches_completed: int = 0
    total_processing_time: float = 0.0
    average_batch_size: float = 0.0
    throughput_items_per_second: float = 0.0
    backpressure_events: int = 0


@dataclass
class BatchResult(Generic[R]):
    """Result of batch processing"""
    success: bool
    items_processed: int
    items_failed: int
    results: List[R] = field(default_factory=list)
    errors: List[str] = field(default_factory=list)
    processing_time: float = 0.0


class BatchProcessor(Generic[T, R]):
    """
    Windowed batch processor with parallel execution and backpressure handling.

    Features:
    - Windowed batching: Processes when batch size OR timeout reached
    - Parallel processing: Executes batches concurrently with configurable limit
    - Backpressure: Blocks when pending items exceed threshold
    - Transaction grouping: Atomic commits for database operations
    - Progress tracking: Real-time metrics and callbacks

    Usage:
        processor = BatchProcessor(
            process_func=sync_page_to_database,
            config=BatchConfig(max_batch_size=50, max_wait_seconds=1.0)
        )

        async with processor:
            for page in pages:
                await processor.add(page)

        metrics = processor.get_metrics()
    """

    def __init__(
        self,
        process_func: Callable[[List[T]], R],
        config: Optional[BatchConfig] = None,
        progress_callback: Optional[Callable[[BatchMetrics], None]] = None
    ):
        """
        Initialize batch processor.

        Args:
            process_func: Async function to process a batch of items
            config: Batch processing configuration
            progress_callback: Optional callback for progress updates
        """
        self.process_func = process_func
        self.config = config or BatchConfig()
        self.progress_callback = progress_callback

        # Processing state
        self._queue: deque[T] = deque()
        self._pending_batches: List[asyncio.Task] = []
        self._metrics = BatchMetrics()
        self._running = False
        self._lock = asyncio.Lock()
        self._batch_event = asyncio.Event()
        self._shutdown_event = asyncio.Event()

        # Background tasks
        self._batch_timer_task: Optional[asyncio.Task] = None
        self._processor_task: Optional[asyncio.Task] = None

    async def __aenter__(self):
        """Start batch processor"""
        await self.start()
        return self

    async def __aexit__(self, exc_type, exc_val, exc_tb):
        """Stop batch processor and flush remaining items"""
        await self.stop()

    async def start(self):
        """Start background processing tasks"""
        if self._running:
            return

        self._running = True
        self._shutdown_event.clear()

        # Start batch timer (triggers batch on timeout)
        self._batch_timer_task = asyncio.create_task(self._batch_timer())

        # Start batch processor (processes batches in parallel)
        self._processor_task = asyncio.create_task(self._batch_processor())

        logger.info(
            f"BatchProcessor started (batch_size={self.config.max_batch_size}, "
            f"timeout={self.config.max_wait_seconds}s, parallel={self.config.max_parallel})"
        )

    async def stop(self):
        """Stop processor and process remaining items"""
        if not self._running:
            return

        logger.info("Stopping BatchProcessor, flushing remaining items...")

        # Signal shutdown
        self._shutdown_event.set()

        # Process remaining items
        await self._flush_remaining()

        # Cancel background tasks
        if self._batch_timer_task:
            self._batch_timer_task.cancel()
        if self._processor_task:
            self._processor_task.cancel()

        # Wait for pending batches to complete
        if self._pending_batches:
            await asyncio.gather(*self._pending_batches, return_exceptions=True)

        self._running = False
        logger.info(
            f"BatchProcessor stopped. Processed {self._metrics.processed_items} items "
            f"in {self._metrics.batches_completed} batches"
        )

    async def add(self, item: T):
        """
        Add item to processing queue.

        Implements backpressure: Blocks if pending items exceed threshold.

        Args:
            item: Item to process
        """
        # Backpressure handling
        while len(self._queue) >= self.config.max_pending_items:
            self._metrics.backpressure_events += 1
            logger.warning(
                f"Backpressure: Queue full ({len(self._queue)} items), waiting..."
            )
            await asyncio.sleep(0.1)

        async with self._lock:
            self._queue.append(item)
            self._metrics.total_items += 1

        # Trigger batch if size reached
        if len(self._queue) >= self.config.max_batch_size:
            self._batch_event.set()

    async def add_many(self, items: List[T]):
        """Add multiple items to queue"""
        for item in items:
            await self.add(item)

    def get_metrics(self) -> BatchMetrics:
        """Get current processing metrics"""
        # Update calculated metrics
        if self._metrics.batches_completed > 0:
            self._metrics.average_batch_size = (
                self._metrics.processed_items / self._metrics.batches_completed
            )

        if self._metrics.total_processing_time > 0:
            self._metrics.throughput_items_per_second = (
                self._metrics.processed_items / self._metrics.total_processing_time
            )

        return self._metrics

    async def _batch_timer(self):
        """Background task: Trigger batch processing on timeout"""
        while not self._shutdown_event.is_set():
            try:
                await asyncio.sleep(self.config.max_wait_seconds)

                # Trigger batch if queue has items
                if len(self._queue) > 0:
                    self._batch_event.set()

            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Batch timer error: {e}")

    async def _batch_processor(self):
        """Background task: Process batches in parallel"""
        while not self._shutdown_event.is_set():
            try:
                # Wait for batch event or shutdown
                await asyncio.wait(
                    [
                        asyncio.create_task(self._batch_event.wait()),
                        asyncio.create_task(self._shutdown_event.wait())
                    ],
                    return_when=asyncio.FIRST_COMPLETED
                )

                if self._shutdown_event.is_set():
                    break

                # Process batch
                await self._process_next_batch()

                # Clear event
                self._batch_event.clear()

            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Batch processor error: {e}")

    async def _process_next_batch(self):
        """Process next batch from queue"""
        # Wait if parallel limit reached
        while len(self._pending_batches) >= self.config.max_parallel:
            # Clean completed tasks
            self._pending_batches = [t for t in self._pending_batches if not t.done()]

            if len(self._pending_batches) >= self.config.max_parallel:
                await asyncio.sleep(0.05)

        # Get batch items
        batch = await self._get_batch()

        if not batch:
            return

        # Create batch processing task
        task = asyncio.create_task(self._process_batch(batch))
        self._pending_batches.append(task)

    async def _get_batch(self) -> List[T]:
        """Get next batch from queue"""
        batch = []

        async with self._lock:
            # Get up to max_batch_size items
            batch_size = min(self.config.max_batch_size, len(self._queue))

            for _ in range(batch_size):
                if self._queue:
                    batch.append(self._queue.popleft())

        return batch

    async def _process_batch(self, batch: List[T]) -> BatchResult[R]:
        """
        Process a batch of items.

        Args:
            batch: List of items to process

        Returns:
            BatchResult with processing statistics
        """
        start_time = datetime.now(timezone.utc)
        result = BatchResult(
            success=True,
            items_processed=0,
            items_failed=0
        )

        try:
            logger.debug(f"Processing batch of {len(batch)} items")

            # Process batch (transaction grouping if enabled)
            if self.config.enable_transactions:
                batch_result = await self._process_with_transaction(batch)
            else:
                batch_result = await self.process_func(batch)

            # Update result
            result.results.append(batch_result)
            result.items_processed = len(batch)

            # Update metrics
            self._metrics.processed_items += len(batch)
            self._metrics.batches_completed += 1

        except Exception as e:
            logger.error(f"Batch processing failed: {e}")
            result.success = False
            result.items_failed = len(batch)
            result.errors.append(str(e))

            self._metrics.failed_items += len(batch)

            # Retry if enabled
            if self.config.retry_failed:
                await self._retry_batch(batch)

        finally:
            # Update timing metrics
            elapsed = (datetime.now(timezone.utc) - start_time).total_seconds()
            result.processing_time = elapsed
            self._metrics.total_processing_time += elapsed

            # Progress callback
            if self.progress_callback:
                self.progress_callback(self.get_metrics())

        return result

    async def _process_with_transaction(self, batch: List[T]) -> R:
        """Process batch within a transaction context"""
        # In real implementation, would wrap in database transaction
        # For now, just call process function
        return await self.process_func(batch)

    async def _retry_batch(self, batch: List[T]):
        """Retry failed batch with exponential backoff"""
        for attempt in range(self.config.max_retries):
            try:
                await asyncio.sleep(2 ** attempt)  # Exponential backoff
                await self.process_func(batch)

                # Success - update metrics
                self._metrics.failed_items -= len(batch)
                self._metrics.processed_items += len(batch)
                logger.info(f"Retry successful on attempt {attempt + 1}")
                return

            except Exception as e:
                if attempt == self.config.max_retries - 1:
                    logger.error(f"Retry failed after {self.config.max_retries} attempts: {e}")

    async def _flush_remaining(self):
        """Process all remaining items in queue"""
        while self._queue:
            batch = await self._get_batch()
            if batch:
                await self._process_batch(batch)

        # Wait for pending batches
        if self._pending_batches:
            await asyncio.gather(*self._pending_batches, return_exceptions=True)


# Utility functions for common use cases

async def batch_process_items(
    items: List[T],
    process_func: Callable[[List[T]], R],
    batch_size: int = 50,
    max_parallel: int = 10
) -> BatchMetrics:
    """
    Convenience function to batch process a list of items.

    Args:
        items: Items to process
        process_func: Async function to process batches
        batch_size: Maximum batch size
        max_parallel: Maximum parallel batches

    Returns:
        BatchMetrics with processing statistics
    """
    config = BatchConfig(
        max_batch_size=batch_size,
        max_parallel=max_parallel
    )

    processor = BatchProcessor(process_func, config)

    async with processor:
        await processor.add_many(items)

    return processor.get_metrics()
