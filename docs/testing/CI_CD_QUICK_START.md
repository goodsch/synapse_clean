# CI/CD Test Integration Quick Start

## Overview

Comprehensive CI/CD pipeline for Python tests with GitHub Actions, local test execution, and coverage reporting.

## GitHub Actions Workflows

### Python Test Suite (`.github/workflows/python-tests.yml`)

**Triggers:**
- Push to main, develop, codex, feature branches
- Pull requests to main, develop
- Manual workflow dispatch

**Jobs:**

1. **Lint** - Code quality checks
   - flake8 (syntax errors)
   - black (formatting)
   - isort (import ordering)
   - mypy (type checking)

2. **Unit Tests** - Fast, isolated tests
   - Python 3.9, 3.10, 3.11 matrix
   - Parallel execution with pytest-xdist
   - Coverage reporting

3. **Integration Tests** - Full stack testing
   - PostgreSQL, Neo4j, Qdrant, Redis services
   - Database initialization
   - End-to-end workflows

4. **Performance & Security** - Specialized testing
   - Performance benchmarks
   - Bandit security scanning
   - Safety dependency checks

5. **Coverage Report** - Combined coverage
   - 80% threshold enforcement
   - HTML, XML, markdown reports
   - Codecov integration

6. **Test Summary** - Results aggregation
   - Status table in GitHub summary
   - Pass/fail reporting

## Local Test Execution

### Quick Commands

```bash
# Run all tests with coverage
./scripts/run-tests.sh

# Run specific test types
./scripts/run-tests.sh -t unit
./scripts/run-tests.sh -t integration --docker
./scripts/run-tests.sh -t performance

# Run with markers
./scripts/run-tests.sh -m "neural and not slow"

# Verbose output
./scripts/run-tests.sh -v

# Clean previous artifacts
./scripts/run-tests.sh --clean
```

### Script Options

| Option | Description |
|--------|-------------|
| `-t, --type TYPE` | Test type: all, unit, integration, performance, security |
| `--no-coverage` | Disable coverage reporting |
| `-v, --verbose` | Verbose output |
| `--no-parallel` | Disable parallel execution |
| `-m, --markers` | Run tests with specific markers |
| `--docker` | Use Docker services for integration tests |
| `--clean` | Clean previous test artifacts |

## Docker Test Environment

### Start Test Services

```bash
# Start all test services
docker-compose -f docker-compose.test.yml up -d

# Check service health
docker-compose -f docker-compose.test.yml ps

# View logs
docker-compose -f docker-compose.test.yml logs -f

# Stop services
docker-compose -f docker-compose.test.yml down
```

### Services

- **PostgreSQL** - localhost:5432
  - User: synapse_test
  - Password: test_password
  - Database: synapse_test

- **Neo4j** - localhost:7474 (HTTP), localhost:7687 (Bolt)
  - User: neo4j
  - Password: test_password
  - Plugins: APOC, GDS

- **Qdrant** - localhost:6333
  - Vector database for embeddings

- **Redis** - localhost:6379
  - Cache and rate limiting

## Coverage Configuration

### `.coveragerc` Settings

**Source directories:**
- `src/cortex`
- `src/integrations`

**Omitted paths:**
- Test files
- Virtual environments
- Migrations
- Configuration files

**Thresholds:**
- Minimum coverage: 80%
- Branch coverage: enabled

**Report formats:**
- Terminal (missing lines)
- HTML (htmlcov/index.html)
- XML (coverage.xml)
- JSON (coverage.json)

### Viewing Coverage Reports

```bash
# After running tests with coverage
open htmlcov/index.html  # macOS
xdg-open htmlcov/index.html  # Linux
start htmlcov/index.html  # Windows
```

## Pytest Configuration

### Key Settings (pytest.ini)

```ini
[pytest]
testpaths = tests
addopts =
    --cov=src/cortex
    --cov-report=term-missing
    --cov-fail-under=80
    --asyncio-mode=auto

markers =
    unit: Unit tests
    integration: Integration tests
    performance: Performance tests
    security: Security tests
```

### Test Markers

