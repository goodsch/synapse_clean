/**
 * Alert Manager
 * Manages alerts and notifications based on thresholds
 */

const { EventEmitter } = require('events');

class AlertManager extends EventEmitter {
  constructor(options = {}) {
    super();

    this.rules = [];
    this.activeAlerts = new Map();
    this.alertHistory = [];

    // Default alert rules
    this.addDefaultRules();

    // Notification channels
    this.channels = options.channels || [];
  }

  /**
   * Add default alert rules
   */
  addDefaultRules() {
    // Critical: Service down
    this.addRule({
      id: 'service-down',
      name: 'Service Down',
      severity: 'critical',
      condition: (metrics) => {
        return !metrics.application || metrics.application.uptime === 0;
      },
      message: 'Service is down or not responding',
      cooldown: 0 // No cooldown for critical alerts
    });

    // Critical: Database unavailable
    this.addRule({
      id: 'database-unavailable',
      name: 'Database Unavailable',
      severity: 'critical',
      condition: (metrics, dbStatus) => {
        if (!dbStatus) return false;
        return Object.values(dbStatus.databases).some(db => db.status === 'unhealthy');
      },
      message: (context) => {
        const unhealthy = Object.entries(context.dbStatus.databases)
          .filter(([_, db]) => db.status === 'unhealthy')
          .map(([name]) => name);
        return `Database(s) unavailable: ${unhealthy.join(', ')}`;
      },
      cooldown: 0
    });

    // High: Error rate > 5%
    this.addRule({
      id: 'high-error-rate',
      name: 'High Error Rate',
      severity: 'high',
      condition: (metrics) => {
        const errorRate = parseFloat(metrics.application?.errors?.rate || 0);
        return errorRate > 5;
      },
      message: (context) => `Error rate is ${context.metrics.application.errors.rate}% (threshold: 5%)`,
      cooldown: 300000 // 5 minutes
    });

    // High: Response time > 1s
    this.addRule({
      id: 'slow-response',
      name: 'Slow Response Time',
      severity: 'high',
      condition: (metrics, dbStatus, stats) => {
        const avgTime = parseFloat(stats?.requests?.avgResponseTime || 0);
        return avgTime > 1000;
      },
      message: (context) => `Average response time is ${context.stats.requests.avgResponseTime}ms (threshold: 1000ms)`,
      cooldown: 300000 // 5 minutes
    });

    // Medium: CPU > 80%
    this.addRule({
      id: 'high-cpu',
      name: 'High CPU Usage',
      severity: 'medium',
      condition: (metrics) => {
        return metrics.system?.cpu?.usage > 80;
      },
      message: (context) => `CPU usage is ${context.metrics.system.cpu.usage}% (threshold: 80%)`,
      cooldown: 900000 // 15 minutes
    });

    // Medium: Memory > 90%
    this.addRule({
      id: 'high-memory',
      name: 'High Memory Usage',
      severity: 'medium',
      condition: (metrics) => {
        return parseFloat(metrics.system?.memory?.usagePercent || 0) > 90;
      },
      message: (context) => `Memory usage is ${context.metrics.system.memory.usagePercent}% (threshold: 90%)`,
      cooldown: 900000 // 15 minutes
    });

    // Low: Process memory > 400MB
    this.addRule({
      id: 'process-memory-high',
      name: 'Process Memory High',
      severity: 'low',
      condition: (metrics) => {
        const heapUsed = metrics.application?.memory?.heapUsed || 0;
        return heapUsed > 400 * 1024 * 1024; // 400MB
      },
      message: (context) => {
        const mb = (context.metrics.application.memory.heapUsed / 1024 / 1024).toFixed(2);
        return `Process heap usage is ${mb}MB (threshold: 400MB)`;
      },
      cooldown: 3600000 // 1 hour
    });
  }

  /**
   * Add alert rule
   */
  addRule(rule) {
    if (!rule.id || !rule.condition) {
      throw new Error('Rule must have id and condition');
    }

    this.rules.push({
      ...rule,
      cooldown: rule.cooldown || 300000 // Default 5 minutes
    });

    console.log(`[AlertManager] Added rule: ${rule.name || rule.id}`);
  }

  /**
   * Check all rules
   */
  checkRules(context) {
    const { metrics, dbStatus, stats } = context;
    const now = Date.now();

    this.rules.forEach(rule => {
      try {
        // Check if rule condition is met
        const triggered = rule.condition(metrics, dbStatus, stats);

        if (triggered) {
          // Check cooldown
          const existingAlert = this.activeAlerts.get(rule.id);
          if (existingAlert && (now - existingAlert.lastNotified) < rule.cooldown) {
            return; // Still in cooldown
          }

          // Trigger alert
          this.triggerAlert(rule, context);
        } else {
          // Clear alert if it was active
          if (this.activeAlerts.has(rule.id)) {
            this.clearAlert(rule.id);
          }
        }
      } catch (error) {
        console.error(`[AlertManager] Error checking rule ${rule.id}:`, error);
      }
    });
  }

  /**
   * Trigger alert
   */
  triggerAlert(rule, context) {
    const alert = {
      id: rule.id,
      name: rule.name || rule.id,
      severity: rule.severity,
      message: typeof rule.message === 'function' ? rule.message(context) : rule.message,
      timestamp: Date.now(),
      lastNotified: Date.now(),
      context
    };

    this.activeAlerts.set(rule.id, alert);
    this.alertHistory.push(alert);

    // Keep only last 100 alerts in history
    if (this.alertHistory.length > 100) {
      this.alertHistory.shift();
    }

    console.log(`[AlertManager] ALERT [${alert.severity.toUpperCase()}]: ${alert.message}`);

    // Emit alert event
    this.emit('alert-triggered', alert);

    // Notify channels
    this.notifyChannels(alert);
  }

  /**
   * Clear alert
   */
  clearAlert(ruleId) {
    const alert = this.activeAlerts.get(ruleId);
    if (alert) {
      console.log(`[AlertManager] Cleared alert: ${alert.name}`);
      this.emit('alert-cleared', alert);
      this.activeAlerts.delete(ruleId);
    }
  }

  /**
   * Notify channels
   */
  async notifyChannels(alert) {
    for (const channel of this.channels) {
      try {
        await channel.send(alert);
      } catch (error) {
        console.error(`[AlertManager] Failed to notify channel:`, error);
      }
    }
  }

  /**
   * Add notification channel
   */
  addChannel(channel) {
    if (typeof channel.send !== 'function') {
      throw new Error('Channel must have a send() method');
    }
    this.channels.push(channel);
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
  getHistory(limit = 50) {
    return this.alertHistory.slice(-limit);
  }
}

module.exports = AlertManager;
