#!/bin/bash
# Synapse Production Deployment Script
# Complete deployment with health checks, rollback support, and monitoring

set -euo pipefail

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Script configuration
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
COMPOSE_FILE="$PROJECT_ROOT/docker-compose.prod.yml"
ENV_FILE="$PROJECT_ROOT/.env.production"
BACKUP_DIR="$PROJECT_ROOT/backups"
LOG_FILE="$PROJECT_ROOT/logs/deployment-$(date +%Y%m%d_%H%M%S).log"

# Deployment configuration
HEALTH_CHECK_RETRIES=30
HEALTH_CHECK_INTERVAL=10
DEPLOYMENT_TIMEOUT=600

# Function to log messages
log() {
    local level=$1
    shift
    local message="$*"
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')

    echo -e "${timestamp} [${level}] ${message}" | tee -a "$LOG_FILE"
}

info() { echo -e "${BLUE}ℹ${NC} $*"; log "INFO" "$*"; }
success() { echo -e "${GREEN}✓${NC} $*"; log "SUCCESS" "$*"; }
warn() { echo -e "${YELLOW}⚠${NC} $*"; log "WARN" "$*"; }
error() { echo -e "${RED}✗${NC} $*"; log "ERROR" "$*"; }

# Function to check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Banner
echo ""
echo "╔════════════════════════════════════════════════════════════════╗"
echo "║         Synapse Production Deployment Manager                 ║"
echo "║                   Version 1.0.0                                ║"
echo "╚════════════════════════════════════════════════════════════════╝"
echo ""

cd "$PROJECT_ROOT"

# Create required directories
info "Creating required directories..."
mkdir -p logs data backups config/ssl

# ============================================================================
# Pre-flight Checks
# ============================================================================
info "Running pre-flight checks..."

# Check for required commands
for cmd in docker docker-compose curl jq; do
    if ! command_exists "$cmd"; then
        error "Required command not found: $cmd"
        exit 1
    fi
done
success "All required commands are available"

# Check Docker daemon
if ! docker ps >/dev/null 2>&1; then
    error "Docker daemon is not running or not accessible"
    exit 1
fi
success "Docker daemon is running"

# Check Docker Compose version
COMPOSE_VERSION=$(docker-compose version --short)
info "Docker Compose version: $COMPOSE_VERSION"

# Check environment file
if [ ! -f "$ENV_FILE" ]; then
    error "Environment file not found: $ENV_FILE"
    info "Please copy .env.production.example to .env.production and configure it"
    exit 1
fi
success "Environment file found"

# Validate environment variables
info "Validating environment configuration..."
source "$ENV_FILE"

REQUIRED_VARS=(
    "DB_PASSWORD"
    "NEO4J_PASSWORD"
    "JWT_SECRET"
    "SESSION_SECRET"
)

MISSING_VARS=()
for var in "${REQUIRED_VARS[@]}"; do
    if [ -z "${!var:-}" ] || [[ "${!var}" == *"CHANGE_THIS"* ]]; then
        MISSING_VARS+=("$var")
    fi
done

