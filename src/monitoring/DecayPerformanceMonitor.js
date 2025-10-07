/**
 * Decay Performance Monitor
 *
 * Comprehensive performance monitoring for Neural Decay Visualization system.
 * Tracks rendering, API, data processing, and user experience metrics.
 *
 * Performance Targets:
 * - Timeline rendering: <100ms for 10,000 data points
 * - Chart rendering: <150ms for 4 decay curves
 * - API response: <200ms for history queries
 * - Playback: 60 FPS minimum
 * - WebSocket latency: <50ms
 * - Memory: <100MB increase for full timeline
 */

import { EventEmitter } from 'events';

/**
 * Performance metric data point
 */
class PerformanceMetric {
  constructor(name, value, timestamp = Date.now(), metadata = {}) {
    this.name = name;
    this.value = value;
    this.timestamp = timestamp;
    this.metadata = metadata;
  }

  toJSON() {
    return {
      name: this.name,
      value: this.value,
      timestamp: this.timestamp,
      metadata: this.metadata
    };
  }
}

/**
 * Performance threshold configuration
 */
const PERFORMANCE_THRESHOLDS = {
  timeline_render: { target: 100, warning: 150, critical: 200 },
  chart_render: { target: 150, warning: 200, critical: 300 },
  api_response: { target: 200, warning: 500, critical: 1000 },
  playback_fps: { target: 60, warning: 45, critical: 30 },
  websocket_latency: { target: 50, warning: 100, critical: 200 },
  memory_increase: { target: 100, warning: 150, critical: 200 }, // MB
  data_processing: { target: 50, warning: 100, critical: 200 }
};

/**
 * Main performance monitor class
 */
export class DecayPerformanceMonitor extends EventEmitter {
  constructor(options = {}) {
    super();

    this.options = {
      enabled: true,
      bufferSize: 1000,
      samplingInterval: 100, // ms
      aggregationWindow: 5000, // ms
      enableWebWorker: true,
      enableRealTimeMetrics: true,
      persistMetrics: true,
      ...options
    };

    // Metric storage
    this.metrics = new Map();
    this.aggregatedMetrics = new Map();

    // Performance tracking
    this.activeTimers = new Map();
    this.frameRateTracker = null;
    this.memoryBaseline = null;
    this.bottleneckDetector = null;

    // Real-time monitoring
    this.monitoringInterval = null;
    this.websocketLatencyTracker = null;

    // Web Worker for heavy calculations
    this.performanceWorker = null;

    // Initialize
    this._initialize();
  }

  /**
   * Initialize performance monitoring
   */
  _initialize() {
    if (!this.options.enabled) return;

    // Set memory baseline
    if (performance.memory) {
      this.memoryBaseline = performance.memory.usedJSHeapSize;
    }

    // Initialize frame rate tracker
    this.frameRateTracker = new FrameRateTracker();

    // Initialize bottleneck detector
    this.bottleneckDetector = new BottleneckDetector(this);

    // Initialize Web Worker if enabled
    if (this.options.enableWebWorker && typeof Worker !== 'undefined') {
      try {
        this.performanceWorker = new Worker(
          new URL('./workers/performance-worker.js', import.meta.url)
        );
        this.performanceWorker.onmessage = this._handleWorkerMessage.bind(this);
      } catch (error) {
        console.warn('Performance Worker not available:', error);
      }
    }

    // Start real-time monitoring
    if (this.options.enableRealTimeMetrics) {
      this._startRealTimeMonitoring();
    }

    this.emit('initialized', { timestamp: Date.now() });
  }

  /**
   * Start a performance timer
   */
  startTimer(metricName, metadata = {}) {
    if (!this.options.enabled) return null;

    const timerId = `${metricName}_${Date.now()}_${Math.random()}`;
    const startTime = performance.now();

    this.activeTimers.set(timerId, {
      metricName,
      startTime,
      metadata
    });

    return timerId;
  }

  /**
   * End a performance timer and record metric
   */
  endTimer(timerId) {
    if (!this.options.enabled || !timerId) return null;

    const timer = this.activeTimers.get(timerId);
    if (!timer) {
      console.warn(`Timer not found: ${timerId}`);
      return null;
    }

    const endTime = performance.now();
    const duration = endTime - timer.startTime;

    this.activeTimers.delete(timerId);

    // Record metric
    const metric = this.recordMetric(timer.metricName, duration, timer.metadata);

    // Check thresholds
    this._checkThreshold(metric);

    return metric;
  }

