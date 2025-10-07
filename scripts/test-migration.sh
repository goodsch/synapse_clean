#!/bin/bash
#
# Test Migration Script for Synapse Cortex
#
# This script tests the Alembic migration system by:
# 1. Checking current migration status
# 2. Running upgrade to latest version
# 3. Verifying schema changes
# 4. Testing downgrade
# 5. Re-upgrading
#

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Change to cortex directory
cd "$(dirname "$0")/../src/cortex"

echo -e "${BLUE}=============================================${NC}"
echo -e "${BLUE}Synapse Cortex Migration Test${NC}"
echo -e "${BLUE}=============================================${NC}"
echo ""

# Check environment variables
echo -e "${YELLOW}Checking environment configuration...${NC}"
if [ -z "$POSTGRES_HOST" ]; then
    echo -e "${YELLOW}POSTGRES_HOST not set, using default: localhost${NC}"
    export POSTGRES_HOST=localhost
fi
echo "  Host: $POSTGRES_HOST"
echo "  Port: ${POSTGRES_PORT:-5432}"
echo "  Database: ${POSTGRES_DB:-synapse}"
echo "  User: ${POSTGRES_USER:-cortex}"
echo ""

# Check Alembic configuration
echo -e "${YELLOW}Checking Alembic setup...${NC}"
if [ ! -f "alembic.ini" ]; then
    echo -e "${RED}ERROR: alembic.ini not found!${NC}"
    exit 1
fi
if [ ! -f "migrations/env.py" ]; then
    echo -e "${RED}ERROR: migrations/env.py not found!${NC}"
    exit 1
fi
echo -e "${GREEN}✓ Alembic configuration found${NC}"
echo ""

# Show current migration status
echo -e "${YELLOW}Current migration status:${NC}"
python -m alembic current || true
echo ""

# Show migration history
echo -e "${YELLOW}Migration history:${NC}"
python -m alembic history --verbose
echo ""

# Generate SQL for review (don't execute)
echo -e "${YELLOW}Generating migration SQL (dry run)...${NC}"
python -m alembic upgrade head --sql > migration_preview.sql
echo -e "${GREEN}✓ SQL saved to migration_preview.sql${NC}"
echo ""
echo "Preview of changes:"
head -n 50 migration_preview.sql
echo ""

# Ask for confirmation
read -p "Do you want to run the migration? (y/N) " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo -e "${YELLOW}Migration cancelled.${NC}"
    exit 0
fi

# Run upgrade
echo -e "${YELLOW}Running migration upgrade...${NC}"
if python -m alembic upgrade head; then
    echo -e "${GREEN}✓ Migration upgrade successful${NC}"
else
    echo -e "${RED}✗ Migration upgrade failed${NC}"
    exit 1
fi
echo ""

# Verify schema changes
echo -e "${YELLOW}Verifying schema changes...${NC}"
if command -v psql &> /dev/null; then
    echo "Documents table structure:"
    psql -U "${POSTGRES_USER:-cortex}" -d "${POSTGRES_DB:-synapse}" -c "\d+ documents" || true
    echo ""
    echo "New columns:"
    psql -U "${POSTGRES_USER:-cortex}" -d "${POSTGRES_DB:-synapse}" -c "
        SELECT column_name, data_type, is_nullable, column_default
        FROM information_schema.columns
        WHERE table_name = 'documents'
        AND column_name IN ('ingestion_source', 'source_metadata', 'quality_score', 'hierarchical_level')
        ORDER BY ordinal_position;
    " || true
else
    echo -e "${YELLOW}psql not available, skipping schema verification${NC}"
fi
echo ""

# Show current revision
echo -e "${YELLOW}Current migration revision:${NC}"
python -m alembic current
echo ""

# Test downgrade (optional)
read -p "Do you want to test downgrade? (y/N) " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo -e "${YELLOW}Running downgrade test...${NC}"

    if python -m alembic downgrade -1; then
        echo -e "${GREEN}✓ Downgrade successful${NC}"

        # Verify columns were removed
        if command -v psql &> /dev/null; then
            echo "Verifying columns removed:"
            psql -U "${POSTGRES_USER:-cortex}" -d "${POSTGRES_DB:-synapse}" -c "
                SELECT column_name
                FROM information_schema.columns
                WHERE table_name = 'documents'
                AND column_name IN ('ingestion_source', 'source_metadata', 'quality_score', 'hierarchical_level');
            " || true
        fi

        # Re-upgrade
        echo -e "${YELLOW}Re-running upgrade...${NC}"
        if python -m alembic upgrade head; then
            echo -e "${GREEN}✓ Re-upgrade successful${NC}"
        else
            echo -e "${RED}✗ Re-upgrade failed${NC}"
            exit 1
        fi
    else
        echo -e "${RED}✗ Downgrade failed${NC}"
        exit 1
    fi
fi

echo ""
echo -e "${BLUE}=============================================${NC}"
echo -e "${GREEN}Migration test completed successfully!${NC}"
echo -e "${BLUE}=============================================${NC}"
echo ""
echo "Next steps:"
echo "  1. Review migration_preview.sql"
echo "  2. Verify database schema manually"
echo "  3. Test application with new schema"
echo "  4. Run integration tests"
