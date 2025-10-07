/**
 * SystemHealthCheck - Comprehensive system health monitoring and validation
 * Provides end-to-end health checks for the error coordination system
 */

class SystemHealthCheck {
    constructor(errorCoordination) {
        this.errorCoordination = errorCoordination;
        this.healthHistory = [];
        this.lastCheck = null;
        this.checkInterval = null;
    }

    /**
     * Perform comprehensive system health check
     */
    async performHealthCheck() {
        const startTime = Date.now();
        const healthReport = {
            timestamp: new Date().toISOString(),
            overallStatus: 'healthy',
            score: 100,
            components: {},
            metrics: {},
            issues: [],
            recommendations: []
        };

        try {
            // Check error coordination system
            healthReport.components.errorCoordination = await this.checkErrorCoordination();
            
            // Check circuit breakers
            healthReport.components.circuitBreakers = await this.checkCircuitBreakers();
            
            // Check recovery strategies
            healthReport.components.recoveryStrategies = await this.checkRecoveryStrategies();
            
            // Check system resources
            healthReport.components.systemResources = await this.checkSystemResources();
            
            // Check error patterns
            healthReport.components.errorPatterns = await this.checkErrorPatterns();
            
            // Calculate overall health score
            healthReport.score = this.calculateOverallScore(healthReport.components);
            healthReport.overallStatus = this.determineOverallStatus(healthReport.score);
            
            // Generate recommendations
            healthReport.recommendations = this.generateHealthRecommendations(healthReport);
            
            // Record performance metrics
            healthReport.metrics = {
                checkDuration: Date.now() - startTime,
                memoryUsage: process.memoryUsage(),
                systemUptime: process.uptime()
            };

            // Store in history
            this.healthHistory.push(healthReport);
            if (this.healthHistory.length > 100) {
                this.healthHistory = this.healthHistory.slice(-100);
            }

            this.lastCheck = healthReport;
            return healthReport;

        } catch (error) {
            console.error('Health check failed:', error);
            return {
                ...healthReport,
                overallStatus: 'error',
                score: 0,
                error: error.message
            };
        }
    }

    /**
     * Check error coordination system health
     */
    async checkErrorCoordination() {
        const component = {
            name: 'Error Coordination',
            status: 'healthy',
            score: 100,
            checks: {}
        };

        try {
            // Check if system is initialized
            component.checks.initialized = {
                status: this.errorCoordination.isInitialized ? 'pass' : 'fail',
                message: this.errorCoordination.isInitialized ? 'System initialized' : 'System not initialized'
            };

            // Check error handling capability
            const testErrorId = await this.errorCoordination.handleError(
                'health-check',
                new Error('Health check test'),
                { healthCheck: true, test: true }
            );
            
            component.checks.errorHandling = {
                status: testErrorId ? 'pass' : 'fail',
                message: testErrorId ? 'Error handling working' : 'Error handling failed',
                errorId: testErrorId?.errorId
            };

            // Check system status
            const systemStatus = await this.errorCoordination.getSystemStatus();
            component.checks.systemStatus = {
                status: systemStatus ? 'pass' : 'fail',
                message: systemStatus ? 'System status available' : 'Cannot get system status',
                data: systemStatus
            };

            // Calculate component score
            const passCount = Object.values(component.checks).filter(check => check.status === 'pass').length;
            const totalChecks = Object.keys(component.checks).length;
            component.score = Math.floor((passCount / totalChecks) * 100);
            component.status = component.score >= 80 ? 'healthy' : component.score >= 50 ? 'warning' : 'critical';

        } catch (error) {
            component.status = 'error';
            component.score = 0;
            component.error = error.message;
        }

        return component;
    }

