#!/bin/bash

# ============================================================================
# Search Migration Verification Script - SYNAP-57
# ============================================================================
# Automatically verifies that the search database migration was successful
# Usage: ./scripts/verify-search-migration.sh
# ============================================================================

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Database connection details
DB_CONTAINER="synapse-postgres"
DB_USER="cortex"
DB_NAME="synapse"

# Track results
PASSED=0
FAILED=0
WARNINGS=0

echo "=================================================="
echo "Search Migration Verification - SYNAP-57"
echo "=================================================="
echo ""

# Helper functions
print_pass() {
    echo -e "${GREEN}✓${NC} $1"
    ((PASSED++))
}

print_fail() {
    echo -e "${RED}✗${NC} $1"
    ((FAILED++))
}

print_warn() {
    echo -e "${YELLOW}⚠${NC} $1"
    ((WARNINGS++))
}

print_info() {
    echo -e "${BLUE}ℹ${NC} $1"
}

run_query() {
    docker exec -i "$DB_CONTAINER" psql -U "$DB_USER" -d "$DB_NAME" -t -c "$1" 2>&1
}

# ============================================================================
# VERIFICATION TESTS
# ============================================================================

echo "1. Checking PostgreSQL Container..."
if docker ps --format '{{.Names}}' | grep -q "^${DB_CONTAINER}$"; then
    print_pass "PostgreSQL container is running"
else
    print_fail "PostgreSQL container '${DB_CONTAINER}' is not running"
    exit 1
fi
echo ""

echo "2. Testing Database Connection..."
VERSION=$(run_query "SELECT version();" | head -1 | xargs)
if [[ $VERSION == *"PostgreSQL"* ]]; then
    print_pass "Database connection successful"
    print_info "Version: ${VERSION:0:50}..."
else
    print_fail "Cannot connect to database"
    exit 1
fi
echo ""

echo "3. Checking Required Extensions..."
PG_TRGM=$(run_query "SELECT extname FROM pg_extension WHERE extname = 'pg_trgm';" | xargs)
if [[ "$PG_TRGM" == "pg_trgm" ]]; then
    print_pass "pg_trgm extension installed"
else
    print_fail "pg_trgm extension missing"
fi

BTREE_GIN=$(run_query "SELECT extname FROM pg_extension WHERE extname = 'btree_gin';" | xargs)
if [[ "$BTREE_GIN" == "btree_gin" ]]; then
    print_pass "btree_gin extension installed"
else
    print_fail "btree_gin extension missing"
fi
echo ""

echo "4. Verifying tsvector Columns..."
TITLE_TSV=$(run_query "SELECT column_name FROM information_schema.columns WHERE table_name='documents' AND column_name='title_tsv';" | xargs)
if [[ "$TITLE_TSV" == "title_tsv" ]]; then
    print_pass "documents.title_tsv column exists"
else
    print_fail "documents.title_tsv column missing"
fi

CONTENT_TSV=$(run_query "SELECT column_name FROM information_schema.columns WHERE table_name='chunks' AND column_name='content_tsv';" | xargs)
if [[ "$CONTENT_TSV" == "content_tsv" ]]; then
    print_pass "chunks.content_tsv column exists"
else
    print_fail "chunks.content_tsv column missing"
fi

SEARCH_TSV=$(run_query "SELECT column_name FROM information_schema.columns WHERE table_name='concepts' AND column_name='search_tsv';" | xargs)
if [[ "$SEARCH_TSV" == "search_tsv" ]]; then
    print_pass "concepts.search_tsv column exists"
else
    print_fail "concepts.search_tsv column missing"
fi
echo ""

echo "5. Verifying Search Indexes..."
INDEX_COUNT=$(run_query "SELECT COUNT(*) FROM pg_indexes WHERE schemaname = 'public' AND (indexname LIKE '%_tsv' OR indexname LIKE '%_trgm');" | xargs)
if [[ $INDEX_COUNT -ge 6 ]]; then
    print_pass "Search indexes created ($INDEX_COUNT indexes)"
else
    print_fail "Insufficient search indexes (found: $INDEX_COUNT, expected: ≥6)"
fi

