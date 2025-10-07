# Logseq Integration Monitoring

Comprehensive monitoring system for Logseq bidirectional sync with Prometheus metrics, health checks, and real-time dashboard.

## Architecture

```
monitoring/
├── metrics.py          # Prometheus metrics collection
├── health.py           # Health checking system
├── dashboard.py        # Dashboard data aggregation
└── README.md          # This file

api/routes/
└── logseq_monitoring.py  # API endpoints
```

## Prometheus Metrics

### Counters (Cumulative)
- `logseq_sync_jobs_total{direction, status}` - Total sync jobs
- `logseq_conflicts_total{strategy}` - Total conflicts detected
- `logseq_pages_synced_total{direction}` - Total pages synced
- `logseq_cache_hits_total` - Cache hits
- `logseq_cache_misses_total` - Cache misses
- `logseq_sync_errors_total{error_type}` - Sync errors

### Histograms (Distributions)
- `logseq_sync_duration_seconds{direction}` - Sync operation duration
- `logseq_conflict_resolution_time_seconds{strategy}` - Conflict resolution time
- `logseq_batch_size{direction}` - Batch sizes
- `logseq_api_latency_seconds{endpoint, method}` - API request latency

### Gauges (Current State)
- `logseq_active_websocket_connections` - Active WebSocket connections
- `logseq_pending_conflicts` - Pending conflicts count
- `logseq_cache_hit_rate` - Cache hit rate percentage
- `logseq_active_sync_jobs{direction}` - Active sync jobs
- `logseq_database_lag_seconds` - Database replication lag
- `logseq_neo4j_connection_status` - Neo4j connection (1=up, 0=down)

## Usage

### Recording Metrics

```python
from src.integrations.logseq.monitoring import LogseqMetrics

# Using context manager (recommended)
with LogseqMetrics.track_sync_job('logseq_to_neo4j') as tracker:
    # Perform sync
    for page in pages:
        sync_page(page)
        tracker.add_pages(1)

# Manual recording
LogseqMetrics.record_sync_job(
    direction='logseq_to_neo4j',
    status='success',
    duration=12.5,
    page_count=150
)

# Conflict tracking
with LogseqMetrics.track_conflict_resolution('merge'):
    resolve_conflict(conflict_id)

# Cache operations
LogseqMetrics.record_cache_hit()
LogseqMetrics.record_cache_miss()

# Gauge updates
LogseqMetrics.update_websocket_connections(45)
LogseqMetrics.update_pending_conflicts(12)
```

### Health Checks

```python
from src.integrations.logseq.monitoring import HealthChecker

health_checker = HealthChecker(
    neo4j_driver=neo4j_driver,
    postgres_pool=postgres_pool,
    websocket_manager=ws_manager,
    conflict_queue=conflict_queue,
    cache_manager=cache_manager,
)

# Check all components
health = await health_checker.check_all()
print(health.status)  # healthy, degraded, or unhealthy

# Record sync operations
health_checker.record_sync_success()
health_checker.record_sync_failure()
```

### Dashboard Data

```python
from src.integrations.logseq.monitoring import DashboardAggregator

dashboard = DashboardAggregator(
    health_checker=health_checker,
    sync_job_tracker=job_tracker,
    conflict_queue=conflict_queue,
    cache_manager=cache_manager,
)

# Get complete dashboard data
data = await dashboard.get_dashboard_data()

# Update job progress
dashboard.update_job_progress('job-123', progress=75, pages_synced=150)

# Complete job
dashboard.complete_job('job-123', status='success')
```

## API Endpoints

### Prometheus Metrics
```bash
GET /monitoring/metrics
# Returns Prometheus text format metrics
```

### Health Checks
```bash
GET /monitoring/health
# Comprehensive health check

GET /monitoring/health/simple
# Simple status check
```

### Dashboard Data
```bash
GET /monitoring/dashboard
# Complete dashboard data

GET /monitoring/dashboard/jobs
# Active sync jobs

GET /monitoring/dashboard/conflicts
# Conflict queue status

GET /monitoring/dashboard/performance
# Performance metrics

GET /monitoring/dashboard/history?limit=10
# Recent sync history
```

