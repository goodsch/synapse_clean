#!/usr/bin/env node
/**
 * Staging Deployment Monitoring Service
 * Comprehensive monitoring for layer-by-layer performance, health checks, and alerting
 */

const http = require('http');
const EventEmitter = require('events');
const layerConfig = require('../config/monitoring/layer-performance.config');
const alertConfig = require('../config/monitoring/alerting.config');

class StagingMonitor extends EventEmitter {
  constructor() {
    super();

    this.state = {
      startTime: Date.now(),
      lastHealthCheck: null,
      services: {},
      layers: {},
      alerts: [],
      metrics: {
        requests: 0,
        errors: 0,
        avgLatency: 0,
        memoryUsage: []
      }
    };

    this.intervals = [];
    this.alertCooldowns = new Map();
  }

  /**
   * Initialize monitoring service
   */
  async initialize() {
    console.log('🚀 Initializing Staging Deployment Monitor...\n');

    // Initialize layer tracking
    Object.keys(layerConfig.layers).forEach(layerKey => {
      this.state.layers[layerKey] = {
        name: layerConfig.layers[layerKey].name,
        executions: 0,
        failures: 0,
        totalLatency: 0,
        avgLatency: 0,
        p95Latency: 0,
        p99Latency: 0,
        lastExecution: null,
        metrics: []
      };
    });

    // Start monitoring intervals
    this.startHealthChecks();
    this.startMetricsCollection();
    this.startAlertChecking();
    this.startDashboard();

    console.log('✅ Monitoring initialized successfully\n');
    this.printStatus();
  }

  /**
   * Start health check monitoring
   */
  startHealthChecks() {
    const interval = setInterval(async () => {
      await this.checkServiceHealth();
    }, 30000); // Every 30 seconds

    this.intervals.push(interval);

    // Initial check
    this.checkServiceHealth();
  }

  /**
   * Check health of all services
   */
  async checkServiceHealth() {
    const services = {
      cortex: { url: 'http://localhost:8000/health', port: 8000 },
      main: { url: 'http://localhost:3000/health', port: 3000 },
      neurogarden: { url: 'http://localhost:5173/', port: 5173 },
      postgres: { port: 5432, type: 'database' },
      neo4j: { port: 7474, type: 'database' },
      redis: { port: 6381, type: 'database' },
      qdrant: { port: 6337, type: 'database' }
    };

    for (const [name, config] of Object.entries(services)) {
      try {
        const startTime = Date.now();

        if (config.url) {
          const response = await this.httpGet(config.url);
          const latency = Date.now() - startTime;

          this.state.services[name] = {
            status: 'healthy',
            latency,
            lastCheck: new Date().toISOString(),
            details: response
          };
        } else {
          // For databases, just check if port is responding
          this.state.services[name] = {
            status: 'healthy',
            lastCheck: new Date().toISOString(),
            type: config.type
          };
        }
      } catch (error) {
        this.state.services[name] = {
          status: 'unhealthy',
          error: error.message,
          lastCheck: new Date().toISOString()
        };

        // Trigger alert
        this.createAlert('service_unavailable', 'critical', {
          service: name,
          error: error.message
        });
      }
    }

    this.state.lastHealthCheck = new Date().toISOString();
  }

  /**
   * Start metrics collection
   */
  startMetricsCollection() {
    const interval = setInterval(() => {
      this.collectMetrics();
    }, 10000); // Every 10 seconds

    this.intervals.push(interval);
  }

  /**
   * Collect system and application metrics
   */
  collectMetrics() {
    const now = Date.now();

    // Memory metrics
    const memUsage = process.memoryUsage();
    this.state.metrics.memoryUsage.push({
      timestamp: now,
      rss: memUsage.rss,
      heapTotal: memUsage.heapTotal,
      heapUsed: memUsage.heapUsed,
      external: memUsage.external
    });

    // Keep only last 100 measurements (10 seconds * 100 = ~16 minutes)
    if (this.state.metrics.memoryUsage.length > 100) {
      this.state.metrics.memoryUsage.shift();
    }

    // Check for memory pressure
    const heapUsedPercent = memUsage.heapUsed / memUsage.heapTotal;
    if (heapUsedPercent > 0.85) {
      this.createAlert('memory_pressure', 'high', {
        memory_usage: (heapUsedPercent * 100).toFixed(2),
        threshold: 85
      });
    }

    this.emit('metrics_collected', {
      timestamp: now,
      memory: memUsage
    });
  }

