/**
 * RecoveryStrategies - Comprehensive error recovery implementations
 * Provides specific recovery procedures for different error types
 */

const fs = require('fs').promises;
const path = require('path');
const { exec } = require('child_process');
const { promisify } = require('util');

const execAsync = promisify(exec);

class RecoveryStrategies {
    constructor(config = {}) {
        this.config = {
            backupPath: path.join(__dirname, '../../backups'),
            maxRollbackDepth: 5,
            serviceRestartTimeout: 30000,
            dataRepairAttempts: 3,
            ...config
        };
    }

    /**
     * Restart service recovery strategy
     */
    async restartService(errorEntry) {
        console.log(`Attempting service restart for error ${errorEntry.id}`);
        
        try {
            const serviceName = this.extractServiceName(errorEntry);
            
            if (serviceName) {
                await this.stopService(serviceName);
                await this.waitForServiceStop(serviceName);
                await this.startService(serviceName);
                
                const isHealthy = await this.verifyServiceHealth(serviceName);
                
                return {
                    success: isHealthy,
                    strategy: 'restart-service',
                    details: { serviceName, healthy: isHealthy }
                };
            }
            
            return { success: false, error: 'Service name not identified' };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Rollback state recovery strategy
     */
    async rollbackState(errorEntry) {
        console.log(`Attempting state rollback for error ${errorEntry.id}`);
        
        try {
            const stateFile = this.extractStateFile(errorEntry);
            const backup = await this.findLatestBackup(stateFile);
            
            if (backup) {
                await this.createCurrentStateBackup(stateFile);
                await this.restoreFromBackup(stateFile, backup);
                
                const isValid = await this.validateRestoredState(stateFile);
                
                return {
                    success: isValid,
                    strategy: 'rollback-state',
                    details: { stateFile, backup, valid: isValid }
                };
            }
            
            return { success: false, error: 'No valid backup found' };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Data repair recovery strategy
     */
    async repairData(errorEntry) {
        console.log(`Attempting data repair for error ${errorEntry.id}`);
        
        try {
            const dataPath = this.extractDataPath(errorEntry);
            const repairActions = [];
            
            // Check for file corruption
            if (await this.isFileCorrupted(dataPath)) {
                repairActions.push(await this.repairCorruptedFile(dataPath));
            }
            
            // Check for missing dependencies
            const missingDeps = await this.findMissingDependencies(dataPath);
            if (missingDeps.length > 0) {
                repairActions.push(await this.restoreMissingDependencies(missingDeps));
            }
            
            // Validate data integrity
            const isIntact = await this.validateDataIntegrity(dataPath);
            
            return {
                success: isIntact,
                strategy: 'repair-data',
                details: { dataPath, actions: repairActions, intact: isIntact }
            };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Alternative path recovery strategy
     */
    async useAlternativePath(errorEntry) {
        console.log(`Attempting alternative path for error ${errorEntry.id}`);
        
        try {
            const originalPath = this.extractOriginalPath(errorEntry);
            const alternatives = await this.findAlternativePaths(originalPath);
            
            for (const altPath of alternatives) {
                try {
                    const success = await this.testAlternativePath(altPath);
                    if (success) {
                        await this.updatePathConfiguration(originalPath, altPath);
                        
                        return {
                            success: true,
                            strategy: 'alternative-path',
                            details: { originalPath, alternativePath: altPath }
                        };
                    }
                } catch (altError) {
                    console.log(`Alternative path ${altPath} failed:`, altError.message);
                }
            }
            
            return { success: false, error: 'No working alternative paths found' };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Graceful degradation recovery strategy
     */
    async enableGracefulDegradation(errorEntry) {
        console.log(`Enabling graceful degradation for error ${errorEntry.id}`);
        
        try {
            const component = this.extractComponent(errorEntry);
            const degradationLevel = this.assessDegradationLevel(errorEntry);
            
            const actions = [];
            
            switch (degradationLevel) {
                case 'minimal':
                    actions.push(await this.disableNonEssentialFeatures(component));
                    break;
                case 'moderate':
                    actions.push(await this.enableCachedResponses(component));
                    actions.push(await this.reduceProcessingLoad(component));
                    break;
                case 'severe':
                    actions.push(await this.enableMaintenanceMode(component));
                    actions.push(await this.notifyUsers(component));
                    break;
            }
            
            return {
                success: true,
                strategy: 'graceful-degradation',
                details: { component, level: degradationLevel, actions }
            };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Generic recovery strategy for unknown error types
     */
    async genericRecovery(errorEntry) {
        console.log(`Attempting generic recovery for error ${errorEntry.id}`);
        
        try {
            const actions = [];
            
            // Clear temporary files
            actions.push(await this.clearTemporaryFiles());
            
            // Reset caches
            actions.push(await this.resetCaches());
            
            // Verify system resources
            actions.push(await this.verifySystemResources());
            
            // Restart core processes if needed
            if (errorEntry.severity >= 4) {
                actions.push(await this.restartCoreProcesses());
            }
            
            return {
                success: true,
                strategy: 'generic-recovery',
                details: { actions }
            };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // Service management utilities
    async stopService(serviceName) {
        try {
            await execAsync(`pkill -f ${serviceName}`);
        } catch (error) {
            // Service might not be running
            console.log(`Service ${serviceName} was not running`);
        }
    }

    async startService(serviceName) {
        const serviceMap = {
            'synapse-core': 'node src/index.js',
            'synapse-api': 'node src/api/server.js',
            'synapse-processor': 'node src/processing/processor.js'
        };
        
        const command = serviceMap[serviceName] || `node src/${serviceName}.js`;
        return execAsync(command);
    }

    async waitForServiceStop(serviceName, timeout = 10000) {
        const startTime = Date.now();
        
        while (Date.now() - startTime < timeout) {
            try {
                await execAsync(`pgrep -f ${serviceName}`);
                await new Promise(resolve => setTimeout(resolve, 500));
            } catch (error) {
                // Process not found, service stopped
                return true;
            }
        }
        
        throw new Error(`Service ${serviceName} failed to stop within timeout`);
    }

    async verifyServiceHealth(serviceName) {
        try {
            // Check if process is running
            await execAsync(`pgrep -f ${serviceName}`);
            
            // Additional health checks based on service type
            if (serviceName.includes('api')) {
                return await this.checkApiHealth();
            }
            
            return true;
        } catch (error) {
            return false;
        }
    }

    // Backup and restore utilities
    async findLatestBackup(filePath) {
        try {
            const backupDir = path.join(this.config.backupPath, path.dirname(filePath));
            const files = await fs.readdir(backupDir);
            
            const backups = files
                .filter(f => f.startsWith(path.basename(filePath)))
                .map(f => ({
                    name: f,
                    path: path.join(backupDir, f),
                    timestamp: this.extractTimestamp(f)
                }))
                .sort((a, b) => b.timestamp - a.timestamp);
            
            return backups.length > 0 ? backups[0].path : null;
        } catch (error) {
            return null;
        }
    }

    async createCurrentStateBackup(filePath) {
        try {
            const timestamp = Date.now();
            const backupName = `${path.basename(filePath)}.backup.${timestamp}`;
            const backupPath = path.join(this.config.backupPath, path.dirname(filePath), backupName);
            
            await fs.mkdir(path.dirname(backupPath), { recursive: true });
            await fs.copyFile(filePath, backupPath);
            
            return backupPath;
        } catch (error) {
            console.error('Failed to create backup:', error);
            throw error;
        }
    }

    async restoreFromBackup(filePath, backupPath) {
        try {
            await fs.copyFile(backupPath, filePath);
            return true;
        } catch (error) {
            console.error('Failed to restore from backup:', error);
            throw error;
        }
    }

    // Data integrity utilities
    async isFileCorrupted(filePath) {
        try {
            const stats = await fs.stat(filePath);
            if (stats.size === 0) return true;
            
            // Basic JSON validation for JSON files
            if (path.extname(filePath) === '.json') {
                const content = await fs.readFile(filePath, 'utf8');
                JSON.parse(content);
            }
            
            return false;
        } catch (error) {
            return true;
        }
    }

    async validateDataIntegrity(dataPath) {
        try {
            // Perform various integrity checks
            const stats = await fs.stat(dataPath);
            if (stats.size === 0) return false;
            
            // Check file format
            const isValidFormat = await this.validateFileFormat(dataPath);
            if (!isValidFormat) return false;
            
            // Check data consistency
            const isConsistent = await this.validateDataConsistency(dataPath);
            
            return isConsistent;
        } catch (error) {
            return false;
        }
    }

    // Path and dependency utilities
    async findAlternativePaths(originalPath) {
        const alternatives = [];
        
        // Try common alternative locations
        const commonAlts = [
            originalPath.replace('/src/', '/backup/src/'),
            originalPath.replace('.js', '.backup.js'),
            originalPath + '.fallback'
        ];
        
        for (const alt of commonAlts) {
            try {
                await fs.access(alt);
                alternatives.push(alt);
            } catch (error) {
                // Path doesn't exist
            }
        }
        
        return alternatives;
    }

    async testAlternativePath(altPath) {
        try {
            await fs.access(altPath);
            
            // Additional tests based on file type
            if (altPath.endsWith('.js')) {
                // Basic syntax check for JS files
                const content = await fs.readFile(altPath, 'utf8');
                new Function(content); // Will throw if syntax error
            }
            
            return true;
        } catch (error) {
            return false;
        }
    }

    // Utility methods for error analysis
    extractServiceName(errorEntry) {
        if (errorEntry.context && errorEntry.context.service) {
            return errorEntry.context.service;
        }
        
        // Try to extract from error message or stack
        const patterns = [
            /service[:\s]+([a-zA-Z0-9-_]+)/i,
            /process[:\s]+([a-zA-Z0-9-_]+)/i
        ];
        
        for (const pattern of patterns) {
            const match = errorEntry.error.message.match(pattern);
            if (match) return match[1];
        }
        
        return 'synapse-core'; // Default service
    }

    extractStateFile(errorEntry) {
        if (errorEntry.context && errorEntry.context.stateFile) {
            return errorEntry.context.stateFile;
        }
        return path.join(__dirname, '../../memory/state.json');
    }

    extractDataPath(errorEntry) {
        if (errorEntry.context && errorEntry.context.dataPath) {
            return errorEntry.context.dataPath;
        }
        
        // Extract from error message
        const pathPattern = /(?:path|file)[:\s]+([^\s,]+)/i;
        const match = errorEntry.error.message.match(pathPattern);
        
        return match ? match[1] : __dirname;
    }

    extractOriginalPath(errorEntry) {
        return errorEntry.context?.originalPath || errorEntry.context?.path || './';
    }

    extractComponent(errorEntry) {
        return errorEntry.context?.component || errorEntry.type || 'unknown';
    }

    assessDegradationLevel(errorEntry) {
        if (errorEntry.severity >= 5) return 'severe';
        if (errorEntry.severity >= 4) return 'moderate';
        return 'minimal';
    }

    extractTimestamp(filename) {
        const match = filename.match(/\.(\d+)$/);
        return match ? parseInt(match[1]) : 0;
    }
}

module.exports = RecoveryStrategies;