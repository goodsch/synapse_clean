/**
 * Synapse Context Coordinator
 * Central coordination system for managing context across all agents
 * Integrates storage, synchronization, and retrieval optimization
 */

const EventEmitter = require('events');
const SynapseContextManager = require('./context-manager');
const ContextStorage = require('./context-storage');
const ContextSynchronizer = require('./context-sync');

class ContextCoordinator extends EventEmitter {
    constructor(options = {}) {
        super();
        
        this.config = {
            basePath: options.basePath || '/home/chris/dev/projects/claude/synapse',
            agents: {
                maxConcurrent: options.maxConcurrentAgents || 12,
                contextSharing: options.contextSharing || true,
                isolationLevel: options.isolationLevel || 'shared'
            },
            performance: {
                targetRetrievalTime: options.targetRetrievalTime || 100, // ms
                cacheHitTarget: options.cacheHitTarget || 85, // %
                syncIntervalOptimal: options.syncIntervalOptimal || 30000 // ms
            },
            security: {
                encryption: options.encryption || true,
                accessControl: options.accessControl || true,
                auditTrail: options.auditTrail || true
            },
            ...options
        };
        
        this.contextManager = null;
        this.storage = null;
        this.synchronizer = null;
        
        this.agentContexts = new Map();
        this.sharedContexts = new Map();
        this.contextSubscriptions = new Map();
        
        this.performanceMonitor = {
            retrievalTimes: [],
            cacheHitRate: 0,
            syncPerformance: {},
            bottlenecks: []
        };
        
        this.isInitialized = false;
        
        this.initialize();
    }
    
    /**
     * Initialize the context coordination system
     */
    async initialize() {
        try {
            // Initialize context manager
            this.contextManager = new SynapseContextManager({
                basePath: this.config.basePath,
                ...this.config
            });
            
            // Initialize storage
            this.storage = new ContextStorage(this.config.basePath, {
                compression: true,
                encryption: this.config.security.encryption
            });
            
            // Initialize synchronizer
            this.synchronizer = new ContextSynchronizer(this.contextManager, {
                syncInterval: this.config.performance.syncIntervalOptimal
            });
            
            // Setup event handlers
            this.setupEventHandlers();
            
            // Wait for context manager initialization
            await new Promise((resolve, reject) => {
                this.contextManager.once('initialized', resolve);
                this.contextManager.once('error', reject);
                setTimeout(() => reject(new Error('Initialization timeout')), 30000);
            });
            
            this.isInitialized = true;
            this.emit('initialized', { timestamp: Date.now() });
            
            // Start performance monitoring
            this.startPerformanceMonitoring();
            
            console.log('Context Coordinator initialized successfully');
            
        } catch (error) {
            console.error('Failed to initialize Context Coordinator:', error);
            this.emit('initializationError', { error });
            throw error;
        }
    }
    
    /**
     * Register an agent with the context system
     */
    async registerAgent(agentId, agentType, capabilities = {}) {
        try {
            const agentContext = {
                id: agentId,
                type: agentType,
                capabilities,
                registeredAt: Date.now(),
                contextsAccessed: new Set(),
                contextsCreated: new Set(),
                lastActivity: Date.now(),
                isolationLevel: capabilities.isolationLevel || this.config.agents.isolationLevel,
                permissions: {
                    read: capabilities.readPermissions || ['*'],
                    write: capabilities.writePermissions || [`agent:${agentId}`, 'shared'],
                    delete: capabilities.deletePermissions || [`agent:${agentId}`]
                }
            };
            
            this.agentContexts.set(agentId, agentContext);
            
            // Create agent-specific namespace
            const agentNamespace = `synapse/agents/${agentId}`;
            await this.contextManager.storeContext(
                `${agentNamespace}/profile`,
                agentContext,
                { tags: ['agent-profile', agentType] }
            );
            
            this.emit('agentRegistered', { agentId, agentType });
            
            return {
                success: true,
                agentId,
                namespace: agentNamespace,
                permissions: agentContext.permissions
            };
            
        } catch (error) {
            this.emit('error', { type: 'agent_registration', agentId, error });
            throw error;
        }
    }
    
