# Synapse Deployment Guide

## Overview

This guide covers deployment procedures for the Synapse neural network system, including development, staging, and production environments.

## Prerequisites

### System Requirements

- **Docker**: Version 20.10 or higher
- **Docker Compose**: Version 2.0 or higher
- **Node.js**: Version 20 or higher (for local development)
- **Python**: Version 3.10 or higher (for Cortex development)
- **Memory**: Minimum 8GB RAM, recommended 16GB+
- **Storage**: Minimum 50GB free disk space
- **Network**: Outbound internet access for package installation

### Environment Variables

Create environment files for different environments:

#### `.env.development`
```bash
NODE_ENV=development
MAIN_PORT=3000
CORTEX_PORT=8000
NEUROGARDEN_PORT=5173

# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=synapse_dev
DB_USER=cortex
DB_PASSWORD=cortex
DATABASE_URL=postgresql://cortex:cortex@localhost:5432/synapse_dev

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_URL=redis://localhost:6379/0

# Security
JWT_SECRET=synapse-dev-jwt-secret
CORS_ORIGIN=http://localhost:3000,http://localhost:5173

# Logging
LOG_LEVEL=debug
LOG_DIR=./logs
```

#### `.env.production`
```bash
NODE_ENV=production
MAIN_PORT=3000
CORTEX_PORT=8000
NEUROGARDEN_PORT=5173

# Database (use strong passwords in production)
DB_HOST=postgres
DB_PORT=5432
DB_NAME=synapse
DB_USER=cortex
DB_PASSWORD=your-strong-password-here
DATABASE_URL=postgresql://cortex:your-strong-password-here@postgres:5432/synapse

# Redis
REDIS_HOST=redis
REDIS_PORT=6379
REDIS_PASSWORD=your-redis-password-here
REDIS_URL=redis://:your-redis-password-here@redis:6379/0

# Security (MUST change in production)
JWT_SECRET=your-jwt-secret-256-bit-key-here
CORS_ORIGIN=https://yourdomain.com

# Logging
LOG_LEVEL=info
LOG_DIR=./logs

# SSL/TLS
NGINX_PORT=80
NGINX_SSL_PORT=443
```

## Development Deployment

### Local Development Setup

1. **Clone and Setup**:
   ```bash
   git clone <repository>
   cd synapse
   cp .env.example .env.development
   ```

2. **Install Dependencies**:
   ```bash
   npm install
   cd src/neurogarden && npm install
   cd ../cortex && pip install -r requirements.txt
   ```

3. **Start Services**:
   ```bash
   # Option 1: Docker Compose (recommended)
   docker-compose -f docker-compose.yml -f docker-compose.dev.yml up -d

   # Option 2: Manual startup
   npm run dev
   ```

4. **Verify Installation**:
   ```bash
   curl http://localhost:3000/health
   curl http://localhost:8000/health
   curl http://localhost:5173/
   ```

### Development Environment Features

- **Hot Reloading**: Automatic code reloading for all services
- **Debug Logging**: Verbose logging for troubleshooting
- **Volume Mounting**: Source code mounted for live editing
- **Port Forwarding**: All services exposed on localhost

## Production Deployment

### Docker Compose Production

1. **Prepare Environment**:
   ```bash
   # Create production environment file
   cp .env.example .env.production
   # Edit .env.production with secure values
   
   # Create SSL certificates directory
   mkdir -p config/ssl
   # Add your SSL certificates to config/ssl/
   ```

2. **Deploy Services**:
   ```bash
   # Production deployment with NGINX
   docker-compose --env-file .env.production -f docker-compose.yml --profile production up -d

   # Without NGINX (if using external load balancer)
   docker-compose --env-file .env.production up -d
   ```

3. **Verify Deployment**:
   ```bash
   docker-compose ps
   docker-compose logs synapse
   curl http://localhost/health
   ```

### Kubernetes Deployment

1. **Create Namespace**:
   ```bash
   kubectl create namespace synapse
   ```

2. **Apply Configurations**:
   ```bash
   kubectl apply -f k8s/configmap.yaml
   kubectl apply -f k8s/secrets.yaml
   kubectl apply -f k8s/postgres.yaml
   kubectl apply -f k8s/redis.yaml
   kubectl apply -f k8s/cortex.yaml
   kubectl apply -f k8s/neurogarden.yaml
   kubectl apply -f k8s/synapse.yaml
   kubectl apply -f k8s/ingress.yaml
   ```

