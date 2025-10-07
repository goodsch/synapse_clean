/**
 * Tests for Performance Monitor
 */

const PerformanceMonitor = require('../../src/monitoring/PerformanceMonitor');

describe('PerformanceMonitor', () => {
  let monitor;

  beforeEach(() => {
    monitor = new PerformanceMonitor({
      metricsInterval: 100,
      alertThresholds: {
        apiResponseTime: 500,
        neuralProcessingTime: 30000,
        memoryUsage: 50 * 1024 * 1024,
        websocketLatency: 100,
        cpuUsage: 80,
        errorRate: 0.05
      }
    });
  });

  afterEach(() => {
    if (monitor.isMonitoring) {
      monitor.stop();
    }
  });

  describe('start/stop', () => {
    it('should start monitoring', () => {
      monitor.start();
      expect(monitor.isMonitoring).toBe(true);
      expect(monitor.monitoringInterval).toBeDefined();
    });

    it('should stop monitoring', () => {
      monitor.start();
      monitor.stop();
      expect(monitor.isMonitoring).toBe(false);
      expect(monitor.monitoringInterval).toBeNull();
    });

    it('should not start twice', () => {
      monitor.start();
      const interval1 = monitor.monitoringInterval;
      monitor.start();
      const interval2 = monitor.monitoringInterval;
      expect(interval1).toBe(interval2);
    });
  });

  describe('timer operations', () => {
    it('should start and stop timer', () => {
      monitor.startTimer('api', 'test-op', { method: 'GET' });
      expect(monitor.timers.has('api:test-op')).toBe(true);

      const metric = monitor.stopTimer('api', 'test-op', { statusCode: 200 });
      expect(metric).toBeDefined();
      expect(metric.category).toBe('api');
      expect(metric.operationId).toBe('test-op');
      expect(metric.duration).toBeGreaterThan(0);
      expect(monitor.timers.has('api:test-op')).toBe(false);
    });

    it('should record metric in correct category', () => {
      monitor.startTimer('neural', 'process-text');
      const metric = monitor.stopTimer('neural', 'process-text');

      expect(monitor.metrics.neural.has('process-text')).toBe(true);
      expect(monitor.metrics.neural.get('process-text')).toBe(metric);
    });

    it('should update histogram', () => {
      monitor.startTimer('api', 'op1');
      monitor.stopTimer('api', 'op1');

      expect(monitor.histograms.has('api')).toBe(true);
      const histogram = monitor.histograms.get('api');
      expect(histogram.count).toBe(1);
      expect(histogram.values.length).toBe(1);
    });

    it('should return null for non-existent timer', () => {
      const metric = monitor.stopTimer('api', 'non-existent');
      expect(metric).toBeNull();
    });
  });

  describe('threshold checking', () => {
    it('should emit alert when API threshold exceeded', (done) => {
      monitor.on('threshold:exceeded', (alert) => {
        expect(alert.type).toBe('api');
        expect(alert.actual).toBeGreaterThan(500);
        done();
      });

      monitor.startTimer('api', 'slow-op');
      setTimeout(() => {
        monitor.stopTimer('api', 'slow-op');
      }, 600);
    });

    it('should emit alert when memory threshold exceeded', (done) => {
      monitor.on('threshold:exceeded', (alert) => {
        if (alert.type === 'memory') {
          expect(alert.actual).toBeGreaterThan(monitor.options.alertThresholds.memoryUsage);
          done();
        }
      });

      // Simulate high memory usage
      const timer = monitor.timers.set('test:op', {
        startTime: Date.now(),
        startMemory: { heapUsed: 0 },
        metadata: {}
      });

      const endMemory = { heapUsed: 60 * 1024 * 1024 }; // 60MB
      const originalMemoryUsage = process.memoryUsage;
      process.memoryUsage = () => endMemory;

      monitor.stopTimer('test', 'op');

      process.memoryUsage = originalMemoryUsage;
    });
  });

  describe('counter operations', () => {
    it('should increment counter', () => {
      monitor.incrementCounter('requests', 1, { endpoint: '/api/test' });
      monitor.incrementCounter('requests', 2, { endpoint: '/api/test' });

      const key = monitor.getMetricKey('requests', { endpoint: '/api/test' });
      expect(monitor.counters.get(key)).toBe(3);
    });

    it('should emit counter event', (done) => {
      monitor.on('counter:incremented', (event) => {
        expect(event.name).toBe('requests');
        expect(event.value).toBe(1);
        expect(event.total).toBe(1);
        done();
      });

      monitor.incrementCounter('requests', 1);
    });
  });

  describe('gauge operations', () => {
    it('should record gauge value', (done) => {
      monitor.on('gauge:recorded', (metric) => {
        expect(metric.name).toBe('temperature');
        expect(metric.value).toBe(72);
        expect(metric.timestamp).toBeDefined();
        done();
      });

      monitor.recordGauge('temperature', 72, { location: 'cpu' });
    });
  });

  describe('system metrics', () => {
    it('should collect system metrics', () => {
      const metrics = monitor.collectSystemMetrics();

      expect(metrics.timestamp).toBeDefined();
      expect(metrics.cpu).toBeDefined();
      expect(metrics.memory).toBeDefined();
      expect(metrics.heap).toBeDefined();
      expect(metrics.system).toBeDefined();

      expect(metrics.memory.heapUsed).toBeGreaterThan(0);
      expect(metrics.heap.totalSize).toBeGreaterThan(0);
    });

    it('should store system metrics history', () => {
      monitor.collectSystemMetrics();
      monitor.collectSystemMetrics();

      expect(monitor.metrics.system.cpu.length).toBe(2);
      expect(monitor.metrics.system.memory.length).toBe(2);
      expect(monitor.metrics.system.heap.length).toBe(2);
    });

    it('should limit history size', () => {
      for (let i = 0; i < 150; i++) {
        monitor.collectSystemMetrics();
      }

      expect(monitor.metrics.system.cpu.length).toBeLessThanOrEqual(100);
      expect(monitor.metrics.system.memory.length).toBeLessThanOrEqual(100);
      expect(monitor.metrics.system.heap.length).toBeLessThanOrEqual(100);
    });
  });

  describe('error recording', () => {
    it('should record error', () => {
      const error = new Error('Test error');
      monitor.recordError(error, { operation: 'test' });

      expect(monitor.metrics.errors.length).toBe(1);
      expect(monitor.metrics.errors[0].message).toBe('Test error');
      expect(monitor.metrics.errors[0].context.operation).toBe('test');
    });

    it('should emit error event', (done) => {
      monitor.on('error:recorded', (errorMetric) => {
        expect(errorMetric.message).toBe('Test error');
        done();
      });

      const error = new Error('Test error');
      monitor.recordError(error);
    });

    it('should limit error history', () => {
      for (let i = 0; i < 1100; i++) {
        monitor.recordError(new Error(`Error ${i}`));
      }

      expect(monitor.metrics.errors.length).toBeLessThanOrEqual(1000);
    });
  });

  describe('summary', () => {
    it('should generate performance summary', () => {
      monitor.startTimer('api', 'op1');
      monitor.stopTimer('api', 'op1');
      monitor.startTimer('neural', 'op2');
      monitor.stopTimer('neural', 'op2');
      monitor.collectSystemMetrics();

      const summary = monitor.getSummary();

      expect(summary.timestamp).toBeDefined();
      expect(summary.categories.api).toBeDefined();
      expect(summary.categories.neural).toBeDefined();
      expect(summary.system).toBeDefined();
    });

    it('should calculate percentiles', () => {
      for (let i = 0; i < 100; i++) {
        monitor.startTimer('api', `op${i}`);
        monitor.stopTimer('api', `op${i}`);
      }

      const summary = monitor.getSummary();
      expect(summary.categories.api.p50).toBeDefined();
      expect(summary.categories.api.p95).toBeDefined();
      expect(summary.categories.api.p99).toBeDefined();
      expect(summary.categories.api.p95).toBeGreaterThanOrEqual(summary.categories.api.p50);
      expect(summary.categories.api.p99).toBeGreaterThanOrEqual(summary.categories.api.p95);
    });
  });

  describe('export', () => {
    it('should export metrics as JSON', () => {
      monitor.startTimer('api', 'op1');
      monitor.stopTimer('api', 'op1');

      const exported = monitor.exportMetrics('json');
      const parsed = JSON.parse(exported);

      expect(parsed.timestamp).toBeDefined();
      expect(parsed.categories).toBeDefined();
    });

    it('should export metrics in Prometheus format', () => {
      monitor.startTimer('api', 'op1');
      monitor.stopTimer('api', 'op1');
      monitor.collectSystemMetrics();

      const exported = monitor.exportMetrics('prometheus');

      expect(exported).toContain('# HELP');
      expect(exported).toContain('# TYPE');
      expect(exported).toContain('api_duration_ms');
      expect(exported).toContain('process_heap_used_bytes');
      expect(exported).toContain('process_cpu_percent');
    });
  });

  describe('clear', () => {
    it('should clear all metrics', () => {
      monitor.startTimer('api', 'op1');
      monitor.stopTimer('api', 'op1');
      monitor.incrementCounter('test', 1);
      monitor.recordError(new Error('Test'));
      monitor.collectSystemMetrics();

      monitor.clear();

      expect(monitor.metrics.api.size).toBe(0);
      expect(monitor.metrics.errors.length).toBe(0);
      expect(monitor.metrics.system.cpu.length).toBe(0);
      expect(monitor.counters.size).toBe(0);
      expect(monitor.histograms.size).toBe(0);
    });
  });
});