  /**
   * Record a performance metric
   */
  recordMetric(name, value, metadata = {}) {
    if (!this.options.enabled) return null;

    const metric = new PerformanceMetric(name, value, Date.now(), metadata);

    // Add to metric buffer
    if (!this.metrics.has(name)) {
      this.metrics.set(name, []);
    }

    const metricBuffer = this.metrics.get(name);
    metricBuffer.push(metric);

    // Maintain buffer size
    if (metricBuffer.length > this.options.bufferSize) {
      metricBuffer.shift();
    }

    // Emit metric event
    this.emit('metric', metric);

    // Send to worker for aggregation if available
    if (this.performanceWorker) {
      this.performanceWorker.postMessage({
        type: 'record_metric',
        data: metric.toJSON()
      });
    }

    return metric;
  }

  /**
   * Measure timeline rendering performance
   */
  async measureTimelineRender(renderFn, dataPoints = 0) {
    if (!this.options.enabled) return await renderFn();

    const timerId = this.startTimer('timeline_render', {
      dataPoints,
      timestamp: Date.now()
    });

    let result;
    try {
      result = await renderFn();
    } finally {
      this.endTimer(timerId);
    }

    return result;
  }

  /**
   * Measure chart rendering performance
   */
  async measureChartRender(renderFn, chartType, curveCount = 0) {
    if (!this.options.enabled) return await renderFn();

    const timerId = this.startTimer('chart_render', {
      chartType,
      curveCount,
      timestamp: Date.now()
    });

    let result;
    try {
      result = await renderFn();
    } finally {
      this.endTimer(timerId);
    }

    return result;
  }

  /**
   * Measure API call performance
   */
  async measureApiCall(apiFn, endpoint, params = {}) {
    if (!this.options.enabled) return await apiFn();

    const timerId = this.startTimer('api_response', {
      endpoint,
      params,
      timestamp: Date.now()
    });

    let result;
    let error = null;
    try {
      result = await apiFn();
    } catch (err) {
      error = err;
      throw err;
    } finally {
      const metric = this.endTimer(timerId);
      if (metric && error) {
        metric.metadata.error = error.message;
      }
    }

    return result;
  }

  /**
   * Measure data processing performance
   */
  measureDataProcessing(processFn, dataSize = 0) {
    if (!this.options.enabled) return processFn();

    const timerId = this.startTimer('data_processing', {
      dataSize,
      timestamp: Date.now()
    });

    let result;
    try {
      result = processFn();
    } finally {
      this.endTimer(timerId);
    }

    return result;
  }

  /**
   * Track WebSocket latency
   */
  recordWebSocketLatency(latency, eventType) {
    if (!this.options.enabled) return;

    this.recordMetric('websocket_latency', latency, {
      eventType,
      timestamp: Date.now()
    });
  }

  /**
   * Start frame rate monitoring
   */
  startFrameRateMonitoring() {
    if (!this.options.enabled || this.frameRateTracker.isMonitoring) return;

    this.frameRateTracker.start((fps) => {
      this.recordMetric('playback_fps', fps, {
        timestamp: Date.now()
      });

      // Check if FPS drops below critical threshold
      const threshold = PERFORMANCE_THRESHOLDS.playback_fps;
      if (fps < threshold.critical) {
        this.emit('critical_fps_drop', { fps, threshold: threshold.critical });
      }
    });
  }

  /**
   * Stop frame rate monitoring
   */
  stopFrameRateMonitoring() {
    if (this.frameRateTracker) {
      this.frameRateTracker.stop();
    }
  }

  /**
   * Measure memory usage
   */
  measureMemoryUsage() {
    if (!this.options.enabled || !performance.memory) return null;

    const currentMemory = performance.memory.usedJSHeapSize;
    const memoryIncrease = (currentMemory - this.memoryBaseline) / (1024 * 1024); // MB

    const metric = this.recordMetric('memory_increase', memoryIncrease, {
      current: currentMemory,
      baseline: this.memoryBaseline,
      timestamp: Date.now()
    });

    return metric;
  }

