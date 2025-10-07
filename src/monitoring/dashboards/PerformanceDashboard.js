/**
 * Performance Dashboard - Real-time visualization of system metrics
 *
 * Features:
 * - Real-time metrics display
 * - Historical trend charts
 * - Alert notifications
 * - Bottleneck identification
 */

const EventEmitter = require('events');

class PerformanceDashboard extends EventEmitter {
  constructor(metricsCollector, options = {}) {
    super();

    this.metricsCollector = metricsCollector;
    this.options = {
      updateInterval: options.updateInterval || 1000, // 1 second
      historySize: options.historySize || 100,
      ...options
    };

    this.history = {
      api: [],
      neural: [],
      websocket: [],
      database: [],
      system: []
    };

    this.isRunning = false;
    this.updateTimer = null;
  }

  /**
   * Start dashboard updates
   */
  start() {
    if (this.isRunning) {
      return;
    }

    this.isRunning = true;
    this.updateTimer = setInterval(() => {
      this.update();
    }, this.options.updateInterval);

    console.log('[PerformanceDashboard] Started');
  }

  /**
   * Stop dashboard updates
   */
  stop() {
    if (!this.isRunning) {
      return;
    }

    this.isRunning = false;
    if (this.updateTimer) {
      clearInterval(this.updateTimer);
      this.updateTimer = null;
    }

    console.log('[PerformanceDashboard] Stopped');
  }

  /**
   * Update dashboard data
   */
  update() {
    const data = this.metricsCollector.getDashboardData();

    // Update history
    this.updateHistory(data);

    // Emit update event
    this.emit('dashboard:update', this.getDashboardState());
  }

  /**
   * Update historical data
   */
  updateHistory(data) {
    const timestamp = Date.now();

    // Update category histories
    if (data.summary.categories) {
      for (const [category, stats] of Object.entries(data.summary.categories)) {
        if (!this.history[category]) {
          this.history[category] = [];
        }

        this.history[category].push({
          timestamp,
          ...stats
        });

        // Keep only recent history
        if (this.history[category].length > this.options.historySize) {
          this.history[category].shift();
        }
      }
    }

    // Update system history
    if (data.summary.system) {
      this.history.system.push({
        timestamp,
        ...data.summary.system
      });

      if (this.history.system.length > this.options.historySize) {
        this.history.system.shift();
      }
    }
  }

  /**
   * Get current dashboard state
   */
  getDashboardState() {
    const data = this.metricsCollector.getDashboardData();

    return {
      timestamp: Date.now(),
      current: data,
      history: this.history,
      trends: this.calculateTrends(),
      bottlenecks: this.identifyBottlenecks(data)
    };
  }

  /**
   * Calculate performance trends
   */
  calculateTrends() {
    const trends = {};

    for (const [category, history] of Object.entries(this.history)) {
      if (history.length < 2) {
        continue;
      }

      const recent = history.slice(-10);
      const older = history.slice(-20, -10);

      if (older.length === 0) {
        continue;
      }

      const recentAvg = this.calculateAverage(recent, 'avg');
      const olderAvg = this.calculateAverage(older, 'avg');

      if (olderAvg > 0) {
        const change = ((recentAvg - olderAvg) / olderAvg) * 100;
        trends[category] = {
          direction: change > 5 ? 'up' : (change < -5 ? 'down' : 'stable'),
          change: change.toFixed(2),
          current: recentAvg,
          previous: olderAvg
        };
      }
    }

    return trends;
  }

  /**
   * Calculate average of a field across data points
   */
  calculateAverage(data, field) {
    if (data.length === 0) {
      return 0;
    }

    const sum = data.reduce((acc, item) => acc + (item[field] || 0), 0);
    return sum / data.length;
  }

  /**
   * Identify performance bottlenecks
   */
  identifyBottlenecks(data) {
    const bottlenecks = [];
    const thresholds = data.thresholds;

    // Check each category
    if (data.summary.categories) {
      for (const [category, stats] of Object.entries(data.summary.categories)) {
        let threshold = null;
        let metric = null;

        switch (category) {
          case 'api':
            threshold = thresholds.apiResponseTime;
            metric = stats.p95;
            break;
          case 'neural':
            threshold = thresholds.neuralProcessingTime;
            metric = stats.p95;
            break;
          case 'websocket':
            threshold = thresholds.websocketLatency;
            metric = stats.p95;
            break;
        }

        if (threshold && metric && metric > threshold) {
          bottlenecks.push({
            category,
            type: 'latency',
            severity: metric > threshold * 1.5 ? 'critical' : 'warning',
            metric: metric.toFixed(2),
            threshold,
            message: `${category} P95 latency: ${metric.toFixed(2)}ms (threshold: ${threshold}ms)`
          });
        }
      }
    }

    // Check system resources
    if (data.summary.system) {
      const { memory, cpu } = data.summary.system;

      if (memory && memory.heapUsed > thresholds.memoryUsage) {
        bottlenecks.push({
          category: 'system',
          type: 'memory',
          severity: memory.heapUsed > thresholds.memoryUsage * 1.5 ? 'critical' : 'warning',
          metric: (memory.heapUsed / 1024 / 1024).toFixed(2),
          threshold: thresholds.memoryUsage / 1024 / 1024,
          message: `High memory usage: ${(memory.heapUsed / 1024 / 1024).toFixed(2)}MB`
        });
      }

      if (cpu && cpu.percent > thresholds.cpuUsage) {
        bottlenecks.push({
          category: 'system',
          type: 'cpu',
          severity: cpu.percent > thresholds.cpuUsage * 1.2 ? 'critical' : 'warning',
          metric: cpu.percent.toFixed(2),
          threshold: thresholds.cpuUsage,
          message: `High CPU usage: ${cpu.percent.toFixed(2)}%`
        });
      }
    }

    // Sort by severity
    bottlenecks.sort((a, b) => {
      const severityOrder = { critical: 0, warning: 1 };
      return severityOrder[a.severity] - severityOrder[b.severity];
    });

    return bottlenecks;
  }

