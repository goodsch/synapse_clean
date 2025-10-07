/**
 * Alert Manager - Manages performance alerts and notifications
 *
 * Features:
 * - Threshold-based alerts
 * - Alert aggregation
 * - Notification routing
 * - Alert history
 */

const EventEmitter = require('events');

class AlertManager extends EventEmitter {
  constructor(metricsCollector, options = {}) {
    super();

    this.metricsCollector = metricsCollector;
    this.options = {
      cooldownPeriod: options.cooldownPeriod || 60000, // 1 minute
      aggregationWindow: options.aggregationWindow || 30000, // 30 seconds
      maxAlertsPerWindow: options.maxAlertsPerWindow || 10,
      ...options
    };

    this.alerts = [];
    this.activeAlerts = new Map();
    this.alertCooldowns = new Map();
    this.notificationHandlers = [];
  }

  /**
   * Start alert monitoring
   */
  start() {
    // Listen to threshold exceeded events
    this.metricsCollector.monitor.on('threshold:exceeded', (alert) => {
      this.handleThresholdAlert(alert);
    });

    console.log('[AlertManager] Started');
  }

  /**
   * Handle threshold alert
   */
  handleThresholdAlert(alert) {
    const alertKey = `${alert.type}:${alert.metric.operationId || 'system'}`;

    // Check if alert is in cooldown
    if (this.isInCooldown(alertKey)) {
      return;
    }

    // Create alert object
    const alertObj = {
      id: this.generateAlertId(),
      key: alertKey,
      type: alert.type,
      severity: this.calculateSeverity(alert),
      timestamp: Date.now(),
      message: this.generateAlertMessage(alert),
      metric: alert.metric,
      threshold: alert.threshold,
      actual: alert.actual,
      metadata: alert.metric.metadata || {}
    };

    // Add to active alerts
    this.activeAlerts.set(alertKey, alertObj);

    // Add to alert history
    this.alerts.push(alertObj);

    // Keep only last 1000 alerts
    if (this.alerts.length > 1000) {
      this.alerts.shift();
    }

    // Set cooldown
    this.setCooldown(alertKey);

    // Emit alert
    this.emit('alert:created', alertObj);

    // Send notifications
    this.sendNotifications(alertObj);

    console.warn('[AlertManager] Alert created:', {
      id: alertObj.id,
      type: alertObj.type,
      severity: alertObj.severity,
      message: alertObj.message
    });
  }

  /**
   * Calculate alert severity
   */
  calculateSeverity(alert) {
    const ratio = alert.actual / alert.threshold;

    if (ratio >= 2.0) {
      return 'critical';
    } else if (ratio >= 1.5) {
      return 'high';
    } else if (ratio >= 1.2) {
      return 'medium';
    } else {
      return 'low';
    }
  }

  /**
   * Generate alert message
   */
  generateAlertMessage(alert) {
    const messages = {
      api: `API response time exceeded: ${alert.actual.toFixed(2)}ms (threshold: ${alert.threshold}ms)`,
      neural: `Neural processing time exceeded: ${(alert.actual / 1000).toFixed(2)}s (threshold: ${alert.threshold / 1000}s)`,
      websocket: `WebSocket latency exceeded: ${alert.actual.toFixed(2)}ms (threshold: ${alert.threshold}ms)`,
      memory: `Memory usage exceeded: ${(alert.actual / 1024 / 1024).toFixed(2)}MB (threshold: ${(alert.threshold / 1024 / 1024).toFixed(2)}MB)`,
      cpu: `CPU usage exceeded: ${alert.actual.toFixed(2)}% (threshold: ${alert.threshold}%)`,
      error_rate: `Error rate exceeded: ${(alert.actual * 100).toFixed(2)}% (threshold: ${(alert.threshold * 100).toFixed(2)}%)`
    };

    return messages[alert.type] || `${alert.type} threshold exceeded`;
  }

  /**
   * Check if alert is in cooldown
   */
  isInCooldown(alertKey) {
    const cooldown = this.alertCooldowns.get(alertKey);
    if (!cooldown) {
      return false;
    }

    if (Date.now() - cooldown < this.options.cooldownPeriod) {
      return true;
    }

    this.alertCooldowns.delete(alertKey);
    return false;
  }

  /**
   * Set cooldown for alert
   */
  setCooldown(alertKey) {
    this.alertCooldowns.set(alertKey, Date.now());
  }

  /**
   * Send notifications for alert
   */
  sendNotifications(alert) {
    for (const handler of this.notificationHandlers) {
      try {
        handler(alert);
      } catch (error) {
        console.error('[AlertManager] Notification handler error:', error);
      }
    }
  }

  /**
   * Register notification handler
   */
  registerNotificationHandler(handler) {
    this.notificationHandlers.push(handler);
  }

  /**
   * Resolve an alert
   */
  resolveAlert(alertKey) {
    const alert = this.activeAlerts.get(alertKey);
    if (!alert) {
      return null;
    }

    alert.resolvedAt = Date.now();
    alert.duration = alert.resolvedAt - alert.timestamp;

    this.activeAlerts.delete(alertKey);
    this.emit('alert:resolved', alert);

    console.log('[AlertManager] Alert resolved:', {
      id: alert.id,
      type: alert.type,
      duration: `${(alert.duration / 1000).toFixed(2)}s`
    });

    return alert;
  }

  /**
   * Get active alerts
   */
  getActiveAlerts() {
    return Array.from(this.activeAlerts.values());
  }

  /**
   * Get alert history
   */
  getAlertHistory(options = {}) {
    let alerts = [...this.alerts];

    // Filter by time range
    if (options.startTime) {
      alerts = alerts.filter(a => a.timestamp >= options.startTime);
    }
    if (options.endTime) {
      alerts = alerts.filter(a => a.timestamp <= options.endTime);
    }

    // Filter by type
    if (options.type) {
      alerts = alerts.filter(a => a.type === options.type);
    }

    // Filter by severity
    if (options.severity) {
      alerts = alerts.filter(a => a.severity === options.severity);
    }

    // Limit results
    if (options.limit) {
      alerts = alerts.slice(-options.limit);
    }

    return alerts;
  }

  /**
   * Get alert statistics
   */
  getAlertStats(timeRange = 3600000) { // Default: last hour
    const cutoff = Date.now() - timeRange;
    const recentAlerts = this.alerts.filter(a => a.timestamp >= cutoff);

    const stats = {
      total: recentAlerts.length,
      active: this.activeAlerts.size,
      byType: {},
      bySeverity: {},
      avgResolutionTime: 0
    };

    let totalResolutionTime = 0;
    let resolvedCount = 0;

    for (const alert of recentAlerts) {
      // Count by type
      stats.byType[alert.type] = (stats.byType[alert.type] || 0) + 1;

      // Count by severity
      stats.bySeverity[alert.severity] = (stats.bySeverity[alert.severity] || 0) + 1;

      // Calculate average resolution time
      if (alert.resolvedAt) {
        totalResolutionTime += alert.duration;
        resolvedCount++;
      }
    }

    if (resolvedCount > 0) {
      stats.avgResolutionTime = totalResolutionTime / resolvedCount;
    }

    return stats;
  }

  /**
   * Generate alert ID
   */
  generateAlertId() {
    return `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Clear alert history
   */
  clearHistory() {
    this.alerts = [];
    this.emit('alerts:cleared');
  }
}

module.exports = AlertManager;