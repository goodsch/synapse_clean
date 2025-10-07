/**
 * Health Monitor
 * Monitors system and service health with alerting capabilities
 */

const EventEmitter = require('events');
const os = require('os');

class HealthMonitor extends EventEmitter {
  constructor(config = {}) {
    super();
    this.config = {
      checkInterval: config.checkInterval || 30000, // 30 seconds
      alertThresholds: {
        cpu: config.cpuThreshold || 80,
        memory: config.memoryThreshold || 85,
        disk: config.diskThreshold || 90,
        errorRate: config.errorRateThreshold || 10
      },
      retentionPeriod: config.retentionPeriod || 24 * 60 * 60 * 1000, // 24 hours
      ...config
    };

    this.serviceRegistry = null;
    this.isMonitoring = false;
    this.monitoringTimer = null;
    this.healthHistory = [];
    this.alerts = new Map();
    this.systemMetrics = {
      cpu: [],
      memory: [],
      uptime: 0,
      loadAverage: []
    };
  }

  /**
   * Initialize health monitor
   */
  initialize(dependencies = {}) {
    this.serviceRegistry = dependencies.services;
    
    if (dependencies.checkInterval) {
      this.config.checkInterval = dependencies.checkInterval;
    }

    this.startMonitoring();
  }

  /**
   * Start health monitoring
   */
  startMonitoring() {
    if (this.isMonitoring) {
      return;
    }

    this.isMonitoring = true;
    this.emit('monitoring:started');

    // Start periodic health checks
    this.monitoringTimer = setInterval(async () => {
      await this.performHealthCheck();
    }, this.config.checkInterval);

    // Immediate first check
    this.performHealthCheck();
  }

  /**
   * Stop health monitoring
   */
  stopMonitoring() {
    if (!this.isMonitoring) {
      return;
    }

    this.isMonitoring = false;
    
    if (this.monitoringTimer) {
      clearInterval(this.monitoringTimer);
      this.monitoringTimer = null;
    }

    this.emit('monitoring:stopped');
  }

  /**
   * Perform comprehensive health check
   */
  async performHealthCheck() {
    const timestamp = new Date();
    
    try {
      // Collect system metrics
      const systemHealth = this.collectSystemMetrics();
      
      // Collect service health
      const serviceHealth = await this.collectServiceHealth();
      
      // Collect application metrics
      const appHealth = this.collectApplicationMetrics();

      // Combine all health data
      const healthReport = {
        timestamp,
        system: systemHealth,
        services: serviceHealth,
        application: appHealth,
        overall: this.calculateOverallHealth(systemHealth, serviceHealth, appHealth)
      };

      // Store health report
      this.storeHealthReport(healthReport);

      // Check for alerts
      this.checkAlertConditions(healthReport);

      // Emit health update
      this.emit('health:update', healthReport);

      return healthReport;

    } catch (error) {
      this.emit('health:error', { error: error.message, timestamp });
      throw error;
    }
  }

  /**
   * Collect system-level metrics
   */
  collectSystemMetrics() {
    const cpuUsage = process.cpuUsage();
    const memoryUsage = process.memoryUsage();
    const systemMemory = {
      total: os.totalmem(),
      free: os.freemem()
    };
    
    // Calculate CPU percentage (approximation)
    const cpuPercent = this.calculateCpuPercent(cpuUsage);
    
    // Calculate memory percentage
    const memoryPercent = (memoryUsage.heapUsed / memoryUsage.heapTotal) * 100;
    const systemMemoryPercent = ((systemMemory.total - systemMemory.free) / systemMemory.total) * 100;

    const metrics = {
      cpu: {
        usage: cpuUsage,
        percent: cpuPercent,
        loadAverage: os.loadavg()
      },
      memory: {
        process: {
          used: memoryUsage.heapUsed,
          total: memoryUsage.heapTotal,
          percent: memoryPercent,
          external: memoryUsage.external
        },
        system: {
          total: systemMemory.total,
          free: systemMemory.free,
          used: systemMemory.total - systemMemory.free,
          percent: systemMemoryPercent
        }
      },
      uptime: {
        process: process.uptime(),
        system: os.uptime()
      },
      network: {
        interfaces: os.networkInterfaces()
      }
    };

    // Update historical data
    this.updateSystemHistory(metrics);

    return metrics;
  }

  /**
   * Calculate CPU percentage (approximation)
   */
  calculateCpuPercent(currentUsage) {
    if (!this.lastCpuUsage) {
      this.lastCpuUsage = currentUsage;
      this.lastCpuTime = Date.now();
      return 0;
    }

    const timeDiff = Date.now() - this.lastCpuTime;
    const userDiff = currentUsage.user - this.lastCpuUsage.user;
    const systemDiff = currentUsage.system - this.lastCpuUsage.system;
    
    const totalDiff = userDiff + systemDiff;
    const percent = (totalDiff / (timeDiff * 1000)) * 100;

    this.lastCpuUsage = currentUsage;
    this.lastCpuTime = Date.now();

    return Math.min(percent, 100);
  }

