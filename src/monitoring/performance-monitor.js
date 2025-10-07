/**
 * Comprehensive Performance Monitoring System
 * Tracks processing times, resource usage, bottlenecks, and system health
 * across the 15-layer neural processing pipeline
 */

const EventEmitter = require('events');
const { performance } = require('perf_hooks');
const os = require('os');
const v8 = require('v8');

const layerConfig = require('../../config/monitoring/layer-performance.config');
const monitoringConfig = require('../../config/monitoring.config');

class PerformanceMonitor extends EventEmitter {
  constructor(options = {}) {
    super();

    this.config = {
      ...monitoringConfig,
      layers: layerConfig.layers,
      ...options
    };

    // Metric storage with 90-day retention
    this.metrics = {
      layers: new Map(), // Per-layer metrics
      api: new Map(),    // API endpoint metrics
      database: new Map(), // Database query metrics
      system: new Map(),   // System resource metrics
      bottlenecks: new Map() // Identified bottlenecks
    };

    // Performance baselines for anomaly detection
    this.baselines = {
      layers: new Map(),
      api: new Map(),
      system: {}
    };

    // Real-time tracking
    this.activeRequests = new Map();
    this.activeProcessing = new Map();

    // Aggregation windows (1min, 5min, 15min, 1hr, 24hr)
    this.aggregationWindows = [60, 300, 900, 3600, 86400];

    // Alert state management
    this.alertState = new Map();
    this.alertCooldowns = new Map();

    // Statistics
    this.stats = {
      metricsCollected: 0,
      alertsTriggered: 0,
      anomaliesDetected: 0,
      bottlenecksFound: 0,
      uptime: Date.now()
    };

    // Initialize components
    this._initializeBaselines();
    this._startBackgroundTasks();
  }

  /**
   * Initialize performance baselines from historical data
   */
  _initializeBaselines() {
    // Layer baselines from config
    for (const [layerId, layerConfig] of Object.entries(this.config.layers)) {
      this.baselines.layers.set(layerId, {
        latency_p50: layerConfig.thresholds.latency_p95 * 0.5,
        latency_p95: layerConfig.thresholds.latency_p95,
        latency_p99: layerConfig.thresholds.latency_p95 * 1.5,
        error_rate: 0.01,
        throughput: layerConfig.thresholds.throughput_min || 10,
        memory_usage: layerConfig.thresholds.max_memory || 100 * 1024 * 1024,
        samples: 0
      });
    }

    // System baselines
    this.baselines.system = {
      cpu_usage: 30,
      memory_usage: 50,
      heap_used: 100 * 1024 * 1024,
      response_time: 200,
      requests_per_sec: 10
    };
  }

  /**
   * Start background monitoring tasks
   */
  _startBackgroundTasks() {
    // System metrics collection (every 10 seconds)
    this.systemMetricsInterval = setInterval(() => {
      this._collectSystemMetrics();
    }, 10000);

    // Aggregate metrics calculation (every minute)
    this.aggregationInterval = setInterval(() => {
      this._calculateAggregates();
    }, 60000);

    // Bottleneck detection (every 30 seconds)
    this.bottleneckInterval = setInterval(() => {
      this._detectBottlenecks();
    }, 30000);

    // Cleanup old metrics (every hour)
    this.cleanupInterval = setInterval(() => {
      this._cleanupOldMetrics();
    }, 3600000);

    // Alert evaluation (every 30 seconds)
    this.alertInterval = setInterval(() => {
      this._evaluateAlerts();
    }, 30000);
  }

  /**
   * Track layer processing metrics
   */
  trackLayerProcessing(layerId, documentId, metrics) {
    const timestamp = Date.now();
    const record = {
      timestamp,
      documentId,
      layerId,
      ...metrics,
      // Calculate derived metrics
      efficiency: this._calculateEfficiency(layerId, metrics),
      deviation: this._calculateDeviation(layerId, metrics)
    };

    // Store in time-series
    if (!this.metrics.layers.has(layerId)) {
      this.metrics.layers.set(layerId, []);
    }
    this.metrics.layers.get(layerId).push(record);

    // Update baseline
    this._updateBaseline('layers', layerId, metrics);

    // Emit event for real-time monitoring
    this.emit('layer:processed', record);

    this.stats.metricsCollected++;

    return record;
  }

