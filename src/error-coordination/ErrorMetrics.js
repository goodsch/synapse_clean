/**
 * ErrorMetrics - Advanced metrics collection and analysis for error coordination
 * Provides real-time monitoring, predictive analytics, and performance tracking
 */

class ErrorMetrics {
    constructor(config = {}) {
        this.config = {
            metricsRetentionPeriod: config.metricsRetentionPeriod || 86400000, // 24 hours
            aggregationWindows: config.aggregationWindows || [60000, 300000, 900000, 3600000], // 1m, 5m, 15m, 1h
            alertThresholds: {
                errorRate: config.errorRate || 10, // errors per minute
                recoveryRate: config.recoveryRate || 0.90, // 90%
                mttr: config.mttr || 300000, // 5 minutes
                cascadeRate: config.cascadeRate || 0.05, // 5%
                ...config.alertThresholds
            },
            ...config
        };

        this.metrics = {
            errors: new Map(), // errorId -> errorMetric
            aggregated: new Map(), // window -> aggregatedData
            alerts: new Map(), // alertId -> alert
            predictions: new Map(), // predictionType -> predictionData
            system: {
                startTime: Date.now(),
                lastUpdate: Date.now(),
                totalErrors: 0,
                totalRecoveries: 0,
                totalCascadesPrevented: 0,
                healthScore: 100
            }
        };

        this.timers = {
            aggregation: null,
            cleanup: null,
            prediction: null
        };

        this.init();
    }

    /**
     * Initialize metrics collection system
     */
    init() {
        console.log('Initializing Error Metrics System...');
        
        // Start aggregation timer
        this.timers.aggregation = setInterval(() => {
            this.performAggregation();
        }, 60000); // Every minute

        // Start cleanup timer  
        this.timers.cleanup = setInterval(() => {
            this.performCleanup();
        }, 3600000); // Every hour

        // Start prediction timer
        this.timers.prediction = setInterval(() => {
            this.updatePredictions();
        }, 300000); // Every 5 minutes

        console.log('Error Metrics System initialized');
    }

    /**
     * Record error occurrence with detailed metrics
     */
    recordError(errorId, errorData) {
        const timestamp = Date.now();
        const errorMetric = {
            id: errorId,
            type: errorData.type,
            severity: errorData.severity,
            timestamp,
            duration: null,
            recoveryAttempts: 0,
            recoverySuccess: false,
            correlations: errorData.correlations || [],
            context: errorData.context || {},
            status: 'active',
            cascadePrevented: false,
            resourceImpact: this.calculateResourceImpact(errorData),
            businessImpact: this.calculateBusinessImpact(errorData)
        };

        this.metrics.errors.set(errorId, errorMetric);
        this.metrics.system.totalErrors++;
        this.metrics.system.lastUpdate = timestamp;

        // Check for alert conditions
        this.checkAlertConditions(errorMetric);

        // Update real-time aggregations
        this.updateRealTimeMetrics(errorMetric);

        return errorMetric;
    }

    /**
     * Record error recovery with timing and success metrics
     */
    recordRecovery(errorId, recoveryData) {
        const errorMetric = this.metrics.errors.get(errorId);
        if (!errorMetric) {
            console.warn(`Attempted to record recovery for unknown error: ${errorId}`);
            return null;
        }

        const timestamp = Date.now();
        errorMetric.duration = timestamp - errorMetric.timestamp;
        errorMetric.recoverySuccess = recoveryData.success;
        errorMetric.recoveryAttempts = recoveryData.attempts || 1;
        errorMetric.recoveryStrategy = recoveryData.strategy;
        errorMetric.status = recoveryData.success ? 'recovered' : 'failed';

        if (recoveryData.success) {
            this.metrics.system.totalRecoveries++;
        }

        // Update MTTR calculations
        this.updateMTTRMetrics(errorMetric);

        // Update health score
        this.updateHealthScore();

        return errorMetric;
    }

    /**
     * Record cascade prevention
     */
    recordCascadePrevention(errorId) {
        const errorMetric = this.metrics.errors.get(errorId);
        if (errorMetric) {
            errorMetric.cascadePrevented = true;
            this.metrics.system.totalCascadesPrevented++;
        }
    }

    /**
     * Get real-time system metrics
     */
    getRealTimeMetrics() {
        const currentTime = Date.now();
        const timeWindows = [60000, 300000, 900000]; // 1m, 5m, 15m
        const metrics = {};

        timeWindows.forEach(window => {
            const windowStart = currentTime - window;
            const windowErrors = Array.from(this.metrics.errors.values())
                .filter(error => error.timestamp >= windowStart);

            const recoveredErrors = windowErrors.filter(e => e.status === 'recovered');
            const activeErrors = windowErrors.filter(e => e.status === 'active');
            const cascadesPrevented = windowErrors.filter(e => e.cascadePrevented);

            const windowLabel = this.formatTimeWindow(window);
            metrics[windowLabel] = {
                totalErrors: windowErrors.length,
                errorRate: windowErrors.length / (window / 60000), // per minute
                recoveryRate: windowErrors.length > 0 ? recoveredErrors.length / windowErrors.length : 1.0,
                activeErrors: activeErrors.length,
                cascadesPrevented: cascadesPrevented.length,
                averageSeverity: this.calculateAverageSeverity(windowErrors),
                mttr: this.calculateMTTR(recoveredErrors),
                topErrorTypes: this.getTopErrorTypes(windowErrors, 5)
            };
        });

        return {
            timestamp: currentTime,
            system: this.metrics.system,
            windows: metrics,
            alerts: this.getActiveAlerts(),
            predictions: this.getCurrentPredictions(),
            healthScore: this.metrics.system.healthScore
        };
    }

