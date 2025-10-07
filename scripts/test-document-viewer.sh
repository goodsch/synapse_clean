#!/bin/bash
# Manual Testing Script for Document Viewer Integration
# Tests the complete flow: upload → library → view → content display

set -e

API_BASE="${API_BASE_URL:-http://localhost:8080}"
TEST_DIR="$(dirname "$0")/../tests/fixtures"

echo "==================================="
echo "Document Viewer Integration Testing"
echo "==================================="
echo ""
echo "API Base URL: $API_BASE"
echo "Test Fixtures: $TEST_DIR"
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Test counter
TESTS_PASSED=0
TESTS_FAILED=0

# Helper function for test results
test_result() {
  if [ $1 -eq 0 ]; then
    echo -e "${GREEN}✓ PASS${NC}: $2"
    ((TESTS_PASSED++))
  else
    echo -e "${RED}✗ FAIL${NC}: $2"
    ((TESTS_FAILED++))
  fi
}

# Create test fixtures
echo "Creating test fixtures..."
mkdir -p "$TEST_DIR"

# Create test TXT file
cat > "$TEST_DIR/test-document.txt" << 'EOF'
This is a test document for the document viewer integration.

It contains multiple paragraphs to test the display functionality.

The reader should properly format this text and display it with appropriate styling.

Testing different types of content:
- Bullet points
- Line breaks
- Multiple sections

This helps validate that the complete flow works correctly.
EOF

# Create test MD file
cat > "$TEST_DIR/test-markdown.md" << 'EOF'
# Test Markdown Document

This is a **markdown** document for testing.

## Features to Test

1. Headers
2. **Bold text**
3. *Italic text*
4. Lists

### Code blocks

```javascript
console.log('Hello, world!');
```

### Links and emphasis