  /**
   * Track API endpoint performance
   */
  trackApiRequest(endpoint, method, statusCode, latency, metadata = {}) {
    const timestamp = Date.now();
    const record = {
      timestamp,
      endpoint,
      method,
      statusCode,
      latency,
      success: statusCode >= 200 && statusCode < 300,
      ...metadata
    };

    const key = `${method}:${endpoint}`;
    if (!this.metrics.api.has(key)) {
      this.metrics.api.set(key, []);
    }
    this.metrics.api.get(key).push(record);

    // Emit event
    this.emit('api:request', record);

    // Check for slow requests
    if (latency > this.config.alerts.thresholds.responseTime.high) {
      this._triggerAlert('high_latency', 'critical', {
        endpoint,
        latency,
        threshold: this.config.alerts.thresholds.responseTime.high
      });
    }

    this.stats.metricsCollected++;

    return record;
  }

  /**
   * Track database query performance
   */
  trackDatabaseQuery(database, queryType, latency, metadata = {}) {
    const timestamp = Date.now();
    const record = {
      timestamp,
      database,
      queryType,
      latency,
      ...metadata
    };

    const key = `${database}:${queryType}`;
    if (!this.metrics.database.has(key)) {
      this.metrics.database.set(key, []);
    }
    this.metrics.database.get(key).push(record);

    // Emit event
    this.emit('database:query', record);

    this.stats.metricsCollected++;

    return record;
  }

  /**
   * Start tracking request/processing
   */
  startTracking(type, id, metadata = {}) {
    const tracker = {
      id,
      type,
      startTime: performance.now(),
      startTimestamp: Date.now(),
      metadata
    };

    if (type === 'request') {
      this.activeRequests.set(id, tracker);
    } else if (type === 'processing') {
      this.activeProcessing.set(id, tracker);
    }

    return tracker;
  }

  /**
   * End tracking and record metrics
   */
  endTracking(type, id, result = {}) {
    const map = type === 'request' ? this.activeRequests : this.activeProcessing;
    const tracker = map.get(id);

    if (!tracker) {
      return null;
    }

    const duration = performance.now() - tracker.startTime;
    const record = {
      ...tracker,
      duration,
      endTime: performance.now(),
      endTimestamp: Date.now(),
      result
    };

    map.delete(id);

    // Record based on type
    if (type === 'request' && result.endpoint) {
      this.trackApiRequest(
        result.endpoint,
        result.method || 'GET',
        result.statusCode || 200,
        duration,
        tracker.metadata
      );
    } else if (type === 'processing' && result.layerId) {
      this.trackLayerProcessing(
        result.layerId,
        id,
        { latency: duration, ...result }
      );
    }

    return record;
  }

  /**
   * Collect system resource metrics
   */
  _collectSystemMetrics() {
    const metrics = {
      timestamp: Date.now(),
      cpu: {
        usage: process.cpuUsage(),
        loadAvg: os.loadavg(),
        cores: os.cpus().length
      },
      memory: {
        total: os.totalmem(),
        free: os.freemem(),
        used: os.totalmem() - os.freemem(),
        usagePercent: ((os.totalmem() - os.freemem()) / os.totalmem()) * 100,
        process: process.memoryUsage(),
        heap: v8.getHeapStatistics()
      },
      eventLoop: {
        delay: this._measureEventLoopDelay()
      },
      active: {
        requests: this.activeRequests.size,
        processing: this.activeProcessing.size
      }
    };

    if (!this.metrics.system.has('resource_usage')) {
      this.metrics.system.set('resource_usage', []);
    }
    this.metrics.system.get('resource_usage').push(metrics);

    // Emit event
    this.emit('system:metrics', metrics);

    // Check thresholds
    if (metrics.memory.usagePercent > this.config.alerts.thresholds.memory.high) {
      this._triggerAlert('high_memory', 'critical', metrics.memory);
    }

    return metrics;
  }