# Check specific indexes
INDEXES=(
    "idx_documents_title_tsv"
    "idx_documents_title_trgm"
    "idx_chunks_content_tsv"
    "idx_chunks_content_trgm"
    "idx_concepts_search_tsv"
    "idx_concepts_name_trgm"
)

for idx in "${INDEXES[@]}"; do
    EXISTS=$(run_query "SELECT indexname FROM pg_indexes WHERE indexname = '$idx';" | xargs)
    if [[ "$EXISTS" == "$idx" ]]; then
        print_pass "Index $idx exists"
    else
        print_fail "Index $idx missing"
    fi
done
echo ""

echo "6. Verifying Helper Functions..."
FUNCTIONS=(
    "search_documents_with_highlight"
    "search_chunks_with_context"
    "search_all_content"
)

for func in "${FUNCTIONS[@]}"; do
    EXISTS=$(run_query "SELECT proname FROM pg_proc WHERE proname = '$func';" | xargs)
    if [[ "$EXISTS" == "$func" ]]; then
        print_pass "Function $func exists"
    else
        print_fail "Function $func missing"
    fi
done
echo ""

echo "7. Verifying Search Statistics View..."
VIEW_EXISTS=$(run_query "SELECT table_name FROM information_schema.views WHERE table_name = 'search_statistics';" | xargs)
if [[ "$VIEW_EXISTS" == "search_statistics" ]]; then
    print_pass "search_statistics view exists"

    # Try to query the view
    STATS=$(run_query "SELECT * FROM search_statistics;" 2>&1)
    if [[ $? -eq 0 ]]; then
        print_pass "search_statistics view is queryable"
        print_info "Statistics:"
        echo "$STATS" | sed 's/^/    /'
    else
        print_warn "search_statistics view exists but query failed"
    fi
else
    print_fail "search_statistics view missing"
fi
echo ""

echo "8. Testing Search Functionality..."
# Test if search functions can be called (even with no data)
SEARCH_TEST=$(run_query "SELECT COUNT(*) FROM search_all_content('test', 1);" 2>&1 | xargs)
if [[ $? -eq 0 ]]; then
    print_pass "Search functions are callable"
    if [[ $SEARCH_TEST -gt 0 ]]; then
        print_info "Found $SEARCH_TEST search result(s)"
    else
        print_info "No search results (database may be empty)"
    fi
else
    print_fail "Search functions failed: $SEARCH_TEST"
fi
echo ""

echo "9. Checking Composite Indexes..."
COMPOSITE=(
    "idx_documents_search_filtered"
    "idx_chunks_search_with_doc"
)

for idx in "${COMPOSITE[@]}"; do
    EXISTS=$(run_query "SELECT indexname FROM pg_indexes WHERE indexname = '$idx';" | xargs)
    if [[ "$EXISTS" == "$idx" ]]; then
        print_pass "Composite index $idx exists"
    else
        print_warn "Composite index $idx missing (optional but recommended)"
    fi
done
echo ""

# ============================================================================
# SUMMARY
# ============================================================================

echo "=================================================="
echo "Verification Summary"
echo "=================================================="
echo -e "${GREEN}Passed:${NC}   $PASSED"
echo -e "${YELLOW}Warnings:${NC} $WARNINGS"
echo -e "${RED}Failed:${NC}   $FAILED"
echo ""

if [[ $FAILED -eq 0 ]]; then
    echo -e "${GREEN}✓ Search migration verification PASSED${NC}"
    echo ""
    echo "All search features are properly installed and functional."
    echo ""
    echo "Next steps:"
    echo "  1. Start ingesting documents to populate search data"
    echo "  2. Test search queries with real content"
    echo "  3. Monitor search performance with EXPLAIN ANALYZE"
    echo "  4. Integrate search API endpoints in your application"
    exit 0
else
    echo -e "${RED}✗ Search migration verification FAILED${NC}"
    echo ""
    echo "Please review the failures above and:"
    echo "  1. Re-run the migration: docker exec -i $DB_CONTAINER psql -U $DB_USER -d $DB_NAME < src/database/02-search-indexes.sql"
    echo "  2. Check migration logs for errors"
    echo "  3. Consult docs/database/SEARCH_MIGRATION_GUIDE.md"
    exit 1
fi
