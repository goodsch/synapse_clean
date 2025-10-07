# Environment Configuration Guide

## Overview

Synapse uses environment-specific configuration files to manage different deployment targets (development, staging, production). This guide covers configuration management, secret handling, and environment setup.

## Configuration Files

### Directory Structure

```
synapse/
├── .env                      # Local development (gitignored)
├── .env.example             # Template for local setup
├── .env.staging             # Staging configuration (gitignored)
├── .env.production          # Production configuration (gitignored)
├── .env.production.example  # Production template
├── config/
│   ├── database.config.js   # Database connection pooling
│   ├── nginx/
│   │   ├── nginx.conf       # Main Nginx config
│   │   ├── sites-available/
│   │   │   ├── staging.conf
│   │   │   └── production.conf
│   └── monitoring.config.js # Monitoring & health checks
└── docker-compose.prod.yml  # Production Docker Compose
```

## Environment Configurations

### Development Environment

**File:** `.env`

```bash
# Application
NODE_ENV=development
PORT=3000
LOG_LEVEL=debug

# PostgreSQL
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DB=synapse_dev
POSTGRES_USER=synapse
POSTGRES_PASSWORD=dev_password
POSTGRES_MAX_CONNECTIONS=10

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_DB=0

# Neo4j
NEO4J_URI=bolt://localhost:7687
NEO4J_USER=neo4j
NEO4J_PASSWORD=dev_password
NEO4J_MAX_CONNECTION_POOL_SIZE=50

# Qdrant
QDRANT_URL=http://localhost:6333
QDRANT_API_KEY=

# API Keys (local development)
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-ant-...

# Features
ENABLE_NEURAL_DECAY=true
ENABLE_VECTOR_SEARCH=true
ENABLE_REALTIME_UPDATES=true

# CORS
CORS_ORIGIN=http://localhost:8080
```

### Staging Environment

**File:** `.env.staging`

```bash
# Application
NODE_ENV=staging
PORT=8000
LOG_LEVEL=info

# PostgreSQL (staging instance)
POSTGRES_HOST=postgres-staging.internal
POSTGRES_PORT=5432
POSTGRES_DB=synapse_staging
POSTGRES_USER=synapse_staging
POSTGRES_PASSWORD=${STAGING_DB_PASSWORD}
POSTGRES_MAX_CONNECTIONS=20
POSTGRES_SSL_MODE=require

# Redis (staging instance)
REDIS_HOST=redis-staging.internal
REDIS_PORT=6379
REDIS_PASSWORD=${STAGING_REDIS_PASSWORD}
REDIS_DB=0
REDIS_TLS_ENABLED=true

# Neo4j (staging cluster)
NEO4J_URI=neo4j+s://neo4j-staging.internal:7687
NEO4J_USER=neo4j
NEO4J_PASSWORD=${STAGING_NEO4J_PASSWORD}
NEO4J_MAX_CONNECTION_POOL_SIZE=100

# Qdrant (staging cluster)
QDRANT_URL=https://qdrant-staging.internal:6333
QDRANT_API_KEY=${STAGING_QDRANT_API_KEY}

# API Keys (staging keys)
OPENAI_API_KEY=${STAGING_OPENAI_KEY}
ANTHROPIC_API_KEY=${STAGING_ANTHROPIC_KEY}

# Features
ENABLE_NEURAL_DECAY=true
ENABLE_VECTOR_SEARCH=true
ENABLE_REALTIME_UPDATES=true

# CORS
CORS_ORIGIN=https://staging.synapse.example.com

# Monitoring
SENTRY_DSN=${STAGING_SENTRY_DSN}
NEW_RELIC_LICENSE_KEY=${STAGING_NEWRELIC_KEY}
```

### Production Environment

**File:** `.env.production`

