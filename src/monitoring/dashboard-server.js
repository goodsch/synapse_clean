/**
 * Performance Monitoring Dashboard Server
 * Real-time metrics visualization with WebSocket updates
 */

const express = require('express');
const http = require('http');
const socketIO = require('socket.io');
const path = require('path');

const PerformanceMonitor = require('./performance-monitor');
const {
  createMonitoringMiddleware,
  createHealthEndpoint,
  createMetricsEndpoint,
  createWebSocketHandler
} = require('./middleware');

class DashboardServer {
  constructor(options = {}) {
    this.options = {
      port: options.port || 3001,
      cors: options.cors || { origin: '*' },
      ...options
    };

    // Initialize components
    this.app = express();
    this.server = http.createServer(this.app);
    this.io = socketIO(this.server, {
      cors: this.options.cors
    });

    this.performanceMonitor = new PerformanceMonitor(options.monitoring);

    // Setup routes
    this._setupRoutes();

    // Setup WebSocket
    this._setupWebSocket();

    // Setup Slack integration if enabled
    if (options.slackEnabled) {
      this._setupSlackIntegration(options.slackWebhook);
    }
  }

  /**
   * Setup Express routes
   */
  _setupRoutes() {
    // CORS
    this.app.use((req, res, next) => {
      res.header('Access-Control-Allow-Origin', '*');
      res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');
      next();
    });

    // JSON parsing
    this.app.use(express.json());

    // Health endpoint
    this.app.get('/health', createHealthEndpoint(this.performanceMonitor));

    // Metrics endpoint
    this.app.get('/metrics', createMetricsEndpoint(this.performanceMonitor));

    // Snapshot endpoint
    this.app.get('/api/snapshot', (req, res) => {
      res.json(this.performanceMonitor.getSnapshot());
    });

    // Insights endpoint
    this.app.get('/api/insights', (req, res) => {
      const timeWindow = parseInt(req.query.window) || 3600000;
      res.json(this.performanceMonitor.getInsights(timeWindow));
    });

    // Layer metrics endpoint
    this.app.get('/api/layers/:layerId/metrics', (req, res) => {
      const { layerId } = req.params;
      const timeWindow = parseInt(req.query.window) || 3600000;

      const records = this.performanceMonitor.metrics.layers.get(layerId) || [];
      const recent = records.filter(r => Date.now() - r.timestamp < timeWindow);

      if (recent.length === 0) {
        return res.json({ error: 'No metrics found' });
      }

      const latencies = recent.map(r => r.latency);
      const errors = recent.filter(r => r.error).length;

      res.json({
        layerId,
        timeWindow,
        count: recent.length,
        latency: {
          min: Math.min(...latencies),
          max: Math.max(...latencies),
          avg: latencies.reduce((a, b) => a + b, 0) / latencies.length,
          p50: this.performanceMonitor._percentile(latencies, 50),
          p95: this.performanceMonitor._percentile(latencies, 95),
          p99: this.performanceMonitor._percentile(latencies, 99)
        },
        error_rate: errors / recent.length,
        throughput: (recent.length / (timeWindow / 1000)) * 60, // per minute
        samples: recent.slice(-100) // Last 100 samples
      });
    });

    // API metrics endpoint
    this.app.get('/api/endpoints', (req, res) => {
      const timeWindow = parseInt(req.query.window) || 3600000;
      const endpoints = [];

      for (const [endpoint, records] of this.performanceMonitor.metrics.api.entries()) {
        const recent = records.filter(r => Date.now() - r.timestamp < timeWindow);
        if (recent.length === 0) continue;

        const latencies = recent.map(r => r.latency);
        const successes = recent.filter(r => r.success).length;

        endpoints.push({
          endpoint,
          count: recent.length,
          latency_p95: this.performanceMonitor._percentile(latencies, 95),
          success_rate: successes / recent.length,
          requests_per_min: (recent.length / (timeWindow / 1000)) * 60
        });
      }

      res.json({ endpoints, timeWindow });
    });

    // Bottlenecks endpoint
    this.app.get('/api/bottlenecks', (req, res) => {
      const timeWindow = parseInt(req.query.window) || 3600000;
      const cutoff = Date.now() - timeWindow;

      const bottlenecks = Array.from(this.performanceMonitor.metrics.bottlenecks.entries())
        .filter(([timestamp]) => timestamp >= cutoff)
        .flatMap(([, bottlenecks]) => bottlenecks)
        .sort((a, b) => b.metrics.ratio - a.metrics.ratio);

      res.json({ bottlenecks, count: bottlenecks.length });
    });

    // Alerts endpoint
    this.app.get('/api/alerts', (req, res) => {
      const timeWindow = parseInt(req.query.window) || 3600000;
      const cutoff = Date.now() - timeWindow;

      const alerts = Array.from(this.performanceMonitor.alertState.values())
        .filter(alert => alert.timestamp >= cutoff)
        .sort((a, b) => b.timestamp - a.timestamp);

      res.json({ alerts, count: alerts.length });
    });

    // Serve static dashboard files
    const dashboardPath = path.join(__dirname, 'dashboard');
    this.app.use(express.static(dashboardPath));

    // Fallback to index.html
    this.app.get('*', (req, res) => {
      res.sendFile(path.join(dashboardPath, 'index.html'));
    });
  }