    /**
     * Check circuit breaker system health
     */
    async checkCircuitBreakers() {
        const component = {
            name: 'Circuit Breakers',
            status: 'healthy',
            score: 100,
            checks: {}
        };

        try {
            // Check circuit breaker manager
            const cbManager = this.errorCoordination.circuitBreakerManager;
            component.checks.manager = {
                status: cbManager ? 'pass' : 'fail',
                message: cbManager ? 'Circuit breaker manager available' : 'Circuit breaker manager not found'
            };

            if (cbManager) {
                // Get circuit breaker metrics
                const metrics = cbManager.getAllMetrics();
                component.checks.metrics = {
                    status: 'pass',
                    message: `${metrics.global.totalBreakers} circuit breakers active`,
                    data: metrics.global
                };

                // Check for concerning states
                if (metrics.global.openBreakers > 0) {
                    component.checks.openBreakers = {
                        status: 'warning',
                        message: `${metrics.global.openBreakers} circuit breakers are open`
                    };
                    component.score -= 20;
                }

                // Test circuit breaker creation
                const testBreaker = cbManager.getBreaker('health-check-test');
                component.checks.creation = {
                    status: testBreaker ? 'pass' : 'fail',
                    message: testBreaker ? 'Circuit breaker creation working' : 'Circuit breaker creation failed'
                };

                // Cleanup test breaker
                if (testBreaker) {
                    cbManager.removeBreaker('health-check-test');
                }
            }

            // Determine component status
            component.status = component.score >= 80 ? 'healthy' : component.score >= 50 ? 'warning' : 'critical';

        } catch (error) {
            component.status = 'error';
            component.score = 0;
            component.error = error.message;
        }

        return component;
    }

    /**
     * Check recovery strategies health
     */
    async checkRecoveryStrategies() {
        const component = {
            name: 'Recovery Strategies',
            status: 'healthy',
            score: 100,
            checks: {}
        };

        try {
            // Check recovery strategies instance
            const recoveryStrategies = this.errorCoordination.recoveryStrategies;
            component.checks.instance = {
                status: recoveryStrategies ? 'pass' : 'fail',
                message: recoveryStrategies ? 'Recovery strategies available' : 'Recovery strategies not found'
            };

            if (recoveryStrategies) {
                // Check configuration
                component.checks.configuration = {
                    status: recoveryStrategies.config ? 'pass' : 'fail',
                    message: recoveryStrategies.config ? 'Configuration loaded' : 'Configuration missing'
                };

                // Check backup directory access
                try {
                    const fs = require('fs').promises;
                    await fs.access(recoveryStrategies.config.backupPath);
                    component.checks.backupAccess = {
                        status: 'pass',
                        message: 'Backup directory accessible'
                    };
                } catch (error) {
                    component.checks.backupAccess = {
                        status: 'warning',
                        message: 'Backup directory not accessible'
                    };
                    component.score -= 10;
                }
            }

        } catch (error) {
            component.status = 'error';
            component.score = 0;
            component.error = error.message;
        }

        return component;
    }

    /**
     * Check system resources
     */
    async checkSystemResources() {
        const component = {
            name: 'System Resources',
            status: 'healthy',
            score: 100,
            checks: {}
        };

        try {
            // Check memory usage
            const memUsage = process.memoryUsage();
            const totalMem = memUsage.heapTotal;
            const usedMem = memUsage.heapUsed;
            const memoryUsagePercent = (usedMem / totalMem) * 100;

            component.checks.memory = {
                status: memoryUsagePercent < 80 ? 'pass' : memoryUsagePercent < 90 ? 'warning' : 'critical',
                message: `Memory usage: ${memoryUsagePercent.toFixed(1)}%`,
                data: { used: usedMem, total: totalMem, percent: memoryUsagePercent }
            };

            if (memoryUsagePercent >= 90) {
                component.score -= 30;
            } else if (memoryUsagePercent >= 80) {
                component.score -= 15;
            }

            // Check CPU usage (approximation based on event loop delay)
            const start = process.hrtime.bigint();
            await new Promise(resolve => setTimeout(resolve, 100));
            const delay = Number(process.hrtime.bigint() - start) / 1000000 - 100;

            component.checks.eventLoop = {
                status: delay < 50 ? 'pass' : delay < 100 ? 'warning' : 'critical',
                message: `Event loop delay: ${delay.toFixed(2)}ms`,
                data: { delay }
            };

            if (delay >= 100) {
                component.score -= 25;
            } else if (delay >= 50) {
                component.score -= 10;
            }

            // Check uptime
            const uptime = process.uptime();
            component.checks.uptime = {
                status: 'pass',
                message: `System uptime: ${Math.floor(uptime / 3600)}h ${Math.floor((uptime % 3600) / 60)}m`,
                data: { uptime }
            };

            // Determine component status
            component.status = component.score >= 80 ? 'healthy' : component.score >= 50 ? 'warning' : 'critical';

        } catch (error) {
            component.status = 'error';
            component.score = 0;
            component.error = error.message;
        }

        return component;
    }

