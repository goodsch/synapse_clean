# Test Suite Consolidation Strategy
**Created:** 2025-01-04
**Task:** TASK-34 - Test Suite Consolidation and Optimization

## Executive Summary

**Current State:**
- 135 Python test files with 942 test functions
- Only 32/942 tests executing (3.4%) due to collection errors
- Current coverage: 6.50% (target: 80%)
- Significant fixture duplication (~200 lines)
- 40 test files with collection errors

**Target State:**
- ~33 consolidated test files (75% reduction)
- ~675 test functions (28% reduction through parametrization)
- All 942 tests executing successfully
- 80% code coverage
- Zero fixture duplication
- Parallel execution with pytest-xdist

## Two-Phase Approach

### Phase 1: Fix Test Infrastructure (Pre-Consolidation)
**Objective:** Get all 942 tests executing successfully

#### 1.1 Fix Import Path Issues (15 files)
**Problem:** Inconsistent mix of `cortex.*` vs `src.cortex.*`

**Files Affected:**
- tests/integration/test_*.py (8 files)
- tests/unit/cortex/*.py (7 files)

**Solution:**
```python
# Before (broken)
from cortex.services import KnowledgeGraph

# After (working)
from src.cortex.services import KnowledgeGraph
```

**Implementation:**
```bash
# Automated fix with sed
find tests -name "*.py" -exec sed -i 's/from cortex\./from src.cortex./g' {} \;
find tests -name "*.py" -exec sed -i 's/import cortex\./import src.cortex./g' {} \;
```

#### 1.2 Fix Syntax Errors (3 files)
**Problems:**
1. Hyphens in module names (`neural-processor`)
2. UTF-8 encoding issues
3. Invalid Python syntax

**Files:**
- `tests/neural/test_processor.py`
- `tests/api/test_pathways.py`
- `tests/integration/test_logseq.py`

**Solution:** Rename `neural-processor` → `neural_processor` globally

#### 1.3 Add Missing Dependencies (5 files)
**Missing Packages:**
- `faker` - For test data generation
- `pytest-mock` - For advanced mocking
- Cross-repo dependencies from second-brain-2.0

**Installation:**
```bash
pip install faker pytest-mock pytest-asyncio pytest-xdist
```

#### 1.4 Fix Environment Configuration (8 files)
**Issues:**
1. `LOG_LEVEL` case sensitivity
2. SQLAlchemy async session config
3. Database connection URLs

**Solution:** Create `.env.test` with proper configuration

#### 1.5 Add Missing Fixtures (2 files)
**Problem:** FastAPI `client` fixture not available

**Solution:** Add to `tests/conftest.py`:
```python
@pytest.fixture
async def client():
    from src.cortex.api.main import app
    async with AsyncClient(app=app, base_url="http://test") as ac:
        yield ac
```

#### 1.6 Resolve Cache Conflicts (2 files)
**Problem:** Duplicate test file names causing pytest cache conflicts

**Files:**
- `tests/test_api_endpoints.py`
- `tests/integration/test_api_endpoints.py`

**Solution:** Rename to avoid conflicts before consolidation

### Phase 2: Consolidate Test Files

#### 2.1 API Endpoint Tests (35 + 29 = 64 tests → 45 tests)
**Current:**
- `tests/test_api_endpoints.py` (35 tests)
- `tests/integration/test_api_endpoints.py` (29 tests)
- `tests/test_security_endpoints.py` (12 tests)

**Consolidated:**
```
tests/integration/api/
├── test_neural_endpoints.py      # Pathways, decay routes
├── test_ingestion_endpoints.py   # Document ingestion APIs
├── test_obsidian_endpoints.py    # Obsidian-specific APIs
└── test_security.py               # Auth, rate limiting
```

**Parametrization Example:**
```python
@pytest.mark.parametrize("endpoint,method,expected_status", [
    ("/api/pathways", "GET", 200),
    ("/api/pathways/123", "GET", 404),
    ("/api/decay/calculate", "POST", 200),
])
async def test_endpoint_responses(client, endpoint, method, expected_status):
    response = await client.request(method, endpoint)
    assert response.status_code == expected_status
```

#### 2.2 Ingestion Tests (17 files → 6 files)
**Current Files:**
- `test_text_ingester.py`, `test_pdf_ingester.py`, `test_epub_ingester.py`
- `test_karakeep_ingester.py`, `test_reddit_ingester.py`, `test_firecrawl.py`
- `test_webpage_fetcher.py`, `test_ebook_ingestion.py`, `test_pdf_ingestion.py`
- `test_reddit_ingestion.py`, `test_webpage_ingestion.py`, etc.

**Consolidated:**
```
tests/integration/ingestion/
├── test_document_ingesters.py      # Text, PDF, EPUB (parametrized)
├── test_external_ingesters.py      # Karakeep, Reddit, Firecrawl (parametrized)
├── test_web_ingesters.py           # Webpage fetching
├── test_ingestion_pipeline.py      # End-to-end pipeline tests
├── test_multi_source.py            # Migration and multi-source tests
└── test_performance.py             # Ingestion performance benchmarks
```

**Parametrization Strategy:**
```python
INGESTER_CONFIGS = [
    ("text", TextIngester, "sample.txt", "text/plain"),
    ("pdf", PDFIngester, "sample.pdf", "application/pdf"),
    ("epub", EPUBIngester, "sample.epub", "application/epub+zip"),
]

@pytest.mark.parametrize("source_type,ingester_class,sample_file,mime_type", INGESTER_CONFIGS)
async def test_basic_ingestion(source_type, ingester_class, sample_file, mime_type):
    ingester = ingester_class()
    result = await ingester.ingest(sample_file)
    assert result.mime_type == mime_type
    assert result.content_length > 0
```

#### 2.3 Database Tests (12 files → 4 files)
**Current:**
- PostgreSQL tests (5 files)
- Neo4j tests (4 files)
- Qdrant tests (3 files)

**Consolidated:**
```
tests/integration/database/
├── test_postgresql_operations.py   # All PostgreSQL tests
├── test_neo4j_relationships.py     # All Neo4j graph tests
├── test_qdrant_vectors.py          # Vector storage tests
└── test_cross_database.py          # Multi-database integration
```

#### 2.4 Obsidian Tests (8 files → 3 files)
**Current:** Small files with 2-4 tests each

**Consolidated:**
```
tests/integration/obsidian/
├── test_vault_management.py        # Config, vault ops, index
├── test_content_processing.py      # Wikilinks, frontmatter, models
└── test_api_integration.py         # API endpoints, concept export
```

#### 2.5 LogSeq Tests (7 files → 3 files)
**Consolidated:**
```
tests/integration/logseq/
├── test_sync_operations.py         # Realtime sync, conflicts, OT
├── test_database_operations.py     # Database ops, vector clock
└── test_performance.py              # Cache, performance benchmarks
```

#### 2.6 Fixture Consolidation
**Create:** `tests/fixtures/common_fixtures.py`

**Consolidate These Fixtures:**
1. `event_loop` (18 locations) → Single conftest.py fixture
2. `vault_config` (4 locations) → Shared Obsidian fixture
3. `client` (3 locations) → FastAPI test client
4. Database fixtures (PostgreSQL, Neo4j, Qdrant) → Shared DB fixtures

**Before:**
```python
# Duplicated in 18 files
@pytest.fixture
def event_loop():
    loop = asyncio.get_event_loop_policy().new_event_loop()
    yield loop
    loop.close()
```

**After:**
```python
# tests/conftest.py - Single location
@pytest.fixture(scope="session")
def event_loop():
    loop = asyncio.get_event_loop_policy().new_event_loop()
    yield loop
    loop.close()
```

### Phase 3: Optimization & CI/CD

#### 3.1 Parallel Execution
**Install:** `pytest-xdist`

**Configuration:**
```ini
# pytest.ini
[pytest]
addopts = -n auto --dist=loadfile
```

**Expected Speedup:** 2-3x (from 12s → 4-6s for current 32 tests)

#### 3.2 Test Categorization
**Markers:**
```python
@pytest.mark.unit         # Fast, isolated tests
@pytest.mark.integration  # Database/API integration
@pytest.mark.e2e          # End-to-end workflows
@pytest.mark.slow         # Performance benchmarks
@pytest.mark.neural       # Neural processing tests
```

**Selective Execution:**
```bash
# Run only fast tests in PR builds
pytest -m "unit" --cov

# Run full suite in main branch
pytest -m "unit or integration or e2e" --cov
```

#### 3.3 Smart Test Selection
**Based on changed files:**
```yaml
# .github/workflows/tests.yml
- name: Run affected tests
  run: |
    CHANGED_FILES=$(git diff --name-only HEAD~1)
    if echo "$CHANGED_FILES" | grep -q "cortex/services"; then
      pytest tests/unit/cortex/services tests/integration/ -m "not slow"
    fi
```

#### 3.4 CI/CD Optimizations
1. **Test result caching:** Cache `.pytest_cache` between runs
2. **Coverage caching:** Only recalculate coverage for changed modules
3. **Parallel matrix:** Run unit/integration/e2e in parallel jobs

## Expected Outcomes

### File Reduction
- **Before:** 135 test files
- **After:** 33 test files
- **Reduction:** 102 files (75%)

### Test Function Reduction
- **Before:** 942 test functions
- **After:** ~675 test functions
- **Reduction:** 267 functions (28% through parametrization)

### Coverage Improvement
- **Before:** 6.50%
- **Target:** 80%
- **Gap to Close:** 73.50 percentage points

### Execution Time
- **Current:** ~12s for 32 tests
- **Target (full suite):** <60s for 675 tests
- **With parallelization:** <20s for 675 tests

### Maintenance Improvement
- Zero fixture duplication (eliminating 200+ duplicate lines)
- Consistent test organization by functionality
- Clear naming conventions and categorization
- Easier to find and update related tests

## Implementation Timeline

**Phase 1 (Fix Infrastructure):** 4-6 hours
- Import path standardization: 1 hour
- Syntax error fixes: 1 hour
- Dependency installation: 30 min
- Environment configuration: 1 hour
- Missing fixtures: 1 hour
- Cache conflict resolution: 30 min

**Phase 2 (Consolidation):** 6-8 hours
- API endpoint consolidation: 2 hours
- Ingestion test consolidation: 2 hours
- Database test consolidation: 1 hour
- Obsidian/LogSeq consolidation: 1 hour
- Fixture consolidation: 1 hour
- Verification and testing: 1 hour

**Phase 3 (Optimization):** 2-3 hours
- Parallel execution setup: 30 min
- Test categorization: 1 hour
- Smart test selection: 1 hour
- CI/CD optimization: 30 min

**Total Estimated Effort:** 12-17 hours

## Success Criteria

✅ All 942 tests execute without collection errors
✅ Test file count reduced from 135 to ≤33
✅ Test function count reduced to ~675 through parametrization
✅ Code coverage increased from 6.50% to ≥80%
✅ Zero fixture duplication
✅ Parallel execution configured with pytest-xdist
✅ CI/CD pipeline execution time reduced by 50%+
✅ Documentation complete with migration guide

## Risk Mitigation

**Risk:** Breaking existing functionality during consolidation
**Mitigation:** Run full test suite after each consolidation step

**Risk:** Coverage regression
**Mitigation:** Monitor coverage delta after each change, maintain baseline

**Risk:** Test execution time increase
**Mitigation:** Implement parallel execution early, profile slow tests

**Risk:** Developer confusion with new structure
**Mitigation:** Comprehensive documentation, migration guide, team training

## Next Steps

1. **Immediate:** Begin Phase 1 - Fix test collection errors
2. **Priority:** Standardize all import paths
3. **Critical:** Verify all 942 tests can execute
4. **Then:** Begin Phase 2 consolidation systematically

---

**Last Updated:** 2025-01-04
**Status:** In Progress
**Owner:** Task 34 Implementation Team
