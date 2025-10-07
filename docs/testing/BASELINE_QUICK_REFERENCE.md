# Test Coverage Baseline - Quick Reference

**Date:** 2025-01-04 | **Overall Coverage:** 6.50% | **Target:** 80.00%

---

## Key Metrics

| Metric | Value |
|--------|-------|
| **Total Statements** | 12,193 |
| **Covered** | 793 (6.50%) |
| **Missing** | 11,400 |
| **Gap to 80% Target** | 73.50 percentage points |
| **Tests Executed** | 32 / 942 (3.4%) |
| **Collection Errors** | 40 files |

---

## Module Breakdown

| Module | Coverage | Status | Statements |
|--------|----------|--------|------------|
| **models** | 86.69% | ✓ PASS | 293 |
| **core** | 24.50% | ✗ FAIL | 743 |
| **services** | 10.32% | ✗ FAIL | 3,459 |
| **api** | 0.00% | ✗ FAIL | 5,083 |
| **ingestion** | 0.00% | ✗ FAIL | 1,653 |
| **integrations** | 0.00% | ✗ FAIL | 756 |

---

## Critical Issues

### 1. Test Infrastructure (40 Collection Errors)
- ❌ **Import paths** - Mix of `cortex.*` vs `src.cortex.*` (15 files)
- ❌ **Syntax errors** - Hyphens in `neural-processor`, encoding issues (3 files)
- ❌ **Missing deps** - `faker` package, cross-repo imports (5 files)
- ❌ **Environment** - `LOG_LEVEL` case sensitivity, SQLAlchemy issues (8 files)
- ❌ **Fixtures** - Missing FastAPI `client` fixture (2 files)
- ❌ **Cache conflicts** - Duplicate test file names (2 files)

### 2. Critical Path Coverage (0% for all)
- **15-Layer Pipeline** - 2,900+ statements untested
- **API Routes** - 5,083 statements untested (35+ route files)
- **Knowledge Graph** - 1,150+ statements untested
- **Ingestion** - 1,653 statements untested (all ingesters)
- **Integrations** - 756 statements untested (Cognee, Karakeep, etc.)

---

## Working Tests (32/32 executed)

### ✅ Fuzzy Search Endpoint (10/12 passed)
- Endpoint validation ✓
- Fuse.js compatibility ✓
- Performance metadata ✓
- Query length validation ✓
- Limit/threshold validation ✓
- Error handling ✓
- Empty results handling ✓
- Concept relationships ✓
- **Missing:** Performance tests (fixture issue)

### ✅ Fuzzy Search Service (18/20 passed)
- Temporal decay ✓
- Usage strengthening ⚠️ (threshold too low)
- Semantic decay ✓
- Confidence decay ✓
- PostgreSQL search ✓
- Neo4j search ❌ (async mock issue)
- Hybrid search ✓
- Parallel execution ✓
- Cache integration ✓
- Performance benchmark ✓

---

## Fix Priority (Pre-Consolidation)

### 🔴 CRITICAL (Complete before consolidation)
1. **Standardize imports** - All to `from src.cortex.*` (~2-3 hours)
2. **Rename directories** - `neural-processor` → `neural_processor` (~1 hour)
3. **Fix syntax errors** - Encoding, dict comprehension (~1 hour)

### 🟠 HIGH (Block accurate baseline)
4. **Add faker dependency** - `pip install faker` (~5 minutes)
5. **Remove cross-repo deps** - Eliminate `second-brain-2.0` refs (~1 hour)
6. **Fix environment** - `LOG_LEVEL=INFO`, SQLAlchemy fixes (~1 hour)

### 🟡 MEDIUM (Improve test execution)
7. **Add fixtures** - FastAPI client, async Neo4j mocks (~2 hours)
8. **Clean cache** - Remove `__pycache__` conflicts (~10 minutes)

**Total Estimated Effort:** 8-10 hours

---

## Success Criteria (Post-Consolidation)

### Coverage Targets
- ✅ Overall: 50%+ (from 6.50%)
- ✅ Critical paths: 70%+
- ✅ API routes: 80%+
- ✅ Models: Maintain 86.69%

### Test Execution
- ✅ Collection errors: 0 (from 40)
- ✅ Test pass rate: 90%+
- ✅ Execution time: <5 minutes (full suite)

### Infrastructure
- ✅ All imports standardized
- ✅ All fixtures available
- ✅ All dependencies installed
- ✅ Environment configured

---

## Commands

```bash
# Run baseline coverage
export LOG_LEVEL=INFO && pytest tests/ --cov=src --cov-report=term --cov-report=html --cov-report=json

# View HTML report
open htmlcov/index.html

# Run specific working tests
pytest tests/cortex/api/test_fuzzy_search_endpoint.py tests/cortex/services/test_fuzzy_search_service.py -v

# Check test collection only
pytest tests/ --collect-only -q

# Clean cache
find tests -name "*.pyc" -delete && find tests -type d -name __pycache__ -exec rm -rf {} +
```

---

## Files

- **Full Report:** `docs/testing/COVERAGE_BASELINE_2025-01-04.md`
- **HTML Coverage:** `htmlcov/index.html`
- **JSON Data:** `coverage.json`
- **Test Log:** `/tmp/coverage_run.log`

---

**Next Steps:**
1. Fix 40 collection errors (8-10 hours)
2. Re-run full baseline (verify 80%+ tests execute)
3. Perform consolidation
4. Compare post-consolidation metrics
5. Add missing tests to reach 80% target