```python
@pytest.mark.unit
def test_function():
    pass

@pytest.mark.integration
@pytest.mark.slow
async def test_async_integration():
    pass

@pytest.mark.performance
def test_benchmark(benchmark):
    result = benchmark(function_to_test)
```

## CI/CD Best Practices

### 1. Fast Feedback Loop

- Unit tests run first (fastest)
- Integration tests after units pass
- Performance tests run in parallel

### 2. Service Health Checks

- All services have health checks
- Tests wait for services to be ready
- Automatic retry logic

### 3. Coverage Enforcement

- 80% minimum coverage threshold
- Coverage reports uploaded as artifacts
- Branch coverage enabled

### 4. Security Scanning

- Bandit for code security
- Safety for dependency vulnerabilities
- Results uploaded as artifacts

### 5. Multi-Python Support

- Python 3.9, 3.10, 3.11 tested
- Matrix builds for compatibility

## Troubleshooting

### Tests Fail Locally but Pass in CI

```bash
# Use Docker to match CI environment
./scripts/run-tests.sh -t integration --docker

# Check Python version
python3 --version  # Should be 3.10+

# Clear cache
./scripts/run-tests.sh --clean
```

### Coverage Below Threshold

```bash
# Generate detailed coverage report
pytest --cov=src/cortex --cov-report=html
open htmlcov/index.html

# Check specific modules
pytest tests/unit/cortex/services --cov=src/cortex/services
```

### Integration Tests Timeout

```bash
# Increase timeout in pytest.ini
timeout = 600  # 10 minutes

# Check service logs
docker-compose -f docker-compose.test.yml logs neo4j
```

### Docker Services Not Starting

```bash
# Check Docker daemon
docker ps

# Restart services
docker-compose -f docker-compose.test.yml down
docker-compose -f docker-compose.test.yml up -d

# Check ports
sudo lsof -i :5432,7687,6333,6379
```

## GitHub Actions Secrets

Required secrets for full CI/CD functionality:

- `CODECOV_TOKEN` - Codecov integration (optional)

Add in: Repository → Settings → Secrets and variables → Actions

## Performance Benchmarks

### Running Benchmarks

```bash
# Run all performance tests
./scripts/run-tests.sh -m performance

# Specific benchmark
pytest tests/integration/test_neural_processing.py::test_processing_speed --benchmark-only
```

### Benchmark Results

Results saved to:
- `benchmark-results.json`
- Uploaded as GitHub Actions artifacts
- Retained for 30 days

## Security Scanning

### Bandit (Code Security)

```bash
# Run manually
bandit -r src/cortex -f json -o bandit-report.json

# Review report
cat bandit-report.json | jq
```

### Safety (Dependency Vulnerabilities)

```bash
# Run manually
safety check --json --output safety-report.json

# Review report
cat safety-report.json | jq
```

## Integration with Development Workflow

### Pre-commit Testing

```bash
# Quick unit tests before commit
pytest tests/unit -n auto --tb=short

# Full test suite before push
./scripts/run-tests.sh --clean
```

### Pull Request Workflow

1. Push to feature branch
2. GitHub Actions runs all tests
3. Coverage report generated
4. Status checks must pass
5. Review coverage changes
6. Merge when green

## Monitoring Test Health

### GitHub Actions Dashboard

- View: Actions tab in repository
- Filter by workflow, branch, status
- Download artifacts (coverage, benchmarks)

### Coverage Trends

- Codecov dashboard (if configured)
- Coverage badge in README
- Historical trends

## Next Steps

1. ✅ CI/CD pipeline configured
2. ✅ Local test execution ready
3. ✅ Coverage reporting enabled
4. ⏳ Add branch protection rules
5. ⏳ Configure Codecov integration
6. ⏳ Set up performance monitoring
7. ⏳ Add automated deployment

## Resources

- **Pytest Documentation**: https://docs.pytest.org/
- **Coverage.py Guide**: https://coverage.readthedocs.io/
- **GitHub Actions**: https://docs.github.com/actions
- **Docker Compose**: https://docs.docker.com/compose/