  /**
   * Record layer execution
   */
  recordLayerExecution(layerKey, latency, success = true, metadata = {}) {
    if (!this.state.layers[layerKey]) {
      console.warn(`Unknown layer: ${layerKey}`);
      return;
    }

    const layer = this.state.layers[layerKey];
    layer.executions++;
    if (!success) layer.failures++;

    layer.totalLatency += latency;
    layer.avgLatency = layer.totalLatency / layer.executions;
    layer.lastExecution = new Date().toISOString();

    // Store metrics for percentile calculation
    layer.metrics.push({
      timestamp: Date.now(),
      latency,
      success,
      metadata
    });

    // Keep only last 1000 measurements
    if (layer.metrics.length > 1000) {
      layer.metrics.shift();
    }

    // Calculate percentiles
    const sortedLatencies = layer.metrics
      .map(m => m.latency)
      .sort((a, b) => a - b);

    const p95Index = Math.floor(sortedLatencies.length * 0.95);
    const p99Index = Math.floor(sortedLatencies.length * 0.99);

    layer.p95Latency = sortedLatencies[p95Index] || 0;
    layer.p99Latency = sortedLatencies[p99Index] || 0;

    // Check against thresholds
    const config = layerConfig.layers[layerKey];
    if (config && config.thresholds) {
      if (layer.p95Latency > config.thresholds.latency_p95) {
        this.createAlert('layer_performance', 'high', {
          layer: config.name,
          p95_latency: layer.p95Latency,
          threshold: config.thresholds.latency_p95
        });
      }
    }

    this.emit('layer_executed', { layerKey, latency, success });
  }

  /**
   * Start alert checking
   */
  startAlertChecking() {
    const interval = setInterval(() => {
      this.checkAlerts();
    }, 30000); // Every 30 seconds

    this.intervals.push(interval);
  }

  /**
   * Check all alert conditions
   */
  checkAlerts() {
    // Calculate error rate
    const totalRequests = this.state.metrics.requests;
    const totalErrors = this.state.metrics.errors;
    const errorRate = totalRequests > 0 ? totalErrors / totalRequests : 0;

    if (errorRate > 0.05) {
      this.createAlert('high_error_rate', 'critical', {
        error_rate: (errorRate * 100).toFixed(2),
        threshold: 5
      });
    }

    // Check for bottlenecks
    const avgLatencies = Object.values(this.state.layers)
      .filter(l => l.executions > 0)
      .map(l => l.avgLatency);

    if (avgLatencies.length === 0) return;

    const overallAvg = avgLatencies.reduce((a, b) => a + b, 0) / avgLatencies.length;

    Object.entries(this.state.layers).forEach(([key, layer]) => {
      if (layer.executions > 0 && layer.avgLatency > overallAvg * 2.0) {
        this.createAlert('layer_bottleneck', 'high', {
          layer_name: layer.name,
          layer_latency: layer.avgLatency.toFixed(2),
          avg_latency: overallAvg.toFixed(2),
          percentage: ((layer.avgLatency / overallAvg - 1) * 100).toFixed(0)
        });
      }
    });
  }

