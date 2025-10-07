#!/bin/bash
# Smart test selection script for optimized test execution
# Usage:
#   ./scripts/run-tests.sh                    # Run all tests in parallel
#   ./scripts/run-tests.sh --unit             # Run only unit tests
#   ./scripts/run-tests.sh --integration      # Run only integration tests
#   ./scripts/run-tests.sh --changed          # Run tests affected by changed files
#   ./scripts/run-tests.sh --fast             # Run fast tests only (skip slow)
#   ./scripts/run-tests.sh --coverage         # Run with detailed coverage report

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Default options
PARALLEL=true
MARKERS=""
COVERAGE=false
VERBOSE=false
CHANGED_ONLY=false

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --unit)
            MARKERS="-m unit"
            shift
            ;;
        --integration)
            MARKERS="-m integration"
            shift
            ;;
        --e2e)
            MARKERS="-m e2e"
            shift
            ;;
        --api)
            MARKERS="-m api"
            shift
            ;;
        --neural)
            MARKERS="-m neural"
            shift
            ;;
        --database)
            MARKERS="-m database"
            shift
            ;;
        --ingestion)
            MARKERS="-m ingestion"
            shift
            ;;
        --fast)
            MARKERS="-m 'not slow'"
            shift
            ;;
        --slow)
            MARKERS="-m slow"
            shift
            ;;
        --changed)
            CHANGED_ONLY=true
            shift
            ;;
        --coverage)
            COVERAGE=true
            shift
            ;;
        --sequential)
            PARALLEL=false
            shift
            ;;
        --verbose|-v)
            VERBOSE=true
            shift
            ;;
        --help|-h)
            echo "Usage: $0 [OPTIONS]"
            echo ""
            echo "Options:"
            echo "  --unit           Run only unit tests"
            echo "  --integration    Run only integration tests"
            echo "  --e2e            Run only end-to-end tests"
            echo "  --api            Run only API tests"
            echo "  --neural         Run only neural processing tests"
            echo "  --database       Run only database tests"
            echo "  --ingestion      Run only ingestion tests"
            echo "  --fast           Run fast tests only (skip slow)"
            echo "  --slow           Run slow tests only"
            echo "  --changed        Run only tests affected by changed files"
            echo "  --coverage       Generate detailed coverage report"
            echo "  --sequential     Disable parallel execution"
            echo "  --verbose, -v    Verbose output"
            echo "  --help, -h       Show this help message"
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

# Add parallel execution
if [ "$PARALLEL" = true ]; then
    PYTEST_CMD="$PYTEST_CMD -n auto --dist loadscope"
fi

# Add markers
if [ -n "$MARKERS" ]; then
    PYTEST_CMD="$PYTEST_CMD $MARKERS"
fi

# Add coverage options
if [ "$COVERAGE" = true ]; then
    PYTEST_CMD="$PYTEST_CMD --cov --cov-report=html --cov-report=term"
fi

# Add verbose flag
if [ "$VERBOSE" = true ]; then
    PYTEST_CMD="$PYTEST_CMD -vv"
fi

# Handle changed files only
if [ "$CHANGED_ONLY" = true ]; then
    echo -e "${BLUE}Detecting changed files...${NC}"

    # Get changed Python files since last commit
    CHANGED_FILES=$(git diff --name-only HEAD | grep '\.py$' || true)

    if [ -z "$CHANGED_FILES" ]; then
        echo -e "${YELLOW}No Python files changed. Running last failed tests instead.${NC}"
        PYTEST_CMD="$PYTEST_CMD --lf"
    else
        echo -e "${GREEN}Changed files:${NC}"
        echo "$CHANGED_FILES"

        # Convert source files to test file paths
        TEST_FILES=""
        for file in $CHANGED_FILES; do
            if [[ $file == tests/* ]]; then
                # It's already a test file
                TEST_FILES="$TEST_FILES $file"
            elif [[ $file == src/cortex/* ]]; then
                # Map cortex source files to test files
                basename=$(basename "$file" .py)
                # Look for matching test files
                matching_tests=$(find tests -name "test_${basename}.py" -o -name "test_*${basename}*.py" 2>/dev/null || true)
                if [ -n "$matching_tests" ]; then
                    TEST_FILES="$TEST_FILES $matching_tests"
                fi
            fi
        done

        if [ -n "$TEST_FILES" ]; then
            PYTEST_CMD="$PYTEST_CMD $TEST_FILES"
        else
            echo -e "${YELLOW}No matching test files found. Running last failed tests.${NC}"
            PYTEST_CMD="$PYTEST_CMD --lf"
        fi
    fi
fi

# Print command
echo -e "${BLUE}Running:${NC} $PYTEST_CMD"
echo ""

# Execute tests
eval $PYTEST_CMD

# Capture exit code
EXIT_CODE=$?

# Print summary
echo ""
if [ $EXIT_CODE -eq 0 ]; then
    echo -e "${GREEN}✓ All tests passed!${NC}"
else
    echo -e "${RED}✗ Some tests failed.${NC}"
fi

# Show coverage report location if generated
if [ "$COVERAGE" = true ]; then
    echo -e "${BLUE}Coverage report: htmlcov/index.html${NC}"
fi

exit $EXIT_CODE
