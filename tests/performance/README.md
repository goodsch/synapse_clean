# Fuse.js Search Performance Benchmarks

Comprehensive performance testing suite for the Fuse.js search integration in the Synapse project.

## Overview

This benchmark suite validates that the Fuse.js search implementation meets strict latency requirements across different dataset sizes.

### Performance Requirements

| Dataset Size | Target Latency | P95 Target | P99 Target |
|-------------|----------------|------------|------------|
| 100 docs    | <50ms         | <75ms      | <100ms     |
| 1,000 docs  | <500ms        | <750ms     | <1000ms    |
| 10,000 docs | <2000ms       | <3000ms    | <4000ms    |

## Files

### `fuse-search-benchmark.js`
Standalone benchmark runner that:
- Generates realistic mock documents
- Measures search latency across multiple scenarios
- Tracks memory usage
- Generates detailed JSON reports
- Provides console output with visual indicators

### `fuse-search-benchmark.test.js`
Jest test suite that:
- Validates performance requirements
- Tests search quality
- Checks memory efficiency
- Prevents performance regression

## Running Benchmarks

### Quick Test (Jest)
```bash
# Run all performance tests
npm run test:performance

# Run with coverage
npm run test:performance:all

# Run specific benchmark
npm test tests/performance/fuse-search-benchmark.test.js
```

### Detailed Benchmark (Standalone)
```bash
# Run comprehensive benchmark with detailed reporting
node tests/performance/fuse-search-benchmark.js

# Results will be saved to:
# reports/fuse-search-benchmark-report.json
```

### CI/CD Integration
```bash
# Quick validation (recommended for CI)
npm test -- tests/performance/fuse-search-benchmark.test.js --maxWorkers=1

# Full benchmark in CI
node tests/performance/fuse-search-benchmark.js && cat reports/fuse-search-benchmark-report.json
```

## Benchmark Scenarios

### 1. Single Query Performance
- **Purpose**: Validate baseline search latency
- **Method**: Single search query per dataset size
- **Target**: Meet latency requirements

### 2. Consecutive Queries (10x)
- **Purpose**: Test sustained performance
- **Method**: 10 consecutive searches
- **Target**: Average latency within requirements

### 3. High Volume (100x)
- **Purpose**: Stress test and throughput validation
- **Method**: 100 consecutive searches
- **Target**: Average latency within requirements, no degradation

### 4. Concurrent Queries
- **Purpose**: Simulate real-world multi-user scenarios
- **Method**: 100 concurrent search requests
- **Target**: Maintain performance under load

## Metrics Collected

### Latency Metrics
- **Average**: Mean latency across all queries
- **Median**: 50th percentile latency
- **Min/Max**: Best and worst case latencies
- **P95**: 95th percentile (acceptable worst case)
- **P99**: 99th percentile (extreme cases)
- **StdDev**: Standard deviation (consistency indicator)

### Memory Metrics
- **Heap Used**: Active memory consumption
- **Heap Total**: Total allocated heap
- **External**: External memory (buffers, etc.)
- **RSS**: Resident Set Size (total process memory)

### Performance Metrics
- **Index Build Time**: Time to create Fuse.js index
- **Memory Delta**: Memory increase per operation
- **Throughput**: Queries per second

## Mock Data Generation

The benchmark generates realistic documents with:

### Document Structure
```javascript
{
  id: "doc_123",
  title: "Neural Networks for optimization - Part 123",
  content: "Multi-paragraph content with technical terms...",
  author: "Dr. Smith",
  topic: "algorithms",
  tags: ["AI", "ML", "optimization"],
  created_at: "2024-03-15T10:30:00.000Z",
  metadata: {
    views: 5432,
    citations: 45,
    category: "algorithms"
  }
}
```

### Data Variety
- 22+ title templates
- 16+ topic categories
- 12+ author names
- 9+ tag options
- Random content generation
- Realistic metadata

## Interpreting Results