This is a [link](https://example.com) and this is _emphasized_.

EOF

echo -e "${GREEN}Test fixtures created${NC}"
echo ""

# Test 1: Check API health
echo "Test 1: Checking API health..."
if curl -s -f "$API_BASE/health" > /dev/null 2>&1; then
  test_result 0 "API is running and healthy"
else
  test_result 1 "API is not responding"
  echo -e "${RED}Cannot continue tests - API is not running${NC}"
  exit 1
fi
echo ""

# Test 2: Upload TXT document
echo "Test 2: Uploading TXT document..."
UPLOAD_RESPONSE=$(curl -s -X POST "$API_BASE/content/upload" \
  -F "file=@$TEST_DIR/test-document.txt" \
  -F 'metadata={"test": true}')

TXT_CONTENT_ID=$(echo "$UPLOAD_RESPONSE" | jq -r '.id // empty')

if [ -n "$TXT_CONTENT_ID" ]; then
  test_result 0 "TXT document uploaded (ID: $TXT_CONTENT_ID)"
  echo "   Status: $(echo "$UPLOAD_RESPONSE" | jq -r '.status')"
  echo "   Processing: $(echo "$UPLOAD_RESPONSE" | jq -r '.processing_complete')"
else
  test_result 1 "TXT document upload failed"
  echo "   Response: $UPLOAD_RESPONSE"
fi
echo ""

# Test 3: Upload MD document
echo "Test 3: Uploading MD document..."
MD_UPLOAD_RESPONSE=$(curl -s -X POST "$API_BASE/content/upload" \
  -F "file=@$TEST_DIR/test-markdown.md")

MD_CONTENT_ID=$(echo "$MD_UPLOAD_RESPONSE" | jq -r '.id // empty')

if [ -n "$MD_CONTENT_ID" ]; then
  test_result 0 "MD document uploaded (ID: $MD_CONTENT_ID)"
else
  test_result 1 "MD document upload failed"
fi
echo ""

# Test 4: Retrieve content list
echo "Test 4: Retrieving content list..."
LIST_RESPONSE=$(curl -s "$API_BASE/content?page=1&limit=20")
CONTENT_COUNT=$(echo "$LIST_RESPONSE" | jq '.contents | length')

if [ "$CONTENT_COUNT" -gt 0 ]; then
  test_result 0 "Content list retrieved ($CONTENT_COUNT items)"
  echo "   Total documents: $(echo "$LIST_RESPONSE" | jq -r '.total')"
else
  test_result 1 "Content list is empty"
fi
echo ""

# Test 5: Retrieve TXT content for reader
if [ -n "$TXT_CONTENT_ID" ]; then
  echo "Test 5: Retrieving TXT content for reader..."
  CONTENT_RESPONSE=$(curl -s "$API_BASE/content/$TXT_CONTENT_ID")

  HAS_TITLE=$(echo "$CONTENT_RESPONSE" | jq -r '.title // empty')
  HAS_CONTENT=$(echo "$CONTENT_RESPONSE" | jq -r '.content // empty')
  HAS_PROCESSED=$(echo "$CONTENT_RESPONSE" | jq -r '.processed_content // empty')
  WORD_COUNT=$(echo "$CONTENT_RESPONSE" | jq -r '.word_count // 0')

  if [ -n "$HAS_TITLE" ] && [ -n "$HAS_CONTENT" ] && [ "$WORD_COUNT" -gt 0 ]; then
    test_result 0 "TXT content retrieved with all required fields"
    echo "   Title: $HAS_TITLE"
    echo "   Word count: $WORD_COUNT"
    echo "   Content length: ${#HAS_CONTENT} chars"
  else
    test_result 1 "TXT content missing required fields"
    echo "   Title: $HAS_TITLE"
    echo "   Content: ${#HAS_CONTENT} chars"
    echo "   Processed: ${#HAS_PROCESSED} chars"
  fi
  echo ""
fi

# Test 6: Retrieve MD content for reader
if [ -n "$MD_CONTENT_ID" ]; then
  echo "Test 6: Retrieving MD content for reader..."
  MD_CONTENT_RESPONSE=$(curl -s "$API_BASE/content/$MD_CONTENT_ID")

  MD_HAS_CONTENT=$(echo "$MD_CONTENT_RESPONSE" | jq -r '.content // empty')
  MD_WORD_COUNT=$(echo "$MD_CONTENT_RESPONSE" | jq -r '.word_count // 0')

  if [ -n "$MD_HAS_CONTENT" ] && [ "$MD_WORD_COUNT" -gt 0 ]; then
    test_result 0 "MD content retrieved successfully"
    echo "   Word count: $MD_WORD_COUNT"
  else
    test_result 1 "MD content retrieval failed"
  fi
  echo ""
fi

# Test 7: Test 404 for non-existent content
echo "Test 7: Testing 404 for non-existent content..."
NOT_FOUND_RESPONSE=$(curl -s -w "%{http_code}" "$API_BASE/content/invalid_id" -o /dev/null)

if [ "$NOT_FOUND_RESPONSE" = "404" ]; then
  test_result 0 "404 returned for non-existent content"
else
  test_result 1 "Expected 404, got $NOT_FOUND_RESPONSE"
fi
echo ""

# Test 8: Verify content format is reader-ready
if [ -n "$TXT_CONTENT_ID" ]; then
  echo "Test 8: Verifying content format is reader-ready..."
  READER_RESPONSE=$(curl -s "$API_BASE/content/$TXT_CONTENT_ID")

  # Check all required reader fields
  HAS_ID=$(echo "$READER_RESPONSE" | jq -r '.id // empty')
  HAS_TITLE=$(echo "$READER_RESPONSE" | jq -r '.title // empty')
  HAS_AUTHOR=$(echo "$READER_RESPONSE" | jq -r '.author // empty')
  HAS_WORD_COUNT=$(echo "$READER_RESPONSE" | jq -r '.word_count // 0')
  HAS_CONTENT=$(echo "$READER_RESPONSE" | jq -r '.content // empty')
  HAS_PROCESSED=$(echo "$READER_RESPONSE" | jq -r '.processed_content // empty')

  ALL_FIELDS_PRESENT=true
  [ -z "$HAS_ID" ] && ALL_FIELDS_PRESENT=false
  [ -z "$HAS_TITLE" ] && ALL_FIELDS_PRESENT=false
  [ -z "$HAS_AUTHOR" ] && ALL_FIELDS_PRESENT=false
  [ "$HAS_WORD_COUNT" -eq 0 ] && ALL_FIELDS_PRESENT=false
  [ -z "$HAS_CONTENT" ] && ALL_FIELDS_PRESENT=false
  [ -z "$HAS_PROCESSED" ] && ALL_FIELDS_PRESENT=false

  if $ALL_FIELDS_PRESENT; then
    test_result 0 "All reader-required fields present"
    echo "   ✓ id: $HAS_ID"
    echo "   ✓ title: $HAS_TITLE"
    echo "   ✓ author: $HAS_AUTHOR"
    echo "   ✓ word_count: $HAS_WORD_COUNT"
    echo "   ✓ content: ${#HAS_CONTENT} chars"
    echo "   ✓ processed_content: ${#HAS_PROCESSED} chars"
  else
    test_result 1 "Some reader fields missing"
  fi
  echo ""
fi

# Test 9: Test error handling - missing file
echo "Test 9: Testing error handling for missing file..."
ERROR_RESPONSE=$(curl -s -X POST "$API_BASE/content/upload" \
  -F 'metadata={"test": true}')

ERROR_MSG=$(echo "$ERROR_RESPONSE" | jq -r '.error // empty')

if echo "$ERROR_MSG" | grep -qi "no file"; then
  test_result 0 "Proper error returned for missing file"
else
  test_result 1 "Error handling for missing file failed"
fi
echo ""

# Test 10: Performance check
echo "Test 10: Checking response time performance..."
START_TIME=$(date +%s%3N)
curl -s "$API_BASE/content?page=1&limit=20" > /dev/null
END_TIME=$(date +%s%3N)
DURATION=$((END_TIME - START_TIME))

if [ "$DURATION" -lt 1000 ]; then
  test_result 0 "Content list response time: ${DURATION}ms (< 1000ms)"
else
  test_result 1 "Content list response time: ${DURATION}ms (>= 1000ms)"
fi
echo ""

# Summary
echo "==================================="
echo "Test Summary"
echo "==================================="
echo -e "Tests Passed: ${GREEN}$TESTS_PASSED${NC}"
echo -e "Tests Failed: ${RED}$TESTS_FAILED${NC}"
echo ""

if [ "$TESTS_FAILED" -eq 0 ]; then
  echo -e "${GREEN}✓ All tests passed!${NC}"
  exit 0
else
  echo -e "${RED}✗ Some tests failed${NC}"
  exit 1
fi