3. **Monitor Deployment**:
   ```bash
   kubectl get pods -n synapse
   kubectl logs -f deployment/synapse -n synapse
   ```

## Cloud Deployment

### AWS ECS Deployment

1. **Build and Push Images**:
   ```bash
   # Build images
   docker build -t synapse:latest .
   docker build -t cortex:latest ./src/cortex
   docker build -t neurogarden:latest ./src/neurogarden

   # Tag and push to ECR
   aws ecr get-login-password --region us-east-1 | docker login --username AWS --password-stdin <account>.dkr.ecr.us-east-1.amazonaws.com
   docker tag synapse:latest <account>.dkr.ecr.us-east-1.amazonaws.com/synapse:latest
   docker push <account>.dkr.ecr.us-east-1.amazonaws.com/synapse:latest
   ```

2. **Create ECS Service**:
   - Use provided ECS task definitions
   - Configure load balancer
   - Set up RDS PostgreSQL and ElastiCache Redis

### Google Cloud Run

1. **Deploy Services**:
   ```bash
   # Deploy Synapse main service
   gcloud run deploy synapse \
     --image gcr.io/PROJECT_ID/synapse \
     --platform managed \
     --region us-central1 \
     --allow-unauthenticated

   # Deploy Cortex service
   gcloud run deploy cortex \
     --image gcr.io/PROJECT_ID/cortex \
     --platform managed \
     --region us-central1 \
     --memory 2Gi \
     --cpu 2
   ```

### Azure Container Instances

1. **Create Resource Group**:
   ```bash
   az group create --name synapse-rg --location eastus
   ```

2. **Deploy Container Group**:
   ```bash
   az container create \
     --resource-group synapse-rg \
     --name synapse-app \
     --image <registry>/synapse:latest \
     --dns-name-label synapse-app \
     --ports 3000
   ```

## Database Migration

### Initial Setup

1. **Run Migrations**:
   ```bash
   # Using Docker Compose
   docker-compose exec synapse npm run migrate

   # Using direct connection
   psql $DATABASE_URL -f src/database/migrations/001_knowledge_schema.sql
   ```

2. **Seed Data** (optional):
   ```bash
   docker-compose exec synapse npm run seed
   ```

### Backup and Restore

1. **Create Backup**:
   ```bash
   # PostgreSQL backup
   pg_dump $DATABASE_URL > backup.sql

   # Redis backup
   redis-cli --rdb backup.rdb
   ```

2. **Restore Backup**:
   ```bash
   # PostgreSQL restore
   psql $DATABASE_URL < backup.sql

   # Redis restore
   redis-cli --pipe < backup.rdb
   ```

## Monitoring and Logging

### Health Checks

The system provides comprehensive health checks:

- **Main Service**: `GET /health`
- **Cortex Service**: `GET /health`
- **Database**: Connection and query tests
- **Redis**: Connection and ping tests

### Logging Configuration

1. **Log Aggregation**:
   ```bash
   # Using Docker logging driver
   docker-compose -f docker-compose.yml -f docker-compose.logging.yml up -d

   # Using external log aggregation
   # Configure Fluentd, ELK Stack, or cloud logging
   ```

2. **Log Rotation**:
   ```bash
   # Configure logrotate
   sudo tee /etc/logrotate.d/synapse << EOF
   /path/to/synapse/logs/*.log {
       daily
       missingok
       rotate 30
       compress
       notifempty
       create 644 synapse synapse
       postrotate
           docker-compose kill -s USR1 synapse
       endscript
   }
   EOF
   ```

### Monitoring Tools

1. **Prometheus Metrics**:
   ```yaml
   # prometheus.yml
   scrape_configs:
     - job_name: 'synapse'
       static_configs:
         - targets: ['localhost:3000']
       metrics_path: '/metrics'
   ```

2. **Grafana Dashboard**:
   - Import provided Grafana dashboard
   - Configure data source pointing to Prometheus

## Security Considerations

### SSL/TLS Configuration

1. **Generate Certificates**:
   ```bash
   # Using Let's Encrypt
   certbot certonly --webroot -w /var/www/html -d yourdomain.com

   # Using self-signed (development only)
   openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
     -keyout config/ssl/cert.key -out config/ssl/cert.crt
   ```

