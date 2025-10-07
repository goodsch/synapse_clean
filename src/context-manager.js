/**
 * Synapse Context Manager
 * Advanced context management system for distributed agent coordination
 * Provides fast, consistent, and secure access to contextual information
 */

const fs = require('fs').promises;
const path = require('path');
const { EventEmitter } = require('events');
const crypto = require('crypto');

class SynapseContextManager extends EventEmitter {
    constructor(options = {}) {
        super();
        
        this.config = {
            basePath: options.basePath || '/home/chris/dev/projects/claude/synapse',
            memoryNamespace: options.memoryNamespace || 'synapse/context',
            cacheSize: options.cacheSize || 1000,
            cacheTimeout: options.cacheTimeout || 300000, // 5 minutes
            syncInterval: options.syncInterval || 30000, // 30 seconds
            encryptionKey: options.encryptionKey || this.generateEncryptionKey(),
            ...options
        };
        
        this.cache = new Map();
        this.contextStore = new Map();
        this.accessLog = [];
        this.performanceMetrics = {
            retrievals: 0,
            cacheHits: 0,
            averageRetrievalTime: 0,
            lastSync: null
        };
        
        this.initialize();
    }
    
    /**
     * Initialize context management system
     */
    async initialize() {
        try {
            // Create context directories
            await this.ensureDirectories();
            
            // Load existing contexts
            await this.loadContexts();
            
            // Start synchronization
            this.startSyncProcess();
            
            // Setup memory namespaces
            await this.setupMemoryNamespaces();
            
            this.emit('initialized', { timestamp: Date.now() });
        } catch (error) {
            this.emit('error', { type: 'initialization', error });
            throw error;
        }
    }
    
    /**
     * Load existing contexts from storage
     */
    async loadContexts() {
        try {
            const contextPath = path.join(this.config.basePath, '.contexts');
            
            // Check if context directory exists
            try {
                await fs.access(contextPath);
            } catch {
                // Directory doesn't exist, create it
                await fs.mkdir(contextPath, { recursive: true });
                return; // No contexts to load
            }
            
            // Load context files
            const files = await fs.readdir(contextPath);
            for (const file of files) {
                if (file.endsWith('.json')) {
                    try {
                        const filePath = path.join(contextPath, file);
                        const content = await fs.readFile(filePath, 'utf8');
                        const context = JSON.parse(content);
                        const contextId = path.basename(file, '.json');
                        this.contextStore.set(contextId, context);
                    } catch (err) {
                        console.error(`Failed to load context ${file}:`, err);
                    }
                }
            }
            
            console.log(`Loaded ${this.contextStore.size} contexts`);
        } catch (error) {
            console.error('Error loading contexts:', error);
            throw error;
        }
    }
    
    /**
     * Store context data with versioning and encryption
     */
    async storeContext(key, data, options = {}) {
        const startTime = Date.now();
        
        try {
            const contextId = this.generateContextId(key);
            const version = await this.getNextVersion(key);
            
            const contextData = {
                id: contextId,
                key,
                version,
                data: options.encrypt ? this.encrypt(data) : data,
                encrypted: !!options.encrypt,
                metadata: {
                    createdAt: Date.now(),
                    updatedAt: Date.now(),
                    size: JSON.stringify(data).length,
                    checksum: this.calculateChecksum(data),
                    tags: options.tags || [],
                    source: options.source || 'unknown',
                    priority: options.priority || 'medium'
                },
                accessControl: {
                    read: options.readPermissions || ['*'],
                    write: options.writePermissions || ['*'],
                    delete: options.deletePermissions || ['admin']
                }
            };
            
            // Store in memory cache
            this.cache.set(key, contextData);
            
            // Store in persistent storage
            await this.persistContext(key, contextData);
            
            // Update memory namespace
            await this.updateMemoryNamespace(key, contextData);
            
            // Log access
            this.logAccess('store', key, startTime);
            
            this.emit('contextStored', { key, version, size: contextData.metadata.size });
            
            return {
                success: true,
                contextId,
                version,
                retrievalTime: Date.now() - startTime
            };
            
        } catch (error) {
            this.emit('error', { type: 'store', key, error });
            throw error;
        }
    }
    
