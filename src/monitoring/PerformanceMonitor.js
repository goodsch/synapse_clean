/**
 * Performance Monitor - Real-time system performance tracking
 *
 * Monitors:
 * - API response times
 * - Neural processing speed
 * - Memory usage
 * - WebSocket latency
 * - Database query performance
 *
 * Performance Targets:
 * - Neural processing: <30 seconds
 * - API response: <500ms
 * - Memory usage: <50MB per operation
 * - WebSocket latency: <100ms
 */

const EventEmitter = require('events');
const os = require('os');
const v8 = require('v8');

class PerformanceMonitor extends EventEmitter {
  constructor(options = {}) {
    super();

    this.options = {
      metricsInterval: options.metricsInterval || 5000, // 5 seconds
      alertThresholds: {
        apiResponseTime: options.apiResponseTime || 500, // ms
        neuralProcessingTime: options.neuralProcessingTime || 30000, // ms
        memoryUsage: options.memoryUsage || 50 * 1024 * 1024, // 50MB
        websocketLatency: options.websocketLatency || 100, // ms
        cpuUsage: options.cpuUsage || 80, // percentage
        errorRate: options.errorRate || 0.05 // 5%
      },
      ...options
    };

    this.metrics = {
      api: new Map(),
      neural: new Map(),
      websocket: new Map(),
      database: new Map(),
      system: {
        cpu: [],
        memory: [],
        heap: []
      },
      errors: []
    };

    this.timers = new Map();
    this.counters = new Map();
    this.histograms = new Map();
    this.isMonitoring = false;
    this.monitoringInterval = null;
  }

  /**
   * Start performance monitoring
   */
  start() {
    if (this.isMonitoring) {
      return;
    }

    this.isMonitoring = true;
    this.monitoringInterval = setInterval(() => {
      this.collectSystemMetrics();
      this.checkThresholds();
    }, this.options.metricsInterval);

    this.emit('monitoring:started');
    console.log('[PerformanceMonitor] Monitoring started');
  }

  /**
   * Stop performance monitoring
   */
  stop() {
    if (!this.isMonitoring) {
      return;
    }

    this.isMonitoring = false;
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }

    this.emit('monitoring:stopped');
    console.log('[PerformanceMonitor] Monitoring stopped');
  }

  /**
   * Start timing an operation
   */
  startTimer(category, operationId, metadata = {}) {
    const key = `${category}:${operationId}`;
    this.timers.set(key, {
      startTime: Date.now(),
      startMemory: process.memoryUsage(),
      metadata
    });
  }

  /**
   * Stop timing an operation and record metrics
   */
  stopTimer(category, operationId, result = {}) {
    const key = `${category}:${operationId}`;
    const timer = this.timers.get(key);

    if (!timer) {
      console.warn(`[PerformanceMonitor] Timer not found: ${key}`);
      return null;
    }

    const endTime = Date.now();
    const endMemory = process.memoryUsage();
    const duration = endTime - timer.startTime;
    const memoryDelta = endMemory.heapUsed - timer.startMemory.heapUsed;

    const metric = {
      category,
      operationId,
      duration,
      memoryUsed: memoryDelta,
      startTime: timer.startTime,
      endTime,
      metadata: timer.metadata,
      result
    };

    // Store metric
    if (!this.metrics[category]) {
      this.metrics[category] = new Map();
    }
    this.metrics[category].set(operationId, metric);

    // Update histogram
    this.updateHistogram(category, duration);

    // Check if threshold exceeded
    this.checkMetricThreshold(category, metric);

    // Cleanup
    this.timers.delete(key);

    this.emit('metric:recorded', metric);
    return metric;
  }

  /**
   * Record a counter metric
   */
  incrementCounter(name, value = 1, tags = {}) {
    const key = this.getMetricKey(name, tags);
    const current = this.counters.get(key) || 0;
    this.counters.set(key, current + value);

    this.emit('counter:incremented', { name, value, tags, total: current + value });
  }

  /**
   * Record a gauge metric (point-in-time value)
   */
  recordGauge(name, value, tags = {}) {
    const key = this.getMetricKey(name, tags);
    const metric = {
      name,
      value,
      tags,
      timestamp: Date.now()
    };

    this.emit('gauge:recorded', metric);
    return metric;
  }

  /**
   * Collect system metrics
   */
  collectSystemMetrics() {
    const cpuUsage = process.cpuUsage();
    const memoryUsage = process.memoryUsage();
    const heapStats = v8.getHeapStatistics();
    const systemMemory = {
      total: os.totalmem(),
      free: os.freemem(),
      used: os.totalmem() - os.freemem()
    };

    const metrics = {
      timestamp: Date.now(),
      cpu: {
        user: cpuUsage.user / 1000000, // Convert to ms
        system: cpuUsage.system / 1000000,
        percent: this.calculateCpuPercent(cpuUsage)
      },
      memory: {
        rss: memoryUsage.rss,
        heapTotal: memoryUsage.heapTotal,
        heapUsed: memoryUsage.heapUsed,
        external: memoryUsage.external,
        arrayBuffers: memoryUsage.arrayBuffers
      },
      heap: {
        totalSize: heapStats.total_heap_size,
        totalAvailable: heapStats.total_available_size,
        usedSize: heapStats.used_heap_size,
        heapSizeLimit: heapStats.heap_size_limit,
        mallocedMemory: heapStats.malloced_memory
      },
      system: systemMemory
    };

    // Store metrics
    this.metrics.system.cpu.push(metrics.cpu);
    this.metrics.system.memory.push(metrics.memory);
    this.metrics.system.heap.push(metrics.heap);

    // Keep only last 100 samples
    if (this.metrics.system.cpu.length > 100) {
      this.metrics.system.cpu.shift();
      this.metrics.system.memory.shift();
      this.metrics.system.heap.shift();
    }

    this.emit('system:metrics', metrics);
    return metrics;
  }

  /**
   * Calculate CPU usage percentage
   */
  calculateCpuPercent(cpuUsage) {
    // Simple approximation
    const totalCpu = cpuUsage.user + cpuUsage.system;
    const totalTime = this.options.metricsInterval * 1000; // Convert to microseconds
    return Math.min(100, (totalCpu / totalTime) * 100);
  }

  /**
   * Update histogram for a category
   */
  updateHistogram(category, value) {
    if (!this.histograms.has(category)) {
      this.histograms.set(category, {
        count: 0,
        sum: 0,
        min: Infinity,
        max: -Infinity,
        values: []
      });
    }

    const histogram = this.histograms.get(category);
    histogram.count++;
    histogram.sum += value;
    histogram.min = Math.min(histogram.min, value);
    histogram.max = Math.max(histogram.max, value);
    histogram.values.push(value);

    // Keep only last 1000 values
    if (histogram.values.length > 1000) {
      histogram.values.shift();
    }
  }

  /**
   * Check if metric exceeds threshold
   */
  checkMetricThreshold(category, metric) {
    const thresholds = this.options.alertThresholds;
    let exceeded = false;
    let threshold = null;

    switch (category) {
      case 'api':
        if (metric.duration > thresholds.apiResponseTime) {
          exceeded = true;
          threshold = thresholds.apiResponseTime;
        }
        break;
      case 'neural':
        if (metric.duration > thresholds.neuralProcessingTime) {
          exceeded = true;
          threshold = thresholds.neuralProcessingTime;
        }
        break;
      case 'websocket':
        if (metric.duration > thresholds.websocketLatency) {
          exceeded = true;
          threshold = thresholds.websocketLatency;
        }
        break;
    }

    if (metric.memoryUsed > thresholds.memoryUsage) {
      this.emit('threshold:exceeded', {
        type: 'memory',
        metric,
        threshold: thresholds.memoryUsage,
        actual: metric.memoryUsed
      });
    }

    if (exceeded) {
      this.emit('threshold:exceeded', {
        type: category,
        metric,
        threshold,
        actual: metric.duration
      });
    }
  }

  /**
   * Check all thresholds
   */
  checkThresholds() {
    // Check CPU usage
    if (this.metrics.system.cpu.length > 0) {
      const latestCpu = this.metrics.system.cpu[this.metrics.system.cpu.length - 1];
      if (latestCpu.percent > this.options.alertThresholds.cpuUsage) {
        this.emit('threshold:exceeded', {
          type: 'cpu',
          metric: latestCpu,
          threshold: this.options.alertThresholds.cpuUsage,
          actual: latestCpu.percent
        });
      }
    }

    // Check error rate
    if (this.metrics.errors.length > 0) {
      const recentErrors = this.metrics.errors.filter(
        e => Date.now() - e.timestamp < 60000 // Last minute
      );
      const totalOperations = this.getTotalOperations();
      const errorRate = totalOperations > 0 ? recentErrors.length / totalOperations : 0;

      if (errorRate > this.options.alertThresholds.errorRate) {
        this.emit('threshold:exceeded', {
          type: 'error_rate',
          metric: { errorRate, errors: recentErrors.length, total: totalOperations },
          threshold: this.options.alertThresholds.errorRate,
          actual: errorRate
        });
      }
    }
  }

  /**
   * Record an error
   */
  recordError(error, context = {}) {
    const errorMetric = {
      timestamp: Date.now(),
      message: error.message,
      stack: error.stack,
      context
    };

    this.metrics.errors.push(errorMetric);

    // Keep only last 1000 errors
    if (this.metrics.errors.length > 1000) {
      this.metrics.errors.shift();
    }

    this.emit('error:recorded', errorMetric);
    this.incrementCounter('errors', 1, { type: error.name, ...context });
  }

  /**
   * Get total operations count
   */
  getTotalOperations() {
    let total = 0;
    for (const [category, operations] of Object.entries(this.metrics)) {
      if (operations instanceof Map) {
        total += operations.size;
      }
    }
    return total;
  }

  /**
   * Get performance summary
   */
  getSummary() {
    const summary = {
      timestamp: Date.now(),
      categories: {},
      system: {},
      alerts: []
    };

    // Summarize each category
    for (const [category, histogram] of this.histograms.entries()) {
      if (histogram.count > 0) {
        summary.categories[category] = {
          count: histogram.count,
          avg: histogram.sum / histogram.count,
          min: histogram.min,
          max: histogram.max,
          p50: this.calculatePercentile(histogram.values, 0.5),
          p95: this.calculatePercentile(histogram.values, 0.95),
          p99: this.calculatePercentile(histogram.values, 0.99)
        };
      }
    }

    // System summary
    if (this.metrics.system.memory.length > 0) {
      const latestMemory = this.metrics.system.memory[this.metrics.system.memory.length - 1];
      const latestCpu = this.metrics.system.cpu[this.metrics.system.cpu.length - 1];

      summary.system = {
        memory: {
          heapUsed: latestMemory.heapUsed,
          heapTotal: latestMemory.heapTotal,
          rss: latestMemory.rss
        },
        cpu: latestCpu
      };
    }

    return summary;
  }

  /**
   * Calculate percentile from array of values
   */
  calculatePercentile(values, percentile) {
    if (values.length === 0) return 0;

    const sorted = [...values].sort((a, b) => a - b);
    const index = Math.ceil(sorted.length * percentile) - 1;
    return sorted[Math.max(0, index)];
  }

  /**
   * Get metric key with tags
   */
  getMetricKey(name, tags) {
    const tagString = Object.entries(tags)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}:${v}`)
      .join(',');
    return tagString ? `${name}{${tagString}}` : name;
  }

  /**
   * Export metrics for external monitoring systems
   */
  exportMetrics(format = 'json') {
    const summary = this.getSummary();

    switch (format) {
      case 'prometheus':
        return this.exportPrometheus(summary);
      case 'json':
      default:
        return JSON.stringify(summary, null, 2);
    }
  }

  /**
   * Export metrics in Prometheus format
   */
  exportPrometheus(summary) {
    let output = '';

    // Category metrics
    for (const [category, stats] of Object.entries(summary.categories)) {
      output += `# HELP ${category}_duration_ms Operation duration in milliseconds\n`;
      output += `# TYPE ${category}_duration_ms summary\n`;
      output += `${category}_duration_ms{quantile="0.5"} ${stats.p50}\n`;
      output += `${category}_duration_ms{quantile="0.95"} ${stats.p95}\n`;
      output += `${category}_duration_ms{quantile="0.99"} ${stats.p99}\n`;
      output += `${category}_duration_ms_sum ${stats.count * stats.avg}\n`;
      output += `${category}_duration_ms_count ${stats.count}\n\n`;
    }

    // System metrics
    if (summary.system.memory) {
      output += `# HELP process_heap_used_bytes Process heap used in bytes\n`;
      output += `# TYPE process_heap_used_bytes gauge\n`;
      output += `process_heap_used_bytes ${summary.system.memory.heapUsed}\n\n`;
    }

    if (summary.system.cpu) {
      output += `# HELP process_cpu_percent Process CPU usage percentage\n`;
      output += `# TYPE process_cpu_percent gauge\n`;
      output += `process_cpu_percent ${summary.system.cpu.percent}\n\n`;
    }

    return output;
  }

  /**
   * Clear all metrics
   */
  clear() {
    this.metrics.api.clear();
    this.metrics.neural.clear();
    this.metrics.websocket.clear();
    this.metrics.database.clear();
    this.metrics.system.cpu = [];
    this.metrics.system.memory = [];
    this.metrics.system.heap = [];
    this.metrics.errors = [];
    this.timers.clear();
    this.counters.clear();
    this.histograms.clear();

    this.emit('metrics:cleared');
  }
}

module.exports = PerformanceMonitor;