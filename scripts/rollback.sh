#!/bin/bash
# Synapse Rollback Script
# Rollback deployment to previous backup state

set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
BACKUP_DIR="$PROJECT_ROOT/backups"
COMPOSE_FILE="$PROJECT_ROOT/docker-compose.prod.yml"

info() { echo -e "${BLUE}ℹ${NC} $*"; }
success() { echo -e "${GREEN}✓${NC} $*"; }
warn() { echo -e "${YELLOW}⚠${NC} $*"; }
error() { echo -e "${RED}✗${NC} $*"; }

echo ""
echo "╔════════════════════════════════════════════════════════════════╗"
echo "║              Synapse Rollback Manager                          ║"
echo "╚════════════════════════════════════════════════════════════════╝"
echo ""

cd "$PROJECT_ROOT"

# List available backups
if [ ! -d "$BACKUP_DIR" ] || [ -z "$(ls -A "$BACKUP_DIR" 2>/dev/null)" ]; then
    error "No backups found in $BACKUP_DIR"
    exit 1
fi

info "Available backups:"
echo ""
backups=($(ls -1tr "$BACKUP_DIR"))
for i in "${!backups[@]}"; do
    backup="${backups[$i]}"
    echo "  $((i+1)). $backup"
done
echo ""

# Prompt for backup selection
if [ $# -eq 1 ]; then
    BACKUP_INDEX=$1
else
    read -p "Select backup number to rollback to (or 'q' to quit): " input
    if [ "$input" = "q" ] || [ "$input" = "Q" ]; then
        info "Rollback cancelled"
        exit 0
    fi
    BACKUP_INDEX=$input
fi

if [ "$BACKUP_INDEX" -lt 1 ] || [ "$BACKUP_INDEX" -gt "${#backups[@]}" ]; then
    error "Invalid backup selection"
    exit 1
fi

SELECTED_BACKUP="${backups[$((BACKUP_INDEX-1))]}"
BACKUP_PATH="$BACKUP_DIR/$SELECTED_BACKUP"

info "Selected backup: $SELECTED_BACKUP"
warn "This will rollback the deployment to the selected backup state"
read -p "Are you sure you want to continue? (yes/no): " confirm

if [ "$confirm" != "yes" ]; then
    info "Rollback cancelled"
    exit 0
fi

# Create rollback point
info "Creating rollback point before restoring..."
ROLLBACK_POINT="$BACKUP_DIR/rollback-$(date +%Y%m%d_%H%M%S)"
mkdir -p "$ROLLBACK_POINT"
if [ -f "$PROJECT_ROOT/.env.production" ]; then
    cp "$PROJECT_ROOT/.env.production" "$ROLLBACK_POINT/env.backup"
fi

# Stop services
info "Stopping services..."
docker-compose -f "$COMPOSE_FILE" down

# Restore environment
if [ -f "$BACKUP_PATH/env.backup" ]; then
    info "Restoring environment configuration..."
    cp "$BACKUP_PATH/env.backup" "$PROJECT_ROOT/.env.production"
    success "Environment restored"
fi

# Restore database
if [ -f "$BACKUP_PATH/postgres.sql" ]; then
    info "Restoring PostgreSQL database..."
    docker-compose -f "$COMPOSE_FILE" up -d postgres
    sleep 10

    docker-compose -f "$COMPOSE_FILE" exec -T postgres psql -U cortex synapse < "$BACKUP_PATH/postgres.sql" || {
        error "Database restore failed"
        exit 1
    }
    success "Database restored"
fi

# Restart services
info "Starting services..."
docker-compose -f "$COMPOSE_FILE" up -d

info "Waiting for services to be ready..."
sleep 30

# Verify health
HEALTHY=true
for service in postgres redis neo4j qdrant cortex neural-api synapse nginx; do
    if docker-compose -f "$COMPOSE_FILE" ps $service | grep -q "healthy"; then
        success "$service is healthy"
    else
        warn "$service is not healthy"
        HEALTHY=false
    fi
done

echo ""
if [ "$HEALTHY" = true ]; then
    success "Rollback completed successfully!"
else
    warn "Rollback completed with warnings - some services are not healthy"
fi

echo ""
info "Rollback point saved to: $ROLLBACK_POINT"
info "To undo this rollback, run: $0 with the rollback point index"