    /**
     * Check error patterns for anomalies
     */
    async checkErrorPatterns() {
        const component = {
            name: 'Error Patterns',
            status: 'healthy',
            score: 100,
            checks: {}
        };

        try {
            // Get system status for error metrics
            const systemStatus = await this.errorCoordination.getSystemStatus();
            
            if (systemStatus && systemStatus.metrics) {
                // Check error rate
                const errorRate = systemStatus.metrics.currentErrorRate || 0;
                component.checks.errorRate = {
                    status: errorRate < 5 ? 'pass' : errorRate < 10 ? 'warning' : 'critical',
                    message: `Error rate: ${errorRate.toFixed(2)} errors/minute`,
                    data: { errorRate }
                };

                if (errorRate >= 10) {
                    component.score -= 40;
                } else if (errorRate >= 5) {
                    component.score -= 20;
                }

                // Check recovery rate
                const recoveryRate = systemStatus.metrics.recoverySuccessRate || 1;
                component.checks.recoveryRate = {
                    status: recoveryRate >= 0.9 ? 'pass' : recoveryRate >= 0.8 ? 'warning' : 'critical',
                    message: `Recovery rate: ${(recoveryRate * 100).toFixed(1)}%`,
                    data: { recoveryRate }
                };

                if (recoveryRate < 0.8) {
                    component.score -= 30;
                } else if (recoveryRate < 0.9) {
                    component.score -= 15;
                }

                // Check active errors
                const activeErrors = systemStatus.activeErrors || 0;
                component.checks.activeErrors = {
                    status: activeErrors < 5 ? 'pass' : activeErrors < 10 ? 'warning' : 'critical',
                    message: `Active errors: ${activeErrors}`,
                    data: { activeErrors }
                };

                if (activeErrors >= 10) {
                    component.score -= 25;
                } else if (activeErrors >= 5) {
                    component.score -= 10;
                }

                // Check MTTR
                const mttr = systemStatus.metrics.averageMTTR || 0;
                const mttrMinutes = mttr / 60000;
                component.checks.mttr = {
                    status: mttrMinutes < 5 ? 'pass' : mttrMinutes < 10 ? 'warning' : 'critical',
                    message: `MTTR: ${mttrMinutes.toFixed(1)} minutes`,
                    data: { mttr, mttrMinutes }
                };

                if (mttrMinutes >= 10) {
                    component.score -= 20;
                } else if (mttrMinutes >= 5) {
                    component.score -= 10;
                }
            }

            // Determine component status
            component.status = component.score >= 80 ? 'healthy' : component.score >= 50 ? 'warning' : 'critical';

        } catch (error) {
            component.status = 'error';
            component.score = 0;
            component.error = error.message;
        }

        return component;
    }

    /**
     * Calculate overall health score
     */
    calculateOverallScore(components) {
        const scores = Object.values(components).map(comp => comp.score);
        const totalScore = scores.reduce((sum, score) => sum + score, 0);
        return Math.floor(totalScore / scores.length);
    }

    /**
     * Determine overall status based on score
     */
    determineOverallStatus(score) {
        if (score >= 90) return 'excellent';
        if (score >= 80) return 'healthy';
        if (score >= 60) return 'warning';
        if (score >= 40) return 'degraded';
        return 'critical';
    }

