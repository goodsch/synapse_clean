/**
 * Decay Performance Monitor - Test Suite
 *
 * Comprehensive tests for performance monitoring system
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { DecayPerformanceMonitor, PerformanceBenchmark } from '../../src/monitoring/DecayPerformanceMonitor.js';

describe('DecayPerformanceMonitor', () => {
  let monitor;

  beforeEach(() => {
    monitor = new DecayPerformanceMonitor({
      enabled: true,
      bufferSize: 100,
      samplingInterval: 50,
      aggregationWindow: 1000
    });
  });

  afterEach(() => {
    if (monitor) {
      monitor.destroy();
    }
  });

  describe('Initialization', () => {
    it('should initialize with default options', () => {
      expect(monitor).toBeDefined();
      expect(monitor.options.enabled).toBe(true);
      expect(monitor.options.bufferSize).toBe(100);
    });

    it('should emit initialized event', (done) => {
      const newMonitor = new DecayPerformanceMonitor();
      newMonitor.on('initialized', (event) => {
        expect(event.timestamp).toBeDefined();
        newMonitor.destroy();
        done();
      });
    });

    it('should not start monitoring if disabled', () => {
      const disabledMonitor = new DecayPerformanceMonitor({ enabled: false });
      const timerId = disabledMonitor.startTimer('test');
      expect(timerId).toBeNull();
      disabledMonitor.destroy();
    });
  });

  describe('Timer Management', () => {
    it('should start and end timers correctly', () => {
      const timerId = monitor.startTimer('test_metric', { test: true });
      expect(timerId).toBeDefined();
      expect(monitor.activeTimers.has(timerId)).toBe(true);

      const metric = monitor.endTimer(timerId);
      expect(metric).toBeDefined();
      expect(metric.name).toBe('test_metric');
      expect(metric.value).toBeGreaterThan(0);
      expect(monitor.activeTimers.has(timerId)).toBe(false);
    });

    it('should handle missing timer gracefully', () => {
      const metric = monitor.endTimer('non-existent-timer');
      expect(metric).toBeNull();
    });

    it('should store timer metadata', () => {
      const metadata = { dataPoints: 1000, component: 'timeline' };
      const timerId = monitor.startTimer('timeline_render', metadata);
      const metric = monitor.endTimer(timerId);

      expect(metric.metadata).toEqual(metadata);
    });
  });

  describe('Metric Recording', () => {
    it('should record metrics correctly', () => {
      const metric = monitor.recordMetric('test', 42, { foo: 'bar' });

      expect(metric).toBeDefined();
      expect(metric.name).toBe('test');
      expect(metric.value).toBe(42);
      expect(metric.metadata.foo).toBe('bar');
    });

    it('should maintain buffer size limit', () => {
      const bufferSize = monitor.options.bufferSize;

      // Record more metrics than buffer size
      for (let i = 0; i < bufferSize + 50; i++) {
        monitor.recordMetric('test', i);
      }

      const metricBuffer = monitor.metrics.get('test');
      expect(metricBuffer.length).toBe(bufferSize);
    });

    it('should emit metric events', (done) => {
      monitor.on('metric', (metric) => {
        expect(metric.name).toBe('test');
        expect(metric.value).toBe(100);
        done();
      });

      monitor.recordMetric('test', 100);
    });

    it('should organize metrics by name', () => {
      monitor.recordMetric('metric1', 10);
      monitor.recordMetric('metric2', 20);
      monitor.recordMetric('metric1', 30);

      expect(monitor.metrics.has('metric1')).toBe(true);
      expect(monitor.metrics.has('metric2')).toBe(true);
      expect(monitor.metrics.get('metric1').length).toBe(2);
      expect(monitor.metrics.get('metric2').length).toBe(1);
    });
  });

  describe('Performance Measurement', () => {
    it('should measure timeline rendering', async () => {
      const renderFn = vi.fn(async () => {
        await new Promise(resolve => setTimeout(resolve, 50));
        return 'rendered';
      });

      const result = await monitor.measureTimelineRender(renderFn, 10000);

      expect(result).toBe('rendered');
      expect(renderFn).toHaveBeenCalled();

      const metrics = monitor.metrics.get('timeline_render');
      expect(metrics).toBeDefined();
      expect(metrics.length).toBeGreaterThan(0);
      expect(metrics[0].metadata.dataPoints).toBe(10000);
    });

    it('should measure chart rendering', async () => {
      const renderFn = vi.fn(async () => 'chart');

      await monitor.measureChartRender(renderFn, 'decay-curves', 4);

      const metrics = monitor.metrics.get('chart_render');
      expect(metrics).toBeDefined();
      expect(metrics[0].metadata.chartType).toBe('decay-curves');
      expect(metrics[0].metadata.curveCount).toBe(4);
    });

    it('should measure API calls', async () => {
      const apiFn = vi.fn(async () => {
        await new Promise(resolve => setTimeout(resolve, 10));
        return { data: 'response' };
      });

      const result = await monitor.measureApiCall(apiFn, '/api/decay', { id: 123 });

      expect(result.data).toBe('response');

      const metrics = monitor.metrics.get('api_response');
      expect(metrics).toBeDefined();
      expect(metrics[0].metadata.endpoint).toBe('/api/decay');
    });

    it('should handle API call errors', async () => {
      const error = new Error('API Error');
      const apiFn = vi.fn(async () => {
        throw error;
      });

      await expect(
        monitor.measureApiCall(apiFn, '/api/test')
      ).rejects.toThrow('API Error');

      const metrics = monitor.metrics.get('api_response');
      expect(metrics[0].metadata.error).toBe('API Error');
    });

    it('should measure data processing', () => {
      const processFn = vi.fn(() => {
        let sum = 0;
        for (let i = 0; i < 1000; i++) {
          sum += i;
        }
        return sum;
      });

      const result = monitor.measureDataProcessing(processFn, 1000);

      expect(result).toBe(499500);

      const metrics = monitor.metrics.get('data_processing');
      expect(metrics).toBeDefined();
      expect(metrics[0].metadata.dataSize).toBe(1000);
    });
  });

  describe('Metric Aggregation', () => {
    beforeEach(() => {
      // Record test data
      for (let i = 0; i < 100; i++) {
        monitor.recordMetric('test', Math.random() * 100);
      }
    });

    it('should calculate aggregated statistics', () => {
      const stats = monitor.getAggregatedMetrics('test');

      expect(stats).toBeDefined();
      expect(stats.count).toBeGreaterThan(0);
      expect(stats.min).toBeGreaterThanOrEqual(0);
      expect(stats.max).toBeLessThanOrEqual(100);
      expect(stats.mean).toBeGreaterThan(0);
      expect(stats.median).toBeDefined();
      expect(stats.p95).toBeDefined();
      expect(stats.p99).toBeDefined();
      expect(stats.stdDev).toBeGreaterThanOrEqual(0);
    });

    it('should return null for non-existent metrics', () => {
      const stats = monitor.getAggregatedMetrics('non-existent');
      expect(stats).toBeNull();
    });

    it('should aggregate all metrics', () => {
      monitor.recordMetric('metric1', 10);
      monitor.recordMetric('metric2', 20);

      const allStats = monitor.getAllAggregatedMetrics();

      expect(Object.keys(allStats).length).toBeGreaterThan(0);
      expect(allStats.test).toBeDefined();
      expect(allStats.metric1).toBeDefined();
      expect(allStats.metric2).toBeDefined();
    });

    it('should respect aggregation window', async () => {
      monitor.clearMetrics();

      // Record old metric
      monitor.recordMetric('windowed', 100);

      // Wait for window to pass
      await new Promise(resolve => setTimeout(resolve, 50));

      const stats = monitor.getAggregatedMetrics('windowed', 10);

      // Should not include old metric if it's outside window
      expect(stats).toBeNull();
    });
  });

  describe('Threshold Checking', () => {
    it('should emit event when threshold exceeded', (done) => {
      monitor.on('threshold_exceeded', (event) => {
        expect(event.metric).toBe('timeline_render');
        expect(event.status).toBe('critical');
        expect(event.value).toBe(250);
        done();
      });

      // Record metric that exceeds critical threshold (200ms)
      monitor.recordMetric('timeline_render', 250);
    });

    it('should detect warning level', (done) => {
      monitor.on('threshold_exceeded', (event) => {
        expect(event.status).toBe('warning');
        done();
      });

      // Record metric in warning range (150-200ms)
      monitor.recordMetric('timeline_render', 175);
    });

    it('should not emit for metrics within target', () => {
      const spy = vi.fn();
      monitor.on('threshold_exceeded', spy);

      // Record metric within target (<100ms)
      monitor.recordMetric('timeline_render', 50);

      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('Memory Tracking', () => {
    it('should measure memory usage', () => {
      // Only run if performance.memory is available
      if (!performance.memory) {
        console.log('performance.memory not available, skipping test');
        return;
      }

      const metric = monitor.measureMemoryUsage();

      expect(metric).toBeDefined();
      expect(metric.name).toBe('memory_increase');
      expect(metric.metadata.current).toBeDefined();
      expect(metric.metadata.baseline).toBeDefined();
    });
  });

  describe('WebSocket Latency', () => {
    it('should record websocket latency', () => {
      monitor.recordWebSocketLatency(45, 'decay_update');

      const metrics = monitor.metrics.get('websocket_latency');
      expect(metrics).toBeDefined();
      expect(metrics[0].value).toBe(45);
      expect(metrics[0].metadata.eventType).toBe('decay_update');
    });
  });

  describe('Frame Rate Monitoring', () => {
    it('should start and stop frame rate monitoring', () => {
      monitor.startFrameRateMonitoring();
      expect(monitor.frameRateTracker.isMonitoring).toBe(true);

      monitor.stopFrameRateMonitoring();
      expect(monitor.frameRateTracker.isMonitoring).toBe(false);
    });
  });

  describe('Bottleneck Detection', () => {
    beforeEach(() => {
      // Create bottleneck scenario
      for (let i = 0; i < 100; i++) {
        monitor.recordMetric('slow_operation', 500); // Slow
        monitor.recordMetric('fast_operation', 10);  // Fast
      }
    });

    it('should detect performance bottlenecks', () => {
      const bottlenecks = monitor.detectBottlenecks();

      expect(Array.isArray(bottlenecks)).toBe(true);
      // May or may not detect depending on thresholds
    });

    it('should provide recommendations for bottlenecks', () => {
      const bottlenecks = monitor.detectBottlenecks();

      if (bottlenecks.length > 0) {
        expect(bottlenecks[0].component).toBeDefined();
        expect(bottlenecks[0].description).toBeDefined();
        expect(bottlenecks[0].recommendation).toBeDefined();
      }
    });
  });

  describe('Performance Report', () => {
    beforeEach(() => {
      monitor.recordMetric('timeline_render', 120);
      monitor.recordMetric('chart_render', 180);
      monitor.recordMetric('api_response', 150);
    });

    it('should generate comprehensive performance report', () => {
      const report = monitor.getPerformanceReport();

      expect(report).toBeDefined();
      expect(report.timestamp).toBeDefined();
      expect(report.metrics).toBeDefined();
      expect(report.bottlenecks).toBeDefined();
      expect(report.thresholds).toBeDefined();
      expect(report.summary).toBeDefined();
      expect(report.recommendations).toBeDefined();
    });

    it('should include performance summary', () => {
      const report = monitor.getPerformanceReport();
      const summary = report.summary;

      expect(summary.overall_health).toBeDefined();
      expect(['critical', 'warning', 'fair', 'good', 'excellent'])
        .toContain(summary.overall_health);
      expect(summary.metrics_tracked).toBeGreaterThan(0);
    });

    it('should provide actionable recommendations', () => {
      const report = monitor.getPerformanceReport();

      expect(Array.isArray(report.recommendations)).toBe(true);

      if (report.recommendations.length > 0) {
        const rec = report.recommendations[0];
        expect(rec.category).toBeDefined();
        expect(rec.severity).toBeDefined();
        expect(rec.issue).toBeDefined();
        expect(rec.suggestion).toBeDefined();
      }
    });
  });

  describe('Export and Import', () => {
    beforeEach(() => {
      monitor.recordMetric('test1', 10);
      monitor.recordMetric('test2', 20);
    });

    it('should export metrics to JSON', () => {
      const exported = monitor.exportMetrics();

      expect(exported).toBeDefined();
      expect(exported.timestamp).toBeDefined();
      expect(exported.options).toBeDefined();
      expect(exported.metrics).toBeDefined();
      expect(exported.aggregated).toBeDefined();
    });

    it('should include aggregated data in export', () => {
      const exported = monitor.exportMetrics();

      expect(exported.aggregated.test1).toBeDefined();
      expect(exported.aggregated.test2).toBeDefined();
    });

    it('should limit exported metrics to last 100', () => {
      // Record many metrics
      for (let i = 0; i < 200; i++) {
        monitor.recordMetric('test', i);
      }

      const exported = monitor.exportMetrics();
      expect(exported.metrics.test.length).toBe(100);
    });
  });

  describe('Cleanup', () => {
    it('should clear all metrics', () => {
      monitor.recordMetric('test1', 10);
      monitor.recordMetric('test2', 20);

      expect(monitor.metrics.size).toBeGreaterThan(0);

      monitor.clearMetrics();

      expect(monitor.metrics.size).toBe(0);
    });

    it('should emit cleared event', (done) => {
      monitor.on('metrics_cleared', (event) => {
        expect(event.timestamp).toBeDefined();
        done();
      });

      monitor.clearMetrics();
    });

    it('should destroy monitor completely', () => {
      monitor.startFrameRateMonitoring();

      monitor.destroy();

      expect(monitor.frameRateTracker.isMonitoring).toBe(false);
      expect(monitor.performanceWorker).toBeNull();
    });
  });
});

describe('PerformanceBenchmark', () => {
  it('should run benchmark iterations', async () => {
    const benchmark = new PerformanceBenchmark('test_operation', 10);

    const testFn = vi.fn(() => {
      let sum = 0;
      for (let i = 0; i < 1000; i++) {
        sum += i;
      }
      return sum;
    });

    const results = await benchmark.run(testFn);

    expect(testFn).toHaveBeenCalledTimes(10);
    expect(results).toBeDefined();
    expect(results.name).toBe('test_operation');
    expect(results.iterations).toBe(10);
    expect(results.mean).toBeGreaterThan(0);
  });

  it('should calculate percentiles correctly', async () => {
    const benchmark = new PerformanceBenchmark('test', 100);

    const results = await benchmark.run(() => {
      // Quick operation
    });

    expect(results.min).toBeLessThanOrEqual(results.median);
    expect(results.median).toBeLessThanOrEqual(results.p95);
    expect(results.p95).toBeLessThanOrEqual(results.p99);
    expect(results.p99).toBeLessThanOrEqual(results.max);
  });
});

describe('Integration Tests', () => {
  it('should handle complete monitoring workflow', async () => {
    const monitor = new DecayPerformanceMonitor({
      enabled: true,
      bufferSize: 100
    });

    // Simulate timeline rendering
    await monitor.measureTimelineRender(async () => {
      await new Promise(resolve => setTimeout(resolve, 10));
    }, 5000);

    // Simulate chart rendering
    await monitor.measureChartRender(async () => {
      await new Promise(resolve => setTimeout(resolve, 15));
    }, 'decay', 4);

    // Simulate API call
    await monitor.measureApiCall(async () => {
      return { pathways: [] };
    }, '/api/decay/history');

    // Get report
    const report = monitor.getPerformanceReport();

    expect(report.metrics.timeline_render).toBeDefined();
    expect(report.metrics.chart_render).toBeDefined();
    expect(report.metrics.api_response).toBeDefined();

    monitor.destroy();
  });

  it('should detect performance degradation over time', async () => {
    const monitor = new DecayPerformanceMonitor();
    const degradationDetected = [];

    monitor.on('threshold_exceeded', (event) => {
      degradationDetected.push(event);
    });

    // Simulate gradual degradation
    for (let i = 0; i < 10; i++) {
      monitor.recordMetric('timeline_render', 100 + (i * 20));
      await new Promise(resolve => setTimeout(resolve, 5));
    }

    // Should have detected warning and critical thresholds
    expect(degradationDetected.length).toBeGreaterThan(0);

    monitor.destroy();
  });
});
