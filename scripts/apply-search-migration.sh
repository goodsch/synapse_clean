#!/bin/bash

# ============================================================================
# Quick Search Migration Application Script - SYNAP-57
# ============================================================================
# One-command migration application with automatic verification
# Usage: ./scripts/apply-search-migration.sh
# ============================================================================

set -e

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m'

DB_CONTAINER="synapse-postgres"
DB_USER="cortex"
DB_NAME="synapse"
MIGRATION_FILE="src/database/02-search-indexes.sql"

echo "=================================================="
echo "Applying Search Database Migration - SYNAP-57"
echo "=================================================="
echo ""

# Check migration file exists
if [[ ! -f "$MIGRATION_FILE" ]]; then
    echo "Error: Migration file not found: $MIGRATION_FILE"
    exit 1
fi

# Check container is running
if ! docker ps --format '{{.Names}}' | grep -q "^${DB_CONTAINER}$"; then
    echo "Error: PostgreSQL container '${DB_CONTAINER}' is not running"
    echo "Start with: docker compose up -d postgres"
    exit 1
fi

echo -e "${BLUE}→${NC} Applying migration..."
if docker exec -i "$DB_CONTAINER" psql -U "$DB_USER" -d "$DB_NAME" < "$MIGRATION_FILE"; then
    echo -e "${GREEN}✓${NC} Migration applied successfully"
    echo ""
else
    echo "Error: Migration failed"
    exit 1
fi

echo "=================================================="
echo "Running Verification..."
echo "=================================================="
echo ""

# Run verification script
./scripts/verify-search-migration.sh
