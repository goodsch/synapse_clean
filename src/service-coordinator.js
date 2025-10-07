/**
 * Service Coordinator for Synapse
 * Manages startup and coordination of Cortex (Python) and NeuroGarden (Vue.js) services
 */

const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const { logger } = require('./index.js');

class ServiceCoordinator {
    constructor() {
        this.services = new Map();
        this.shutdownInProgress = false;
        
        // Service configurations
        this.serviceConfigs = {
            cortex: {
                name: 'Cortex Engine',
                command: 'python',
                args: ['main.py'],
                cwd: path.join(__dirname, 'cortex'),
                env: {
                    ...process.env,
                    PYTHONPATH: path.join(__dirname, 'cortex'),
                    CORTEX_PORT: process.env.CORTEX_PORT || '8000',
                    NODE_ENV: process.env.NODE_ENV || 'development'
                },
                healthCheck: {
                    url: `http://localhost:${process.env.CORTEX_PORT || 8000}/api/v1/processing/health`,
                    interval: 10000,
                    timeout: 5000
                },
                restartDelay: 3000,
                maxRestarts: 5
            },
            
            neurogarden: {
                name: 'NeuroGarden Frontend',
                command: 'npm',
                args: ['run', 'dev'],
                cwd: path.join(__dirname, 'neurogarden'),
                env: {
                    ...process.env,
                    NEUROGARDEN_PORT: process.env.NEUROGARDEN_PORT || '5173',
                    NODE_ENV: process.env.NODE_ENV || 'development'
                },
                healthCheck: {
                    url: `http://localhost:${process.env.NEUROGARDEN_PORT || 5173}`,
                    interval: 15000,
                    timeout: 5000
                },
                restartDelay: 5000,
                maxRestarts: 3
            }
        };
    }

    /**
     * Start all services
     */
    async startAll() {
        logger.info('🚀 Starting all Synapse services...');
        
        try {
            // Start services in order
            await this.startService('cortex');
            
            // Wait a bit for Cortex to fully initialize
            await this.sleep(3000);
            
            await this.startService('neurogarden');
            
            // Setup health monitoring
            this.setupHealthMonitoring();
            
            logger.info('✅ All services started successfully');
            
        } catch (error) {
            logger.error('❌ Failed to start services:', error);
            throw error;
        }
    }

    /**
     * Start a specific service
     */
    async startService(serviceName) {
        if (this.services.has(serviceName)) {
            logger.warn(`⚠️ Service ${serviceName} is already running`);
            return;
        }

        const config = this.serviceConfigs[serviceName];
        if (!config) {
            throw new Error(`Unknown service: ${serviceName}`);
        }

        logger.info(`🔄 Starting ${config.name}...`, {
            command: config.command,
            args: config.args,
            cwd: config.cwd
        });

        // Check if the service directory exists
        if (!fs.existsSync(config.cwd)) {
            throw new Error(`Service directory does not exist: ${config.cwd}`);
        }

        // Spawn the process
        const process = spawn(config.command, config.args, {
            cwd: config.cwd,
            env: config.env,
            stdio: ['pipe', 'pipe', 'pipe']
        });

        // Create service object
        const service = {
            name: config.name,
            process,
            config,
            status: 'starting',
            restartCount: 0,
            lastRestart: null,
            healthCheckInterval: null
        };

        // Handle process events
        this.setupProcessHandlers(serviceName, service);

        // Store service
        this.services.set(serviceName, service);

        // Wait for service to be ready
        await this.waitForServiceReady(serviceName, 30000);

        logger.info(`✅ ${config.name} started successfully`, {
            pid: process.pid,
            port: config.env.CORTEX_PORT || config.env.NEUROGARDEN_PORT
        });
    }

    /**
     * Setup process event handlers
     */
    setupProcessHandlers(serviceName, service) {
        const { process, config } = service;

        // Handle stdout
        process.stdout.on('data', (data) => {
            const output = data.toString().trim();
            if (output) {
                logger.info(`[${serviceName}] ${output}`);
            }
        });

        // Handle stderr
        process.stderr.on('data', (data) => {
            const output = data.toString().trim();
            if (output) {
                // Don't treat all stderr as errors (some services log info to stderr)
                if (output.toLowerCase().includes('error') || output.toLowerCase().includes('exception')) {
                    logger.error(`[${serviceName}] ${output}`);
                } else {
                    logger.info(`[${serviceName}] ${output}`);
                }
            }
        });

        // Handle process exit
        process.on('exit', (code, signal) => {
            logger.warn(`[${serviceName}] Process exited`, { code, signal });
            
            service.status = 'stopped';
            
            // Clear health check interval
            if (service.healthCheckInterval) {
                clearInterval(service.healthCheckInterval);
                service.healthCheckInterval = null;
            }

            // Attempt restart if not shutting down
            if (!this.shutdownInProgress && code !== 0 && service.restartCount < config.maxRestarts) {
                this.scheduleRestart(serviceName, service);
            } else if (service.restartCount >= config.maxRestarts) {
                logger.error(`[${serviceName}] Max restart attempts reached`);
            }
        });

        // Handle process errors
        process.on('error', (error) => {
            logger.error(`[${serviceName}] Process error:`, error);
            service.status = 'error';
        });
    }

    /**
     * Schedule service restart
     */
    scheduleRestart(serviceName, service) {
        const { config } = service;
        
        logger.info(`🔄 Scheduling restart for ${config.name} in ${config.restartDelay}ms`);
        
        setTimeout(async () => {
            try {
                service.restartCount++;
                service.lastRestart = new Date();
                
                logger.info(`🔄 Restarting ${config.name} (attempt ${service.restartCount}/${config.maxRestarts})`);
                
                // Remove from services map
                this.services.delete(serviceName);
                
                // Start the service again
                await this.startService(serviceName);
                
            } catch (error) {
                logger.error(`❌ Failed to restart ${config.name}:`, error);
            }
        }, config.restartDelay);
    }

