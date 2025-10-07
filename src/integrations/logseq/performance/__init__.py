"""
Logseq Performance Optimization Module

Provides batch processing, incremental sync, and performance benchmarks
for high-performance Logseq integration.
"""

from .batch_processor import (
    BatchProcessor,
    BatchConfig,
    BatchMetrics,
    BatchResult,
    batch_process_items
)
from .incremental_sync import (
    IncrementalSyncEngine,
    SyncCheckpoint,
    ChangeDetection,
    DeltaEncoding,
    IncrementalSyncResult,
    incremental_sync
)
from .optimized_sync import (
    OptimizedLogseqSync,
    OptimizedSyncConfig,
    OptimizedSyncResult,
    full_optimized_sync,
    incremental_optimized_sync
)
from .benchmarks import (
    LogseqSyncBenchmark,
    BenchmarkResult,
    run_benchmarks
)

__all__ = [
    # Batch Processing
    'BatchProcessor',
    'BatchConfig',
    'BatchMetrics',
    'BatchResult',
    'batch_process_items',

    # Incremental Sync
    'IncrementalSyncEngine',
    'SyncCheckpoint',
    'ChangeDetection',
    'DeltaEncoding',
    'IncrementalSyncResult',
    'incremental_sync',

    # Optimized Sync
    'OptimizedLogseqSync',
    'OptimizedSyncConfig',
    'OptimizedSyncResult',
    'full_optimized_sync',
    'incremental_optimized_sync',

    # Benchmarks
    'LogseqSyncBenchmark',
    'BenchmarkResult',
    'run_benchmarks',
]
