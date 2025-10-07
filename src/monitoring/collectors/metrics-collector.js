/**
 * Metrics Collector
 * Collects system, application, and business metrics
 */

const os = require('os');
const { EventEmitter } = require('events');
const { performance } = require('perf_hooks');

class MetricsCollector extends EventEmitter {
  constructor(options = {}) {
    super();

    this.interval = options.interval || 30000; // 30 seconds
    this.metrics = {
      system: {},
      application: {},
      business: {},
      errors: [],
      requests: []
    };

    this.startTime = Date.now();
    this.requestCount = 0;
    this.errorCount = 0;

    this.intervalId = null;
  }

  /**
   * Start collecting metrics
   */
  start() {
    console.log('[MetricsCollector] Starting metrics collection...');

    // Collect initial metrics
    this.collectMetrics();

    // Set up interval
    this.intervalId = setInterval(() => {
      this.collectMetrics();
    }, this.interval);
  }

  /**
   * Stop collecting metrics
   */
  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    console.log('[MetricsCollector] Stopped metrics collection');
  }

  /**
   * Collect all metrics
   */
  collectMetrics() {
    this.collectSystemMetrics();
    this.collectApplicationMetrics();
    this.emit('metrics-collected', this.getSnapshot());
  }

  /**
   * Collect system metrics (CPU, memory, disk)
   */
  collectSystemMetrics() {
    const cpus = os.cpus();
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;

    // Calculate average CPU usage
    let totalIdle = 0;
    let totalTick = 0;

    cpus.forEach(cpu => {
      for (const type in cpu.times) {
        totalTick += cpu.times[type];
      }
      totalIdle += cpu.times.idle;
    });

    const cpuUsage = 100 - ~~(100 * totalIdle / totalTick);

    this.metrics.system = {
      cpu: {
        usage: cpuUsage,
        count: cpus.length,
        model: cpus[0].model
      },
      memory: {
        total: totalMem,
        used: usedMem,
        free: freeMem,
        usagePercent: ((usedMem / totalMem) * 100).toFixed(2)
      },
      uptime: {
        system: os.uptime(),
        process: process.uptime()
      },
      loadAvg: os.loadavg(),
      platform: os.platform(),
      arch: os.arch()
    };
  }

  /**
   * Collect application metrics
   */
  collectApplicationMetrics() {
    const memUsage = process.memoryUsage();
    const uptime = Date.now() - this.startTime;

    this.metrics.application = {
      memory: {
        heapUsed: memUsage.heapUsed,
        heapTotal: memUsage.heapTotal,
        external: memUsage.external,
        rss: memUsage.rss
      },
      uptime: uptime,
      pid: process.pid,
      nodeVersion: process.version,
      requests: {
        total: this.requestCount,
        rps: (this.requestCount / (uptime / 1000)).toFixed(2)
      },
      errors: {
        total: this.errorCount,
        rate: ((this.errorCount / this.requestCount) * 100).toFixed(2) || 0
      }
    };
  }

  /**
   * Record request
   */
  recordRequest(req, responseTime) {
    this.requestCount++;

    const requestData = {
      timestamp: Date.now(),
      method: req.method,
      path: req.path || req.url,
      responseTime,
      statusCode: req.statusCode || 200
    };

    this.metrics.requests.push(requestData);

    // Keep only last 1000 requests
    if (this.metrics.requests.length > 1000) {
      this.metrics.requests.shift();
    }

    this.emit('request-recorded', requestData);
  }

  /**
   * Record error
   */
  recordError(error, context = {}) {
    this.errorCount++;

    const errorData = {
      timestamp: Date.now(),
      message: error.message,
      stack: error.stack,
      code: error.code,
      context
    };

    this.metrics.errors.push(errorData);

    // Keep only last 100 errors
    if (this.metrics.errors.length > 100) {
      this.metrics.errors.shift();
    }

    this.emit('error-recorded', errorData);
  }

  /**
   * Record business metric
   */
  recordBusinessMetric(name, value, metadata = {}) {
    if (!this.metrics.business[name]) {
      this.metrics.business[name] = {
        count: 0,
        total: 0,
        values: []
      };
    }

    const metric = this.metrics.business[name];
    metric.count++;
    metric.total += value;
    metric.values.push({
      value,
      timestamp: Date.now(),
      metadata
    });

    // Keep only last 100 values
    if (metric.values.length > 100) {
      metric.values.shift();
    }

    this.emit('business-metric-recorded', { name, value, metadata });
  }

  /**
   * Get metrics snapshot
   */
  getSnapshot() {
    return {
      timestamp: Date.now(),
      system: this.metrics.system,
      application: this.metrics.application,
      business: this.metrics.business,
      recentRequests: this.metrics.requests.slice(-10),
      recentErrors: this.metrics.errors.slice(-10)
    };
  }

  /**
   * Get statistics for time range
   */
  getStats(range = '1h') {
    const now = Date.now();
    const ranges = {
      '5m': 5 * 60 * 1000,
      '15m': 15 * 60 * 1000,
      '1h': 60 * 60 * 1000,
      '24h': 24 * 60 * 60 * 1000
    };

    const timeRange = ranges[range] || ranges['1h'];
    const cutoff = now - timeRange;

    // Filter requests in range
    const requests = this.metrics.requests.filter(r => r.timestamp >= cutoff);
    const errors = this.metrics.errors.filter(e => e.timestamp >= cutoff);

    // Calculate stats
    const responseTimes = requests.map(r => r.responseTime).filter(t => t);
    const avgResponseTime = responseTimes.length > 0
      ? responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length
      : 0;

    return {
      timeRange: range,
      requests: {
        total: requests.length,
        rps: requests.length / (timeRange / 1000),
        avgResponseTime: avgResponseTime.toFixed(2)
      },
      errors: {
        total: errors.length,
        rate: ((errors.length / requests.length) * 100).toFixed(2) || 0
      },
      system: this.metrics.system,
      application: this.metrics.application
    };
  }

  /**
   * Clear old data
   */
  cleanup(maxAge = 24 * 60 * 60 * 1000) {
    const cutoff = Date.now() - maxAge;

    this.metrics.requests = this.metrics.requests.filter(r => r.timestamp >= cutoff);
    this.metrics.errors = this.metrics.errors.filter(e => e.timestamp >= cutoff);

    // Clear old business metric values
    Object.keys(this.metrics.business).forEach(name => {
      const metric = this.metrics.business[name];
      metric.values = metric.values.filter(v => v.timestamp >= cutoff);
    });
  }
}

module.exports = MetricsCollector;
