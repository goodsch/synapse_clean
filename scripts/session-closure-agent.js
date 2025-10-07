#!/usr/bin/env node
/**
 * Session Closure Agent with State Tracking
 *
 * Monitors session health, tracks command retries, context usage, and error patterns.
 * Enables recovery from session interruptions and provides comprehensive state persistence.
 *
 * Features:
 * - Session health metrics tracking
 * - Command retry pattern detection
 * - Context warning monitoring
 * - Error pattern analysis
 * - State persistence for recovery
 * - Integration with health-check.sh
 * - PROJECT_CONTEXT.md updates
 */

const fs = require('fs');
const path = require('path');
const os = require('os');

class SessionClosureAgent {
  constructor() {
    this.projectRoot = process.cwd();
    this.claudeDir = path.join(os.homedir(), '.claude');
    this.historyFile = path.join(this.claudeDir, 'history.jsonl');
    this.stateDir = path.join(this.projectRoot, '.sessions');
    this.contextFile = path.join(this.projectRoot, 'PROJECT_CONTEXT.md');

    // Session health metrics
    this.sessionHealth = {
      commandRetries: 0,
      contextWarnings: 0,
      errorCount: 0,
      lastHealthCheck: null,
      healthScore: 100,
      sessionDuration: 0,
      totalCommands: 0,
      successfulCommands: 0,
      failedCommands: 0,
      recoveryAttempts: 0
    };

    // State tracking for recovery
    this.sessionState = {
      sessionId: null,
      startTime: null,
      endTime: null,
      currentTodos: [],
      activeAgents: [],
      lastSuccessfulOperation: null,
      workingDirectory: process.cwd(),
      nodeVersion: process.version,
      platform: os.platform()
    };

    // Error patterns for analysis
    this.errorPatterns = {
      rateLimitErrors: 0,
      authenticationErrors: 0,
      networkErrors: 0,
      fileSystemErrors: 0,
      syntaxErrors: 0,
      timeoutErrors: 0,
      unknownErrors: 0
    };

    this.ensureStateDirectory();
  }

  /**
   * Ensure .sessions directory exists for state persistence
   */
  ensureStateDirectory() {
    if (!fs.existsSync(this.stateDir)) {
      fs.mkdirSync(this.stateDir, { recursive: true });
      console.log(`Created state directory: ${this.stateDir}`);
    }
  }

  /**
   * Calculate session health score based on tracked metrics
   * Returns a score from 0-100 where 100 is perfect health
   */
  async calculateSessionHealth() {
    try {
      if (!fs.existsSync(this.historyFile)) {
        console.warn('History file not found, skipping health calculation');
        return 100;
      }

      const history = this.parseHistoryFile();
      const now = Date.now();
      const fiveMinutesAgo = now - (5 * 60 * 1000);

      // Filter recent history (last 5 minutes)
      const recentHistory = history.filter(entry => {
        const timestamp = new Date(entry.timestamp || entry.createdAt).getTime();
        return timestamp > fiveMinutesAgo;
      });

      // Analyze command patterns
      const { retries, contextWarnings, errors } = this.analyzeCommandPatterns(recentHistory);

      this.sessionHealth.commandRetries = retries;
      this.sessionHealth.contextWarnings = contextWarnings;
      this.sessionHealth.errorCount = errors;
      this.sessionHealth.lastHealthCheck = new Date().toISOString();
      this.sessionHealth.totalCommands = recentHistory.length;

      // Calculate health score
      let score = 100;

      // Penalize for retries (each retry -5 points, max -30)
      score -= Math.min(retries * 5, 30);

      // Penalize for context warnings (each warning -3 points, max -20)
      score -= Math.min(contextWarnings * 3, 20);

      // Penalize for errors (each error -10 points, max -40)
      score -= Math.min(errors * 10, 40);

      // Ensure score stays within 0-100 range
      this.sessionHealth.healthScore = Math.max(0, Math.min(100, score));

      return this.sessionHealth.healthScore;
    } catch (error) {
      console.error('Error calculating session health:', error.message);
      return 100; // Default to healthy on error
    }
  }