### Alerts
```bash
GET /monitoring/alerts
# Current active alerts
```

### Real-time Updates
```javascript
// WebSocket connection
const ws = new WebSocket('ws://localhost:8000/monitoring/stream');

ws.onmessage = (event) => {
    const data = JSON.parse(event.data);
    updateDashboard(data);
};
```

## Alert Thresholds

| Alert | Threshold | Severity |
|-------|-----------|----------|
| High conflict rate | >10% | Warning |
| Low cache hit rate | <70% | Warning |
| High error rate | >5% | Critical |
| WebSocket disconnections | >50% | Warning |
| Consecutive failures | >5 | Critical |
| Stale conflicts | >30min | Warning |

## Dashboard Data Structure

```json
{
  "timestamp": "2025-10-04T12:00:00Z",
  "health": {
    "status": "healthy",
    "components": [...]
  },
  "active_jobs": [
    {
      "job_id": "sync-123",
      "direction": "logseq_to_neo4j",
      "status": "in_progress",
      "progress": 75,
      "pages_synced": 150
    }
  ],
  "conflicts": {
    "pending": [...],
    "in_progress": [...],
    "recent_resolved": [...]
  },
  "performance": {
    "sync_throughput": 12.5,
    "avg_latency": 0.45,
    "cache_hit_rate": 85.2,
    "conflict_rate": 3.2,
    "error_rate": 0.8
  },
  "recent_history": [...],
  "metrics_summary": {...},
  "alerts": [...]
}
```

## Integration with FastAPI

```python
from fastapi import FastAPI
from src.cortex.api.routes.logseq_monitoring import router, setup_monitoring

app = FastAPI()
app.include_router(router)

# Setup monitoring on startup
@app.on_event("startup")
async def startup():
    setup_monitoring(app)
```

## Grafana Dashboard

Import the provided Grafana dashboard template for visualization:

1. Import `grafana-dashboard.json`
2. Configure Prometheus data source
3. Access at `http://localhost:3000`

### Key Panels
- Sync throughput over time
- Conflict resolution rate
- Cache performance
- Error rate trends
- Active jobs status
- WebSocket connections
- System health indicators

## Performance Impact

- Metric recording: <1ms overhead per operation
- Health checks: ~50-100ms every 30s
- WebSocket updates: 2s interval, ~10KB per broadcast
- Memory: ~5MB for metrics storage

## Testing

```bash
# Run monitoring tests
pytest tests/integration/test_monitoring.py -v

# Load test dashboard
python scripts/load_test_monitoring.py --duration 60 --concurrency 10
```

## Production Deployment

```yaml
# docker-compose.yml additions
services:
  prometheus:
    image: prom/prometheus:latest
    volumes:
      - ./prometheus.yml:/etc/prometheus/prometheus.yml
    ports:
      - "9090:9090"

  grafana:
    image: grafana/grafana:latest
    ports:
      - "3000:3000"
    volumes:
      - ./grafana-dashboard.json:/etc/grafana/provisioning/dashboards/logseq.json
```

```yaml
# prometheus.yml
scrape_configs:
  - job_name: 'logseq-sync'
    static_configs:
      - targets: ['cortex-api:8000']
    metrics_path: '/monitoring/metrics'
    scrape_interval: 15s
```

## Troubleshooting

### High Memory Usage
- Reduce histogram buckets
- Decrease metrics retention
- Lower WebSocket update frequency

### Missing Metrics
- Check metric registration
- Verify endpoint accessibility
- Review Prometheus scrape errors

### Slow Health Checks
- Adjust component timeout values
- Parallelize check execution
- Cache health results

## Future Enhancements

- [ ] Custom metric exporters
- [ ] Advanced alerting rules
- [ ] Metric retention policies
- [ ] Historical trend analysis
- [ ] Anomaly detection
- [ ] Auto-scaling triggers