  /**
   * Get aggregated metrics for a specific metric name
   */
  getAggregatedMetrics(metricName, windowMs = this.options.aggregationWindow) {
    const metricBuffer = this.metrics.get(metricName);
    if (!metricBuffer || metricBuffer.length === 0) {
      return null;
    }

    const now = Date.now();
    const windowStart = now - windowMs;

    // Filter metrics within window
    const windowMetrics = metricBuffer.filter(m => m.timestamp >= windowStart);

    if (windowMetrics.length === 0) return null;

    // Calculate statistics
    const values = windowMetrics.map(m => m.value);
    const sorted = [...values].sort((a, b) => a - b);

    return {
      name: metricName,
      count: windowMetrics.length,
      min: Math.min(...values),
      max: Math.max(...values),
      mean: values.reduce((a, b) => a + b, 0) / values.length,
      median: sorted[Math.floor(sorted.length / 2)],
      p95: sorted[Math.floor(sorted.length * 0.95)],
      p99: sorted[Math.floor(sorted.length * 0.99)],
      stdDev: this._calculateStdDev(values),
      windowMs,
      timestamp: now
    };
  }

  /**
   * Get all aggregated metrics
   */
  getAllAggregatedMetrics(windowMs = this.options.aggregationWindow) {
    const aggregated = {};

    for (const metricName of this.metrics.keys()) {
      const stats = this.getAggregatedMetrics(metricName, windowMs);
      if (stats) {
        aggregated[metricName] = stats;
      }
    }

    return aggregated;
  }

  /**
   * Detect performance bottlenecks
   */
  detectBottlenecks() {
    if (!this.bottleneckDetector) return [];
    return this.bottleneckDetector.analyze();
  }

  /**
   * Get performance report
   */
  getPerformanceReport() {
    const aggregated = this.getAllAggregatedMetrics();
    const bottlenecks = this.detectBottlenecks();

    const report = {
      timestamp: Date.now(),
      metrics: aggregated,
      bottlenecks,
      thresholds: PERFORMANCE_THRESHOLDS,
      summary: this._generateSummary(aggregated),
      recommendations: this._generateRecommendations(aggregated, bottlenecks)
    };

    return report;
  }

  /**
   * Export metrics to JSON
   */
  exportMetrics() {
    const data = {
      timestamp: Date.now(),
      options: this.options,
      metrics: {},
      aggregated: this.getAllAggregatedMetrics()
    };

    // Export raw metrics (last 100 of each type)
    for (const [name, buffer] of this.metrics.entries()) {
      data.metrics[name] = buffer.slice(-100).map(m => m.toJSON());
    }

    return data;
  }

  /**
   * Clear all metrics
   */
  clearMetrics() {
    this.metrics.clear();
    this.aggregatedMetrics.clear();
    this.emit('metrics_cleared', { timestamp: Date.now() });
  }

  /**
   * Destroy monitor and cleanup
   */
  destroy() {
    // Stop monitoring
    this._stopRealTimeMonitoring();
    this.stopFrameRateMonitoring();

    // Terminate worker
    if (this.performanceWorker) {
      this.performanceWorker.terminate();
      this.performanceWorker = null;
    }

    // Clear data
    this.clearMetrics();
    this.activeTimers.clear();

    // Remove listeners
    this.removeAllListeners();

    this.emit('destroyed', { timestamp: Date.now() });
  }

  /**
   * Private: Start real-time monitoring
   */
  _startRealTimeMonitoring() {
    if (this.monitoringInterval) return;

    this.monitoringInterval = setInterval(() => {
      // Measure memory
      this.measureMemoryUsage();

      // Emit real-time metrics event
      const metrics = this.getAllAggregatedMetrics(1000); // Last 1 second
      this.emit('realtime_metrics', metrics);

    }, this.options.samplingInterval);
  }

