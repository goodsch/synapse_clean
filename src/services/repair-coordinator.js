/**
 * Synapse Repair Coordinator
 * Orchestrates foundation repairs with real-time monitoring
 * Synthesizes multi-agent insights for autonomous repair
 */

const { EventEmitter } = require('events');
const { spawn } = require('child_process');
const fs = require('fs').promises;
const path = require('path');
const SynapseContextManager = require('../context-manager');

class RepairCoordinator extends EventEmitter {
    constructor(options = {}) {
        super();
        
        this.config = {
            basePath: options.basePath || '/home/chris/dev/projects/claude/synapse',
            repairScript: options.repairScript || '/home/chris/dev/projects/claude/synapse/scripts/foundation-repair.sh',
            maxRetries: options.maxRetries || 3,
            retryDelay: options.retryDelay || 5000,
            healthCheckInterval: options.healthCheckInterval || 30000,
            ...options
        };
        
        this.contextManager = new SynapseContextManager({
            basePath: this.config.basePath,
            memoryNamespace: 'synapse/repair'
        });
        
        this.repairState = {
            isRunning: false,
            currentPhase: null,
            attemptsCount: 0,
            lastRepair: null,
            serviceStatus: {},
            errors: [],
            successMetrics: {
                repairsCompleted: 0,
                averageRepairTime: 0,
                successRate: 0
            }
        };
        
        this.serviceEndpoints = {
            postgres: { port: 5432, healthCheck: () => this.checkPostgres() },
            neo4j: { port: 7474, healthCheck: () => this.checkNeo4j() },
            redis: { port: 6379, healthCheck: () => this.checkRedis() },
            qdrant: { port: 6333, healthCheck: () => this.checkQdrant() },
            cortex: { port: 8000, healthCheck: () => this.checkCortex() },
            neurogarden: { port: 5173, healthCheck: () => this.checkNeuroGarden() }
        };
        
        this.initialize();
    }
    
    /**
     * Initialize repair coordinator
     */
    async initialize() {
        try {
            await this.contextManager.initialize();
            
            // Load previous repair state
            await this.loadRepairHistory();
            
            // Start health monitoring
            this.startHealthMonitoring();
            
            // Setup repair triggers
            this.setupRepairTriggers();
            
            this.emit('initialized', { timestamp: Date.now() });
        } catch (error) {
            this.emit('error', { type: 'initialization', error });
        }
    }
    
    /**
     * Execute comprehensive foundation repair
     */
    async executeRepair(options = {}) {
        if (this.repairState.isRunning) {
            return {
                success: false,
                message: 'Repair already in progress',
                currentPhase: this.repairState.currentPhase
            };
        }
        
        const repairId = `repair-${Date.now()}`;
        const startTime = Date.now();
        
        this.repairState.isRunning = true;
        this.repairState.attemptsCount++;
        this.repairState.currentPhase = 'initialization';
        this.repairState.errors = [];
        
        try {
            this.emit('repairStarted', { repairId, timestamp: startTime });
            
            // Pre-repair diagnostics
            await this.performDiagnostics(repairId);
            
            // Execute repair script
            const repairResult = await this.executeRepairScript(repairId);
            
            // Post-repair validation
            const validationResult = await this.validateRepair(repairId);
            
            // Update success metrics
            await this.updateSuccessMetrics(startTime, true);
            
            // Store repair context
            await this.storeRepairContext(repairId, {
                success: true,
                duration: Date.now() - startTime,
                repairOutput: repairResult,
                validation: validationResult
            });
            
            this.repairState.lastRepair = {
                id: repairId,
                timestamp: Date.now(),
                success: true,
                duration: Date.now() - startTime
            };
            
            this.emit('repairCompleted', {
                repairId,
                success: true,
                duration: Date.now() - startTime,
                serviceStatus: this.repairState.serviceStatus
            });
            
            return {
                success: true,
                repairId,
                duration: Date.now() - startTime,
                serviceStatus: this.repairState.serviceStatus,
                validation: validationResult
            };
            
        } catch (error) {
            // Handle repair failure
            await this.handleRepairFailure(repairId, error, startTime);
            
            return {
                success: false,
                repairId,
                error: error.message,
                duration: Date.now() - startTime,
                retryAvailable: this.repairState.attemptsCount < this.config.maxRetries
            };
            
        } finally {
            this.repairState.isRunning = false;
            this.repairState.currentPhase = null;
        }
    }
    
