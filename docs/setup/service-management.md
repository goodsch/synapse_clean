# Synapse Service Management

Complete guide for managing Synapse backend services.

## Quick Commands

### Check Service Status
```bash
npm run services
# or
./scripts/service-manager.sh status
```

### Start All Services
```bash
npm run services:start
# or
./scripts/service-manager.sh start
```

### Stop All Services
```bash
npm run services:stop
# or
./scripts/service-manager.sh stop
```

### Health Check
```bash
npm run health
# or
./scripts/health-check.sh check
```

## Test Endpoints

### Main Coordinator
```bash
# Root info
curl http://localhost:8080/

# Health check
curl http://localhost:8080/health

# System metrics
curl http://localhost:8080/metrics
```

### Neural API
```bash
# Health check
curl http://localhost:8001/health

# Process text
curl -X POST http://localhost:8001/process \
  -H "Content-Type: application/json" \
  -d '{"text":"Hello world"}'

# API Documentation
open http://localhost:8001/docs
```

### NeuroGarden
```bash
# Frontend
open http://localhost:5173/
```

---

## Overview

Synapse consists of three main services:
1. **Main Coordinator** (Port 8080) - Node.js orchestrator with WebSocket support
2. **Neural API** (Port 8001) - Python FastAPI for neural processing
3. **NeuroGarden** (Port 5173) - Vue.js frontend application

## Service Manager Script

The `service-manager.sh` script provides comprehensive service management:

### Commands

```bash
# Start services
./scripts/service-manager.sh start              # Start all services
./scripts/service-manager.sh start main         # Start main coordinator only
./scripts/service-manager.sh start neural-api   # Start neural API only
./scripts/service-manager.sh start neurogarden  # Start NeuroGarden only

# Stop services
./scripts/service-manager.sh stop               # Stop all services
./scripts/service-manager.sh stop main          # Stop specific service

# Restart services
./scripts/service-manager.sh restart            # Restart all services
./scripts/service-manager.sh restart neural-api # Restart specific service

# View status
./scripts/service-manager.sh status             # Show service status

# Health check
./scripts/service-manager.sh health             # Detailed health check

# View logs
./scripts/service-manager.sh logs               # View all logs
./scripts/service-manager.sh logs main          # View specific service logs
```

### Service Information

| Service | Port | Type | Description |
|---|---|---|---|
| main | 8080 | Node.js | Main coordinator with WebSocket |
| neural-api | 8001 | Python | Neural processing API |
| neurogarden | 5173 | Vite | Frontend application |
| cortex | 8000 | Node.js | Cortex processing (optional) |

## PM2 Process Manager

PM2 provides production-grade process management with auto-restart, clustering, and monitoring.

### Installation

```bash
npm install -g pm2
```

### PM2 Commands

```bash
# Start all services with PM2
npm run pm2:start
# or
pm2 start config/pm2.config.js

# Stop services
npm run pm2:stop
pm2 stop all

# Restart services
npm run pm2:restart
pm2 restart all

# View logs
npm run pm2:logs
pm2 logs

# Monitor services
npm run pm2:monit
pm2 monit

# View detailed status
pm2 list
pm2 status

# View specific service
pm2 show synapse-main
pm2 show synapse-neural-api
pm2 show synapse-neurogarden
```

### PM2 Configuration

The PM2 configuration is in `config/pm2.config.js`:

**Development Mode:**
- Single instance per service
- Fork mode for easier debugging
- Auto-restart on failure

**Production Mode:**
```bash
pm2 start config/pm2.config.js --env production
```
- Cluster mode for Node.js services
- Multiple instances for load balancing
- Advanced monitoring

## Health Checks

### Health Check Script

The `health-check.sh` script provides comprehensive health monitoring:

```bash
# One-time check
./scripts/health-check.sh check
npm run health

# Continuous monitoring (refreshes every 5 seconds)
./scripts/health-check.sh watch
npm run health:watch

# Check individual services
./scripts/health-check.sh main
./scripts/health-check.sh neural
./scripts/health-check.sh neurogarden
```

### Health Endpoints

**Main Coordinator:**
```bash
curl http://localhost:8080/health
```

**Neural API:**
```bash
curl http://localhost:8001/health
```

**NeuroGarden:**
```bash
curl http://localhost:5173/
```

### Health Status Indicators

- ✅ **HEALTHY** - Service is running and all checks pass
- ⚠️  **WARNING** - Service is running but degraded
- ❌ **DOWN** - Service is not responding

## Service Dependencies

Services should be started in dependency order:

1. **Neural API** (8001) - Independent, can start first
2. **Main Coordinator** (8080) - Depends on Neural API
3. **NeuroGarden** (5173) - Depends on Main Coordinator