```bash
# Application
NODE_ENV=production
PORT=8000
LOG_LEVEL=warn

# PostgreSQL (production cluster)
POSTGRES_HOST=postgres-prod.internal
POSTGRES_PORT=5432
POSTGRES_DB=synapse
POSTGRES_USER=synapse_prod
POSTGRES_PASSWORD=${PROD_DB_PASSWORD}
POSTGRES_MAX_CONNECTIONS=50
POSTGRES_SSL_MODE=require
POSTGRES_SSL_CA=/etc/ssl/certs/postgres-ca.crt

# Redis (production cluster)
REDIS_HOST=redis-prod.internal
REDIS_PORT=6379
REDIS_PASSWORD=${PROD_REDIS_PASSWORD}
REDIS_DB=0
REDIS_TLS_ENABLED=true
REDIS_SENTINEL_ENABLED=true
REDIS_SENTINEL_HOSTS=sentinel1:26379,sentinel2:26379,sentinel3:26379

# Neo4j (production cluster)
NEO4J_URI=neo4j+s://neo4j-prod.internal:7687
NEO4J_USER=neo4j
NEO4J_PASSWORD=${PROD_NEO4J_PASSWORD}
NEO4J_MAX_CONNECTION_POOL_SIZE=200
NEO4J_CONNECTION_TIMEOUT=30000

# Qdrant (production cluster)
QDRANT_URL=https://qdrant-prod.internal:6333
QDRANT_API_KEY=${PROD_QDRANT_API_KEY}
QDRANT_TIMEOUT=60000

# API Keys (production keys with rate limits)
OPENAI_API_KEY=${PROD_OPENAI_KEY}
ANTHROPIC_API_KEY=${PROD_ANTHROPIC_KEY}

# Features
ENABLE_NEURAL_DECAY=true
ENABLE_VECTOR_SEARCH=true
ENABLE_REALTIME_UPDATES=true
ENABLE_RATE_LIMITING=true

# CORS
CORS_ORIGIN=https://synapse.example.com

# Monitoring & Observability
SENTRY_DSN=${PROD_SENTRY_DSN}
NEW_RELIC_LICENSE_KEY=${PROD_NEWRELIC_KEY}
DATADOG_API_KEY=${PROD_DATADOG_KEY}

# Performance
MAX_REQUEST_SIZE=10mb
REQUEST_TIMEOUT=30000
KEEPALIVE_TIMEOUT=65000

# Security
HELMET_ENABLED=true
RATE_LIMIT_WINDOW=15m
RATE_LIMIT_MAX_REQUESTS=100
JWT_SECRET=${PROD_JWT_SECRET}
```

## Secret Management

### Using GitHub Secrets

**Repository Secrets:**
```
Settings → Secrets and variables → Actions → New repository secret
```

**Required Secrets:**
- `PROD_DB_PASSWORD` - Production database password
- `PROD_REDIS_PASSWORD` - Production Redis password
- `PROD_NEO4J_PASSWORD` - Production Neo4j password
- `PROD_QDRANT_API_KEY` - Production Qdrant API key
- `PROD_OPENAI_KEY` - Production OpenAI API key
- `PROD_ANTHROPIC_KEY` - Production Anthropic API key
- `PROD_JWT_SECRET` - JWT signing secret
- `PROD_SENTRY_DSN` - Sentry error tracking DSN
- `STAGING_*` - Equivalent staging secrets
- `DEPLOY_SSH_KEY` - Private SSH key for deployments

### Using Environment Variables in Deployment

**GitHub Actions workflow:**
```yaml
- name: Deploy to production
  env:
    POSTGRES_PASSWORD: ${{ secrets.PROD_DB_PASSWORD }}
    REDIS_PASSWORD: ${{ secrets.PROD_REDIS_PASSWORD }}
  run: |
    envsubst < .env.production.example > .env.production
    docker compose -f docker-compose.prod.yml up -d
```