  /**
   * Parse history.jsonl file and return array of entries
   */
  parseHistoryFile() {
    try {
      const content = fs.readFileSync(this.historyFile, 'utf8');
      const lines = content.trim().split('\n');

      return lines
        .filter(line => line.trim())
        .map(line => {
          try {
            return JSON.parse(line);
          } catch (e) {
            return null;
          }
        })
        .filter(entry => entry !== null);
    } catch (error) {
      console.error('Error parsing history file:', error.message);
      return [];
    }
  }

  /**
   * Analyze command patterns to detect retries, warnings, and errors
   */
  analyzeCommandPatterns(history) {
    let retries = 0;
    let contextWarnings = 0;
    let errors = 0;

    const commandTimestamps = new Map();

    for (let i = 0; i < history.length; i++) {
      const entry = history[i];

      // Extract command from entry
      const command = this.extractCommand(entry);
      if (!command) continue;

      // Detect retries (same command within 5 seconds)
      const timestamp = new Date(entry.timestamp || entry.createdAt).getTime();

      if (commandTimestamps.has(command)) {
        const lastTimestamp = commandTimestamps.get(command);
        if (timestamp - lastTimestamp < 5000) {
          retries++;
        }
      }
      commandTimestamps.set(command, timestamp);

      // Detect context warnings
      if (this.hasContextWarning(entry)) {
        contextWarnings++;
      }

      // Detect errors
      if (this.hasError(entry)) {
        errors++;
        this.categorizeError(entry);
      }
    }

    return { retries, contextWarnings, errors };
  }

  /**
   * Extract command from history entry
   */
  extractCommand(entry) {
    if (entry.command) return entry.command;
    if (entry.tool?.name) return entry.tool.name;
    if (entry.content?.text) {
      const match = entry.content.text.match(/^[a-z-]+/i);
      return match ? match[0] : null;
    }
    return null;
  }

  /**
   * Check if entry contains context warning
   */
  hasContextWarning(entry) {
    const text = JSON.stringify(entry).toLowerCase();
    return text.includes('context') &&
           (text.includes('warning') || text.includes('limit') || text.includes('exceeded'));
  }

  /**
   * Check if entry contains error
   */
  hasError(entry) {
    const text = JSON.stringify(entry).toLowerCase();
    return text.includes('error') ||
           text.includes('failed') ||
           text.includes('exception') ||
           entry.status === 'error';
  }

  /**
   * Categorize error for pattern analysis
   */
  categorizeError(entry) {
    const text = JSON.stringify(entry).toLowerCase();

    if (text.includes('rate limit') || text.includes('too many requests')) {
      this.errorPatterns.rateLimitErrors++;
    } else if (text.includes('auth') || text.includes('unauthorized') || text.includes('forbidden')) {
      this.errorPatterns.authenticationErrors++;
    } else if (text.includes('network') || text.includes('connection') || text.includes('timeout')) {
      this.errorPatterns.networkErrors++;
    } else if (text.includes('enoent') || text.includes('file not found') || text.includes('permission')) {
      this.errorPatterns.fileSystemErrors++;
    } else if (text.includes('syntax') || text.includes('parse')) {
      this.errorPatterns.syntaxErrors++;
    } else if (text.includes('timeout')) {
      this.errorPatterns.timeoutErrors++;
    } else {
      this.errorPatterns.unknownErrors++;
    }
  }

