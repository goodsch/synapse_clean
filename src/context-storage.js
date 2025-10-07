/**
 * Synapse Context Storage
 * High-performance storage layer for context management
 * Handles persistent storage, indexing, and retrieval optimization
 */

const fs = require('fs').promises;
const path = require('path');
const crypto = require('crypto');

class ContextStorage {
    constructor(basePath, options = {}) {
        this.basePath = basePath;
        this.config = {
            indexFile: path.join(basePath, 'context', 'index.json'),
            storePath: path.join(basePath, 'context', 'store'),
            backupPath: path.join(basePath, 'context', 'backup'),
            compression: options.compression || true,
            encryption: options.encryption || false,
            ...options
        };
        
        this.index = new Map();
        this.loadIndex();
    }
    
    /**
     * Load context index from disk
     */
    async loadIndex() {
        try {
            const indexData = await fs.readFile(this.config.indexFile, 'utf8');
            const indexObj = JSON.parse(indexData);
            
            this.index = new Map(Object.entries(indexObj));
        } catch (error) {
            // Index file doesn't exist or is corrupted, create new one
            this.index = new Map();
            await this.saveIndex();
        }
    }
    
    /**
     * Save context index to disk
     */
    async saveIndex() {
        try {
            const indexObj = Object.fromEntries(this.index);
            await fs.writeFile(
                this.config.indexFile,
                JSON.stringify(indexObj, null, 2),
                'utf8'
            );
        } catch (error) {
            console.error('Failed to save context index:', error);
            throw error;
        }
    }
    
    /**
     * Store context data to disk
     */
    async storeContext(key, contextData) {
        try {
            const fileName = this.generateFileName(key);
            const filePath = path.join(this.config.storePath, fileName);
            
            // Prepare data for storage
            let dataToStore = JSON.stringify(contextData, null, 2);
            
            // Apply compression if enabled
            if (this.config.compression) {
                dataToStore = await this.compress(dataToStore);
            }
            
            // Write to disk
            await fs.writeFile(filePath, dataToStore);
            
            // Update index
            this.index.set(key, {
                fileName,
                size: dataToStore.length,
                lastModified: Date.now(),
                version: contextData.version,
                checksum: this.calculateChecksum(contextData),
                compressed: this.config.compression,
                encrypted: contextData.encrypted || false
            });
            
            await this.saveIndex();
            
            return {
                success: true,
                filePath,
                size: dataToStore.length
            };
            
        } catch (error) {
            console.error('Failed to store context:', error);
            throw error;
        }
    }
    
    /**
     * Load context data from disk
     */
    async loadContext(key) {
        try {
            const indexEntry = this.index.get(key);
            if (!indexEntry) {
                return null;
            }
            
            const filePath = path.join(this.config.storePath, indexEntry.fileName);
            let fileData = await fs.readFile(filePath);
            
            // Decompress if needed
            if (indexEntry.compressed) {
                fileData = await this.decompress(fileData);
            }
            
            const contextData = JSON.parse(fileData.toString());
            
            // Verify checksum
            const currentChecksum = this.calculateChecksum(contextData);
            if (currentChecksum !== indexEntry.checksum) {
                throw new Error('Context data integrity check failed');
            }
            
            return contextData;
            
        } catch (error) {
            console.error('Failed to load context:', error);
            throw error;
        }
    }
    
    /**
     * Delete context from storage
     */
    async deleteContext(key) {
        try {
            const indexEntry = this.index.get(key);
            if (!indexEntry) {
                return { success: false, reason: 'not_found' };
            }
            
            const filePath = path.join(this.config.storePath, indexEntry.fileName);
            
            // Move to backup before deletion
            const backupPath = path.join(
                this.config.backupPath,
                `${indexEntry.fileName}.backup.${Date.now()}`
            );
            
            await fs.rename(filePath, backupPath);
            
            // Remove from index
            this.index.delete(key);
            await this.saveIndex();
            
            return {
                success: true,
                backedUp: backupPath
            };
            
        } catch (error) {
            console.error('Failed to delete context:', error);
            throw error;
        }
    }
    