  /**
   * Collect service health from service registry
   */
  async collectServiceHealth() {
    if (!this.serviceRegistry) {
      return { services: [], overall: 'unknown' };
    }

    try {
      const systemHealth = this.serviceRegistry.getSystemHealth();
      return systemHealth;
    } catch (error) {
      return {
        services: [],
        overall: 'error',
        error: error.message
      };
    }
  }

  /**
   * Collect application-specific metrics
   */
  collectApplicationMetrics() {
    return {
      nodejs: {
        version: process.version,
        platform: process.platform,
        arch: process.arch,
        pid: process.pid
      },
      environment: process.env.NODE_ENV || 'development',
      startTime: new Date(Date.now() - (process.uptime() * 1000)),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
    };
  }

  /**
   * Calculate overall system health status
   */
  calculateOverallHealth(systemHealth, serviceHealth, appHealth) {
    let status = 'healthy';
    const issues = [];

    // Check system thresholds
    if (systemHealth.cpu.percent > this.config.alertThresholds.cpu) {
      status = 'degraded';
      issues.push(`High CPU usage: ${systemHealth.cpu.percent.toFixed(1)}%`);
    }

    if (systemHealth.memory.system.percent > this.config.alertThresholds.memory) {
      status = 'degraded';
      issues.push(`High memory usage: ${systemHealth.memory.system.percent.toFixed(1)}%`);
    }

    // Check service health
    if (serviceHealth.overall === 'unhealthy') {
      status = 'unhealthy';
      issues.push('One or more services are unhealthy');
    } else if (serviceHealth.overall === 'degraded' && status === 'healthy') {
      status = 'degraded';
      issues.push('One or more services are degraded');
    }

    return {
      status,
      issues,
      score: this.calculateHealthScore(systemHealth, serviceHealth)
    };
  }

  /**
   * Calculate numerical health score (0-100)
   */
  calculateHealthScore(systemHealth, serviceHealth) {
    let score = 100;

    // Deduct points for high resource usage
    const cpuPenalty = Math.max(0, systemHealth.cpu.percent - 50) * 0.5;
    const memoryPenalty = Math.max(0, systemHealth.memory.system.percent - 70) * 0.3;
    
    score -= cpuPenalty + memoryPenalty;

    // Deduct points for service issues
    if (serviceHealth.overall === 'unhealthy') {
      score -= 30;
    } else if (serviceHealth.overall === 'degraded') {
      score -= 15;
    }

    return Math.max(0, Math.round(score));
  }

  /**
   * Update system metrics history
   */
  updateSystemHistory(metrics) {
    const now = Date.now();

    // Add current metrics to history
    this.systemMetrics.cpu.push({
      timestamp: now,
      percent: metrics.cpu.percent,
      loadAverage: metrics.cpu.loadAverage
    });

    this.systemMetrics.memory.push({
      timestamp: now,
      processPercent: metrics.memory.process.percent,
      systemPercent: metrics.memory.system.percent
    });

    // Clean old history
    this.cleanOldHistory();
  }

  /**
   * Store health report
   */
  storeHealthReport(report) {
    this.healthHistory.push(report);

    // Limit history size
    const maxHistory = 1000; // Keep last 1000 reports
    if (this.healthHistory.length > maxHistory) {
      this.healthHistory = this.healthHistory.slice(-maxHistory);
    }
  }

  /**
   * Check for alert conditions
   */
  checkAlertConditions(healthReport) {
    const alerts = [];

    // CPU alert
    if (healthReport.system.cpu.percent > this.config.alertThresholds.cpu) {
      alerts.push({
        type: 'cpu',
        level: 'warning',
        message: `High CPU usage: ${healthReport.system.cpu.percent.toFixed(1)}%`,
        value: healthReport.system.cpu.percent,
        threshold: this.config.alertThresholds.cpu
      });
    }

    // Memory alert
    if (healthReport.system.memory.system.percent > this.config.alertThresholds.memory) {
      alerts.push({
        type: 'memory',
        level: 'warning',
        message: `High memory usage: ${healthReport.system.memory.system.percent.toFixed(1)}%`,
        value: healthReport.system.memory.system.percent,
        threshold: this.config.alertThresholds.memory
      });
    }

    // Service alerts
    if (healthReport.services.overall === 'unhealthy') {
      alerts.push({
        type: 'services',
        level: 'critical',
        message: 'One or more services are unhealthy',
        details: healthReport.services
      });
    }

    // Process alerts
    this.processAlerts(alerts);
  }

