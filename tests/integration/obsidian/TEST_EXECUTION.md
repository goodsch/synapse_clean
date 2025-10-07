# Obsidian Test Suite - Execution Guide

## Test Statistics

- **Total Test Files**: 14
- **Total Lines of Code**: 3,022
- **Estimated Test Count**: 150+
- **Unit Tests**: 130+ (frontmatter, wikilinks, models, config)
- **Integration Tests**: 50+ (vault ops, export, indexes, API)

## Quick Commands

### Run Everything
```bash
pytest tests/unit/obsidian/ tests/integration/obsidian/ -v
```

### With Coverage Report
```bash
pytest tests/unit/obsidian/ tests/integration/obsidian/ \
  --cov=src/cortex/integrations/obsidian \
  --cov-report=html \
  --cov-report=term-missing \
  --cov-fail-under=80
```

### Run by Category
```bash
# Unit tests only
pytest tests/unit/obsidian/ -v

# Integration tests only  
pytest tests/integration/obsidian/ -v --integration

# Frontmatter tests
pytest tests/unit/obsidian/test_frontmatter.py -v

# Wikilink tests
pytest tests/unit/obsidian/test_wikilinks.py -v

# Vault operations
pytest tests/integration/obsidian/test_vault_operations.py -v

# API endpoints
pytest tests/integration/obsidian/test_api_endpoints.py -v
```

### Run Performance Tests
```bash
pytest tests/integration/obsidian/ -v -k performance
```

### Run Specific Test
```bash
pytest tests/unit/obsidian/test_wikilinks.py::TestWikilinkGeneration::test_generate_simple_wikilink -v
```

### Run with Markers
```bash
# Integration tests only
pytest -m integration tests/integration/obsidian/ -v

# Async tests only
pytest -m asyncio tests/integration/obsidian/ -v
```

## Expected Output (When Tests Pass)

```
tests/unit/obsidian/test_frontmatter.py ................ [ 20%]
tests/unit/obsidian/test_wikilinks.py .................. [ 45%]
tests/unit/obsidian/test_models.py ............. [ 65%]
tests/unit/obsidian/test_config.py ............. [ 85%]
tests/integration/obsidian/test_vault_operations.py ..... [ 88%]
tests/integration/obsidian/test_concept_export.py .... [ 92%]
tests/integration/obsidian/test_index_management.py .... [ 96%]
tests/integration/obsidian/test_api_endpoints.py .... [100%]

====== 150 passed in 5.23s ======

Coverage: 85%
```

## Current Status

**Implementation**: NOT STARTED (tests define spec)
**Tests Status**: WRITTEN and READY
**Next Step**: Implement source code to make tests pass

## TDD Workflow

1. **Run tests** (they will fail - no implementation)
2. **Create source file** (e.g., models.py)
3. **Implement minimal code** to pass one test
4. **Run tests again** and watch one pass
5. **Refactor** with confidence
6. **Repeat** until all tests pass

## Files to Create for Tests to Pass

```
src/cortex/integrations/obsidian/
├── __init__.py
├── models.py              # ObsidianNote, VaultConfig, ExportConfig
├── frontmatter.py         # YAML serialization
├── wikilinks.py           # Wikilink generation
├── vault_manager.py       # File operations
├── concept_exporter.py    # Neo4j → Obsidian
├── index_generator.py     # Index files
└── config.py              # Configuration
```

## Performance Targets

All integration tests include performance benchmarks:

- **Create 100 notes**: < 5 seconds
- **Batch export 100 concepts**: < 10 seconds
- **Generate master index**: < 1 second
- **Search 50 notes**: < 1 second

## Coverage Requirements

- **Overall**: 80%+
- **Critical paths** (frontmatter, wikilinks): 90%+
- **Models**: 80%+
- **Vault operations**: 85%+

## Test Result Notifications

Using smart hooks for progress tracking:
```bash
.claude/hooks/smart-notify.sh test-results 'Obsidian Tests' PASSED FAILED
```

## Documentation

- **Full Guide**: tests/integration/obsidian/README.md
- **Summary**: docs/testing/OBSIDIAN_TEST_SUITE_SUMMARY.md
- **Quick Start**: tests/OBSIDIAN_TESTS_QUICK_START.md
- **Execution**: tests/integration/obsidian/TEST_EXECUTION.md (this file)

---

**Ready to Implement!** Start with `pytest tests/unit/obsidian/test_models.py -v` and build from there.
