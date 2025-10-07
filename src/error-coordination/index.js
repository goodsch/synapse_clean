/**
 * Error Coordination System - Main Entry Point
 * Comprehensive error handling and recovery coordination for Synapse
 */

const ErrorCoordinator = require('./ErrorCoordinator');
const RecoveryStrategies = require('./RecoveryStrategies');
const { CircuitBreaker, CircuitBreakerManager } = require('./CircuitBreaker');
const fs = require('fs').promises;
const path = require('path');

class SynapseErrorCoordination {
    constructor(config = {}) {
        this.config = this.loadConfiguration(config);
        this.coordinator = null;
        this.recoveryStrategies = null;
        this.circuitBreakerManager = null;
        this.isInitialized = false;
        this.globalErrorHandlers = new Map();
        
        // Metrics tracking
        this.metrics = {
            startTime: Date.now(),
            errorsHandled: 0,
            recoverySuccessCount: 0,
            cascadesPrevented: 0,
            mttrHistory: [],
            systemHealth: 'healthy'
        };
    }

    /**
     * Initialize the error coordination system
     */
    async initialize() {
        try {
            console.log('Initializing Synapse Error Coordination System...');
            
            // Create necessary directories
            await this.ensureDirectories();
            
            // Initialize core components
            this.coordinator = new ErrorCoordinator(this.config.errorCoordination);
            this.recoveryStrategies = new RecoveryStrategies(this.config.recoveryStrategies);
            this.circuitBreakerManager = new CircuitBreakerManager();
            
            // Setup event listeners
            this.setupEventListeners();
            
            // Initialize monitoring
            await this.initializeMonitoring();
            
            // Setup global error handlers
            this.setupGlobalHandlers();
            
            this.isInitialized = true;
            console.log('Error Coordination System initialized successfully');
            
            // Initial health check
            await this.performSystemHealthCheck();
            
            return {
                success: true,
                message: 'Error coordination system initialized',
                timestamp: new Date().toISOString()
            };
            
        } catch (error) {
            console.error('Failed to initialize error coordination system:', error);
            throw new Error(`Error coordination initialization failed: ${error.message}`);
        }
    }

    /**
     * Handle errors from external systems
     */
    async handleError(errorType, error, context = {}) {
        if (!this.isInitialized) {
            console.warn('Error coordination system not initialized, queuing error');
            return this.queueError(errorType, error, context);
        }

        try {
            this.metrics.errorsHandled++;
            
            // Enhanced context with system information
            const enhancedContext = {
                ...context,
                timestamp: Date.now(),
                systemState: await this.getSystemState(),
                errorSource: 'external'
            };

            // Handle through coordinator
            const errorId = await this.coordinator.handleError(errorType, error, enhancedContext);
            
            // Update metrics
            await this.updateMetrics(errorId);
            
            return {
                errorId,
                status: 'handled',
                timestamp: new Date().toISOString()
            };
            
        } catch (handlingError) {
            console.error('Failed to handle error:', handlingError);
            return this.escalateToFailsafe(errorType, error, handlingError);
        }
    }

    /**
     * Create protected execution wrapper with circuit breaker
     */
    protect(operationName, operation, options = {}) {
        const breaker = this.circuitBreakerManager.getBreaker(operationName, {
            failureThreshold: options.failureThreshold || 5,
            recoveryTimeout: options.recoveryTimeout || 60000,
            ...options
        });

        return async (...args) => {
            return breaker.execute(
                () => operation(...args),
                options.fallback
            );
        };
    }

    /**
     * Register custom error handler
     */
    registerErrorHandler(errorType, handler) {
        if (!this.globalErrorHandlers.has(errorType)) {
            this.globalErrorHandlers.set(errorType, []);
        }
        this.globalErrorHandlers.get(errorType).push(handler);
    }

