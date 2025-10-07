# Error Coordination Runbook

## Quick Reference

### Emergency Contacts
- **Slack**: `#synapse-alerts` (immediate response)
- **Escalation**: `#synapse-dev` → `#synapse-alerts` → On-call

### Key Commands
```bash
# Monitor system
node scripts/monitor-errors.js start

# Check status
node scripts/monitor-errors.js status

# Generate report
node scripts/monitor-errors.js report

# Run tests
node scripts/monitor-errors.js test
```

## Common Scenarios

### 1. High Error Rate (> 10 errors/min)

**Symptoms:**
- Dashboard shows elevated error rate
- Multiple Slack alerts in `#synapse-alerts`
- System health degraded

**Immediate Actions:**
1. Check dashboard for error patterns:
   ```bash
   node scripts/monitor-errors.js report
   ```

2. Identify error types:
   ```javascript
   const dashboard = await getDashboard();
   const errorTypes = dashboard.recentErrors.map(e => e.type);
   console.log('Error types:', new Set(errorTypes));
   ```

3. Check for common causes:
   - Database connection issues
   - API rate limiting
   - Network problems
   - Resource exhaustion

4. Apply circuit breakers if needed:
   ```javascript
   const breaker = errorCoordination.circuitBreakerManager.getBreaker('problematic-service');
   breaker.forceState('OPEN'); // Temporarily disable
   ```

5. Investigate root cause:
   - Check logs: `tail -f logs/error-coordination/error-coordination.log`
   - Review recent deployments
   - Check external service status

**Recovery:**
1. Fix underlying issue
2. Reset circuit breaker: `breaker.reset()`
3. Monitor for 15 minutes
4. If stable, document in Plane issue

### 2. Low Recovery Rate (< 80%)

**Symptoms:**
- Recovery success rate below 80%
- Many errors stuck in "active" status
- MTTR increasing

**Immediate Actions:**
1. Check which recovery strategies are failing:
   ```bash
   node scripts/monitor-errors.js report | grep "Recovery"
   ```

2. Review recent failed recoveries:
   ```javascript
   const errors = dashboard.recentErrors.filter(e => e.status !== 'recovered');
   console.log('Failed recoveries:', errors);
   ```

3. Common recovery failures:
   - **Service Restart**: Check if service is actually restarting
   - **State Rollback**: Verify backup availability
   - **Data Repair**: Check file permissions
   - **Alternative Path**: Ensure alternatives exist

4. Manual intervention:
   ```javascript
   // Manually trigger recovery
   const errorEntry = coordinator.state.errors.get(errorId);
   await coordinator.initiateRecovery(errorEntry);
   ```

**Recovery:**
1. Fix blocking issues (permissions, paths, etc.)
2. Enhance recovery strategies
3. Test recovery procedures
4. Monitor recovery rate for 30 minutes
5. Update documentation

### 3. Circuit Breaker Open

**Symptoms:**
- Circuit breaker dashboard shows "OPEN" state
- Fallback responses being returned
- Slack alert about open circuit breaker

**Immediate Actions:**
1. Check which service is affected:
   ```bash
   node scripts/monitor-errors.js status | grep "Circuit"
   ```

2. Review failure history:
   ```javascript
   const breaker = circuitBreakerManager.getBreaker('service-name');
   const metrics = breaker.getMetrics();
   console.log('Failures:', metrics.failureCount);
   console.log('Last failure:', new Date(metrics.lastFailureTime));
   ```

3. Investigate service health:
   - Check service logs
   - Test service endpoint directly
   - Verify dependencies (database, network, etc.)

4. Wait for automatic recovery or force half-open:
   ```javascript
   breaker.forceState('HALF_OPEN');
   ```

**Recovery:**
1. Fix service issue
2. Wait for circuit breaker recovery (automatic)
3. Monitor successful requests
4. Circuit breaker should close automatically
5. Document root cause in Plane

### 4. Cascade Failure Detection

**Symptoms:**
- Multiple correlated errors
- Dashboard shows cascade prevention active
- Multiple services failing simultaneously

**Immediate Actions:**
1. **DO NOT PANIC** - System has isolated the failure
2. Check correlation graph:
   ```javascript
   const report = await errorCoordination.generateReport();
   const correlations = report.coordinatorReport.patterns.correlations;
   ```

3. Identify primary failure:
   - Look for earliest error in cascade
   - Check which service started failing first
   - Trace dependency chain

4. System automatically:
   - Activates circuit breakers
   - Implements bulkhead pattern
   - Enables rate limiting
   - Isolates affected components

5. Focus on root cause:
   - Fix primary failing service
   - Other services should recover automatically

**Recovery:**
1. Fix root cause service
2. Monitor cascade recovery
3. Verify all circuit breakers close
4. Check system health returns to "healthy"
5. Post-mortem analysis

### 5. Memory/Resource Exhaustion

**Symptoms:**
- High memory usage (> 80%)
- Event loop delays
- Slow error processing

**Immediate Actions:**
1. Check resource metrics:
   ```bash
   node scripts/monitor-errors.js status
   ```

2. Identify memory leak:
   ```javascript
   const memUsage = process.memoryUsage();
   console.log('Heap used:', (memUsage.heapUsed / 1024 / 1024).toFixed(2), 'MB');
   ```

3. Emergency memory cleanup:
   ```javascript
   // Force garbage collection if enabled
   if (global.gc) {
       global.gc();
   }

   // Clear old error history
   coordinator.state.errors.forEach((error, id) => {
       if (Date.now() - error.timestamp > 3600000) { // 1 hour old
           coordinator.state.errors.delete(id);
       }
   });
   ```

