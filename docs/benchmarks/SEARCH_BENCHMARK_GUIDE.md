# Fuse.js Search Performance Benchmark Guide

## Quick Start

### Run Full Benchmark
```bash
npm run benchmark:search
```

### Run Quick Validation (Jest only)
```bash
npm run benchmark:search:quick
# or
npm run test:performance:search
```

### Establish Performance Baseline
```bash
npm run benchmark:search:baseline
```

### Compare Against Baseline
```bash
npm run benchmark:search:compare
```

### View Last Results
```bash
npm run benchmark:search:summary
```

## Performance Targets

| Dataset | Size | Target Latency | Status |
|---------|------|----------------|--------|
| Small | 100 docs | <50ms | Will validate after implementation |
| Medium | 1,000 docs | <500ms | Will validate after implementation |
| Large | 10,000 docs | <2000ms | Will validate after implementation |

## Benchmark Files

```
synapse/
├── tests/performance/
│   ├── fuse-search-benchmark.js           # Standalone benchmark runner
│   ├── fuse-search-benchmark.test.js      # Jest test suite
│   └── README.md                          # Detailed documentation
├── scripts/
│   └── run-search-benchmark.sh            # CLI runner with options
├── reports/                               # Generated after running
│   ├── fuse-search-benchmark-report.json  # Latest results
│   └── fuse-search-benchmark-baseline.json # Baseline for comparison
└── docs/benchmarks/
    └── SEARCH_BENCHMARK_GUIDE.md          # This file
```

## What Gets Measured

### Latency Metrics
- **Average**: Mean search latency
- **Median**: 50th percentile
- **P95**: 95th percentile (acceptable worst case)
- **P99**: 99th percentile (extreme cases)
- **Min/Max**: Best and worst observed latencies
- **StdDev**: Consistency indicator

### Memory Metrics
- Heap usage before/after indexing
- Memory delta per search operation
- Total process memory (RSS)

### Test Scenarios
1. **Single Query**: Baseline performance
2. **10 Consecutive Queries**: Sustained performance
3. **100 Consecutive Queries**: High-volume stress test

## Interpreting Results

### Console Output Example
```
📊 Dataset: Medium (1,000 documents)
🎯 Target Latency: <500ms
=======================================================

⏳ Initializing Fuse.js index...
✅ Index built in 125.43ms
💾 Memory delta: 15.23 MB

📝 Scenario: Single Query
   Queries: 10
   Average: 234.56ms ✅
   P95:     260.45ms ✅
   P99:     265.78ms ✅
```

### Status Indicators
- ✅ **PASSED**: Meets performance target
- ❌ **FAILED**: Exceeds performance target
- ⚠️  **WARNING**: Close to threshold (within 10%)

## Optimization Tips

### If Benchmarks Fail

1. **Slow Index Build**
   - Reduce search keys
   - Adjust distance/location parameters
   - Consider index caching

2. **High Search Latency**
   - Increase threshold (less strict matching)
   - Reduce minMatchCharLength
   - Disable includeMatches if not needed

3. **Memory Issues**
   - Implement pagination
   - Use result limits
   - Clear stale results

## CI/CD Integration

### GitHub Actions Example
```yaml
- name: Run Search Benchmarks
  run: npm run test:performance:search

- name: Full Benchmark Report
  run: npm run benchmark:search

- name: Upload Results
  uses: actions/upload-artifact@v3
  with:
    name: benchmark-reports
    path: reports/fuse-search-benchmark-report.json
```

## Mock Data Quality

The benchmark generates realistic documents with:
- 22+ title variations
- 16+ topic categories
- 12+ author names
- Multi-paragraph content
- Realistic metadata (views, citations, timestamps)
- Random but deterministic distribution

## Next Steps

1. **Wait for Implementation**: Benchmarks are ready to run once Fuse.js integration is complete
2. **Establish Baseline**: Run `npm run benchmark:search:baseline` after initial implementation
3. **Monitor Regression**: Use `npm run benchmark:search:compare` in CI/CD
4. **Optimize**: Use detailed reports to identify bottlenecks

## Advanced Usage

### Custom Benchmark Parameters
Edit `/home/chris/dev/projects/claude/synapse/tests/performance/fuse-search-benchmark.js`:

```javascript
// Modify dataset sizes
const datasetSizes = [
  { size: 50, target: 25, name: 'Tiny' },
  { size: 100, target: 50, name: 'Small' },
  { size: 1000, target: 500, name: 'Medium' },
  { size: 10000, target: 2000, name: 'Large' },
  { size: 50000, target: 5000, name: 'XLarge' }
];

// Modify Fuse.js options
const FUSE_OPTIONS = {
  keys: ['title', 'content'],
  threshold: 0.3,
  // ... other options
};
```

### Generate Custom Reports
```bash
# Run benchmark and parse JSON report
npm run benchmark:search
cat reports/fuse-search-benchmark-report.json | jq '.summary'
```

## Support

- **Detailed Docs**: `/home/chris/dev/projects/claude/synapse/tests/performance/README.md`
- **Issues**: Create Plane issue with `performance` label
- **Questions**: #synapse-performance Slack channel

---

**Status**: Ready for implementation validation
**Last Updated**: 2025-10-02
**Next Action**: Wait for Fuse.js integration completion, then run benchmarks