    /**
     * Get comprehensive system status
     */
    async getSystemStatus() {
        if (!this.isInitialized) {
            return { status: 'not-initialized' };
        }

        const coordinatorHealth = await this.coordinator.performHealthCheck();
        const circuitBreakerMetrics = this.circuitBreakerManager.getAllMetrics();
        
        return {
            status: this.metrics.systemHealth,
            initialized: this.isInitialized,
            uptime: Date.now() - this.metrics.startTime,
            metrics: {
                errorsHandled: this.metrics.errorsHandled,
                recoverySuccessRate: this.calculateRecoverySuccessRate(),
                cascadesPrevented: this.metrics.cascadesPrevented,
                averageMTTR: this.calculateAverageMTTR(),
                currentErrorRate: this.calculateCurrentErrorRate()
            },
            coordinator: coordinatorHealth,
            circuitBreakers: circuitBreakerMetrics,
            activeErrors: this.coordinator ? this.coordinator.state.errors.size : 0,
            timestamp: new Date().toISOString()
        };
    }

    /**
     * Generate comprehensive error report
     */
    async generateReport() {
        if (!this.isInitialized) {
            throw new Error('Error coordination system not initialized');
        }

        const coordinatorReport = await this.coordinator.generateErrorReport();
        const systemStatus = await this.getSystemStatus();
        
        const report = {
            generatedAt: new Date().toISOString(),
            systemStatus,
            coordinatorReport,
            circuitBreakerMetrics: this.circuitBreakerManager.getAllMetrics(),
            recommendations: await this.generateRecommendations(),
            actionItems: await this.generateActionItems()
        };

        // Save report
        await this.saveReport(report);
        
        return report;
    }

    /**
     * Perform emergency shutdown procedures
     */
    async emergencyShutdown(reason) {
        console.log(`Initiating emergency shutdown: ${reason}`);
        
        try {
            // Generate final report
            const finalReport = await this.generateReport();
            
            // Save critical state
            await this.saveCriticalState();
            
            // Cleanup resources
            if (this.coordinator) {
                this.coordinator.destroy();
            }
            
            if (this.circuitBreakerManager) {
                this.circuitBreakerManager.destroy();
            }
            
            this.isInitialized = false;
            
            return {
                success: true,
                reason,
                finalReport,
                timestamp: new Date().toISOString()
            };
            
        } catch (error) {
            console.error('Emergency shutdown failed:', error);
            throw error;
        }
    }

    // Private methods
    loadConfiguration(config) {
        const defaultConfig = {
            errorCoordination: {
                errorDetectionThreshold: 30000,
                recoverySuccessRate: 0.90,
                cascadePreventionRate: 1.0,
                falsePositiveRate: 0.05,
                mttrTarget: 300000,
                maxRetryAttempts: 3,
                circuitBreakerThreshold: 5
            },
            recoveryStrategies: {
                backupPath: path.join(__dirname, '../../backups'),
                maxRollbackDepth: 5,
                serviceRestartTimeout: 30000,
                dataRepairAttempts: 3
            },
            monitoring: {
                healthCheckInterval: 30000,
                metricsCollectionInterval: 60000,
                reportGenerationInterval: 300000
            },
            paths: {
                backupDirectory: './backups',
                logDirectory: './logs',
                configDirectory: './config',
                stateDirectory: './memory'
            }
        };

        return { ...defaultConfig, ...config };
    }

    async ensureDirectories() {
        const dirs = [
            this.config.paths.backupDirectory,
            this.config.paths.logDirectory,
            path.join(this.config.paths.logDirectory, 'error-coordination'),
            path.join(this.config.paths.configDirectory, 'error-coordination')
        ];

        for (const dir of dirs) {
            try {
                await fs.mkdir(dir, { recursive: true });
            } catch (error) {
                if (error.code !== 'EEXIST') {
                    throw error;
                }
            }
        }
    }

    setupEventListeners() {
        // Coordinator events
        this.coordinator.on('error-detected', (errorEntry) => {
            this.onErrorDetected(errorEntry);
        });

        this.coordinator.on('error-recovered', (errorEntry) => {
            this.onErrorRecovered(errorEntry);
        });

        this.coordinator.on('cascade-prevented', (errorEntry) => {
            this.onCascadePrevented(errorEntry);
        });

        this.coordinator.on('health-check', (health) => {
            this.updateSystemHealth(health);
        });

        // Global error event handling
        this.coordinator.on('patterns-updated', (patterns) => {
            this.onPatternsUpdated(patterns);
        });
    }

