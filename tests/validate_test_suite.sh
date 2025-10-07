#!/bin/bash
# Validation Script for Search Analytics Test Suite
# Verifies all test files are present and properly structured

set -e

GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${GREEN}=== Validating Search Analytics Test Suite ===${NC}\n"

# File existence checks
echo "Checking test files..."
files=(
    "tests/cortex/models/test_search_log.py"
    "tests/cortex/services/test_analytics_cleanup.py"
    "tests/cortex/migrations/test_search_analytics_migration.py"
    "tests/integration/test_search_analytics_integration.py"
    "tests/conftest.py"
    "scripts/run_analytics_tests.sh"
)

all_exist=true
for file in "${files[@]}"; do
    if [ -f "$file" ]; then
        echo -e "${GREEN}✓${NC} $file"
    else
        echo -e "${RED}✗${NC} $file (MISSING)"
        all_exist=false
    fi
done

if [ "$all_exist" = false ]; then
    echo -e "\n${RED}ERROR: Some test files are missing${NC}"
    exit 1
fi

echo -e "\n${GREEN}All test files present${NC}\n"

# Syntax validation
echo "Validating Python syntax..."
python_files=(
    "tests/cortex/models/test_search_log.py"
    "tests/cortex/services/test_analytics_cleanup.py"
    "tests/cortex/migrations/test_search_analytics_migration.py"
    "tests/integration/test_search_analytics_integration.py"
)

all_valid=true
for file in "${python_files[@]}"; do
    if python3 -m py_compile "$file" 2>/dev/null; then
        echo -e "${GREEN}✓${NC} $file syntax OK"
    else
        echo -e "${RED}✗${NC} $file syntax ERROR"
        all_valid=false
    fi
done

if [ "$all_valid" = false ]; then
    echo -e "\n${RED}ERROR: Some files have syntax errors${NC}"
    exit 1
fi

echo -e "\n${GREEN}All files have valid syntax${NC}\n"

# Count tests
echo "Counting test functions..."
test_count=$(grep -r "def test_" "${python_files[@]}" | wc -l)
echo -e "${YELLOW}Total test functions: $test_count${NC}\n"

if [ "$test_count" -lt 50 ]; then
    echo -e "${RED}WARNING: Expected >50 tests, found $test_count${NC}"
fi

# Documentation checks
echo "Checking documentation..."
docs=(
    "tests/cortex/README_ANALYTICS_TESTS.md"
    "tests/cortex/QUICK_START_TESTING.md"
    "tests/TEST_SUITE_SUMMARY.md"
)

for doc in "${docs[@]}"; do
    if [ -f "$doc" ]; then
        echo -e "${GREEN}✓${NC} $doc"
    else
        echo -e "${YELLOW}!${NC} $doc (optional, not found)"
    fi
done

echo -e "\n${GREEN}=== Validation Complete ===${NC}"
echo -e "\nTest suite is ready for execution!"
echo -e "Run: ${YELLOW}./scripts/run_analytics_tests.sh --all -v${NC}\n"