    /**
     * Wait for service to be ready
     */
    async waitForServiceReady(serviceName, timeout = 30000) {
        const service = this.services.get(serviceName);
        if (!service) {
            throw new Error(`Service ${serviceName} not found`);
        }

        const startTime = Date.now();
        
        return new Promise((resolve, reject) => {
            const checkReady = async () => {
                // Check if process is still running
                if (service.process.exitCode !== null) {
                    reject(new Error(`Service ${serviceName} exited during startup`));
                    return;
                }

                // Check timeout
                if (Date.now() - startTime > timeout) {
                    reject(new Error(`Service ${serviceName} failed to start within ${timeout}ms`));
                    return;
                }

                // For now, just wait a reasonable amount of time
                // In production, we'd implement actual health checks
                if (Date.now() - startTime > 5000) {
                    service.status = 'running';
                    resolve();
                    return;
                }

                // Try again in 1 second
                setTimeout(checkReady, 1000);
            };

            checkReady();
        });
    }

    /**
     * Setup health monitoring for all services
     */
    setupHealthMonitoring() {
        for (const [serviceName, service] of this.services) {
            const { config } = service;
            
            if (config.healthCheck) {
                service.healthCheckInterval = setInterval(async () => {
                    try {
                        await this.performHealthCheck(serviceName);
                    } catch (error) {
                        logger.warn(`Health check failed for ${serviceName}:`, error.message);
                    }
                }, config.healthCheck.interval);
            }
        }
    }

    /**
     * Perform health check for a service
     */
    async performHealthCheck(serviceName) {
        const service = this.services.get(serviceName);
        if (!service || service.status !== 'running') {
            return;
        }

        const { config } = service;
        const { healthCheck } = config;

        if (!healthCheck) {
            return;
        }

        // Simple implementation - in production, use actual HTTP requests
        const isHealthy = service.process.exitCode === null;
        
        if (!isHealthy && service.status === 'running') {
            logger.warn(`❌ Health check failed for ${serviceName}`);
            service.status = 'unhealthy';
        } else if (isHealthy && service.status === 'unhealthy') {
            logger.info(`✅ Health check recovered for ${serviceName}`);
            service.status = 'running';
        }
    }

    /**
     * Get service status
     */
    getServiceStatus(serviceName) {
        const service = this.services.get(serviceName);
        if (!service) {
            return { status: 'not_running' };
        }

        return {
            name: service.name,
            status: service.status,
            pid: service.process.pid,
            restartCount: service.restartCount,
            lastRestart: service.lastRestart,
            uptime: service.process.pid ? Math.floor((Date.now() - service.process.spawnargs?.timestamp || Date.now()) / 1000) : 0
        };
    }

    /**
     * Get all services status
     */
    getAllServicesStatus() {
        const status = {};
        
        for (const serviceName of Object.keys(this.serviceConfigs)) {
            status[serviceName] = this.getServiceStatus(serviceName);
        }
        
        return status;
    }

    /**
     * Stop a specific service
     */
    async stopService(serviceName) {
        const service = this.services.get(serviceName);
        if (!service) {
            logger.warn(`⚠️ Service ${serviceName} is not running`);
            return;
        }

        logger.info(`🛑 Stopping ${service.name}...`);

        // Clear health check interval
        if (service.healthCheckInterval) {
            clearInterval(service.healthCheckInterval);
            service.healthCheckInterval = null;
        }

        // Kill the process
        if (service.process && service.process.exitCode === null) {
            service.process.kill('SIGTERM');
            
            // Wait for graceful shutdown
            await this.sleep(3000);
            
            // Force kill if still running
            if (service.process.exitCode === null) {
                logger.warn(`⚠️ Force killing ${service.name}`);
                service.process.kill('SIGKILL');
            }
        }

        // Remove from services
        this.services.delete(serviceName);
        
        logger.info(`✅ ${service.name} stopped`);
    }

    /**
     * Stop all services
     */
    async stopAll() {
        if (this.shutdownInProgress) {
            return;
        }
        
        this.shutdownInProgress = true;
        logger.info('🛑 Stopping all services...');

        // Stop services in reverse order
        const serviceNames = Array.from(this.services.keys()).reverse();
        
        for (const serviceName of serviceNames) {
            try {
                await this.stopService(serviceName);
            } catch (error) {
                logger.error(`❌ Error stopping ${serviceName}:`, error);
            }
        }

        logger.info('✅ All services stopped');
    }

    /**
     * Restart a specific service
     */
    async restartService(serviceName) {
        logger.info(`🔄 Restarting service: ${serviceName}`);
        
        await this.stopService(serviceName);
        await this.sleep(2000);
        await this.startService(serviceName);
        
        logger.info(`✅ Service ${serviceName} restarted`);
    }

    /**
     * Sleep utility
     */
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Handle graceful shutdown
process.on('SIGTERM', async () => {
    if (serviceCoordinator) {
        await serviceCoordinator.stopAll();
    }
    process.exit(0);
});

process.on('SIGINT', async () => {
    if (serviceCoordinator) {
        await serviceCoordinator.stopAll();
    }
    process.exit(0);
});

// Export for use in main application
module.exports = { ServiceCoordinator };

// If run directly, start all services
if (require.main === module) {
    const serviceCoordinator = new ServiceCoordinator();
    
    serviceCoordinator.startAll().catch((error) => {
        logger.error('💥 Failed to start services:', error);
        process.exit(1);
    });
}