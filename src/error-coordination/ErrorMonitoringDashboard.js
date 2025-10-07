/**
 * ErrorMonitoringDashboard - Real-time error monitoring and visualization
 * Provides comprehensive dashboard for error coordination system
 */

class ErrorMonitoringDashboard {
    constructor(errorCoordination) {
        this.errorCoordination = errorCoordination;
        this.dashboardData = {
            metrics: {},
            recentErrors: [],
            activeAlerts: [],
            systemHealth: {},
            trends: {}
        };

        this.updateInterval = null;
        this.subscribers = new Set();
    }

    /**
     * Start real-time dashboard monitoring
     */
    async start(updateIntervalMs = 5000) {
        console.log('Starting Error Monitoring Dashboard...');

        // Initial data collection
        await this.collectDashboardData();

        // Start periodic updates
        this.updateInterval = setInterval(async () => {
            await this.collectDashboardData();
            this.notifySubscribers();
        }, updateIntervalMs);

        console.log(`Dashboard monitoring started (updating every ${updateIntervalMs / 1000}s)`);

        return this.dashboardData;
    }

    /**
     * Stop dashboard monitoring
     */
    stop() {
        if (this.updateInterval) {
            clearInterval(this.updateInterval);
            this.updateInterval = null;
            console.log('Dashboard monitoring stopped');
        }
    }

    /**
     * Collect comprehensive dashboard data
     */
    async collectDashboardData() {
        try {
            // Get system status
            const systemStatus = await this.errorCoordination.getSystemStatus();

            // Get error metrics
            this.dashboardData.metrics = {
                totalErrors: systemStatus.metrics.errorsHandled,
                activeErrors: systemStatus.activeErrors,
                recoveryRate: systemStatus.metrics.recoverySuccessRate,
                averageMTTR: systemStatus.metrics.averageMTTR,
                errorRate: systemStatus.metrics.currentErrorRate,
                cascadesPrevented: systemStatus.metrics.cascadesPrevented,
                systemHealth: systemStatus.status,
                uptime: systemStatus.uptime
            };

            // Get recent errors
            this.dashboardData.recentErrors = this.getRecentErrors(20);

            // Get active alerts
            this.dashboardData.activeAlerts = this.getActiveAlerts();

            // Get circuit breaker status
            this.dashboardData.circuitBreakers = systemStatus.circuitBreakers;

            // Get system health details
            this.dashboardData.systemHealth = {
                status: systemStatus.status,
                coordinator: systemStatus.coordinator,
                components: this.analyzeComponentHealth()
            };

            // Calculate trends
            this.dashboardData.trends = this.calculateTrends();

            // Add timestamp
            this.dashboardData.lastUpdate = new Date().toISOString();

            return this.dashboardData;

        } catch (error) {
            console.error('Failed to collect dashboard data:', error);
            return this.dashboardData;
        }
    }

    /**
     * Get recent errors from coordinator
     */
    getRecentErrors(limit = 20) {
        if (!this.errorCoordination.coordinator) {
            return [];
        }

        const errors = Array.from(this.errorCoordination.coordinator.state.errors.values())
            .sort((a, b) => b.timestamp - a.timestamp)
            .slice(0, limit)
            .map(error => ({
                id: error.id,
                type: error.type,
                severity: error.severity,
                status: error.status,
                message: error.error.message,
                timestamp: error.timestamp,
                recoveryAttempts: error.recoveryAttempts,
                correlations: error.correlations?.length || 0
            }));

        return errors;
    }

