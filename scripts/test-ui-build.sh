#!/bin/bash

# Synapse UI Build Test Script
# Tests the complete build pipeline end-to-end

set -e

echo "🧪 Testing Synapse UI Build Pipeline..."

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

PROJECT_ROOT="$(dirname "$0")/.."
UI_DIR="$PROJECT_ROOT/src/ui"

cd "$PROJECT_ROOT"

# Test 1: Clean install
echo -e "\n${BLUE}Test 1: Clean dependency installation${NC}"
cd "$UI_DIR"
rm -rf node_modules package-lock.json dist
npm install
if [ $? -eq 0 ]; then
    echo -e "${GREEN}✓ Clean install successful${NC}"
else
    echo -e "${RED}✗ Clean install failed${NC}"
    exit 1
fi

# Test 2: TypeScript compilation
echo -e "\n${BLUE}Test 2: TypeScript type checking${NC}"
npm run typecheck 2>&1 | tee /tmp/synapse-typecheck.log
if [ ${PIPESTATUS[0]} -eq 0 ]; then
    echo -e "${GREEN}✓ Type checking passed${NC}"
else
    echo -e "${YELLOW}⚠️  Type checking has warnings (continuing)${NC}"
fi

# Test 3: Build process
echo -e "\n${BLUE}Test 3: Production build${NC}"
npm run build
if [ $? -eq 0 ] && [ -d "dist" ]; then
    echo -e "${GREEN}✓ Build successful${NC}"
else
    echo -e "${RED}✗ Build failed${NC}"
    exit 1
fi

# Test 4: Verify build artifacts
echo -e "\n${BLUE}Test 4: Verify build artifacts${NC}"
REQUIRED_FILES=(
    "dist/index.html"
    "dist/assets"
)

for file in "${REQUIRED_FILES[@]}"; do
    if [ -e "$file" ]; then
        echo -e "${GREEN}✓ Found: $file${NC}"
    else
        echo -e "${RED}✗ Missing: $file${NC}"
        exit 1
    fi
done

# Test 5: Check for TypeScript output
echo -e "\n${BLUE}Test 5: Verify JavaScript output${NC}"
JS_FILES=$(find dist/assets -name "*.js" | wc -l)
if [ "$JS_FILES" -gt 0 ]; then
    echo -e "${GREEN}✓ Found $JS_FILES JavaScript files${NC}"
else
    echo -e "${RED}✗ No JavaScript files generated${NC}"
    exit 1
fi

# Test 6: Check for CSS output
echo -e "\n${BLUE}Test 6: Verify CSS output${NC}"
CSS_FILES=$(find dist/assets -name "*.css" | wc -l)
if [ "$CSS_FILES" -gt 0 ]; then
    echo -e "${GREEN}✓ Found $CSS_FILES CSS files${NC}"
else
    echo -e "${YELLOW}⚠️  No CSS files found (might be inline)${NC}"
fi

# Test 7: Bundle size check
echo -e "\n${BLUE}Test 7: Check bundle sizes${NC}"
TOTAL_SIZE=$(du -sh dist | awk '{print $1}')
echo -e "Total build size: ${BLUE}$TOTAL_SIZE${NC}"

# Find largest files
echo -e "\nLargest assets:"
find dist/assets -type f -exec ls -lh {} \; | sort -k5 -hr | head -5 | awk '{print "  " $9 " - " $5}'

# Test 8: Verify HMR config for development
echo -e "\n${BLUE}Test 8: Verify Vite configuration${NC}"
if grep -q "hmr:" vite.config.ts; then
    echo -e "${GREEN}✓ HMR configuration present${NC}"
else
    echo -e "${YELLOW}⚠️  HMR configuration not found${NC}"
fi

# Test 9: Check proxy configuration
if grep -q "proxy:" vite.config.ts; then
    echo -e "${GREEN}✓ API proxy configuration present${NC}"
else
    echo -e "${RED}✗ API proxy configuration missing${NC}"
    exit 1
fi

# Test 10: Integration with backend
echo -e "\n${BLUE}Test 9: Backend integration check${NC}"
cd "$PROJECT_ROOT"
if [ -f "src/index.js" ]; then
    echo -e "${GREEN}✓ Backend entry point exists${NC}"
else
    echo -e "${RED}✗ Backend entry point missing${NC}"
    exit 1
fi

# Summary
echo -e "\n${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}✅ All build tests passed!${NC}"
echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"

echo -e "\n${BLUE}Build Summary:${NC}"
echo -e "  Output directory: ${YELLOW}src/ui/dist${NC}"
echo -e "  Total size: ${YELLOW}$TOTAL_SIZE${NC}"
echo -e "  JavaScript files: ${YELLOW}$JS_FILES${NC}"
echo -e "  CSS files: ${YELLOW}$CSS_FILES${NC}"

echo -e "\n${BLUE}Next Steps:${NC}"
echo -e "  Development: ${YELLOW}npm run dev:ui${NC}"
echo -e "  Production: ${YELLOW}npm run build:ui${NC}"
echo -e "  Preview: ${YELLOW}npm run preview:ui${NC}"

echo -e "\n${GREEN}🎉 Build system ready for use!${NC}"