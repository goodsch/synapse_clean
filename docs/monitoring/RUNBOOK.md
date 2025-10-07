# Synapse Monitoring Runbook

## Overview

This runbook provides procedures for responding to common alerts and incidents in the Synapse production environment.

## Alert Severity Levels

### Critical (Immediate Action)
- **Response Time**: Immediate
- **Notification**: Slack #synapse-alerts + SMS
- **Examples**: Service down, database unavailable

### High (5 minutes)
- **Response Time**: Within 5 minutes
- **Notification**: Slack #synapse-alerts
- **Examples**: Error rate >5%, response time >1s

### Medium (15 minutes)
- **Response Time**: Within 15 minutes
- **Notification**: Slack #synapse-alerts
- **Examples**: CPU >80%, memory >90%

### Low (1 hour)
- **Response Time**: Within 1 hour
- **Notification**: Slack #synapse-alerts (batched)
- **Examples**: Queue backlog, disk space <20%

## Common Alerts and Responses

### 1. Service Down

**Alert**: `service-down`
**Severity**: Critical
**Symptoms**: Application not responding, uptime = 0

#### Investigation Steps

1. Check if process is running:
   ```bash
   pm2 status
   pm2 logs synapse-main
   ```

2. Check for recent errors:
   ```bash
   tail -100 logs/pm2-main-error.log
   ```

3. Check system resources:
   ```bash
   top
   df -h
   ```

#### Resolution Steps

1. Restart the service:
   ```bash
   pm2 restart synapse-main
   ```

2. If restart fails, check logs for errors:
   ```bash
   pm2 logs synapse-main --lines 100
   ```

3. Check database connectivity:
   ```bash
   curl http://localhost:8080/api/health
   ```

4. If still failing, perform full restart:
   ```bash
   pm2 stop all
   pm2 start config/pm2.config.js
   ```

#### Escalation

If service doesn't recover after restart:
1. Notify team in Slack #synapse-alerts
2. Create incident in Plane (SYNAP project)
3. Start troubleshooting session

---

### 2. Database Unavailable

**Alert**: `database-unavailable`
**Severity**: Critical
**Symptoms**: One or more databases not responding

#### Investigation Steps

1. Identify which database(s) are down:
   ```bash
   curl http://localhost:3001/api/databases
   ```

2. Check PostgreSQL:
   ```bash
   sudo systemctl status postgresql
   psql -U synapse -d synapse -c "SELECT 1"
   ```

3. Check Neo4j:
   ```bash
   sudo systemctl status neo4j
   curl http://localhost:7474
   ```

4. Check Qdrant:
   ```bash
   sudo systemctl status qdrant
   curl http://localhost:6333/collections
   ```

5. Check Redis:
   ```bash
   sudo systemctl status redis
   redis-cli ping
   ```

#### Resolution Steps

**PostgreSQL**:
```bash
sudo systemctl restart postgresql
# Check logs
sudo tail -50 /var/log/postgresql/postgresql-*.log
```

**Neo4j**:
```bash
sudo systemctl restart neo4j
# Check logs
sudo journalctl -u neo4j -n 50
```

**Qdrant**:
```bash
sudo systemctl restart qdrant
# Check logs
sudo journalctl -u qdrant -n 50
```

**Redis**:
```bash
sudo systemctl restart redis
# Check logs
sudo journalctl -u redis -n 50
```

#### Escalation

If database doesn't recover:
1. Check disk space: `df -h`
2. Check for OOM killer: `dmesg | grep -i "out of memory"`
3. Review database logs for errors
4. Consider failover to backup (if available)

---

### 3. High Error Rate

**Alert**: `high-error-rate`
**Severity**: High
**Symptoms**: Error rate >5% of requests

#### Investigation Steps

1. Check recent errors:
   ```bash
   curl http://localhost:3001/api/metrics | jq '.recentErrors'
   ```

2. Check application logs:
   ```bash
   pm2 logs synapse-main --lines 100 | grep -i error
   ```

3. Check error patterns:
   ```bash
   grep ERROR logs/pm2-main-error.log | tail -50
   ```

4. Check for specific error codes:
   ```bash
   curl http://localhost:3001/api/stats/15m | jq '.errors'
   ```

#### Resolution Steps

1. **If database connection errors**:
   - Check database connectivity (see Database Unavailable)
   - Check connection pool settings
   - Restart application if needed

2. **If validation errors**:
   - Check recent code deployments
   - Review input validation logic
   - Check for malformed requests

3. **If timeout errors**:
   - Check external service availability
   - Review timeout configurations
   - Check network latency

4. **If out of memory errors**:
   - Check memory usage: `curl http://localhost:3001/api/metrics`
   - Restart application if needed
   - Consider increasing memory limits

