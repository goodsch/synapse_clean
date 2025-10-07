# SearchBar Integration Tests

Comprehensive test suite for SearchBar component with performance validation, hybrid search, neural ranking, and error handling.

## Test Files

### searchbar-integration.test.js
Main integration test suite covering:
- Basic functionality
- Performance validation (<500ms target)
- Hybrid search results (Fuse.js + Qdrant)
- Neural ranking from layers 1-5
- Loading states
- Error handling
- Suggestions and autocomplete
- Filters and facets

### searchbar-performance.bench.js
Performance benchmarking suite:
- Cold start performance
- Search response time (small/medium/large datasets)
- Interactive performance (navigation, filters)
- Memory profiling
- Concurrency testing

### searchbar-hybrid-search.test.js
Hybrid search specific tests:
- Fuse.js + Qdrant result combination
- Score normalization
- Ranking strategies
- Performance optimization
- Edge cases (single-source, failures)

## Running Tests

```bash
# Run all SearchBar tests
npm test -- searchbar

# Run specific test file
npm test -- searchbar-integration.test.js

# Run performance benchmarks
npm run test:bench

# Run with coverage
npm test -- --coverage searchbar

# Watch mode
npm test -- --watch searchbar
```

## Performance Targets

- **Search Response**: <500ms (p95)
- **Initial Render**: <50ms (p95)
- **Keyboard Navigation**: <10ms per action (p95)
- **Filter Application**: <200ms (p95)
- **Memory Retained**: <5MB after cleanup

## Test Coverage Goals

- **Statements**: >90%
- **Branches**: >85%
- **Functions**: >90%
- **Lines**: >90%

## Key Test Scenarios

### 1. Performance Validation
- Measures end-to-end search time
- Validates <500ms target for hybrid search
- Tests debouncing effectiveness
- Benchmarks result rendering

### 2. Hybrid Search
- Tests Fuse.js keyword search
- Tests Qdrant vector search
- Validates result merging and deduplication
- Tests score normalization

### 3. Neural Ranking
- Tests 5-layer processing scores
- Validates ranking visualization
- Tests score-based filtering
- Tests layer-specific highlighting

### 4. Error Handling
- API failures
- Network timeouts
- Partial source failures
- Invalid queries
- XSS prevention

### 5. Loading States
- Spinner during search
- Skeleton loaders
- Progress indicators
- Input disabling
- Search cancellation

## Mock Data

Tests use realistic mock data including:
- Documents with metadata
- Concepts from processing layers
- Hybrid search results with scores
- Neural ranking data (layers 1-5)

## MSW (Mock Service Worker)

All API calls are mocked using MSW to ensure:
- Consistent test behavior
- No external dependencies
- Realistic response times
- Error simulation capability

## Continuous Integration

Tests run on every commit via GitHub Actions:
- Unit tests
- Integration tests
- Performance benchmarks
- Coverage reporting

## Debugging

```bash
# Run with debug output
DEBUG=* npm test -- searchbar

# Run single test
npm test -- -t "search completes within 500ms"

# Update snapshots
npm test -- -u searchbar
```

## Contributing

When adding new SearchBar features:
1. Add unit tests first
2. Add integration tests
3. Update performance benchmarks
4. Document in this README
5. Ensure coverage targets are met