  /**
   * Update PROJECT_CONTEXT.md with session health information
   */
  async updateProjectContext() {
    try {
      let content = '';

      // Read existing context if it exists
      if (fs.existsSync(this.contextFile)) {
        content = fs.readFileSync(this.contextFile, 'utf8');

        // Remove existing session health section
        content = content.replace(/## Session Health[\s\S]*?(?=\n## |$)/g, '');
      }

      // Generate session health section
      const healthSection = this.generateHealthSection();

      // Add health section at the beginning
      content = `## Session Health\n\n${healthSection}\n\n${content}`;

      // Write updated content
      fs.writeFileSync(this.contextFile, content, 'utf8');
      console.log('Updated PROJECT_CONTEXT.md with session health');
    } catch (error) {
      console.error('Error updating PROJECT_CONTEXT.md:', error.message);
    }
  }

  /**
   * Generate session health section for PROJECT_CONTEXT.md
   */
  generateHealthSection() {
    const health = this.sessionHealth;
    const state = this.sessionState;

    let section = `**Last Updated:** ${new Date().toISOString()}\n\n`;
    section += `**Health Score:** ${health.healthScore}/100 ${this.getHealthEmoji(health.healthScore)}\n\n`;

    section += `### Metrics\n\n`;
    section += `- Command Retries: ${health.commandRetries}\n`;
    section += `- Context Warnings: ${health.contextWarnings}\n`;
    section += `- Error Count: ${health.errorCount}\n`;
    section += `- Total Commands: ${health.totalCommands}\n`;
    section += `- Successful Commands: ${health.successfulCommands}\n`;
    section += `- Failed Commands: ${health.failedCommands}\n`;

    if (state.sessionDuration > 0) {
      const duration = this.formatDuration(state.sessionDuration);
      section += `- Session Duration: ${duration}\n`;
    }

    section += `\n### Error Patterns\n\n`;
    section += `- Rate Limit Errors: ${this.errorPatterns.rateLimitErrors}\n`;
    section += `- Authentication Errors: ${this.errorPatterns.authenticationErrors}\n`;
    section += `- Network Errors: ${this.errorPatterns.networkErrors}\n`;
    section += `- File System Errors: ${this.errorPatterns.fileSystemErrors}\n`;
    section += `- Syntax Errors: ${this.errorPatterns.syntaxErrors}\n`;
    section += `- Timeout Errors: ${this.errorPatterns.timeoutErrors}\n`;
    section += `- Unknown Errors: ${this.errorPatterns.unknownErrors}\n`;

    // Add recommendations if health is poor
    if (health.healthScore < 70) {
      section += `\n### Recommendations\n\n`;

      if (health.commandRetries > 5) {
        section += `- **High Retry Rate:** Consider checking command syntax and availability before execution\n`;
      }

      if (health.contextWarnings > 3) {
        section += `- **Context Warnings:** Reduce context size by batching operations and using memory management\n`;
      }

      if (health.errorCount > 5) {
        section += `- **High Error Rate:** Review error patterns and implement error handling strategies\n`;
      }

      if (this.errorPatterns.rateLimitErrors > 2) {
        section += `- **Rate Limiting:** Implement exponential backoff and request throttling\n`;
      }
    }

    return section;
  }

  /**
   * Get health emoji based on score
   */
  getHealthEmoji(score) {
    if (score >= 90) return '🟢';
    if (score >= 70) return '🟡';
    if (score >= 50) return '🟠';
    return '🔴';
  }

  /**
   * Format duration in human-readable format
   */
  formatDuration(ms) {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (hours > 0) {
      return `${hours}h ${minutes % 60}m`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    } else {
      return `${seconds}s`;
    }
  }

  /**
   * Save complete session state for recovery
   */
  async saveSessionState() {
    try {
      this.sessionState.endTime = new Date().toISOString();

      if (this.sessionState.startTime) {
        const start = new Date(this.sessionState.startTime).getTime();
        const end = new Date(this.sessionState.endTime).getTime();
        this.sessionState.sessionDuration = end - start;
      }

      const stateFile = path.join(this.stateDir, `session-${Date.now()}.json`);
      const stateData = {
        sessionHealth: this.sessionHealth,
        sessionState: this.sessionState,
        errorPatterns: this.errorPatterns,
        recoveryData: {
          canRecover: this.sessionHealth.healthScore >= 50,
          lastCheckpoint: this.sessionState.lastSuccessfulOperation,
          recommendedAction: this.getRecoveryRecommendation()
        }
      };

      fs.writeFileSync(stateFile, JSON.stringify(stateData, null, 2), 'utf8');
      console.log(`Session state saved to: ${stateFile}`);

      // Also save as latest.json for easy access
      const latestFile = path.join(this.stateDir, 'latest.json');
      fs.writeFileSync(latestFile, JSON.stringify(stateData, null, 2), 'utf8');

      return stateFile;
    } catch (error) {
      console.error('Error saving session state:', error.message);
      return null;
    }
  }

  /**
   * Get recovery recommendation based on health metrics
   */
  getRecoveryRecommendation() {
    const score = this.sessionHealth.healthScore;

    if (score >= 90) {
      return 'Session is healthy, no recovery needed';
    } else if (score >= 70) {
      return 'Minor issues detected, continue with monitoring';
    } else if (score >= 50) {
      return 'Session degraded, consider checkpoint and restart';
    } else {
      return 'Critical issues detected, immediate intervention required';
    }
  }

  /**
   * Export health data for external monitoring (health-check.sh integration)
   */
  async exportHealthForMonitoring() {
    try {
      const healthFile = path.join(this.stateDir, 'health.json');
      const healthData = {
        score: this.sessionHealth.healthScore,
        status: this.getHealthStatus(),
        metrics: this.sessionHealth,
        errorPatterns: this.errorPatterns,
        timestamp: new Date().toISOString()
      };

      fs.writeFileSync(healthFile, JSON.stringify(healthData, null, 2), 'utf8');
      return healthData;
    } catch (error) {
      console.error('Error exporting health data:', error.message);
      return null;
    }
  }

  /**
   * Get health status string
   */
  getHealthStatus() {
    const score = this.sessionHealth.healthScore;
    if (score >= 90) return 'excellent';
    if (score >= 70) return 'good';
    if (score >= 50) return 'degraded';
    return 'critical';
  }

  /**
   * Load session state for recovery
   */
  async loadSessionState(stateFile = null) {
    try {
      const file = stateFile || path.join(this.stateDir, 'latest.json');

      if (!fs.existsSync(file)) {
        console.warn('No previous session state found');
        return null;
      }

      const stateData = JSON.parse(fs.readFileSync(file, 'utf8'));

      this.sessionHealth = stateData.sessionHealth || this.sessionHealth;
      this.sessionState = stateData.sessionState || this.sessionState;
      this.errorPatterns = stateData.errorPatterns || this.errorPatterns;

      console.log(`Loaded session state from: ${file}`);
      console.log(`Previous health score: ${this.sessionHealth.healthScore}`);

      return stateData;
    } catch (error) {
      console.error('Error loading session state:', error.message);
      return null;
    }
  }

  /**
   * Start a new session with tracking
   */
  startSession(sessionId = null) {
    this.sessionState.sessionId = sessionId || `session-${Date.now()}`;
    this.sessionState.startTime = new Date().toISOString();
    console.log(`Session started: ${this.sessionState.sessionId}`);
  }

  /**
   * Run complete session closure workflow
   */
  async run(options = {}) {
    try {
      console.log('=== Session Closure Agent ===\n');

      // Start or resume session
      if (options.resume) {
        await this.loadSessionState();
      } else {
        this.startSession(options.sessionId);
      }

      // Calculate health metrics
      console.log('Calculating session health...');
      const healthScore = await this.calculateSessionHealth();
      console.log(`Health Score: ${healthScore}/100 ${this.getHealthEmoji(healthScore)}\n`);

      // Update project context
      if (options.updateContext !== false) {
        console.log('Updating PROJECT_CONTEXT.md...');
        await this.updateProjectContext();
      }

      // Save session state
      console.log('Saving session state...');
      await this.saveSessionState();

      // Export health data
      console.log('Exporting health data...');
      const healthData = await this.exportHealthForMonitoring();

      // Print summary
      console.log('\n=== Session Summary ===');
      console.log(`Health Score: ${healthScore}/100`);
      console.log(`Command Retries: ${this.sessionHealth.commandRetries}`);
      console.log(`Context Warnings: ${this.sessionHealth.contextWarnings}`);
      console.log(`Error Count: ${this.sessionHealth.errorCount}`);
      console.log(`Status: ${this.getHealthStatus()}`);
      console.log(`\nRecommendation: ${this.getRecoveryRecommendation()}`);

      return {
        success: true,
        healthScore,
        healthData,
        sessionState: this.sessionState
      };
    } catch (error) {
      console.error('Error running session closure agent:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }
}

// CLI execution
if (require.main === module) {
  const args = process.argv.slice(2);
  const options = {
    resume: args.includes('--resume'),
    updateContext: !args.includes('--no-context'),
    sessionId: args.find(arg => arg.startsWith('--session='))?.split('=')[1]
  };

  const agent = new SessionClosureAgent();
  agent.run(options)
    .then(result => {
      process.exit(result.success ? 0 : 1);
    })
    .catch(error => {
      console.error('Fatal error:', error);
      process.exit(1);
    });
}

module.exports = SessionClosureAgent;
