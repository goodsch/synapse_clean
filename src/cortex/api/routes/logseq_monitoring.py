"""Logseq monitoring API endpoints.

Provides Prometheus metrics exposition, health checks, and real-time
dashboard data for monitoring Logseq integration.
"""

from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends, HTTPException
from fastapi.responses import Response
from prometheus_client import generate_latest, CONTENT_TYPE_LATEST
from typing import Dict, List
import asyncio
import logging

from src.integrations.logseq.monitoring import (
    LogseqMetrics,
    HealthChecker,
    DashboardAggregator,
    get_metrics_registry,
)
from src.integrations.logseq.monitoring.dashboard import AlertManager

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/monitoring", tags=["monitoring"])


# Dependency injection (configure in main app)
async def get_health_checker() -> HealthChecker:
    """Get health checker instance."""
    # This should be injected from app state
    from src.cortex.api.main import app
    return app.state.health_checker


async def get_dashboard_aggregator() -> DashboardAggregator:
    """Get dashboard aggregator instance."""
    from src.cortex.api.main import app
    return app.state.dashboard_aggregator


async def get_alert_manager() -> AlertManager:
    """Get alert manager instance."""
    from src.cortex.api.main import app
    return app.state.alert_manager


# ============================================================================
# PROMETHEUS METRICS ENDPOINT
# ============================================================================

@router.get("/metrics")
async def prometheus_metrics():
    """Expose Prometheus metrics.

    Returns metrics in Prometheus text format for scraping.
    """
    registry = get_metrics_registry()
    metrics_output = generate_latest(registry)

    return Response(
        content=metrics_output,
        media_type=CONTENT_TYPE_LATEST,
    )


# ============================================================================
# HEALTH CHECK ENDPOINTS
# ============================================================================

@router.get("/health")
async def health_check(
    checker: HealthChecker = Depends(get_health_checker)
):
    """Comprehensive health check for all components.

    Returns:
        SystemHealth with status of all components
    """
    health = await checker.check_all()

    # Return appropriate HTTP status based on health
    status_code = 200
    if health.status == "unhealthy":
        status_code = 503
    elif health.status == "degraded":
        status_code = 200  # Still returning 200 for degraded

    return Response(
        content=health.to_dict(),
        status_code=status_code,
    )


@router.get("/health/simple")
async def simple_health_check(
    checker: HealthChecker = Depends(get_health_checker)
):
    """Simple health check endpoint.

    Returns only status without component details.
    """
    health = await checker.check_all()

    return {
        "status": health.status.value,
        "timestamp": health.timestamp.isoformat(),
    }


# ============================================================================
# DASHBOARD DATA ENDPOINTS
# ============================================================================

@router.get("/dashboard")
async def get_dashboard_data(
    dashboard: DashboardAggregator = Depends(get_dashboard_aggregator),
    include_alerts: bool = True,
) -> Dict:
    """Get complete dashboard data.

    Args:
        include_alerts: Whether to include alert checks

    Returns:
        Complete dashboard data including jobs, conflicts, performance, health
    """
    data = await dashboard.get_dashboard_data()

    # Add alerts if requested
    if include_alerts:
        alert_manager = AlertManager(dashboard)
        data['alerts'] = await alert_manager.check_alerts()

    return data


@router.get("/dashboard/jobs")
async def get_active_jobs(
    dashboard: DashboardAggregator = Depends(get_dashboard_aggregator)
) -> List[Dict]:
    """Get currently active sync jobs."""
    jobs = await dashboard._get_active_jobs()
    return [job.to_dict() for job in jobs]


@router.get("/dashboard/conflicts")
async def get_conflicts(
    dashboard: DashboardAggregator = Depends(get_dashboard_aggregator)
) -> Dict:
    """Get conflict queue status."""
    return await dashboard._get_conflict_queue()


@router.get("/dashboard/performance")
async def get_performance_metrics(
    dashboard: DashboardAggregator = Depends(get_dashboard_aggregator)
) -> Dict:
    """Get current performance metrics."""
    metrics = await dashboard._calculate_performance_metrics()
    return metrics.to_dict()


@router.get("/dashboard/history")
async def get_sync_history(
    dashboard: DashboardAggregator = Depends(get_dashboard_aggregator),
    limit: int = 10,
) -> List[Dict]:
    """Get recent sync job history.

    Args:
        limit: Maximum number of jobs to return
    """
    history = await dashboard._get_recent_history()
    return [job.to_dict() for job in history[:limit]]


# ============================================================================
# ALERTS ENDPOINT
# ============================================================================

@router.get("/alerts")
async def get_alerts(
    dashboard: DashboardAggregator = Depends(get_dashboard_aggregator)
) -> List[Dict]:
    """Get current active alerts."""
    alert_manager = AlertManager(dashboard)
    return await alert_manager.check_alerts()


# ============================================================================
# WEBSOCKET REAL-TIME UPDATES
# ============================================================================

