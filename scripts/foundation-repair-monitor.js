#!/usr/bin/env node

/**
 * Foundation Repair Monitor
 * Real-time monitoring and coordination for Synapse foundation repair
 */

const http = require('http');
const io = require('socket.io-client');
const winston = require('winston');

// Configure logging
const logger = winston.createLogger({
    level: 'info',
    format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.colorize(),
        winston.format.simple()
    ),
    transports: [
        new winston.transports.Console(),
        new winston.transports.File({ 
            filename: './logs/foundation-repair-monitor.log' 
        })
    ]
});

class FoundationRepairMonitor {
    constructor(config = {}) {
        this.config = {
            synapseUrl: config.synapseUrl || 'http://localhost:8080',
            reconnectInterval: config.reconnectInterval || 5000,
            healthCheckInterval: config.healthCheckInterval || 30000,
            alertThresholds: {
                errorRate: config.errorRate || 10,
                criticalErrors: config.criticalErrors || 3,
                mttrThreshold: config.mttrThreshold || 300000 // 5 minutes
            },
            ...config
        };

        this.socket = null;
        this.isConnected = false;
        this.metrics = {
            startTime: Date.now(),
            totalErrors: 0,
            criticalErrors: 0,
            recoveries: 0,
            averageRecoveryTime: 0,
            systemStability: 'stable'
        };

        this.repairStatus = {
            active: false,
            currentPhase: 'idle',
            progress: 0,
            errors: [],
            startTime: null
        };
    }

    /**
     * Initialize monitoring connection
     */
    async initialize() {
        try {
            logger.info('🔍 Initializing Foundation Repair Monitor...');
            
            // Check if Synapse is running
            await this.checkSynapseHealth();
            
            // Connect to WebSocket
            await this.connectToSynapse();
            
            // Start health monitoring
            this.startHealthMonitoring();
            
            // Setup signal handlers
            this.setupSignalHandlers();
            
            logger.info('✅ Foundation Repair Monitor initialized successfully');
            
            return {
                success: true,
                message: 'Monitor initialized',
                timestamp: new Date().toISOString()
            };
            
        } catch (error) {
            logger.error('❌ Failed to initialize monitor:', error.message);
            throw error;
        }
    }

    /**
     * Connect to Synapse WebSocket
     */
    async connectToSynapse() {
        return new Promise((resolve, reject) => {
            this.socket = io(this.config.synapseUrl, {
                reconnection: true,
                reconnectionDelay: this.config.reconnectInterval,
                reconnectionAttempts: 10
            });

            this.socket.on('connect', () => {
                this.isConnected = true;
                logger.info('🔌 Connected to Synapse system');
                
                // Subscribe to foundation repair events
                this.socket.emit('subscribe', { service: 'foundation-repair' });
                
                resolve();
            });

            this.socket.on('disconnect', (reason) => {
                this.isConnected = false;
                logger.warn(`🔌 Disconnected from Synapse: ${reason}`);
            });

            this.socket.on('connect_error', (error) => {
                logger.error('🔌 Connection error:', error.message);
                if (!this.isConnected) {
                    reject(error);
                }
            });

            // Foundation repair event handlers
            this.setupEventHandlers();

            // Timeout for initial connection
            setTimeout(() => {
                if (!this.isConnected) {
                    reject(new Error('Connection timeout'));
                }
            }, 10000);
        });
    }

    /**
     * Setup WebSocket event handlers
     */
    setupEventHandlers() {
        // Foundation repair events
        this.socket.on('foundation_repair_started', (data) => {
            this.onRepairStarted(data);
        });

        this.socket.on('foundation_repair_phase', (data) => {
            this.onRepairPhase(data);
        });

        this.socket.on('foundation_repair_error', (data) => {
            this.onRepairError(data);
        });

        this.socket.on('foundation_repair_critical', (data) => {
            this.onCriticalError(data);
        });

        this.socket.on('foundation_repair_completed', (data) => {
            this.onRepairCompleted(data);
        });

        this.socket.on('foundation_repair_stopped', (data) => {
            this.onRepairStopped(data);
        });

        // System events
        this.socket.on('system_status', (data) => {
            this.onSystemStatus(data);
        });

        this.socket.on('health_update', (data) => {
            this.onHealthUpdate(data);
        });

        // Error coordination events
        this.socket.on('error_detected', (data) => {
            this.onErrorDetected(data);
        });

        this.socket.on('error_recovered', (data) => {
            this.onErrorRecovered(data);
        });
    }

    /**
     * Event handlers
     */
    onRepairStarted(data) {
        this.repairStatus = {
            active: true,
            currentPhase: 'initialization',
            progress: 0,
            errors: [],
            startTime: data.timestamp
        };

        logger.info('🔧 Foundation repair started', {
            timestamp: data.timestamp,
            options: data.options
        });

        this.broadcastAlert('Foundation repair process initiated', 'info');
    }

