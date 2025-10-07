/**
 * SearchBar Performance Benchmarks
 *
 * Detailed performance profiling and benchmarking suite.
 * Validates <500ms performance target under various conditions.
 *
 * Run with: npm run test:bench
 */

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { performance } from 'perf_hooks';
import SearchBar from '../../src/components/SearchBar';

// ==================== Benchmark Configuration ====================

const BENCHMARK_CONFIG = {
  iterations: 100,
  warmupIterations: 10,
  performanceTarget: 500, // ms
  scenarios: {
    small: { resultCount: 10, queryLength: 5 },
    medium: { resultCount: 50, queryLength: 15 },
    large: { resultCount: 100, queryLength: 30 }
  }
};

// ==================== Benchmark Utilities ====================

class PerformanceProfiler {
  constructor(name) {
    this.name = name;
    this.measurements = [];
  }

  async measure(fn) {
    const start = performance.now();
    await fn();
    const end = performance.now();
    const duration = end - start;
    this.measurements.push(duration);
    return duration;
  }

  getStats() {
    const sorted = [...this.measurements].sort((a, b) => a - b);
    const sum = sorted.reduce((a, b) => a + b, 0);

    return {
      min: sorted[0],
      max: sorted[sorted.length - 1],
      mean: sum / sorted.length,
      median: sorted[Math.floor(sorted.length / 2)],
      p95: sorted[Math.floor(sorted.length * 0.95)],
      p99: sorted[Math.floor(sorted.length * 0.99)],
      total: sum,
      samples: sorted.length
    };
  }

  printReport() {
    const stats = this.getStats();
    console.log(`\n${'='.repeat(60)}`);
    console.log(`Benchmark: ${this.name}`);
    console.log(`${'='.repeat(60)}`);
    console.log(`Samples:     ${stats.samples}`);
    console.log(`Min:         ${stats.min.toFixed(2)}ms`);
    console.log(`Max:         ${stats.max.toFixed(2)}ms`);
    console.log(`Mean:        ${stats.mean.toFixed(2)}ms`);
    console.log(`Median:      ${stats.median.toFixed(2)}ms`);
    console.log(`95th %ile:   ${stats.p95.toFixed(2)}ms`);
    console.log(`99th %ile:   ${stats.p99.toFixed(2)}ms`);
    console.log(`Total Time:  ${stats.total.toFixed(2)}ms`);

    // Pass/fail indicator
    const passed = stats.p95 < BENCHMARK_CONFIG.performanceTarget;
    console.log(`\nStatus:      ${passed ? '✓ PASS' : '✗ FAIL'}`);
    console.log(`Target:      <${BENCHMARK_CONFIG.performanceTarget}ms (p95)`);
    console.log(`${'='.repeat(60)}\n`);

    return stats;
  }
}

// ==================== Mock Data Generator ====================

function generateMockResults(count, queryLength) {
  return {
    query: 'x'.repeat(queryLength),
    total_results: count,
    execution_time: Math.random() * 100 + 50,
    results: Array.from({ length: count }, (_, i) => ({
      type: 'document',
      id: `doc_${i}`,
      score: 1 - (i * 0.01),
      content: {
        id: `doc_${i}`,
        title: `Document ${i}`,
        content: 'Sample content '.repeat(50),
        source_type: i % 3 === 0 ? 'technical' : 'documentation',
        metadata: {
          author: 'Test Author',
          created_date: new Date().toISOString(),
          tags: ['test', 'benchmark']
        },
        word_count: 500
      },
      source: i % 2 === 0 ? 'vector' : 'keyword',
      highlights: ['<mark>test</mark>'],
      neural_ranking: {
        layer_1_score: 0.9,
        layer_2_score: 0.91,
        layer_3_score: 0.92,
        layer_4_score: 0.93,
        layer_5_score: 0.94,
        combined_score: 0.92
      }
    }))
  };
}

// ==================== Benchmark Suites ====================