#### Prevention

- Review error logs daily
- Set up error tracking (e.g., Sentry)
- Implement circuit breakers for external services
- Add retry logic with exponential backoff

---

### 4. Slow Response Time

**Alert**: `slow-response`
**Severity**: High
**Symptoms**: Average response time >1s

#### Investigation Steps

1. Check current response times:
   ```bash
   curl http://localhost:3001/api/stats/5m | jq '.requests.avgResponseTime'
   ```

2. Identify slow endpoints:
   ```bash
   grep "Slow request" logs/pm2-main-out.log | tail -20
   ```

3. Check system resources:
   ```bash
   top -b -n 1 | head -20
   ```

4. Check database performance:
   ```bash
   curl http://localhost:3001/api/databases
   ```

#### Resolution Steps

1. **If database is slow**:
   - Check database connections pool
   - Review slow queries
   - Consider adding indexes
   - Check for lock contention

2. **If CPU is high**:
   - Identify CPU-intensive operations
   - Consider scaling horizontally
   - Review algorithmic complexity

3. **If memory is high**:
   - Check for memory leaks
   - Review caching strategies
   - Consider increasing memory

4. **If network is slow**:
   - Check external service latency
   - Review timeout configurations
   - Consider caching external responses

#### Prevention

- Set up performance monitoring
- Implement caching where appropriate
- Use connection pooling
- Optimize database queries
- Add response time SLOs

---

### 5. High CPU Usage

**Alert**: `high-cpu`
**Severity**: Medium
**Symptoms**: CPU usage >80%

#### Investigation Steps

1. Check current CPU usage:
   ```bash
   top -b -n 1 | head -20
   ```

2. Identify CPU-intensive processes:
   ```bash
   ps aux --sort=-%cpu | head -10
   ```

3. Check application CPU usage:
   ```bash
   pm2 monit
   ```

4. Check for infinite loops or stuck processes:
   ```bash
   pm2 logs synapse-main --lines 100
   ```

#### Resolution Steps

1. **If spike is temporary**:
   - Monitor for 5-10 minutes
   - CPU should return to normal after peak

2. **If sustained high CPU**:
   - Review recent code changes
   - Check for inefficient algorithms
   - Consider scaling horizontally

3. **If external process consuming CPU**:
   - Identify and stop/restart process
   - Review process configuration

4. **Emergency response**:
   ```bash
   # Restart application
   pm2 restart synapse-main
   ```

#### Prevention

- Profile application performance
- Optimize hot paths
- Use caching to reduce computation
- Consider horizontal scaling
- Set up auto-scaling if using cloud

---

### 6. High Memory Usage

**Alert**: `high-memory`
**Severity**: Medium
**Symptoms**: Memory usage >90%

#### Investigation Steps

1. Check current memory usage:
   ```bash
   free -h
   ```

2. Check process memory:
   ```bash
   ps aux --sort=-%mem | head -10
   ```

3. Check application memory:
   ```bash
   curl http://localhost:3001/api/metrics | jq '.application.memory'
   ```

4. Check for memory leaks:
   ```bash
   pm2 logs synapse-main | grep -i "memory"
   ```

#### Resolution Steps

1. **If application is consuming too much**:
   ```bash
   # Check heap usage
   curl http://localhost:3001/api/metrics | jq '.application.memory.heapUsed'

   # Restart if needed (will trigger PM2 auto-restart at 500MB)
   pm2 restart synapse-main
   ```

2. **If system memory is low**:
   - Identify and stop unnecessary processes
   - Clear page cache if safe:
     ```bash
     sudo sync && sudo sysctl vm.drop_caches=3
     ```

3. **If memory leak suspected**:
   - Take heap snapshot for analysis
   - Review recent code changes
   - Check for unclosed connections/streams

#### Prevention

- Set max memory restart in PM2 config
- Monitor memory trends
- Review code for leaks
- Implement proper cleanup in error handlers
- Use memory profiling tools

---

## Monitoring Dashboard

### Accessing the Dashboard

1. **Web UI**: http://localhost:3001
2. **API**: http://localhost:3001/api/
3. **Real-time**: WebSocket connection (Socket.IO)

### Dashboard Features

- **Real-time metrics**: CPU, memory, requests, errors
- **Database status**: Connection health, pool stats
- **Active alerts**: Current issues requiring attention
- **Historical data**: Charts for trends and patterns

### API Endpoints

```bash
# Health check
curl http://localhost:3001/api/health

# Current metrics
curl http://localhost:3001/api/metrics

# Statistics (5m, 15m, 1h, 24h)
curl http://localhost:3001/api/stats/1h

# Database status
curl http://localhost:3001/api/databases

# Active alerts
curl http://localhost:3001/api/alerts

# Alert history
curl http://localhost:3001/api/alerts/history?limit=50
```

