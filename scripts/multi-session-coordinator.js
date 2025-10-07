#!/usr/bin/env node

/**
 * Multi-Session Autonomous Development Coordinator
 *
 * Coordinates multiple parallel autonomous work sessions using git worktrees.
 * Enables true parallel development with task isolation and conflict detection.
 *
 * Usage:
 *   node scripts/multi-session-coordinator.js [--sessions=N] [--worktree-dir=path]
 */

const { execSync, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PROJECT_ROOT = '/home/chris/dev/projects/claude/synapse';
const DEFAULT_WORKTREE_BASE = path.join(os.homedir(), 'dev', 'projects', 'claude', 'synapse-sessions');

class MultiSessionCoordinator {
  constructor(options = {}) {
    this.options = {
      sessions: options.sessions || 3,
      worktreeBase: options.worktreeBase || DEFAULT_WORKTREE_BASE,
    };

    this.sessions = [];
    this.running = true;
  }

  setupWorktree(sessionId) {
    const worktreePath = path.join(this.options.worktreeBase, `session-${sessionId}`);
    const branchName = `auto-dev/session-${sessionId}`;

    try {
      // Create worktree directory
      if (!fs.existsSync(this.options.worktreeBase)) {
        fs.mkdirSync(this.options.worktreeBase, { recursive: true });
      }

      // Create git worktree
      if (!fs.existsSync(worktreePath)) {
        console.log(`🌲 Creating worktree for session ${sessionId}...`);

        execSync(`git worktree add -b ${branchName} ${worktreePath}`, {
          cwd: PROJECT_ROOT,
          stdio: 'inherit',
        });
      }

      return { worktreePath, branchName };

    } catch (error) {
      console.error(`❌ Failed to setup worktree for session ${sessionId}:`, error.message);
      return null;
    }
  }

  getAvailableTasks() {
    try {
      const output = execSync('task-master list --status=pending --json', {
        cwd: PROJECT_ROOT,
        encoding: 'utf8',
      });

      return JSON.parse(output);
    } catch (error) {
      console.error('❌ Error getting available tasks:', error.message);
      return [];
    }
  }

  assignTaskToSession(task, sessionId) {
    try {
      execSync(`task-master set-status --id=${task.id} --status=in-progress`, {
        cwd: PROJECT_ROOT,
      });

      return true;
    } catch (error) {
      console.error(`❌ Error assigning task ${task.id} to session ${sessionId}:`, error.message);
      return false;
    }
  }

  spawnAutonomousSession(sessionId, worktreePath, task) {
    console.log(`\n🚀 Spawning autonomous session ${sessionId} for task ${task.id}`);
    console.log(`   Worktree: ${worktreePath}\n`);

    const agentProcess = spawn('node', [
      path.join(PROJECT_ROOT, 'scripts', 'autonomous-work-agent.js'),
      `--session-id=multi-${sessionId}`,
      `--max-tasks=1`, // Each session handles one task at a time
      '--pause-on-error',
    ], {
      cwd: worktreePath,
      stdio: 'inherit',
    });

    return {
      sessionId,
      worktreePath,
      taskId: task.id,
      process: agentProcess,
      startedAt: new Date().toISOString(),
    };
  }

  async coordinateSessions() {
    console.log('\n🧠 MULTI-SESSION AUTONOMOUS DEVELOPMENT COORDINATOR');
    console.log('=' .repeat(80));
    console.log(`Parallel Sessions: ${this.options.sessions}`);
    console.log(`Worktree Base: ${this.options.worktreeBase}`);
    console.log('=' .repeat(80));
    console.log('\n');

    // Setup graceful shutdown
    process.on('SIGINT', () => {
      console.log('\n\n⚠️  Received SIGINT, shutting down all sessions...\n');
      this.running = false;
      this.sessions.forEach(session => {
        if (session.process) {
          session.process.kill('SIGINT');
        }
      });
      process.exit(0);
    });

    // Get available tasks
    const availableTasks = this.getAvailableTasks();

    if (availableTasks.length === 0) {
      console.log('✅ No pending tasks available.\n');
      return;
    }

    console.log(`📋 Found ${availableTasks.length} pending tasks\n`);

    // Setup sessions
    const sessionsToCreate = Math.min(this.options.sessions, availableTasks.length);

    for (let i = 0; i < sessionsToCreate; i++) {
      const sessionId = i + 1;
      const task = availableTasks[i];

      // Setup worktree
      const worktreeInfo = this.setupWorktree(sessionId);
      if (!worktreeInfo) {
        console.error(`⚠️  Skipping session ${sessionId} due to worktree setup failure\n`);
        continue;
      }

      // Assign task
      const assigned = this.assignTaskToSession(task, sessionId);
      if (!assigned) {
        console.error(`⚠️  Skipping session ${sessionId} due to task assignment failure\n`);
        continue;
      }

      // Spawn autonomous agent
      const session = this.spawnAutonomousSession(sessionId, worktreeInfo.worktreePath, task);
      this.sessions.push(session);

      // Brief delay between spawns
      await new Promise(resolve => setTimeout(resolve, 2000));
    }

    // Monitor sessions
    console.log(`\n📊 Monitoring ${this.sessions.length} active sessions...\n`);

    // Wait for all sessions to complete
    await Promise.all(
      this.sessions.map(session =>
        new Promise((resolve) => {
          session.process.on('exit', (code) => {
            console.log(`\n✅ Session ${session.sessionId} completed (exit code: ${code})`);
            resolve();
          });
        })
      )
    );

    // Merge completed work
    console.log('\n🔀 Merging completed work from sessions...\n');
    await this.mergeCompletedSessions();

    console.log('\n🎉 All sessions complete!\n');
  }

  async mergeCompletedSessions() {
    for (const session of this.sessions) {
      try {
        console.log(`Merging session ${session.sessionId} (task ${session.taskId})...`);

        // Switch to main branch
        execSync('git checkout main', {
          cwd: PROJECT_ROOT,
          stdio: 'inherit',
        });

        // Merge session branch
        const branchName = `auto-dev/session-${session.sessionId}`;
        execSync(`git merge --no-ff ${branchName} -m "Merge autonomous session ${session.sessionId}: task ${session.taskId}"`, {
          cwd: PROJECT_ROOT,
          stdio: 'inherit',
        });

        console.log(`✅ Merged session ${session.sessionId}\n`);

      } catch (error) {
        console.error(`❌ Error merging session ${session.sessionId}:`, error.message);
        console.log(`   Manual merge required for session ${session.sessionId}\n`);
      }
    }
  }

  async cleanup() {
    console.log('\n🧹 Cleaning up worktrees...\n');

    for (const session of this.sessions) {
      try {
        execSync(`git worktree remove ${session.worktreePath}`, {
          cwd: PROJECT_ROOT,
          stdio: 'inherit',
        });
        console.log(`✅ Removed worktree for session ${session.sessionId}`);
      } catch (error) {
        console.error(`⚠️  Could not remove worktree for session ${session.sessionId}`);
      }
    }

    console.log('\n');
  }
}

// CLI argument parsing
function parseArgs() {
  const args = process.argv.slice(2);
  const options = {};

  args.forEach(arg => {
    if (arg.startsWith('--sessions=')) {
      options.sessions = parseInt(arg.split('=')[1], 10);
    } else if (arg.startsWith('--worktree-dir=')) {
      options.worktreeBase = arg.split('=')[1];
    }
  });

  return options;
}

// Main execution
if (require.main === module) {
  const options = parseArgs();
  const coordinator = new MultiSessionCoordinator(options);

  coordinator.coordinateSessions()
    .then(() => coordinator.cleanup())
    .catch(error => {
      console.error('💥 Fatal error:', error);
      process.exit(1);
    });
}

module.exports = MultiSessionCoordinator;
