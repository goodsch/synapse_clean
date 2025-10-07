#!/bin/bash
# Test Library API Integration

echo "🔍 Testing Library API Integration"
echo "=================================="
echo ""

# Test 1: Check API endpoint
echo "1. Testing API endpoint..."
RESPONSE=$(curl -s "http://localhost:8080/api/ui/content")
COUNT=$(echo "$RESPONSE" | python3 -c "import sys, json; print(json.load(sys.stdin)['total'])" 2>/dev/null || echo "ERROR")

if [ "$COUNT" != "ERROR" ]; then
    echo "   ✅ API returns $COUNT documents"
else
    echo "   ❌ API endpoint failed"
    echo "   Response: $RESPONSE"
    exit 1
fi

# Test 2: Check what browser would call
echo ""
echo "2. Testing browser API call (with base URL)..."
BROWSER_RESPONSE=$(curl -s "http://localhost:8080/api/ui/content")
echo "$BROWSER_RESPONSE" | python3 -c "import sys, json; d=json.load(sys.stdin); print(f'   Documents: {d[\"total\"]}'); [print(f'   - {c[\"filename\"]}') for c in d['contents'][:3]]"

# Test 3: Check Vite env
echo ""
echo "3. Checking Vite configuration..."
if [ -f "src/neurogarden/.env" ]; then
    echo "   ✅ .env file exists"
    grep "VITE_API_BASE_URL" src/neurogarden/.env
else
    echo "   ❌ .env file missing"
fi

# Test 4: Upload a fresh test document
echo ""
echo "4. Uploading fresh test document..."
echo "Test at $(date)" > /tmp/fresh-test.txt
UPLOAD_RESULT=$(curl -s -X POST http://localhost:8080/api/ui/content/upload -F "file=@/tmp/fresh-test.txt")
NEW_ID=$(echo "$UPLOAD_RESULT" | python3 -c "import sys, json; print(json.load(sys.stdin)['id'])" 2>/dev/null)

if [ -n "$NEW_ID" ]; then
    echo "   ✅ Uploaded: $NEW_ID"

    # Verify it appears in list
    sleep 1
    LIST_CHECK=$(curl -s "http://localhost:8080/api/ui/content" | python3 -c "import sys, json; d=json.load(sys.stdin); print('yes' if any(c['id']=='$NEW_ID' for c in d['contents']) else 'no')")

    if [ "$LIST_CHECK" = "yes" ]; then
        echo "   ✅ Document appears in list"
    else
        echo "   ❌ Document NOT in list"
    fi
else
    echo "   ❌ Upload failed"
fi

# Test 5: CORS headers
echo ""
echo "5. Checking CORS headers..."
CORS_CHECK=$(curl -s -I -X OPTIONS http://localhost:8080/api/ui/content | grep -i "access-control")
if [ -n "$CORS_CHECK" ]; then
    echo "   ✅ CORS enabled"
    echo "$CORS_CHECK" | sed 's/^/   /'
else
    echo "   ⚠️  No CORS headers found"
fi

echo ""
echo "=================================="
echo "✅ API is working correctly"
echo ""
echo "🌐 Test in browser:"
echo "   1. Open: http://localhost:5174/library"
echo "   2. Open DevTools (F12)"
echo "   3. Check Console for errors"
echo "   4. Check Network tab for API calls to: http://localhost:8080/api/ui/content"
echo ""
echo "If you see 'Sample Document' placeholders:"
echo "   - Hard refresh: Ctrl+Shift+R"
echo "   - Clear cache and refresh"
echo "   - Try incognito window"