  /**
   * Process and manage alerts
   */
  processAlerts(newAlerts) {
    for (const alert of newAlerts) {
      const alertKey = `${alert.type}_${alert.level}`;
      const existingAlert = this.alerts.get(alertKey);

      if (!existingAlert) {
        // New alert
        alert.firstSeen = new Date();
        alert.count = 1;
        this.alerts.set(alertKey, alert);
        this.emit('alert:new', alert);
      } else {
        // Existing alert - update count
        existingAlert.count++;
        existingAlert.lastSeen = new Date();
        this.emit('alert:recurring', existingAlert);
      }
    }

    // Clear resolved alerts
    this.clearResolvedAlerts(newAlerts);
  }

  /**
   * Clear alerts that are no longer active
   */
  clearResolvedAlerts(currentAlerts) {
    const currentAlertKeys = new Set(
      currentAlerts.map(alert => `${alert.type}_${alert.level}`)
    );

    for (const [alertKey, alert] of this.alerts) {
      if (!currentAlertKeys.has(alertKey)) {
        this.alerts.delete(alertKey);
        this.emit('alert:resolved', alert);
      }
    }
  }

  /**
   * Clean old historical data
   */
  cleanOldHistory() {
    const cutoff = Date.now() - this.config.retentionPeriod;

    // Clean CPU history
    this.systemMetrics.cpu = this.systemMetrics.cpu.filter(
      entry => entry.timestamp > cutoff
    );

    // Clean memory history
    this.systemMetrics.memory = this.systemMetrics.memory.filter(
      entry => entry.timestamp > cutoff
    );

    // Clean health history
    this.healthHistory = this.healthHistory.filter(
      report => report.timestamp.getTime() > cutoff
    );
  }

  /**
   * Get current health status
   */
  getCurrentHealth() {
    return this.healthHistory.length > 0 
      ? this.healthHistory[this.healthHistory.length - 1]
      : null;
  }

  /**
   * Get health history within time range
   */
  getHealthHistory(startTime, endTime) {
    const start = startTime ? new Date(startTime) : new Date(0);
    const end = endTime ? new Date(endTime) : new Date();

    return this.healthHistory.filter(report => 
      report.timestamp >= start && report.timestamp <= end
    );
  }

  /**
   * Get active alerts
   */
  getActiveAlerts() {
    return Array.from(this.alerts.values());
  }

  /**
   * Get health statistics
   */
  getHealthStatistics(timeRange = '1h') {
    const now = Date.now();
    let startTime;

    switch (timeRange) {
      case '5m':
        startTime = now - (5 * 60 * 1000);
        break;
      case '1h':
        startTime = now - (60 * 60 * 1000);
        break;
      case '24h':
        startTime = now - (24 * 60 * 60 * 1000);
        break;
      default:
        startTime = now - (60 * 60 * 1000);
    }

    const relevantHistory = this.healthHistory.filter(
      report => report.timestamp.getTime() > startTime
    );

    if (relevantHistory.length === 0) {
      return null;
    }

    // Calculate statistics
    const cpuValues = relevantHistory.map(r => r.system.cpu.percent);
    const memoryValues = relevantHistory.map(r => r.system.memory.system.percent);
    const healthScores = relevantHistory.map(r => r.overall.score);

    return {
      timeRange,
      dataPoints: relevantHistory.length,
      cpu: {
        min: Math.min(...cpuValues),
        max: Math.max(...cpuValues),
        avg: cpuValues.reduce((a, b) => a + b, 0) / cpuValues.length
      },
      memory: {
        min: Math.min(...memoryValues),
        max: Math.max(...memoryValues),
        avg: memoryValues.reduce((a, b) => a + b, 0) / memoryValues.length
      },
      healthScore: {
        min: Math.min(...healthScores),
        max: Math.max(...healthScores),
        avg: healthScores.reduce((a, b) => a + b, 0) / healthScores.length
      }
    };
  }

  /**
   * Export health data
   */
  export() {
    return {
      config: this.config,
      currentHealth: this.getCurrentHealth(),
      healthHistory: this.healthHistory,
      systemMetrics: this.systemMetrics,
      activeAlerts: this.getActiveAlerts(),
      statistics: this.getHealthStatistics('24h')
    };
  }

  /**
   * Shutdown health monitor
   */
  shutdown() {
    this.stopMonitoring();
    this.healthHistory = [];
    this.systemMetrics = { cpu: [], memory: [], uptime: 0, loadAverage: [] };
    this.alerts.clear();
    this.removeAllListeners();
  }
}

module.exports = HealthMonitor;