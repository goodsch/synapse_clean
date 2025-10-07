/**
 * Synapse Context Foundation
 * Core foundation repair system for context management infrastructure
 * Ensures robust, scalable, and efficient context coordination
 */

const EventEmitter = require('events');
const ContextCoordinator = require('./context-coordinator');
const { execSync } = require('child_process');
const fs = require('fs').promises;
const path = require('path');

class ContextFoundation extends EventEmitter {
    constructor(options = {}) {
        super();
        
        this.config = {
            basePath: options.basePath || '/home/chris/dev/projects/claude/synapse',
            repairMode: options.repairMode || 'comprehensive',
            autoRepair: options.autoRepair || true,
            monitoring: {
                enabled: true,
                healthCheckInterval: 30000, // 30 seconds
                performanceThreshold: 100, // ms
                cacheHitTarget: 85, // %
                syncEfficiencyTarget: 95 // %
            },
            resilience: {
                maxRetries: 3,
                retryDelay: 5000,
                circuitBreaker: true,
                fallbackEnabled: true
            },
            ...options
        };
        
        this.coordinator = null;
        this.healthStatus = {
            overall: 'unknown',
            components: {},
            lastCheck: null,
            issues: [],
            repairs: []
        };
        
        this.foundationComponents = {
            contextManager: { status: 'pending', critical: true },
            storage: { status: 'pending', critical: true },
            synchronization: { status: 'pending', critical: false },
            coordination: { status: 'pending', critical: true },
            monitoring: { status: 'pending', critical: false },
            security: { status: 'pending', critical: true }
        };
        
        this.repairHistory = [];
        this.isRepairing = false;
        this.startTime = Date.now();
        
        this.initialize();
    }
    
    /**
     * Initialize context foundation
     */
    async initialize() {
        try {
            this.emit('foundationStarting', { timestamp: Date.now() });
            
            // Create base directories
            await this.createBaseInfrastructure();
            
            // Initialize context coordinator
            await this.initializeCoordinator();
            
            // Setup Claude-Flow integration
            await this.setupClaudeFlowIntegration();
            
            // Start health monitoring
            this.startHealthMonitoring();
            
            // Perform initial foundation check
            await this.checkFoundationHealth();
            
            this.emit('foundationInitialized', { 
                timestamp: Date.now(),
                initTime: Date.now() - this.startTime 
            });
            
            console.log('Context Foundation initialized successfully');
            
        } catch (error) {
            this.emit('foundationError', { type: 'initialization', error });
            throw error;
        }
    }
    
    /**
     * Create base infrastructure directories and files
     */
    async createBaseInfrastructure() {
        try {
            const directories = [
                'src',
                'context',
                'context/store',
                'context/backup',
                'context/logs',
                'context/sync',
                'context/cache',
                'tests/context',
                'docs/context'
            ];
            
            for (const dir of directories) {
                const fullPath = path.join(this.config.basePath, dir);
                await fs.mkdir(fullPath, { recursive: true });
            }
            
            // Create configuration files
            await this.createConfigurationFiles();
            
            this.foundationComponents.storage.status = 'ready';
            this.emit('infrastructureCreated', { directories: directories.length });
            
        } catch (error) {
            throw new Error(`Infrastructure creation failed: ${error.message}`);
        }
    }
    
    /**
     * Create essential configuration files
     */
    async createConfigurationFiles() {
        const configs = {
            'context/config.json': {
                version: '1.0.0',
                storage: {
                    compression: true,
                    encryption: true,
                    backupInterval: 3600000,
                    retentionDays: 30
                },
                synchronization: {
                    enabled: true,
                    interval: 30000,
                    conflictResolution: 'auto',
                    peerDiscovery: true
                },
                performance: {
                    cacheSize: 1000,
                    cacheTimeout: 300000,
                    batchSize: 50,
                    maxConcurrentOps: 10
                },
                monitoring: {
                    metricsEnabled: true,
                    alerting: true,
                    auditTrail: true
                }
            },
            'context/agents.json': {
                registered: {},
                permissions: {
                    default: {
                        read: ['shared', 'public'],
                        write: ['agent-specific'],
                        delete: ['agent-specific']
                    }
                },
                isolation: {
                    level: 'shared',
                    namespaces: ['shared', 'agent', 'system']
                }
            },
            'context/sync-rules.json': {
                rules: [
                    {
                        pattern: 'shared/*',
                        sync: true,
                        priority: 'high',
                        conflictResolution: 'merge'
                    },
                    {
                        pattern: 'agent/*',
                        sync: false,
                        priority: 'low',
                        conflictResolution: 'last_write_wins'
                    },
                    {
                        pattern: 'system/*',
                        sync: true,
                        priority: 'critical',
                        conflictResolution: 'manual'
                    }
                ]
            }
        };
        
        for (const [filePath, config] of Object.entries(configs)) {
            const fullPath = path.join(this.config.basePath, filePath);
            await fs.writeFile(fullPath, JSON.stringify(config, null, 2));
        }
    }
    
