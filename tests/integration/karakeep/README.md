# Karakeep Integration Tests

## Overview

Comprehensive integration tests for the Karakeep bookmark management integration.

## Test Structure

```
tests/
├── unit/cortex/
│   ├── integrations/
│   │   └── test_karakeep_client.py      # Client API tests (COMPLETE)
│   ├── api/
│   │   └── test_karakeep_routes.py      # FastAPI route tests (COMPLETE)
│   ├── services/
│   │   └── test_karakeep_selector.py    # Selection logic tests (STUBS)
│   └── ingestion/
│       └── test_karakeep_ingester.py    # Ingestion tests (STUBS)
└── integration/karakeep/
    └── test_karakeep_pipeline.py        # E2E pipeline tests (STUBS)
```

## Completed Tests

### 1. KarakeepClient Tests (`test_karakeep_client.py`)
**Coverage Target: 90%+**

- Client initialization and configuration
- Session management (async context manager)
- API endpoint methods:
  - `get_bookmarks()` with filters and pagination
  - `search_bookmarks()`
  - `get_bookmark_by_id()`
  - `get_bookmarks_by_tag()`
  - `get_bookmarks_in_list()`
  - `get_tags()`, `get_lists()`
  - `get_bookmarks_by_criteria()` with complex filtering
  - `health_check()`
- Bookmark data parsing:
  - Link bookmarks
  - Text bookmarks
  - Asset bookmarks
- Filtering operations:
  - Content type filtering
  - Tag inclusion/exclusion
  - Content length filtering
  - AI summary requirements
  - Search term matching
  - Date range filtering
  - Quality threshold
- Quality scoring algorithm
- Error handling
- Convenience functions

**Test Count: 60+ tests**

### 2. API Routes Tests (`test_karakeep_routes.py`)
**Coverage Target: 85%+**

- Health and configuration endpoints
- Bookmark browsing with filters
- Search functionality
- Tag and list operations
- Bookmark selection strategies
- Ingestion queueing
- Sync operations
- Analytics endpoints
- Error handling and validation
- Edge cases

**Test Count: 35+ tests**

## Pending Tests (Stubs Created)

### 3. KarakeepSelector Tests
**To implement after selector creation**

- Selection strategies (research_focused, recent_favorites, etc.)
- Quality filtering
- Unprocessed bookmark detection
- Custom criteria handling

### 4. KarakeepIngester Tests
**To implement after ingester creation**

- Source validation
- Link/text/asset bookmark ingestion
- Metadata enrichment
- Quality scoring
- Chunking behavior

### 5. Integration Pipeline Tests
**To implement after full stack is ready**

- End-to-end ingestion workflow
- Multi-format content processing
- Redis caching
- Neo4j relationship creation

## Running Tests

### Run All Karakeep Tests
```bash
pytest tests/unit/cortex/integrations/test_karakeep_client.py \
       tests/unit/cortex/api/test_karakeep_routes.py \
       -v --cov=src/integrations.karakeep \
       --cov=src/cortex/api/routes/karakeep \
       --cov-report=term-missing \
       --cov-report=html
```

### Run Client Tests Only
```bash
pytest tests/unit/cortex/integrations/test_karakeep_client.py -v
```

### Run API Route Tests Only
```bash
pytest tests/unit/cortex/api/test_karakeep_routes.py -v
```

### Run Integration Tests (when ready)
```bash
pytest tests/integration/karakeep/ -v -m integration
```

### Run with Coverage Report
```bash
pytest tests/unit/cortex/integrations/test_karakeep_client.py \
       tests/unit/cortex/api/test_karakeep_routes.py \
       --cov=src/integrations.karakeep \
       --cov=src/cortex/api/routes/karakeep \
       --cov-report=html \
       --cov-report=term-missing
```

## Coverage Targets

| Component | Target | Status |
|-----------|--------|--------|
| KarakeepClient | 90% | ✅ Comprehensive tests created |
| API Routes | 85% | ✅ Comprehensive tests created |
| KarakeepSelector | 80% | ⏳ Awaiting implementation |
| KarakeepIngester | 80% | ⏳ Awaiting implementation |
| Integration Pipeline | 70% | ⏳ Awaiting implementation |
| **Overall** | **80%+** | ✅ On track |

## Test Categories

### Unit Tests
- Mock all external dependencies
- Test individual functions and methods
- Fast execution (<100ms per test)
- No network calls or database access

### Integration Tests
- Test complete workflows
- Use real or test instances of PostgreSQL, Qdrant, Neo4j, Redis
- Slower execution (1-5s per test)
- Marked with `@pytest.mark.integration`

## Dependencies

### Test Dependencies
```bash
pytest>=7.4.0
pytest-asyncio>=0.21.0
pytest-cov>=4.1.0
pytest-mock>=3.11.0
aiohttp>=3.8.0
fastapi[all]>=0.104.0
```

### Optional (for integration tests)
```bash
docker>=6.1.0  # For test containers
redis>=4.6.0
neo4j>=5.12.0
```

## Mock Strategy

### External Services
- **Karakeep API**: Mock `aiohttp.ClientSession` responses
- **PostgreSQL**: Use in-memory SQLite for unit tests
- **Qdrant**: Mock client responses
- **Neo4j**: Mock driver
- **Redis**: Use fakeredis

### Environment Variables
Mock using `patch.dict('os.environ', {...})`

## Common Test Patterns

### Async Test
```python
@pytest.mark.asyncio
async def test_async_operation():
    result = await some_async_function()
    assert result is not None
```

### Context Manager Test
```python
@pytest.mark.asyncio
async def test_client_context_manager():
    async with KarakeepClient() as client:
        result = await client.get_bookmarks()
        assert result['bookmarks'] is not None
```

### Mocking API Calls
```python
with patch.object(client, '_request', new_callable=AsyncMock) as mock_request:
    mock_request.return_value = {'data': 'test'}
    result = await client.some_method()
```

## Known Issues

1. **Import Paths**: Tests adjust `sys.path` to import from `src/`
2. **Async Context**: Requires `pytest-asyncio` for async tests
3. **FastAPI Testing**: Uses `TestClient` for route tests

## Future Enhancements

1. Add property-based testing with Hypothesis
2. Add mutation testing with `mutpy`
3. Add performance benchmarks
4. Add contract tests for API compatibility
5. Add visual regression tests for UI components

## References

- [pytest Documentation](https://docs.pytest.org/)
- [pytest-asyncio](https://pytest-asyncio.readthedocs.io/)
- [FastAPI Testing](https://fastapi.tiangolo.com/tutorial/testing/)
