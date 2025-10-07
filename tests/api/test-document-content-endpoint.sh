#!/bin/bash
# Test script for document content endpoint
# Tests all formats and error conditions

set -e

API_URL="${API_URL:-http://localhost:8080}"
DOCUMENT_ID="${1:-}"

echo "==================================="
echo "Document Content Endpoint Test"
echo "==================================="
echo ""
echo "API URL: $API_URL"
echo ""

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Test counter
TESTS_PASSED=0
TESTS_FAILED=0

# Function to run a test
run_test() {
    local test_name="$1"
    local endpoint="$2"
    local expected_status="${3:-200}"

    echo -e "${YELLOW}Testing: $test_name${NC}"
    echo "Endpoint: $endpoint"

    response=$(curl -s -w "\n%{http_code}" "$API_URL$endpoint")
    http_code=$(echo "$response" | tail -n1)
    body=$(echo "$response" | head -n -1)

    if [ "$http_code" = "$expected_status" ]; then
        echo -e "${GREEN}✓ PASSED${NC} (HTTP $http_code)"
        ((TESTS_PASSED++))
        echo "Response preview:"
        echo "$body" | jq -C '.' 2>/dev/null | head -20 || echo "$body" | head -10
    else
        echo -e "${RED}✗ FAILED${NC} (Expected $expected_status, got $http_code)"
        ((TESTS_FAILED++))
        echo "Response:"
        echo "$body" | jq -C '.' 2>/dev/null || echo "$body"
    fi
    echo ""
}

# 1. Test health check first
echo "=== Checking API Server Health ==="
run_test "API Health Check" "/health" 200

# 2. Get list of documents to find a valid ID
if [ -z "$DOCUMENT_ID" ]; then
    echo "=== Fetching Available Documents ==="
    docs_response=$(curl -s "$API_URL/api/ui/documents?limit=1")
    DOCUMENT_ID=$(echo "$docs_response" | jq -r '.data[0].id // empty')

    if [ -z "$DOCUMENT_ID" ]; then
        echo -e "${YELLOW}⚠ No documents found. Creating test document...${NC}"

        # Create a test document
        create_response=$(curl -s -X POST "$API_URL/api/ui/documents" \
            -H "Content-Type: application/json" \
            -d '{
                "title": "Test Document for Content API",
                "content": "This is a test document.\n\nChapter 1: Introduction\n\nThis chapter introduces the main concepts.\n\nChapter 2: Implementation\n\nThis chapter covers implementation details.",
                "content_type": "text/plain",
                "metadata": {"author": "Test Suite", "tags": ["test", "api"]},
                "auto_process": false
            }')

        DOCUMENT_ID=$(echo "$create_response" | jq -r '.data.id // empty')

        if [ -z "$DOCUMENT_ID" ]; then
            echo -e "${RED}✗ Failed to create test document${NC}"
            echo "$create_response"
            exit 1
        fi

        echo -e "${GREEN}✓ Created test document: $DOCUMENT_ID${NC}"
        echo ""
    fi
fi

echo "=== Using Document ID: $DOCUMENT_ID ==="
echo ""

# 3. Test basic content retrieval (raw format)
run_test "Get Document Content - Raw Format" \
    "/api/ui/documents/$DOCUMENT_ID/content" 200

# 4. Test format conversions
run_test "Get Document Content - HTML Format" \
    "/api/ui/documents/$DOCUMENT_ID/content?format=html" 200

run_test "Get Document Content - Markdown Format" \
    "/api/ui/documents/$DOCUMENT_ID/content?format=markdown" 200

run_test "Get Document Content - Text Format" \
    "/api/ui/documents/$DOCUMENT_ID/content?format=text" 200

run_test "Get Document Content - JSON Format" \
    "/api/ui/documents/$DOCUMENT_ID/content?format=json" 200

# 5. Test metadata inclusion
run_test "Get Document Content - With Metadata" \
    "/api/ui/documents/$DOCUMENT_ID/content?include_metadata=true" 200

run_test "Get Document Content - Without Metadata" \
    "/api/ui/documents/$DOCUMENT_ID/content?include_metadata=false" 200

# 6. Test overlays
run_test "Get Document Content - With Overlays" \
    "/api/ui/documents/$DOCUMENT_ID/content?include_overlays=true" 200

# 7. Test combined parameters
run_test "Get Document Content - HTML + Metadata + Overlays" \
    "/api/ui/documents/$DOCUMENT_ID/content?format=html&include_metadata=true&include_overlays=true" 200

# 8. Test error conditions
echo "=== Testing Error Conditions ==="

run_test "Get Content - Invalid Document ID" \
    "/api/ui/documents/00000000-0000-0000-0000-000000000000/content" 404

run_test "Get Content - Malformed UUID" \
    "/api/ui/documents/invalid-uuid/content" 400

run_test "Get Content - Invalid Format" \
    "/api/ui/documents/$DOCUMENT_ID/content?format=invalid" 400

# 9. Test detailed response structure
echo "=== Validating Response Structure ==="
echo -e "${YELLOW}Testing: Response Structure Validation${NC}"

response=$(curl -s "$API_URL/api/ui/documents/$DOCUMENT_ID/content?include_metadata=true")

# Check for required fields
has_document_id=$(echo "$response" | jq -e '.data.document_id' >/dev/null 2>&1 && echo "yes" || echo "no")
has_title=$(echo "$response" | jq -e '.data.title' >/dev/null 2>&1 && echo "yes" || echo "no")
has_content=$(echo "$response" | jq -e '.data.content' >/dev/null 2>&1 && echo "yes" || echo "no")
has_metadata=$(echo "$response" | jq -e '.data.metadata' >/dev/null 2>&1 && echo "yes" || echo "no")
has_statistics=$(echo "$response" | jq -e '.data.statistics' >/dev/null 2>&1 && echo "yes" || echo "no")

echo "Response structure check:"
echo "  - document_id: $has_document_id"
echo "  - title: $has_title"
echo "  - content: $has_content"
echo "  - metadata: $has_metadata"
echo "  - statistics: $has_statistics"

if [ "$has_document_id" = "yes" ] && [ "$has_title" = "yes" ] && [ "$has_content" = "yes" ] && [ "$has_metadata" = "yes" ] && [ "$has_statistics" = "yes" ]; then
    echo -e "${GREEN}✓ All required fields present${NC}"
    ((TESTS_PASSED++))
else
    echo -e "${RED}✗ Missing required fields${NC}"
    ((TESTS_FAILED++))
fi

echo ""
echo "Full response with metadata:"
echo "$response" | jq -C '.data | {document_id, title, content_type, format, metadata, statistics}' 2>/dev/null || echo "$response"
echo ""

# Summary
echo "==================================="
echo "Test Summary"
echo "==================================="
echo -e "${GREEN}Passed: $TESTS_PASSED${NC}"
echo -e "${RED}Failed: $TESTS_FAILED${NC}"
echo "==================================="

if [ $TESTS_FAILED -eq 0 ]; then
    echo -e "${GREEN}✓ All tests passed!${NC}"
    exit 0
else
    echo -e "${RED}✗ Some tests failed${NC}"
    exit 1
fi