    /**
     * Get active alerts
     */
    getActiveAlerts() {
        const alerts = [];

        // Check error rate
        if (this.dashboardData.metrics.errorRate > 10) {
            alerts.push({
                type: 'high-error-rate',
                severity: 'critical',
                message: `High error rate: ${this.dashboardData.metrics.errorRate.toFixed(2)} errors/min`,
                timestamp: Date.now()
            });
        }

        // Check recovery rate
        if (this.dashboardData.metrics.recoveryRate < 0.8) {
            alerts.push({
                type: 'low-recovery-rate',
                severity: 'high',
                message: `Low recovery rate: ${(this.dashboardData.metrics.recoveryRate * 100).toFixed(1)}%`,
                timestamp: Date.now()
            });
        }

        // Check active errors
        if (this.dashboardData.metrics.activeErrors > 10) {
            alerts.push({
                type: 'high-active-errors',
                severity: 'high',
                message: `High number of active errors: ${this.dashboardData.metrics.activeErrors}`,
                timestamp: Date.now()
            });
        }

        // Check MTTR
        if (this.dashboardData.metrics.averageMTTR > 300000) { // 5 minutes
            alerts.push({
                type: 'high-mttr',
                severity: 'medium',
                message: `MTTR exceeds target: ${(this.dashboardData.metrics.averageMTTR / 60000).toFixed(1)} min`,
                timestamp: Date.now()
            });
        }

        // Check circuit breakers
        if (this.dashboardData.circuitBreakers) {
            const openBreakers = Object.entries(this.dashboardData.circuitBreakers)
                .filter(([_, breaker]) => breaker.state === 'open');

            if (openBreakers.length > 0) {
                alerts.push({
                    type: 'open-circuit-breakers',
                    severity: 'high',
                    message: `${openBreakers.length} circuit breaker(s) open: ${openBreakers.map(([name]) => name).join(', ')}`,
                    timestamp: Date.now()
                });
            }
        }

        return alerts;
    }

    /**
     * Analyze component health
     */
    analyzeComponentHealth() {
        const components = {
            errorCoordination: { status: 'healthy', score: 100 },
            circuitBreakers: { status: 'healthy', score: 100 },
            recoveryStrategies: { status: 'healthy', score: 100 },
            integration: { status: 'healthy', score: 100 }
        };

        // Adjust scores based on metrics
        if (this.dashboardData.metrics.errorRate > 10) {
            components.errorCoordination.score -= 30;
            components.errorCoordination.status = 'warning';
        }

        if (this.dashboardData.metrics.recoveryRate < 0.8) {
            components.recoveryStrategies.score -= 40;
            components.recoveryStrategies.status = 'critical';
        }

        // Check circuit breakers
        if (this.dashboardData.circuitBreakers) {
            const openCount = Object.values(this.dashboardData.circuitBreakers)
                .filter(breaker => breaker.state === 'open').length;

            if (openCount > 0) {
                components.circuitBreakers.score -= openCount * 20;
                components.circuitBreakers.status = openCount > 2 ? 'critical' : 'warning';
            }
        }

        return components;
    }

    /**
     * Calculate performance trends
     */
    calculateTrends() {
        // This would ideally use historical data
        // For now, return current state as baseline
        return {
            errorRate: {
                current: this.dashboardData.metrics.errorRate,
                trend: 'stable',
                change: 0
            },
            recoveryRate: {
                current: this.dashboardData.metrics.recoveryRate,
                trend: 'stable',
                change: 0
            },
            mttr: {
                current: this.dashboardData.metrics.averageMTTR,
                trend: 'stable',
                change: 0
            }
        };
    }

    /**
     * Generate dashboard summary
     */
    generateSummary() {
        const summary = {
            timestamp: new Date().toISOString(),
            overallHealth: this.dashboardData.systemHealth.status,
            metrics: {
                totalErrors: this.dashboardData.metrics.totalErrors,
                activeErrors: this.dashboardData.metrics.activeErrors,
                recoveryRate: `${(this.dashboardData.metrics.recoveryRate * 100).toFixed(1)}%`,
                errorRate: `${this.dashboardData.metrics.errorRate.toFixed(2)}/min`,
                mttr: `${(this.dashboardData.metrics.averageMTTR / 1000).toFixed(1)}s`,
                cascadesPrevented: this.dashboardData.metrics.cascadesPrevented
            },
            alerts: {
                critical: this.dashboardData.activeAlerts.filter(a => a.severity === 'critical').length,
                high: this.dashboardData.activeAlerts.filter(a => a.severity === 'high').length,
                medium: this.dashboardData.activeAlerts.filter(a => a.severity === 'medium').length
            },
            topErrors: this.dashboardData.recentErrors.slice(0, 5).map(e => ({
                type: e.type,
                severity: e.severity,
                status: e.status
            }))
        };

        return summary;
    }