    onRepairPhase(data) {
        this.repairStatus.currentPhase = data.phase;
        this.repairStatus.progress = data.progress;

        logger.info(`🔧 Repair phase: ${data.phase} (${data.progress.toFixed(1)}%)`, {
            phase: data.phase,
            progress: data.progress,
            timestamp: data.timestamp
        });

        // Check for stuck phases
        if (this.isPhaseStuck(data.phase)) {
            this.broadcastAlert(`Repair phase ${data.phase} appears stuck`, 'warning');
        }
    }

    onRepairError(data) {
        this.metrics.totalErrors++;
        this.repairStatus.errors.push(data);

        logger.warn(`⚠️ Repair error detected: ${data.type}`, {
            errorId: data.errorId,
            type: data.type,
            severity: data.severity,
            timestamp: data.timestamp
        });

        // Alert if error rate is high
        if (this.calculateErrorRate() > this.config.alertThresholds.errorRate) {
            this.broadcastAlert('High error rate detected during repair', 'warning');
        }
    }

    onCriticalError(data) {
        this.metrics.criticalErrors++;
        
        logger.error(`🚨 CRITICAL repair error: ${data.message}`, {
            errorId: data.errorId,
            message: data.message,
            timestamp: data.timestamp
        });

        this.broadcastAlert(`CRITICAL ERROR: ${data.message}`, 'critical');

        // Consider emergency shutdown if too many critical errors
        if (this.metrics.criticalErrors >= this.config.alertThresholds.criticalErrors) {
            this.broadcastAlert('Multiple critical errors detected - consider emergency shutdown', 'critical');
        }
    }

    onRepairCompleted(data) {
        const duration = data.duration;
        const hours = Math.floor(duration / 3600000);
        const minutes = Math.floor((duration % 3600000) / 60000);

        logger.info('✅ Foundation repair completed successfully', {
            duration: `${hours}h ${minutes}m`,
            errors: data.summary.errors,
            recoveries: data.summary.recoveries,
            systemStability: data.summary.systemStability
        });

        this.repairStatus.active = false;
        this.broadcastAlert('Foundation repair completed successfully', 'success');
        
        // Generate completion report
        this.generateCompletionReport(data);
    }

    onRepairStopped(data) {
        logger.info('🛑 Foundation repair stopped', {
            duration: data.duration,
            errors: data.errors,
            recoveries: data.recoveries
        });

        this.repairStatus.active = false;
        this.broadcastAlert('Foundation repair process stopped', 'info');
    }

    onSystemStatus(data) {
        logger.debug('📊 System status update', {
            services: data.services?.length || 0,
            uptime: data.uptime
        });
    }

    onHealthUpdate(data) {
        if (data.overall !== 'healthy') {
            logger.warn(`🏥 System health degraded: ${data.overall}`);
            this.broadcastAlert(`System health: ${data.overall}`, 'warning');
        }
    }

    onErrorDetected(data) {
        logger.debug(`🔍 Error detected: ${data.type}`, {
            severity: data.severity,
            timestamp: data.timestamp
        });
    }

    onErrorRecovered(data) {
        this.metrics.recoveries++;
        logger.info(`🔄 Error recovered: ${data.errorId}`, {
            recoveryTime: data.recoveryTime
        });
    }

    /**
     * Check Synapse system health
     */
    async checkSynapseHealth() {
        return new Promise((resolve, reject) => {
            const request = http.get(`${this.config.synapseUrl}/health`, (res) => {
                let data = '';
                res.on('data', chunk => data += chunk);
                res.on('end', () => {
                    try {
                        const health = JSON.parse(data);
                        if (health.overall === 'healthy' || health.overall === 'degraded') {
                            logger.info('✅ Synapse system is responsive');
                            resolve(health);
                        } else {
                            reject(new Error(`Synapse system unhealthy: ${health.overall}`));
                        }
                    } catch (error) {
                        reject(new Error('Invalid health response'));
                    }
                });
            });

            request.on('error', (error) => {
                reject(new Error(`Cannot reach Synapse system: ${error.message}`));
            });

            request.setTimeout(5000, () => {
                request.destroy();
                reject(new Error('Health check timeout'));
            });
        });
    }

    /**
     * Start periodic health monitoring
     */
    startHealthMonitoring() {
        setInterval(async () => {
            if (!this.isConnected) return;

            try {
                await this.performHealthCheck();
            } catch (error) {
                logger.error('Health check failed:', error.message);
            }
        }, this.config.healthCheckInterval);
    }

