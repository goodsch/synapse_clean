/**
 * Monitoring Dashboard Server
 * Provides web UI for monitoring system health
 */

const express = require('express');
const http = require('http');
const socketIO = require('socket.io');
const path = require('path');

class MonitoringServer {
  constructor(options = {}) {
    this.port = options.port || 3001;
    this.metricsCollector = options.metricsCollector;
    this.databaseMonitor = options.databaseMonitor;
    this.alertManager = options.alertManager;

    this.app = express();
    this.server = http.createServer(this.app);
    this.io = socketIO(this.server, {
      cors: {
        origin: '*',
        methods: ['GET', 'POST']
      }
    });

    this.setupMiddleware();
    this.setupRoutes();
    this.setupWebSocket();
  }

  /**
   * Setup Express middleware
   */
  setupMiddleware() {
    this.app.use(express.json());
    this.app.use(express.static(path.join(__dirname, 'public')));

    // CORS
    this.app.use((req, res, next) => {
      res.header('Access-Control-Allow-Origin', '*');
      res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');
      next();
    });
  }

  /**
   * Setup API routes
   */
  setupRoutes() {
    // Health check
    this.app.get('/api/health', (req, res) => {
      res.json({ status: 'healthy', timestamp: Date.now() });
    });

    // Current metrics
    this.app.get('/api/metrics', (req, res) => {
      const snapshot = this.metricsCollector.getSnapshot();
      res.json(snapshot);
    });

    // Statistics for time range
    this.app.get('/api/stats/:range?', (req, res) => {
      const range = req.params.range || '1h';
      const stats = this.metricsCollector.getStats(range);
      res.json(stats);
    });

    // Database status
    this.app.get('/api/databases', async (req, res) => {
      const status = this.databaseMonitor.getStatus();
      res.json(status);
    });

    // Active alerts
    this.app.get('/api/alerts', (req, res) => {
      const alerts = this.alertManager.getActiveAlerts();
      res.json(alerts);
    });

    // Alert history
    this.app.get('/api/alerts/history', (req, res) => {
      const limit = parseInt(req.query.limit) || 50;
      const history = this.alertManager.getHistory(limit);
      res.json(history);
    });

    // Dashboard HTML
    this.app.get('/', (req, res) => {
      res.sendFile(path.join(__dirname, 'public', 'dashboard.html'));
    });
  }

  /**
   * Setup WebSocket for real-time updates
   */
  setupWebSocket() {
    this.io.on('connection', (socket) => {
      console.log('[MonitoringServer] Client connected');

      // Send initial data
      socket.emit('metrics', this.metricsCollector.getSnapshot());
      socket.emit('databases', this.databaseMonitor.getStatus());
      socket.emit('alerts', this.alertManager.getActiveAlerts());

      socket.on('disconnect', () => {
        console.log('[MonitoringServer] Client disconnected');
      });
    });

    // Broadcast metrics updates
    if (this.metricsCollector) {
      this.metricsCollector.on('metrics-collected', (metrics) => {
        this.io.emit('metrics', metrics);
      });
    }

    // Broadcast database health updates
    if (this.databaseMonitor) {
      this.databaseMonitor.on('health-check-complete', (results) => {
        this.io.emit('databases', this.databaseMonitor.getStatus());
      });
    }

    // Broadcast alerts
    if (this.alertManager) {
      this.alertManager.on('alert-triggered', (alert) => {
        this.io.emit('alert', alert);
        this.io.emit('alerts', this.alertManager.getActiveAlerts());
      });

      this.alertManager.on('alert-cleared', (alert) => {
        this.io.emit('alert-cleared', alert);
        this.io.emit('alerts', this.alertManager.getActiveAlerts());
      });
    }
  }

  /**
   * Start server
   */
  start() {
    return new Promise((resolve) => {
      this.server.listen(this.port, () => {
        console.log(`[MonitoringServer] Dashboard available at http://localhost:${this.port}`);
        resolve();
      });
    });
  }

  /**
   * Stop server
   */
  stop() {
    return new Promise((resolve) => {
      this.server.close(() => {
        console.log('[MonitoringServer] Server stopped');
        resolve();
      });
    });
  }
}

module.exports = MonitoringServer;