    /**
     * Initialize context coordinator
     */
    async initializeCoordinator() {
        try {
            this.coordinator = new ContextCoordinator({
                basePath: this.config.basePath,
                ...this.config
            });
            
            // Setup coordinator event handlers
            this.coordinator.on('initialized', () => {
                this.foundationComponents.coordination.status = 'ready';
                this.foundationComponents.contextManager.status = 'ready';
                this.emit('coordinatorReady');
            });
            
            this.coordinator.on('error', (error) => {
                this.handleComponentError('coordinator', error);
            });
            
            // Wait for initialization
            await new Promise((resolve, reject) => {
                const timeout = setTimeout(() => {
                    reject(new Error('Coordinator initialization timeout'));
                }, 30000);
                
                this.coordinator.once('initialized', () => {
                    clearTimeout(timeout);
                    resolve();
                });
                
                this.coordinator.once('initializationError', (error) => {
                    clearTimeout(timeout);
                    reject(error.error);
                });
            });
            
        } catch (error) {
            throw new Error(`Coordinator initialization failed: ${error.message}`);
        }
    }
    
    /**
     * Setup Claude-Flow integration
     */
    async setupClaudeFlowIntegration() {
        try {
            // Initialize Claude-Flow memory namespaces
            const namespaces = [
                'synapse/context/foundation',
                'synapse/context/health',
                'synapse/context/performance',
                'synapse/context/repairs',
                'synapse/context/agents'
            ];
            
            for (const namespace of namespaces) {
                try {
                    execSync(`npx claude-flow@alpha memory namespace create ${namespace}`, 
                        { stdio: 'pipe' });
                } catch (error) {
                    // Namespace might already exist
                    console.warn(`Warning: Namespace ${namespace} setup issue`);
                }
            }
            
            // Store foundation metadata
            await this.storeFoundationMetadata();
            
            // Register foundation hooks
            await this.registerFoundationHooks();
            
            this.foundationComponents.monitoring.status = 'ready';
            this.emit('claudeFlowIntegrated');
            
        } catch (error) {
            console.warn(`Claude-Flow integration warning: ${error.message}`);
            // Non-critical, continue without full integration
        }
    }
    
    /**
     * Store foundation metadata in Claude-Flow memory
     */
    async storeFoundationMetadata() {
        const metadata = {
            version: '1.0.0',
            initialized: Date.now(),
            basePath: this.config.basePath,
            components: this.foundationComponents,
            config: this.config
        };
        
        try {
            const command = `npx claude-flow@alpha memory store synapse/context/foundation/metadata '${JSON.stringify(metadata)}'`;
            execSync(command, { stdio: 'pipe' });
        } catch (error) {
            console.warn('Failed to store foundation metadata:', error.message);
        }
    }
    
    /**
     * Register foundation hooks for agent coordination
     */
    async registerFoundationHooks() {
        const hooksPath = path.join(this.config.basePath, 'hooks', 'context-foundation.js');
        
        const hooksContent = `
// Context Foundation Hooks
module.exports = {
    async onAgentSpawn(event) {
        // Register agent with context foundation
        const { agentId, agentType } = event;
        
        try {
            // Store agent registration
            const agentData = {
                id: agentId,
                type: agentType,
                registeredAt: Date.now(),
                contextAccess: true
            };
            
            const { execSync } = require('child_process');
            execSync(\`npx claude-flow@alpha memory store synapse/context/agents/\${agentId} '\${JSON.stringify(agentData)}'\`);
            
            return { success: true, contextEnabled: true };
        } catch (error) {
            console.warn('Agent context registration failed:', error.message);
            return { success: false, error: error.message };
        }
    },
    
    async onContextAccess(event) {
        // Log context access for monitoring
        const { agentId, contextKey, operation } = event;
        
        try {
            const accessLog = {
                agentId,
                contextKey,
                operation,
                timestamp: Date.now()
            };
            
            const { execSync } = require('child_process');
            execSync(\`npx claude-flow@alpha memory store synapse/context/access-log/\${Date.now()} '\${JSON.stringify(accessLog)}'\`);
        } catch (error) {
            // Non-critical logging error
        }
    },
    
    async onFoundationRepair(event) {
        // Handle foundation repair requests
        const { repairType, priority } = event;
        
        console.log(\`Foundation repair requested: \${repairType} (priority: \${priority})\`);
        
        // Trigger repair process
        return { repairScheduled: true, estimatedTime: '5 minutes' };
    }
};
        `;
        
        try {
            await fs.writeFile(hooksPath, hooksContent.trim());
            
            // Register hooks with Claude-Flow
            const registerCommand = `npx claude-flow@alpha hooks register --file "${hooksPath}"`;
            execSync(registerCommand, { stdio: 'pipe' });
            
        } catch (error) {
            console.warn('Hooks registration failed:', error.message);
        }
    }
    
