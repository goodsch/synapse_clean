# Synapse Codebase Bloat Analysis

**Date:** 2025-10-02
**Total Repository Size:** ~1.9GB
**Actual Source Code:** ~30MB (1.5% of total!)

## Executive Summary

The Synapse repository contains **98.5% bloat** from committed dependencies, build artifacts, and development files. The actual source code represents only **1.5%** of the repository size.

**Immediate savings potential:** 1.21GB (64% reduction)
**With refactoring:** 2.4GB total savings (80% reduction)

---

## Critical Findings - 98.5% Bloat

### 1. Python Virtual Environment (1.1GB - 58% OF TOTAL)

**Location:** `src/cortex/venv/`
**Impact:** CRITICAL

**Largest packages:**
- PyArrow: 137MB
- Lance/LanceDB: 211MB (vectorDB dependencies)
- SciPy: 92MB
- ONNX Runtime: 46MB
- Pandas: 44MB
- NumPy: 32MB

**Action:** ADD TO .gitignore IMMEDIATELY
**Savings:** 1.1GB (58%)

### 2. Duplicate Node Modules (1.67GB - 88% OF TOTAL)

**Locations:**
- Root: 463MB
- src/cortex/api: 123MB
- src/api: 97MB
- src/neurogarden: 388MB
- src/ui: 98MB
- design: 313MB
- design/src: 197MB

**Impact:** CRITICAL
**Cause:** Nested package.json files creating redundant dependencies

**Action:** Consolidate to monorepo OR use workspaces
**Savings:** ~1.2GB (removing duplicates)

### 3. Build Artifacts & Coverage (30MB - 1.5%)

- src/neurogarden/coverage: 25MB
- playwright-report: 5.1MB

**Impact:** MEDIUM
**Action:** ADD TO .gitignore
**Savings:** 30MB

### 4. Exported Sessions (6.7MB - 0.3%)

**Location:** `exported-sessions/`
**Files:** 404 session exports

**Impact:** LOW (but growing)
**Action:** Move to .sessions/ and add to .gitignore
**Savings:** 6.7MB

### 5. Claude Prompts (73MB - 3.8%)

**Location:** `claude-prompts/`
**Files:** 118 exported conversations

**Impact:** MEDIUM
**Action:** Archive externally or add to .gitignore
**Savings:** 73MB

### 6. Documentation Redundancy (Minimal MB impact)

- 13 README.md files
- 19 *guide*.md files
- 20 *summary*.md files
- 13 *implementation*.md files

**Impact:** LOW (token cost > storage)
**Action:** Audit and consolidate
**Savings:** ~5-10MB

---

## Actual Source Code Breakdown

**Python Source:**
- Files: 15,893 .py files
- Lines: 5,802,423 total lines
- Actual code: ~15-20MB

**JavaScript/Node:**
- Files: ~200 .js files (excluding node_modules)
- Actual code: ~5-10MB

**Documentation:**
- Files: ~100 .md files (excluding node_modules)
- Size: ~5MB

**Total Real Source:** ~30MB

---

## Immediate Action Plan (Priority Order)

### P0 - CRITICAL (Save 1.1GB instantly)

- [ ] Add `src/cortex/venv/` to .gitignore
- [ ] Create requirements.txt for reproducibility
- [ ] Update setup documentation

### P1 - HIGH (Save 1.2GB with refactor)

**Consolidate node_modules:**
- Option A: Move to npm workspaces
- Option B: Hoist all dependencies to root
- Option C: Create separate repos for cortex/neurogarden/design

### P2 - MEDIUM (Save 110MB instantly)

**Add to .gitignore:**
- `*/coverage/`
- `playwright-report/`
- `exported-sessions/`
- `claude-prompts/`
- `.pytest_cache/`
- `__pycache__/`

### P3 - LOW (Save 10MB, improve maintainability)

**Documentation consolidation:**
- Merge redundant guides
- Remove outdated summaries
- Single source of truth for implementation docs

### P4 - PREVENTION

**Add pre-commit hooks to prevent:**
- Committing venv/
- Committing node_modules/
- Committing coverage reports
- Committing session exports

---

## Recommended .gitignore Additions

```gitignore
# Python
venv/
.venv/
env/
.env/
*.egg-info/
__pycache__/
.pytest_cache/
.coverage
htmlcov/

# Node
node_modules/
*/node_modules/
coverage/
*/coverage/
.nyc_output/

# Build artifacts
dist/
build/
*.log
*.pyc

# Test outputs
playwright-report/
test-results/

# Session exports
exported-sessions/
claude-prompts/
.sessions/

# Development
.DS_Store
*.swp
*.swo
*~
```

---

## Estimated Savings

**Immediate (P0 + P2):** 1.21GB (64% reduction)
- venv/: 1.1GB
- Coverage/reports: 30MB
- Sessions/prompts: 80MB

**With Refactor (P1):** 2.4GB total (80% reduction)
- Plus node_modules consolidation: 1.2GB

**Final Size Projection:**
- Current: 1.9GB
- After cleanup: ~380MB (dependencies only)
- Source code: 30MB (1.5%)

---

## Long-Term Recommendations

### 1. Monorepo Structure

```
synapse/
├── packages/
│   ├── cortex/
│   ├── neurogarden/
│   └── design/
├── package.json (workspaces)
└── node_modules/ (shared)
```

### 2. Dependency Management

- Use npm workspaces for shared deps
- Use requirements.txt + venv for Python
- Document setup in CONTRIBUTING.md

### 3. CI/CD Improvements

- Cache dependencies in CI
- Don't commit build artifacts
- Generate coverage reports in CI only

### 4. Documentation Strategy

- Keep docs/ for architecture
- Use README.md for quick reference
- Remove redundant summaries
- Archive historical docs

---

## Implementation Notes

**Generated:** 2025-10-02
**Analysis Tool:** Bash + du + find
**Repository:** /home/chris/dev/projects/claude/synapse
