/**
 * Metrics Collector - Collects metrics from various sources
 *
 * Integrates with:
 * - Express.js middleware for API metrics
 * - Neural processing pipeline
 * - WebSocket server
 * - Database connection pools
 */

const PerformanceMonitor = require('./PerformanceMonitor');

class MetricsCollector {
  constructor(options = {}) {
    this.monitor = new PerformanceMonitor(options);
    this.trackedOperations = new Map();
  }

  /**
   * Start monitoring
   */
  start() {
    this.monitor.start();
    this.setupEventHandlers();
  }

  /**
   * Stop monitoring
   */
  stop() {
    this.monitor.stop();
  }

  /**
   * Setup event handlers for alerts
   */
  setupEventHandlers() {
    this.monitor.on('threshold:exceeded', (alert) => {
      console.warn('[MetricsCollector] Threshold exceeded:', {
        type: alert.type,
        threshold: alert.threshold,
        actual: alert.actual,
        metric: alert.metric.operationId || 'system'
      });
    });

    this.monitor.on('error:recorded', (error) => {
      console.error('[MetricsCollector] Error recorded:', {
        message: error.message,
        context: error.context,
        timestamp: new Date(error.timestamp).toISOString()
      });
    });
  }

  /**
   * Express middleware for API metrics
   */
  expressMiddleware() {
    return (req, res, next) => {
      const operationId = `${req.method} ${req.path}`;

      this.monitor.startTimer('api', operationId, {
        method: req.method,
        path: req.path,
        query: req.query,
        ip: req.ip
      });

      // Track response
      const originalSend = res.send;
      res.send = (data) => {
        this.monitor.stopTimer('api', operationId, {
          statusCode: res.statusCode,
          contentLength: data ? data.length : 0
        });
        return originalSend.call(res, data);
      };

      next();
    };
  }

  /**
   * Track neural processing operation
   */
  trackNeuralProcessing(operationId, metadata = {}) {
    this.monitor.startTimer('neural', operationId, metadata);

    return {
      complete: (result = {}) => {
        return this.monitor.stopTimer('neural', operationId, result);
      },
      error: (error) => {
        this.monitor.recordError(error, { category: 'neural', operationId, ...metadata });
        this.monitor.stopTimer('neural', operationId, { error: error.message });
      }
    };
  }

  /**
   * Track WebSocket message latency
   */
  trackWebSocketMessage(messageId, metadata = {}) {
    this.monitor.startTimer('websocket', messageId, metadata);

    return {
      complete: (result = {}) => {
        return this.monitor.stopTimer('websocket', messageId, result);
      }
    };
  }

  /**
   * Track database query
   */
  trackDatabaseQuery(queryId, metadata = {}) {
    this.monitor.startTimer('database', queryId, metadata);

    return {
      complete: (result = {}) => {
        return this.monitor.stopTimer('database', queryId, result);
      },
      error: (error) => {
        this.monitor.recordError(error, { category: 'database', queryId, ...metadata });
        this.monitor.stopTimer('database', queryId, { error: error.message });
      }
    };
  }

  /**
   * Record a custom metric
   */
  recordMetric(category, operationId, duration, metadata = {}) {
    const metric = {
      category,
      operationId,
      duration,
      memoryUsed: 0,
      startTime: Date.now() - duration,
      endTime: Date.now(),
      metadata,
      result: {}
    };

    if (!this.monitor.metrics[category]) {
      this.monitor.metrics[category] = new Map();
    }
    this.monitor.metrics[category].set(operationId, metric);
    this.monitor.updateHistogram(category, duration);
    this.monitor.checkMetricThreshold(category, metric);

    this.monitor.emit('metric:recorded', metric);
    return metric;
  }

  /**
   * Increment a counter
   */
  incrementCounter(name, value = 1, tags = {}) {
    this.monitor.incrementCounter(name, value, tags);
  }

  /**
   * Record a gauge value
   */
  recordGauge(name, value, tags = {}) {
    return this.monitor.recordGauge(name, value, tags);
  }

  /**
   * Record an error
   */
  recordError(error, context = {}) {
    this.monitor.recordError(error, context);
  }

  /**
   * Get performance summary
   */
  getSummary() {
    return this.monitor.getSummary();
  }

  /**
   * Export metrics
   */
  exportMetrics(format = 'json') {
    return this.monitor.exportMetrics(format);
  }

  /**
   * Get real-time dashboard data
   */
  getDashboardData() {
    const summary = this.getSummary();
    const recentErrors = this.monitor.metrics.errors.slice(-10);

    return {
      timestamp: Date.now(),
      summary,
      recentErrors,
      thresholds: this.monitor.options.alertThresholds,
      status: this.getSystemStatus(summary)
    };
  }

  /**
   * Determine system status from metrics
   */
  getSystemStatus(summary) {
    const thresholds = this.monitor.options.alertThresholds;
    let status = 'healthy';
    const issues = [];

    // Check API response times
    if (summary.categories.api && summary.categories.api.p95 > thresholds.apiResponseTime) {
      status = 'degraded';
      issues.push({
        type: 'api_slow',
        message: `API P95 response time: ${summary.categories.api.p95.toFixed(2)}ms (threshold: ${thresholds.apiResponseTime}ms)`
      });
    }

    // Check neural processing times
    if (summary.categories.neural && summary.categories.neural.p95 > thresholds.neuralProcessingTime) {
      status = 'degraded';
      issues.push({
        type: 'neural_slow',
        message: `Neural processing P95: ${(summary.categories.neural.p95 / 1000).toFixed(2)}s (threshold: ${thresholds.neuralProcessingTime / 1000}s)`
      });
    }

    // Check memory usage
    if (summary.system.memory && summary.system.memory.heapUsed > thresholds.memoryUsage) {
      status = status === 'healthy' ? 'degraded' : 'critical';
      issues.push({
        type: 'memory_high',
        message: `Heap used: ${(summary.system.memory.heapUsed / 1024 / 1024).toFixed(2)}MB (threshold: ${thresholds.memoryUsage / 1024 / 1024}MB)`
      });
    }

    // Check CPU usage
    if (summary.system.cpu && summary.system.cpu.percent > thresholds.cpuUsage) {
      status = status === 'healthy' ? 'degraded' : 'critical';
      issues.push({
        type: 'cpu_high',
        message: `CPU usage: ${summary.system.cpu.percent.toFixed(2)}% (threshold: ${thresholds.cpuUsage}%)`
      });
    }

    return {
      status,
      issues,
      timestamp: Date.now()
    };
  }

  /**
   * Clear all metrics
   */
  clear() {
    this.monitor.clear();
    this.trackedOperations.clear();
  }
}

module.exports = MetricsCollector;