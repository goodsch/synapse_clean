"""
Performance Benchmarks for Logseq Sync Optimization

Tests and validates performance targets:
- Bulk sync 1,289 pages: <10s (vs 30s baseline)
- Incremental sync: <2s for typical changes
- Batch throughput: 100+ pages/second
- Memory usage: <500MB for full sync
"""

import asyncio
import logging
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import List, Dict, Any, Optional
import tracemalloc

from .optimized_sync import (
    OptimizedLogseqSync,
    OptimizedSyncConfig,
    OptimizedSyncResult
)
from .batch_processor import BatchProcessor, BatchConfig
from .incremental_sync import IncrementalSyncEngine, SyncCheckpoint
from ..logseq_db import LogseqDatabase

logger = logging.getLogger(__name__)


@dataclass
class BenchmarkResult:
    """Result of a performance benchmark"""
    test_name: str
    total_pages: int
    sync_time: float
    throughput: float
    memory_peak_mb: float
    memory_average_mb: float
    target_met: bool
    target_time: float
    performance_ratio: float  # actual/target (lower is better)
    details: Dict[str, Any]


class LogseqSyncBenchmark:
    """
    Performance benchmark suite for Logseq sync optimization.

    Tests:
    1. Bulk sync baseline (no optimization)
    2. Batch processing only
    3. Incremental sync only
    4. Full optimization (batch + incremental)
    5. Production-scale test (1,289+ pages)
    """

    def __init__(self, logseq_db_path: str):
        """
        Initialize benchmark suite.

        Args:
            logseq_db_path: Path to Logseq SQLite database
        """
        self.logseq_db_path = logseq_db_path
        self.results: List[BenchmarkResult] = []

    async def run_all_benchmarks(self) -> List[BenchmarkResult]:
        """Run complete benchmark suite"""
        logger.info("=== Starting Logseq Sync Performance Benchmarks ===")

        # Benchmark 1: Bulk sync baseline
        await self.benchmark_bulk_sync_baseline()

        # Benchmark 2: Batch processing only
        await self.benchmark_batch_processing()

        # Benchmark 3: Incremental sync only
        await self.benchmark_incremental_sync()

        # Benchmark 4: Full optimization
        await self.benchmark_full_optimization()

        # Benchmark 5: Production-scale
        await self.benchmark_production_scale()

        # Print summary
        self._print_summary()

        return self.results

    async def benchmark_bulk_sync_baseline(self) -> BenchmarkResult:
        """Benchmark: Bulk sync without optimization"""
        logger.info("\n--- Benchmark 1: Bulk Sync Baseline ---")

        # Get all pages
        async with LogseqDatabase(self.logseq_db_path) as db:
            pages = await db.get_pages()

        # Start memory tracking
        tracemalloc.start()
        start_time = time.time()
        peak_memory = 0
        memory_samples = []

        # Simulate basic sync (without optimization)
        for i, page in enumerate(pages):
            # Simulate sync operation
            await asyncio.sleep(0.001)  # Simulate network/processing delay

            # Track memory
            current, peak = tracemalloc.get_traced_memory()
            memory_samples.append(current / 1024 / 1024)  # Convert to MB
            peak_memory = max(peak_memory, peak)

            if (i + 1) % 100 == 0:
                logger.info(f"Processed {i + 1}/{len(pages)} pages")

        # Calculate metrics
        elapsed = time.time() - start_time
        tracemalloc.stop()

        result = BenchmarkResult(
            test_name="Bulk Sync Baseline",
            total_pages=len(pages),
            sync_time=elapsed,
            throughput=len(pages) / elapsed if elapsed > 0 else 0,
            memory_peak_mb=peak_memory / 1024 / 1024,
            memory_average_mb=sum(memory_samples) / len(memory_samples) if memory_samples else 0,
            target_met=False,  # Baseline has no target
            target_time=30.0,
            performance_ratio=elapsed / 30.0,
            details={
                'optimization': 'none',
                'note': 'Baseline measurement for comparison'
            }
        )

        self.results.append(result)
        self._print_result(result)
        return result

    async def benchmark_batch_processing(self) -> BenchmarkResult:
        """Benchmark: Batch processing only (no incremental)"""
        logger.info("\n--- Benchmark 2: Batch Processing Only ---")

        # Get all pages
        async with LogseqDatabase(self.logseq_db_path) as db:
            pages = await db.get_pages()

        # Configure batch processing
        config = BatchConfig(
            max_batch_size=50,
            max_wait_seconds=1.0,
            max_parallel=10
        )

        # Start memory tracking
        tracemalloc.start()
        start_time = time.time()

        # Batch process pages
        async def process_batch(batch):
            await asyncio.sleep(0.01)  # Simulate processing
            return len(batch)

        processor = BatchProcessor(process_func=process_batch, config=config)

        async with processor:
            for page in pages:
                await processor.add(page)

        # Calculate metrics
        elapsed = time.time() - start_time
        current, peak = tracemalloc.get_traced_memory()
        tracemalloc.stop()

        metrics = processor.get_metrics()

        result = BenchmarkResult(
            test_name="Batch Processing Only",
            total_pages=len(pages),
            sync_time=elapsed,
            throughput=metrics.throughput_items_per_second,
            memory_peak_mb=peak / 1024 / 1024,
            memory_average_mb=current / 1024 / 1024,
            target_met=elapsed <= 15.0,
            target_time=15.0,
            performance_ratio=elapsed / 15.0,
            details={
                'optimization': 'batch_processing',
                'batch_size': config.max_batch_size,
                'parallel_batches': config.max_parallel,
                'batches_completed': metrics.batches_completed,
                'average_batch_size': metrics.average_batch_size
            }
        )

        self.results.append(result)
        self._print_result(result)
        return result

    async def benchmark_incremental_sync(self) -> BenchmarkResult:
        """Benchmark: Incremental sync only (no batching)"""
        logger.info("\n--- Benchmark 3: Incremental Sync Only ---")

        # Initialize incremental engine
        engine = IncrementalSyncEngine(self.logseq_db_path)

        # First sync to establish checkpoints
        logger.info("Establishing baseline checkpoints...")
        await engine.detect_changes()

        # Simulate some changes (mark 10% as changed)
        async with LogseqDatabase(self.logseq_db_path) as db:
            pages = await db.get_pages()
            change_count = len(pages) // 10

            for i in range(change_count):
                page = pages[i]
                key = f"page:{page.uuid}"
                if key in engine.checkpoints:
                    # Invalidate checksum to simulate change
                    engine.checkpoints[key].content_checksum = "changed"

        # Start memory tracking
        tracemalloc.start()
        start_time = time.time()

        # Detect changes
        changes = await engine.detect_changes()

        # Calculate metrics
        elapsed = time.time() - start_time
        current, peak = tracemalloc.get_traced_memory()
        tracemalloc.stop()

        result = BenchmarkResult(
            test_name="Incremental Sync Only",
            total_pages=len(pages),
            sync_time=elapsed,
            throughput=len(changes.changed_pages) / elapsed if elapsed > 0 else 0,
            memory_peak_mb=peak / 1024 / 1024,
            memory_average_mb=current / 1024 / 1024,
            target_met=elapsed <= 2.0,
            target_time=2.0,
            performance_ratio=elapsed / 2.0,
            details={
                'optimization': 'incremental_sync',
                'total_pages': len(pages),
                'changed_pages': len(changes.changed_pages),
                'unchanged_pages': len(changes.unchanged_pages),
                'efficiency': len(changes.unchanged_pages) / len(pages) if pages else 0
            }
        )

        self.results.append(result)
        self._print_result(result)
        return result

    async def benchmark_full_optimization(self) -> BenchmarkResult:
        """Benchmark: Full optimization (batch + incremental)"""
        logger.info("\n--- Benchmark 4: Full Optimization ---")

        # Configure optimized sync
        config = OptimizedSyncConfig(
            batch_size=50,
            max_parallel=10,
            batch_timeout=1.0,
            enable_delta_encoding=True,
            enable_checksum_detection=True,
            target_throughput=100,
            max_sync_time=10.0
        )

        sync = OptimizedLogseqSync(self.logseq_db_path, config=config)

        # Start memory tracking
        tracemalloc.start()
        start_time = time.time()

        # Run optimized sync
        result_obj = await sync.sync_to_synapse_optimized()

        # Calculate metrics
        elapsed = time.time() - start_time
        current, peak = tracemalloc.get_traced_memory()
        tracemalloc.stop()

        result = BenchmarkResult(
            test_name="Full Optimization",
            total_pages=result_obj.sync_result.pages_synced,
            sync_time=elapsed,
            throughput=result_obj.batch_metrics.throughput_items_per_second,
            memory_peak_mb=peak / 1024 / 1024,
            memory_average_mb=current / 1024 / 1024,
            target_met=elapsed <= config.max_sync_time,
            target_time=config.max_sync_time,
            performance_ratio=elapsed / config.max_sync_time,
            details={
                'optimization': 'full (batch + incremental)',
                'batch_metrics': {
                    'batches': result_obj.batch_metrics.batches_completed,
                    'avg_batch_size': result_obj.batch_metrics.average_batch_size,
                    'throughput': result_obj.batch_metrics.throughput_items_per_second
                },
                'incremental_metrics': {
                    'changed': result_obj.incremental_metrics.changed_entities,
                    'unchanged': result_obj.incremental_metrics.unchanged_entities,
                    'compression_ratio': result_obj.incremental_metrics.compression_ratio
                },
                'performance_metrics': result_obj.performance_metrics
            }
        )

        self.results.append(result)
        self._print_result(result)
        return result

    async def benchmark_production_scale(self) -> BenchmarkResult:
        """Benchmark: Production-scale test (1,289+ pages)"""
        logger.info("\n--- Benchmark 5: Production-Scale Test ---")

        # Get database stats
        async with LogseqDatabase(self.logseq_db_path) as db:
            stats = await db.get_database_stats()

        page_count = stats['page_count']
        block_count = stats['block_count']

        logger.info(
            f"Production scale: {page_count} pages, {block_count} blocks"
        )

        # Configure for production scale
        config = OptimizedSyncConfig(
            batch_size=100,  # Larger batches for production
            max_parallel=15,  # More parallelism
            batch_timeout=1.0,
            enable_delta_encoding=True,
            enable_checksum_detection=True,
            target_throughput=100,
            max_sync_time=10.0
        )

        sync = OptimizedLogseqSync(self.logseq_db_path, config=config)

        # Start memory tracking
        tracemalloc.start()
        start_time = time.time()

        # Run production-scale sync
        result_obj = await sync.sync_to_synapse_optimized(force_full_sync=True)

        # Calculate metrics
        elapsed = time.time() - start_time
        current, peak = tracemalloc.get_traced_memory()
        tracemalloc.stop()

        # Check if memory target met
        memory_target_met = peak / 1024 / 1024 <= 500  # 500MB target

        result = BenchmarkResult(
            test_name="Production-Scale Test",
            total_pages=page_count,
            sync_time=elapsed,
            throughput=result_obj.batch_metrics.throughput_items_per_second,
            memory_peak_mb=peak / 1024 / 1024,
            memory_average_mb=current / 1024 / 1024,
            target_met=elapsed <= 10.0 and memory_target_met,
            target_time=10.0,
            performance_ratio=elapsed / 10.0,
            details={
                'optimization': 'production (full optimization)',
                'total_blocks': block_count,
                'memory_target_met': memory_target_met,
                'memory_target_mb': 500,
                'batch_config': {
                    'batch_size': config.batch_size,
                    'max_parallel': config.max_parallel
                },
                'performance_metrics': result_obj.performance_metrics
            }
        )

        self.results.append(result)
        self._print_result(result)
        return result

    def _print_result(self, result: BenchmarkResult):
        """Print benchmark result"""
        status = "✓ PASS" if result.target_met else "✗ FAIL"
        logger.info(
            f"\n{result.test_name}:"
            f"\n  Status: {status}"
            f"\n  Pages: {result.total_pages}"
            f"\n  Time: {result.sync_time:.2f}s (target: {result.target_time}s)"
            f"\n  Throughput: {result.throughput:.1f} pages/sec"
            f"\n  Memory Peak: {result.memory_peak_mb:.1f} MB"
            f"\n  Performance Ratio: {result.performance_ratio:.2f}x"
        )

    def _print_summary(self):
        """Print benchmark summary"""
        logger.info("\n" + "=" * 60)
        logger.info("BENCHMARK SUMMARY")
        logger.info("=" * 60)

        for result in self.results:
            status = "✓" if result.target_met else "✗"
            logger.info(
                f"{status} {result.test_name}: "
                f"{result.sync_time:.2f}s ({result.throughput:.1f} p/s)"
            )

        passed = sum(1 for r in self.results if r.target_met)
        total = len(self.results)
        logger.info(f"\nResults: {passed}/{total} benchmarks passed")
        logger.info("=" * 60)


# Convenience function

async def run_benchmarks(logseq_db_path: str) -> List[BenchmarkResult]:
    """
    Run all performance benchmarks.

    Args:
        logseq_db_path: Path to Logseq database

    Returns:
        List of benchmark results
    """
    benchmark = LogseqSyncBenchmark(logseq_db_path)
    return await benchmark.run_all_benchmarks()