    /**
     * Perform comprehensive system diagnostics
     */
    async performDiagnostics(repairId) {
        this.repairState.currentPhase = 'diagnostics';
        
        const diagnostics = {
            timestamp: Date.now(),
            repairId,
            services: {},
            processes: {},
            ports: {},
            filesystem: {},
            issues: []
        };
        
        // Check service status
        for (const [serviceName, config] of Object.entries(this.serviceEndpoints)) {
            try {
                const status = await config.healthCheck();
                diagnostics.services[serviceName] = status;
                
                if (!status.healthy) {
                    diagnostics.issues.push({
                        type: 'service_unhealthy',
                        service: serviceName,
                        details: status.error || 'Unknown health issue'
                    });
                }
            } catch (error) {
                diagnostics.services[serviceName] = {
                    healthy: false,
                    error: error.message
                };
                diagnostics.issues.push({
                    type: 'service_check_failed',
                    service: serviceName,
                    error: error.message
                });
            }
        }
        
        // Check for port conflicts
        const portConflicts = await this.checkPortConflicts();
        diagnostics.ports = portConflicts;
        
        if (portConflicts.conflicts.length > 0) {
            diagnostics.issues.push({
                type: 'port_conflicts',
                conflicts: portConflicts.conflicts
            });
        }
        
        // Check for fragmented processes
        const processCheck = await this.checkFragmentedProcesses();
        diagnostics.processes = processCheck;
        
        if (processCheck.fragmented.length > 0) {
            diagnostics.issues.push({
                type: 'fragmented_processes',
                processes: processCheck.fragmented
            });
        }
        
        // Store diagnostics
        await this.contextManager.storeContext(
            `repair/${repairId}/diagnostics`,
            diagnostics,
            { tags: ['diagnostics', 'repair'], source: 'repair-coordinator' }
        );
        
        this.emit('diagnosticsCompleted', {
            repairId,
            issueCount: diagnostics.issues.length,
            services: Object.keys(diagnostics.services).length
        });
        
        return diagnostics;
    }
    
    /**
     * Execute the repair script with monitoring
     */
    async executeRepairScript(repairId) {
        this.repairState.currentPhase = 'execution';
        
        return new Promise((resolve, reject) => {
            const repairProcess = spawn('bash', [this.config.repairScript], {
                cwd: this.config.basePath,
                env: { ...process.env, REPAIR_ID: repairId },
                stdio: ['pipe', 'pipe', 'pipe']
            });
            
            let stdout = '';
            let stderr = '';
            
            repairProcess.stdout.on('data', (data) => {
                const output = data.toString();
                stdout += output;
                
                // Emit real-time progress
                this.emit('repairProgress', {
                    repairId,
                    output: output.trim(),
                    timestamp: Date.now()
                });
                
                // Parse phase information
                const phaseMatch = output.match(/=== PHASE (\d+):/i);
                if (phaseMatch) {
                    this.repairState.currentPhase = `phase-${phaseMatch[1]}`;
                    this.emit('phaseChanged', {
                        repairId,
                        phase: this.repairState.currentPhase
                    });
                }
            });
            
            repairProcess.stderr.on('data', (data) => {
                const error = data.toString();
                stderr += error;
                
                this.emit('repairError', {
                    repairId,
                    error: error.trim(),
                    timestamp: Date.now()
                });
            });
            
            repairProcess.on('close', (code) => {
                if (code === 0) {
                    resolve({
                        success: true,
                        stdout,
                        stderr,
                        exitCode: code
                    });
                } else {
                    reject(new Error(`Repair script failed with exit code ${code}\nStderr: ${stderr}`));
                }
            });
            
            repairProcess.on('error', (error) => {
                reject(new Error(`Failed to start repair script: ${error.message}`));
            });
        });
    }
    
    /**
     * Validate repair success
     */
    async validateRepair(repairId) {
        this.repairState.currentPhase = 'validation';
        
        const validation = {
            timestamp: Date.now(),
            repairId,
            services: {},
            overall: true,
            score: 0,
            maxScore: Object.keys(this.serviceEndpoints).length
        };
        
        // Re-check all services
        for (const [serviceName, config] of Object.entries(this.serviceEndpoints)) {
            try {
                const status = await config.healthCheck();
                validation.services[serviceName] = status;
                
                if (status.healthy) {
                    validation.score++;
                } else {
                    validation.overall = false;
                }
                
                // Update service status
                this.repairState.serviceStatus[serviceName] = status;
                
            } catch (error) {
                validation.services[serviceName] = {
                    healthy: false,
                    error: error.message
                };
                validation.overall = false;
            }
        }
        
        validation.successRate = (validation.score / validation.maxScore) * 100;
        
        this.emit('validationCompleted', {
            repairId,
            success: validation.overall,
            successRate: validation.successRate,
            servicesHealthy: validation.score
        });
        
        return validation;
    }
    