    /**
     * Generate detailed report
     */
    async generateDetailedReport() {
        await this.collectDashboardData();

        const report = {
            generatedAt: new Date().toISOString(),
            summary: this.generateSummary(),
            metrics: this.dashboardData.metrics,
            recentErrors: this.dashboardData.recentErrors,
            activeAlerts: this.dashboardData.activeAlerts,
            systemHealth: this.dashboardData.systemHealth,
            circuitBreakers: this.dashboardData.circuitBreakers,
            trends: this.dashboardData.trends,
            recommendations: await this.generateRecommendations()
        };

        return report;
    }

    /**
     * Generate actionable recommendations
     */
    async generateRecommendations() {
        const recommendations = [];

        // Error rate recommendations
        if (this.dashboardData.metrics.errorRate > 10) {
            recommendations.push({
                priority: 'critical',
                category: 'error-rate',
                issue: 'Extremely high error rate detected',
                action: 'Immediate investigation required - check system logs and recent deployments',
                metric: `${this.dashboardData.metrics.errorRate.toFixed(2)} errors/min`
            });
        } else if (this.dashboardData.metrics.errorRate > 5) {
            recommendations.push({
                priority: 'high',
                category: 'error-rate',
                issue: 'Elevated error rate',
                action: 'Monitor closely and review error patterns',
                metric: `${this.dashboardData.metrics.errorRate.toFixed(2)} errors/min`
            });
        }

        // Recovery rate recommendations
        if (this.dashboardData.metrics.recoveryRate < 0.8) {
            recommendations.push({
                priority: 'critical',
                category: 'recovery',
                issue: 'Recovery success rate below acceptable threshold',
                action: 'Review and enhance recovery strategies immediately',
                metric: `${(this.dashboardData.metrics.recoveryRate * 100).toFixed(1)}% (target: 90%)`
            });
        } else if (this.dashboardData.metrics.recoveryRate < 0.9) {
            recommendations.push({
                priority: 'medium',
                category: 'recovery',
                issue: 'Recovery rate below target',
                action: 'Analyze failed recovery attempts and optimize strategies',
                metric: `${(this.dashboardData.metrics.recoveryRate * 100).toFixed(1)}% (target: 90%)`
            });
        }

        // MTTR recommendations
        if (this.dashboardData.metrics.averageMTTR > 600000) { // 10 minutes
            recommendations.push({
                priority: 'high',
                category: 'performance',
                issue: 'Mean Time To Recovery significantly exceeds target',
                action: 'Optimize recovery procedures and increase automation',
                metric: `${(this.dashboardData.metrics.averageMTTR / 60000).toFixed(1)} min (target: 5 min)`
            });
        } else if (this.dashboardData.metrics.averageMTTR > 300000) { // 5 minutes
            recommendations.push({
                priority: 'medium',
                category: 'performance',
                issue: 'MTTR exceeds target',
                action: 'Review recovery workflows for optimization opportunities',
                metric: `${(this.dashboardData.metrics.averageMTTR / 60000).toFixed(1)} min (target: 5 min)`
            });
        }

        // Circuit breaker recommendations
        if (this.dashboardData.circuitBreakers) {
            const openBreakers = Object.entries(this.dashboardData.circuitBreakers)
                .filter(([_, breaker]) => breaker.state === 'open');

            if (openBreakers.length > 0) {
                recommendations.push({
                    priority: 'critical',
                    category: 'circuit-breakers',
                    issue: `${openBreakers.length} circuit breaker(s) in open state`,
                    action: 'Investigate and fix underlying service issues immediately',
                    metric: openBreakers.map(([name]) => name).join(', ')
                });
            }
        }

        // Active errors recommendations
        if (this.dashboardData.metrics.activeErrors > 20) {
            recommendations.push({
                priority: 'critical',
                category: 'active-errors',
                issue: 'Extremely high number of active unresolved errors',
                action: 'Emergency triage required - prioritize critical errors',
                metric: `${this.dashboardData.metrics.activeErrors} active errors`
            });
        } else if (this.dashboardData.metrics.activeErrors > 10) {
            recommendations.push({
                priority: 'high',
                category: 'active-errors',
                issue: 'High number of active errors',
                action: 'Review and prioritize error resolution',
                metric: `${this.dashboardData.metrics.activeErrors} active errors`
            });
        }

        return recommendations;
    }