2. **NGINX Configuration**:
   ```nginx
   server {
       listen 443 ssl http2;
       server_name yourdomain.com;
       
       ssl_certificate /etc/nginx/ssl/cert.crt;
       ssl_certificate_key /etc/nginx/ssl/cert.key;
       
       location / {
           proxy_pass http://synapse:3000;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
       }
   }
   ```

### Network Security

1. **Firewall Rules**:
   ```bash
   # Allow only necessary ports
   ufw allow 22    # SSH
   ufw allow 80    # HTTP
   ufw allow 443   # HTTPS
   ufw deny 3000   # Block direct access to app
   ufw deny 5432   # Block direct database access
   ```

2. **Docker Network Isolation**:
   ```yaml
   networks:
     synapse-network:
       driver: bridge
       internal: true  # No external access
   ```

## Troubleshooting

### Common Issues

1. **Service Won't Start**:
   ```bash
   # Check logs
   docker-compose logs service-name
   
   # Check service health
   docker-compose ps
   
   # Restart specific service
   docker-compose restart service-name
   ```

2. **Database Connection Issues**:
   ```bash
   # Test database connectivity
   docker-compose exec postgres psql -U cortex -d synapse -c "SELECT 1;"
   
   # Check database logs
   docker-compose logs postgres
   ```

3. **Memory Issues**:
   ```bash
   # Monitor resource usage
   docker stats
   
   # Increase memory limits in docker-compose.yml
   deploy:
     resources:
       limits:
         memory: 2G
   ```

### Performance Optimization

1. **Database Tuning**:
   ```sql
   -- Optimize PostgreSQL settings
   ALTER SYSTEM SET shared_buffers = '256MB';
   ALTER SYSTEM SET effective_cache_size = '1GB';
   ALTER SYSTEM SET work_mem = '64MB';
   SELECT pg_reload_conf();
   ```

2. **Redis Optimization**:
   ```redis
   # redis.conf
   maxmemory 1gb
   maxmemory-policy allkeys-lru
   save 900 1
   ```

3. **Node.js Optimization**:
   ```bash
   # Set Node.js options
   export NODE_OPTIONS="--max-old-space-size=2048"
   ```

## Scaling

### Horizontal Scaling

1. **Multiple Instances**:
   ```yaml
   # docker-compose.yml
   synapse:
     deploy:
       replicas: 3
     environment:
       - NODE_ENV=production
   ```

2. **Load Balancing**:
   ```nginx
   upstream synapse_backend {
       server synapse_1:3000;
       server synapse_2:3000;
       server synapse_3:3000;
   }
   ```

### Vertical Scaling

1. **Resource Allocation**:
   ```yaml
   # Increase resources
   synapse:
     deploy:
       resources:
         limits:
           cpus: '2.0'
           memory: 4G
         reservations:
           cpus: '1.0'
           memory: 2G
   ```

## Maintenance

### Regular Tasks

1. **Update Dependencies**:
   ```bash
   # Update Docker images
   docker-compose pull
   docker-compose up -d

   # Update Node.js packages
   npm update
   ```

2. **Database Maintenance**:
   ```sql
   -- Analyze and vacuum tables
   ANALYZE;
   VACUUM (ANALYZE, VERBOSE);
   
   -- Reindex if needed
   REINDEX DATABASE synapse;
   ```

3. **Log Cleanup**:
   ```bash
   # Clean old logs
   find logs/ -name "*.log" -mtime +30 -delete
   
   # Clean Docker logs
   docker system prune -a --volumes
   ```

### Backup Strategy

1. **Automated Backups**:
   ```bash
   #!/bin/bash
   # backup.sh
   DATE=$(date +%Y%m%d_%H%M%S)
   pg_dump $DATABASE_URL > backup_${DATE}.sql
   aws s3 cp backup_${DATE}.sql s3://synapse-backups/
   ```

2. **Recovery Testing**:
   ```bash
   # Test restore process monthly
   psql synapse_test < backup_latest.sql
   ```

## Support and Documentation

### Getting Help

- **GitHub Issues**: Report bugs and feature requests
- **Documentation**: `/docs` directory
- **Health Endpoints**: `/health`, `/metrics`, `/system/status`

### Monitoring Dashboard

Access monitoring at:
- **System Health**: `http://localhost:3000/health`
- **Metrics**: `http://localhost:3000/metrics`
- **API Gateway Status**: `http://localhost:3000/api/system/status`

This deployment guide provides comprehensive instructions for deploying Synapse in various environments. Always test deployments in a staging environment before production deployment.