    /**
     * Store context with agent coordination
     */
    async storeContextForAgent(agentId, contextKey, data, options = {}) {
        try {
            // Verify agent registration
            const agent = this.agentContexts.get(agentId);
            if (!agent) {
                throw new Error(`Agent ${agentId} not registered`);
            }
            
            // Check write permissions
            if (!this.checkAgentPermission(agent, 'write', contextKey)) {
                throw new Error(`Agent ${agentId} lacks write permission for ${contextKey}`);
            }
            
            // Determine context scope
            const scope = this.determineContextScope(contextKey, options);
            const effectiveKey = this.buildEffectiveKey(agentId, contextKey, scope);
            
            // Store with agent metadata
            const enrichedOptions = {
                ...options,
                source: `agent:${agentId}`,
                agentType: agent.type,
                scope,
                encrypt: options.encrypt || this.config.security.encryption
            };
            
            const result = await this.contextManager.storeContext(
                effectiveKey,
                data,
                enrichedOptions
            );
            
            // Update agent activity
            agent.contextsCreated.add(effectiveKey);
            agent.lastActivity = Date.now();
            
            // Queue for synchronization if shared
            if (scope === 'shared' || scope === 'global') {
                this.synchronizer.queueForSync(effectiveKey, 'update', options.priority || 'normal');
            }
            
            // Notify subscribers
            this.notifySubscribers(effectiveKey, 'stored', { agentId, data });
            
            this.emit('contextStored', { agentId, contextKey: effectiveKey, scope });
            
            return {
                ...result,
                effectiveKey,
                scope
            };
            
        } catch (error) {
            this.emit('error', { type: 'context_store', agentId, contextKey, error });
            throw error;
        }
    }
    
    /**
     * Retrieve context for agent with access control
     */
    async retrieveContextForAgent(agentId, contextKey, options = {}) {
        const startTime = Date.now();
        
        try {
            // Verify agent registration
            const agent = this.agentContexts.get(agentId);
            if (!agent) {
                throw new Error(`Agent ${agentId} not registered`);
            }
            
            // Determine effective key
            const scope = this.inferContextScope(contextKey);
            const effectiveKey = this.resolveEffectiveKey(agentId, contextKey, scope);
            
            // Check read permissions
            if (!this.checkAgentPermission(agent, 'read', effectiveKey)) {
                throw new Error(`Agent ${agentId} lacks read permission for ${contextKey}`);
            }
            
            // Retrieve context
            const result = await this.contextManager.retrieveContext(
                effectiveKey,
                { ...options, requester: agentId }
            );
            
            if (result.success) {
                // Update agent activity
                agent.contextsAccessed.add(effectiveKey);
                agent.lastActivity = Date.now();
                
                // Track performance
                const retrievalTime = Date.now() - startTime;
                this.trackRetrievalPerformance(retrievalTime, result.source);
                
                // Notify access
                this.notifySubscribers(effectiveKey, 'accessed', { agentId });
                
                this.emit('contextRetrieved', { 
                    agentId, 
                    contextKey: effectiveKey, 
                    retrievalTime,
                    source: result.source 
                });
            }
            
            return {
                ...result,
                effectiveKey,
                scope
            };
            
        } catch (error) {
            this.emit('error', { type: 'context_retrieve', agentId, contextKey, error });
            throw error;
        }
    }
    
    /**
     * Search contexts accessible to agent
     */
    async searchContextsForAgent(agentId, query, options = {}) {
        try {
            // Verify agent registration
            const agent = this.agentContexts.get(agentId);
            if (!agent) {
                throw new Error(`Agent ${agentId} not registered`);
            }
            
            // Add agent permission filters
            const agentFilters = {
                ...options.filters,
                accessibleTo: agentId,
                agentType: agent.type
            };
            
            const searchOptions = {
                ...options,
                filters: agentFilters,
                requester: agentId
            };
            
            const results = await this.contextManager.searchContexts(query, searchOptions);
            
            if (results.success) {
                // Filter results based on agent permissions
                const accessibleResults = results.results.filter(result => 
                    this.checkAgentPermission(agent, 'read', result.key)
                );
                
                this.emit('contextSearched', { 
                    agentId, 
                    query, 
                    totalFound: results.totalFound,
                    accessibleFound: accessibleResults.length 
                });
                
                return {
                    ...results,
                    results: accessibleResults,
                    filteredCount: results.results.length - accessibleResults.length
                };
            }
            
            return results;
            
        } catch (error) {
            this.emit('error', { type: 'context_search', agentId, query, error });
            throw error;
        }
    }
    