    async initializeMonitoring() {
        // Start periodic monitoring
        this.monitoringInterval = setInterval(async () => {
            await this.performPeriodicMonitoring();
        }, this.config.monitoring.healthCheckInterval);

        // Start metrics collection
        this.metricsInterval = setInterval(async () => {
            await this.collectMetrics();
        }, this.config.monitoring.metricsCollectionInterval);

        // Start report generation
        this.reportInterval = setInterval(async () => {
            await this.generatePeriodicReport();
        }, this.config.monitoring.reportGenerationInterval);
    }

    setupGlobalHandlers() {
        // Unhandled rejection handler
        process.on('unhandledRejection', async (reason, promise) => {
            await this.handleError('unhandledRejection', {
                reason: reason.toString(),
                promise: promise.toString()
            }, { critical: true });
        });

        // Uncaught exception handler
        process.on('uncaughtException', async (error) => {
            await this.handleError('uncaughtException', error, { critical: true });
            
            // Log critical error and attempt graceful shutdown
            console.error('Critical uncaught exception:', error);
            await this.emergencyShutdown('uncaughtException');
            process.exit(1);
        });
    }

    // Event handlers
    onErrorDetected(errorEntry) {
        console.log(`Error detected: ${errorEntry.id} (${errorEntry.type})`);
        
        // Execute custom handlers
        const handlers = this.globalErrorHandlers.get(errorEntry.type) || [];
        handlers.forEach(handler => {
            try {
                handler(errorEntry);
            } catch (handlerError) {
                console.error('Error in custom handler:', handlerError);
            }
        });
    }

    onErrorRecovered(errorEntry) {
        this.metrics.recoverySuccessCount++;
        console.log(`Error recovered: ${errorEntry.id}`);
    }

    onCascadePrevented(errorEntry) {
        this.metrics.cascadesPrevented++;
        console.log(`Cascade prevented for error: ${errorEntry.id}`);
    }

    updateSystemHealth(health) {
        this.metrics.systemHealth = health.status;
    }

    onPatternsUpdated(patterns) {
        console.log('Error patterns updated, analyzing for prevention opportunities...');
    }

    // Utility methods
    async getSystemState() {
        return {
            timestamp: Date.now(),
            memoryUsage: process.memoryUsage(),
            uptime: process.uptime(),
            cpuUsage: process.cpuUsage()
        };
    }

    async performSystemHealthCheck() {
        if (!this.coordinator) {
            return { status: 'not-initialized' };
        }

        try {
            const health = await this.coordinator.performHealthCheck();
            console.log(`System health check completed: ${health.status}`);

            // Update metrics
            this.metrics.systemHealth = health.status;

            // Alert if unhealthy
            if (health.status === 'critical') {
                console.error('CRITICAL: System health is in critical state');
            } else if (health.status === 'degraded') {
                console.warn('WARNING: System health is degraded');
            }

            return health;
        } catch (error) {
            console.error('Health check failed:', error);
            return {
                status: 'error',
                error: error.message,
                timestamp: new Date().toISOString()
            };
        }
    }

    async generateRecommendations() {
        if (!this.coordinator) {
            return [];
        }

        const recommendations = [];
        const systemStatus = await this.getSystemStatus();

        // Recovery rate recommendations
        if (systemStatus.metrics.recoverySuccessRate < 0.90) {
            recommendations.push({
                priority: 'high',
                category: 'recovery',
                message: 'Recovery success rate below target (90%)',
                action: 'Review and improve recovery strategies',
                metrics: { current: systemStatus.metrics.recoverySuccessRate, target: 0.90 }
            });
        }

        // Error rate recommendations
        if (systemStatus.metrics.currentErrorRate > 10) {
            recommendations.push({
                priority: 'high',
                category: 'error-rate',
                message: 'High error rate detected',
                action: 'Investigate root causes and implement preventive measures',
                metrics: { current: systemStatus.metrics.currentErrorRate, threshold: 10 }
            });
        }

        // MTTR recommendations
        if (systemStatus.metrics.averageMTTR > this.config.errorCoordination.mttrTarget) {
            recommendations.push({
                priority: 'medium',
                category: 'performance',
                message: 'Mean Time To Recovery exceeds target',
                action: 'Optimize recovery procedures and automation',
                metrics: {
                    current: systemStatus.metrics.averageMTTR,
                    target: this.config.errorCoordination.mttrTarget
                }
            });
        }

        // Circuit breaker recommendations
        const openBreakers = Object.entries(systemStatus.circuitBreakers)
            .filter(([_, breaker]) => breaker.state === 'open');

        if (openBreakers.length > 0) {
            recommendations.push({
                priority: 'high',
                category: 'circuit-breakers',
                message: `${openBreakers.length} circuit breaker(s) currently open`,
                action: 'Review affected services and implement fixes',
                metrics: { openBreakers: openBreakers.map(([name]) => name) }
            });
        }

        // System health recommendations
        if (systemStatus.status === 'degraded') {
            recommendations.push({
                priority: 'high',
                category: 'health',
                message: 'System health is degraded',
                action: 'Investigate system load, error patterns, and resource constraints',
                metrics: { status: systemStatus.status }
            });
        } else if (systemStatus.status === 'critical') {
            recommendations.push({
                priority: 'critical',
                category: 'health',
                message: 'CRITICAL: System health requires immediate attention',
                action: 'Emergency investigation and recovery procedures needed',
                metrics: { status: systemStatus.status }
            });
        }

        return recommendations;
    }