    /**
     * Generate health-based recommendations
     */
    generateHealthRecommendations(healthReport) {
        const recommendations = [];

        // Check each component for specific recommendations
        Object.entries(healthReport.components).forEach(([name, component]) => {
            if (component.status === 'critical') {
                recommendations.push({
                    priority: 'critical',
                    component: name,
                    issue: `${name} is in critical state`,
                    action: 'Immediate attention required - check error logs and system resources'
                });
            } else if (component.status === 'warning') {
                recommendations.push({
                    priority: 'high',
                    component: name,
                    issue: `${name} showing warning signs`,
                    action: 'Monitor closely and consider preventive maintenance'
                });
            }

            // Specific component recommendations
            if (name === 'System Resources') {
                const memCheck = component.checks.memory;
                if (memCheck && memCheck.status !== 'pass') {
                    recommendations.push({
                        priority: 'high',
                        component: name,
                        issue: 'High memory usage detected',
                        action: 'Consider restarting services or increasing memory allocation'
                    });
                }

                const eventLoopCheck = component.checks.eventLoop;
                if (eventLoopCheck && eventLoopCheck.status !== 'pass') {
                    recommendations.push({
                        priority: 'medium',
                        component: name,
                        issue: 'Event loop delay detected',
                        action: 'Check for blocking operations and optimize code'
                    });
                }
            }

            if (name === 'Error Patterns') {
                const errorRateCheck = component.checks.errorRate;
                if (errorRateCheck && errorRateCheck.status === 'critical') {
                    recommendations.push({
                        priority: 'critical',
                        component: name,
                        issue: 'Extremely high error rate',
                        action: 'Investigate root cause immediately - possible system failure'
                    });
                }

                const recoveryRateCheck = component.checks.recoveryRate;
                if (recoveryRateCheck && recoveryRateCheck.status !== 'pass') {
                    recommendations.push({
                        priority: 'high',
                        component: name,
                        issue: 'Low recovery success rate',
                        action: 'Review and improve recovery strategies and automation'
                    });
                }
            }
        });

        return recommendations;
    }

    /**
     * Start continuous health monitoring
     */
    startContinuousMonitoring(intervalMs = 300000) { // 5 minutes default
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
        }

        this.checkInterval = setInterval(async () => {
            try {
                await this.performHealthCheck();
            } catch (error) {
                console.error('Continuous health check failed:', error);
            }
        }, intervalMs);

        console.log(`Continuous health monitoring started (${intervalMs / 1000}s interval)`);
    }

    /**
     * Stop continuous health monitoring
     */
    stopContinuousMonitoring() {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
            this.checkInterval = null;
            console.log('Continuous health monitoring stopped');
        }
    }

    /**
     * Get health history
     */
    getHealthHistory() {
        return this.healthHistory;
    }

    /**
     * Get latest health report
     */
    getLatestHealth() {
        return this.lastCheck;
    }

    /**
     * Generate health trend analysis
     */
    analyzeTrends() {
        if (this.healthHistory.length < 2) {
            return { trend: 'insufficient-data', message: 'Need more health check data for trend analysis' };
        }

        const recent = this.healthHistory.slice(-5);
        const older = this.healthHistory.slice(-10, -5);

        if (older.length === 0) {
            return { trend: 'insufficient-data', message: 'Need more historical data for comparison' };
        }

        const recentAvgScore = recent.reduce((sum, report) => sum + report.score, 0) / recent.length;
        const olderAvgScore = older.reduce((sum, report) => sum + report.score, 0) / older.length;

        const scoreDiff = recentAvgScore - olderAvgScore;

        let trend, message;
        if (scoreDiff > 5) {
            trend = 'improving';
            message = `Health score improving (${scoreDiff.toFixed(1)} point increase)`;
        } else if (scoreDiff < -5) {
            trend = 'degrading';
            message = `Health score degrading (${Math.abs(scoreDiff).toFixed(1)} point decrease)`;
        } else {
            trend = 'stable';
            message = 'Health score stable';
        }

        return {
            trend,
            message,
            recentAverage: recentAvgScore,
            previousAverage: olderAvgScore,
            change: scoreDiff
        };
    }

    /**
     * Cleanup resources
     */
    destroy() {
        this.stopContinuousMonitoring();
        this.healthHistory = [];
        this.lastCheck = null;
        console.log('System Health Check destroyed');
    }
}

module.exports = SystemHealthCheck;