  /**
   * Get formatted dashboard output for console
   */
  getFormattedOutput() {
    const state = this.getDashboardState();
    const { current, trends, bottlenecks } = state;

    let output = '\n';
    output += '═══════════════════════════════════════════════════════════\n';
    output += '           SYNAPSE PERFORMANCE DASHBOARD\n';
    output += '═══════════════════════════════════════════════════════════\n\n';

    // System Status
    output += `Status: ${this.getStatusEmoji(current.status.status)} ${current.status.status.toUpperCase()}\n`;
    output += `Time: ${new Date().toLocaleString()}\n\n`;

    // Performance Metrics
    if (current.summary.categories) {
      output += '─────────────────────────────────────────────────────────\n';
      output += 'PERFORMANCE METRICS\n';
      output += '─────────────────────────────────────────────────────────\n\n';

      for (const [category, stats] of Object.entries(current.summary.categories)) {
        const trend = trends[category];
        const trendIcon = trend ? this.getTrendIcon(trend.direction) : '';

        output += `${category.toUpperCase()} ${trendIcon}\n`;
        output += `  Count: ${stats.count}\n`;
        output += `  Avg:   ${stats.avg.toFixed(2)}ms\n`;
        output += `  P50:   ${stats.p50.toFixed(2)}ms\n`;
        output += `  P95:   ${stats.p95.toFixed(2)}ms ${this.getThresholdIndicator(category, stats.p95, current.thresholds)}\n`;
        output += `  P99:   ${stats.p99.toFixed(2)}ms\n`;
        output += `  Min:   ${stats.min.toFixed(2)}ms\n`;
        output += `  Max:   ${stats.max.toFixed(2)}ms\n\n`;
      }
    }

    // System Resources
    if (current.summary.system) {
      output += '─────────────────────────────────────────────────────────\n';
      output += 'SYSTEM RESOURCES\n';
      output += '─────────────────────────────────────────────────────────\n\n';

      const { memory, cpu } = current.summary.system;

      if (memory) {
        output += `Memory:\n`;
        output += `  Heap Used:  ${(memory.heapUsed / 1024 / 1024).toFixed(2)}MB ${this.getMemoryIndicator(memory.heapUsed, current.thresholds.memoryUsage)}\n`;
        output += `  Heap Total: ${(memory.heapTotal / 1024 / 1024).toFixed(2)}MB\n`;
        output += `  RSS:        ${(memory.rss / 1024 / 1024).toFixed(2)}MB\n\n`;
      }

      if (cpu) {
        output += `CPU:\n`;
        output += `  Usage: ${cpu.percent.toFixed(2)}% ${this.getCpuIndicator(cpu.percent, current.thresholds.cpuUsage)}\n\n`;
      }
    }

    // Bottlenecks
    if (bottlenecks.length > 0) {
      output += '─────────────────────────────────────────────────────────\n';
      output += 'BOTTLENECKS DETECTED\n';
      output += '─────────────────────────────────────────────────────────\n\n';

      for (const bottleneck of bottlenecks) {
        output += `${this.getSeverityIcon(bottleneck.severity)} ${bottleneck.message}\n`;
      }
      output += '\n';
    }

    // Status Issues
    if (current.status.issues && current.status.issues.length > 0) {
      output += '─────────────────────────────────────────────────────────\n';
      output += 'ACTIVE ISSUES\n';
      output += '─────────────────────────────────────────────────────────\n\n';

      for (const issue of current.status.issues) {
        output += `• ${issue.message}\n`;
      }
      output += '\n';
    }

    output += '═══════════════════════════════════════════════════════════\n';

    return output;
  }

  getStatusEmoji(status) {
    const emojis = {
      healthy: '✅',
      degraded: '⚠️',
      critical: '🚨'
    };
    return emojis[status] || '❓';
  }

  getTrendIcon(direction) {
    const icons = {
      up: '📈',
      down: '📉',
      stable: '➡️'
    };
    return icons[direction] || '';
  }

  getSeverityIcon(severity) {
    const icons = {
      critical: '🚨',
      warning: '⚠️',
      info: 'ℹ️'
    };
    return icons[severity] || '';
  }

  getThresholdIndicator(category, value, thresholds) {
    let threshold = null;

    switch (category) {
      case 'api':
        threshold = thresholds.apiResponseTime;
        break;
      case 'neural':
        threshold = thresholds.neuralProcessingTime;
        break;
      case 'websocket':
        threshold = thresholds.websocketLatency;
        break;
    }

    if (threshold && value > threshold) {
      return value > threshold * 1.5 ? '🚨' : '⚠️';
    }
    return '✅';
  }

  getMemoryIndicator(used, threshold) {
    if (used > threshold * 1.5) {
      return '🚨';
    } else if (used > threshold) {
      return '⚠️';
    }
    return '✅';
  }

  getCpuIndicator(percent, threshold) {
    if (percent > threshold * 1.2) {
      return '🚨';
    } else if (percent > threshold) {
      return '⚠️';
    }
    return '✅';
  }
}

module.exports = PerformanceDashboard;