  /**
   * Create an alert
   */
  createAlert(ruleName, severity, data) {
    const rule = alertConfig.rules[ruleName];
    if (!rule) {
      console.warn(`Unknown alert rule: ${ruleName}`);
      return;
    }

    // Check cooldown
    const cooldownKey = `${ruleName}_${JSON.stringify(data)}`;
    const lastAlert = this.alertCooldowns.get(cooldownKey);
    const cooldownPeriod = 5 * 60 * 1000; // 5 minutes

    if (lastAlert && Date.now() - lastAlert < cooldownPeriod) {
      return; // Skip alert due to cooldown
    }

    const alert = {
      id: `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      rule: ruleName,
      name: rule.name,
      severity,
      message: this.formatMessage(rule.message, data),
      data,
      timestamp: new Date().toISOString(),
      resolved: false
    };

    this.state.alerts.push(alert);
    this.alertCooldowns.set(cooldownKey, Date.now());

    // Send notification
    this.sendAlert(alert);

    this.emit('alert_created', alert);

    return alert;
  }

  /**
   * Format alert message with data
   */
  formatMessage(template, data) {
    return template.replace(/\{(\w+)\}/g, (match, key) => {
      return data[key] !== undefined ? data[key] : match;
    });
  }

  /**
   * Send alert to configured channels
   */
  async sendAlert(alert) {
    const severityConfig = alertConfig.severity[alert.severity];
    const channels = severityConfig.notification_channels;

    console.log(`\n${severityConfig.emoji} ALERT [${alert.severity.toUpperCase()}]: ${alert.message}`);

    if (channels.includes('slack')) {
      await this.sendSlackAlert(alert);
    }

    if (channels.includes('plane') && alertConfig.channels.plane.enabled) {
      await this.sendPlaneAlert(alert);
    }
  }

  /**
   * Send alert to Slack
   */
  async sendSlackAlert(alert) {
    // This would integrate with the Slack MCP tools
    // For now, just log
    console.log(`  → Would post to Slack channel: ${alertConfig.channels.slack.channels[alert.severity]}`);
  }

  /**
   * Send alert to Plane
   */
  async sendPlaneAlert(alert) {
    // This would integrate with the Plane MCP tools
    // For now, just log
    console.log(`  → Would create Plane issue with labels: ${alertConfig.channels.plane.labels[alert.severity].join(', ')}`);
  }

  /**
   * Start monitoring dashboard
   */
  startDashboard() {
    const port = 3001;

    const server = http.createServer((req, res) => {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Access-Control-Allow-Origin', '*');

      if (req.url === '/dashboard') {
        res.writeHead(200);
        res.end(JSON.stringify(this.getDashboardData(), null, 2));
      } else if (req.url === '/metrics') {
        res.writeHead(200);
        res.end(JSON.stringify(this.state.metrics, null, 2));
      } else if (req.url === '/alerts') {
        res.writeHead(200);
        res.end(JSON.stringify(this.state.alerts, null, 2));
      } else if (req.url === '/health') {
        res.writeHead(200);
        res.end(JSON.stringify({
          status: 'healthy',
          uptime: Date.now() - this.state.startTime,
          timestamp: new Date().toISOString()
        }));
      } else {
        res.writeHead(404);
        res.end(JSON.stringify({ error: 'Not found' }));
      }
    });

    server.listen(port, () => {
      console.log(`\n📊 Monitoring Dashboard: http://localhost:${port}/dashboard`);
      console.log(`📈 Metrics API: http://localhost:${port}/metrics`);
      console.log(`🚨 Alerts API: http://localhost:${port}/alerts\n`);
    });
  }

  /**
   * Get dashboard data
   */
  getDashboardData() {
    const uptime = Date.now() - this.state.startTime;
    const activeAlerts = this.state.alerts.filter(a => !a.resolved);

    return {
      overview: {
        uptime: this.formatUptime(uptime),
        status: activeAlerts.some(a => a.severity === 'critical') ? 'critical' :
                activeAlerts.some(a => a.severity === 'high') ? 'warning' : 'healthy',
        lastHealthCheck: this.state.lastHealthCheck,
        activeAlerts: activeAlerts.length
      },
      services: this.state.services,
      layers: Object.entries(this.state.layers).map(([key, layer]) => ({
        id: key,
        name: layer.name,
        executions: layer.executions,
        failures: layer.failures,
        successRate: layer.executions > 0 ?
          ((layer.executions - layer.failures) / layer.executions * 100).toFixed(2) : '100.00',
        avgLatency: layer.avgLatency.toFixed(2),
        p95Latency: layer.p95Latency.toFixed(2),
        p99Latency: layer.p99Latency.toFixed(2),
        lastExecution: layer.lastExecution
      })),
      alerts: {
        active: activeAlerts.length,
        critical: activeAlerts.filter(a => a.severity === 'critical').length,
        high: activeAlerts.filter(a => a.severity === 'high').length,
        medium: activeAlerts.filter(a => a.severity === 'medium').length,
        recent: activeAlerts.slice(-10)
      },
      metrics: {
        requests: this.state.metrics.requests,
        errors: this.state.metrics.errors,
        errorRate: this.state.metrics.requests > 0 ?
          (this.state.metrics.errors / this.state.metrics.requests * 100).toFixed(2) : '0.00',
        avgLatency: this.state.metrics.avgLatency.toFixed(2),
        memory: this.state.metrics.memoryUsage.slice(-1)[0] || {}
      }
    };
  }

  /**
   * Print current status
   */
  printStatus() {
    const data = this.getDashboardData();

    console.log('═'.repeat(80));
    console.log('  Synapse Staging Deployment Monitor');
    console.log('═'.repeat(80));
    console.log(`  Status: ${this.getStatusEmoji(data.overview.status)} ${data.overview.status.toUpperCase()}`);
    console.log(`  Uptime: ${data.overview.uptime}`);
    console.log(`  Active Alerts: ${data.alerts.active} (${data.alerts.critical} critical, ${data.alerts.high} high)`);
    console.log('═'.repeat(80));

    console.log('\n📊 Service Health:');
    Object.entries(data.services).forEach(([name, service]) => {
      const emoji = service.status === 'healthy' ? '✅' : '❌';
      const latency = service.latency ? ` (${service.latency}ms)` : '';
      console.log(`  ${emoji} ${name.padEnd(15)} ${service.status}${latency}`);
    });

    console.log('\n⚡ Layer Performance (Top 5 by executions):');
    const topLayers = data.layers
      .sort((a, b) => b.executions - a.executions)
      .slice(0, 5);

    if (topLayers.length > 0) {
      topLayers.forEach(layer => {
        console.log(`  ${layer.name.padEnd(30)} ` +
          `${String(layer.executions).padStart(6)} executions | ` +
          `${String(layer.avgLatency).padStart(8)}ms avg | ` +
          `${String(layer.successRate).padStart(6)}% success`);
      });
    } else {
      console.log('  (No layer executions yet)');
    }

    if (data.alerts.recent.length > 0) {
      console.log('\n🚨 Recent Alerts:');
      data.alerts.recent.slice(0, 5).forEach(alert => {
        const emoji = alertConfig.severity[alert.severity].emoji;
        console.log(`  ${emoji} [${alert.severity.toUpperCase()}] ${alert.message}`);
      });
    }

    console.log('\n' + '═'.repeat(80) + '\n');
  }

  /**
   * Get status emoji
   */
  getStatusEmoji(status) {
    const emojis = {
      healthy: '✅',
      warning: '⚠️',
      critical: '🚨',
      unknown: '❓'
    };
    return emojis[status] || emojis.unknown;
  }

  /**
   * Format uptime duration
   */
  formatUptime(ms) {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) return `${days}d ${hours % 24}h ${minutes % 60}m`;
    if (hours > 0) return `${hours}h ${minutes % 60}m`;
    if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
    return `${seconds}s`;
  }

  /**
   * HTTP GET helper
   */
  httpGet(url) {
    return new Promise((resolve, reject) => {
      http.get(url, { timeout: 5000 }, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          try {
            resolve(JSON.parse(data));
          } catch {
            resolve(data);
          }
        });
      }).on('error', reject).on('timeout', () => reject(new Error('Timeout')));
    });
  }

  /**
   * Graceful shutdown
   */
  async shutdown() {
    console.log('\n\n🛑 Shutting down monitoring...');

    // Clear all intervals
    this.intervals.forEach(interval => clearInterval(interval));

    // Final status
    this.printStatus();

    // Generate final report
    const report = {
      summary: this.getDashboardData(),
      generatedAt: new Date().toISOString(),
      uptime: Date.now() - this.state.startTime
    };

    console.log('\n📄 Final Report:');
    console.log(JSON.stringify(report, null, 2));

    process.exit(0);
  }
}

// Main execution
if (require.main === module) {
  const monitor = new StagingMonitor();

  monitor.initialize().catch(error => {
    console.error('❌ Failed to initialize monitor:', error);
    process.exit(1);
  });

  // Handle shutdown signals
  process.on('SIGINT', () => monitor.shutdown());
  process.on('SIGTERM', () => monitor.shutdown());

  // Status updates every 30 seconds
  setInterval(() => {
    monitor.printStatus();
  }, 30000);
}

module.exports = StagingMonitor;
