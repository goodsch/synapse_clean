#!/bin/bash
# Test script for SYNAP-57 search integration

set -e

echo "======================================"
echo "Testing Search API Integration"
echo "======================================"
echo

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print status
print_status() {
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✓${NC} $1"
    else
        echo -e "${RED}✗${NC} $1"
        exit 1
    fi
}

# 1. Check if migration file exists
echo "1. Checking migration file..."
if [ -f "src/database/02-search-indexes.sql" ]; then
    echo -e "${GREEN}✓${NC} Migration file exists"
else
    echo -e "${RED}✗${NC} Migration file not found"
    exit 1
fi

# 2. Check if search route exists
echo "2. Checking search route..."
if [ -f "src/cortex/api/routes/search.py" ]; then
    echo -e "${GREEN}✓${NC} Search route exists"
else
    echo -e "${RED}✗${NC} Search route not found"
    exit 1
fi

# 3. Check if main.py includes search router
echo "3. Checking main.py integration..."
if grep -q "from .routes import.*search" src/cortex/api/main.py; then
    echo -e "${GREEN}✓${NC} Search router imported in main.py"
else
    echo -e "${RED}✗${NC} Search router not imported"
    exit 1
fi

if grep -q "app.include_router(search.router" src/cortex/api/main.py; then
    echo -e "${GREEN}✓${NC} Search router registered in main.py"
else
    echo -e "${RED}✗${NC} Search router not registered"
    exit 1
fi

# 4. Verify Python syntax
echo "4. Checking Python syntax..."
cd src/cortex/api
python -m py_compile routes/search.py 2>/dev/null
print_status "Search module syntax valid"
cd ../../..

# 5. Check dependencies
echo "5. Checking dependencies..."
if grep -q "fastapi" requirements.txt && grep -q "redis" requirements.txt; then
    echo -e "${GREEN}✓${NC} Required dependencies in requirements.txt"
else
    echo -e "${YELLOW}⚠${NC} Some dependencies may be missing"
fi

# 6. Check documentation
echo "6. Checking documentation..."
if [ -f "docs/search-integration-guide.md" ]; then
    echo -e "${GREEN}✓${NC} Integration guide created"
else
    echo -e "${YELLOW}⚠${NC} Integration guide not found"
fi

# 7. Count search endpoints
echo "7. Counting search endpoints..."
endpoint_count=$(grep -c "@router\." src/cortex/api/routes/search.py || echo 0)
echo -e "${GREEN}✓${NC} Found $endpoint_count search endpoints"

echo
echo "======================================"
echo -e "${GREEN}All checks passed!${NC}"
echo "======================================"
echo
echo "Next steps:"
echo "  1. Apply database migration: psql -f src/database/02-search-indexes.sql"
echo "  2. Start Cortex API: cd src/cortex/api && python main.py"
echo "  3. Test endpoints: curl http://localhost:8000/api/v1/search/text"
echo "  4. Read guide: docs/search-integration-guide.md"
echo
