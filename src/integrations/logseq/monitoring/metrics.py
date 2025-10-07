"""Prometheus metrics for Logseq integration monitoring.

Provides comprehensive metrics collection for sync operations, conflicts,
performance, and system health.
"""

from prometheus_client import Counter, Histogram, Gauge, CollectorRegistry
from typing import Optional, Literal
import time
from contextlib import contextmanager

# Global metrics registry
REGISTRY = CollectorRegistry()

# ============================================================================
# COUNTERS - Cumulative metrics
# ============================================================================

sync_jobs_total = Counter(
    'logseq_sync_jobs_total',
    'Total number of sync jobs executed',
    ['direction', 'status'],
    registry=REGISTRY
)

conflicts_total = Counter(
    'logseq_conflicts_total',
    'Total number of conflicts detected',
    ['strategy'],
    registry=REGISTRY
)

pages_synced_total = Counter(
    'logseq_pages_synced_total',
    'Total number of pages synced',
    ['direction'],
    registry=REGISTRY
)

cache_hits_total = Counter(
    'logseq_cache_hits_total',
    'Total number of cache hits',
    registry=REGISTRY
)

cache_misses_total = Counter(
    'logseq_cache_misses_total',
    'Total number of cache misses',
    registry=REGISTRY
)

sync_errors_total = Counter(
    'logseq_sync_errors_total',
    'Total number of sync errors',
    ['error_type'],
    registry=REGISTRY
)

# ============================================================================
# HISTOGRAMS - Distribution metrics
# ============================================================================

sync_duration_seconds = Histogram(
    'logseq_sync_duration_seconds',
    'Duration of sync operations in seconds',
    ['direction'],
    buckets=[0.1, 0.5, 1.0, 2.0, 5.0, 10.0, 30.0, 60.0],
    registry=REGISTRY
)

conflict_resolution_time_seconds = Histogram(
    'logseq_conflict_resolution_time_seconds',
    'Time taken to resolve conflicts in seconds',
    ['strategy'],
    buckets=[0.01, 0.05, 0.1, 0.5, 1.0, 2.0, 5.0],
    registry=REGISTRY
)

batch_size = Histogram(
    'logseq_batch_size',
    'Number of items in sync batches',
    ['direction'],
    buckets=[1, 5, 10, 25, 50, 100, 250, 500],
    registry=REGISTRY
)

api_latency_seconds = Histogram(
    'logseq_api_latency_seconds',
    'API request latency in seconds',
    ['endpoint', 'method'],
    buckets=[0.01, 0.05, 0.1, 0.25, 0.5, 1.0, 2.5],
    registry=REGISTRY
)

# ============================================================================
# GAUGES - Current state metrics
# ============================================================================

active_websocket_connections = Gauge(
    'logseq_active_websocket_connections',
    'Number of active WebSocket connections',
    registry=REGISTRY
)

pending_conflicts = Gauge(
    'logseq_pending_conflicts',
    'Number of conflicts pending resolution',
    registry=REGISTRY
)

cache_hit_rate = Gauge(
    'logseq_cache_hit_rate',
    'Cache hit rate percentage (0-100)',
    registry=REGISTRY
)

active_sync_jobs = Gauge(
    'logseq_active_sync_jobs',
    'Number of currently active sync jobs',
    ['direction'],
    registry=REGISTRY
)

database_lag_seconds = Gauge(
    'logseq_database_lag_seconds',
    'Database replication lag in seconds',
    registry=REGISTRY
)

neo4j_connection_status = Gauge(
    'logseq_neo4j_connection_status',
    'Neo4j connection status (1=connected, 0=disconnected)',
    registry=REGISTRY
)

# ============================================================================
# METRIC RECORDING FUNCTIONS
# ============================================================================

def record_sync_job(
    direction: Literal['logseq_to_neo4j', 'neo4j_to_logseq'],
    status: Literal['success', 'failure', 'partial'],
    duration: Optional[float] = None,
    page_count: int = 0,
):
    """Record a completed sync job.

    Args:
        direction: Sync direction
        status: Job completion status
        duration: Job duration in seconds (optional)
        page_count: Number of pages synced
    """
    sync_jobs_total.labels(direction=direction, status=status).inc()

    if page_count > 0:
        pages_synced_total.labels(direction=direction).inc(page_count)

    if duration is not None:
        sync_duration_seconds.labels(direction=direction).observe(duration)


def record_conflict(
    strategy: Literal['last_write_wins', 'merge', 'manual', 'neo4j_priority'],
    resolution_time: Optional[float] = None,
):
    """Record a conflict detection and resolution.

    Args:
        strategy: Resolution strategy used
        resolution_time: Time taken to resolve in seconds (optional)
    """
    conflicts_total.labels(strategy=strategy).inc()

    if resolution_time is not None:
        conflict_resolution_time_seconds.labels(strategy=strategy).observe(resolution_time)


def record_sync_duration(direction: str, duration: float):
    """Record sync operation duration."""
    sync_duration_seconds.labels(direction=direction).observe(duration)


def record_batch_size(direction: str, size: int):
    """Record sync batch size."""
    batch_size.labels(direction=direction).observe(size)