    /**
     * Get comprehensive metrics summary
     */
    getMetricsSummary() {
        const currentTime = Date.now();
        const uptime = currentTime - this.metrics.system.startTime;
        const totalErrors = this.metrics.system.totalErrors;
        const totalRecoveries = this.metrics.system.totalRecoveries;

        return {
            timestamp: new Date().toISOString(),
            uptime,
            summary: {
                totalErrors,
                totalRecoveries,
                totalCascadesPrevented: this.metrics.system.totalCascadesPrevented,
                overallRecoveryRate: totalErrors > 0 ? totalRecoveries / totalErrors : 1.0,
                healthScore: this.metrics.system.healthScore,
                averageErrorRate: totalErrors / (uptime / 60000), // per minute
                systemStatus: this.getSystemStatus()
            },
            realTime: this.getRealTimeMetrics(),
            trends: this.calculateTrends(),
            recommendations: this.generateRecommendations()
        };
    }

    /**
     * Perform metrics aggregation across time windows
     */
    performAggregation() {
        const currentTime = Date.now();
        
        this.config.aggregationWindows.forEach(window => {
            const windowStart = currentTime - window;
            const windowErrors = Array.from(this.metrics.errors.values())
                .filter(error => error.timestamp >= windowStart);

            const aggregated = {
                window,
                timestamp: currentTime,
                totalErrors: windowErrors.length,
                errorsByType: this.groupByType(windowErrors),
                errorsBySeverity: this.groupBySeverity(windowErrors),
                recoveryMetrics: this.calculateRecoveryMetrics(windowErrors),
                cascadeMetrics: this.calculateCascadeMetrics(windowErrors),
                resourceImpact: this.calculateTotalResourceImpact(windowErrors),
                businessImpact: this.calculateTotalBusinessImpact(windowErrors)
            };

            this.metrics.aggregated.set(window, aggregated);
        });
    }

    /**
     * Update predictive analytics
     */
    updatePredictions() {
        const historicalData = this.getHistoricalData();
        
        // Predict error trends
        this.metrics.predictions.set('errorTrend', this.predictErrorTrend(historicalData));
        
        // Predict failure hotspots
        this.metrics.predictions.set('hotspots', this.predictFailureHotspots(historicalData));
        
        // Predict resource requirements
        this.metrics.predictions.set('resources', this.predictResourceRequirements(historicalData));
        
        // Predict cascade risks
        this.metrics.predictions.set('cascadeRisk', this.predictCascadeRisk(historicalData));
    }

    /**
     * Check alert conditions and generate alerts
     */
    checkAlertConditions(errorMetric) {
        const currentMetrics = this.getRealTimeMetrics();
        
        // Error rate alert
        if (currentMetrics.windows['1m'].errorRate > this.config.alertThresholds.errorRate) {
            this.generateAlert('HIGH_ERROR_RATE', {
                currentRate: currentMetrics.windows['1m'].errorRate,
                threshold: this.config.alertThresholds.errorRate,
                severity: 'high'
            });
        }

        // Recovery rate alert
        if (currentMetrics.windows['5m'].recoveryRate < this.config.alertThresholds.recoveryRate) {
            this.generateAlert('LOW_RECOVERY_RATE', {
                currentRate: currentMetrics.windows['5m'].recoveryRate,
                threshold: this.config.alertThresholds.recoveryRate,
                severity: 'high'
            });
        }

        // Cascade risk alert
        const cascadeRisk = this.metrics.predictions.get('cascadeRisk');
        if (cascadeRisk && cascadeRisk.risk > this.config.alertThresholds.cascadeRate) {
            this.generateAlert('CASCADE_RISK', {
                risk: cascadeRisk.risk,
                threshold: this.config.alertThresholds.cascadeRate,
                severity: 'critical'
            });
        }
    }