    /**
     * Perform comprehensive health check
     */
    async performHealthCheck() {
        try {
            const health = await this.checkSynapseHealth();
            
            // Check error coordination status
            const request = http.get(`${this.config.synapseUrl}/error-coordination/status`, (res) => {
                let data = '';
                res.on('data', chunk => data += chunk);
                res.on('end', () => {
                    try {
                        const status = JSON.parse(data);
                        this.updateMetrics(status);
                    } catch (error) {
                        logger.warn('Failed to parse error coordination status');
                    }
                });
            });

            request.on('error', () => {
                logger.warn('Error coordination status unavailable');
            });

        } catch (error) {
            logger.error('Health check failed:', error.message);
            this.broadcastAlert('System health check failed', 'warning');
        }
    }

    /**
     * Update metrics from system status
     */
    updateMetrics(status) {
        if (status.metrics) {
            this.metrics.averageRecoveryTime = status.metrics.averageMTTR || 0;
            this.metrics.systemStability = status.status || 'unknown';
        }
    }

    /**
     * Calculate current error rate
     */
    calculateErrorRate() {
        const timeWindow = 300000; // 5 minutes
        const now = Date.now();
        const recentErrors = this.repairStatus.errors.filter(
            error => now - new Date(error.timestamp).getTime() <= timeWindow
        );
        
        return recentErrors.length / 5; // errors per minute
    }

    /**
     * Check if repair phase is stuck
     */
    isPhaseStuck(phase) {
        // Simple heuristic: if same phase for more than 10 minutes
        const stuckThreshold = 600000; // 10 minutes
        const lastPhaseTime = this.lastPhaseTime || Date.now();
        
        if (Date.now() - lastPhaseTime > stuckThreshold) {
            return true;
        }
        
        this.lastPhaseTime = Date.now();
        return false;
    }

    /**
     * Broadcast alert
     */
    broadcastAlert(message, level) {
        const alert = {
            message,
            level,
            timestamp: new Date().toISOString(),
            source: 'foundation-repair-monitor'
        };

        logger.info(`🚨 ALERT [${level.toUpperCase()}]: ${message}`);
        
        // Could integrate with external alerting systems here
        // (Slack, email, PagerDuty, etc.)
    }

    /**
     * Generate completion report
     */
    generateCompletionReport(data) {
        const report = {
            completedAt: data.timestamp,
            duration: data.duration,
            summary: data.summary,
            metrics: this.metrics,
            phases: this.repairStatus.phases || [],
            recommendations: this.generateRecommendations()
        };

        logger.info('📋 Foundation repair completion report generated', report);
        
        // Save report to file
        const fs = require('fs');
        const reportPath = `./logs/foundation-repair-report-${Date.now()}.json`;
        fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
        
        logger.info(`📋 Report saved to: ${reportPath}`);
    }

    /**
     * Generate recommendations based on repair results
     */
    generateRecommendations() {
        const recommendations = [];

        if (this.metrics.totalErrors > 5) {
            recommendations.push('Consider reviewing error-prone components for stability improvements');
        }

        if (this.metrics.criticalErrors > 0) {
            recommendations.push('Investigate root causes of critical errors to prevent recurrence');
        }

        if (this.metrics.averageRecoveryTime > this.config.alertThresholds.mttrThreshold) {
            recommendations.push('Optimize recovery procedures to reduce mean time to recovery');
        }

        return recommendations;
    }

    /**
     * Setup signal handlers for graceful shutdown
     */
    setupSignalHandlers() {
        process.on('SIGTERM', () => this.shutdown('SIGTERM'));
        process.on('SIGINT', () => this.shutdown('SIGINT'));
    }

    /**
     * Graceful shutdown
     */
    async shutdown(signal) {
        logger.info(`🛑 Received ${signal}, shutting down monitor...`);
        
        if (this.socket) {
            this.socket.disconnect();
        }
        
        logger.info('✅ Foundation repair monitor shutdown complete');
        process.exit(0);
    }
}

// Main execution
async function main() {
    const config = {
        synapseUrl: process.env.SYNAPSE_URL || 'http://localhost:8080',
        reconnectInterval: parseInt(process.env.RECONNECT_INTERVAL) || 5000,
        healthCheckInterval: parseInt(process.env.HEALTH_CHECK_INTERVAL) || 30000,
        errorRate: parseInt(process.env.ERROR_RATE_THRESHOLD) || 10,
        criticalErrors: parseInt(process.env.CRITICAL_ERROR_THRESHOLD) || 3,
        mttrThreshold: parseInt(process.env.MTTR_THRESHOLD) || 300000
    };

    try {
        const monitor = new FoundationRepairMonitor(config);
        await monitor.initialize();
        
        logger.info('🔍 Foundation Repair Monitor is running...');
        logger.info(`📊 Monitoring Synapse at: ${config.synapseUrl}`);
        
    } catch (error) {
        logger.error('💥 Failed to start Foundation Repair Monitor:', error.message);
        process.exit(1);
    }
}

if (require.main === module) {
    main();
}

module.exports = FoundationRepairMonitor;