    /**
     * Subscribe agent to context changes
     */
    subscribeAgentToContext(agentId, contextPattern, callback) {
        try {
            const subscriptionId = `${agentId}:${contextPattern}:${Date.now()}`;
            
            if (!this.contextSubscriptions.has(contextPattern)) {
                this.contextSubscriptions.set(contextPattern, new Map());
            }
            
            this.contextSubscriptions.get(contextPattern).set(subscriptionId, {
                agentId,
                callback,
                subscribedAt: Date.now()
            });
            
            this.emit('agentSubscribed', { agentId, contextPattern, subscriptionId });
            
            return subscriptionId;
            
        } catch (error) {
            this.emit('error', { type: 'subscription', agentId, contextPattern, error });
            throw error;
        }
    }
    
    /**
     * Unsubscribe agent from context changes
     */
    unsubscribeAgent(subscriptionId) {
        for (const [pattern, subscriptions] of this.contextSubscriptions.entries()) {
            if (subscriptions.has(subscriptionId)) {
                subscriptions.delete(subscriptionId);
                
                // Clean up empty patterns
                if (subscriptions.size === 0) {
                    this.contextSubscriptions.delete(pattern);
                }
                
                this.emit('agentUnsubscribed', { subscriptionId });
                return true;
            }
        }
        
        return false;
    }
    
    /**
     * Get context coordination status
     */
    getCoordinationStatus() {
        const contextManagerMetrics = this.contextManager ? 
            this.contextManager.getPerformanceMetrics() : {};
        
        const syncStatus = this.synchronizer ? 
            this.synchronizer.getSyncStatus() : {};
        
        return {
            initialized: this.isInitialized,
            agents: {
                registered: this.agentContexts.size,
                active: Array.from(this.agentContexts.values())
                    .filter(agent => Date.now() - agent.lastActivity < 300000).length
            },
            contexts: {
                shared: this.sharedContexts.size,
                subscriptions: Array.from(this.contextSubscriptions.values())
                    .reduce((total, subs) => total + subs.size, 0)
            },
            performance: {
                ...this.performanceMonitor,
                contextManager: contextManagerMetrics
            },
            synchronization: syncStatus
        };
    }
    
    /**
     * Optimize context coordination
     */
    async optimizeCoordination() {
        try {
            const optimizationResults = {
                cacheOptimized: false,
                storageOptimized: false,
                syncOptimized: false,
                performanceImproved: false
            };
            
            // Optimize cache based on access patterns
            if (this.performanceMonitor.cacheHitRate < this.config.performance.cacheHitTarget) {
                await this.optimizeCache();
                optimizationResults.cacheOptimized = true;
            }
            
            // Optimize storage
            if (this.storage) {
                await this.storage.optimizeStorage();
                optimizationResults.storageOptimized = true;
            }
            
            // Optimize synchronization intervals
            if (this.synchronizer) {
                await this.optimizeSynchronization();
                optimizationResults.syncOptimized = true;
            }
            
            // Clean up inactive agent contexts
            await this.cleanupInactiveAgents();
            
            this.emit('coordinationOptimized', optimizationResults);
            
            return {
                success: true,
                ...optimizationResults
            };
            
        } catch (error) {
            this.emit('error', { type: 'optimization', error });
            throw error;
        }
    }
    
    /**
     * Setup event handlers for component integration
     */
    setupEventHandlers() {
        // Context Manager events
        if (this.contextManager) {
            this.contextManager.on('contextStored', (event) => {
                this.emit('contextStored', event);
            });
            
            this.contextManager.on('contextRetrieved', (event) => {
                this.emit('contextRetrieved', event);
            });
            
            this.contextManager.on('error', (error) => {
                this.emit('contextManagerError', error);
            });
        }
        
        // Synchronizer events
        if (this.synchronizer) {
            this.synchronizer.on('syncCompleted', (event) => {
                this.performanceMonitor.syncPerformance = event;
                this.emit('syncCompleted', event);
            });
            
            this.synchronizer.on('conflictDetected', (event) => {
                this.emit('syncConflict', event);
            });
        }
    }
    
    /**
     * Start performance monitoring
     */
    startPerformanceMonitoring() {
        setInterval(() => {
            this.collectPerformanceMetrics();
            this.detectBottlenecks();
        }, 60000); // Every minute
    }
    
