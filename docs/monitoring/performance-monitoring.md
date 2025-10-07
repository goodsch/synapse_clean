# Performance Monitoring System

## Overview

Comprehensive real-time performance monitoring system for Synapse that tracks API response times, neural processing speed, memory usage, WebSocket latency, and system resources.

## Performance Targets

| Metric | Target | Critical Threshold |
|--------|--------|-------------------|
| API Response Time | <500ms | >750ms |
| Neural Processing | <30s | >45s |
| Memory Usage | <50MB per operation | >75MB |
| WebSocket Latency | <100ms | >150ms |
| CPU Usage | <80% | >95% |
| Error Rate | <5% | >10% |

## Architecture

### Components

1. **PerformanceMonitor** - Core metrics collection and threshold monitoring
2. **MetricsCollector** - Integration layer for various data sources
3. **PerformanceDashboard** - Real-time visualization and trend analysis
4. **AlertManager** - Alert creation, aggregation, and notification routing

### Data Flow

```
Application Layer
    ↓
MetricsCollector (Express middleware, neural tracking, WebSocket, DB)
    ↓
PerformanceMonitor (timer management, system metrics, threshold checking)
    ↓
    ├── PerformanceDashboard (visualization, trend analysis)
    └── AlertManager (alerts, notifications)
```

## Usage

### Basic Setup

```javascript
const MonitoringSystem = require('./src/monitoring');

// Initialize with custom thresholds
const monitoring = new MonitoringSystem({
  metricsInterval: 5000,
  alertThresholds: {
    apiResponseTime: 500,
    neuralProcessingTime: 30000,
    memoryUsage: 50 * 1024 * 1024,
    websocketLatency: 100
  }
});

// Start monitoring
monitoring.start();
```

### Express Integration

```javascript
const express = require('express');
const app = express();

// Add monitoring middleware
app.use(monitoring.getExpressMiddleware());

// Your routes...
app.get('/api/data', (req, res) => {
  // Automatically tracked
  res.json({ data: 'example' });
});
```

### Neural Processing Tracking

```javascript
// Track neural processing operation
const tracker = monitoring.trackNeuralProcessing('text-analysis', {
  textLength: 5000,
  model: 'transformer'
});

try {
  const result = await processText(text);
  tracker.complete({ tokensGenerated: 150 });
} catch (error) {
  tracker.error(error);
}
```

### WebSocket Tracking

```javascript
io.on('connection', (socket) => {
  socket.on('message', (data) => {
    const tracker = monitoring.trackWebSocketMessage(data.id, {
      type: data.type,
      size: JSON.stringify(data).length
    });

    // Process message
    const response = processMessage(data);

    tracker.complete({ responseSize: JSON.stringify(response).length });
    socket.emit('response', response);
  });
});
```

### Database Query Tracking

```javascript
async function queryDatabase(sql, params) {
  const tracker = monitoring.trackDatabaseQuery(`query-${Date.now()}`, {
    sql: sql.substring(0, 100),
    params: params.length
  });

  try {
    const result = await db.query(sql, params);
    tracker.complete({ rowCount: result.rows.length });
    return result;
  } catch (error) {
    tracker.error(error);
    throw error;
  }
}
```

### Custom Metrics

```javascript
// Record custom metric
monitoring.metricsCollector.recordMetric(
  'custom-operation',
  'operation-id',
  1250, // duration in ms
  { additionalInfo: 'metadata' }
);

// Increment counter
monitoring.metricsCollector.incrementCounter('requests', 1, {
  endpoint: '/api/data',
  method: 'GET'
});

// Record gauge value
monitoring.metricsCollector.recordGauge('queue-size', 42, {
  queue: 'neural-processing'
});
```

## Dashboard

### Real-time Updates

```javascript
// Setup WebSocket for dashboard
const io = require('socket.io')(server);
monitoring.setupWebSocket(io);

// Client-side
const socket = io('/monitoring');

socket.on('dashboard:update', (state) => {
  updateDashboard(state);
});

socket.on('alert:new', (alert) => {
  showAlert(alert);
});
```

### Console Dashboard

```javascript
// Get formatted console output
setInterval(() => {
  const output = monitoring.getDashboardOutput();
  console.clear();
  console.log(output);
}, 1000);
```

