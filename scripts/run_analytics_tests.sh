#!/bin/bash
# Test Runner for Search Analytics (Task 7 - SYNAP-122)
# Usage: ./scripts/run_analytics_tests.sh [options]

set -e

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${GREEN}=== Search Analytics Test Suite ===${NC}"
echo ""

# Default options
RUN_UNIT=true
RUN_INTEGRATION=false
RUN_BENCHMARKS=false
GENERATE_COVERAGE=true
VERBOSE=false

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --all)
            RUN_INTEGRATION=true
            RUN_BENCHMARKS=true
            shift
            ;;
        --integration)
            RUN_INTEGRATION=true
            shift
            ;;
        --benchmarks)
            RUN_BENCHMARKS=true
            shift
            ;;
        --no-coverage)
            GENERATE_COVERAGE=false
            shift
            ;;
        -v|--verbose)
            VERBOSE=true
            shift
            ;;
        --help)
            echo "Usage: $0 [options]"
            echo ""
            echo "Options:"
            echo "  --all            Run all tests (unit + integration + benchmarks)"
            echo "  --integration    Run integration tests"
            echo "  --benchmarks     Run performance benchmarks"
            echo "  --no-coverage    Skip coverage report generation"
            echo "  -v, --verbose    Verbose output"
            echo "  --help           Show this help message"
            exit 0
            ;;
        *)
            echo -e "${RED}Unknown option: $1${NC}"
            exit 1
            ;;
    esac
done

# Build pytest command
PYTEST_CMD="pytest"
TEST_PATHS=(
    "tests/cortex/models/test_search_log.py"
    "tests/cortex/services/test_analytics_cleanup.py"
    "tests/cortex/migrations/test_search_analytics_migration.py"
)

if [ "$RUN_INTEGRATION" = true ]; then
    TEST_PATHS+=("tests/integration/test_search_analytics_integration.py")
fi

# Add pytest options
PYTEST_OPTS=""
if [ "$VERBOSE" = true ]; then
    PYTEST_OPTS="$PYTEST_OPTS -v"
fi

if [ "$GENERATE_COVERAGE" = true ]; then
    PYTEST_OPTS="$PYTEST_OPTS --cov=src/cortex/models/search_log"
    PYTEST_OPTS="$PYTEST_OPTS --cov=src/cortex/services/analytics_cleanup"
    PYTEST_OPTS="$PYTEST_OPTS --cov-report=html"
    PYTEST_OPTS="$PYTEST_OPTS --cov-report=term-missing"
fi

# Run unit tests
if [ "$RUN_UNIT" = true ]; then
    echo -e "${YELLOW}Running unit tests...${NC}"
    $PYTEST_CMD "${TEST_PATHS[@]}" $PYTEST_OPTS

    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✓ Unit tests passed${NC}"
    else
        echo -e "${RED}✗ Unit tests failed${NC}"
        exit 1
    fi
    echo ""
fi

# Run integration tests
if [ "$RUN_INTEGRATION" = true ]; then
    echo -e "${YELLOW}Running integration tests...${NC}"
    $PYTEST_CMD tests/integration/test_search_analytics_integration.py -m integration $PYTEST_OPTS

    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✓ Integration tests passed${NC}"
    else
        echo -e "${RED}✗ Integration tests failed${NC}"
        exit 1
    fi
    echo ""
fi

# Run benchmarks
if [ "$RUN_BENCHMARKS" = true ]; then
    echo -e "${YELLOW}Running performance benchmarks...${NC}"
    $PYTEST_CMD tests/ -m benchmark --benchmark-only --benchmark-autosave

    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✓ Benchmarks completed${NC}"
    else
        echo -e "${RED}✗ Benchmarks failed${NC}"
        exit 1
    fi
    echo ""
fi

# Summary
echo -e "${GREEN}=== Test Summary ===${NC}"
if [ "$GENERATE_COVERAGE" = true ]; then
    echo -e "Coverage report: ${YELLOW}htmlcov/index.html${NC}"
fi
if [ "$RUN_BENCHMARKS" = true ]; then
    echo -e "Benchmark results: ${YELLOW}.benchmarks/${NC}"
fi
echo ""
echo -e "${GREEN}All tests completed successfully!${NC}"