The service manager handles this automatically.

## Logs

### Log Locations

**Manual Start:**
- Main: `logs/main_server.log`
- Neural API: `logs/neural_api.log`

**PM2 Start:**
- Main: `logs/pm2-main-out.log`, `logs/pm2-main-error.log`
- Neural API: `logs/pm2-neural-api-out.log`, `logs/pm2-neural-api-error.log`
- NeuroGarden: `logs/pm2-neurogarden-out.log`, `logs/pm2-neurogarden-error.log`

### Viewing Logs

```bash
# All logs
tail -f logs/*.log

# Specific service
tail -f logs/main_server.log
tail -f logs/neural_api.log

# PM2 logs
pm2 logs
pm2 logs synapse-main
pm2 logs synapse-neural-api
```

## Troubleshooting

### Port Already in Use

```bash
# Find process using port
lsof -i :8080
lsof -i :8001
lsof -i :5173

# Kill process
kill -9 <PID>

# Or use service manager to clean up
./scripts/service-manager.sh stop
```

### Service Won't Start

1. Check logs for errors:
   ```bash
   tail -f logs/*.log
   ```

2. Verify dependencies:
   ```bash
   # Node.js dependencies
   npm install

   # Python dependencies
   pip3 install fastapi uvicorn aiohttp pydantic python-dotenv
   ```

3. Check port availability:
   ```bash
   lsof -i :8080 :8001 :5173
   ```

4. Verify environment variables:
   ```bash
   cat .env
   ```

### Service Crashes

1. Check PM2 logs:
   ```bash
   pm2 logs --err
   ```

2. View crash details:
   ```bash
   pm2 show synapse-main
   ```

3. Restart with monitoring:
   ```bash
   pm2 restart all
   pm2 monit
   ```

### Database Connection Issues

If services report database connection errors:

1. Check database services:
   ```bash
   # PostgreSQL
   systemctl status postgresql

   # Redis
   systemctl status redis

   # Neo4j
   systemctl status neo4j
   ```

2. Verify connection strings in `.env`

3. Test connections manually:
   ```bash
   # PostgreSQL
   psql -h localhost -U cortex -d synapse

   # Redis
   redis-cli ping
   ```

## Production Deployment

### Using PM2 Ecosystem

```bash
# Start in production mode
pm2 start config/pm2.config.js --env production

# Save process list
pm2 save

# Setup startup script
pm2 startup
# Follow the command it provides

# Monitor
pm2 monit
```

### Using systemd

For production systems, consider creating systemd services:

```bash
# Example: /etc/systemd/system/synapse.service
[Unit]
Description=Synapse Neural Network System
After=network.target postgresql.service redis.service

[Service]
Type=simple
User=synapse
WorkingDirectory=/opt/synapse
ExecStart=/usr/bin/pm2 start config/pm2.config.js --env production --no-daemon
Restart=on-failure
RestartSec=10s

[Install]
WantedBy=multi-user.target
```

## Monitoring

### Real-time Monitoring

```bash
# PM2 monitoring dashboard
pm2 monit

# Watch health checks
npm run health:watch

# View live logs
pm2 logs --lines 100
```

### System Metrics

```bash
# Get system metrics
curl http://localhost:8080/metrics | python3 -m json.tool
```

### Performance Tracking

```bash
# PM2 performance metrics
pm2 show synapse-main
pm2 describe synapse-neural-api

# Memory usage
pm2 list
```

## Best Practices

1. **Use PM2 for production** - Automatic restarts, clustering, and monitoring
2. **Monitor logs regularly** - Check for errors and performance issues
3. **Run health checks** - Automated health monitoring catches issues early
4. **Graceful shutdowns** - Use service manager for clean shutdowns
5. **Database connections** - Ensure databases are running before starting services
6. **Environment variables** - Keep `.env` updated with correct settings
7. **Resource limits** - Monitor memory usage and set appropriate limits
8. **Backup logs** - Rotate and backup logs regularly

## Quick Reference

### Most Used Commands

```bash
# Development
npm run services:start    # Start all services
npm run services:stop     # Stop all services
npm run health           # Health check
npm run services:logs    # View logs

# Production
pm2 start config/pm2.config.js --env production
pm2 save
pm2 monit
pm2 logs
```

### Service URLs

- Main API: http://localhost:8080
- Neural API: http://localhost:8001
- Neural API Docs: http://localhost:8001/docs
- NeuroGarden: http://localhost:5173

### Health Check URLs

- Main: http://localhost:8080/health
- Neural: http://localhost:8001/health
- Metrics: http://localhost:8080/metrics