    /**
     * Search contexts in storage
     */
    async searchStorage(query, filters = {}, options = {}) {
        try {
            const results = [];
            
            for (const [key, indexEntry] of this.index.entries()) {
                // Apply filters
                if (filters.dateRange) {
                    const { start, end } = filters.dateRange;
                    if (indexEntry.lastModified < start || indexEntry.lastModified > end) {
                        continue;
                    }
                }
                
                if (filters.maxSize && indexEntry.size > filters.maxSize) {
                    continue;
                }
                
                // Load context data for content search
                if (query && typeof query === 'string') {
                    try {
                        const contextData = await this.loadContext(key);
                        const contentStr = JSON.stringify(contextData).toLowerCase();
                        
                        if (!contentStr.includes(query.toLowerCase())) {
                            continue;
                        }
                    } catch (error) {
                        // Skip corrupted contexts
                        continue;
                    }
                }
                
                results.push({
                    key,
                    metadata: {
                        size: indexEntry.size,
                        lastModified: indexEntry.lastModified,
                        version: indexEntry.version,
                        fileName: indexEntry.fileName
                    },
                    relevanceScore: this.calculateSearchRelevance(key, query, indexEntry)
                });
                
                // Apply limit
                if (options.limit && results.length >= options.limit) {
                    break;
                }
            }
            
            return results;
            
        } catch (error) {
            console.error('Search storage failed:', error);
            throw error;
        }
    }
    
    /**
     * Get storage statistics
     */
    async getStorageStats() {
        try {
            let totalSize = 0;
            let totalFiles = this.index.size;
            let oldestFile = Date.now();
            let newestFile = 0;
            
            for (const [key, entry] of this.index.entries()) {
                totalSize += entry.size;
                oldestFile = Math.min(oldestFile, entry.lastModified);
                newestFile = Math.max(newestFile, entry.lastModified);
            }
            
            // Get disk usage
            const storeDirStats = await fs.stat(this.config.storePath).catch(() => ({ size: 0 }));
            
            return {
                totalContexts: totalFiles,
                totalSize,
                averageSize: totalFiles > 0 ? Math.round(totalSize / totalFiles) : 0,
                oldestContext: oldestFile,
                newestContext: newestFile,
                diskUsage: storeDirStats.size || 0,
                compressionEnabled: this.config.compression,
                encryptionEnabled: this.config.encryption
            };
            
        } catch (error) {
            console.error('Failed to get storage stats:', error);
            throw error;
        }
    }
    
    /**
     * Optimize storage by reorganizing and cleaning up
     */
    async optimizeStorage() {
        try {
            const optimizationResults = {
                defragmented: 0,
                compressed: 0,
                cleaned: 0,
                spaceFreed: 0
            };
            
            // Rebuild index to remove orphaned entries
            const validEntries = new Map();
            
            for (const [key, entry] of this.index.entries()) {
                const filePath = path.join(this.config.storePath, entry.fileName);
                
                try {
                    const stats = await fs.stat(filePath);
                    validEntries.set(key, {
                        ...entry,
                        actualSize: stats.size
                    });
                } catch (error) {
                    // File doesn't exist, remove from index
                    optimizationResults.cleaned++;
                }
            }
            
            this.index = validEntries;
            await this.saveIndex();
            
            return {
                success: true,
                ...optimizationResults
            };
            
        } catch (error) {
            console.error('Storage optimization failed:', error);
            throw error;
        }
    }
    
    /**
     * Backup all contexts
     */
    async backupAllContexts() {
        try {
            const backupId = `backup_${Date.now()}`;
            const backupDir = path.join(this.config.backupPath, backupId);
            
            await fs.mkdir(backupDir, { recursive: true });
            
            let backedUpCount = 0;
            let totalSize = 0;
            
            for (const [key, entry] of this.index.entries()) {
                try {
                    const sourcePath = path.join(this.config.storePath, entry.fileName);
                    const backupPath = path.join(backupDir, entry.fileName);
                    
                    await fs.copyFile(sourcePath, backupPath);
                    
                    backedUpCount++;
                    totalSize += entry.size;
                    
                } catch (error) {
                    console.warn(`Failed to backup context ${key}:`, error.message);
                }
            }
            
            // Backup index file
            const indexBackupPath = path.join(backupDir, 'index.json');
            await fs.copyFile(this.config.indexFile, indexBackupPath);
            
            return {
                success: true,
                backupId,
                backupPath: backupDir,
                contextsBackedUp: backedUpCount,
                totalSize
            };
            
        } catch (error) {
            console.error('Backup failed:', error);
            throw error;
        }
    }
    
