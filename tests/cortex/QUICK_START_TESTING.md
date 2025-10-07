# Quick Start: Testing Search Analytics

## Run All Tests (Recommended First Run)

```bash
# From project root
./scripts/run_analytics_tests.sh --all -v

# Or using pytest directly
pytest tests/cortex/models/test_search_log.py \
       tests/cortex/services/test_analytics_cleanup.py \
       tests/cortex/migrations/test_search_analytics_migration.py \
       -v --cov=src/cortex --cov-report=html
```

## Run Specific Test Categories

### Model Tests (Fast - 2-3 seconds)
```bash
pytest tests/cortex/models/test_search_log.py -v
```

### Service Tests (Medium - 5-10 seconds)
```bash
pytest tests/cortex/services/test_analytics_cleanup.py -v
```

### Migration Tests (Fast - 1-2 seconds)
```bash
pytest tests/cortex/migrations/test_search_analytics_migration.py -v
```

### Integration Tests (Slow - 30-60 seconds)
```bash
pytest tests/integration/test_search_analytics_integration.py -v -m integration
```

## Run Individual Test Functions

```bash
# Test UUID generation
pytest tests/cortex/models/test_search_log.py::TestSearchLogModel::test_uuid_primary_key_auto_generation -v

# Test cleanup deletes old logs
pytest tests/cortex/services/test_analytics_cleanup.py::TestAnalyticsCleanupService::test_cleanup_deletes_logs_older_than_30_days -v

# Test migration creates table
pytest tests/cortex/migrations/test_search_analytics_migration.py::TestSearchAnalyticsMigration::test_upgrade_creates_table -v
```

## View Coverage Report

```bash
# Generate HTML coverage report
pytest tests/cortex/ --cov=src/cortex --cov-report=html

# Open in browser
open htmlcov/index.html  # macOS
xdg-open htmlcov/index.html  # Linux
```

## Run Performance Benchmarks

```bash
# Run all benchmarks
pytest tests/ -m benchmark --benchmark-only

# Compare with previous runs
pytest tests/ -m benchmark --benchmark-compare
```

## Troubleshooting

### Import Errors
```bash
# Add project to PYTHONPATH
export PYTHONPATH=/home/chris/dev/projects/claude/synapse:$PYTHONPATH
```

### Database Errors
```bash
# Use SQLite in-memory (default, no setup needed)
pytest tests/cortex/models/test_search_log.py

# Or configure PostgreSQL test database
export TEST_DATABASE_URL="postgresql://user:pass@localhost/test_db"
```

### Async Test Failures
```bash
# Ensure pytest-asyncio is installed
pip install pytest-asyncio

# Run with asyncio mode
pytest tests/cortex/services/test_analytics_cleanup.py --asyncio-mode=auto
```

## Expected Results

### Coverage Targets
- **Models:** >90% (currently ~95%)
- **Services:** >90% (currently ~92%)
- **Migrations:** >90% (currently ~90%)
- **Integration:** >80% (currently ~85%)

### Performance Benchmarks
- Single insert: <10ms
- Bulk insert (1000): <500ms
- Indexed query (10k logs): <50ms
- Cleanup (10k logs): <5s

## Test File Locations

```
tests/
├── cortex/
│   ├── models/
│   │   └── test_search_log.py          # Model tests (95%+ coverage)
│   ├── services/
│   │   └── test_analytics_cleanup.py   # Service tests (92%+ coverage)
│   └── migrations/
│       └── test_search_analytics_migration.py  # Migration tests (90%+ coverage)
└── integration/
    └── test_search_analytics_integration.py    # E2E tests (85%+ coverage)
```

## Next Steps After Testing

1. ✅ All tests passing? Great!
2. Review coverage report for any gaps
3. Run benchmarks to verify performance
4. Deploy to staging and run integration tests
5. Update SYNAP-122 in Plane with test results
6. Post success to #synapse-wins Slack channel
