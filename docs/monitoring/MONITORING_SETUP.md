# Synapse Monitoring Setup Guide

## Quick Start

```bash
# Start monitoring system
./scripts/start-monitoring.sh

# Access dashboard
open http://localhost:3001

# View logs
tail -f logs/monitoring/*.log
```

## Architecture

The Synapse monitoring system consists of five main components:

1. **Metrics Collector** - Collects system, application, and business metrics
2. **Database Monitor** - Tracks database health and connection pools
3. **Alert Manager** - Evaluates alert rules and triggers notifications
4. **Slack Channel** - Sends alerts to Slack
5. **Monitoring Dashboard** - Web UI for real-time visualization

## Installation

### Prerequisites

- Node.js 16+
- PostgreSQL, Neo4j, Qdrant, Redis (databases)
- PM2 (optional but recommended)
- Slack workspace (for notifications)

### Setup

1. **Install dependencies** (already included in package.json):
   ```bash
   npm install
   ```

2. **Configure monitoring** (optional, has defaults):
   ```bash
   # Edit configuration
   vim config/monitoring.config.js
   ```

3. **Start monitoring**:
   ```bash
   # Standalone
   ./scripts/start-monitoring.sh

   # Or integrated with main app
   npm start
   ```

## Integration with Express

Add monitoring to your Express application:

```javascript
const MonitoringSystem = require('./src/monitoring');

// Initialize monitoring
const monitoring = new MonitoringSystem({
  metricsInterval: 30000,
  dashboardPort: 3001,
  slack: {
    channel: '#synapse-alerts'
  }
});

// Start monitoring
await monitoring.start();

// Add middleware
const middleware = monitoring.getMiddleware();
app.use(middleware.request);

// Register databases
monitoring.registerDatabase('postgres', pgPool, 'pool');
monitoring.registerDatabase('redis', redisClient, 'client');

// Record business metrics
monitoring.recordMetric('documents-processed', 1, {
  type: 'pdf',
  size: 1024000
});

// Error middleware (should be last)
app.use(middleware.error);
```

## Configuration

### Metrics Collection

```javascript
{
  metrics: {
    interval: 30000,              // Collection interval (ms)
    retentionPeriod: 86400000,    // 24 hours
    maxRequests: 1000,            // Max requests to store
    maxErrors: 100                // Max errors to store
  }
}
```

### Alert Thresholds

```javascript
{
  alerts: {
    thresholds: {
      cpu: { medium: 80, high: 90 },
      memory: { medium: 80, high: 90 },
      errorRate: { high: 5, medium: 2 },
      responseTime: { high: 1000, medium: 500 }
    }
  }
}
```

### Slack Notifications

```javascript
{
  slack: {
    enabled: true,
    channel: '#synapse-alerts',
    channels: {
      critical: '#synapse-alerts',
      high: '#synapse-alerts',
      medium: '#synapse-status',
      low: '#synapse-status'
    }
  }
}
```

## Dashboard

### Accessing the Dashboard

- **URL**: http://localhost:3001
- **Real-time**: WebSocket updates every 30 seconds
- **Charts**: CPU, memory, request rate trends

### Dashboard Features

1. **System Metrics**
   - CPU usage and trends
   - Memory usage and trends
   - System uptime

2. **Application Metrics**
   - Total requests
   - Requests per second (RPS)
   - Error rate
   - Heap memory usage

3. **Database Status**
   - Connection health (PostgreSQL, Neo4j, Qdrant, Redis)
   - Response times
   - Pool statistics

4. **Active Alerts**
   - Real-time alert display
   - Severity indicators
   - Alert timestamps

## API Endpoints

### Health Check
```bash
GET /api/health
```

Response:
```json
{
  "status": "healthy",
  "timestamp": 1727654400000
}
```

### Current Metrics
```bash
GET /api/metrics
```

Response:
```json
{
  "timestamp": 1727654400000,
  "system": {
    "cpu": { "usage": 45, "count": 8 },
    "memory": { "total": 16777216000, "used": 8388608000, "usagePercent": "50.00" }
  },
  "application": {
    "requests": { "total": 1250, "rps": "2.50" },
    "errors": { "total": 5, "rate": "0.40" }
  }
}
```

### Statistics
```bash
GET /api/stats/:range    # range: 5m, 15m, 1h, 24h
```

### Database Status
```bash
GET /api/databases
```

Response:
```json
{
  "overall": "healthy",
  "databases": {
    "postgres": { "status": "healthy", "responseTime": 15 },
    "neo4j": { "status": "healthy", "responseTime": 20 }
  }
}
```

### Alerts
```bash
GET /api/alerts              # Active alerts
GET /api/alerts/history      # Alert history
```

## Alert Rules

### Critical Alerts (Immediate)

1. **Service Down**
   - Condition: Application not responding
   - Notification: Slack + SMS
   - Cooldown: None

2. **Database Unavailable**
   - Condition: Database connection failed
   - Notification: Slack + SMS
   - Cooldown: None

### High Severity (5 minutes)

1. **High Error Rate**
   - Condition: Error rate >5%
   - Notification: Slack
   - Cooldown: 5 minutes

2. **Slow Response Time**
   - Condition: Average response >1s
   - Notification: Slack
   - Cooldown: 5 minutes

### Medium Severity (15 minutes)

1. **High CPU**
   - Condition: CPU usage >80%
   - Notification: Slack
   - Cooldown: 15 minutes

2. **High Memory**
   - Condition: Memory usage >90%
   - Notification: Slack
   - Cooldown: 15 minutes

