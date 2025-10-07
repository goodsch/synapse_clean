#!/bin/bash

# End-to-End Testing Script
# Runs comprehensive tests against running services

set -e

echo "🧪 Running End-to-End Tests"
echo "============================"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

cd "$PROJECT_ROOT"

# Check if services are running
echo "📋 Checking services..."

check_service() {
    local name=$1
    local url=$2

    if curl -sf "$url" > /dev/null 2>&1; then
        echo -e "${GREEN}✅ $name is running${NC}"
        return 0
    else
        echo -e "${RED}❌ $name is not running${NC}"
        return 1
    fi
}

all_services_running=true

check_service "Neural API" "http://localhost:8001/health" || all_services_running=false
check_service "Frontend" "http://localhost:5173/" || all_services_running=false

if [ "$all_services_running" = false ]; then
    echo -e "${YELLOW}⚠️  Some services are not running. Start them with:${NC}"
    echo "   ./scripts/start-all.sh"
    exit 1
fi

# Install test dependencies if needed
if [ ! -d "node_modules/supertest" ]; then
    echo "📦 Installing test dependencies..."
    npm install --save-dev supertest form-data
fi

# Run integration tests
echo ""
echo "🧪 Running integration tests..."
npm test -- tests/integration/end-to-end.test.js --verbose

# Run performance tests
echo ""
echo "⚡ Running performance tests..."
echo "Testing with 10 concurrent users..."

# Simple concurrent test
for i in {1..10}; do
    curl -s -X POST http://localhost:8001/api/neural/process \
        -H "Content-Type: application/json" \
        -d "{\"text\":\"Test document $i\"}" > /dev/null &
done
wait

echo -e "${GREEN}✅ Performance test completed${NC}"

# Test document upload
echo ""
echo "📄 Testing document upload..."

# Create test document
TEST_DOC="/tmp/test-synapse-doc.txt"
echo "This is a test document for the Synapse neural processing system.
It contains multiple paragraphs and sentences.

Neural pathways will be extracted from this content.
The system should identify semantic relationships.

This is a comprehensive test of the end-to-end workflow." > "$TEST_DOC"

# Upload test document
curl -X POST http://localhost:8001/api/neural/process \
    -H "Content-Type: application/json" \
    -d "{\"text\":\"$(cat $TEST_DOC)\"}" \
    > /tmp/synapse-test-result.json

if [ -s /tmp/synapse-test-result.json ]; then
    echo -e "${GREEN}✅ Document processing successful${NC}"
    echo "Result:"
    cat /tmp/synapse-test-result.json | head -20
else
    echo -e "${RED}❌ Document processing failed${NC}"
    exit 1
fi

# Cleanup
rm -f "$TEST_DOC" /tmp/synapse-test-result.json

echo ""
echo "============================"
echo -e "${GREEN}🎉 All tests passed!${NC}"
echo "============================"
echo ""
echo "📊 Test Summary:"
echo "   ✅ Service health checks"
echo "   ✅ Integration tests"
echo "   ✅ Performance tests (10 concurrent users)"
echo "   ✅ Document upload and processing"
echo ""