  /**
   * Private: Stop real-time monitoring
   */
  _stopRealTimeMonitoring() {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }
  }

  /**
   * Private: Check metric against thresholds
   */
  _checkThreshold(metric) {
    const threshold = PERFORMANCE_THRESHOLDS[metric.name];
    if (!threshold) return;

    let status = 'ok';
    if (metric.value > threshold.critical) {
      status = 'critical';
    } else if (metric.value > threshold.warning) {
      status = 'warning';
    } else if (metric.value <= threshold.target) {
      status = 'excellent';
    }

    if (status !== 'ok') {
      this.emit('threshold_exceeded', {
        metric: metric.name,
        value: metric.value,
        threshold,
        status,
        timestamp: metric.timestamp
      });
    }
  }

  /**
   * Private: Handle Web Worker messages
   */
  _handleWorkerMessage(event) {
    const { type, data } = event.data;

    switch (type) {
      case 'aggregated_metrics':
        this.aggregatedMetrics.set(data.name, data.stats);
        this.emit('worker_aggregated', data);
        break;

      case 'bottleneck_detected':
        this.emit('bottleneck', data);
        break;

      case 'error':
        console.error('Performance Worker error:', data.error);
        break;
    }
  }

  /**
   * Private: Calculate standard deviation
   */
  _calculateStdDev(values) {
    if (values.length === 0) return 0;

    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const squaredDiffs = values.map(v => Math.pow(v - mean, 2));
    const variance = squaredDiffs.reduce((a, b) => a + b, 0) / values.length;

    return Math.sqrt(variance);
  }

  /**
   * Private: Generate performance summary
   */
  _generateSummary(aggregated) {
    const summary = {
      overall_health: 'good',
      critical_issues: 0,
      warnings: 0,
      metrics_tracked: Object.keys(aggregated).length,
      best_performers: [],
      worst_performers: []
    };

    const performers = [];

    for (const [name, stats] of Object.entries(aggregated)) {
      const threshold = PERFORMANCE_THRESHOLDS[name];
      if (!threshold) continue;

      let score = 100;
      const value = stats.p95; // Use 95th percentile

      if (value > threshold.critical) {
        score = 0;
        summary.critical_issues++;
      } else if (value > threshold.warning) {
        score = 50;
        summary.warnings++;
      } else if (value <= threshold.target) {
        score = 100;
      } else {
        score = 75;
      }

      performers.push({ name, score, value, threshold: threshold.target });
    }

    // Sort by score
    performers.sort((a, b) => b.score - a.score);

    summary.best_performers = performers.slice(0, 3);
    summary.worst_performers = performers.slice(-3).reverse();

    // Overall health
    if (summary.critical_issues > 0) {
      summary.overall_health = 'critical';
    } else if (summary.warnings > 2) {
      summary.overall_health = 'warning';
    } else if (summary.warnings > 0) {
      summary.overall_health = 'fair';
    } else {
      summary.overall_health = 'excellent';
    }

    return summary;
  }

  /**
   * Private: Generate performance recommendations
   */
  _generateRecommendations(aggregated, bottlenecks) {
    const recommendations = [];

    // Check timeline rendering
    if (aggregated.timeline_render) {
      const stats = aggregated.timeline_render;
      if (stats.p95 > PERFORMANCE_THRESHOLDS.timeline_render.target) {
        recommendations.push({
          category: 'timeline_rendering',
          severity: stats.p95 > PERFORMANCE_THRESHOLDS.timeline_render.critical ? 'critical' : 'warning',
          issue: 'Timeline rendering exceeds performance target',
          suggestion: 'Consider implementing data virtualization or reducing visible data points',
          currentValue: stats.p95,
          targetValue: PERFORMANCE_THRESHOLDS.timeline_render.target
        });
      }
    }

    // Check memory usage
    if (aggregated.memory_increase) {
      const stats = aggregated.memory_increase;
      if (stats.max > PERFORMANCE_THRESHOLDS.memory_increase.target) {
        recommendations.push({
          category: 'memory_management',
          severity: stats.max > PERFORMANCE_THRESHOLDS.memory_increase.critical ? 'critical' : 'warning',
          issue: 'Memory usage exceeds target threshold',
          suggestion: 'Implement object pooling, data cleanup, or pagination',
          currentValue: stats.max,
          targetValue: PERFORMANCE_THRESHOLDS.memory_increase.target
        });
      }
    }

    // Check FPS
    if (aggregated.playback_fps) {
      const stats = aggregated.playback_fps;
      if (stats.min < PERFORMANCE_THRESHOLDS.playback_fps.target) {
        recommendations.push({
          category: 'frame_rate',
          severity: stats.min < PERFORMANCE_THRESHOLDS.playback_fps.critical ? 'critical' : 'warning',
          issue: 'Frame rate drops below target during playback',
          suggestion: 'Use requestAnimationFrame throttling or Canvas rendering instead of SVG',
          currentValue: stats.min,
          targetValue: PERFORMANCE_THRESHOLDS.playback_fps.target
        });
      }
    }

    // Add bottleneck-based recommendations
    for (const bottleneck of bottlenecks) {
      recommendations.push({
        category: 'bottleneck',
        severity: 'warning',
        issue: bottleneck.description,
        suggestion: bottleneck.recommendation,
        component: bottleneck.component
      });
    }

    return recommendations;
  }
}

/**
 * Frame Rate Tracker
 */
