"""Dashboard data aggregator for Logseq integration monitoring.

Aggregates metrics, sync history, and real-time status for dashboard display.
"""

from typing import Dict, List, Optional
from datetime import datetime, timedelta
from dataclasses import dataclass, asdict
import asyncio
import logging

from .metrics import LogseqMetrics
from .health import HealthChecker, SystemHealth

logger = logging.getLogger(__name__)


@dataclass
class SyncJobStatus:
    """Status of an active or recent sync job."""
    job_id: str
    direction: str
    status: str
    started_at: datetime
    completed_at: Optional[datetime]
    progress: int  # 0-100
    pages_synced: int
    error: Optional[str] = None

    def to_dict(self) -> Dict:
        return {
            **asdict(self),
            'started_at': self.started_at.isoformat(),
            'completed_at': self.completed_at.isoformat() if self.completed_at else None,
        }


@dataclass
class ConflictStatus:
    """Status of conflicts in the system."""
    conflict_id: str
    status: str  # pending, in_progress, resolved
    strategy: str
    created_at: datetime
    resolved_at: Optional[datetime]
    page_id: str

    def to_dict(self) -> Dict:
        return {
            **asdict(self),
            'created_at': self.created_at.isoformat(),
            'resolved_at': self.resolved_at.isoformat() if self.resolved_at else None,
        }


@dataclass
class PerformanceMetrics:
    """Performance metrics snapshot."""
    sync_throughput: float  # pages/second
    avg_latency: float  # seconds
    cache_hit_rate: float  # 0-100
    conflict_rate: float  # 0-100
    error_rate: float  # 0-100

    def to_dict(self) -> Dict:
        return asdict(self)


class DashboardAggregator:
    """Aggregates data for the monitoring dashboard."""

    def __init__(
        self,
        health_checker: HealthChecker,
        sync_job_tracker,
        conflict_queue,
        cache_manager,
    ):
        self.health_checker = health_checker
        self.sync_job_tracker = sync_job_tracker
        self.conflict_queue = conflict_queue
        self.cache_manager = cache_manager

        self._active_jobs: Dict[str, SyncJobStatus] = {}
        self._recent_history: List[SyncJobStatus] = []
        self._max_history = 10

    async def get_dashboard_data(self) -> Dict:
        """Get complete dashboard data.

        Returns:
            Dictionary with all dashboard information
        """
        # Run all data collection in parallel
        health, active_jobs, conflicts, performance, history = await asyncio.gather(
            self.health_checker.check_all(),
            self._get_active_jobs(),
            self._get_conflict_queue(),
            self._calculate_performance_metrics(),
            self._get_recent_history(),
        )

        return {
            'timestamp': datetime.utcnow().isoformat(),
            'health': health.to_dict(),
            'active_jobs': [job.to_dict() for job in active_jobs],
            'conflicts': {
                'pending': [c.to_dict() for c in conflicts['pending']],
                'in_progress': [c.to_dict() for c in conflicts['in_progress']],
                'recent_resolved': [c.to_dict() for c in conflicts['resolved']],
            },
            'performance': performance.to_dict(),
            'recent_history': [job.to_dict() for job in history],
            'metrics_summary': self._get_metrics_summary(),
        }

    async def _get_active_jobs(self) -> List[SyncJobStatus]:
        """Get currently active sync jobs."""
        jobs = await self.sync_job_tracker.get_active()
        return [
            SyncJobStatus(
                job_id=job['id'],
                direction=job['direction'],
                status=job['status'],
                started_at=job['started_at'],
                completed_at=None,
                progress=job.get('progress', 0),
                pages_synced=job.get('pages_synced', 0),
            )
            for job in jobs
        ]

    async def _get_conflict_queue(self) -> Dict[str, List[ConflictStatus]]:
        """Get conflict queue status."""
        pending = await self.conflict_queue.get_pending(limit=10)
        in_progress = await self.conflict_queue.get_in_progress(limit=10)
        resolved = await self.conflict_queue.get_recently_resolved(
            since=datetime.utcnow() - timedelta(hours=1),
            limit=10
        )

        return {
            'pending': [
                ConflictStatus(
                    conflict_id=c['id'],
                    status='pending',
                    strategy=c['strategy'],
                    created_at=c['created_at'],
                    resolved_at=None,
                    page_id=c['page_id'],
                )
                for c in pending
            ],
            'in_progress': [
                ConflictStatus(
                    conflict_id=c['id'],
                    status='in_progress',
                    strategy=c['strategy'],
                    created_at=c['created_at'],
                    resolved_at=None,
                    page_id=c['page_id'],
                )
                for c in in_progress
            ],
            'resolved': [
                ConflictStatus(
                    conflict_id=c['id'],
                    status='resolved',
                    strategy=c['strategy'],
                    created_at=c['created_at'],
                    resolved_at=c['resolved_at'],
                    page_id=c['page_id'],
                )
                for c in resolved
            ],
        }

    async def _calculate_performance_metrics(self) -> PerformanceMetrics:
        """Calculate current performance metrics."""
        # Get metrics from last hour
        window = timedelta(hours=1)
        now = datetime.utcnow()

        # Calculate sync throughput
        total_pages = LogseqMetrics.pages_synced_total._value.get()
        # Estimate pages/second (this is cumulative, so we'd need time-series data for accuracy)
        sync_throughput = 0.0  # Would need historical data

        # Get average latency from histogram
        sync_duration_sum = sum(
            LogseqMetrics.sync_duration_seconds.labels(direction=d)._sum.get()
            for d in ['logseq_to_neo4j', 'neo4j_to_logseq']
        )
        sync_duration_count = sum(
            LogseqMetrics.sync_duration_seconds.labels(direction=d)._count.get()
            for d in ['logseq_to_neo4j', 'neo4j_to_logseq']
        )
        avg_latency = sync_duration_sum / sync_duration_count if sync_duration_count > 0 else 0

        # Get cache hit rate
        cache_hit_rate = LogseqMetrics.cache_hit_rate._value.get()

        # Calculate conflict rate
        total_syncs = LogseqMetrics.sync_jobs_total._value.get()
        total_conflicts = LogseqMetrics.conflicts_total._value.get()
        conflict_rate = (total_conflicts / total_syncs * 100) if total_syncs > 0 else 0

        # Calculate error rate
        total_errors = LogseqMetrics.sync_errors_total._value.get()
        error_rate = (total_errors / total_syncs * 100) if total_syncs > 0 else 0

        return PerformanceMetrics(
            sync_throughput=sync_throughput,
            avg_latency=avg_latency,
            cache_hit_rate=cache_hit_rate,
            conflict_rate=conflict_rate,
            error_rate=error_rate,
        )

    async def _get_recent_history(self) -> List[SyncJobStatus]:
        """Get recent sync job history."""
        jobs = await self.sync_job_tracker.get_recent(limit=self._max_history)
        return [
            SyncJobStatus(
                job_id=job['id'],
                direction=job['direction'],
                status=job['status'],
                started_at=job['started_at'],
                completed_at=job.get('completed_at'),
                progress=100 if job['status'] in ['success', 'failure'] else job.get('progress', 0),
                pages_synced=job.get('pages_synced', 0),
                error=job.get('error'),
            )
            for job in jobs
        ]

    def _get_metrics_summary(self) -> Dict:
        """Get summary of key metrics."""
        return {
            'total_syncs': LogseqMetrics.sync_jobs_total._value.get(),
            'total_pages_synced': LogseqMetrics.pages_synced_total._value.get(),
            'total_conflicts': LogseqMetrics.conflicts_total._value.get(),
            'cache_hits': LogseqMetrics.cache_hits_total._value.get(),
            'cache_misses': LogseqMetrics.cache_misses_total._value.get(),
            'active_websockets': LogseqMetrics.active_websocket_connections._value.get(),
            'pending_conflicts': LogseqMetrics.pending_conflicts._value.get(),
        }

    def update_job_progress(self, job_id: str, progress: int, pages_synced: int):
        """Update progress for an active job."""
        if job_id in self._active_jobs:
            self._active_jobs[job_id].progress = progress
            self._active_jobs[job_id].pages_synced = pages_synced

    def complete_job(
        self,
        job_id: str,
        status: str,
        error: Optional[str] = None
    ):
        """Mark a job as complete and move to history."""
        if job_id in self._active_jobs:
            job = self._active_jobs.pop(job_id)
            job.status = status
            job.completed_at = datetime.utcnow()
            job.progress = 100
            job.error = error

            # Add to history
            self._recent_history.insert(0, job)
            self._recent_history = self._recent_history[:self._max_history]