def record_cache_hit():
    """Record a cache hit."""
    cache_hits_total.inc()
    _update_cache_hit_rate()


def record_cache_miss():
    """Record a cache miss."""
    cache_misses_total.inc()
    _update_cache_hit_rate()


def record_sync_error(error_type: str):
    """Record a sync error."""
    sync_errors_total.labels(error_type=error_type).inc()


def record_api_latency(endpoint: str, method: str, latency: float):
    """Record API request latency."""
    api_latency_seconds.labels(endpoint=endpoint, method=method).observe(latency)


def update_websocket_connections(count: int):
    """Update active WebSocket connection count."""
    active_websocket_connections.set(count)


def update_pending_conflicts(count: int):
    """Update pending conflict count."""
    pending_conflicts.set(count)


def update_active_sync_jobs(direction: str, count: int):
    """Update active sync job count."""
    active_sync_jobs.labels(direction=direction).set(count)


def update_database_lag(lag_seconds: float):
    """Update database replication lag."""
    database_lag_seconds.set(lag_seconds)


def update_neo4j_status(connected: bool):
    """Update Neo4j connection status."""
    neo4j_connection_status.set(1 if connected else 0)


def _update_cache_hit_rate():
    """Calculate and update cache hit rate."""
    hits = cache_hits_total._value.get()
    misses = cache_misses_total._value.get()
    total = hits + misses

    if total > 0:
        hit_rate = (hits / total) * 100
        cache_hit_rate.set(hit_rate)


def get_metrics_registry():
    """Get the metrics registry for Prometheus exposition."""
    return REGISTRY


# ============================================================================
# CONTEXT MANAGERS FOR AUTOMATIC METRIC RECORDING
# ============================================================================

@contextmanager
def track_sync_job(direction: str):
    """Context manager to automatically track sync job metrics.

    Usage:
        with track_sync_job('logseq_to_neo4j') as tracker:
            # Perform sync
            tracker.add_pages(10)
    """
    start_time = time.time()
    page_count = 0
    status = 'success'

    class Tracker:
        def add_pages(self, count: int):
            nonlocal page_count
            page_count += count

        def set_status(self, s: str):
            nonlocal status
            status = s

    tracker = Tracker()
    update_active_sync_jobs(direction, active_sync_jobs.labels(direction=direction)._value.get() + 1)

    try:
        yield tracker
    except Exception:
        status = 'failure'
        raise
    finally:
        duration = time.time() - start_time
        record_sync_job(direction, status, duration, page_count)
        update_active_sync_jobs(direction, active_sync_jobs.labels(direction=direction)._value.get() - 1)


@contextmanager
def track_conflict_resolution(strategy: str):
    """Context manager to automatically track conflict resolution metrics.

    Usage:
        with track_conflict_resolution('merge'):
            # Resolve conflict
            pass
    """
    start_time = time.time()

    try:
        yield
    finally:
        duration = time.time() - start_time
        record_conflict(strategy, duration)


@contextmanager
def track_api_request(endpoint: str, method: str):
    """Context manager to automatically track API request latency.

    Usage:
        with track_api_request('/sync/status', 'GET'):
            # Handle request
            pass
    """
    start_time = time.time()

    try:
        yield
    finally:
        latency = time.time() - start_time
        record_api_latency(endpoint, method, latency)


# ============================================================================
# METRICS SUMMARY
# ============================================================================

class LogseqMetrics:
    """Centralized access to all Logseq metrics."""

    # Counters
    sync_jobs_total = sync_jobs_total
    conflicts_total = conflicts_total
    pages_synced_total = pages_synced_total
    cache_hits_total = cache_hits_total
    cache_misses_total = cache_misses_total
    sync_errors_total = sync_errors_total

    # Histograms
    sync_duration_seconds = sync_duration_seconds
    conflict_resolution_time_seconds = conflict_resolution_time_seconds
    batch_size = batch_size
    api_latency_seconds = api_latency_seconds

    # Gauges
    active_websocket_connections = active_websocket_connections
    pending_conflicts = pending_conflicts
    cache_hit_rate = cache_hit_rate
    active_sync_jobs = active_sync_jobs
    database_lag_seconds = database_lag_seconds
    neo4j_connection_status = neo4j_connection_status

    # Context managers
    track_sync_job = staticmethod(track_sync_job)
    track_conflict_resolution = staticmethod(track_conflict_resolution)
    track_api_request = staticmethod(track_api_request)

    # Recording functions
    record_sync_job = staticmethod(record_sync_job)
    record_conflict = staticmethod(record_conflict)
    record_cache_hit = staticmethod(record_cache_hit)
    record_cache_miss = staticmethod(record_cache_miss)
    record_sync_error = staticmethod(record_sync_error)
    update_websocket_connections = staticmethod(update_websocket_connections)
    update_pending_conflicts = staticmethod(update_pending_conflicts)
    update_database_lag = staticmethod(update_database_lag)
    update_neo4j_status = staticmethod(update_neo4j_status)

    @staticmethod
    def get_registry():
        """Get the Prometheus registry."""
        return REGISTRY
