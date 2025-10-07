#!/bin/bash

###############################################################################
# API Integration Test Script
# Tests connectivity and basic functionality of all API endpoints
###############################################################################

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}Synapse API Integration Tests${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

# Test counter
TESTS_PASSED=0
TESTS_FAILED=0

# Function to test an endpoint
test_endpoint() {
  local name=$1
  local url=$2
  local method=${3:-GET}
  local data=${4:-}
  local expected_status=${5:-200}

  echo -e "${YELLOW}Testing: $name${NC}"
  echo -e "  URL: $url"
  echo -e "  Method: $method"

  if [ "$method" = "GET" ]; then
    response=$(curl -s -w "\n%{http_code}" "$url")
  else
    response=$(curl -s -w "\n%{http_code}" -X "$method" "$url" \
      -H "Content-Type: application/json" \
      -d "$data")
  fi

  status=$(echo "$response" | tail -n 1)
  body=$(echo "$response" | head -n -1)

  if [ "$status" = "$expected_status" ]; then
    echo -e "${GREEN}✓ PASSED${NC} (Status: $status)"
    TESTS_PASSED=$((TESTS_PASSED + 1))

    # Pretty print JSON response if available
    if command -v jq &> /dev/null; then
      echo "$body" | jq '.' 2>/dev/null || echo "$body"
    else
      echo "$body"
    fi
  else
    echo -e "${RED}✗ FAILED${NC} (Expected: $expected_status, Got: $status)"
    echo "Response: $body"
    TESTS_FAILED=$((TESTS_FAILED + 1))
  fi

  echo ""
}

###############################################################################
# Test Neural API (Port 8001)
###############################################################################

echo -e "${BLUE}Testing Neural API (FastAPI - Port 8001)${NC}"
echo -e "${BLUE}==========================================${NC}"
echo ""

# Health check
test_endpoint \
  "Neural API Health Check" \
  "http://localhost:8001/health"

# Get statistics
test_endpoint \
  "Neural API Statistics" \
  "http://localhost:8001/neural/stats"

# Process text
test_endpoint \
  "Neural API - Process Text" \
  "http://localhost:8001/neural/process" \
  "POST" \
  '{"text": "Artificial intelligence is transforming how we process information and make decisions.", "mode": "analyze"}'

# Get taxonomy
test_endpoint \
  "Neural API - Get Taxonomy" \
  "http://localhost:8001/neural/taxonomy"

# Query pathways
test_endpoint \
  "Neural API - Query Pathways" \
  "http://localhost:8001/neural/pathways/query" \
  "POST" \
  '{"min_strength": 0.3, "max_results": 10}'

# Analyze relationships
test_endpoint \
  "Neural API - Analyze Relationships" \
  "http://localhost:8001/neural/analyze" \
  "POST" \
  '{"texts": ["Machine learning enables pattern recognition.", "Deep learning networks process complex data."], "include_sentiment": true}'

###############################################################################
# Test Cortex API (Port 8080)
###############################################################################

echo -e "${BLUE}Testing Cortex API (Express - Port 8080)${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

# Health check
test_endpoint \
  "Cortex API Health Check" \
  "http://localhost:8080/health"

# API documentation
test_endpoint \
  "Cortex API Documentation" \
  "http://localhost:8080/api"

# Pipeline status
test_endpoint \
  "Cortex API - Pipeline Status" \
  "http://localhost:8080/api/ui/pipeline"

# Pipeline stages
test_endpoint \
  "Cortex API - Pipeline Stages" \
  "http://localhost:8080/api/ui/pipeline/stages"

# Knowledge graph
test_endpoint \
  "Cortex API - Knowledge Graph" \
  "http://localhost:8080/api/ui/knowledge-graph"

# Documents
test_endpoint \
  "Cortex API - Documents" \
  "http://localhost:8080/api/ui/documents"

# Decay monitoring
test_endpoint \
  "Cortex API - Decay Monitoring" \
  "http://localhost:8080/api/ui/decay"

# System monitor
test_endpoint \
  "Cortex API - System Monitor" \
  "http://localhost:8080/api/ui/monitor"

# WebSocket status
test_endpoint \
  "Cortex API - WebSocket Status" \
  "http://localhost:8080/api/websocket/status"

###############################################################################
# Test NeuroGarden Frontend (Port 5173)
###############################################################################

echo -e "${BLUE}Testing NeuroGarden Frontend (Port 5173)${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

# Check if Vite dev server is running
if curl -s "http://localhost:5173" > /dev/null 2>&1; then
  echo -e "${GREEN}✓ NeuroGarden frontend is accessible${NC}"
  TESTS_PASSED=$((TESTS_PASSED + 1))
else
  echo -e "${RED}✗ NeuroGarden frontend is not accessible${NC}"
  TESTS_FAILED=$((TESTS_FAILED + 1))
fi

echo ""

###############################################################################
# Test Summary
###############################################################################

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}Test Summary${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

TOTAL_TESTS=$((TESTS_PASSED + TESTS_FAILED))
echo -e "Total Tests: $TOTAL_TESTS"
echo -e "${GREEN}Passed: $TESTS_PASSED${NC}"
echo -e "${RED}Failed: $TESTS_FAILED${NC}"
echo ""

if [ $TESTS_FAILED -eq 0 ]; then
  echo -e "${GREEN}All tests passed! ✓${NC}"
  exit 0
else
  echo -e "${RED}Some tests failed. Please check the output above.${NC}"
  exit 1
fi