    /**
     * Retrieve context data with caching and access control
     */
    async retrieveContext(key, options = {}) {
        const startTime = Date.now();
        this.performanceMetrics.retrievals++;
        
        try {
            // Check cache first
            if (this.cache.has(key) && !options.forceRefresh) {
                const cached = this.cache.get(key);
                
                // Check if cache is still valid
                if (Date.now() - cached.metadata.updatedAt < this.config.cacheTimeout) {
                    this.performanceMetrics.cacheHits++;
                    this.logAccess('retrieve', key, startTime, 'cache');
                    
                    return {
                        success: true,
                        data: cached.encrypted ? this.decrypt(cached.data) : cached.data,
                        metadata: cached.metadata,
                        version: cached.version,
                        source: 'cache',
                        retrievalTime: Date.now() - startTime
                    };
                }
            }
            
            // Load from persistent storage
            const contextData = await this.loadContext(key);
            
            if (!contextData) {
                return {
                    success: false,
                    error: 'Context not found',
                    retrievalTime: Date.now() - startTime
                };
            }
            
            // Check access permissions
            if (!this.checkReadPermission(contextData, options.requester)) {
                throw new Error('Access denied');
            }
            
            // Update cache
            this.cache.set(key, contextData);
            
            // Log access
            this.logAccess('retrieve', key, startTime, 'storage');
            
            this.emit('contextRetrieved', { key, version: contextData.version });
            
            return {
                success: true,
                data: contextData.encrypted ? this.decrypt(contextData.data) : contextData.data,
                metadata: contextData.metadata,
                version: contextData.version,
                source: 'storage',
                retrievalTime: Date.now() - startTime
            };
            
        } catch (error) {
            this.emit('error', { type: 'retrieve', key, error });
            throw error;
        } finally {
            this.updatePerformanceMetrics(Date.now() - startTime);
        }
    }
    
    /**
     * Search contexts by query with advanced filtering
     */
    async searchContexts(query, options = {}) {
        const startTime = Date.now();
        
        try {
            const results = [];
            const filters = {
                tags: options.tags || [],
                source: options.source,
                priority: options.priority,
                dateRange: options.dateRange,
                ...options.filters
            };
            
            // Search in cache first
            for (const [key, contextData] of this.cache.entries()) {
                if (this.matchesQuery(contextData, query, filters)) {
                    results.push({
                        key,
                        metadata: contextData.metadata,
                        version: contextData.version,
                        relevanceScore: this.calculateRelevance(contextData, query)
                    });
                }
            }
            
            // Search in persistent storage if needed
            if (results.length < (options.limit || 100)) {
                const storageResults = await this.searchStorage(query, filters, options);
                results.push(...storageResults);
            }
            
            // Sort by relevance
            results.sort((a, b) => b.relevanceScore - a.relevanceScore);
            
            // Apply limit
            const limitedResults = results.slice(0, options.limit || 100);
            
            this.emit('searchCompleted', { 
                query, 
                resultCount: limitedResults.length,
                searchTime: Date.now() - startTime 
            });
            
            return {
                success: true,
                results: limitedResults,
                totalFound: results.length,
                searchTime: Date.now() - startTime
            };
            
        } catch (error) {
            this.emit('error', { type: 'search', query, error });
            throw error;
        }
    }
    
