#!/usr/bin/env node

/**
 * Synapse Autonomous Development Monitor
 *
 * Real-time monitoring dashboard for autonomous work sessions.
 * Displays task progress, agent activity, and system health.
 *
 * Usage:
 *   node scripts/autonomous-dev-monitor.js [--refresh=seconds]
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const PROJECT_ROOT = '/home/chris/dev/projects/claude/synapse';
const STATE_FILE = path.join(PROJECT_ROOT, '.taskmaster', 'sessions', 'autonomous-session.json');

class MonitorDashboard {
  constructor(refreshInterval = 5) {
    this.refreshInterval = refreshInterval * 1000;
    this.running = true;
  }

  getSessionState() {
    if (fs.existsSync(STATE_FILE)) {
      try {
        return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      } catch (error) {
        return null;
      }
    }
    return null;
  }

  getTaskMasterStatus() {
    try {
      const output = execSync('task-master list --json', {
        cwd: PROJECT_ROOT,
        encoding: 'utf8',
      });

      const tasks = JSON.parse(output);

      const stats = {
        total: tasks.length,
        pending: 0,
        inProgress: 0,
        done: 0,
        blocked: 0,
        deferred: 0,
      };

      tasks.forEach(task => {
        if (task.status === 'pending') stats.pending++;
        else if (task.status === 'in-progress') stats.inProgress++;
        else if (task.status === 'done') stats.done++;
        else if (task.status === 'blocked') stats.blocked++;
        else if (task.status === 'deferred') stats.deferred++;
      });

      return stats;

    } catch (error) {
      return null;
    }
  }

  getCurrentTask() {
    try {
      const output = execSync('task-master next --json', {
        cwd: PROJECT_ROOT,
        encoding: 'utf8',
      });

      return JSON.parse(output);
    } catch (error) {
      return null;
    }
  }

  clearScreen() {
    process.stdout.write('\x1Bc');
  }

  formatDuration(isoStart) {
    const start = new Date(isoStart);
    const now = new Date();
    const durationMs = now - start;

    const hours = Math.floor(durationMs / (1000 * 60 * 60));
    const minutes = Math.floor((durationMs % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((durationMs % (1000 * 60)) / 1000);

    return `${hours}h ${minutes}m ${seconds}s`;
  }

  render() {
    this.clearScreen();

    const sessionState = this.getSessionState();
    const taskStats = this.getTaskMasterStatus();
    const currentTask = this.getCurrentTask();

    console.log('╔════════════════════════════════════════════════════════════════════════════╗');
    console.log('║          SYNAPSE AUTONOMOUS DEVELOPMENT MONITOR                            ║');
    console.log('╚════════════════════════════════════════════════════════════════════════════╝');
    console.log();

    // Session Status
    if (sessionState) {
      console.log('📊 SESSION STATUS');
      console.log('─'.repeat(80));
      console.log(`   Session ID:       ${sessionState.sessionId}`);
      console.log(`   Started:          ${new Date(sessionState.startedAt).toLocaleString()}`);
      console.log(`   Duration:         ${this.formatDuration(sessionState.startedAt)}`);
      console.log(`   Tasks Completed:  ${sessionState.tasksCompleted}`);
      console.log(`   Last Task:        ${sessionState.lastTaskId || 'N/A'}`);
      console.log(`   Errors:           ${sessionState.errors.length}`);
      console.log();
    } else {
      console.log('⚠️  No active session detected');
      console.log();
    }

    // Task Master Statistics
    if (taskStats) {
      const completion = taskStats.total > 0
        ? ((taskStats.done / taskStats.total) * 100).toFixed(1)
        : 0;

      console.log('📋 TASK MASTER STATUS');
      console.log('─'.repeat(80));
      console.log(`   Total Tasks:      ${taskStats.total}`);
      console.log(`   ✅ Done:           ${taskStats.done} (${completion}%)`);
      console.log(`   🔄 In Progress:    ${taskStats.inProgress}`);
      console.log(`   📝 Pending:        ${taskStats.pending}`);
      console.log(`   🚫 Blocked:        ${taskStats.blocked}`);
      console.log(`   ⏸️  Deferred:       ${taskStats.deferred}`);
      console.log();

      // Progress bar
      const barLength = 50;
      const filledLength = Math.floor((taskStats.done / taskStats.total) * barLength);
      const bar = '█'.repeat(filledLength) + '░'.repeat(barLength - filledLength);
      console.log(`   Progress: [${bar}] ${completion}%`);
      console.log();
    }

    // Current Task
    if (currentTask && currentTask.id) {
      console.log('🎯 CURRENT TASK');
      console.log('─'.repeat(80));
      console.log(`   ID:               ${currentTask.id}`);
      console.log(`   Title:            ${currentTask.title}`);
      console.log(`   Priority:         ${currentTask.priority || 'normal'}`);
      console.log(`   Status:           ${currentTask.status}`);
      if (currentTask.dependencies && currentTask.dependencies.length > 0) {
        console.log(`   Dependencies:     ${currentTask.dependencies.join(', ')}`);
      }
      console.log();
    } else {
      console.log('🎉 No pending tasks - all work complete!');
      console.log();
    }

    // Recent Errors
    if (sessionState && sessionState.errors.length > 0) {
      console.log('⚠️  RECENT ERRORS');
      console.log('─'.repeat(80));
      sessionState.errors.slice(-3).forEach(error => {
        console.log(`   Task ${error.taskId}: ${error.reason || error.error}`);
        console.log(`   Time: ${new Date(error.timestamp).toLocaleString()}`);
        console.log();
      });
    }

    console.log('─'.repeat(80));
    console.log(`Last updated: ${new Date().toLocaleString()} (refreshes every ${this.refreshInterval / 1000}s)`);
    console.log('Press Ctrl+C to exit');
  }

  async start() {
    console.log('Starting Synapse Autonomous Development Monitor...\n');

    // Setup graceful shutdown
    process.on('SIGINT', () => {
      console.log('\n\nMonitor stopped.\n');
      this.running = false;
      process.exit(0);
    });

    // Initial render
    this.render();

    // Auto-refresh loop
    setInterval(() => {
      if (this.running) {
        this.render();
      }
    }, this.refreshInterval);
  }
}

// CLI argument parsing
function parseArgs() {
  const args = process.argv.slice(2);
  let refreshInterval = 5; // default 5 seconds

  args.forEach(arg => {
    if (arg.startsWith('--refresh=')) {
      refreshInterval = parseInt(arg.split('=')[1], 10);
    }
  });

  return { refreshInterval };
}

// Main execution
if (require.main === module) {
  const { refreshInterval } = parseArgs();
  const monitor = new MonitorDashboard(refreshInterval);
  monitor.start();
}

module.exports = MonitorDashboard;
