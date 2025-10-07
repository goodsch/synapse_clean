#!/bin/bash

# Task 2 Frontend Test Suite
# Comprehensive testing for SearchBar fuzzy search integration

set -e

echo "╔════════════════════════════════════════════════════════╗"
echo "║    TASK 2: FRONTEND SEARCHBAR TEST SUITE              ║"
echo "╚════════════════════════════════════════════════════════╝"
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Test result tracking
TOTAL_TESTS=0
PASSED_TESTS=0
FAILED_TESTS=0

# Function to run test and track results
run_test() {
  local test_name=$1
  local test_command=$2

  TOTAL_TESTS=$((TOTAL_TESTS + 1))

  echo -e "${BLUE}Running: ${test_name}${NC}"

  if eval "$test_command"; then
    echo -e "${GREEN}✅ PASSED${NC}"
    PASSED_TESTS=$((PASSED_TESTS + 1))
    return 0
  else
    echo -e "${RED}❌ FAILED${NC}"
    FAILED_TESTS=$((FAILED_TESTS + 1))
    return 1
  fi
}

echo "=== 1. UNIT TESTS ==="
echo ""

# Fuse.js search service unit tests
run_test "Fuse.js Search Service" \
  "npm test -- src/neurogarden/tests/unit/services/search-service.test.js --silent"

# Pinia store tests
run_test "Search Store (Pinia)" \
  "npm test -- tests/unit/stores/search.test.js --silent"

echo ""
echo "=== 2. INTEGRATION TESTS ==="
echo ""

# SearchBar integration with neural pipeline
run_test "SearchBar Neural Pipeline Integration" \
  "npm test -- tests/integration/searchbar-integration.test.js --silent"

# Hybrid search integration (Fuse.js + Qdrant)
run_test "Hybrid Search Integration" \
  "npm test -- tests/integration/searchbar-hybrid-search.test.js --silent"

# Full search integration
run_test "Full Search Integration" \
  "npm test -- tests/integration/search-integration.test.js --silent"

echo ""
echo "=== 3. PERFORMANCE TESTS ==="
echo ""

# Fuse.js benchmark (1000+ documents)
run_test "Fuse.js Performance Benchmark" \
  "npm test -- tests/performance/fuse-search-benchmark.test.js --silent"

# SearchBar performance test
run_test "SearchBar Performance (<500ms target)" \
  "npm test -- tests/performance/search-graph-performance.test.js --silent"

echo ""
echo "=== 4. E2E TESTS (if Playwright available) ==="
echo ""

if command -v playwright &> /dev/null; then
  # Typo-tolerant search scenarios
  run_test "E2E: Typo-Tolerant Search" \
    "npx playwright test tests/e2e/search-e2e.spec.js --silent"

  # User flow tests
  run_test "E2E: Search Graph User Flows" \
    "npx playwright test tests/e2e/search-graph-user-flows.spec.js --silent"

  # Mobile testing
  run_test "E2E: Mobile Search" \
    "npx playwright test tests/e2e/search-graph-mobile.spec.js --silent"
else
  echo -e "${YELLOW}⚠️  Playwright not installed - skipping E2E tests${NC}"
fi

echo ""
echo "=== 5. ACCESSIBILITY TESTS ==="
echo ""

# Accessibility testing
if [ -f "tests/accessibility/search-graph-accessibility.test.js" ]; then
  run_test "Accessibility Testing" \
    "npm test -- tests/accessibility/search-graph-accessibility.test.js --silent"
else
  echo -e "${YELLOW}⚠️  Accessibility tests not found - skipping${NC}"
fi

echo ""
echo "=== 6. COVERAGE ANALYSIS ==="
echo ""

# Run coverage for frontend components
echo -e "${BLUE}Running coverage analysis...${NC}"
npm test -- tests/integration/searchbar-hybrid-search.test.js --coverage --silent || true

echo ""
echo "╔════════════════════════════════════════════════════════╗"
echo "║                 TEST RESULTS SUMMARY                   ║"
echo "╚════════════════════════════════════════════════════════╝"
echo ""
echo "Total Tests:  $TOTAL_TESTS"
echo -e "${GREEN}Passed:       $PASSED_TESTS${NC}"
echo -e "${RED}Failed:       $FAILED_TESTS${NC}"
echo ""

# Calculate pass rate
if [ $TOTAL_TESTS -gt 0 ]; then
  PASS_RATE=$((PASSED_TESTS * 100 / TOTAL_TESTS))
  echo "Pass Rate:    ${PASS_RATE}%"

  if [ $PASS_RATE -ge 80 ]; then
    echo -e "${GREEN}Status:       ✅ QUALITY GATE PASSED${NC}"
    exit 0
  else
    echo -e "${RED}Status:       ❌ QUALITY GATE FAILED (requires ≥80%)${NC}"
    exit 1
  fi
else
  echo -e "${YELLOW}Status:       ⚠️  NO TESTS RUN${NC}"
  exit 1
fi