  /**
   * Setup WebSocket for real-time updates
   */
  _setupWebSocket() {
    createWebSocketHandler(this.performanceMonitor, this.io);
  }

  /**
   * Setup Slack integration for alerts
   */
  _setupSlackIntegration(webhookUrl) {
    if (!webhookUrl) return;

    const axios = require('axios');

    // Subscribe to critical alerts
    this.performanceMonitor.on('alert:triggered', async (alert) => {
      if (alert.severity !== 'critical' && alert.severity !== 'high') {
        return;
      }

      try {
        const message = {
          text: `*Performance Alert*`,
          blocks: [
            {
              type: 'header',
              text: {
                type: 'plain_text',
                text: `🚨 ${alert.severity.toUpperCase()} Alert: ${alert.id}`
              }
            },
            {
              type: 'section',
              fields: [
                {
                  type: 'mrkdwn',
                  text: `*Severity:*\n${alert.severity}`
                },
                {
                  type: 'mrkdwn',
                  text: `*Time:*\n${new Date(alert.timestamp).toISOString()}`
                }
              ]
            },
            {
              type: 'section',
              text: {
                type: 'mrkdwn',
                text: `*Details:*\n\`\`\`${JSON.stringify(alert.data, null, 2)}\`\`\``
              }
            }
          ]
        };

        await axios.post(webhookUrl, message);
      } catch (err) {
        console.error('Failed to send Slack alert:', err.message);
      }
    });

    // Subscribe to bottlenecks
    this.performanceMonitor.on('bottleneck:detected', async (bottleneck) => {
      if (bottleneck.severity !== 'critical') return;

      try {
        const message = {
          text: `*Performance Bottleneck Detected*`,
          blocks: [
            {
              type: 'header',
              text: {
                type: 'plain_text',
                text: `⚠️ Bottleneck: ${bottleneck.id}`
              }
            },
            {
              type: 'section',
              fields: [
                {
                  type: 'mrkdwn',
                  text: `*Type:*\n${bottleneck.type}`
                },
                {
                  type: 'mrkdwn',
                  text: `*Severity:*\n${bottleneck.severity}`
                },
                {
                  type: 'mrkdwn',
                  text: `*Ratio:*\n${bottleneck.metrics.ratio.toFixed(2)}x baseline`
                }
              ]
            },
            {
              type: 'section',
              text: {
                type: 'mrkdwn',
                text: `*Recommendation:*\n${bottleneck.recommendation}`
              }
            }
          ]
        };

        await axios.post(webhookUrl, message);
      } catch (err) {
        console.error('Failed to send Slack bottleneck alert:', err.message);
      }
    });
  }

  /**
   * Start dashboard server
   */
  start() {
    return new Promise((resolve) => {
      this.server.listen(this.options.port, () => {
        console.log(`Performance Monitoring Dashboard running on port ${this.options.port}`);
        console.log(`Dashboard: http://localhost:${this.options.port}`);
        console.log(`Health: http://localhost:${this.options.port}/health`);
        console.log(`Metrics: http://localhost:${this.options.port}/metrics`);
        resolve();
      });
    });
  }

  /**
   * Stop dashboard server
   */
  stop() {
    return new Promise((resolve) => {
      this.performanceMonitor.shutdown();
      this.server.close(() => {
        console.log('Performance Monitoring Dashboard stopped');
        resolve();
      });
    });
  }

  /**
   * Get performance monitor instance
   */
  getMonitor() {
    return this.performanceMonitor;
  }
}

module.exports = DashboardServer;

// Standalone execution
if (require.main === module) {
  const server = new DashboardServer({
    port: process.env.MONITORING_PORT || 3001,
    slackEnabled: process.env.SLACK_WEBHOOK_URL !== undefined,
    slackWebhook: process.env.SLACK_WEBHOOK_URL
  });

  server.start().catch(console.error);

  // Graceful shutdown
  process.on('SIGINT', async () => {
    console.log('\nShutting down...');
    await server.stop();
    process.exit(0);
  });
}