### Console Output
```
📊 Dataset: Medium (1,000 documents)
🎯 Target Latency: <500ms
=======================================================

⏳ Generating mock documents...
⏳ Initializing Fuse.js index...
✅ Index built in 125.43ms
💾 Memory delta: 15.23 MB

📝 Scenario: Single Query
   Queries: 10
   Average: 234.56ms
   Median:  230.12ms
   Min:     210.34ms
   Max:     265.78ms
   P95:     260.45ms
   P99:     265.78ms
   StdDev:  15.67ms
```

### JSON Report Structure
```json
{
  "timestamp": "2024-10-02T12:00:00.000Z",
  "datasets": [
    {
      "size": 1000,
      "name": "Medium",
      "target": 500,
      "indexBuildTime": 125.43,
      "memoryUsage": { "heapUsed": 15.23 },
      "scenarios": [
        {
          "name": "Single Query",
          "queryCount": 10,
          "stats": {
            "average": 234.56,
            "p95": 260.45,
            "p99": 265.78
          }
        }
      ]
    }
  ],
  "summary": {
    "allPassed": true,
    "requirements": [...]
  }
}
```

## Performance Optimization Tips

### If Benchmarks Fail

1. **Index Build Time Too High**
   - Reduce number of search keys
   - Adjust `distance` and `location` parameters
   - Consider pagination for large datasets

2. **Search Latency Too High**
   - Increase `threshold` (less strict matching)
   - Reduce `minMatchCharLength`
   - Disable `includeMatches` if not needed
   - Set `findAllMatches: false`

3. **Memory Usage Too High**
   - Implement pagination
   - Use lazy loading for large datasets
   - Clear old results periodically
   - Consider index splitting

### Fuse.js Configuration Tuning

```javascript
// Performance-optimized config
{
  keys: ['title', 'content'],  // Fewer keys = faster
  threshold: 0.4,              // Higher = faster but less strict
  ignoreLocation: true,        // Faster but location-agnostic
  findAllMatches: false,       // Faster, stops at first match
  minMatchCharLength: 3,       // Longer = faster, fewer false positives
  shouldSort: true,            // Sort by relevance
  includeMatches: false,       // Disable if highlighting not needed
  includeScore: true           // Minimal performance impact
}
```

## Continuous Monitoring

### Baseline Establishment
1. Run benchmark on reference hardware
2. Save results as baseline
3. Compare future runs against baseline

### Regression Detection
```bash
# Run and compare
node tests/performance/fuse-search-benchmark.js
diff reports/fuse-search-benchmark-report.json reports/baseline-report.json
```

### Performance Trends
- Track P95/P99 over time
- Monitor memory growth
- Alert on >10% degradation

## Integration with CI/CD

### GitHub Actions Example
```yaml
- name: Performance Benchmarks
  run: |
    npm test -- tests/performance/fuse-search-benchmark.test.js
    node tests/performance/fuse-search-benchmark.js

- name: Upload Reports
  uses: actions/upload-artifact@v3
  with:
    name: performance-reports
    path: reports/fuse-search-benchmark-report.json
```

### Performance Gates
- Fail build if average latency exceeds targets
- Warn if P95 latency shows regression
- Track memory growth trends

## Troubleshooting

### Common Issues

**Issue**: Benchmark times out
- **Solution**: Increase Jest timeout: `jest.setTimeout(120000)`

**Issue**: Inconsistent results
- **Solution**: Run with `--maxWorkers=1` to avoid parallelism

**Issue**: High variance in results
- **Solution**: Ensure machine is idle, disable CPU throttling

**Issue**: Out of memory errors
- **Solution**: Reduce dataset size, run sequentially

## Contributing

When adding new benchmarks:
1. Follow existing naming conventions
2. Document expected performance targets
3. Include both Jest tests and standalone runner
4. Update this README with new scenarios

## References

- [Fuse.js Documentation](https://fusejs.io/)
- [Node.js Performance Hooks](https://nodejs.org/api/perf_hooks.html)
- [Jest Performance Testing](https://jestjs.io/docs/timer-mocks)