  /**
   * Measure event loop delay
   */
  _measureEventLoopDelay() {
    const start = performance.now();
    setImmediate(() => {
      const delay = performance.now() - start;
      this.emit('eventloop:delay', delay);
    });
    return 0; // Will be updated asynchronously
  }

  /**
   * Calculate aggregated metrics
   */
  _calculateAggregates() {
    const aggregates = {
      timestamp: Date.now(),
      layers: {},
      api: {},
      system: {}
    };

    // Aggregate layer metrics
    for (const [layerId, records] of this.metrics.layers.entries()) {
      const recent = this._getRecentRecords(records, 60000); // Last minute
      if (recent.length === 0) continue;

      aggregates.layers[layerId] = {
        count: recent.length,
        latency: this._calculatePercentiles(recent.map(r => r.latency)),
        error_rate: recent.filter(r => r.error).length / recent.length,
        throughput: (recent.length / 60) * 60, // per minute
        avg_memory: this._average(recent.map(r => r.memory_usage || 0))
      };
    }

    // Aggregate API metrics
    for (const [endpoint, records] of this.metrics.api.entries()) {
      const recent = this._getRecentRecords(records, 60000);
      if (recent.length === 0) continue;

      aggregates.api[endpoint] = {
        count: recent.length,
        latency: this._calculatePercentiles(recent.map(r => r.latency)),
        success_rate: recent.filter(r => r.success).length / recent.length,
        requests_per_min: recent.length
      };
    }

    // System aggregates
    const systemRecords = this.metrics.system.get('resource_usage') || [];
    const recentSystem = this._getRecentRecords(systemRecords, 60000);
    if (recentSystem.length > 0) {
      aggregates.system = {
        cpu_avg: this._average(recentSystem.map(r => r.cpu.loadAvg[0])),
        memory_avg: this._average(recentSystem.map(r => r.memory.usagePercent)),
        heap_avg: this._average(recentSystem.map(r => r.memory.heap.used_heap_size)),
        active_requests_avg: this._average(recentSystem.map(r => r.active.requests)),
        active_processing_avg: this._average(recentSystem.map(r => r.active.processing))
      };
    }

    this.emit('aggregates:calculated', aggregates);

    return aggregates;
  }

  /**
   * Detect performance bottlenecks
   */
  _detectBottlenecks() {
    const bottlenecks = [];

    // Analyze layer performance
    for (const [layerId, baseline] of this.baselines.layers.entries()) {
      const records = this.metrics.layers.get(layerId);
      if (!records || records.length === 0) continue;

      const recent = this._getRecentRecords(records, 300000); // Last 5 minutes
      if (recent.length < 5) continue; // Need sufficient samples

      const currentP95 = this._percentile(recent.map(r => r.latency), 95);
      const latencyRatio = currentP95 / baseline.latency_p95;

      // Bottleneck detected if current latency is 2x baseline
      if (latencyRatio >= this.config.layers?.bottleneck?.thresholds?.latency_ratio || 2.0) {
        const bottleneck = {
          type: 'layer',
          id: layerId,
          severity: latencyRatio >= 3.0 ? 'critical' : 'warning',
          metrics: {
            current_p95: currentP95,
            baseline_p95: baseline.latency_p95,
            ratio: latencyRatio,
            samples: recent.length
          },
          recommendation: this._generateRecommendation('latency', layerId, currentP95)
        };

        bottlenecks.push(bottleneck);
        this.stats.bottlenecksFound++;
      }
    }

    // Store bottlenecks
    const timestamp = Date.now();
    if (!this.metrics.bottlenecks.has(timestamp)) {
      this.metrics.bottlenecks.set(timestamp, bottlenecks);
    }

    // Emit events for each bottleneck
    bottlenecks.forEach(bottleneck => {
      this.emit('bottleneck:detected', bottleneck);

      // Trigger alert
      this._triggerAlert('bottleneck', bottleneck.severity, bottleneck);
    });

    return bottlenecks;
  }

