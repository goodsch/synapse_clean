"""Logseq Integration Monitoring Package.

Provides Prometheus metrics, health checks, and real-time dashboard data
for monitoring Logseq sync operations and performance.
"""

from .metrics import (
    LogseqMetrics,
    record_sync_job,
    record_conflict,
    record_sync_duration,
    record_cache_hit,
    record_cache_miss,
    update_websocket_connections,
    update_pending_conflicts,
    get_metrics_registry,
)
from .health import HealthChecker, HealthStatus
from .dashboard import DashboardAggregator

__all__ = [
    'LogseqMetrics',
    'record_sync_job',
    'record_conflict',
    'record_sync_duration',
    'record_cache_hit',
    'record_cache_miss',
    'update_websocket_connections',
    'update_pending_conflicts',
    'get_metrics_registry',
    'HealthChecker',
    'HealthStatus',
    'DashboardAggregator',
]