Output example:
```
═══════════════════════════════════════════════════════════
           SYNAPSE PERFORMANCE DASHBOARD
═══════════════════════════════════════════════════════════

Status: ✅ HEALTHY
Time: 2025-09-30 10:30:45

─────────────────────────────────────────────────────────
PERFORMANCE METRICS
─────────────────────────────────────────────────────────

API ➡️
  Count: 1247
  Avg:   182.45ms
  P50:   165.20ms
  P95:   425.80ms ✅
  P99:   498.30ms ✅
  Min:   45.10ms
  Max:   512.90ms

NEURAL 📉
  Count: 42
  Avg:   18425.30ms
  P50:   17850.00ms
  P95:   28940.00ms ✅
  P99:   29850.00ms ✅
  Min:   12400.00ms
  Max:   29980.00ms

─────────────────────────────────────────────────────────
SYSTEM RESOURCES
─────────────────────────────────────────────────────────

Memory:
  Heap Used:  42.38MB ✅
  Heap Total: 85.21MB
  RSS:        128.45MB

CPU:
  Usage: 45.20% ✅

═══════════════════════════════════════════════════════════
```

## Alerts

### Alert Notifications

```javascript
// Register notification handler
monitoring.onAlert((alert) => {
  console.error(`ALERT: ${alert.severity} - ${alert.message}`);

  // Send to Slack
  if (alert.severity === 'critical') {
    notifySlack(alert);
  }

  // Send email for high severity
  if (['critical', 'high'].includes(alert.severity)) {
    sendEmailAlert(alert);
  }
});
```

### Alert Structure

```javascript
{
  id: 'alert_1234567890_abc123',
  key: 'api:/api/data',
  type: 'api',
  severity: 'high',
  timestamp: 1727712345678,
  message: 'API response time exceeded: 752.34ms (threshold: 500ms)',
  metric: {
    category: 'api',
    operationId: '/api/data',
    duration: 752.34,
    memoryUsed: 1024000,
    startTime: 1727712345000,
    endTime: 1727712345752,
    metadata: { method: 'GET', path: '/api/data' }
  },
  threshold: 500,
  actual: 752.34,
  metadata: {}
}
```

### Alert Severity Levels

- **low** - 1.2x threshold
- **medium** - 1.5x threshold
- **high** - 2.0x threshold
- **critical** - 2.0x+ threshold

## HTTP API

### Routes

```javascript
const express = require('express');
const router = express.Router();

monitoring.createRoutes(router);
app.use('/monitoring', router);
```

#### GET /monitoring/metrics

Returns current metrics summary.

```json
{
  "timestamp": 1727712345678,
  "categories": {
    "api": {
      "count": 1247,
      "avg": 182.45,
      "min": 45.10,
      "max": 512.90,
      "p50": 165.20,
      "p95": 425.80,
      "p99": 498.30
    }
  },
  "system": {
    "memory": {
      "heapUsed": 44428288,
      "heapTotal": 89362432,
      "rss": 134742016
    },
    "cpu": {
      "user": 1234.56,
      "system": 567.89,
      "percent": 45.20
    }
  }
}
```

#### GET /monitoring/dashboard

Returns complete dashboard state with history and trends.

#### GET /monitoring/alerts

Returns active alerts.

#### GET /monitoring/alerts/stats?timeRange=3600000

Returns alert statistics for specified time range (default: 1 hour).

#### GET /monitoring/metrics/prometheus

Returns metrics in Prometheus format for integration with Prometheus/Grafana.

#### GET /monitoring/health

Returns system health status.

```json
{
  "status": "healthy",
  "timestamp": 1727712345678,
  "activeAlerts": 0,
  "issues": []
}
```

## Prometheus/Grafana Integration

### Prometheus Configuration

Add to `prometheus.yml`:

```yaml
scrape_configs:
  - job_name: 'synapse'
    scrape_interval: 15s
    static_configs:
      - targets: ['localhost:3000']
    metrics_path: '/monitoring/metrics/prometheus'
```

### Grafana Dashboard

Import the included Grafana dashboard JSON:

```bash
# Import dashboard
grafana-cli dashboard import grafana/synapse-dashboard.json
```