class AlertManager:
    """Manages alerts based on metrics thresholds."""

    def __init__(self, dashboard: DashboardAggregator):
        self.dashboard = dashboard
        self._active_alerts: Dict[str, datetime] = {}

    async def check_alerts(self) -> List[Dict]:
        """Check all alert conditions and return active alerts."""
        alerts = []

        # High conflict rate (>10%)
        perf = await self.dashboard._calculate_performance_metrics()
        if perf.conflict_rate > 10:
            alerts.append({
                'type': 'high_conflict_rate',
                'severity': 'warning',
                'message': f'Conflict rate at {perf.conflict_rate:.1f}% (threshold: 10%)',
                'value': perf.conflict_rate,
                'threshold': 10,
            })

        # Low cache hit rate (<70%)
        if perf.cache_hit_rate < 70:
            alerts.append({
                'type': 'low_cache_hit_rate',
                'severity': 'warning',
                'message': f'Cache hit rate at {perf.cache_hit_rate:.1f}% (threshold: 70%)',
                'value': perf.cache_hit_rate,
                'threshold': 70,
            })

        # High error rate (>5%)
        if perf.error_rate > 5:
            alerts.append({
                'type': 'high_error_rate',
                'severity': 'critical',
                'message': f'Error rate at {perf.error_rate:.1f}% (threshold: 5%)',
                'value': perf.error_rate,
                'threshold': 5,
            })

        # WebSocket disconnections (>50%)
        total_ws = 100  # Would get from config
        active_ws = LogseqMetrics.active_websocket_connections._value.get()
        if active_ws < total_ws * 0.5:
            alerts.append({
                'type': 'websocket_disconnections',
                'severity': 'warning',
                'message': f'Only {active_ws}/{total_ws} WebSocket connections active',
                'value': active_ws,
                'threshold': total_ws * 0.5,
            })

        return alerts