    /**
     * Synchronize contexts across distributed agents
     */
    async synchronizeContexts(options = {}) {
        const startTime = Date.now();
        
        try {
            const syncResults = {
                synchronized: 0,
                conflicts: 0,
                errors: 0
            };
            
            // Get list of contexts to sync
            const contextsToSync = await this.getContextsForSync();
            
            for (const contextKey of contextsToSync) {
                try {
                    const localVersion = await this.getLocalVersion(contextKey);
                    const remoteVersion = await this.getRemoteVersion(contextKey);
                    
                    if (localVersion !== remoteVersion) {
                        const resolution = await this.resolveVersionConflict(
                            contextKey, 
                            localVersion, 
                            remoteVersion
                        );
                        
                        if (resolution.success) {
                            syncResults.synchronized++;
                        } else {
                            syncResults.conflicts++;
                        }
                    }
                    
                } catch (error) {
                    syncResults.errors++;
                    this.emit('syncError', { contextKey, error });
                }
            }
            
            this.performanceMetrics.lastSync = Date.now();
            
            this.emit('syncCompleted', {
                ...syncResults,
                syncTime: Date.now() - startTime
            });
            
            return {
                success: true,
                ...syncResults,
                syncTime: Date.now() - startTime
            };
            
        } catch (error) {
            this.emit('error', { type: 'sync', error });
            throw error;
        }
    }
    
    /**
     * Get performance metrics
     */
    getPerformanceMetrics() {
        return {
            ...this.performanceMetrics,
            cacheHitRate: this.performanceMetrics.retrievals > 0 
                ? (this.performanceMetrics.cacheHits / this.performanceMetrics.retrievals) * 100 
                : 0,
            cacheSize: this.cache.size,
            uptime: Date.now() - (this.startTime || Date.now())
        };
    }
    
    /**
     * Clean up expired contexts and optimize storage
     */
    async cleanup(options = {}) {
        try {
            const cleanupResults = {
                removedFromCache: 0,
                removedFromStorage: 0,
                compactedSize: 0
            };
            
            const now = Date.now();
            const maxAge = options.maxAge || 86400000; // 24 hours
            
            // Clean up cache
            for (const [key, contextData] of this.cache.entries()) {
                if (now - contextData.metadata.updatedAt > maxAge) {
                    this.cache.delete(key);
                    cleanupResults.removedFromCache++;
                }
            }
            
            // Clean up storage
            const storageCleanup = await this.cleanupStorage(maxAge);
            cleanupResults.removedFromStorage = storageCleanup.removed;
            cleanupResults.compactedSize = storageCleanup.spaceFreed;
            
            this.emit('cleanupCompleted', cleanupResults);
            
            return {
                success: true,
                ...cleanupResults
            };
            
        } catch (error) {
            this.emit('error', { type: 'cleanup', error });
            throw error;
        }
    }
    
    /**
     * Generate context ID
     */
    generateContextId(key) {
        return crypto.createHash('sha256')
            .update(key + Date.now())
            .digest('hex')
            .substring(0, 16);
    }
    
    /**
     * Generate encryption key
     */
    async ensureDirectories() {
        const dirs = [
            path.join(this.config.basePath, '.contexts'),
            path.join(this.config.basePath, '.cache'),
            path.join(this.config.basePath, '.memory')
        ];
        
        for (const dir of dirs) {
            await fs.mkdir(dir, { recursive: true });
        }
    }
    
    startSyncProcess() {
        if (this.syncInterval) {
            clearInterval(this.syncInterval);
        }
        
        this.syncInterval = setInterval(() => {
            this.syncContexts();
        }, this.config.syncInterval);
    }
    
    async syncContexts() {
        // Sync contexts to disk
        const contextPath = path.join(this.config.basePath, '.contexts');
        
        for (const [id, context] of this.contextStore.entries()) {
            try {
                const filePath = path.join(contextPath, `${id}.json`);
                await fs.writeFile(filePath, JSON.stringify(context, null, 2));
            } catch (err) {
                console.error(`Failed to sync context ${id}:`, err);
            }
        }
        
        this.performanceMetrics.lastSync = Date.now();
    }
    
    async setupMemoryNamespaces() {
        // Setup memory namespaces for agent coordination
        // This would integrate with claude-flow memory system
        this.emit('memory-namespaces-ready');
    }
    
    generateEncryptionKey() {
        return crypto.randomBytes(32).toString('hex');
    }
    
