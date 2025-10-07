#!/usr/bin/env node

/**
 * Synapse Autonomous Work Agent
 *
 * Intelligent agent that continuously works on Task Master tasks with full autonomy.
 * Features: State persistence, safety checks, multi-agent coordination, auto-pause on errors.
 *
 * Usage:
 *   node scripts/autonomous-work-agent.js [options]
 *
 * Options:
 *   --max-tasks=N       Maximum tasks to complete before stopping (default: infinite)
 *   --pause-on-error    Pause on test failures or errors (default: true)
 *   --resume            Resume from previous session state
 *   --session-id=ID     Custom session identifier
 */

const { execSync, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const PROJECT_ROOT = '/home/chris/dev/projects/claude/synapse';
const STATE_DIR = path.join(PROJECT_ROOT, '.taskmaster', 'sessions');
const STATE_FILE = path.join(STATE_DIR, 'autonomous-session.json');

class AutonomousWorkAgent {
  constructor(options = {}) {
    this.options = {
      maxTasks: options.maxTasks || Infinity,
      pauseOnError: options.pauseOnError !== false,
      sessionId: options.sessionId || `auto-${Date.now()}`,
      resume: options.resume || false,
    };

    this.state = this.loadState();
    this.tasksCompleted = 0;
    this.running = true;
  }

  loadState() {
    if (this.options.resume && fs.existsSync(STATE_FILE)) {
      try {
        const state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
        console.log(`📂 Resuming session: ${state.sessionId}`);
        console.log(`   Tasks completed: ${state.tasksCompleted}`);
        console.log(`   Last task: ${state.lastTaskId}\n`);
        return state;
      } catch (error) {
        console.warn('⚠️  Could not load session state, starting fresh\n');
      }
    }

    return {
      sessionId: this.options.sessionId,
      tasksCompleted: 0,
      lastTaskId: null,
      startedAt: new Date().toISOString(),
      errors: [],
    };
  }

  saveState() {
    if (!fs.existsSync(STATE_DIR)) {
      fs.mkdirSync(STATE_DIR, { recursive: true });
    }

    this.state.tasksCompleted = this.tasksCompleted;
    this.state.lastSavedAt = new Date().toISOString();

    fs.writeFileSync(STATE_FILE, JSON.stringify(this.state, null, 2));
  }

  getNextTask() {
    try {
      const output = execSync('task-master next --json', {
        cwd: PROJECT_ROOT,
        encoding: 'utf8',
      });

      return JSON.parse(output);
    } catch (error) {
      console.error('❌ Error getting next task:', error.message);
      return null;
    }
  }

  determineAgentPattern(task) {
    // Analyze task complexity to determine optimal agent coordination pattern
    const hasSubtasks = task.subtasks && task.subtasks.length > 0;
    const subtaskCount = hasSubtasks ? task.subtasks.length : 0;
    const hasDependencies = task.dependencies && task.dependencies.length > 0;
    const isHighPriority = task.priority === 'high' || task.priority === 'critical';

    // Complexity scoring
    let complexityScore = 0;
    complexityScore += subtaskCount * 2;
    complexityScore += hasDependencies ? 3 : 0;
    complexityScore += isHighPriority ? 2 : 0;

    // Pattern selection
    if (complexityScore <= 5) {
      return {
        type: 'simple',
        agents: ['slack-communicator', 'plane-pm', 'backend-dev', 'tester'],
        description: 'Simple task - direct implementation',
      };
    } else if (complexityScore <= 12) {
      return {
        type: 'medium',
        agents: ['slack-communicator', 'plane-pm', 'agent-organizer', 'backend-dev', 'tester', 'documentation-engineer'],
        description: 'Medium complexity - coordinated specialists',
      };
    } else if (complexityScore <= 20) {
      return {
        type: 'complex',
        agents: [
          'slack-communicator', 'plane-pm',
          'multi-agent-coordinator', 'agent-organizer',
          'system-architect', 'researcher',
          'backend-dev', 'code-analyzer', 'tester',
          'performance-monitor', 'production-validator',
          'documentation-engineer', 'error-coordinator'
        ],
        description: 'Complex task - full coordination stack',
      };
    } else {
      return {
        type: 'enterprise',
        agents: [
          'slack-communicator', 'plane-pm',
          'multi-agent-coordinator', 'agent-organizer', 'workflow-orchestrator',
          'context-manager', 'knowledge-synthesizer',
          'system-architect', 'planner', 'researcher',
          'backend-dev', 'coder', 'code-analyzer', 'api-documenter',
          'tester', 'production-validator', 'performance-monitor',
          'cicd-engineer', 'error-coordinator',
          'documentation-engineer', 'api-documenter'
        ],
        description: 'Enterprise scale - complete suite',
      };
    }
  }

  buildClaudePrompt(task, pattern) {
    const taskDetails = JSON.stringify(task, null, 2);

    return `
AUTONOMOUS TASK EXECUTION - SYNAPSE PROJECT
Task ID: ${task.id}
Title: ${task.title}
Agent Pattern: ${pattern.type} (${pattern.agents.length} agents)

=== CRITICAL EXECUTION PROTOCOL ===

1. COMMUNICATION SETUP (MANDATORY FIRST):
   - Spawn Slack Communication Agent → Post to #synapse-progress
   - Spawn Plane Project Manager → Create/update SYNAP-XXX issue
   - Use interactive blocks for visibility

2. AGENT COORDINATION:
   ${pattern.description}
   Deploy: ${pattern.agents.join(', ')}

3. IMPLEMENTATION REQUIREMENTS:
   - Use mcp__serena__get_symbols_overview for code exploration
   - Use mcp__serena__find_symbol for precise navigation
   - Use mcp__serena__replace_symbol_body for surgical edits
   - Batch ALL operations in single messages (1 MESSAGE = ALL OPS)
   - Create comprehensive tests with 80%+ coverage
   - Update documentation inline

4. TASK MASTER INTEGRATION:
   After implementation:
   - task-master update-subtask --id=${task.id} --prompt="[implementation summary]"
   - task-master set-status --id=${task.id} --status=done

5. QUALITY GATES:
   - All tests must pass
   - No ESLint errors
   - Documentation updated
   - Slack/Plane synchronized

6. COMPLETION PROTOCOL:
   - Post summary to #synapse-wins
   - Update Plane issue to "Done" state
   - Mark Task Master task complete

TASK DETAILS:
${taskDetails}

EXECUTION MODE: Full autonomy, zero questions, complete implementation.
Execute now with comprehensive solution.
`;
  }

  async executeTask(task, pattern) {
    console.log(`\n${'='.repeat(80)}`);
    console.log(`🚀 EXECUTING TASK: ${task.id} - ${task.title}`);
    console.log(`   Pattern: ${pattern.type} (${pattern.agents.length} agents)`);
    console.log(`   Priority: ${task.priority || 'normal'}`);
    console.log(`${'='.repeat(80)}\n`);

    const prompt = this.buildClaudePrompt(task, pattern);

    // Save prompt for debugging
    const promptFile = path.join(STATE_DIR, `task-${task.id}-prompt.txt`);
    fs.writeFileSync(promptFile, prompt);

    try {
      // Execute with Claude Code in headless mode
      console.log('🤖 Spawning Claude Code autonomous agent...\n');

      execSync(`echo "${prompt.replace(/"/g, '\\"')}" | claude -p -`, {
        cwd: PROJECT_ROOT,
        stdio: 'inherit',
      });

      // Verify completion
      const verificationResult = this.verifyTaskCompletion(task.id);

      if (verificationResult.success) {
        console.log(`\n✅ Task ${task.id} completed successfully!\n`);
        this.tasksCompleted++;
        this.state.lastTaskId = task.id;
        return true;
      } else {
        console.error(`\n❌ Task ${task.id} verification failed: ${verificationResult.reason}\n`);

        if (this.options.pauseOnError) {
          this.state.errors.push({
            taskId: task.id,
            reason: verificationResult.reason,
            timestamp: new Date().toISOString(),
          });
          return false;
        }
      }
    } catch (error) {
      console.error(`\n❌ Error executing task ${task.id}:`, error.message, '\n');

      if (this.options.pauseOnError) {
        this.state.errors.push({
          taskId: task.id,
          error: error.message,
          timestamp: new Date().toISOString(),
        });
        return false;
      }
    }

    return true;
  }

  verifyTaskCompletion(taskId) {
    try {
      // Check Task Master status
      const taskStatus = execSync(`task-master show ${taskId} --json`, {
        cwd: PROJECT_ROOT,
        encoding: 'utf8',
      });

      const task = JSON.parse(taskStatus);

      if (task.status === 'done') {
        return { success: true };
      }

      if (task.status === 'in-progress') {
        return { success: false, reason: 'Task still marked as in-progress' };
      }

      return { success: false, reason: `Unexpected status: ${task.status}` };

    } catch (error) {
      return { success: false, reason: `Verification error: ${error.message}` };
    }
  }

  async run() {
    console.log('\n🧠 SYNAPSE AUTONOMOUS WORK AGENT');
    console.log('=' .repeat(80));
    console.log(`Session ID: ${this.options.sessionId}`);
    console.log(`Max Tasks: ${this.options.maxTasks === Infinity ? 'Unlimited' : this.options.maxTasks}`);
    console.log(`Pause on Error: ${this.options.pauseOnError}`);
    console.log('=' .repeat(80));
    console.log('\n');

    // Setup graceful shutdown
    process.on('SIGINT', () => {
      console.log('\n\n⚠️  Received SIGINT, saving state and exiting...\n');
      this.running = false;
      this.saveState();
      process.exit(0);
    });

    while (this.running && this.tasksCompleted < this.options.maxTasks) {
      // Get next task
      const nextTask = this.getNextTask();

      if (!nextTask || nextTask.status === 'no_tasks_available') {
        console.log('\n✅ ALL TASKS COMPLETE! No more work available.\n');
        break;
      }

      // Determine agent pattern
      const pattern = this.determineAgentPattern(nextTask);

      // Execute task
      const success = await this.executeTask(nextTask, pattern);

      // Save state after each task
      this.saveState();

      if (!success && this.options.pauseOnError) {
        console.log('\n⚠️  Pausing due to error. Fix issues and run with --resume to continue.\n');
        break;
      }

      // Brief pause between tasks
      await new Promise(resolve => setTimeout(resolve, 2000));
    }

    // Session summary
    console.log('\n' + '='.repeat(80));
    console.log('🎉 AUTONOMOUS WORK SESSION COMPLETE');
    console.log('=' .repeat(80));
    console.log(`Tasks Completed: ${this.tasksCompleted}`);
    console.log(`Session Duration: ${this.getSessionDuration()}`);
    console.log(`Errors: ${this.state.errors.length}`);
    console.log('=' .repeat(80) + '\n');

    this.saveState();
  }

  getSessionDuration() {
    const start = new Date(this.state.startedAt);
    const end = new Date();
    const durationMs = end - start;
    const hours = Math.floor(durationMs / (1000 * 60 * 60));
    const minutes = Math.floor((durationMs % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours}h ${minutes}m`;
  }
}

// CLI argument parsing
function parseArgs() {
  const args = process.argv.slice(2);
  const options = {};

  args.forEach(arg => {
    if (arg.startsWith('--max-tasks=')) {
      options.maxTasks = parseInt(arg.split('=')[1], 10);
    } else if (arg === '--pause-on-error') {
      options.pauseOnError = true;
    } else if (arg === '--no-pause-on-error') {
      options.pauseOnError = false;
    } else if (arg === '--resume') {
      options.resume = true;
    } else if (arg.startsWith('--session-id=')) {
      options.sessionId = arg.split('=')[1];
    }
  });

  return options;
}

// Main execution
if (require.main === module) {
  const options = parseArgs();
  const agent = new AutonomousWorkAgent(options);
  agent.run().catch(error => {
    console.error('💥 Fatal error:', error);
    process.exit(1);
  });
}

module.exports = AutonomousWorkAgent;