  /**
   * Generate optimization recommendations
   */
  _generateRecommendation(issueType, layerId, value) {
    const recommendations = {
      latency: {
        layer10_embeddings: 'Consider batch processing or GPU acceleration for embeddings',
        layer09_graph_construction: 'Optimize Neo4j batch writes or increase connection pool',
        layer03_text_extraction: 'Implement streaming processing for large documents',
        layer12_pathway_formation: 'Enable pathway caching or reduce pathway complexity'
      },
      memory: {
        layer10_embeddings: 'Reduce batch size or implement gradient checkpointing',
        layer09_graph_construction: 'Enable graph transaction batching',
        default: 'Monitor memory leaks or increase available memory'
      },
      error_rate: {
        default: 'Review error logs and implement retry logic'
      }
    };

    return recommendations[issueType]?.[layerId] ||
           recommendations[issueType]?.default ||
           'Review layer configuration and resource allocation';
  }

  /**
   * Evaluate alert conditions
   */
  _evaluateAlerts() {
    const now = Date.now();

    // Check layer thresholds
    for (const [layerId, layerConfig] of Object.entries(this.config.layers)) {
      const records = this.metrics.layers.get(layerId);
      if (!records || records.length === 0) continue;

      const recent = this._getRecentRecords(records, 60000);
      if (recent.length === 0) continue;

      // Check each alert condition
      for (const [alertName, alertConfig] of Object.entries(layerConfig.alerts || {})) {
        const shouldAlert = this._checkAlertCondition(alertName, alertConfig, recent);

        if (shouldAlert) {
          this._triggerAlert(
            `${layerId}:${alertName}`,
            alertConfig.severity,
            { layerId, alertName, records: recent }
          );
        }
      }
    }
  }

  /**
   * Check if alert condition is met
   */
  _checkAlertCondition(alertName, alertConfig, records) {
    const threshold = alertConfig.threshold;

    switch (alertName) {
      case 'high_latency':
        const p95 = this._percentile(records.map(r => r.latency), 95);
        return p95 > threshold;

      case 'error_spike':
        const errorRate = records.filter(r => r.error).length / records.length;
        return errorRate > threshold;

      case 'low_throughput':
        const throughput = (records.length / 60) * 60; // per minute
        return throughput < threshold;

      case 'memory_spike':
        const avgMemory = this._average(records.map(r => r.memory_usage || 0));
        return avgMemory > threshold;

      default:
        return false;
    }
  }

  /**
   * Trigger alert with cooldown logic
   */
  _triggerAlert(alertId, severity, data) {
    const now = Date.now();
    const cooldownKey = `${alertId}:${severity}`;

    // Check cooldown
    const lastAlert = this.alertCooldowns.get(cooldownKey);
    const cooldownPeriod = this.config.alerts.cooldowns[severity] || 0;

    if (lastAlert && (now - lastAlert) < cooldownPeriod) {
      return; // Still in cooldown
    }

    // Record alert
    const alert = {
      id: alertId,
      severity,
      timestamp: now,
      data
    };

    this.alertState.set(alertId, alert);
    this.alertCooldowns.set(cooldownKey, now);
    this.stats.alertsTriggered++;

    // Emit alert event
    this.emit('alert:triggered', alert);

    return alert;
  }

  /**
   * Calculate efficiency score
   */
  _calculateEfficiency(layerId, metrics) {
    const baseline = this.baselines.layers.get(layerId);
    if (!baseline) return 1.0;

    const latencyScore = baseline.latency_p95 / (metrics.latency || baseline.latency_p95);
    const memoryScore = baseline.memory_usage / (metrics.memory_usage || baseline.memory_usage);

    return Math.min(1.0, (latencyScore + memoryScore) / 2);
  }

  /**
   * Calculate deviation from baseline
   */
  _calculateDeviation(layerId, metrics) {
    const baseline = this.baselines.layers.get(layerId);
    if (!baseline) return 0;

    const latencyDev = Math.abs(metrics.latency - baseline.latency_p50) / baseline.latency_p50;

    return latencyDev;
  }

  /**
   * Update baseline with new metrics
   */
  _updateBaseline(type, id, metrics) {
    if (type === 'layers') {
      const baseline = this.baselines.layers.get(id);
      if (!baseline) return;

      // Exponential moving average
      const alpha = 0.1; // Smoothing factor
      baseline.latency_p50 = baseline.latency_p50 * (1 - alpha) + (metrics.latency || 0) * alpha;
      baseline.memory_usage = baseline.memory_usage * (1 - alpha) + (metrics.memory_usage || 0) * alpha;
      baseline.samples++;
    }
  }

