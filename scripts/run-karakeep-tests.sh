#!/bin/bash
# Karakeep Integration Test Runner
# Runs comprehensive test suite with coverage reporting

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Project root
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_ROOT"

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Karakeep Integration Test Suite${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

# Parse arguments
RUN_INTEGRATION=false
COVERAGE_HTML=false
VERBOSE=false
SPECIFIC_TEST=""

while [[ $# -gt 0 ]]; do
    case $1 in
        --integration)
            RUN_INTEGRATION=true
            shift
            ;;
        --html)
            COVERAGE_HTML=true
            shift
            ;;
        --verbose|-v)
            VERBOSE=true
            shift
            ;;
        --test)
            SPECIFIC_TEST="$2"
            shift 2
            ;;
        --help|-h)
            echo "Usage: $0 [OPTIONS]"
            echo ""
            echo "Options:"
            echo "  --integration    Run integration tests (requires services)"
            echo "  --html           Generate HTML coverage report"
            echo "  --verbose, -v    Verbose output"
            echo "  --test <path>    Run specific test file"
            echo "  --help, -h       Show this help"
            exit 0
            ;;
        *)
            echo -e "${RED}Unknown option: $1${NC}"
            exit 1
            ;;
    esac
done

# Check if pytest is available
if ! command -v pytest &> /dev/null; then
    echo -e "${RED}pytest not found. Installing...${NC}"
    pip install pytest pytest-asyncio pytest-cov pytest-mock
fi

# Test configuration
UNIT_TESTS=(
    "tests/unit/cortex/integrations/test_karakeep_client.py"
    "tests/unit/cortex/api/test_karakeep_routes.py"
)

INTEGRATION_TESTS=(
    "tests/integration/karakeep/test_karakeep_pipeline.py"
)

COVERAGE_MODULES=(
    "src/integrations/karakeep.py"
    "src/cortex/api/routes/karakeep.py"
)

# Build pytest command
PYTEST_CMD="pytest"
PYTEST_ARGS=()

if [ "$VERBOSE" = true ]; then
    PYTEST_ARGS+=("-v" "-s")
else
    PYTEST_ARGS+=("-v")
fi

# Coverage arguments
PYTEST_ARGS+=("--cov=src.integrations.karakeep")
PYTEST_ARGS+=("--cov=src.cortex.api.routes.karakeep")
PYTEST_ARGS+=("--cov-report=term-missing")

if [ "$COVERAGE_HTML" = true ]; then
    PYTEST_ARGS+=("--cov-report=html:htmlcov/karakeep")
    echo -e "${YELLOW}HTML coverage report will be generated in htmlcov/karakeep/${NC}"
fi

# Run specific test or all tests
if [ -n "$SPECIFIC_TEST" ]; then
    echo -e "${YELLOW}Running specific test: $SPECIFIC_TEST${NC}"
    TEST_FILES=("$SPECIFIC_TEST")
else
    echo -e "${YELLOW}Running unit tests...${NC}"
    TEST_FILES=("${UNIT_TESTS[@]}")

    if [ "$RUN_INTEGRATION" = true ]; then
        echo -e "${YELLOW}Integration tests enabled${NC}"
        TEST_FILES+=("${INTEGRATION_TESTS[@]}")
    fi
fi

# Check if test files exist
echo -e "${YELLOW}Checking test files...${NC}"
MISSING_FILES=()
for test_file in "${TEST_FILES[@]}"; do
    if [ ! -f "$test_file" ]; then
        MISSING_FILES+=("$test_file")
    fi
done

if [ ${#MISSING_FILES[@]} -gt 0 ]; then
    echo -e "${RED}Missing test files:${NC}"
    for file in "${MISSING_FILES[@]}"; do
        echo -e "${RED}  - $file${NC}"
    done
    exit 1
fi

# Run tests
echo -e "${GREEN}Running tests...${NC}"
echo ""

$PYTEST_CMD "${PYTEST_ARGS[@]}" "${TEST_FILES[@]}"
EXIT_CODE=$?

echo ""
if [ $EXIT_CODE -eq 0 ]; then
    echo -e "${GREEN}========================================${NC}"
    echo -e "${GREEN}✓ All tests passed!${NC}"
    echo -e "${GREEN}========================================${NC}"

    if [ "$COVERAGE_HTML" = true ]; then
        echo ""
        echo -e "${YELLOW}Coverage report: htmlcov/karakeep/index.html${NC}"
    fi
else
    echo -e "${RED}========================================${NC}"
    echo -e "${RED}✗ Tests failed${NC}"
    echo -e "${RED}========================================${NC}"
fi

exit $EXIT_CODE