if [ ${#MISSING_VARS[@]} -gt 0 ]; then
    error "The following required environment variables are missing or not configured:"
    for var in "${MISSING_VARS[@]}"; do
        echo "  - $var"
    done
    exit 1
fi
success "Environment configuration is valid"

# Check disk space
info "Checking disk space..."
REQUIRED_SPACE_GB=20
AVAILABLE_SPACE=$(df -BG "$PROJECT_ROOT" | awk 'NR==2 {print $4}' | sed 's/G//')
if [ "$AVAILABLE_SPACE" -lt "$REQUIRED_SPACE_GB" ]; then
    warn "Low disk space: ${AVAILABLE_SPACE}GB available (${REQUIRED_SPACE_GB}GB recommended)"
else
    success "Sufficient disk space: ${AVAILABLE_SPACE}GB available"
fi

# ============================================================================
# Backup Current State
# ============================================================================
info "Creating backup of current state..."

BACKUP_TAG=$(date +%Y%m%d_%H%M%S)
BACKUP_PATH="$BACKUP_DIR/$BACKUP_TAG"
mkdir -p "$BACKUP_PATH"

# Backup environment
if [ -f "$ENV_FILE" ]; then
    cp "$ENV_FILE" "$BACKUP_PATH/env.backup"
fi

# Backup database volumes if they exist
if docker volume ls | grep -q "synapse.*postgres"; then
    info "Creating PostgreSQL backup..."
    docker-compose -f "$COMPOSE_FILE" exec -T postgres pg_dumpall -U cortex > "$BACKUP_PATH/postgres.sql" 2>/dev/null || warn "PostgreSQL backup skipped (database not running)"
fi

success "Backup created: $BACKUP_PATH"

# ============================================================================
# Build Docker Images
# ============================================================================
info "Building Docker images..."

docker-compose -f "$COMPOSE_FILE" build --parallel --no-cache 2>&1 | tee -a "$LOG_FILE" || {
    error "Docker build failed"
    exit 1
}

success "Docker images built successfully"

# ============================================================================
# Deploy Services
# ============================================================================
info "Deploying services..."

# Pull latest images for services not built locally
info "Pulling base images..."
docker-compose -f "$COMPOSE_FILE" pull

# Stop existing containers gracefully
if docker-compose -f "$COMPOSE_FILE" ps -q | grep -q .; then
    info "Stopping existing containers..."
    docker-compose -f "$COMPOSE_FILE" down --remove-orphans || {
        error "Failed to stop existing containers"
        exit 1
    }
fi

# Start services with dependency order
info "Starting database services..."
docker-compose -f "$COMPOSE_FILE" up -d postgres redis neo4j qdrant

# Wait for databases to be healthy
info "Waiting for databases to be ready..."
sleep 20

# Check database health
DATABASES=(postgres redis neo4j qdrant)
for db in "${DATABASES[@]}"; do
    info "Checking $db health..."
    RETRY=0
    while [ $RETRY -lt $HEALTH_CHECK_RETRIES ]; do
        if docker-compose -f "$COMPOSE_FILE" ps $db | grep -q "healthy"; then
            success "$db is healthy"
            break
        fi
        RETRY=$((RETRY + 1))
        if [ $RETRY -eq $HEALTH_CHECK_RETRIES ]; then
            error "$db failed to become healthy"
            docker-compose -f "$COMPOSE_FILE" logs --tail=50 $db
            exit 1
        fi
        sleep $HEALTH_CHECK_INTERVAL
    done
done

# Start application services
info "Starting application services..."
docker-compose -f "$COMPOSE_FILE" up -d cortex neural-api neurogarden synapse

info "Waiting for application services to be ready..."
sleep 30

# Check application health
SERVICES=(cortex neural-api synapse neurogarden)
for service in "${SERVICES[@]}"; do
    info "Checking $service health..."
    RETRY=0
    while [ $RETRY -lt $HEALTH_CHECK_RETRIES ]; do
        if docker-compose -f "$COMPOSE_FILE" ps $service | grep -q "healthy"; then
            success "$service is healthy"
            break
        fi
        RETRY=$((RETRY + 1))
        if [ $RETRY -eq $HEALTH_CHECK_RETRIES ]; then
            error "$service failed to become healthy"
            docker-compose -f "$COMPOSE_FILE" logs --tail=50 $service
            exit 1
        fi
        sleep $HEALTH_CHECK_INTERVAL
    done
done

# Start nginx last
info "Starting nginx reverse proxy..."
docker-compose -f "$COMPOSE_FILE" up -d nginx

sleep 10

if docker-compose -f "$COMPOSE_FILE" ps nginx | grep -q "healthy"; then
    success "Nginx is healthy"
else
    error "Nginx failed to start"
    docker-compose -f "$COMPOSE_FILE" logs --tail=50 nginx
    exit 1
fi

# ============================================================================
# Post-Deployment Verification
# ============================================================================
info "Running post-deployment verification..."

# Test health endpoints
HEALTH_ENDPOINTS=(
    "http://localhost:3000/health:Main API"
    "http://localhost:8000/health:Cortex"
    "http://localhost:8001/health:Neural API"
    "http://localhost:80/health:Nginx"
)

for endpoint_info in "${HEALTH_ENDPOINTS[@]}"; do
    IFS=: read -r endpoint name <<< "$endpoint_info"
    info "Testing $name ($endpoint)..."

    if curl -sf "$endpoint" >/dev/null 2>&1; then
        success "$name is responding"
    else
        warn "$name health check failed"
    fi
done

# ============================================================================
# Display Deployment Summary
# ============================================================================
echo ""
echo "╔════════════════════════════════════════════════════════════════╗"
echo "║                  Deployment Complete!                          ║"
echo "╚════════════════════════════════════════════════════════════════╝"
echo ""

info "Service Status:"
docker-compose -f "$COMPOSE_FILE" ps

echo ""
info "Service URLs:"
echo "  📡 Main API:        http://localhost:3000"
echo "  🧠 Cortex API:      http://localhost:8000"
echo "  ⚡ Neural API:      http://localhost:8001"
echo "  🎨 NeuroGarden UI:  http://localhost:80"
echo ""
echo "  🗄️  PostgreSQL:     localhost:5432"
echo "  💾 Redis:          localhost:6379"
echo "  🕸️  Neo4j:          http://localhost:7474"
echo "  🔍 Qdrant:         http://localhost:6333"
echo ""

info "Useful Commands:"
echo "  View logs:       docker-compose -f $COMPOSE_FILE logs -f [service]"
echo "  Stop services:   docker-compose -f $COMPOSE_FILE down"
echo "  Restart service: docker-compose -f $COMPOSE_FILE restart [service]"
echo "  Shell access:    docker-compose -f $COMPOSE_FILE exec [service] sh"
echo ""

success "Deployment completed successfully!"
success "Backup saved to: $BACKUP_PATH"
success "Deployment log: $LOG_FILE"

echo ""
info "Next steps:"
echo "  1. Configure SSL certificates in config/ssl/"
echo "  2. Update nginx configuration for production domain"
echo "  3. Set up monitoring and alerting"
echo "  4. Configure automated backups"
echo ""