    /**
     * Start health monitoring
     */
    startHealthMonitoring() {
        if (!this.config.monitoring.enabled) return;
        
        this.healthMonitorInterval = setInterval(async () => {
            try {
                await this.checkFoundationHealth();
                
                if (this.config.autoRepair && this.healthStatus.issues.length > 0) {
                    await this.performAutoRepair();
                }
                
            } catch (error) {
                this.emit('monitoringError', { error });
            }
        }, this.config.monitoring.healthCheckInterval);
        
        this.emit('monitoringStarted');
    }
    
    /**
     * Check foundation health
     */
    async checkFoundationHealth() {
        const healthCheck = {
            timestamp: Date.now(),
            overall: 'healthy',
            components: {},
            performance: {},
            issues: [],
            repairs: []
        };
        
        try {
            // Check each component
            for (const [component, config] of Object.entries(this.foundationComponents)) {
                const componentHealth = await this.checkComponentHealth(component);
                healthCheck.components[component] = componentHealth;
                
                if (componentHealth.status === 'error' && config.critical) {
                    healthCheck.overall = 'critical';
                    healthCheck.issues.push({
                        component,
                        issue: componentHealth.error,
                        critical: true,
                        timestamp: Date.now()
                    });
                } else if (componentHealth.status === 'warning') {
                    if (healthCheck.overall === 'healthy') {
                        healthCheck.overall = 'warning';
                    }
                    healthCheck.issues.push({
                        component,
                        issue: componentHealth.warning,
                        critical: false,
                        timestamp: Date.now()
                    });
                }
            }
            
            // Check performance metrics
            if (this.coordinator) {
                const coordStatus = this.coordinator.getCoordinationStatus();
                healthCheck.performance = {
                    cacheHitRate: coordStatus.performance?.cacheHitRate || 0,
                    averageRetrievalTime: coordStatus.performance?.averageRetrievalTime || 0,
                    activeAgents: coordStatus.agents?.active || 0,
                    syncStatus: coordStatus.synchronization?.inProgress || false
                };
                
                // Performance issue detection
                if (healthCheck.performance.averageRetrievalTime > this.config.monitoring.performanceThreshold) {
                    healthCheck.issues.push({
                        component: 'performance',
                        issue: 'High retrieval latency',
                        critical: false,
                        value: healthCheck.performance.averageRetrievalTime
                    });
                }
                
                if (healthCheck.performance.cacheHitRate < this.config.monitoring.cacheHitTarget) {
                    healthCheck.issues.push({
                        component: 'performance',
                        issue: 'Low cache hit rate',
                        critical: false,
                        value: healthCheck.performance.cacheHitRate
                    });
                }
            }
            
            this.healthStatus = healthCheck;
            
            // Store health status
            await this.storeHealthStatus(healthCheck);
            
            this.emit('healthChecked', healthCheck);
            
        } catch (error) {
            this.healthStatus.overall = 'error';
            this.healthStatus.issues.push({
                component: 'monitoring',
                issue: error.message,
                critical: true,
                timestamp: Date.now()
            });
            
            this.emit('healthCheckFailed', { error });
        }
        
        return this.healthStatus;
    }
    