4. If critical, restart service:
   ```bash
   pm2 restart synapse-error-coordinator
   ```

**Recovery:**
1. Investigate memory leak source
2. Implement fix
3. Deploy updated version
4. Monitor memory usage for 24 hours
5. Set up memory alerts

### 6. Integration Failures (Slack/Plane)

**Symptoms:**
- Errors not appearing in Slack
- Plane issues not created
- Integration warnings in logs

**Immediate Actions:**
1. Check integration configuration:
   ```bash
   # Verify environment variables
   echo $SLACK_WEBHOOK_URL
   echo $PLANE_API_TOKEN
   ```

2. Test Slack webhook:
   ```bash
   curl -X POST $SLACK_WEBHOOK_URL \
     -H 'Content-Type: application/json' \
     -d '{"text": "Test notification from error coordinator"}'
   ```

3. Test Plane API:
   ```bash
   curl -H "Authorization: Bearer $PLANE_API_TOKEN" \
     "$PLANE_API_URL/workspaces/synapse/projects/"
   ```

4. Fallback mode:
   - System continues working without notifications
   - Errors logged to file
   - Manual reporting required

**Recovery:**
1. Fix integration credentials
2. Restart error coordination system
3. Verify notifications work
4. Review missed errors and create issues manually

## Escalation Procedures

### Level 1: Automatic
- System handles automatically
- Circuit breakers, retries, fallbacks
- No human intervention needed

### Level 2: Alert
- Slack notification to `#synapse-dev`
- Team investigates during business hours
- Response time: < 1 hour

### Level 3: Urgent
- Slack notification to `#synapse-alerts`
- Plane high-priority issue created
- Team investigates immediately
- Response time: < 15 minutes

### Level 4: Critical
- Slack @channel notification
- Emergency on-call page
- Multiple systems affected
- Response time: < 5 minutes
- War room if needed

## Preventive Maintenance

### Daily
- Review dashboard trends
- Check for increasing error rates
- Verify all circuit breakers closed
- Review Slack notifications

### Weekly
- Generate comprehensive report
- Analyze error patterns
- Review recovery strategies
- Update documentation

### Monthly
- Full system health review
- Test disaster recovery procedures
- Update runbook
- Train team on new patterns
- Review and optimize thresholds

## Performance Tuning

### Error Detection
```javascript
// Adjust detection threshold
errorCoordination.config.errorDetectionThreshold = 15000; // 15 seconds
```

### Recovery Strategies
```javascript
// Increase retry attempts for critical services
errorCoordination.config.maxRetryAttempts = 5;

// Adjust recovery timeout
recoveryStrategies.config.serviceRestartTimeout = 60000; // 1 minute
```

### Circuit Breakers
```javascript
// More sensitive circuit breaker
const breaker = circuitBreakerManager.getBreaker('sensitive-service', {
    failureThreshold: 3,
    recoveryTimeout: 30000,
    expectedFailureRate: 0.05
});
```

## Monitoring Best Practices

### 1. Regular Health Checks
- Monitor dashboard every hour
- Review Slack notifications promptly
- Check Plane issues daily

### 2. Proactive Alerting
- Set up threshold alerts
- Monitor trend changes
- Track recovery rate

### 3. Documentation
- Document all incidents
- Update runbook with new patterns
- Share lessons learned

### 4. Testing
- Test recovery procedures monthly
- Simulate failure scenarios
- Validate circuit breakers

## Troubleshooting Tips

### System Not Starting
```bash
# Check logs
cat logs/error-coordination/error-coordination.log

# Verify directories
ls -la logs backups config memory

# Test initialization
node scripts/monitor-errors.js test
```

### Slow Performance
```bash
# Check system resources
node scripts/monitor-errors.js status

# Review error history size
# Large history = slow queries

# Clear old errors (> 24 hours)
```

### High False Positive Rate
```javascript
// Adjust severity thresholds
coordinator.assessSeverity = (error, context) => {
    // Custom logic to reduce false positives
    if (error.code === 'EXPECTED_ERROR') return 1;
    // ... existing logic
};
```

## Recovery Commands

### Reset System
```javascript
// Emergency reset (use with caution)
await errorCoordination.destroy();
await errorCoordination.initialize();
```

### Clear Error History
```javascript
// Clear old errors
coordinator.state.errors.clear();
coordinator.metrics.errorsHandled = 0;
```

### Reset Circuit Breakers
```javascript
// Reset all breakers
circuitBreakerManager.resetAll();
```

## Contact Information

### Team
- **Primary**: @error-coordination-team
- **Secondary**: @platform-team
- **Escalation**: @engineering-leads

### Resources
- Documentation: `/docs/error-coordination/`
- Plane Project: [Synapse Error Coordination](http://192.168.86.60:8887/synapse/projects/67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13)
- Slack: `#synapse-alerts`, `#synapse-dev`

### On-Call
- Schedule: Plane rotation
- Response time: < 15 minutes for critical
- Backup: Platform team

## Appendix

### Error Severity Levels
1. **Level 1 (Low)**: Minor issues, automatic recovery
2. **Level 2 (Medium)**: Requires monitoring, may need intervention
3. **Level 3 (High)**: Service degradation, immediate investigation
4. **Level 4 (Critical)**: Service outage, emergency response
5. **Level 5 (Emergency)**: Multiple services down, war room

### Circuit Breaker States
- **CLOSED**: Normal operation
- **OPEN**: Too many failures, using fallback
- **HALF_OPEN**: Testing if service recovered

### Recovery Strategies
- **restart-service**: Restart failed service
- **rollback-state**: Restore from backup
- **repair-data**: Fix corrupted data
- **alternative-path**: Use backup resource
- **graceful-degradation**: Reduce functionality