  /**
   * Get recent records within time window
   */
  _getRecentRecords(records, windowMs) {
    const cutoff = Date.now() - windowMs;
    return records.filter(r => r.timestamp >= cutoff);
  }

  /**
   * Calculate percentiles
   */
  _calculatePercentiles(values) {
    if (values.length === 0) return { p50: 0, p75: 0, p90: 0, p95: 0, p99: 0 };

    return {
      p50: this._percentile(values, 50),
      p75: this._percentile(values, 75),
      p90: this._percentile(values, 90),
      p95: this._percentile(values, 95),
      p99: this._percentile(values, 99)
    };
  }

  /**
   * Calculate percentile value
   */
  _percentile(values, percentile) {
    if (values.length === 0) return 0;

    const sorted = [...values].sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    return sorted[Math.max(0, index)];
  }

  /**
   * Calculate average
   */
  _average(values) {
    if (values.length === 0) return 0;
    return values.reduce((sum, val) => sum + val, 0) / values.length;
  }

  /**
   * Clean up old metrics (90-day retention)
   */
  _cleanupOldMetrics() {
    const retentionPeriod = 90 * 24 * 60 * 60 * 1000; // 90 days
    const cutoff = Date.now() - retentionPeriod;

    let removed = 0;

    // Clean layer metrics
    for (const [layerId, records] of this.metrics.layers.entries()) {
      const filtered = records.filter(r => r.timestamp >= cutoff);
      removed += records.length - filtered.length;
      this.metrics.layers.set(layerId, filtered);
    }

    // Clean API metrics
    for (const [endpoint, records] of this.metrics.api.entries()) {
      const filtered = records.filter(r => r.timestamp >= cutoff);
      removed += records.length - filtered.length;
      this.metrics.api.set(endpoint, filtered);
    }

    // Clean database metrics
    for (const [key, records] of this.metrics.database.entries()) {
      const filtered = records.filter(r => r.timestamp >= cutoff);
      removed += records.length - filtered.length;
      this.metrics.database.set(key, filtered);
    }

    // Clean system metrics
    for (const [key, records] of this.metrics.system.entries()) {
      const filtered = records.filter(r => r.timestamp >= cutoff);
      removed += records.length - filtered.length;
      this.metrics.system.set(key, filtered);
    }

    this.emit('cleanup:completed', { removed, cutoff });
  }

  /**
   * Get current performance snapshot
   */
  getSnapshot() {
    const aggregates = this._calculateAggregates();
    const bottlenecks = Array.from(this.metrics.bottlenecks.values()).flat().slice(-10);
    const recentAlerts = Array.from(this.alertState.values()).slice(-20);

    return {
      timestamp: Date.now(),
      uptime: Date.now() - this.stats.uptime,
      stats: this.stats,
      aggregates,
      bottlenecks,
      alerts: recentAlerts,
      active: {
        requests: this.activeRequests.size,
        processing: this.activeProcessing.size
      },
      health: this._calculateHealthScore()
    };
  }

  /**
   * Calculate overall system health score
   */
  _calculateHealthScore() {
    const recentSystem = this._getRecentRecords(
      this.metrics.system.get('resource_usage') || [],
      300000
    );

    if (recentSystem.length === 0) {
      return { score: 100, status: 'healthy' };
    }

    const latest = recentSystem[recentSystem.length - 1];
    let score = 100;

    // Deduct for high resource usage
    if (latest.memory.usagePercent > 90) score -= 30;
    else if (latest.memory.usagePercent > 80) score -= 15;

    if (latest.cpu.loadAvg[0] / latest.cpu.cores > 0.9) score -= 20;
    else if (latest.cpu.loadAvg[0] / latest.cpu.cores > 0.7) score -= 10;

    // Deduct for active alerts
    const criticalAlerts = Array.from(this.alertState.values())
      .filter(a => a.severity === 'critical').length;
    score -= criticalAlerts * 10;

    // Deduct for bottlenecks
    const recentBottlenecks = Array.from(this.metrics.bottlenecks.values())
      .flat()
      .filter(b => Date.now() - b.timestamp < 300000).length;
    score -= recentBottlenecks * 5;

    score = Math.max(0, Math.min(100, score));

    let status;
    if (score >= 90) status = 'healthy';
    else if (score >= 70) status = 'degraded';
    else if (score >= 50) status = 'warning';
    else status = 'critical';

    return { score, status };
  }