    /**
     * Print dashboard to console
     */
    printDashboard() {
        console.clear();
        console.log('\n╔════════════════════════════════════════════════════════════════╗');
        console.log('║           SYNAPSE ERROR COORDINATION DASHBOARD                 ║');
        console.log('╚════════════════════════════════════════════════════════════════╝\n');

        // System Health
        const healthEmoji = this.getHealthEmoji(this.dashboardData.systemHealth.status);
        console.log(`${healthEmoji} System Health: ${this.dashboardData.systemHealth.status.toUpperCase()}\n`);

        // Metrics
        console.log('📊 KEY METRICS');
        console.log('─────────────────────────────────────────────────────────────────');
        console.log(`  Total Errors Handled:     ${this.dashboardData.metrics.totalErrors}`);
        console.log(`  Active Errors:            ${this.dashboardData.metrics.activeErrors}`);
        console.log(`  Recovery Success Rate:    ${(this.dashboardData.metrics.recoveryRate * 100).toFixed(1)}%`);
        console.log(`  Current Error Rate:       ${this.dashboardData.metrics.errorRate.toFixed(2)}/min`);
        console.log(`  Average MTTR:             ${(this.dashboardData.metrics.averageMTTR / 1000).toFixed(1)}s`);
        console.log(`  Cascades Prevented:       ${this.dashboardData.metrics.cascadesPrevented}`);
        console.log(`  System Uptime:            ${Math.floor(this.dashboardData.metrics.uptime / 1000)}s\n`);

        // Active Alerts
        if (this.dashboardData.activeAlerts.length > 0) {
            console.log('🚨 ACTIVE ALERTS');
            console.log('─────────────────────────────────────────────────────────────────');
            this.dashboardData.activeAlerts.forEach(alert => {
                const emoji = this.getSeverityEmoji(alert.severity);
                console.log(`  ${emoji} [${alert.severity.toUpperCase()}] ${alert.message}`);
            });
            console.log();
        }

        // Recent Errors
        if (this.dashboardData.recentErrors.length > 0) {
            console.log('📋 RECENT ERRORS (Last 5)');
            console.log('─────────────────────────────────────────────────────────────────');
            this.dashboardData.recentErrors.slice(0, 5).forEach(error => {
                const statusEmoji = error.status === 'recovered' ? '✅' : '🔄';
                console.log(`  ${statusEmoji} [${error.severity}] ${error.type}: ${error.message.substring(0, 50)}...`);
            });
            console.log();
        }

        // Circuit Breakers
        if (this.dashboardData.circuitBreakers && Object.keys(this.dashboardData.circuitBreakers).length > 0) {
            console.log('⚡ CIRCUIT BREAKERS');
            console.log('─────────────────────────────────────────────────────────────────');
            Object.entries(this.dashboardData.circuitBreakers).forEach(([name, breaker]) => {
                const stateEmoji = breaker.state === 'CLOSED' ? '🟢' : breaker.state === 'OPEN' ? '🔴' : '🟡';
                console.log(`  ${stateEmoji} ${name}: ${breaker.state}`);
            });
            console.log();
        }

        console.log(`Last Updated: ${this.dashboardData.lastUpdate}\n`);
    }

    /**
     * Subscribe to dashboard updates
     */
    subscribe(callback) {
        this.subscribers.add(callback);
        return () => this.subscribers.delete(callback);
    }

    /**
     * Notify all subscribers of updates
     */
    notifySubscribers() {
        this.subscribers.forEach(callback => {
            try {
                callback(this.dashboardData);
            } catch (error) {
                console.error('Error notifying subscriber:', error);
            }
        });
    }

    /**
     * Get current dashboard data
     */
    getDashboardData() {
        return this.dashboardData;
    }

    /**
     * Utility: Get health emoji
     */
    getHealthEmoji(status) {
        const emojis = {
            'excellent': '🌟',
            'healthy': '✅',
            'warning': '⚠️',
            'degraded': '⚡',
            'critical': '🚨',
            'error': '❌'
        };
        return emojis[status] || '❔';
    }

    /**
     * Utility: Get severity emoji
     */
    getSeverityEmoji(severity) {
        const emojis = {
            'critical': '🚨',
            'high': '⚠️',
            'medium': '⚡',
            'low': 'ℹ️'
        };
        return emojis[severity] || 'ℹ️';
    }
}

module.exports = ErrorMonitoringDashboard;