**Server-side secret injection:**
```bash
# /opt/synapse/.env.production
POSTGRES_PASSWORD=$(aws secretsmanager get-secret-value --secret-id prod/db-password --query SecretString --output text)
```

### Secret Rotation

**Quarterly rotation schedule:**
1. Generate new secrets
2. Update GitHub Secrets
3. Update production `.env.production`
4. Rolling restart services
5. Verify connectivity
6. Revoke old secrets

## Docker Compose Configurations

### Development (`docker-compose.yml`)

```yaml
version: '3.8'

services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: ${POSTGRES_DB}
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"

  neo4j:
    image: neo4j:5.25.1-community
    environment:
      NEO4J_AUTH: ${NEO4J_USER}/${NEO4J_PASSWORD}
    ports:
      - "7474:7474"
      - "7687:7687"

  qdrant:
    image: qdrant/qdrant:latest
    ports:
      - "6333:6333"

volumes:
  postgres_data:
  neo4j_data:
  qdrant_data:
```

### Production (`docker-compose.prod.yml`)

```yaml
version: '3.8'

services:
  cortex:
    image: ghcr.io/your-org/synapse/cortex:${VERSION}
    env_file: .env.production
    restart: unless-stopped
    ports:
      - "8000:8000"
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:8000/health"]
      interval: 30s
      timeout: 10s
      retries: 3
    deploy:
      replicas: 2
      resources:
        limits:
          cpus: '2'
          memory: 4G
        reservations:
          cpus: '1'
          memory: 2G
    depends_on:
      - postgres
      - redis
      - neo4j
      - qdrant

  neurogarden:
    image: ghcr.io/your-org/synapse/neurogarden:${VERSION}
    env_file: .env.production
    restart: unless-stopped
    ports:
      - "8080:80"
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost/health"]
      interval: 30s
      timeout: 10s
      retries: 3
    deploy:
      replicas: 2
      resources:
        limits:
          cpus: '1'
          memory: 1G

  nginx:
    image: nginx:alpine
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./config/nginx/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./config/nginx/sites-available:/etc/nginx/sites-available:ro
      - /etc/letsencrypt:/etc/letsencrypt:ro
    depends_on:
      - cortex
      - neurogarden

  postgres:
    image: postgres:16-alpine
    env_file: .env.production
    restart: unless-stopped
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./backups:/backups
    deploy:
      resources:
        limits:
          cpus: '4'
          memory: 8G

  redis:
    image: redis:7-alpine
    env_file: .env.production
    restart: unless-stopped
    command: redis-server --requirepass ${REDIS_PASSWORD}
    volumes:
      - redis_data:/data

  neo4j:
    image: neo4j:5.25.1-enterprise
    env_file: .env.production
    restart: unless-stopped
    volumes:
      - neo4j_data:/data
    deploy:
      resources:
        limits:
          cpus: '4'
          memory: 16G

  qdrant:
    image: qdrant/qdrant:latest
    env_file: .env.production
    restart: unless-stopped
    volumes:
      - qdrant_data:/qdrant/storage

volumes:
  postgres_data:
  redis_data:
  neo4j_data:
  qdrant_data:

networks:
  default:
    driver: bridge
    ipam:
      config:
        - subnet: 172.20.0.0/16
```

## Configuration Loading

### Node.js Configuration Loader

**File:** `config/env-loader.js`

```javascript
const fs = require('fs');
const path = require('path');

function loadEnvConfig(environment = process.env.NODE_ENV || 'development') {
  const envFile = `.env.${environment}`;
  const envPath = path.resolve(__dirname, '..', envFile);

  if (!fs.existsSync(envPath)) {
    console.warn(`Environment file not found: ${envFile}, using defaults`);
    return;
  }

  require('dotenv').config({ path: envPath });
}

function validateRequiredEnv(required = []) {
  const missing = required.filter(key => !process.env[key]);

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
}

module.exports = { loadEnvConfig, validateRequiredEnv };
```