  /**
   * Get insights and recommendations
   */
  getInsights(timeWindow = 3600000) {
    const insights = {
      timestamp: Date.now(),
      timeWindow,
      recommendations: [],
      trends: {},
      anomalies: []
    };

    // Analyze layer trends
    for (const [layerId, records] of this.metrics.layers.entries()) {
      const recent = this._getRecentRecords(records, timeWindow);
      if (recent.length < 10) continue;

      const trend = this._analyzeTrend(recent.map(r => r.latency));
      if (Math.abs(trend) > 0.1) {
        insights.trends[layerId] = {
          metric: 'latency',
          direction: trend > 0 ? 'increasing' : 'decreasing',
          magnitude: Math.abs(trend)
        };

        if (trend > 0.2) {
          insights.recommendations.push({
            target: layerId,
            issue: 'increasing_latency',
            recommendation: this._generateRecommendation('latency', layerId, 0),
            priority: 'high'
          });
        }
      }
    }

    return insights;
  }

  /**
   * Analyze trend (simple linear regression)
   */
  _analyzeTrend(values) {
    if (values.length < 2) return 0;

    const n = values.length;
    const indices = Array.from({ length: n }, (_, i) => i);

    const sumX = indices.reduce((a, b) => a + b, 0);
    const sumY = values.reduce((a, b) => a + b, 0);
    const sumXY = indices.reduce((sum, x, i) => sum + x * values[i], 0);
    const sumX2 = indices.reduce((sum, x) => sum + x * x, 0);

    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);

    // Normalize by average value
    const avgValue = sumY / n;
    return avgValue > 0 ? slope / avgValue : 0;
  }

  /**
   * Shutdown monitoring
   */
  shutdown() {
    clearInterval(this.systemMetricsInterval);
    clearInterval(this.aggregationInterval);
    clearInterval(this.bottleneckInterval);
    clearInterval(this.cleanupInterval);
    clearInterval(this.alertInterval);

    this.emit('shutdown');
  }

  /**
   * Export metrics for external systems
   */
  exportMetrics(format = 'json') {
    const snapshot = this.getSnapshot();

    if (format === 'prometheus') {
      return this._formatPrometheus(snapshot);
    } else if (format === 'json') {
      return snapshot;
    }

    return snapshot;
  }

  /**
   * Format metrics for Prometheus
   */
  _formatPrometheus(snapshot) {
    let output = '';

    // System metrics
    output += `# HELP synapse_memory_usage_percent Memory usage percentage\n`;
    output += `# TYPE synapse_memory_usage_percent gauge\n`;
    output += `synapse_memory_usage_percent ${snapshot.aggregates.system?.memory_avg || 0}\n\n`;

    // Layer metrics
    for (const [layerId, metrics] of Object.entries(snapshot.aggregates.layers || {})) {
      output += `# HELP synapse_layer_latency_p95 Layer processing latency P95\n`;
      output += `# TYPE synapse_layer_latency_p95 gauge\n`;
      output += `synapse_layer_latency_p95{layer="${layerId}"} ${metrics.latency.p95}\n\n`;

      output += `# HELP synapse_layer_throughput Layer throughput per minute\n`;
      output += `# TYPE synapse_layer_throughput gauge\n`;
      output += `synapse_layer_throughput{layer="${layerId}"} ${metrics.throughput}\n\n`;
    }

    // Health score
    output += `# HELP synapse_health_score Overall system health score\n`;
    output += `# TYPE synapse_health_score gauge\n`;
    output += `synapse_health_score ${snapshot.health.score}\n\n`;

    return output;
  }
}

module.exports = PerformanceMonitor;