    /**
     * Restore from backup
     */
    async restoreFromBackup(backupId) {
        try {
            const backupDir = path.join(this.config.backupPath, backupId);
            
            // Verify backup exists
            const backupStats = await fs.stat(backupDir);
            if (!backupStats.isDirectory()) {
                throw new Error('Backup not found');
            }
            
            // Restore index
            const indexBackupPath = path.join(backupDir, 'index.json');
            await fs.copyFile(indexBackupPath, this.config.indexFile);
            
            // Reload index
            await this.loadIndex();
            
            // Restore context files
            let restoredCount = 0;
            
            for (const [key, entry] of this.index.entries()) {
                try {
                    const backupPath = path.join(backupDir, entry.fileName);
                    const targetPath = path.join(this.config.storePath, entry.fileName);
                    
                    await fs.copyFile(backupPath, targetPath);
                    restoredCount++;
                    
                } catch (error) {
                    console.warn(`Failed to restore context ${key}:`, error.message);
                }
            }
            
            return {
                success: true,
                restoredContexts: restoredCount
            };
            
        } catch (error) {
            console.error('Restore failed:', error);
            throw error;
        }
    }
    
    /**
     * Generate unique filename for context
     */
    generateFileName(key) {
        const hash = crypto.createHash('sha256').update(key).digest('hex');
        return `context_${hash.substring(0, 16)}.json`;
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
     * Calculate search relevance score
     */
    calculateSearchRelevance(key, query, indexEntry) {
        if (!query) return 1.0;
        
        let score = 0;
        
        // Key match bonus
        if (key.toLowerCase().includes(query.toLowerCase())) {
            score += 2.0;
        }
        
        // Recency bonus
        const daysSinceModified = (Date.now() - indexEntry.lastModified) / (1000 * 60 * 60 * 24);
        score += Math.max(0, 1.0 - daysSinceModified / 30); // Decay over 30 days
        
        // Size penalty for very large contexts
        if (indexEntry.size > 1024 * 1024) { // 1MB
            score *= 0.8;
        }
        
        return Math.max(0.1, score);
    }
    
    /**
     * Compress data (placeholder for actual compression)
     */
    async compress(data) {
        // In a real implementation, use zlib or another compression library
        return Buffer.from(data, 'utf8');
    }
    
    /**
     * Decompress data (placeholder for actual decompression)
     */
    async decompress(data) {
        // In a real implementation, use zlib or another compression library
        return data;
    }
    
    /**
     * Clean up old backups
     */
    async cleanupBackups(maxAge = 7 * 24 * 60 * 60 * 1000) { // 7 days
        try {
            const backupDirs = await fs.readdir(this.config.backupPath);
            let cleanedCount = 0;
            let spaceFreed = 0;
            
            for (const dir of backupDirs) {
                const backupPath = path.join(this.config.backupPath, dir);
                const stats = await fs.stat(backupPath).catch(() => null);
                
                if (stats && stats.isDirectory()) {
                    const age = Date.now() - stats.mtime.getTime();
                    
                    if (age > maxAge) {
                        // Calculate size before deletion
                        const size = await this.getDirectorySize(backupPath);
                        
                        // Remove backup directory
                        await fs.rmdir(backupPath, { recursive: true });
                        
                        cleanedCount++;
                        spaceFreed += size;
                    }
                }
            }
            
            return {
                success: true,
                cleanedBackups: cleanedCount,
                spaceFreed
            };
            
        } catch (error) {
            console.error('Backup cleanup failed:', error);
            throw error;
        }
    }
    
    /**
     * Get directory size recursively
     */
    async getDirectorySize(dirPath) {
        try {
            let size = 0;
            const items = await fs.readdir(dirPath);
            
            for (const item of items) {
                const itemPath = path.join(dirPath, item);
                const stats = await fs.stat(itemPath);
                
                if (stats.isDirectory()) {
                    size += await this.getDirectorySize(itemPath);
                } else {
                    size += stats.size;
                }
            }
            
            return size;
            
        } catch (error) {
            return 0;
        }
    }
}

module.exports = ContextStorage;