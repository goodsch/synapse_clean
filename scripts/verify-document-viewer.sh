#!/bin/bash
# Verify Document Viewer Implementation (SYNAP-54)

echo "🔍 Verifying Document Viewer Implementation"
echo "=========================================="
echo ""

# Check LibraryView click handlers
echo "1️⃣ LibraryView click handlers..."
if grep -q "openDocument" src/neurogarden/src/views/LibraryView.vue && \
   grep -q "@click=\"openDocument(content)\"" src/neurogarden/src/views/LibraryView.vue && \
   grep -q "router.push({ name: 'reader'" src/neurogarden/src/views/LibraryView.vue; then
    echo "   ✅ Click handlers configured"
else
    echo "   ❌ Click handlers missing"
    exit 1
fi

# Check router configuration
echo "2️⃣ Router configuration..."
if grep -q "path: '/reader/:id'" src/neurogarden/src/router/index.js && \
   grep -q "name: 'reader'" src/neurogarden/src/router/index.js; then
    echo "   ✅ Reader route configured"
else
    echo "   ❌ Router not configured"
    exit 1
fi

# Check ReaderView component
echo "3️⃣ ReaderView component..."
if [ -f "src/neurogarden/src/components/Reader/ReaderView.vue" ]; then
    echo "   ✅ ReaderView exists"
else
    echo "   ❌ ReaderView not found"
    exit 1
fi

# Check API client
echo "4️⃣ API client getContent method..."
if grep -q "async getContent(contentId)" src/neurogarden/src/services/api.js; then
    echo "   ✅ API client method exists"
else
    echo "   ❌ API method missing"
    exit 1
fi

# Check backend endpoint
echo "5️⃣ Backend /content/:id endpoint..."
if [ -f "src/cortex/api/routes/content.js" ] && \
   grep -q "router.get('/:id'" src/cortex/api/routes/content.js; then
    echo "   ✅ Backend endpoint exists"
else
    echo "   ❌ Backend endpoint missing"
    exit 1
fi

echo ""
echo "✅ All components verified!"
echo ""
echo "📋 Implementation Complete:"
echo "  ✓ LibraryView has click handlers"
echo "  ✓ Router configured for /reader/:id"
echo "  ✓ ReaderView component ready"
echo "  ✓ API client has getContent()"
echo "  ✓ Backend endpoint /content/:id"
echo ""
echo "🚀 Test manually:"
echo "  1. cd src/cortex/api && npm start"
echo "  2. cd src/neurogarden && npm run dev"
echo "  3. Upload a document"
echo "  4. Click it in library → Opens in reader"