class DashboardWebSocketManager:
    """Manages WebSocket connections for real-time dashboard updates."""

    def __init__(self):
        self.active_connections: List[WebSocket] = []
        self._update_task = None

    async def connect(self, websocket: WebSocket):
        """Accept new WebSocket connection."""
        await websocket.accept()
        self.active_connections.append(websocket)
        logger.info(f"Dashboard WebSocket connected. Total: {len(self.active_connections)}")

        # Start update task if not running
        if self._update_task is None or self._update_task.done():
            self._update_task = asyncio.create_task(self._broadcast_updates())

    def disconnect(self, websocket: WebSocket):
        """Remove WebSocket connection."""
        self.active_connections.remove(websocket)
        logger.info(f"Dashboard WebSocket disconnected. Total: {len(self.active_connections)}")

    async def _broadcast_updates(self):
        """Broadcast dashboard updates to all connected clients."""
        from src.cortex.api.main import app
        dashboard = app.state.dashboard_aggregator

        while self.active_connections:
            try:
                # Get latest dashboard data
                data = await dashboard.get_dashboard_data()

                # Broadcast to all connected clients
                disconnected = []
                for connection in self.active_connections:
                    try:
                        await connection.send_json(data)
                    except Exception as e:
                        logger.error(f"Error sending to WebSocket: {e}")
                        disconnected.append(connection)

                # Remove disconnected clients
                for conn in disconnected:
                    self.disconnect(conn)

                # Wait before next update
                await asyncio.sleep(2)  # Update every 2 seconds

            except Exception as e:
                logger.error(f"Error in broadcast loop: {e}")
                await asyncio.sleep(5)


# Global WebSocket manager
ws_manager = DashboardWebSocketManager()


@router.websocket("/stream")
async def dashboard_stream(websocket: WebSocket):
    """WebSocket endpoint for real-time dashboard updates.

    Broadcasts dashboard data every 2 seconds to connected clients.
    """
    await ws_manager.connect(websocket)

    try:
        # Keep connection alive and handle client messages
        while True:
            # Wait for client messages (can be used for commands)
            data = await websocket.receive_text()

            # Handle client commands if needed
            if data == "ping":
                await websocket.send_json({"type": "pong"})

    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
    except Exception as e:
        logger.error(f"WebSocket error: {e}")
        ws_manager.disconnect(websocket)


# ============================================================================
# METRICS MANAGEMENT ENDPOINTS
# ============================================================================

@router.post("/metrics/record/sync")
async def record_sync_operation(
    direction: str,
    status: str,
    duration: float = None,
    page_count: int = 0,
):
    """Manually record a sync operation metric.

    Used by sync operations to record metrics.
    """
    LogseqMetrics.record_sync_job(
        direction=direction,
        status=status,
        duration=duration,
        page_count=page_count,
    )

    return {"status": "recorded"}


@router.post("/metrics/record/conflict")
async def record_conflict_operation(
    strategy: str,
    resolution_time: float = None,
):
    """Manually record a conflict resolution metric."""
    LogseqMetrics.record_conflict(
        strategy=strategy,
        resolution_time=resolution_time,
    )

    return {"status": "recorded"}


@router.get("/metrics/summary")
async def get_metrics_summary(
    dashboard: DashboardAggregator = Depends(get_dashboard_aggregator)
) -> Dict:
    """Get summary of all metrics."""
    return dashboard._get_metrics_summary()


# ============================================================================
# CONFIGURATION
# ============================================================================

def setup_monitoring(app):
    """Setup monitoring components in FastAPI app.

    Call this during app initialization:
        setup_monitoring(app)
    """
    # Initialize components
    # These would be created with actual dependencies
    from src.cortex.core.database import get_neo4j_driver, get_postgres_pool
    from src.integrations.logseq.sync.websocket_manager import WebSocketManager
    from src.integrations.logseq.conflicts.queue import ConflictQueue
    from src.integrations.logseq.cache.manager import CacheManager

    neo4j_driver = get_neo4j_driver()
    postgres_pool = get_postgres_pool()
    websocket_manager = WebSocketManager()
    conflict_queue = ConflictQueue(postgres_pool)
    cache_manager = CacheManager()

    # Create monitoring components
    health_checker = HealthChecker(
        neo4j_driver=neo4j_driver,
        postgres_pool=postgres_pool,
        websocket_manager=websocket_manager,
        conflict_queue=conflict_queue,
        cache_manager=cache_manager,
    )

    # Sync job tracker would be implemented
    class SyncJobTracker:
        async def get_active(self): return []
        async def get_recent(self, limit=10): return []

    sync_job_tracker = SyncJobTracker()

    dashboard = DashboardAggregator(
        health_checker=health_checker,
        sync_job_tracker=sync_job_tracker,
        conflict_queue=conflict_queue,
        cache_manager=cache_manager,
    )

    alert_manager = AlertManager(dashboard)

    # Store in app state
    app.state.health_checker = health_checker
    app.state.dashboard_aggregator = dashboard
    app.state.alert_manager = alert_manager

    logger.info("Monitoring system initialized")
