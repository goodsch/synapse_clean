/**
 * Synapse Context Synchronization
 * Real-time synchronization system for distributed context management
 * Handles conflict resolution, version control, and state consistency
 */

const EventEmitter = require('events');
const crypto = require('crypto');

class ContextSynchronizer extends EventEmitter {
    constructor(contextManager, options = {}) {
        super();
        
        this.contextManager = contextManager;
        this.config = {
            syncInterval: options.syncInterval || 30000, // 30 seconds
            maxConflictAge: options.maxConflictAge || 300000, // 5 minutes
            retryAttempts: options.retryAttempts || 3,
            retryDelay: options.retryDelay || 5000, // 5 seconds
            batchSize: options.batchSize || 50,
            ...options
        };
        
        this.syncQueue = [];
        this.conflicts = new Map();
        this.syncInProgress = false;
        this.lastSyncTime = null;
        this.peerNodes = new Map();
        this.vectorClock = new Map();
        
        this.initialize();
    }
    
    /**
     * Initialize synchronization system
     */
    initialize() {
        // Start periodic sync
        this.syncTimer = setInterval(() => {
            this.performSync().catch(error => {
                this.emit('syncError', { type: 'periodic', error });
            });
        }, this.config.syncInterval);
        
        // Initialize vector clock
        this.initializeVectorClock();
        
        this.emit('initialized');
    }
    
    /**
     * Add context to sync queue
     */
    queueForSync(contextKey, operation = 'update', priority = 'normal') {
        const syncItem = {
            id: this.generateSyncId(),
            contextKey,
            operation,
            priority,
            timestamp: Date.now(),
            attempts: 0,
            vectorClock: this.getVectorClockSnapshot()
        };
        
        // Remove existing items for same context
        this.syncQueue = this.syncQueue.filter(item => item.contextKey !== contextKey);
        
        // Add to queue based on priority
        if (priority === 'high') {
            this.syncQueue.unshift(syncItem);
        } else {
            this.syncQueue.push(syncItem);
        }
        
        this.emit('queuedForSync', { contextKey, operation, priority });
        
        // Trigger immediate sync for high priority items
        if (priority === 'high') {
            setTimeout(() => this.performSync(), 1000);
        }
    }
    
    /**
     * Perform synchronization
     */
    async performSync() {
        if (this.syncInProgress) {
            return { success: false, reason: 'sync_in_progress' };
        }
        
        this.syncInProgress = true;
        const startTime = Date.now();
        
        try {
            const syncResults = {
                processed: 0,
                successful: 0,
                failed: 0,
                conflicts: 0,
                skipped: 0
            };
            
            // Process sync queue in batches
            const batch = this.syncQueue.splice(0, this.config.batchSize);
            
            for (const syncItem of batch) {
                try {
                    const result = await this.processSyncItem(syncItem);
                    
                    if (result.success) {
                        syncResults.successful++;
                    } else if (result.conflict) {
                        syncResults.conflicts++;
                        this.handleSyncConflict(syncItem, result);
                    } else {
                        syncResults.failed++;
                        this.requeueSyncItem(syncItem);
                    }
                    
                    syncResults.processed++;
                    
                } catch (error) {
                    syncResults.failed++;
                    this.emit('syncItemError', { syncItem, error });
                    this.requeueSyncItem(syncItem);
                }
            }
            
            // Update last sync time
            this.lastSyncTime = Date.now();
            
            // Clean up old conflicts
            await this.cleanupOldConflicts();
            
            const syncDuration = Date.now() - startTime;
            
            this.emit('syncCompleted', {
                ...syncResults,
                duration: syncDuration,
                queueSize: this.syncQueue.length
            });
            
            return {
                success: true,
                ...syncResults,
                duration: syncDuration
            };
            
        } catch (error) {
            this.emit('syncError', { type: 'general', error });
            throw error;
        } finally {
            this.syncInProgress = false;
        }
    }
    
