# QA Monitoring System - Tasks 2 & 6

## Overview

Automated quality and performance monitoring system for parallel execution of:
- **Task 2**: Frontend SearchBar fuzzy search integration
- **Task 6**: Backend API fuzzy search enhancement

## Performance Targets

### Frontend (Task 2)
- **Total Response Time**: <500ms for 1000+ documents
- **Fuse.js Init**: <100ms
- **Qdrant API Call**: <150ms
- **Search Latency**: Remaining budget

### Backend (Task 6)
- **Total API Time**: <200ms
- **PostgreSQL Query**: Auto-optimized
- **Qdrant Vector Search**: <150ms
- **Neo4j Graph Query**: <100ms
- **Decay Computation**: Minimal overhead

## Quality Gates

All three gates must pass before subtask completion:

1. **Performance Targets** - All metrics within targets
2. **Test Coverage** - ≥80% for new code
3. **All Tests Passing** - Unit, integration, and E2E tests

## Usage

### Run Single Check
```bash
node tests/monitoring/qa-monitor.js check
```

### Continuous Monitoring (every 2 hours)
```bash
node tests/monitoring/qa-monitor.js continuous
```

### Check Quality Gate for Subtask
```bash
# Before marking subtask complete
node tests/monitoring/qa-monitor.js gate 2 1  # Task 2, Subtask 1
node tests/monitoring/qa-monitor.js gate 6 3  # Task 6, Subtask 3

# Returns exit code 0 if passed, 1 if blocked
```

### Integration with TaskMaster
```bash
# Before completing a subtask
if node tests/monitoring/qa-monitor.js gate 2 1; then
  task-master set-status --id=2.1 --status=done
else
  echo "Quality gate failed - fix issues first"
fi
```

## Reports

Reports are saved to `tests/monitoring/reports/` with format:
```
qa-report-2025-10-03T16-30-00-000Z.json
```

Each report contains:
- Performance metrics (frontend & backend)
- Test execution results
- Coverage analysis
- Quality gate status

## Slack Integration

Monitoring results are posted to:
- `#synapse-status` - Regular updates every 2 hours
- `#synapse-testing` - Test results and coverage
- `#synapse-alerts` - Performance warnings and gate failures

## Plane Integration

Quality gate results are automatically added as comments to:
- Task 2 subtask issues (SYNAP-XXX)
- Task 6 subtask issues (SYNAP-XXX)

## Test Categories

### Frontend Unit Tests
- `tests/unit/stores/search.test.js`
- `src/neurogarden/tests/unit/services/search-service.test.js`

### Backend Unit Tests
- `tests/api/search.test.js`

### Integration Tests
- `tests/integration/searchbar-hybrid-search.test.js`
- `tests/integration/searchbar-integration.test.js`
- `tests/integration/search-integration.test.js`

### E2E Tests
- `tests/e2e/search-e2e.spec.js`
- `tests/e2e/search-graph-user-flows.spec.js`

### Performance Tests
- `tests/performance/fuse-search-benchmark.test.js`
- `tests/performance/search-performance.test.js`
- `tests/performance/search-graph-performance.test.js`

## Workflow

### For Each Subtask:

1. **Start Work**
   ```bash
   task-master set-status --id=2.1 --status=in-progress
   ```

2. **During Implementation**
   - QA monitor runs every 2 hours
   - Alerts posted to Slack if issues detected

3. **Before Completion**
   ```bash
   # Run quality gate check
   node tests/monitoring/qa-monitor.js gate 2 1

   # If passed, complete subtask
   task-master set-status --id=2.1 --status=done
   ```

4. **On Failure**
   - Review report in `tests/monitoring/reports/`
   - Fix failing tests or performance issues
   - Re-run quality gate check

## Configuration

Edit `tests/monitoring/qa-monitor.js` to adjust:
- Performance targets
- Coverage thresholds
- Check intervals
- Slack channels
- Plane project IDs

## Dependencies

Requires:
- Jest for test execution
- Playwright for E2E tests
- Node.js 16+
- Access to Slack and Plane APIs