    /**
     * Generate alert with escalation
     */
    generateAlert(type, data) {
        const alertId = `alert-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const alert = {
            id: alertId,
            type,
            severity: data.severity,
            timestamp: Date.now(),
            data,
            status: 'active',
            escalated: false
        };

        this.metrics.alerts.set(alertId, alert);
        console.warn(`ALERT GENERATED: ${type} - ${JSON.stringify(data)}`);

        // Auto-escalate critical alerts
        if (data.severity === 'critical') {
            setTimeout(() => this.escalateAlert(alertId), 30000); // 30 seconds
        }

        return alert;
    }

    /**
     * Calculate system health score
     */
    updateHealthScore() {
        const metrics = this.getRealTimeMetrics();
        const fiveMinWindow = metrics.windows['5m'];
        
        let score = 100;
        
        // Penalize high error rates
        if (fiveMinWindow.errorRate > 5) {
            score -= Math.min(50, (fiveMinWindow.errorRate - 5) * 2);
        }
        
        // Penalize low recovery rates
        if (fiveMinWindow.recoveryRate < 0.95) {
            score -= (0.95 - fiveMinWindow.recoveryRate) * 100;
        }
        
        // Penalize active errors
        if (fiveMinWindow.activeErrors > 0) {
            score -= Math.min(20, fiveMinWindow.activeErrors * 2);
        }
        
        this.metrics.system.healthScore = Math.max(0, Math.floor(score));
    }

    /**
     * Generate recommendations based on metrics
     */
    generateRecommendations() {
        const recommendations = [];
        const metrics = this.getRealTimeMetrics();
        
        // High error rate recommendation
        if (metrics.windows['5m'].errorRate > 5) {
            recommendations.push({
                type: 'performance',
                priority: 'high',
                title: 'High Error Rate Detected',
                description: `Current error rate (${metrics.windows['5m'].errorRate.toFixed(2)}/min) exceeds normal levels`,
                action: 'Review error patterns and implement preventive measures'
            });
        }

        // Low recovery rate recommendation
        if (metrics.windows['5m'].recoveryRate < 0.90) {
            recommendations.push({
                type: 'recovery',
                priority: 'high', 
                title: 'Low Recovery Rate',
                description: `Recovery rate (${(metrics.windows['5m'].recoveryRate * 100).toFixed(1)}%) below target`,
                action: 'Review recovery strategies and improve automation'
            });
        }

        // Circuit breaker recommendation
        const topErrorTypes = metrics.windows['15m'].topErrorTypes;
        if (topErrorTypes.length > 0 && topErrorTypes[0].count > 10) {
            recommendations.push({
                type: 'prevention',
                priority: 'medium',
                title: 'Implement Circuit Breaker',
                description: `High frequency of ${topErrorTypes[0].type} errors detected`,
                action: `Consider implementing circuit breaker for ${topErrorTypes[0].type} operations`
            });
        }

        return recommendations;
    }

    // Utility methods
    calculateResourceImpact(errorData) {
        // Calculate CPU, memory, I/O impact based on error type
        const impactMap = {
            'memory': 0.8,
            'cpu': 0.9,
            'disk': 0.6,
            'network': 0.7,
            'database': 0.8
        };
        return impactMap[errorData.type] || 0.5;
    }

    calculateBusinessImpact(errorData) {
        // Calculate business impact based on severity and context
        const severityMultiplier = errorData.severity / 5;
        const contextImpact = errorData.context?.businessCritical ? 2.0 : 1.0;
        return severityMultiplier * contextImpact;
    }

    formatTimeWindow(window) {
        if (window < 60000) return `${window / 1000}s`;
        if (window < 3600000) return `${window / 60000}m`;
        return `${window / 3600000}h`;
    }

    calculateMTTR(recoveredErrors) {
        if (recoveredErrors.length === 0) return 0;
        const totalTime = recoveredErrors.reduce((sum, error) => sum + (error.duration || 0), 0);
        return totalTime / recoveredErrors.length;
    }

    getActiveAlerts() {
        return Array.from(this.metrics.alerts.values())
            .filter(alert => alert.status === 'active')
            .sort((a, b) => {
                const severityOrder = { critical: 3, high: 2, medium: 1, low: 0 };
                return severityOrder[b.severity] - severityOrder[a.severity];
            });
    }

    /**
     * Cleanup old metrics data
     */
    performCleanup() {
        const cutoff = Date.now() - this.config.metricsRetentionPeriod;
        
        // Clean up old errors
        for (const [errorId, error] of this.metrics.errors) {
            if (error.timestamp < cutoff) {
                this.metrics.errors.delete(errorId);
            }
        }

        // Clean up old alerts
        for (const [alertId, alert] of this.metrics.alerts) {
            if (alert.timestamp < cutoff) {
                this.metrics.alerts.delete(alertId);
            }
        }

        console.log(`Metrics cleanup completed: ${this.metrics.errors.size} errors, ${this.metrics.alerts.size} alerts retained`);
    }

    /**
     * Export metrics data
     */
    exportMetrics() {
        return {
            metadata: {
                exportTime: new Date().toISOString(),
                version: '1.0.0',
                config: this.config
            },
            system: this.metrics.system,
            errors: Array.from(this.metrics.errors.values()),
            aggregated: Array.from(this.metrics.aggregated.entries()),
            alerts: Array.from(this.metrics.alerts.values()),
            predictions: Array.from(this.metrics.predictions.entries())
        };
    }

    /**
     * Cleanup resources
     */
    destroy() {
        Object.values(this.timers).forEach(timer => {
            if (timer) clearInterval(timer);
        });
        
        this.metrics.errors.clear();
        this.metrics.aggregated.clear();
        this.metrics.alerts.clear();
        this.metrics.predictions.clear();
        
        console.log('Error Metrics System destroyed');
    }
}

module.exports = ErrorMetrics;