Key metrics available:
- `api_duration_ms` - API response time distribution
- `neural_duration_ms` - Neural processing time distribution
- `websocket_duration_ms` - WebSocket latency distribution
- `process_heap_used_bytes` - Heap memory usage
- `process_cpu_percent` - CPU usage percentage

## Bottleneck Identification

The dashboard automatically identifies performance bottlenecks:

```javascript
const state = monitoring.getDashboardState();

// Check for bottlenecks
state.bottlenecks.forEach(bottleneck => {
  console.log(`${bottleneck.severity}: ${bottleneck.message}`);
  // Example: "warning: API P95 latency: 652.34ms (threshold: 500ms)"
});
```

Bottleneck detection analyzes:
- Latency percentiles (P95) vs thresholds
- Memory usage trends
- CPU usage patterns
- Error rate increases

## Performance Optimization

### Tips for Meeting Targets

1. **API Response Time (<500ms)**
   - Implement caching for frequent queries
   - Optimize database queries with indexes
   - Use connection pooling
   - Enable gzip compression

2. **Neural Processing (<30s)**
   - Batch processing where possible
   - Use worker threads for CPU-intensive tasks
   - Implement progressive results streaming
   - Cache common transformations

3. **Memory Usage (<50MB)**
   - Stream large files instead of loading
   - Implement proper garbage collection
   - Use object pools for frequent allocations
   - Monitor for memory leaks

4. **WebSocket Latency (<100ms)**
   - Use binary protocols for large payloads
   - Implement message batching
   - Optimize serialization
   - Use compression for text messages

## Testing

```bash
# Run monitoring tests
npm test tests/monitoring/

# Run with coverage
npm test -- --coverage tests/monitoring/
```

## Configuration

### Environment Variables

```bash
# Metrics collection interval (ms)
MONITORING_METRICS_INTERVAL=5000

# Dashboard update interval (ms)
MONITORING_DASHBOARD_INTERVAL=1000

# Alert cooldown period (ms)
MONITORING_ALERT_COOLDOWN=60000

# Performance thresholds
MONITORING_API_THRESHOLD=500
MONITORING_NEURAL_THRESHOLD=30000
MONITORING_MEMORY_THRESHOLD=52428800
MONITORING_WEBSOCKET_THRESHOLD=100
MONITORING_CPU_THRESHOLD=80
MONITORING_ERROR_RATE_THRESHOLD=0.05
```

### Custom Thresholds

```javascript
const monitoring = new MonitoringSystem({
  alertThresholds: {
    apiResponseTime: 300,        // Stricter: 300ms
    neuralProcessingTime: 20000, // Stricter: 20s
    memoryUsage: 40 * 1024 * 1024, // Stricter: 40MB
    websocketLatency: 75,        // Stricter: 75ms
    cpuUsage: 70,                // Stricter: 70%
    errorRate: 0.03              // Stricter: 3%
  }
});
```

## Troubleshooting

### High API Response Times

1. Check database query performance
2. Review API endpoint implementations
3. Check for N+1 query patterns
4. Monitor network latency
5. Review middleware overhead

### Slow Neural Processing

1. Check model complexity
2. Review input data size
3. Monitor GPU/CPU utilization
4. Check for bottlenecks in data preprocessing
5. Consider batch processing

### Memory Issues

1. Check for memory leaks with heap snapshots
2. Review large object allocations
3. Implement streaming for large data
4. Check cache size limits
5. Monitor garbage collection

### High CPU Usage

1. Profile CPU-intensive operations
2. Optimize algorithms
3. Use worker threads for parallel work
4. Check for infinite loops
5. Review event emitter usage

## Best Practices

1. **Always monitor in production** - Real user patterns reveal issues
2. **Set appropriate thresholds** - Based on your SLA requirements
3. **Review metrics regularly** - Identify trends before they become issues
4. **Investigate all alerts** - Even low severity ones can indicate problems
5. **Export to external systems** - Prometheus/Grafana for long-term analysis
6. **Test performance regularly** - Include performance tests in CI/CD
7. **Document baselines** - Know your normal operating metrics

## Support

For issues or questions about the performance monitoring system:

1. Check the troubleshooting section
2. Review dashboard for specific bottlenecks
3. Export metrics for detailed analysis
4. Check alert history for patterns