    /**
     * Encrypt data
     */
    encrypt(data) {
        const cipher = crypto.createCipher('aes-256-cbc', this.config.encryptionKey);
        let encrypted = cipher.update(JSON.stringify(data), 'utf8', 'hex');
        encrypted += cipher.final('hex');
        return encrypted;
    }
    
    /**
     * Decrypt data
     */
    decrypt(encryptedData) {
        const decipher = crypto.createDecipher('aes-256-cbc', this.config.encryptionKey);
        let decrypted = decipher.update(encryptedData, 'hex', 'utf8');
        decrypted += decipher.final('utf8');
        return JSON.parse(decrypted);
    }
    
    /**
     * Calculate checksum for data integrity
     */
    calculateChecksum(data) {
        return crypto.createHash('md5')
            .update(JSON.stringify(data))
            .digest('hex');
    }
    
    /**
     * Ensure required directories exist
     */
    async ensureDirectories() {
        const dirs = [
            path.join(this.config.basePath, 'context'),
            path.join(this.config.basePath, 'context', 'store'),
            path.join(this.config.basePath, 'context', 'backup'),
            path.join(this.config.basePath, 'context', 'logs')
        ];
        
        for (const dir of dirs) {
            await fs.mkdir(dir, { recursive: true });
        }
    }
    
    /**
     * Setup memory namespaces
     */
    async setupMemoryNamespaces() {
        const { execSync } = require('child_process');
        
        try {
            const namespaces = [
                'synapse/context/core',
                'synapse/context/agents',
                'synapse/context/tasks',
                'synapse/context/performance',
                'synapse/context/errors',
                'synapse/context/sync'
            ];
            
            for (const namespace of namespaces) {
                try {
                    execSync(`npx claude-flow@alpha memory namespace create ${namespace}`, 
                        { stdio: 'pipe' });
                } catch (error) {
                    // Namespace might already exist
                    console.warn(`Warning: Could not create namespace ${namespace}`);
                }
            }
        } catch (error) {
            console.warn('Warning: Failed to setup memory namespaces:', error.message);
        }
    }
    
    /**
     * Start synchronization process
     */
    startSyncProcess() {
        this.syncInterval = setInterval(async () => {
            try {
                await this.synchronizeContexts();
            } catch (error) {
                this.emit('error', { type: 'sync_interval', error });
            }
        }, this.config.syncInterval);
    }
    
    /**
     * Stop synchronization process
     */
    stopSyncProcess() {
        if (this.syncInterval) {
            clearInterval(this.syncInterval);
            this.syncInterval = null;
        }
    }
    
    /**
     * Log access for audit trail
     */
    logAccess(operation, key, startTime, source = 'unknown') {
        const accessEntry = {
            timestamp: Date.now(),
            operation,
            key,
            duration: Date.now() - startTime,
            source,
            sessionId: this.generateSessionId()
        };
        
        this.accessLog.push(accessEntry);
        
        // Keep only last 1000 entries
        if (this.accessLog.length > 1000) {
            this.accessLog = this.accessLog.slice(-1000);
        }
    }
    
    /**
     * Update performance metrics
     */
    updatePerformanceMetrics(retrievalTime) {
        const currentAvg = this.performanceMetrics.averageRetrievalTime;
        const totalRetrievals = this.performanceMetrics.retrievals;
        
        this.performanceMetrics.averageRetrievalTime = 
            (currentAvg * (totalRetrievals - 1) + retrievalTime) / totalRetrievals;
    }
    
    /**
     * Generate session ID
     */
    generateSessionId() {
        return crypto.randomBytes(8).toString('hex');
    }
    
    /**
     * Graceful shutdown
     */
    async shutdown() {
        try {
            this.stopSyncProcess();
            
            // Final sync
            await this.synchronizeContexts();
            
            // Save performance metrics
            await this.savePerformanceMetrics();
            
            this.emit('shutdown', { timestamp: Date.now() });
        } catch (error) {
            this.emit('error', { type: 'shutdown', error });
        }
    }
}

module.exports = SynapseContextManager;