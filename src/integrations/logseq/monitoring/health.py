"""Health check system for Logseq integration.

Provides comprehensive health monitoring including database connectivity,
WebSocket status, and sync operation health.
"""

from typing import Dict, List, Optional
from enum import Enum
from dataclasses import dataclass, asdict
from datetime import datetime, timedelta
import asyncio
import logging

logger = logging.getLogger(__name__)


class HealthStatus(str, Enum):
    """Health status levels."""
    HEALTHY = "healthy"
    DEGRADED = "degraded"
    UNHEALTHY = "unhealthy"


@dataclass
class ComponentHealth:
    """Health status of a single component."""
    name: str
    status: HealthStatus
    message: str
    last_check: datetime
    metrics: Optional[Dict] = None


@dataclass
class SystemHealth:
    """Overall system health status."""
    status: HealthStatus
    components: List[ComponentHealth]
    timestamp: datetime

    def to_dict(self) -> Dict:
        """Convert to dictionary."""
        return {
            'status': self.status.value,
            'components': [asdict(c) for c in self.components],
            'timestamp': self.timestamp.isoformat(),
        }


class HealthChecker:
    """Manages health checks for all Logseq integration components."""

    def __init__(
        self,
        neo4j_driver,
        postgres_pool,
        websocket_manager,
        conflict_queue,
        cache_manager,
    ):
        self.neo4j_driver = neo4j_driver
        self.postgres_pool = postgres_pool
        self.websocket_manager = websocket_manager
        self.conflict_queue = conflict_queue
        self.cache_manager = cache_manager

        self._last_sync_time: Optional[datetime] = None
        self._consecutive_failures = 0
        self._last_health_check: Optional[SystemHealth] = None

    async def check_all(self) -> SystemHealth:
        """Run all health checks and return system status."""
        components = await asyncio.gather(
            self._check_neo4j(),
            self._check_postgres(),
            self._check_websocket(),
            self._check_conflicts(),
            self._check_cache(),
            self._check_sync_health(),
        )

        # Determine overall status
        statuses = [c.status for c in components]
        if HealthStatus.UNHEALTHY in statuses:
            overall_status = HealthStatus.UNHEALTHY
        elif HealthStatus.DEGRADED in statuses:
            overall_status = HealthStatus.DEGRADED
        else:
            overall_status = HealthStatus.HEALTHY

        health = SystemHealth(
            status=overall_status,
            components=list(components),
            timestamp=datetime.utcnow(),
        )

        self._last_health_check = health
        return health

    async def _check_neo4j(self) -> ComponentHealth:
        """Check Neo4j connectivity and performance."""
        try:
            async with self.neo4j_driver.session() as session:
                start = datetime.utcnow()
                result = await session.run("RETURN 1 as test")
                await result.single()
                latency = (datetime.utcnow() - start).total_seconds()

            # Check latency thresholds
            if latency > 1.0:
                status = HealthStatus.DEGRADED
                message = f"High latency: {latency:.2f}s"
            else:
                status = HealthStatus.HEALTHY
                message = "Connected"

            return ComponentHealth(
                name="neo4j",
                status=status,
                message=message,
                last_check=datetime.utcnow(),
                metrics={'latency_seconds': latency},
            )

        except Exception as e:
            logger.error(f"Neo4j health check failed: {e}")
            return ComponentHealth(
                name="neo4j",
                status=HealthStatus.UNHEALTHY,
                message=f"Connection failed: {str(e)}",
                last_check=datetime.utcnow(),
            )

    async def _check_postgres(self) -> ComponentHealth:
        """Check PostgreSQL connectivity and replication lag."""
        try:
            async with self.postgres_pool.acquire() as conn:
                # Check connectivity
                await conn.fetchval("SELECT 1")

                # Check replication lag if available
                lag_query = """
                SELECT EXTRACT(EPOCH FROM (NOW() - pg_last_xact_replay_timestamp())) AS lag
                WHERE pg_is_in_recovery()
                """
                lag = await conn.fetchval(lag_query)

                if lag and lag > 10:
                    status = HealthStatus.DEGRADED
                    message = f"High replication lag: {lag:.1f}s"
                else:
                    status = HealthStatus.HEALTHY
                    message = "Connected"

                return ComponentHealth(
                    name="postgres",
                    status=status,
                    message=message,
                    last_check=datetime.utcnow(),
                    metrics={'replication_lag_seconds': lag or 0},
                )

        except Exception as e:
            logger.error(f"PostgreSQL health check failed: {e}")
            return ComponentHealth(
                name="postgres",
                status=HealthStatus.UNHEALTHY,
                message=f"Connection failed: {str(e)}",
                last_check=datetime.utcnow(),
            )

    async def _check_websocket(self) -> ComponentHealth:
        """Check WebSocket connection health."""
        try:
            active_connections = len(self.websocket_manager.active_connections)
            total_capacity = 100  # Configure based on your needs

            if active_connections == 0:
                status = HealthStatus.DEGRADED
                message = "No active connections"
            elif active_connections > total_capacity * 0.9:
                status = HealthStatus.DEGRADED
                message = f"Near capacity: {active_connections}/{total_capacity}"
            else:
                status = HealthStatus.HEALTHY
                message = f"{active_connections} active connections"

            # Check for disconnection rate
            disconnect_rate = self.websocket_manager.get_disconnect_rate()
            if disconnect_rate > 0.5:  # >50% disconnection rate
                status = HealthStatus.UNHEALTHY
                message = f"High disconnect rate: {disconnect_rate:.1%}"

            return ComponentHealth(
                name="websocket",
                status=status,
                message=message,
                last_check=datetime.utcnow(),
                metrics={
                    'active_connections': active_connections,
                    'disconnect_rate': disconnect_rate,
                },
            )

        except Exception as e:
            logger.error(f"WebSocket health check failed: {e}")
            return ComponentHealth(
                name="websocket",
                status=HealthStatus.UNHEALTHY,
                message=f"Check failed: {str(e)}",
                last_check=datetime.utcnow(),
            )

    async def _check_conflicts(self) -> ComponentHealth:
        """Check conflict resolution health."""
        try:
            pending = await self.conflict_queue.count_pending()
            in_progress = await self.conflict_queue.count_in_progress()

            # Check for stale conflicts
            stale = await self.conflict_queue.count_stale(timedelta(minutes=30))

            if stale > 0:
                status = HealthStatus.DEGRADED
                message = f"{stale} stale conflicts"
            elif pending > 100:
                status = HealthStatus.DEGRADED
                message = f"High queue: {pending} pending"
            else:
                status = HealthStatus.HEALTHY
                message = f"{pending} pending, {in_progress} in progress"

            return ComponentHealth(
                name="conflicts",
                status=status,
                message=message,
                last_check=datetime.utcnow(),
                metrics={
                    'pending': pending,
                    'in_progress': in_progress,
                    'stale': stale,
                },
            )

        except Exception as e:
            logger.error(f"Conflict health check failed: {e}")
            return ComponentHealth(
                name="conflicts",
                status=HealthStatus.UNHEALTHY,
                message=f"Check failed: {str(e)}",
                last_check=datetime.utcnow(),
            )

    async def _check_cache(self) -> ComponentHealth:
        """Check cache health and hit rate."""
        try:
            stats = await self.cache_manager.get_stats()
            hit_rate = stats.get('hit_rate', 0)

            if hit_rate < 0.5:  # <50% hit rate
                status = HealthStatus.DEGRADED
                message = f"Low hit rate: {hit_rate:.1%}"
            elif hit_rate < 0.7:  # <70% hit rate
                status = HealthStatus.DEGRADED
                message = f"Suboptimal hit rate: {hit_rate:.1%}"
            else:
                status = HealthStatus.HEALTHY
                message = f"Hit rate: {hit_rate:.1%}"

            return ComponentHealth(
                name="cache",
                status=status,
                message=message,
                last_check=datetime.utcnow(),
                metrics=stats,
            )

        except Exception as e:
            logger.error(f"Cache health check failed: {e}")
            return ComponentHealth(
                name="cache",
                status=HealthStatus.UNHEALTHY,
                message=f"Check failed: {str(e)}",
                last_check=datetime.utcnow(),
            )

    async def _check_sync_health(self) -> ComponentHealth:
        """Check overall sync operation health."""
        try:
            # Check for consecutive failures
            if self._consecutive_failures > 5:
                status = HealthStatus.UNHEALTHY
                message = f"{self._consecutive_failures} consecutive failures"
            elif self._consecutive_failures > 2:
                status = HealthStatus.DEGRADED
                message = f"{self._consecutive_failures} recent failures"

            # Check last sync time
            elif self._last_sync_time:
                time_since_sync = datetime.utcnow() - self._last_sync_time
                if time_since_sync > timedelta(hours=1):
                    status = HealthStatus.DEGRADED
                    message = f"No sync for {time_since_sync.total_seconds()/3600:.1f}h"
                else:
                    status = HealthStatus.HEALTHY
                    message = f"Last sync {time_since_sync.total_seconds()/60:.0f}m ago"
            else:
                status = HealthStatus.HEALTHY
                message = "No sync history"

            return ComponentHealth(
                name="sync_operations",
                status=status,
                message=message,
                last_check=datetime.utcnow(),
                metrics={
                    'consecutive_failures': self._consecutive_failures,
                    'last_sync': self._last_sync_time.isoformat() if self._last_sync_time else None,
                },
            )

        except Exception as e:
            logger.error(f"Sync health check failed: {e}")
            return ComponentHealth(
                name="sync_operations",
                status=HealthStatus.UNHEALTHY,
                message=f"Check failed: {str(e)}",
                last_check=datetime.utcnow(),
            )

    def record_sync_success(self):
        """Record a successful sync operation."""
        self._last_sync_time = datetime.utcnow()
        self._consecutive_failures = 0

    def record_sync_failure(self):
        """Record a failed sync operation."""
        self._consecutive_failures += 1

    def get_last_health_check(self) -> Optional[SystemHealth]:
        """Get the most recent health check result."""
        return self._last_health_check
