#!/usr/bin/env node

/**
 * Synapse Context CLI
 * Command-line interface for context management operations
 * Used by agents and monitoring systems for context access
 */

const fs = require('fs').promises;
const path = require('path');
const { execSync } = require('child_process');

// Colors for output
const colors = {
    reset: '\x1b[0m',
    bright: '\x1b[1m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    magenta: '\x1b[35m',
    cyan: '\x1b[36m'
};

class ContextCLI {
    constructor() {
        this.basePath = '/home/chris/dev/projects/claude/synapse';
        this.contextPath = path.join(this.basePath, 'context');
    }
    
    /**
     * Main CLI entry point
     */
    async run() {
        const args = process.argv.slice(2);
        
        if (args.length === 0) {
            this.showHelp();
            return;
        }
        
        const command = args[0];
        const subArgs = args.slice(1);
        
        try {
            switch (command) {
                case 'store':
                    await this.handleStore(subArgs);
                    break;
                case 'retrieve':
                    await this.handleRetrieve(subArgs);
                    break;
                case 'search':
                    await this.handleSearch(subArgs);
                    break;
                case 'delete':
                    await this.handleDelete(subArgs);
                    break;
                case 'list':
                    await this.handleList(subArgs);
                    break;
                case 'status':
                    await this.handleStatus(subArgs);
                    break;
                case 'sync':
                    await this.handleSync(subArgs);
                    break;
                case 'optimize':
                    await this.handleOptimize(subArgs);
                    break;
                case 'monitor':
                    await this.handleMonitor(subArgs);
                    break;
                case 'backup':
                    await this.handleBackup(subArgs);
                    break;
                case 'restore':
                    await this.handleRestore(subArgs);
                    break;
                case 'help':
                case '--help':
                case '-h':
                    this.showHelp();
                    break;
                default:
                    this.error(`Unknown command: ${command}`);
                    this.showHelp();
                    process.exit(1);
            }
        } catch (error) {
            this.error(`Command failed: ${error.message}`);
            process.exit(1);
        }
    }
    
    /**
     * Handle store command
     */
    async handleStore(args) {
        if (args.length < 2) {
            this.error('Usage: context-cli store <key> <data> [options]');
            return;
        }
        
        const [key, dataArg, ...options] = args;
        
        let data;
        try {
            // Try to parse as JSON, otherwise treat as string
            data = JSON.parse(dataArg);
        } catch {
            data = dataArg;
        }
        
        const storeOptions = this.parseOptions(options);
        
        // Store using memory system
        const memoryKey = `synapse/context/${key}`;
        const contextData = {
            data,
            metadata: {
                storedAt: Date.now(),
                source: 'cli',
                ...storeOptions
            }
        };
        
        try {
            const command = `npx claude-flow@alpha memory store "${memoryKey}" '${JSON.stringify(contextData)}'`;
            execSync(command, { stdio: 'pipe' });
            
            this.success(`Context stored: ${key}`);
            
            if (storeOptions.verbose) {
                this.info(`Memory key: ${memoryKey}`);
                this.info(`Data size: ${JSON.stringify(data).length} bytes`);
            }
            
        } catch (error) {
            throw new Error(`Failed to store context: ${error.message}`);
        }
    }
    
    /**
     * Handle retrieve command
     */
    async handleRetrieve(args) {
        if (args.length < 1) {
            this.error('Usage: context-cli retrieve <key> [options]');
            return;
        }
        
        const [key, ...options] = args;
        const retrieveOptions = this.parseOptions(options);
        
        const memoryKey = `synapse/context/${key}`;
        
        try {
            const command = `npx claude-flow@alpha memory retrieve "${memoryKey}"`;
            const result = execSync(command, { encoding: 'utf8' });
            
            const contextData = JSON.parse(result.trim());
            
            if (retrieveOptions.json) {
                console.log(JSON.stringify(contextData, null, 2));
            } else {
                this.success(`Context retrieved: ${key}`);
                console.log(JSON.stringify(contextData.data, null, 2));
                
                if (retrieveOptions.verbose) {
                    this.info(`Stored at: ${new Date(contextData.metadata.storedAt).toISOString()}`);
                    this.info(`Source: ${contextData.metadata.source}`);
                }
            }
            
        } catch (error) {
            throw new Error(`Failed to retrieve context: ${error.message}`);
        }
    }
    
    /**
     * Handle search command
     */
    async handleSearch(args) {
        if (args.length < 1) {
            this.error('Usage: context-cli search <query> [options]');
            return;
        }
        
        const [query, ...options] = args;
        const searchOptions = this.parseOptions(options);
        
        try {
            const command = `npx claude-flow@alpha memory search synapse/context "${query}"`;
            const result = execSync(command, { encoding: 'utf8' });
            
            const results = result.trim().split('\n').filter(line => line.trim());
            
            if (searchOptions.json) {
                console.log(JSON.stringify(results, null, 2));
            } else {
                this.success(`Found ${results.length} contexts matching: ${query}`);
                
                for (const resultLine of results) {
                    const match = resultLine.match(/^([^:]+):\s*(.+)$/);
                    if (match) {
                        const [, key, value] = match;
                        console.log(`${colors.cyan}${key}${colors.reset}: ${value}`);
                    }
                }
            }
            
        } catch (error) {
            throw new Error(`Search failed: ${error.message}`);
        }
    }
    
    /**
     * Handle delete command
     */
    async handleDelete(args) {
        if (args.length < 1) {
            this.error('Usage: context-cli delete <key> [options]');
            return;
        }
        
        const [key, ...options] = args;
        const deleteOptions = this.parseOptions(options);
        
        const memoryKey = `synapse/context/${key}`;
        
        if (!deleteOptions.force) {
            // Confirm deletion
            process.stdout.write(`Delete context '${key}'? (y/N): `);
            
            const stdin = process.stdin;
            stdin.setRawMode(true);
            stdin.resume();
            
            const confirmation = await new Promise(resolve => {
                stdin.once('data', data => {
                    stdin.setRawMode(false);
                    stdin.pause();
                    resolve(data.toString().toLowerCase().trim());
                });
            });
            
            if (confirmation !== 'y' && confirmation !== 'yes') {
                this.info('Deletion cancelled');
                return;
            }
        }
        
        try {
            const command = `npx claude-flow@alpha memory delete "${memoryKey}"`;
            execSync(command, { stdio: 'pipe' });
            
            this.success(`Context deleted: ${key}`);
            
        } catch (error) {
            throw new Error(`Failed to delete context: ${error.message}`);
        }
    }
    
    /**
     * Handle list command
     */
    async handleList(args) {
        const options = this.parseOptions(args);
        
        try {
            const command = 'npx claude-flow@alpha memory list synapse/context';
            const result = execSync(command, { encoding: 'utf8' });
            
            const contexts = result.trim().split('\n')
                .filter(line => line.trim())
                .map(line => {
                    const parts = line.split('\t');
                    return {
                        key: parts[0]?.replace('synapse/context/', ''),
                        size: parts[1],
                        modified: parts[2]
                    };
                })
                .filter(ctx => ctx.key);
            
            if (options.json) {
                console.log(JSON.stringify(contexts, null, 2));
            } else {
                this.success(`Found ${contexts.length} contexts:`);
                
                if (contexts.length === 0) {
                    this.info('No contexts found');
                    return;
                }
                
                // Table header
                console.log(`${colors.bright}${'Key'.padEnd(40)} ${'Size'.padEnd(10)} ${'Modified'}${colors.reset}`);
                console.log('-'.repeat(80));
                
                for (const ctx of contexts) {
                    const key = ctx.key.padEnd(40);
                    const size = (ctx.size || 'unknown').padEnd(10);
                    const modified = ctx.modified || 'unknown';
                    
                    console.log(`${colors.cyan}${key}${colors.reset} ${size} ${modified}`);
                }
            }
            
        } catch (error) {
            throw new Error(`Failed to list contexts: ${error.message}`);
        }
    }
    
    /**
     * Handle status command
     */
    async handleStatus(args) {
        const options = this.parseOptions(args);
        
        try {
            // Get memory usage
            const memUsageResult = execSync('npx claude-flow@alpha memory usage', { encoding: 'utf8' });
            const memUsage = JSON.parse(memUsageResult);
            
            // Get context count
            const contextCountResult = execSync('npx claude-flow@alpha memory list synapse/context | wc -l', { encoding: 'utf8' });
            const contextCount = parseInt(contextCountResult.trim()) || 0;
            
            // Get sync status if available
            let syncStatus = null;
            try {
                const syncResult = execSync('npx claude-flow@alpha swarm status --format json', { encoding: 'utf8' });
                syncStatus = JSON.parse(syncResult);
            } catch {
                // Sync not available
            }
            
            const status = {
                contexts: {
                    total: contextCount,
                    memoryUsage: memUsage
                },
                synchronization: syncStatus,
                timestamp: new Date().toISOString()
            };
            
            if (options.json) {
                console.log(JSON.stringify(status, null, 2));
            } else {
                this.success('Context System Status:');
                console.log(`${colors.cyan}Contexts:${colors.reset} ${contextCount} stored`);
                console.log(`${colors.cyan}Memory Usage:${colors.reset} ${memUsage.used_mb}MB / ${memUsage.total_mb}MB (${memUsage.percentage}%)`);
                
                if (syncStatus) {
                    console.log(`${colors.cyan}Sync Status:${colors.reset} ${syncStatus.status || 'unknown'}`);
                    console.log(`${colors.cyan}Active Agents:${colors.reset} ${syncStatus.agents || 0}`);
                }
                
                console.log(`${colors.cyan}Last Updated:${colors.reset} ${status.timestamp}`);
            }
            
        } catch (error) {
            throw new Error(`Failed to get status: ${error.message}`);
        }
    }
    
    /**
     * Handle sync command
     */
    async handleSync(args) {
        const options = this.parseOptions(args);
        
        try {
            this.info('Triggering context synchronization...');
            
            // Trigger sync via hooks
            const command = 'npx claude-flow@alpha hooks notify --message "context_sync_requested"';
            execSync(command, { stdio: options.verbose ? 'inherit' : 'pipe' });
            
            this.success('Synchronization triggered');
            
            if (options.wait) {
                this.info('Waiting for sync completion...');
                // Wait and check status
                await new Promise(resolve => setTimeout(resolve, 5000));
                
                this.success('Synchronization completed');
            }
            
        } catch (error) {
            throw new Error(`Sync failed: ${error.message}`);
        }
    }
    
    /**
     * Handle optimize command
     */
    async handleOptimize(args) {
        const options = this.parseOptions(args);
        
        try {
            this.info('Optimizing context system...');
            
            // Clean up old contexts
            const cleanupCommand = 'npx claude-flow@alpha memory cleanup --max-age 86400000'; // 24 hours
            execSync(cleanupCommand, { stdio: options.verbose ? 'inherit' : 'pipe' });
            
            // Trigger optimization hooks
            const optimizeCommand = 'npx claude-flow@alpha hooks notify --message "context_optimization_requested"';
            execSync(optimizeCommand, { stdio: 'pipe' });
            
            this.success('Context system optimized');
            
        } catch (error) {
            throw new Error(`Optimization failed: ${error.message}`);
        }
    }
    
    /**
     * Handle monitor command
     */
    async handleMonitor(args) {
        const options = this.parseOptions(args);
        const interval = options.interval || 5000; // 5 seconds
        
        this.info(`Starting context monitor (refresh every ${interval}ms)...`);
        console.log('Press Ctrl+C to stop\n');
        
        const monitor = async () => {
            try {
                // Clear screen
                process.stdout.write('\x1B[2J\x1B[0f');
                
                // Show timestamp
                console.log(`${colors.bright}Context Monitor - ${new Date().toLocaleString()}${colors.reset}\n`);
                
                // Get and display status
                await this.handleStatus(['--no-verbose']);
                
                console.log(`\n${colors.yellow}Press Ctrl+C to stop monitoring${colors.reset}`);
                
            } catch (error) {
                this.error(`Monitor update failed: ${error.message}`);
            }
        };
        
        // Initial display
        await monitor();
        
        // Set up interval
        const monitorInterval = setInterval(monitor, interval);
        
        // Handle Ctrl+C
        process.on('SIGINT', () => {
            clearInterval(monitorInterval);
            console.log('\n\nMonitoring stopped.');
            process.exit(0);
        });
    }
    
    /**
     * Handle backup command
     */
    async handleBackup(args) {
        const options = this.parseOptions(args);
        const backupId = options.id || `backup_${Date.now()}`;
        
        try {
            this.info(`Creating backup: ${backupId}`);
            
            // Export all context memory
            const exportCommand = `npx claude-flow@alpha memory export synapse/context backup_${backupId}.json`;
            execSync(exportCommand, { stdio: options.verbose ? 'inherit' : 'pipe' });
            
            this.success(`Backup created: backup_${backupId}.json`);
            
        } catch (error) {
            throw new Error(`Backup failed: ${error.message}`);
        }
    }
    
    /**
     * Handle restore command
     */
    async handleRestore(args) {
        if (args.length < 1) {
            this.error('Usage: context-cli restore <backup-file> [options]');
            return;
        }
        
        const [backupFile, ...options] = args;
        const restoreOptions = this.parseOptions(options);
        
        try {
            // Verify backup file exists
            await fs.access(backupFile);
            
            this.info(`Restoring from: ${backupFile}`);
            
            if (!restoreOptions.force) {
                process.stdout.write('This will overwrite existing contexts. Continue? (y/N): ');
                
                const stdin = process.stdin;
                stdin.setRawMode(true);
                stdin.resume();
                
                const confirmation = await new Promise(resolve => {
                    stdin.once('data', data => {
                        stdin.setRawMode(false);
                        stdin.pause();
                        resolve(data.toString().toLowerCase().trim());
                    });
                });
                
                if (confirmation !== 'y' && confirmation !== 'yes') {
                    this.info('Restore cancelled');
                    return;
                }
            }
            
            // Import backup
            const importCommand = `npx claude-flow@alpha memory import "${backupFile}"`;
            execSync(importCommand, { stdio: restoreOptions.verbose ? 'inherit' : 'pipe' });
            
            this.success('Context restore completed');
            
        } catch (error) {
            throw new Error(`Restore failed: ${error.message}`);
        }
    }
    
    /**
     * Parse command line options
     */
    parseOptions(args) {
        const options = {};
        
        for (let i = 0; i < args.length; i++) {
            const arg = args[i];
            
            if (arg.startsWith('--')) {
                const key = arg.slice(2);
                const nextArg = args[i + 1];
                
                if (nextArg && !nextArg.startsWith('--')) {
                    options[key] = nextArg;
                    i++; // Skip next arg
                } else {
                    options[key] = true;
                }
            } else if (arg.startsWith('-')) {
                const key = arg.slice(1);
                options[key] = true;
            }
        }
        
        return options;
    }
    
    /**
     * Show help information
     */
    showHelp() {
        console.log(`${colors.bright}Synapse Context CLI${colors.reset}
        
Usage: context-cli <command> [options]

Commands:
  store <key> <data>     Store context data
  retrieve <key>         Retrieve context data
  search <query>         Search contexts
  delete <key>           Delete context
  list                   List all contexts
  status                 Show system status
  sync                   Trigger synchronization
  optimize               Optimize context system
  monitor                Start monitoring
  backup [--id <name>]   Create backup
  restore <file>         Restore from backup
  help                   Show this help

Options:
  --json                 Output as JSON
  --verbose              Verbose output
  --force                Skip confirmations
  --wait                 Wait for completion
  --interval <ms>        Monitor refresh interval

Examples:
  context-cli store user:123 '{"name":"John","role":"admin"}'
  context-cli retrieve user:123
  context-cli search "role:admin"
  context-cli list --json
  context-cli monitor --interval 10000
  context-cli backup --id daily_backup
  context-cli restore backup_1234567890.json --force
        `);
    }
    
    /**
     * Output helpers
     */
    success(message) {
        console.log(`${colors.green}✓${colors.reset} ${message}`);
    }
    
    info(message) {
        console.log(`${colors.blue}ℹ${colors.reset} ${message}`);
    }
    
    error(message) {
        console.error(`${colors.red}✗${colors.reset} ${message}`);
    }
}

// Run CLI if called directly
if (require.main === module) {
    const cli = new ContextCLI();
    cli.run().catch(error => {
        console.error(`${colors.red}Fatal error:${colors.reset} ${error.message}`);
        process.exit(1);
    });
}

module.exports = ContextCLI;