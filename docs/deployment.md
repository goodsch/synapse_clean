# Synapse Production Deployment Guide

Complete guide for deploying Synapse to production with Docker Compose.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Quick Start](#quick-start)
3. [Detailed Configuration](#detailed-configuration)
4. [Deployment](#deployment)
5. [Post-Deployment](#post-deployment)
6. [Maintenance](#maintenance)
7. [Monitoring](#monitoring)
8. [Troubleshooting](#troubleshooting)
9. [Search Feature Deployment Plan](#search-feature-deployment-plan)

## Prerequisites

### System Requirements

**Minimum**:
- CPU: 4 cores
- RAM: 8GB
- Disk: 50GB SSD
- OS: Ubuntu 20.04+ / Debian 11+ / CentOS 8+

**Recommended**:
- CPU: 8+ cores
- RAM: 16GB+
- Disk: 100GB+ SSD
- OS: Ubuntu 22.04 LTS

### Software Requirements

```bash
# Update system
sudo apt-get update && sudo apt-get upgrade -y

# Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker $USER

# Install Docker Compose
sudo apt-get install docker-compose-plugin

# Verify installation
docker --version
docker compose version
```

### Network Requirements

**Required Ports**:
- `80` - HTTP (nginx)
- `443` - HTTPS (nginx)
- `3000` - Main API (internal/external)
- `8000` - Cortex API (internal/external)
- `8001` - Neural API (internal/external)

**Optional Ports** (for external access):
- `5432` - PostgreSQL
- `6379` - Redis
- `7474` - Neo4j HTTP
- `7687` - Neo4j Bolt
- `6333` - Qdrant REST
- `6334` - Qdrant gRPC

## Quick Start

### 1. Clone and Setup

```bash
cd /path/to/synapse

# Create required directories
mkdir -p data/{postgres,neo4j,qdrant} logs backups config/ssl
```

### 2. Configure Environment

```bash
# Copy example configuration
cp .env.production.example .env.production

# Generate secrets
export JWT_SECRET=$(openssl rand -base64 64)
export SESSION_SECRET=$(openssl rand -base64 64)
export DB_PASSWORD=$(openssl rand -base64 32)
export NEO4J_PASSWORD=$(openssl rand -base64 32)

# Update .env.production with generated secrets
sed -i "s|JWT_SECRET=.*|JWT_SECRET=$JWT_SECRET|" .env.production
sed -i "s|SESSION_SECRET=.*|SESSION_SECRET=$SESSION_SECRET|" .env.production
sed -i "s|DB_PASSWORD=.*|DB_PASSWORD=$DB_PASSWORD|" .env.production
sed -i "s|NEO4J_PASSWORD=.*|NEO4J_PASSWORD=$NEO4J_PASSWORD|" .env.production
```

### 3. Deploy

```bash
# Run deployment script
./scripts/deploy-prod.sh
```

That's it! The system will:
- ✅ Validate configuration
- ✅ Build Docker images
- ✅ Start all 8 services
- ✅ Run health checks
- ✅ Create backups

## Detailed Configuration

### Environment Variables

Edit `.env.production` and configure:

#### Required Variables

```bash
# Database passwords (MUST be changed)
DB_PASSWORD=your-secure-password-here
NEO4J_PASSWORD=your-secure-neo4j-password
REDIS_PASSWORD=optional-redis-password

# Application secrets (MUST be changed)
JWT_SECRET=your-jwt-secret-from-openssl
SESSION_SECRET=your-session-secret-from-openssl
```

#### Optional Variables

```bash
# Domain configuration
DOMAIN=synapse.yourdomain.com
CERTBOT_EMAIL=admin@yourdomain.com

# Performance tuning
UVICORN_WORKERS=2
NODE_WORKERS=2
POSTGRES_MEMORY=2G
NEO4J_MEMORY=2G
CORTEX_MEMORY=4G

# Logging
LOG_LEVEL=info
LOG_FORMAT=json
LOG_RETENTION_DAYS=30
```

### SSL/TLS Configuration

#### Option 1: Let\'s Encrypt (Recommended for Production)

```bash
# Install certbot
sudo apt-get install certbot python3-certbot-nginx

# Stop nginx temporarily
docker-compose -f docker-compose.prod.yml stop nginx

# Get certificate
sudo certbot certonly --standalone \
  -d synapse.yourdomain.com \
  --email admin@yourdomain.com \
  --agree-tos

# Update nginx config
# Edit config/nginx/conf.d/synapse-prod.conf:
ssl_certificate /etc/letsencrypt/live/synapse.yourdomain.com/fullchain.pem;
ssl_certificate_key /etc/letsencrypt/live/synapse.yourdomain.com/privkey.pem;

# Mount certificates in docker-compose.prod.yml:
volumes:
  - /etc/letsencrypt:/etc/letsencrypt:ro

# Restart nginx
docker-compose -f docker-compose.prod.yml start nginx
```

#### Option 2: Self-Signed (Development/Testing)

```bash
# Generate certificate
mkdir -p config/ssl
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout config/ssl/synapse.key \
  -out config/ssl/synapse.crt \
  -subj "/CN=localhost"

# Already configured in nginx
```

### Nginx Configuration

The production nginx config includes:
- ✅ SSL/TLS with modern ciphers
- ✅ Rate limiting
- ✅ Security headers
- ✅ WebSocket support
- ✅ Gzip compression
- ✅ Static asset caching
- ✅ Upload size limits

To customize, edit `config/nginx/conf.d/synapse-prod.conf`.

## Deployment

### Standard Deployment

```bash
# Deploy complete system
./scripts/deploy-prod.sh

# Monitor deployment
./scripts/health-check.sh --monitor 10
```

### Staged Deployment

```bash
# Start databases first
docker-compose -f docker-compose.prod.yml up -d postgres redis neo4j qdrant

# Wait for databases (60 seconds)
sleep 60

# Start applications
docker-compose -f docker-compose.prod.yml up -d cortex neural-api synapse neurogarden

# Wait for applications (30 seconds)
sleep 30

# Start nginx
docker-compose -f docker-compose.prod.yml up -d nginx
```

### Service Order

The correct startup order is:
1. **Databases**: postgres, redis, neo4j, qdrant
2. **Processing**: cortex, neural-api
3. **Coordination**: synapse
4. **Frontend**: neurogarden
5. **Proxy**: nginx

## Post-Deployment

### Verify Services

```bash
# Check all services
./scripts/health-check.sh

# Test endpoints
curl http://localhost:3000/health  # Main API
curl http://localhost:8000/health  # Cortex
curl http://localhost:8001/health  # Neural API
curl http://localhost:80/health    # Nginx

# Access Neo4j browser
open http://localhost:7474

# Access NeuroGarden UI
open http://localhost
```

### Initialize Databases

```bash
# PostgreSQL schema is auto-initialized via init scripts

# Create Neo4j indexes
docker-compose -f docker-compose.prod.yml exec neo4j \
  cypher-shell -u neo4j -p "$NEO4J_PASSWORD" \
  "CREATE INDEX IF NOT EXISTS FOR (n:Entity) ON (n.id)"

# Create Qdrant collections (auto-initialized by application)
```

### Configure Firewall

```bash
# Allow HTTP/HTTPS
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# Optional: Allow direct API access
sudo ufw allow 3000/tcp
sudo ufw allow 8000/tcp
sudo ufw allow 8001/tcp

# Enable firewall
sudo ufw enable
```

## Maintenance

### Regular Backups

```bash
# Create backup directory
mkdir -p backups

# Manual backup
docker-compose -f docker-compose.prod.yml exec -T postgres \
  pg_dumpall -U cortex > backups/postgres-$(date +%Y%m%d).sql

# Automated daily backups (cron)
echo "0 2 * * * cd /path/to/synapse && ./scripts/backup.sh" | crontab -
```

### Updates

```bash
# Pull latest changes
git pull

# Rebuild images
docker-compose -f docker-compose.prod.yml build --no-cache

# Deploy with zero downtime
./scripts/deploy-prod.sh
```

### Log Management

```bash
# View logs
docker-compose -f docker-compose.prod.yml logs -f [service]

# Rotate logs (automatic with json-file driver)
# Configured in docker-compose.prod.yml:
# max-size: 10m
# max-file: 3

# Clean old logs
find logs/ -name "*.log" -mtime +30 -delete
```

### Database Maintenance

```bash
# PostgreSQL vacuum
docker-compose -f docker-compose.prod.yml exec postgres \
  vacuumdb -U cortex -d synapse --analyze

# Neo4j consistency check
docker-compose -f docker-compose.prod.yml exec neo4j \
  neo4j-admin check-consistency --database=neo4j

# Qdrant optimize
curl -X POST http://localhost:6333/collections/entities/optimize
```

## Monitoring

### Health Checks

```bash
# Continuous monitoring
./scripts/health-check.sh --monitor 30

# One-time check
./scripts/health-check.sh
```

### Resource Monitoring

```bash
# Container stats
docker stats

# Disk usage
docker system df -v

# Volume sizes
docker volume ls | grep synapse | xargs docker volume inspect | grep Mountpoint
```

### Log Monitoring

```bash
# Watch for errors
docker-compose -f docker-compose.prod.yml logs -f | grep -i "error\|exception"

# Service-specific logs
docker-compose -f docker-compose.prod.yml logs -f cortex
docker-compose -f docker-compose.prod.yml logs -f neural-api
```

### Alerting

Set up alerts for:
- ❌ Service health failures
- ❌ High memory usage (>80%)
- ❌ High CPU usage (>80%)
- ❌ Disk space low (<10%)
- ❌ Failed health checks
- ❌ Error rate spikes

## Troubleshooting

See [TROUBLESHOOTING.md](./TROUBLESHOOTING.md) for detailed troubleshooting guide.

### Quick Fixes

```bash
# Restart a service
docker-compose -f docker-compose.prod.yml restart [service]

# Rebuild a service
docker-compose -f docker-compose.prod.yml up -d --build [service]

# View recent logs
docker-compose -f docker-compose.prod.yml logs --tail=100 [service]

# Access container shell
docker-compose -f docker-compose.prod.yml exec [service] sh
```

### Emergency Recovery

```bash
# Rollback to previous version
./scripts/rollback.sh

# Complete system restart
docker-compose -f docker-compose.prod.yml restart

# Nuclear option (destroys data!)
docker-compose -f docker-compose.prod.yml down -v
./scripts/deploy-prod.sh
```

## Search Feature Deployment Plan

This section outlines the deployment plan for the advanced full-text search feature (SYNAP-57) in the Synapse platform.

### 1. Infrastructure Requirements

#### 1.1 Database Requirements

- **PostgreSQL (Primary):** PostgreSQL 15+ with `pg_trgm` and `btree_gin` extensions.
- **Redis (Cache Layer):** Redis 7-alpine for search result caching.

### 2. Configuration Management

- No new environment variables are required for this feature.

### 3. Database Migration Plan

- **Migration File:** `src/database/02-search-indexes.sql`
- **Purpose:** Add full-text search capabilities with tsvector columns and GIN indexes.
- **Execution:** The migration will be executed as part of the deployment script.

### 4. Monitoring & Logging

- New metrics will be added to monitor search latency, throughput, and cache hit rate.
- New alerts will be configured for high search latency and error rates.

### 5. Deployment Strategy

- **Blue-Green Deployment:** Recommended for zero-downtime deployment.

### 6. Health Checks

- New health checks will be added to verify the status of the search indexes and functions.

### 7. Smoke Test Checklist

- Automated and manual smoke tests will be performed to verify the search functionality.