describe('SearchBar Performance Benchmarks', () => {
  describe('Cold Start Performance', () => {
    test('initial component mount', async () => {
      const profiler = new PerformanceProfiler('Initial Mount');

      // Warmup
      for (let i = 0; i < BENCHMARK_CONFIG.warmupIterations; i++) {
        const { unmount } = render(<SearchBar />);
        unmount();
      }

      // Benchmark
      for (let i = 0; i < BENCHMARK_CONFIG.iterations; i++) {
        await profiler.measure(async () => {
          const { unmount } = render(<SearchBar />);
          unmount();
        });
      }

      const stats = profiler.printReport();
      expect(stats.p95).toBeLessThan(50); // <50ms for mount
    });
  });

  describe('Search Response Time', () => {
    test('small result set (10 results)', async () => {
      const profiler = new PerformanceProfiler('Small Result Set (10)');
      const scenario = BENCHMARK_CONFIG.scenarios.small;

      // Warmup
      for (let i = 0; i < BENCHMARK_CONFIG.warmupIterations; i++) {
        const user = userEvent.setup();
        const { unmount } = render(<SearchBar />);
        const input = screen.getByRole('searchbox');
        await user.type(input, 'test{enter}');
        await waitFor(() => screen.queryByTestId('search-results'));
        unmount();
      }

      // Benchmark
      for (let i = 0; i < BENCHMARK_CONFIG.iterations; i++) {
        const user = userEvent.setup();
        const { unmount } = render(<SearchBar />);

        await profiler.measure(async () => {
          const input = screen.getByRole('searchbox');
          await user.type(input, 'x'.repeat(scenario.queryLength) + '{enter}');
          await waitFor(() => screen.queryByTestId('search-results'));
        });

        unmount();
      }

      const stats = profiler.printReport();
      expect(stats.p95).toBeLessThan(BENCHMARK_CONFIG.performanceTarget);
    });

    test('medium result set (50 results)', async () => {
      const profiler = new PerformanceProfiler('Medium Result Set (50)');
      const scenario = BENCHMARK_CONFIG.scenarios.medium;

      for (let i = 0; i < BENCHMARK_CONFIG.iterations; i++) {
        const user = userEvent.setup();
        const { unmount } = render(<SearchBar maxResults={50} />);

        await profiler.measure(async () => {
          const input = screen.getByRole('searchbox');
          await user.type(input, 'x'.repeat(scenario.queryLength) + '{enter}');
          await waitFor(() => screen.queryByTestId('search-results'));
        });

        unmount();
      }

      const stats = profiler.printReport();
      expect(stats.p95).toBeLessThan(BENCHMARK_CONFIG.performanceTarget * 1.2); // 20% tolerance
    });

    test('large result set (100 results)', async () => {
      const profiler = new PerformanceProfiler('Large Result Set (100)');
      const scenario = BENCHMARK_CONFIG.scenarios.large;

      for (let i = 0; i < BENCHMARK_CONFIG.iterations; i++) {
        const user = userEvent.setup();
        const { unmount } = render(
          <SearchBar maxResults={100} virtualScrolling={true} />
        );

        await profiler.measure(async () => {
          const input = screen.getByRole('searchbox');
          await user.type(input, 'x'.repeat(scenario.queryLength) + '{enter}');
          await waitFor(() => screen.queryByTestId('search-results'));
        });

        unmount();
      }

      const stats = profiler.printReport();
      expect(stats.p95).toBeLessThan(BENCHMARK_CONFIG.performanceTarget * 1.5); // 50% tolerance
    });
  });

  describe('Interactive Performance', () => {
    test('keyboard navigation through results', async () => {
      const profiler = new PerformanceProfiler('Keyboard Navigation');
      const user = userEvent.setup();

      // Setup once
      render(<SearchBar />);
      const input = screen.getByRole('searchbox');
      await user.type(input, 'navigation{enter}');
      await waitFor(() => screen.queryByTestId('search-results'));

      // Benchmark navigation
      for (let i = 0; i < BENCHMARK_CONFIG.iterations; i++) {
        await profiler.measure(async () => {
          await user.keyboard('{ArrowDown}');
        });
      }

      const stats = profiler.printReport();
      expect(stats.p95).toBeLessThan(10); // <10ms per navigation
    });

    test('filter application', async () => {
      const profiler = new PerformanceProfiler('Filter Application');

      for (let i = 0; i < BENCHMARK_CONFIG.iterations; i++) {
        const user = userEvent.setup();
        const { unmount } = render(<SearchBar showFilters={true} />);

        // Setup search
        const input = screen.getByRole('searchbox');
        await user.type(input, 'filter{enter}');
        await waitFor(() => screen.queryByTestId('search-results'));

        // Benchmark filter
        await profiler.measure(async () => {
          const filterButton = screen.getByRole('button', { name: /filters/i });
          await user.click(filterButton);

          const technicalFilter = screen.getByLabelText(/technical/i);
          await user.click(technicalFilter);

          await waitFor(() => {
            const results = screen.getAllByTestId('search-result-item');
            return results.length > 0;
          });
        });

        unmount();
      }

      const stats = profiler.printReport();
      expect(stats.p95).toBeLessThan(200); // <200ms filter application
    });

    test('neural ranking visualization toggle', async () => {
      const profiler = new PerformanceProfiler('Neural Ranking Toggle');

      for (let i = 0; i < BENCHMARK_CONFIG.iterations; i++) {
        const user = userEvent.setup();
        const { unmount } = render(<SearchBar showNeuralRanking={true} />);

        // Setup search
        const input = screen.getByRole('searchbox');
        await user.type(input, 'ranking{enter}');
        await waitFor(() => screen.queryByTestId('search-results'));

        // Benchmark toggle
        await profiler.measure(async () => {
          const rankingButton = screen.getAllByLabelText(/show neural ranking/i)[0];
          await user.click(rankingButton);

          await waitFor(() => {
            expect(screen.getByText(/layer 1/i)).toBeInTheDocument();
          });
        });

        unmount();
      }

      const stats = profiler.printReport();
      expect(stats.p95).toBeLessThan(50); // <50ms toggle
    });
  });

  describe('Memory Performance', () => {
    test('memory usage during search lifecycle', async () => {
      const memorySnapshots = [];

      for (let i = 0; i < 10; i++) {
        // Force garbage collection if available
        if (global.gc) {
          global.gc();
        }

        const before = process.memoryUsage().heapUsed;

        const user = userEvent.setup();
        const { unmount } = render(<SearchBar />);

        const input = screen.getByRole('searchbox');
        await user.type(input, 'memory test{enter}');
        await waitFor(() => screen.queryByTestId('search-results'));

        const during = process.memoryUsage().heapUsed;

        unmount();

        if (global.gc) {
          global.gc();
        }

        const after = process.memoryUsage().heapUsed;

        memorySnapshots.push({
          before,
          during,
          after,
          delta: during - before,
          retained: after - before
        });
      }

      const avgDelta = memorySnapshots.reduce((sum, s) => sum + s.delta, 0) / memorySnapshots.length;
      const avgRetained = memorySnapshots.reduce((sum, s) => sum + s.retained, 0) / memorySnapshots.length;

      console.log('\n========================================');
      console.log('Memory Usage Analysis');
      console.log('========================================');
      console.log(`Average Delta:    ${(avgDelta / 1024 / 1024).toFixed(2)} MB`);
      console.log(`Average Retained: ${(avgRetained / 1024 / 1024).toFixed(2)} MB`);
      console.log('========================================\n');

      // Memory should not grow excessively
      expect(avgRetained).toBeLessThan(5 * 1024 * 1024); // <5MB retained
    });
  });

  describe('Concurrency Performance', () => {
    test('handles 10 concurrent searches', async () => {
      const profiler = new PerformanceProfiler('Concurrent Searches (10)');

      for (let i = 0; i < 10; i++) {
        await profiler.measure(async () => {
          const promises = Array.from({ length: 10 }, async (_, idx) => {
            const user = userEvent.setup();
            const { unmount } = render(<SearchBar />);

            const input = screen.getByRole('searchbox');
            await user.type(input, `query${idx}{enter}`);
            await waitFor(() => screen.queryByTestId('search-results'));

            unmount();
          });

          await Promise.all(promises);
        });
      }

      const stats = profiler.printReport();
      expect(stats.p95).toBeLessThan(BENCHMARK_CONFIG.performanceTarget * 10); // Reasonable concurrency overhead
    });
  });
});

// ==================== Performance Report ====================

afterAll(() => {
  console.log('\n' + '='.repeat(60));
  console.log('SEARCHBAR PERFORMANCE BENCHMARK SUMMARY');
  console.log('='.repeat(60));
  console.log('\nTargets:');
  console.log('  - Search Response (p95): <500ms');
  console.log('  - Initial Mount (p95): <50ms');
  console.log('  - Navigation (p95): <10ms');
  console.log('  - Filter Application (p95): <200ms');
  console.log('  - Memory Retained: <5MB');
  console.log('\nAll benchmarks completed.');
  console.log('Review individual benchmark reports above for details.');
  console.log('='.repeat(60) + '\n');
});
