#!/bin/bash

# Manual Testing Script for Running Services
# Tests neural processing and frontend without requiring all services

set -e

echo "🧪 Synapse Manual Testing"
echo "========================="

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Test counters
PASSED=0
FAILED=0

test_endpoint() {
    local name=$1
    local url=$2
    local method=${3:-GET}
    local data=${4:-}

    echo -n "Testing $name... "

    if [ "$method" = "POST" ]; then
        response=$(curl -s -w "\n%{http_code}" -X POST "$url" -H "Content-Type: application/json" -d "$data")
    else
        response=$(curl -s -w "\n%{http_code}" "$url")
    fi

    status_code=$(echo "$response" | tail -n1)
    body=$(echo "$response" | head -n-1)

    if [ "$status_code" = "200" ]; then
        echo -e "${GREEN}✅ PASS${NC} (HTTP $status_code)"
        PASSED=$((PASSED + 1))
        return 0
    else
        echo -e "${RED}❌ FAIL${NC} (HTTP $status_code)"
        FAILED=$((FAILED + 1))
        return 1
    fi
}

echo ""
echo "📍 Testing Neural API (http://localhost:8001)..."
echo "================================================"

# Health check
test_endpoint "Health Check" "http://localhost:8001/health"

# Neural processing
if test_endpoint "Neural Processing" "http://localhost:8001/api/neural/process" "POST" '{"text":"This is a test of the neural processing system. It should extract pathways and relationships."}'; then
    echo "   Checking response format..."
    response=$(curl -s -X POST "http://localhost:8001/api/neural/process" \
        -H "Content-Type: application/json" \
        -d '{"text":"Test pathways"}')

    if echo "$response" | grep -q "pathways"; then
        echo -e "   ${GREEN}✅ Response contains pathways${NC}"
    else
        echo -e "   ${YELLOW}⚠️  Response missing pathways field${NC}"
    fi
fi

# Pathway extraction
test_endpoint "Pathway Extraction" "http://localhost:8001/api/neural/pathways?text=Test+pathway+extraction"

# Graph generation
test_endpoint "Graph Generation" "http://localhost:8001/api/neural/graph?text=Test+graph"

# Statistics
test_endpoint "Statistics" "http://localhost:8001/api/neural/stats"

# Embeddings
test_endpoint "Embeddings" "http://localhost:8001/api/neural/embeddings" "POST" '{"texts":["test 1","test 2"]}'

echo ""
echo "📍 Testing Frontend (http://localhost:5173)..."
echo "=============================================="

test_endpoint "Frontend Root" "http://localhost:5173/"
test_endpoint "Frontend Assets" "http://localhost:5173/@vite/client"

echo ""
echo "⚡ Performance Testing..."
echo "========================="

echo "Running 10 concurrent requests..."
start_time=$(date +%s)

for i in {1..10}; do
    curl -s -X POST http://localhost:8001/api/neural/process \
        -H "Content-Type: application/json" \
        -d "{\"text\":\"Performance test document $i with content for processing.\"}" \
        > /dev/null &
done

wait

end_time=$(date +%s)
duration=$((end_time - start_time))

echo -e "${GREEN}✅ Completed in ${duration}s${NC}"
PASSED=$((PASSED + 1))

echo ""
echo "📄 Document Processing Test..."
echo "=============================="

# Create test document
TEST_TEXT="This is a comprehensive test document for the Synapse neural processing system.
It contains multiple paragraphs with various semantic relationships.

The neural network should identify conceptual pathways between ideas.
Embeddings will be generated for semantic similarity analysis.

This tests the complete end-to-end workflow including:
- Text ingestion and preprocessing
- Neural pathway extraction
- Relationship graph generation
- Statistical analysis

The system demonstrates biological-inspired processing mechanisms."

echo "Processing test document..."
response=$(curl -s -X POST http://localhost:8001/api/neural/process \
    -H "Content-Type: application/json" \
    -d "{\"text\":\"$TEST_TEXT\"}")

if echo "$response" | grep -q "pathways"; then
    pathway_count=$(echo "$response" | grep -o '"pathways"' | wc -l)
    echo -e "${GREEN}✅ Document processed successfully${NC}"
    echo "   Response preview:"
    echo "$response" | head -c 500
    echo "..."
    PASSED=$((PASSED + 1))
else
    echo -e "${RED}❌ Document processing failed${NC}"
    echo "   Response: $response"
    FAILED=$((FAILED + 1))
fi

echo ""
echo "=============================="
echo "📊 Test Results"
echo "=============================="
echo -e "${GREEN}Passed: $PASSED${NC}"
echo -e "${RED}Failed: $FAILED${NC}"
echo "=============================="

if [ $FAILED -eq 0 ]; then
    echo -e "${GREEN}🎉 All tests passed!${NC}"
    exit 0
else
    echo -e "${YELLOW}⚠️  Some tests failed${NC}"
    exit 1
fi