    /**
     * Check individual component health
     */
    async checkComponentHealth(component) {
        const health = {
            status: 'unknown',
            lastCheck: Date.now(),
            metrics: {}
        };
        
        try {
            switch (component) {
                case 'contextManager':
                    if (this.coordinator?.contextManager) {
                        const metrics = this.coordinator.contextManager.getPerformanceMetrics();
                        health.status = metrics.uptime > 0 ? 'healthy' : 'error';
                        health.metrics = metrics;
                    } else {
                        health.status = 'error';
                        health.error = 'Context manager not initialized';
                    }
                    break;
                    
                case 'storage':
                    const storagePath = path.join(this.config.basePath, 'context', 'store');
                    try {
                        await fs.access(storagePath);
                        const stats = await fs.stat(storagePath);
                        health.status = 'healthy';
                        health.metrics = { accessible: true, size: stats.size };
                    } catch {
                        health.status = 'error';
                        health.error = 'Storage not accessible';
                    }
                    break;
                    
                case 'synchronization':
                    if (this.coordinator?.synchronizer) {
                        const syncStatus = this.coordinator.synchronizer.getSyncStatus();
                        health.status = syncStatus.lastSyncTime ? 'healthy' : 'warning';
                        health.metrics = syncStatus;
                    } else {
                        health.status = 'warning';
                        health.warning = 'Synchronizer not available';
                    }
                    break;
                    
                case 'coordination':
                    if (this.coordinator) {
                        const coordStatus = this.coordinator.getCoordinationStatus();
                        health.status = coordStatus.initialized ? 'healthy' : 'error';
                        health.metrics = coordStatus;
                    } else {
                        health.status = 'error';
                        health.error = 'Coordinator not initialized';
                    }
                    break;
                    
                case 'monitoring':
                    health.status = this.healthMonitorInterval ? 'healthy' : 'warning';
                    health.metrics = {
                        active: !!this.healthMonitorInterval,
                        lastHealthCheck: this.healthStatus.lastCheck
                    };
                    break;
                    
                case 'security':
                    // Check encryption and access control
                    health.status = this.config.security.encryption ? 'healthy' : 'warning';
                    health.metrics = {
                        encryptionEnabled: this.config.security.encryption,
                        accessControlEnabled: this.config.security.accessControl,
                        auditTrailEnabled: this.config.security.auditTrail
                    };
                    break;
                    
                default:
                    health.status = 'unknown';
            }
            
        } catch (error) {
            health.status = 'error';
            health.error = error.message;
        }
        
        return health;
    }
    
    /**
     * Perform auto-repair of detected issues
     */
    async performAutoRepair() {
        if (this.isRepairing) return;
        
        this.isRepairing = true;
        const repairSession = {
            id: `repair_${Date.now()}`,
            startTime: Date.now(),
            issues: [...this.healthStatus.issues],
            repairs: []
        };
        
        try {
            this.emit('repairStarted', repairSession);
            
            for (const issue of repairSession.issues) {
                if (issue.critical) {
                    const repair = await this.repairCriticalIssue(issue);
                    repairSession.repairs.push(repair);
                }
            }
            
            // Re-check health after repairs
            await this.checkFoundationHealth();
            
            repairSession.endTime = Date.now();
            repairSession.duration = repairSession.endTime - repairSession.startTime;
            repairSession.success = this.healthStatus.overall !== 'critical';
            
            this.repairHistory.push(repairSession);
            
            // Keep only last 100 repair sessions
            if (this.repairHistory.length > 100) {
                this.repairHistory = this.repairHistory.slice(-100);
            }
            
            this.emit('repairCompleted', repairSession);
            
        } catch (error) {
            repairSession.error = error.message;
            this.emit('repairFailed', { repairSession, error });
        } finally {
            this.isRepairing = false;
        }
    }
    
    /**
     * Get foundation status
     */
    getFoundationStatus() {
        return {
            initialized: this.coordinator?.isInitialized || false,
            health: this.healthStatus,
            components: this.foundationComponents,
            monitoring: {
                active: !!this.healthMonitorInterval,
                lastCheck: this.healthStatus.lastCheck
            },
            repairs: {
                inProgress: this.isRepairing,
                history: this.repairHistory.length,
                lastRepair: this.repairHistory[this.repairHistory.length - 1]
            },
            uptime: Date.now() - this.startTime
        };
    }
    
    /**
     * Register agent with context foundation
     */
    async registerAgent(agentId, agentType, capabilities = {}) {
        if (!this.coordinator) {
            throw new Error('Context foundation not initialized');
        }
        
        return await this.coordinator.registerAgent(agentId, agentType, capabilities);
    }
    
    /**
     * Graceful shutdown
     */
    async shutdown() {
        try {
            if (this.healthMonitorInterval) {
                clearInterval(this.healthMonitorInterval);
            }
            
            if (this.coordinator) {
                await this.coordinator.shutdown();
            }
            
            this.emit('foundationShutdown', { 
                timestamp: Date.now(),
                uptime: Date.now() - this.startTime 
            });
            
        } catch (error) {
            this.emit('shutdownError', { error });
        }
    }
}

module.exports = ContextFoundation;