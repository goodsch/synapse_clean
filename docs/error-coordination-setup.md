# Error Coordination System - Setup Guide

## Overview

The Synapse Error Coordination System provides comprehensive error handling, recovery, and monitoring capabilities for the foundation repair process. This system ensures high availability, rapid recovery, and continuous learning from failures.

## Architecture

### Core Components

1. **ErrorCoordinator** - Central error handling and correlation engine
2. **RecoveryStrategies** - Specific recovery procedures for different error types
3. **CircuitBreaker** - Prevents cascading failures with adaptive protection
4. **FoundationRepairMonitor** - Real-time monitoring and alerting

### Key Features

- **Error Detection**: < 30 seconds
- **Recovery Success Rate**: > 90%
- **Cascade Prevention**: 100%
- **Mean Time to Recovery (MTTR)**: < 5 minutes
- **False Positive Rate**: < 5%

## Installation and Configuration

### 1. Dependencies

```bash
npm install winston uuid express socket.io
```

### 2. Configuration

Create or update `/config/error-coordination/error-config.json`:

```json
{
  "errorCoordination": {
    "detection": {
      "thresholdMs": 30000,
      "healthCheckIntervalMs": 30000
    },
    "recovery": {
      "successRateTarget": 0.90,
      "mttrTargetMs": 300000,
      "maxRetryAttempts": 3
    },
    "circuitBreaker": {
      "failureThreshold": 5,
      "recoveryTimeoutMs": 60000
    }
  }
}
```

### 3. Integration

The error coordination system is automatically integrated into the main Synapse coordinator:

```javascript
const { SynapseErrorCoordination } = require('./error-coordination');

// Automatically initialized in SynapseCoordinator constructor
this.errorCoordination = new SynapseErrorCoordination(config);
```

## Foundation Repair Monitoring

### Starting the Monitor

```bash
# Start the foundation repair monitor
node scripts/foundation-repair-monitor.js

# With custom configuration
SYNAPSE_URL=http://localhost:8080 \
ERROR_RATE_THRESHOLD=10 \
CRITICAL_ERROR_THRESHOLD=3 \
node scripts/foundation-repair-monitor.js
```

### Monitor Features

- **Real-time WebSocket connection** to Synapse system
- **Automatic reconnection** with exponential backoff
- **Health monitoring** with configurable intervals
- **Alert generation** for critical conditions
- **Completion reporting** with recommendations

## API Endpoints

### Error Coordination Status

```bash
GET /error-coordination/status
```

Returns comprehensive system status including:
- Error detection metrics
- Recovery success rates
- Circuit breaker states
- System health indicators

### Foundation Repair Control

```bash
# Start foundation repair
POST /foundation-repair/start
{
  "options": {
    "priority": "high",
    "skipValidation": false
  }
}

# Check repair status
GET /foundation-repair/status

# Stop repair process
POST /foundation-repair/stop
```

### System Metrics

```bash
GET /metrics
```

Includes error coordination metrics:
- Total errors handled
- Recovery success rate
- Average MTTR
- Circuit breaker status
- Foundation repair progress

## WebSocket Events

### Foundation Repair Events

- `foundation_repair_started` - Repair process initiated
- `foundation_repair_phase` - Phase change with progress
- `foundation_repair_error` - Non-critical error during repair
- `foundation_repair_critical` - Critical error requiring attention
- `foundation_repair_completed` - Successful completion
- `foundation_repair_stopped` - Manual or emergency stop

### Error Coordination Events

- `error_detected` - New error identified and classified
- `error_recovered` - Successful recovery completed
- `cascade_prevented` - Prevented cascading failure
- `health_update` - System health status change

## Error Types and Recovery Strategies

### Supported Error Types

1. **file-system** - File corruption, missing files, permission issues
   - Recovery: repair-data strategy
   - Features: backup restoration, integrity validation

2. **network** - Connection failures, timeouts, DNS issues
   - Recovery: alternative-path strategy
   - Features: endpoint failover, proxy switching