---

## Slack Integration

### Channels

- **#synapse-alerts**: All alerts and incidents
- **#synapse-status**: Regular status updates
- **#synapse-ops**: Operations and maintenance

### Alert Format

```
🚨 Service Down
Severity: CRITICAL
Message: Service is down or not responding
Time: 2025-09-29 10:30:45

[View Dashboard] [View Logs]
```

### Notification Rules

- **Critical**: Immediate notification + SMS
- **High**: Notification within 5 minutes
- **Medium**: Notification within 15 minutes
- **Low**: Batched hourly notifications

---

## Log Files

### Application Logs

```bash
# PM2 logs
logs/pm2-main-out.log         # Standard output
logs/pm2-main-error.log       # Error output
logs/pm2-neural-api-out.log   # Neural API output
logs/pm2-neural-api-error.log # Neural API errors

# View logs
pm2 logs
pm2 logs synapse-main
pm2 logs synapse-neural-api

# Tail logs
tail -f logs/pm2-main-out.log
```

### System Logs

```bash
# System journal
sudo journalctl -u synapse

# Database logs
sudo tail -f /var/log/postgresql/postgresql-*.log
sudo journalctl -u neo4j
sudo journalctl -u qdrant
sudo journalctl -u redis
```

---

## Escalation Procedures

### Level 1: Automated Response
- Alerts trigger automatically
- Documented procedures applied
- System attempts self-healing

### Level 2: On-Call Response
- On-call engineer notified
- Manual intervention required
- Follow runbook procedures

### Level 3: Team Escalation
- Multiple team members engaged
- Complex troubleshooting required
- Consider external support

### Level 4: Critical Incident
- All hands on deck
- Executive notification
- Customer communication plan

---

## Health Checks

### Application Health

```bash
# Main service
curl http://localhost:8080/health

# Neural API
curl http://localhost:8001/health

# Monitoring dashboard
curl http://localhost:3001/api/health
```

### Database Health

```bash
# PostgreSQL
psql -U synapse -d synapse -c "SELECT 1"

# Neo4j
curl http://localhost:7474

# Qdrant
curl http://localhost:6333/collections

# Redis
redis-cli ping
```

### Full System Check

```bash
# Run health check script
./scripts/health-check.sh check

# Watch mode (continuous monitoring)
./scripts/health-check.sh watch
```

---

## Performance Benchmarks

### Expected Metrics

- **CPU Usage**: <60% average, <80% peak
- **Memory Usage**: <70% average, <90% peak
- **Response Time**: <200ms average, <1s p99
- **Error Rate**: <1% average, <5% peak
- **Database Response**: <50ms average, <200ms p99

### Load Testing

```bash
# Install artillery
npm install -g artillery

# Run load test
artillery quick --count 100 --num 10 http://localhost:8080/api/health
```

---

## Maintenance Windows

### Scheduled Maintenance

1. **Announce** in #synapse-status 24h advance
2. **Create** maintenance ticket in Plane
3. **Schedule** during low-traffic period
4. **Prepare** rollback plan
5. **Execute** maintenance
6. **Verify** system health
7. **Close** maintenance ticket

### Emergency Maintenance

1. **Notify** team immediately
2. **Create** incident ticket
3. **Execute** fix
4. **Verify** system health
5. **Post-mortem** after resolution

---

## Backup and Recovery

### Database Backups

```bash
# PostgreSQL backup
pg_dump -U synapse synapse > backup.sql

# Neo4j backup
neo4j-admin dump --database=neo4j --to=backup.dump

# Qdrant backup
curl -X POST http://localhost:6333/collections/{collection_name}/snapshots
```

### Restore Procedures

```bash
# PostgreSQL restore
psql -U synapse synapse < backup.sql

# Neo4j restore
neo4j-admin load --from=backup.dump --database=neo4j --force

# Qdrant restore
# Upload snapshot file via API
```

---

## Contacts

### On-Call Rotation
- **Primary**: Check PagerDuty schedule
- **Secondary**: Check PagerDuty schedule

### Team Contacts
- **Slack**: #synapse-alerts
- **Email**: synapse-team@example.com
- **Phone**: Emergency only

### External Support
- **Cloud Provider**: Support portal
- **Database Vendor**: Support portal
- **Monitoring Tool**: Support portal

---

## Additional Resources

- **Architecture Docs**: `/docs/architecture/`
- **API Documentation**: `/docs/api/`
- **Deployment Guide**: `/docs/deployment.md`
- **Troubleshooting**: `/docs/TROUBLESHOOTING.md`

---

**Last Updated**: 2025-09-29
**Document Owner**: DevOps Team
**Review Cycle**: Monthly