    async generateActionItems() {
        if (!this.coordinator) {
            return [];
        }

        const actionItems = [];
        const systemStatus = await this.getSystemStatus();

        // Active errors that need attention
        if (systemStatus.activeErrors > 0) {
            actionItems.push({
                id: `action-active-errors-${Date.now()}`,
                priority: 'high',
                title: 'Resolve active errors',
                description: `${systemStatus.activeErrors} error(s) currently active and require resolution`,
                dueDate: new Date(Date.now() + 3600000).toISOString(), // 1 hour
                assignee: 'error-coordination-team',
                category: 'immediate'
            });
        }

        // Recovery failures
        const recoveryRate = systemStatus.metrics.recoverySuccessRate;
        if (recoveryRate < 0.90) {
            actionItems.push({
                id: `action-recovery-rate-${Date.now()}`,
                priority: 'medium',
                title: 'Improve recovery success rate',
                description: `Current rate: ${(recoveryRate * 100).toFixed(1)}%, target: 90%`,
                dueDate: new Date(Date.now() + 86400000).toISOString(), // 24 hours
                assignee: 'recovery-team',
                category: 'improvement'
            });
        }

        // High error rate
        if (systemStatus.metrics.currentErrorRate > 10) {
            actionItems.push({
                id: `action-error-prevention-${Date.now()}`,
                priority: 'high',
                title: 'Implement error prevention measures',
                description: `Error rate: ${systemStatus.metrics.currentErrorRate.toFixed(2)}/min exceeds threshold`,
                dueDate: new Date(Date.now() + 7200000).toISOString(), // 2 hours
                assignee: 'prevention-team',
                category: 'prevention'
            });
        }

        // Circuit breaker maintenance
        const openBreakers = Object.entries(systemStatus.circuitBreakers)
            .filter(([_, breaker]) => breaker.state === 'open');

        if (openBreakers.length > 0) {
            openBreakers.forEach(([name, breaker]) => {
                actionItems.push({
                    id: `action-breaker-${name}-${Date.now()}`,
                    priority: 'high',
                    title: `Fix circuit breaker: ${name}`,
                    description: `Circuit breaker open since ${new Date(breaker.lastFailure).toISOString()}`,
                    dueDate: new Date(Date.now() + 1800000).toISOString(), // 30 minutes
                    assignee: 'service-team',
                    category: 'recovery'
                });
            });
        }

        return actionItems;
    }

    calculateRecoverySuccessRate() {
        if (this.metrics.errorsHandled === 0) return 1.0;
        return this.metrics.recoverySuccessCount / this.metrics.errorsHandled;
    }

    calculateAverageMTTR() {
        if (this.metrics.mttrHistory.length === 0) return 0;
        const sum = this.metrics.mttrHistory.reduce((a, b) => a + b, 0);
        return sum / this.metrics.mttrHistory.length;
    }

    calculateCurrentErrorRate() {
        const timeWindow = 300000; // 5 minutes
        const currentTime = Date.now();
        const recentErrors = Array.from(this.coordinator.state.errors.values())
            .filter(error => currentTime - error.timestamp <= timeWindow);

        return recentErrors.length / 5; // errors per minute
    }