3. **service** - Process crashes, port conflicts, startup failures
   - Recovery: restart-service strategy
   - Features: graceful shutdown, health verification

4. **state** - Data corruption, inconsistent state, memory issues
   - Recovery: rollback-state strategy
   - Features: checkpoint restoration, validation

5. **memory** - Out of memory, memory leaks, allocation failures
   - Recovery: graceful-degradation strategy
   - Features: load shedding, resource cleanup

### Circuit Breaker Protection

```javascript
// Protect critical operations
const protectedOperation = coordinator.errorCoordination.protect(
  'database-operation',
  async () => {
    // Your operation here
    return await database.query('SELECT * FROM critical_table');
  },
  {
    failureThreshold: 5,
    recoveryTimeout: 60000,
    fallback: () => getCachedData()
  }
);
```

## Monitoring and Alerting

### Alert Thresholds

- **Error Rate**: > 10 errors/minute triggers warning
- **Critical Errors**: > 3 critical errors triggers emergency alert
- **MTTR**: > 5 minutes triggers optimization alert
- **Recovery Rate**: < 90% triggers investigation alert

### Log Files

- `/logs/error-coordination.log` - Main error coordination log
- `/logs/foundation-repair-monitor.log` - Monitor specific logs
- `/logs/foundation-repair-report-[timestamp].json` - Completion reports

### Health Checks

Automated health monitoring includes:
- Process availability checks
- Memory usage monitoring
- Response time measurement
- Error rate calculation
- Recovery effectiveness tracking

## Best Practices

### Error Handling

1. **Always use try-catch** blocks for critical operations
2. **Provide context** when reporting errors
3. **Set appropriate severity** levels
4. **Include recovery hints** in error context

```javascript
try {
  await criticalOperation();
} catch (error) {
  await coordinator.errorCoordination.handleError('service', error, {
    operation: 'criticalOperation',
    component: 'data-processor',
    severity: 4,
    hints: ['check-config', 'restart-service']
  });
}
```

### Circuit Breaker Usage

1. **Protect external dependencies** with circuit breakers
2. **Provide meaningful fallbacks** for degraded service
3. **Monitor circuit breaker metrics** regularly
4. **Tune thresholds** based on service characteristics

### Recovery Strategies

1. **Implement idempotent** recovery operations
2. **Validate state** after recovery
3. **Provide rollback** mechanisms
4. **Test recovery procedures** regularly

## Troubleshooting

### Common Issues

1. **Monitor connection failures**
   - Check Synapse URL configuration
   - Verify WebSocket endpoint availability
   - Review firewall/proxy settings

2. **High error rates**
   - Check system resource usage
   - Review recent configuration changes
   - Analyze error patterns in logs

3. **Recovery failures**
   - Verify backup data integrity
   - Check service dependencies
   - Review recovery strategy configuration

### Debug Mode

Enable detailed logging:

```bash
DEBUG=true NODE_ENV=development node src/index.js
```

### Manual Recovery

Emergency recovery procedures:

```bash
# Force circuit breaker reset
curl -X POST http://localhost:8080/error-coordination/reset-breakers

# Emergency stop
curl -X POST http://localhost:8080/foundation-repair/stop

# System health check
curl http://localhost:8080/health
```

## Performance Metrics

### Target SLAs

- **Error Detection**: < 30 seconds
- **Recovery Initiation**: < 60 seconds
- **Mean Time to Recovery**: < 5 minutes
- **Availability**: > 99.9%
- **False Positive Rate**: < 5%

### Optimization

The system continuously learns and optimizes:
- Pattern recognition for proactive prevention
- Recovery strategy effectiveness analysis
- Circuit breaker threshold tuning
- Alert accuracy improvement

## Security Considerations

1. **Error logs** may contain sensitive information - ensure proper access controls
2. **API endpoints** should be authenticated in production
3. **WebSocket connections** should use secure protocols (WSS)
4. **Recovery operations** should validate permissions before execution

---

For additional support or advanced configuration, refer to the source code documentation in `/src/error-coordination/` or contact the development team.