    /**
     * Collect performance metrics from the system
     */
    collectPerformanceMetrics() {
        try {
            const metrics = {
                timestamp: Date.now(),
                activeContexts: this.agentContexts.size + this.sharedContexts.size,
                cacheHitRate: this.performanceMonitor.cacheHitRate,
                averageRetrievalTime: this.calculateAverageRetrievalTime(),
                memoryUsage: process.memoryUsage(),
                uptime: process.uptime()
            };
            
            // Store metrics for trend analysis
            if (!this.performanceMonitor.metrics) {
                this.performanceMonitor.metrics = [];
            }
            this.performanceMonitor.metrics.push(metrics);
            
            // Keep only last 100 metric snapshots
            if (this.performanceMonitor.metrics.length > 100) {
                this.performanceMonitor.metrics = this.performanceMonitor.metrics.slice(-100);
            }
            
            return metrics;
        } catch (error) {
            console.error('Error collecting performance metrics:', error);
            return null;
        }
    }
    
    /**
     * Calculate average retrieval time from recent measurements
     */
    calculateAverageRetrievalTime() {
        if (!this.performanceMonitor.retrievalTimes || 
            this.performanceMonitor.retrievalTimes.length === 0) {
            return 0;
        }
        
        const recentTimes = this.performanceMonitor.retrievalTimes.slice(-100);
        const sum = recentTimes.reduce((acc, m) => acc + m.time, 0);
        return sum / recentTimes.length;
    }
    
    /**
     * Detect performance bottlenecks
     */
    detectBottlenecks() {
        try {
            const bottlenecks = [];
            
            // Check cache hit rate
            if (this.performanceMonitor.cacheHitRate < 50) {
                bottlenecks.push({
                    type: 'low_cache_hit_rate',
                    value: this.performanceMonitor.cacheHitRate,
                    threshold: 50,
                    severity: 'warning'
                });
            }
            
            // Check average retrieval time
            const avgTime = this.calculateAverageRetrievalTime();
            if (avgTime > 100) { // 100ms threshold
                bottlenecks.push({
                    type: 'slow_retrieval',
                    value: avgTime,
                    threshold: 100,
                    severity: avgTime > 500 ? 'critical' : 'warning'
                });
            }
            
            // Check memory usage
            const memUsage = process.memoryUsage();
            const heapUsedPercent = (memUsage.heapUsed / memUsage.heapTotal) * 100;
            if (heapUsedPercent > 80) {
                bottlenecks.push({
                    type: 'high_memory_usage',
                    value: heapUsedPercent,
                    threshold: 80,
                    severity: heapUsedPercent > 90 ? 'critical' : 'warning'
                });
            }
            
            // Store bottlenecks for reporting
            this.performanceMonitor.bottlenecks = bottlenecks;
            
            // Log critical bottlenecks
            const criticalBottlenecks = bottlenecks.filter(b => b.severity === 'critical');
            if (criticalBottlenecks.length > 0) {
                console.warn('⚠️ Critical performance bottlenecks detected:', criticalBottlenecks);
            }
            
            return bottlenecks;
        } catch (error) {
            console.error('Error detecting bottlenecks:', error);
            return [];
        }
    }
    
    /**
     * Track retrieval performance
     */
    trackRetrievalPerformance(retrievalTime, source) {
        this.performanceMonitor.retrievalTimes.push({
            time: retrievalTime,
            source,
            timestamp: Date.now()
        });
        
        // Keep only last 1000 measurements
        if (this.performanceMonitor.retrievalTimes.length > 1000) {
            this.performanceMonitor.retrievalTimes = 
                this.performanceMonitor.retrievalTimes.slice(-1000);
        }
        
        // Update cache hit rate
        const recentMeasurements = this.performanceMonitor.retrievalTimes.slice(-100);
        const cacheHits = recentMeasurements.filter(m => m.source === 'cache').length;
        this.performanceMonitor.cacheHitRate = (cacheHits / recentMeasurements.length) * 100;
    }
    
    /**
     * Shutdown context coordinator
     */
    async shutdown() {
        try {
            if (this.synchronizer) {
                this.synchronizer.stop();
            }
            
            if (this.contextManager) {
                await this.contextManager.shutdown();
            }
            
            this.emit('shutdown', { timestamp: Date.now() });
            
        } catch (error) {
            this.emit('error', { type: 'shutdown', error });
        }
    }
}

module.exports = ContextCoordinator;