### Low Severity (1 hour)

1. **Process Memory High**
   - Condition: Heap usage >400MB
   - Notification: Slack (batched)
   - Cooldown: 1 hour

## Custom Alert Rules

Add custom alert rules:

```javascript
monitoring.alertManager.addRule({
  id: 'custom-metric-alert',
  name: 'Custom Metric Alert',
  severity: 'high',
  condition: (metrics, dbStatus, stats) => {
    // Your condition logic
    return metrics.business.documentsProcessed > 10000;
  },
  message: 'Document processing threshold exceeded',
  cooldown: 300000 // 5 minutes
});
```

## Business Metrics

Track custom business metrics:

```javascript
// Record metric
monitoring.recordMetric('documents-processed', 1, {
  type: 'pdf',
  pages: 10,
  processingTime: 5000
});

// Track user activity
monitoring.recordMetric('active-users', 1, {
  userId: 'user123',
  action: 'document-upload'
});

// Monitor feature usage
monitoring.recordMetric('feature-usage', 1, {
  feature: 'neural-processing',
  duration: 2500
});
```

## Slack Integration

### Setup

1. **Create Slack App** (if not already done)
2. **Add Bot Token** to environment variables
3. **Configure channels** in monitoring config

### Alert Format

Alerts are sent to Slack using Block Kit:

```
🚨 Service Down
Severity: CRITICAL
Message: Service is down or not responding
Time: 2025-09-29 10:30:45

CPU: 95%  Memory: 85%  Error Rate: 12%

[View Dashboard] [View Logs]
```

### Test Slack Integration

```bash
# Trigger test alert
curl -X POST http://localhost:3001/api/test-alert
```

## Logging

### Log Files

```bash
logs/monitoring/
├── metrics.log          # Metrics collection logs
├── alerts.log           # Alert trigger logs
├── database.log         # Database health logs
└── dashboard.log        # Dashboard server logs
```

### View Logs

```bash
# All monitoring logs
tail -f logs/monitoring/*.log

# Specific component
tail -f logs/monitoring/alerts.log

# Follow alerts in real-time
grep "ALERT" logs/monitoring/alerts.log -f
```

## Performance Impact

The monitoring system is designed to have minimal performance impact:

- **CPU**: <2% overhead
- **Memory**: <50MB overhead
- **Network**: ~10KB/minute (WebSocket updates)
- **Disk**: ~1MB/day (logs with rotation)

## Troubleshooting

### Dashboard not loading

1. Check if monitoring server is running:
   ```bash
   lsof -i :3001
   ```

2. Check logs:
   ```bash
   tail -f logs/monitoring/dashboard.log
   ```

3. Restart monitoring:
   ```bash
   ./scripts/start-monitoring.sh
   ```

### No metrics being collected

1. Check if metrics collector is initialized:
   ```bash
   curl http://localhost:3001/api/metrics
   ```

2. Verify middleware is added to Express app

3. Check for errors in logs:
   ```bash
   grep ERROR logs/monitoring/*.log
   ```

### Alerts not triggering

1. Check alert manager status:
   ```bash
   curl http://localhost:3001/api/alerts
   ```

2. Verify alert rules are configured correctly

3. Check cooldown periods (may be preventing notifications)

4. Test with manual trigger:
   ```bash
   curl -X POST http://localhost:3001/api/test-alert
   ```

### Database health checks failing

1. Verify database connections are registered:
   ```bash
   curl http://localhost:3001/api/databases
   ```

2. Test database connectivity manually:
   ```bash
   psql -U synapse -d synapse -c "SELECT 1"
   redis-cli ping
   curl http://localhost:7474
   curl http://localhost:6333
   ```

3. Check database logs for errors

## Production Deployment

### PM2 Configuration

Add monitoring to PM2 config:

```javascript
{
  name: 'synapse-monitoring',
  script: './src/monitoring/start.js',
  instances: 1,
  exec_mode: 'fork',
  env_production: {
    NODE_ENV: 'production',
    MONITORING_PORT: 3001
  }
}
```

### Environment Variables

```bash
# Monitoring configuration
MONITORING_PORT=3001
MONITORING_INTERVAL=30000
ALERT_CHECK_INTERVAL=30000

# Slack integration
SLACK_WEBHOOK_URL=https://hooks.slack.com/...
SLACK_CHANNEL=#synapse-alerts

# Database connections
POSTGRES_HOST=localhost
REDIS_HOST=localhost
NEO4J_HOST=localhost
QDRANT_HOST=localhost
```

### Security

1. **Restrict dashboard access** to internal network only
2. **Use HTTPS** for dashboard in production
3. **Secure API endpoints** with authentication
4. **Encrypt sensitive data** in logs
5. **Rate limit** API endpoints

### High Availability

1. **Multiple instances** for redundancy
2. **Load balancer** for dashboard
3. **Centralized logging** (e.g., ELK stack)
4. **External monitoring** (e.g., Datadog, New Relic)

## Best Practices

1. **Regular review** of alert rules and thresholds
2. **Tune alert sensitivity** to reduce false positives
3. **Document** custom metrics and alerts
4. **Test** alert notifications regularly
5. **Monitor** the monitoring system itself
6. **Retain** historical data for trend analysis
7. **Automate** response to common alerts

## Support

- **Documentation**: `/docs/monitoring/`
- **Runbook**: `/docs/monitoring/RUNBOOK.md`
- **Slack**: #synapse-ops
- **Issues**: Create ticket in Plane (SYNAP project)

---

**Last Updated**: 2025-09-29
**Version**: 1.0.0