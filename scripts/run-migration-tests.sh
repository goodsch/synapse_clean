#!/bin/bash
set -e

# Migration Tests Runner for Task 19
# Runs comprehensive test suite for multi-source ingestion migration

echo "╔════════════════════════════════════════════════════════════╗"
echo "║       Task 19: Migration Tests - Multi-Source Ingestion   ║"
echo "╚════════════════════════════════════════════════════════════╝"
echo ""

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Project root
PROJECT_ROOT="/home/chris/dev/projects/claude/synapse"
cd "$PROJECT_ROOT"

# Notification function
notify() {
    local type=$1
    local task_id=$2
    local title=$3
    local message=$4

    bash .claude/hooks/smart-notify.sh "$type" "$task_id" "$title" "$message" 2>/dev/null || true
}

# Send start notification
notify "work-started" "TASK-19.5" "Running migration test suite"

echo -e "${YELLOW}[1/5] Checking test environment...${NC}"

# Check Python dependencies
if ! python3 -c "import pytest, pytest_asyncio, asyncpg, sqlalchemy" 2>/dev/null; then
    echo -e "${RED}✗ Missing Python dependencies${NC}"
    echo "Installing required packages..."
    pip install pytest pytest-asyncio asyncpg sqlalchemy qdrant-client neo4j
fi

# Check database connectivity
if ! psql -U cortex -d synapse -c "SELECT 1" >/dev/null 2>&1; then
    echo -e "${RED}✗ PostgreSQL connection failed${NC}"
    echo "Please ensure PostgreSQL is running and credentials are correct"
    exit 1
fi

echo -e "${GREEN}✓ Test environment ready${NC}"
echo ""

echo -e "${YELLOW}[2/5] Running migration validation tests...${NC}"

# Run migration tests
MIGRATION_EXIT=0
pytest tests/integration/test_migration_multi_source.py \
    -v \
    --tb=short \
    --color=yes \
    --junitxml=test-results/migration-tests.xml \
    || MIGRATION_EXIT=$?

if [ $MIGRATION_EXIT -eq 0 ]; then
    echo -e "${GREEN}✓ Migration tests passed${NC}"
else
    echo -e "${RED}✗ Migration tests failed (exit code: $MIGRATION_EXIT)${NC}"
fi
echo ""

echo -e "${YELLOW}[3/5] Running end-to-end integration tests...${NC}"

# Run E2E tests
E2E_EXIT=0
pytest tests/integration/test_end_to_end_ingestion.py \
    -v \
    --tb=short \
    --color=yes \
    --junitxml=test-results/e2e-tests.xml \
    || E2E_EXIT=$?

if [ $E2E_EXIT -eq 0 ]; then
    echo -e "${GREEN}✓ End-to-end tests passed${NC}"
else
    echo -e "${RED}✗ End-to-end tests failed (exit code: $E2E_EXIT)${NC}"
fi
echo ""

echo -e "${YELLOW}[4/5] Running existing seed data tests...${NC}"

# Run existing seed data validation
SEED_EXIT=0
pytest tests/integration/test_seed_data.py \
    -v \
    --tb=short \
    --color=yes \
    --junitxml=test-results/seed-tests.xml \
    || SEED_EXIT=$?

if [ $SEED_EXIT -eq 0 ]; then
    echo -e "${GREEN}✓ Seed data validation passed${NC}"
else
    echo -e "${RED}✗ Seed data validation failed (exit code: $SEED_EXIT)${NC}"
fi
echo ""

echo -e "${YELLOW}[5/5] Generating test coverage report...${NC}"

# Run with coverage
pytest tests/integration/test_migration_multi_source.py \
       tests/integration/test_end_to_end_ingestion.py \
    --cov=src/cortex \
    --cov-report=html:test-results/coverage \
    --cov-report=term \
    --quiet

echo -e "${GREEN}✓ Coverage report generated${NC}"
echo ""

# Summary
echo "════════════════════════════════════════════════════════════"
echo "                      TEST SUMMARY                          "
echo "════════════════════════════════════════════════════════════"

TOTAL_FAILURES=$((MIGRATION_EXIT + E2E_EXIT + SEED_EXIT))

if [ $MIGRATION_EXIT -eq 0 ]; then
    echo -e "Migration Tests:      ${GREEN}PASSED${NC}"
else
    echo -e "Migration Tests:      ${RED}FAILED${NC}"
fi

if [ $E2E_EXIT -eq 0 ]; then
    echo -e "E2E Integration:      ${GREEN}PASSED${NC}"
else
    echo -e "E2E Integration:      ${RED}FAILED${NC}"
fi

if [ $SEED_EXIT -eq 0 ]; then
    echo -e "Seed Validation:      ${GREEN}PASSED${NC}"
else
    echo -e "Seed Validation:      ${RED}FAILED${NC}"
fi

echo ""
echo "Test Results:         test-results/"
echo "Coverage Report:      test-results/coverage/index.html"
echo ""

# Send final notification
if [ $TOTAL_FAILURES -eq 0 ]; then
    echo -e "${GREEN}✅ All migration tests passed!${NC}"
    notify "completed" "TASK-19.5" "Migration Tests" \
        "All tests passed: Migration validation ✓, E2E integration ✓, Seed validation ✓"
    exit 0
else
    echo -e "${RED}❌ Some tests failed (total failures: $TOTAL_FAILURES)${NC}"
    notify "blocker" "TASK-19.5" "Migration Tests Failed" \
        "Tests failed: Migration=$MIGRATION_EXIT, E2E=$E2E_EXIT, Seed=$SEED_EXIT"
    exit 1
fi