class FrameRateTracker {
  constructor() {
    this.isMonitoring = false;
    this.frameCount = 0;
    this.lastTime = 0;
    this.rafId = null;
    this.callback = null;
  }

  start(callback) {
    if (this.isMonitoring) return;

    this.isMonitoring = true;
    this.frameCount = 0;
    this.lastTime = performance.now();
    this.callback = callback;

    this._measureFrame();
  }

  stop() {
    this.isMonitoring = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _measureFrame() {
    if (!this.isMonitoring) return;

    this.frameCount++;
    const currentTime = performance.now();

    // Calculate FPS every second
    if (currentTime >= this.lastTime + 1000) {
      const fps = Math.round((this.frameCount * 1000) / (currentTime - this.lastTime));

      if (this.callback) {
        this.callback(fps);
      }

      this.frameCount = 0;
      this.lastTime = currentTime;
    }

    this.rafId = requestAnimationFrame(() => this._measureFrame());
  }
}

/**
 * Bottleneck Detector
 */
class BottleneckDetector {
  constructor(monitor) {
    this.monitor = monitor;
    this.detectionThreshold = 0.7; // 70% of time spent in one area
  }

  analyze() {
    const bottlenecks = [];
    const aggregated = this.monitor.getAllAggregatedMetrics();

    // Analyze metric distributions
    const totalTime = Object.values(aggregated).reduce(
      (sum, stats) => sum + (stats.mean * stats.count), 0
    );

    for (const [name, stats] of Object.entries(aggregated)) {
      const proportion = (stats.mean * stats.count) / totalTime;

      if (proportion > this.detectionThreshold) {
        bottlenecks.push({
          component: name,
          proportion: proportion,
          averageTime: stats.mean,
          description: `${name} consuming ${(proportion * 100).toFixed(1)}% of total time`,
          recommendation: this._getRecommendation(name, stats)
        });
      }
    }

    // Detect correlated slowdowns
    const correlations = this._detectCorrelations(aggregated);
    bottlenecks.push(...correlations);

    return bottlenecks;
  }

  _getRecommendation(metricName, stats) {
    const recommendations = {
      timeline_render: 'Consider using Canvas instead of SVG, implement virtual scrolling, or reduce data granularity',
      chart_render: 'Use requestAnimationFrame throttling, implement level-of-detail rendering',
      api_response: 'Add caching layer, optimize database queries, implement pagination',
      data_processing: 'Move processing to Web Worker, optimize algorithms, batch operations',
      memory_increase: 'Implement object pooling, cleanup unused data, use pagination'
    };

    return recommendations[metricName] || 'Optimize component performance';
  }

  _detectCorrelations(aggregated) {
    const correlations = [];

    // Check if high memory correlates with slow rendering
    if (aggregated.memory_increase && aggregated.timeline_render) {
      const memoryHigh = aggregated.memory_increase.mean > PERFORMANCE_THRESHOLDS.memory_increase.warning;
      const renderSlow = aggregated.timeline_render.mean > PERFORMANCE_THRESHOLDS.timeline_render.warning;

      if (memoryHigh && renderSlow) {
        correlations.push({
          component: 'memory_rendering_correlation',
          proportion: 0,
          description: 'High memory usage correlates with slow rendering',
          recommendation: 'Reduce data in memory, implement data virtualization'
        });
      }
    }

    return correlations;
  }
}

/**
 * Performance benchmark utility
 */
export class PerformanceBenchmark {
  constructor(name, iterations = 100) {
    this.name = name;
    this.iterations = iterations;
    this.results = [];
  }

  async run(fn) {
    console.log(`Running benchmark: ${this.name} (${this.iterations} iterations)`);

    for (let i = 0; i < this.iterations; i++) {
      const start = performance.now();
      await fn();
      const end = performance.now();
      this.results.push(end - start);
    }

    return this.getResults();
  }

  getResults() {
    if (this.results.length === 0) {
      return null;
    }

    const sorted = [...this.results].sort((a, b) => a - b);

    return {
      name: this.name,
      iterations: this.iterations,
      min: Math.min(...this.results),
      max: Math.max(...this.results),
      mean: this.results.reduce((a, b) => a + b, 0) / this.results.length,
      median: sorted[Math.floor(sorted.length / 2)],
      p95: sorted[Math.floor(sorted.length * 0.95)],
      p99: sorted[Math.floor(sorted.length * 0.99)]
    };
  }
}

export default DecayPerformanceMonitor;