    async saveReport(report) {
        const filename = `error-report-${Date.now()}.json`;
        const filepath = path.join(this.config.paths.logDirectory, 'error-coordination', filename);

        await fs.writeFile(filepath, JSON.stringify(report, null, 2));
        console.log(`Error report saved: ${filepath}`);
    }

    async updateMetrics(errorId) {
        const errorEntry = this.coordinator.state.errors.get(errorId);
        if (!errorEntry) return;

        // Update MTTR if error was recovered
        if (errorEntry.status === 'recovered') {
            const mttr = Date.now() - errorEntry.timestamp;
            this.metrics.mttrHistory.push(mttr);

            // Keep only last 100 MTTR measurements
            if (this.metrics.mttrHistory.length > 100) {
                this.metrics.mttrHistory.shift();
            }
        }
    }

    async queueError(errorType, error, context) {
        // Queue error for processing after initialization
        if (!this.errorQueue) {
            this.errorQueue = [];
        }

        this.errorQueue.push({ errorType, error, context, timestamp: Date.now() });
        console.log(`Error queued for processing: ${errorType}`);

        return {
            status: 'queued',
            message: 'Error queued for processing after initialization'
        };
    }

    async escalateToFailsafe(errorType, error, handlingError) {
        console.error('CRITICAL: Error handling failed, escalating to failsafe');
        console.error('Original error:', error);
        console.error('Handling error:', handlingError);

        // Log to emergency file
        try {
            const logPath = path.join(this.config.paths.logDirectory, 'error-coordination', 'failsafe.log');
            const logEntry = {
                timestamp: new Date().toISOString(),
                errorType,
                originalError: error.toString(),
                handlingError: handlingError.toString()
            };

            await fs.appendFile(logPath, JSON.stringify(logEntry) + '\n');
        } catch (logError) {
            console.error('Failed to log to failsafe:', logError);
        }

        return {
            status: 'failsafe',
            errorType,
            message: 'Escalated to failsafe handling',
            timestamp: new Date().toISOString()
        };
    }

    async performPeriodicMonitoring() {
        if (!this.isInitialized) return;

        try {
            await this.performSystemHealthCheck();
        } catch (error) {
            console.error('Periodic monitoring failed:', error);
        }
    }

    async collectMetrics() {
        if (!this.isInitialized) return;

        try {
            const systemStatus = await this.getSystemStatus();
            // Metrics collection logic here
            console.log(`Metrics collected at ${new Date().toISOString()}`);
        } catch (error) {
            console.error('Metrics collection failed:', error);
        }
    }

    async generatePeriodicReport() {
        if (!this.isInitialized) return;

        try {
            const report = await this.generateReport();
            console.log('Periodic report generated:', report.generatedAt);
        } catch (error) {
            console.error('Periodic report generation failed:', error);
        }
    }

    async saveCriticalState() {
        try {
            const statePath = path.join(this.config.paths.stateDirectory, 'error-coordination-state.json');
            const state = {
                timestamp: new Date().toISOString(),
                metrics: this.metrics,
                activeErrors: this.coordinator ? Array.from(this.coordinator.state.errors.entries()) : [],
                circuitBreakers: this.circuitBreakerManager ? this.circuitBreakerManager.getAllMetrics() : {}
            };

            await fs.writeFile(statePath, JSON.stringify(state, null, 2));
            console.log('Critical state saved:', statePath);
        } catch (error) {
            console.error('Failed to save critical state:', error);
        }
    }

    // Cleanup
    destroy() {
        if (this.monitoringInterval) clearInterval(this.monitoringInterval);
        if (this.metricsInterval) clearInterval(this.metricsInterval);
        if (this.reportInterval) clearInterval(this.reportInterval);

        if (this.coordinator) this.coordinator.destroy();
        if (this.circuitBreakerManager) this.circuitBreakerManager.destroy();

        this.isInitialized = false;
    }
}

// Export main class and utilities
module.exports = {
    SynapseErrorCoordination,
    ErrorCoordinator,
    RecoveryStrategies,
    CircuitBreaker,
    CircuitBreakerManager
};

// Export convenience factory function
module.exports.createErrorCoordination = (config) => {
    return new SynapseErrorCoordination(config);
};