**Usage:**
```javascript
const { loadEnvConfig, validateRequiredEnv } = require('./config/env-loader');

// Load environment-specific config
loadEnvConfig();

// Validate required variables
validateRequiredEnv([
  'POSTGRES_HOST',
  'POSTGRES_PASSWORD',
  'REDIS_HOST',
  'NEO4J_URI'
]);
```

## Health Checks

### Application Health Endpoint

**File:** `src/api/routes/health.js`

```javascript
const router = require('express').Router();
const { checkDatabaseHealth } = require('../health/database');
const { checkRedisHealth } = require('../health/redis');
const { checkNeo4jHealth } = require('../health/neo4j');
const { checkQdrantHealth } = require('../health/qdrant');

router.get('/health', async (req, res) => {
  const health = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
    version: process.env.VERSION || 'unknown',
    checks: {}
  };

  try {
    health.checks.database = await checkDatabaseHealth();
    health.checks.redis = await checkRedisHealth();
    health.checks.neo4j = await checkNeo4jHealth();
    health.checks.qdrant = await checkQdrantHealth();

    const allHealthy = Object.values(health.checks).every(c => c.status === 'healthy');
    health.status = allHealthy ? 'healthy' : 'degraded';

    res.status(allHealthy ? 200 : 503).json(health);
  } catch (error) {
    health.status = 'unhealthy';
    health.error = error.message;
    res.status(503).json(health);
  }
});

module.exports = router;
```

## Monitoring Configuration

### Health Check Script

**File:** `scripts/health-check.sh`

```bash
#!/bin/bash
# Production health check script

TIMEOUT=${1:-60}
INTERVAL=5
ELAPSED=0

echo "Waiting for services to be healthy (timeout: ${TIMEOUT}s)..."

while [ $ELAPSED -lt $TIMEOUT ]; do
  # Check Cortex API
  if curl -sf http://localhost:8000/health > /dev/null; then
    echo "✓ Cortex API healthy"
    exit 0
  fi

  echo "Waiting for services... (${ELAPSED}s/${TIMEOUT}s)"
  sleep $INTERVAL
  ELAPSED=$((ELAPSED + INTERVAL))
done

echo "❌ Health check timeout after ${TIMEOUT}s"
exit 1
```

## Best Practices

### 1. Never Commit Secrets
```bash
# Add to .gitignore
.env
.env.local
.env.*.local
.env.staging
.env.production
*.pem
*.key
```

### 2. Use Environment Templates
```bash
# Provide .env.example for developers
cp .env.example .env
# Edit .env with your local values
```

### 3. Validate Configuration on Startup
```javascript
validateRequiredEnv([
  'POSTGRES_PASSWORD',
  'REDIS_HOST',
  'NEO4J_PASSWORD'
]);
```

### 4. Use Strong Secrets in Production
```bash
# Generate secure random secrets
openssl rand -base64 32
```

### 5. Implement Secret Rotation
- Quarterly rotation schedule
- Automated rotation scripts
- Zero-downtime rotation process

### 6. Monitor Configuration Changes
- Audit log for config changes
- Alert on production config changes
- Version control for config templates

## Troubleshooting

### Issue: Environment variables not loading

```bash
# Verify file exists
ls -la .env.production

# Check file permissions
chmod 600 .env.production

# Test loading
node -e "require('dotenv').config({path:'.env.production'}); console.log(process.env.POSTGRES_HOST)"
```

### Issue: Docker Compose not using correct env file

```bash
# Explicitly specify env file
docker compose --env-file .env.production -f docker-compose.prod.yml up -d

# Verify environment in container
docker compose exec cortex printenv | grep POSTGRES
```

### Issue: Health checks failing

```bash
# Check service logs
docker compose logs cortex

# Test health endpoint manually
curl -v http://localhost:8000/health

# Check database connectivity
docker compose exec cortex pg_isready -h postgres -U synapse
```