    /**
     * Process individual sync item
     */
    async processSyncItem(syncItem) {
        try {
            const { contextKey, operation, vectorClock } = syncItem;
            
            // Get local context
            const localContext = await this.contextManager.retrieveContext(contextKey);
            
            // Get remote contexts from peers
            const remoteContexts = await this.getRemoteContexts(contextKey);
            
            // Detect conflicts using vector clocks
            const conflictDetection = this.detectConflicts(
                localContext,
                remoteContexts,
                vectorClock
            );
            
            if (conflictDetection.hasConflict) {
                return {
                    success: false,
                    conflict: true,
                    conflictData: conflictDetection
                };
            }
            
            // Perform sync operation
            switch (operation) {
                case 'update':
                    return await this.performUpdate(contextKey, localContext, remoteContexts);
                case 'delete':
                    return await this.performDelete(contextKey, remoteContexts);
                case 'create':
                    return await this.performCreate(contextKey, localContext, remoteContexts);
                default:
                    throw new Error(`Unknown sync operation: ${operation}`);
            }
            
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }
    
    /**
     * Detect conflicts using vector clocks
     */
    detectConflicts(localContext, remoteContexts, syncVectorClock) {
        const conflicts = [];
        let hasConflict = false;
        
        for (const [peerId, remoteContext] of remoteContexts.entries()) {
            if (!remoteContext) continue;
            
            // Compare vector clocks
            const comparison = this.compareVectorClocks(
                syncVectorClock,
                remoteContext.vectorClock || new Map()
            );
            
            // Check for concurrent updates
            if (comparison === 'concurrent') {
                // Check if data actually differs
                if (this.hasDataConflict(localContext, remoteContext)) {
                    hasConflict = true;
                    conflicts.push({
                        peerId,
                        localVersion: localContext?.version,
                        remoteVersion: remoteContext.version,
                        localTimestamp: localContext?.metadata?.updatedAt,
                        remoteTimestamp: remoteContext.metadata?.updatedAt,
                        conflictType: this.determineConflictType(localContext, remoteContext)
                    });
                }
            }
        }
        
        return {
            hasConflict,
            conflicts,
            canAutoResolve: conflicts.every(c => c.conflictType !== 'data')
        };
    }
    
    /**
     * Handle sync conflicts
     */
    async handleSyncConflict(syncItem, conflictResult) {
        const conflictId = this.generateConflictId(syncItem.contextKey);
        
        const conflict = {
            id: conflictId,
            contextKey: syncItem.contextKey,
            syncItem,
            conflictData: conflictResult.conflictData,
            timestamp: Date.now(),
            status: 'pending',
            resolutionStrategy: this.determineResolutionStrategy(conflictResult.conflictData),
            attempts: 0
        };
        
        this.conflicts.set(conflictId, conflict);
        
        this.emit('conflictDetected', { conflict });
        
        // Attempt auto-resolution if possible
        if (conflictResult.conflictData.canAutoResolve) {
            try {
                await this.autoResolveConflict(conflictId);
            } catch (error) {
                this.emit('autoResolutionFailed', { conflictId, error });
            }
        }
    }
    
    /**
     * Auto-resolve conflicts when possible
     */
    async autoResolveConflict(conflictId) {
        const conflict = this.conflicts.get(conflictId);
        if (!conflict) return;
        
        const { contextKey, conflictData } = conflict;
        
        try {
            let resolution;
            
            switch (conflict.resolutionStrategy) {
                case 'last_write_wins':
                    resolution = await this.resolveByLastWrite(contextKey, conflictData);
                    break;
                    
                case 'merge_changes':
                    resolution = await this.resolveByCRDT(contextKey, conflictData);
                    break;
                    
                case 'vector_clock_merge':
                    resolution = await this.resolveByVectorClock(contextKey, conflictData);
                    break;
                    
                default:
                    throw new Error(`Unknown resolution strategy: ${conflict.resolutionStrategy}`);
            }
            
            if (resolution.success) {
                // Apply resolution
                await this.applyResolution(contextKey, resolution);
                
                // Mark conflict as resolved
                conflict.status = 'resolved';
                conflict.resolvedAt = Date.now();
                conflict.resolution = resolution;
                
                this.emit('conflictResolved', { conflictId, resolution });
                
                // Re-queue for sync
                this.queueForSync(contextKey, 'update', 'high');
            }
            
        } catch (error) {
            conflict.attempts++;
            conflict.lastError = error.message;
            
            if (conflict.attempts >= this.config.retryAttempts) {
                conflict.status = 'failed';
                this.emit('conflictResolutionFailed', { conflictId, error });
            }
            
            throw error;
        }
    }
    
    /**
     * Resolve conflict by last write wins
     */
    async resolveByLastWrite(contextKey, conflictData) {
        let latestContext = null;
        let latestTimestamp = 0;
        
        for (const conflictItem of conflictData.conflicts) {
            if (conflictItem.remoteTimestamp > latestTimestamp) {
                latestTimestamp = conflictItem.remoteTimestamp;
                // Get the remote context data
                latestContext = await this.getRemoteContextData(contextKey, conflictItem.peerId);
            }
        }
        
        return {
            success: true,
            strategy: 'last_write_wins',
            resolvedData: latestContext,
            mergeMetadata: {
                winningTimestamp: latestTimestamp,
                conflictsResolved: conflictData.conflicts.length
            }
        };
    }
    
    /**
     * Resolve conflict by CRDT merge
     */
    async resolveByCRDT(contextKey, conflictData) {
        // Get all conflicting versions
        const versions = [];
        
        // Add local version
        const localContext = await this.contextManager.retrieveContext(contextKey);
        if (localContext.success) {
            versions.push(localContext.data);
        }
        
        // Add remote versions
        for (const conflictItem of conflictData.conflicts) {
            const remoteData = await this.getRemoteContextData(contextKey, conflictItem.peerId);
            if (remoteData) {
                versions.push(remoteData);
            }
        }
        
        // Perform CRDT merge
        const mergedData = this.performCRDTMerge(versions);
        
        return {
            success: true,
            strategy: 'merge_changes',
            resolvedData: mergedData,
            mergeMetadata: {
                versionsConsidered: versions.length,
                mergeTimestamp: Date.now()
            }
        };
    }
    
    /**
     * Perform CRDT merge operation
     */
    performCRDTMerge(versions) {
        if (versions.length === 0) return null;
        if (versions.length === 1) return versions[0];
        
        // Simple merge strategy - merge all non-conflicting fields
        const merged = { ...versions[0] };
        
        for (let i = 1; i < versions.length; i++) {
            const version = versions[i];
            
            for (const [key, value] of Object.entries(version)) {
                if (key === 'metadata') {
                    // Special handling for metadata
                    merged.metadata = this.mergeMetadata(merged.metadata, version.metadata);
                } else if (Array.isArray(value) && Array.isArray(merged[key])) {
                    // Merge arrays by combining unique elements
                    merged[key] = [...new Set([...merged[key], ...value])];
                } else if (typeof value === 'object' && typeof merged[key] === 'object') {
                    // Recursively merge objects
                    merged[key] = { ...merged[key], ...value };
                } else {
                    // Use latest value based on timestamp
                    const mergedTimestamp = merged.metadata?.updatedAt || 0;
                    const versionTimestamp = version.metadata?.updatedAt || 0;
                    
                    if (versionTimestamp > mergedTimestamp) {
                        merged[key] = value;
                    }
                }
            }
        }
        
        // Update metadata
        merged.metadata = {
            ...merged.metadata,
            updatedAt: Date.now(),
            mergedFrom: versions.length,
            mergeStrategy: 'crdt'
        };
        
        return merged;
    }
    
    /**
     * Merge metadata objects
     */
    mergeMetadata(meta1, meta2) {
        return {
            ...meta1,
            ...meta2,
            createdAt: Math.min(meta1.createdAt || Date.now(), meta2.createdAt || Date.now()),
            updatedAt: Math.max(meta1.updatedAt || 0, meta2.updatedAt || 0),
            size: Math.max(meta1.size || 0, meta2.size || 0),
            tags: [...new Set([...(meta1.tags || []), ...(meta2.tags || [])])]
        };
    }
    
    /**
     * Compare vector clocks
     */
    compareVectorClocks(clock1, clock2) {
        const allNodes = new Set([...clock1.keys(), ...clock2.keys()]);
        
        let clock1Greater = false;
        let clock2Greater = false;
        
        for (const node of allNodes) {
            const value1 = clock1.get(node) || 0;
            const value2 = clock2.get(node) || 0;
            
            if (value1 > value2) {
                clock1Greater = true;
            } else if (value2 > value1) {
                clock2Greater = true;
            }
        }
        
        if (clock1Greater && clock2Greater) {
            return 'concurrent';
        } else if (clock1Greater) {
            return 'greater';
        } else if (clock2Greater) {
            return 'lesser';
        } else {
            return 'equal';
        }
    }
    
    /**
     * Initialize vector clock
     */
    initializeVectorClock() {
        const nodeId = this.getNodeId();
        this.vectorClock.set(nodeId, 0);
    }
    
    /**
     * Increment vector clock
     */
    incrementVectorClock() {
        const nodeId = this.getNodeId();
        const currentValue = this.vectorClock.get(nodeId) || 0;
        this.vectorClock.set(nodeId, currentValue + 1);
        
        return new Map(this.vectorClock);
    }
    
    /**
     * Get vector clock snapshot
     */
    getVectorClockSnapshot() {
        return new Map(this.vectorClock);
    }
    
    /**
     * Get node ID
     */
    getNodeId() {
        if (!this.nodeId) {
            // Generate unique node ID
            this.nodeId = crypto.randomBytes(8).toString('hex');
        }
        return this.nodeId;
    }
    
    /**
     * Generate sync ID
     */
    generateSyncId() {
        return crypto.randomBytes(16).toString('hex');
    }
    
    /**
     * Generate conflict ID
     */
    generateConflictId(contextKey) {
        return crypto.createHash('sha256')
            .update(contextKey + Date.now())
            .digest('hex')
            .substring(0, 16);
    }
    
    /**
     * Clean up old conflicts
     */
    async cleanupOldConflicts() {
        const now = Date.now();
        const expiredConflicts = [];
        
        for (const [conflictId, conflict] of this.conflicts.entries()) {
            const age = now - conflict.timestamp;
            
            if (age > this.config.maxConflictAge) {
                if (conflict.status === 'resolved' || conflict.status === 'failed') {
                    expiredConflicts.push(conflictId);
                } else if (conflict.attempts >= this.config.retryAttempts) {
                    conflict.status = 'expired';
                    expiredConflicts.push(conflictId);
                }
            }
        }
        
        for (const conflictId of expiredConflicts) {
            this.conflicts.delete(conflictId);
        }
        
        if (expiredConflicts.length > 0) {
            this.emit('conflictsCleanedUp', { count: expiredConflicts.length });
        }
    }
    
    /**
     * Get synchronization status
     */
    getSyncStatus() {
        return {
            inProgress: this.syncInProgress,
            queueSize: this.syncQueue.length,
            lastSyncTime: this.lastSyncTime,
            activeConflicts: this.conflicts.size,
            vectorClock: Object.fromEntries(this.vectorClock),
            peerCount: this.peerNodes.size
        };
    }
    
    /**
     * Stop synchronization
     */
    stop() {
        if (this.syncTimer) {
            clearInterval(this.syncTimer);
            this.syncTimer = null;
        }
        
        this.emit('stopped');
    }
}

module.exports = ContextSynchronizer;