    /**
     * Handle repair failure with retry logic
     */
    async handleRepairFailure(repairId, error, startTime) {
        this.repairState.errors.push({
            timestamp: Date.now(),
            repairId,
            error: error.message,
            phase: this.repairState.currentPhase
        });
        
        // Update failure metrics
        await this.updateSuccessMetrics(startTime, false);
        
        // Store failure context
        await this.storeRepairContext(repairId, {
            success: false,
            error: error.message,
            duration: Date.now() - startTime,
            phase: this.repairState.currentPhase
        });
        
        this.emit('repairFailed', {
            repairId,
            error: error.message,
            attemptsRemaining: this.config.maxRetries - this.repairState.attemptsCount
        });
        
        // Schedule retry if attempts remain
        if (this.repairState.attemptsCount < this.config.maxRetries) {
            setTimeout(() => {
                this.executeRepair({ retry: true, previousFailure: error.message });
            }, this.config.retryDelay);
        }
    }
    
    /**
     * Start continuous health monitoring
     */
    startHealthMonitoring() {
        this.healthMonitorInterval = setInterval(async () => {
            try {
                const healthSnapshot = await this.performHealthSnapshot();
                
                // Check if repair is needed
                const needsRepair = this.analyzeHealthForRepairNeeds(healthSnapshot);
                
                if (needsRepair && !this.repairState.isRunning) {
                    this.emit('repairTriggered', {
                        reason: 'health_monitoring',
                        issues: needsRepair.issues
                    });
                    
                    // Auto-trigger repair
                    await this.executeRepair({ trigger: 'auto-health-check' });
                }
                
            } catch (error) {
                this.emit('healthMonitorError', { error });
            }
        }, this.config.healthCheckInterval);
    }
    
    /**
     * Setup repair triggers based on system events
     */
    setupRepairTriggers() {
        // Context manager error trigger
        this.contextManager.on('error', (errorEvent) => {
            if (errorEvent.type === 'sync' || errorEvent.type === 'storage') {
                this.emit('repairTriggered', {
                    reason: 'context_manager_error',
                    details: errorEvent
                });
            }
        });
        
        // Service failure trigger
        this.on('serviceFailure', (event) => {
            if (!this.repairState.isRunning) {
                this.executeRepair({ trigger: 'service_failure', service: event.service });
            }
        });
    }
    
    /**
     * Get comprehensive repair status
     */
    getRepairStatus() {
        return {
            isRunning: this.repairState.isRunning,
            currentPhase: this.repairState.currentPhase,
            attemptsCount: this.repairState.attemptsCount,
            lastRepair: this.repairState.lastRepair,
            serviceStatus: this.repairState.serviceStatus,
            recentErrors: this.repairState.errors.slice(-5),
            successMetrics: this.repairState.successMetrics,
            healthMonitoring: !!this.healthMonitorInterval
        };
    }
    
    /**
     * Stop repair coordinator gracefully
     */
    async stop() {
        if (this.healthMonitorInterval) {
            clearInterval(this.healthMonitorInterval);
            this.healthMonitorInterval = null;
        }
        
        if (this.contextManager) {
            await this.contextManager.shutdown();
        }
        
        this.emit('stopped', { timestamp: Date.now() });
    }
    
    // Health check implementations
    async checkPostgres() {
        const { exec } = require('child_process');
        return new Promise((resolve) => {
            exec('docker exec cortex-postgres-1 pg_isready -h localhost', (error, stdout, stderr) => {
                resolve({
                    healthy: !error,
                    responseTime: Date.now(),
                    error: error ? error.message : null
                });
            });
        });
    }
    
    async checkNeo4j() {
        try {
            const response = await fetch('http://localhost:7474');
            return {
                healthy: response.ok,
                responseTime: Date.now(),
                status: response.status
            };
        } catch (error) {
            return {
                healthy: false,
                error: error.message
            };
        }
    }
    
    async checkRedis() {
        const { exec } = require('child_process');
        return new Promise((resolve) => {
            exec('docker exec cortex-redis-1 redis-cli ping', (error, stdout, stderr) => {
                resolve({
                    healthy: !error && stdout.trim() === 'PONG',
                    responseTime: Date.now(),
                    response: stdout.trim(),
                    error: error ? error.message : null
                });
            });
        });
    }
    
    async checkQdrant() {
        try {
            const response = await fetch('http://localhost:6333/collections');
            return {
                healthy: response.ok,
                responseTime: Date.now(),
                status: response.status
            };
        } catch (error) {
            return {
                healthy: false,
                error: error.message
            };
        }
    }
    
    async checkCortex() {
        try {
            const response = await fetch('http://localhost:8000/health');
            return {
                healthy: response.ok,
                responseTime: Date.now(),
                status: response.status
            };
        } catch (error) {
            return {
                healthy: false,
                error: error.message
            };
        }
    }
    
    async checkNeuroGarden() {
        try {
            const response = await fetch('http://localhost:5173');
            return {
                healthy: response.ok,
                responseTime: Date.now(),
                status: response.status
            };
        } catch (error) {
            return {
                healthy: false,
                error: error.message
            };
        }
    }
}

module.exports = RepairCoordinator;