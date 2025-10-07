/**
 * Monitoring System
 * Main entry point for production monitoring
 */

const MetricsCollector = require('./collectors/metrics-collector');
const DatabaseMonitor = require('./collectors/database-monitor');
const AlertManager = require('./alerts/alert-manager');
const SlackChannel = require('./alerts/slack-channel');
const MonitoringServer = require('./dashboard/monitoring-server');
const { createMonitoringMiddleware, errorMonitoringMiddleware } = require('./middleware/monitoring-middleware');

class MonitoringSystem {
  constructor(options = {}) {
    this.options = options;

    // Initialize components
    this.metricsCollector = new MetricsCollector({
      interval: options.metricsInterval || 30000
    });

    this.databaseMonitor = new DatabaseMonitor();

    this.alertManager = new AlertManager({
      channels: []
    });

    // Add Slack channel if configured
    if (options.slack) {
      const slackChannel = new SlackChannel({
        channel: options.slack.channel || '#synapse-alerts'
      });
      this.alertManager.addChannel(slackChannel);
    }

    this.monitoringServer = new MonitoringServer({
      port: options.dashboardPort || 3001,
      metricsCollector: this.metricsCollector,
      databaseMonitor: this.databaseMonitor,
      alertManager: this.alertManager
    });

    // Check interval for alerts
    this.alertCheckInterval = null;
  }

  /**
   * Start monitoring system
   */
  async start() {
    console.log('[MonitoringSystem] Starting...');

    // Start metrics collection
    this.metricsCollector.start();

    // Start database monitoring
    this.databaseMonitor.start();

    // Start alert checking
    this.startAlertChecking();

    // Start dashboard server
    await this.monitoringServer.start();

    console.log('[MonitoringSystem] All components started');
  }

  /**
   * Stop monitoring system
   */
  async stop() {
    console.log('[MonitoringSystem] Stopping...');

    // Stop components
    this.metricsCollector.stop();
    this.databaseMonitor.stop();

    if (this.alertCheckInterval) {
      clearInterval(this.alertCheckInterval);
      this.alertCheckInterval = null;
    }

    await this.monitoringServer.stop();

    console.log('[MonitoringSystem] Stopped');
  }

  /**
   * Start alert checking
   */
  startAlertChecking() {
    // Check alerts every 30 seconds
    this.alertCheckInterval = setInterval(() => {
      const context = {
        metrics: this.metricsCollector.getSnapshot(),
        dbStatus: this.databaseMonitor.getStatus(),
        stats: this.metricsCollector.getStats('15m')
      };

      this.alertManager.checkRules(context);
    }, 30000);

    // Initial check
    const context = {
      metrics: this.metricsCollector.getSnapshot(),
      dbStatus: this.databaseMonitor.getStatus(),
      stats: this.metricsCollector.getStats('15m')
    };
    this.alertManager.checkRules(context);
  }

  /**
   * Register database connections
   */
  registerDatabase(name, connection, type = 'client') {
    this.databaseMonitor.register(name, connection, type);
  }

  /**
   * Get Express middleware
   */
  getMiddleware() {
    return {
      request: createMonitoringMiddleware(this.metricsCollector),
      error: errorMonitoringMiddleware(this.metricsCollector)
    };
  }

  /**
   * Record business metric
   */
  recordMetric(name, value, metadata = {}) {
    this.metricsCollector.recordBusinessMetric(name, value, metadata);
  }

  /**
   * Get current status
   */
  getStatus() {
    return {
      metrics: this.metricsCollector.getSnapshot(),
      databases: this.databaseMonitor.getStatus(),
      alerts: this.alertManager.getActiveAlerts()
    };
  }
}

module.exports = MonitoringSystem;