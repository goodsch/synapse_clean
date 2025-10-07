# Autonomous Development Guide

Complete guide to using Synapse's intelligent autonomous development system.

## Overview

The autonomous development system enables Claude Code to continuously work on tasks from Task Master with full autonomy, intelligent agent coordination, and comprehensive safety checks.

## Quick Start

### Single Session (Recommended)

```bash
# Start autonomous work on next available task
npm run work

# Resume from previous session
npm run work:resume

# Work on maximum 5 tasks then stop
npm run work:max

# Monitor progress in real-time
npm run work:monitor
```

### Multi-Session (Advanced)

```bash
# Run 3 parallel autonomous sessions
npm run work:multi:3

# Run 5 parallel autonomous sessions
npm run work:multi:5
```

### Claude Code Slash Command

```bash
# Inside Claude Code
/synapse-work
```

## How It Works

### 1. Intelligent Task Selection

The agent automatically:
- Fetches next available task from Task Master
- Analyzes task complexity and dependencies
- Determines optimal agent coordination pattern

### 2. Agent Coordination Patterns

**Simple (1-2 subtasks):**
- 4 agents: Slack, Plane, Backend Dev, Tester
- Direct implementation approach

**Medium (3-5 subtasks):**
- 6 agents: Adds Agent Organizer + Documentation Engineer
- Coordinated specialist approach

**Complex (6-10 subtasks):**
- 13 agents: Full coordination stack with System Architect, Researcher, QA suite
- Comprehensive multi-team approach

**Enterprise (10+ subtasks):**
- 20+ agents: Complete coordination suite with all specialists
- Full DevOps, monitoring, and documentation coverage

### 3. Execution Protocol

For each task:

1. **Communication Setup**:
   - Spawn Slack Communication Agent → Post to #synapse-progress
   - Spawn Plane Project Manager → Create/update SYNAP issue

2. **Agent Deployment**:
   - Deploy optimal agent team based on complexity
   - Each agent uses specialized tools (Serena MCP for code)

3. **Implementation**:
   - Batch all operations in single messages
   - Use surgical code edits with Serena
   - Create comprehensive tests
   - Update documentation

4. **Quality Gates**:
   - All tests must pass
   - No ESLint errors
   - Documentation updated

5. **Synchronization**:
   - Update Task Master with implementation notes
   - Mark task complete
   - Post completion to #synapse-wins
   - Update Plane issue to "Done"

### 4. Safety Features

**Auto-Pause Triggers:**
- Test failures
- ESLint errors
- Merge conflicts
- Dependency issues

**State Persistence:**
- Session state saved after each task
- Resume capability from last position
- Error tracking and reporting

**Verification:**
- Task completion validation
- Quality gate enforcement
- Status synchronization checks

## Architecture

### Core Components

```
scripts/
├── autonomous-work-agent.js       # Main autonomous agent
├── autonomous-dev-monitor.js      # Real-time monitoring dashboard
└── multi-session-coordinator.js   # Parallel session orchestrator

.claude/commands/
└── synapse-work.md               # Slash command definition

.taskmaster/sessions/
├── autonomous-session.json        # Session state persistence
└── task-X.Y-prompt.txt           # Task execution prompts (debug)
```

### State Management

```json
{
  "sessionId": "auto-1234567890",
  "tasksCompleted": 5,
  "lastTaskId": "3.2",
  "startedAt": "2025-10-02T10:30:00.000Z",
  "lastSavedAt": "2025-10-02T12:45:00.000Z",
  "errors": []
}
```

## Usage Patterns

### Daily Development Workflow

```bash
# Morning: Start autonomous work
npm run work

# Afternoon: Monitor progress (separate terminal)
npm run work:monitor

# Evening: Review completed work
task-master list --status=done
git log --oneline --since="today"
```

### Sprint-Based Workflow

```bash
# Start of sprint: Parse PRD and expand tasks
task-master parse-prd .taskmaster/docs/prd.txt
task-master analyze-complexity --research
task-master expand --all --research

# During sprint: Autonomous development
npm run work:max    # Work on 5 tasks per session

# End of sprint: Review and merge
/synapse-analyze backend
/synapse-analyze frontend
```

### Parallel Development

```bash
# Terminal 1: Run 3 parallel sessions
npm run work:multi:3

# Terminal 2: Monitor all sessions
npm run work:monitor

# Terminal 3: Watch git activity
watch -n 5 'git log --oneline --graph --all -10'
```

## Monitoring

### Real-Time Dashboard

```bash
npm run work:monitor
```

Displays:
- Session status and duration
- Task Master statistics
- Current task details
- Recent errors
- Progress bar

### Manual Checks

```bash
# Check current task
task-master next

# View session state
cat .taskmaster/sessions/autonomous-session.json

# Review recent work
git log --oneline -10

# Check Slack updates
# Visit #synapse-progress channel
```

## Error Recovery

### Resume After Error

```bash
# Agent auto-paused due to error
npm run work:resume
```

### Manual Intervention

```bash
# View error details
cat .taskmaster/sessions/autonomous-session.json | jq '.errors'

# Fix issue manually
# Then resume
npm run work:resume
```

### Reset Session

```bash
# Remove session state to start fresh
rm .taskmaster/sessions/autonomous-session.json

# Start new session
npm run work
```

## Multi-Session Coordination

### How It Works

1. Creates git worktrees for isolation
2. Assigns independent tasks to each session
3. Runs parallel autonomous agents
4. Merges completed work automatically

### Worktree Management

```bash
# View active worktrees
git worktree list

# Manual cleanup if needed
git worktree remove ~/dev/projects/claude/synapse-sessions/session-1
```

### Conflict Resolution

If automatic merge fails:
```bash
# Switch to main branch
git checkout main

# Manual merge of session branch
git merge auto-dev/session-1

# Resolve conflicts
# Then continue
```

## Best Practices

### Task Master Setup

1. **Parse comprehensive PRD**:
   ```bash
   task-master parse-prd .taskmaster/docs/prd.txt
   ```

2. **Analyze and expand**:
   ```bash
   task-master analyze-complexity --research
   task-master expand --all --research
   ```

3. **Verify dependencies**:
   ```bash
   task-master validate-dependencies
   ```

### Optimal Session Configuration

**Small projects (< 20 tasks):**
- Single session: `npm run work`

**Medium projects (20-50 tasks):**
- 2-3 parallel sessions: `npm run work:multi:3`

**Large projects (50+ tasks):**
- 5 parallel sessions: `npm run work:multi:5`
- Monitor closely for conflicts

### Communication Protocol

**Slack channels to monitor:**
- `#synapse-progress` - Real-time task updates
- `#synapse-wins` - Completed tasks
- `#synapse-alerts` - Blockers and errors

**Plane workflow:**
- Auto-creates issues in SYNAP project
- Tracks state transitions (Backlog → Todo → In Progress → Done)
- Adds implementation notes as comments

## Troubleshooting

### Agent Not Starting

```bash
# Check Task Master has pending tasks
task-master list --status=pending

# Verify no tasks stuck in-progress
task-master list --status=in-progress

# If stuck, reset status
task-master set-status --id=X.Y --status=pending
```

### Session State Corruption

```bash
# Backup current state
cp .taskmaster/sessions/autonomous-session.json .taskmaster/sessions/backup.json

# Remove corrupted state
rm .taskmaster/sessions/autonomous-session.json

# Start fresh
npm run work
```

### Multi-Session Conflicts

```bash
# Check for active worktrees
git worktree list

# Remove problematic worktree
git worktree remove ~/dev/projects/claude/synapse-sessions/session-X

# Clean up branches
git branch -D auto-dev/session-X
```

### Slack/Plane Not Updating

Verify MCP servers are active:
```bash
# Check .mcp.json configuration
cat .mcp.json

# Restart Claude Code if needed
```

## Advanced Features

### Custom Agent Patterns

Modify `autonomous-work-agent.js`:

```javascript
determineAgentPattern(task) {
  // Custom logic for your project
  if (task.title.includes('critical')) {
    return { type: 'enterprise', agents: [...] };
  }
  // ... existing logic
}
```

### Custom Quality Gates

Add validation in `verifyTaskCompletion()`:

```javascript
// Run custom checks
execSync('npm run custom-validation', { cwd: PROJECT_ROOT });
```

### Webhook Integration

Add to agent for external notifications:

```javascript
// After task completion
fetch('https://your-webhook.com/notify', {
  method: 'POST',
  body: JSON.stringify({ taskId, status: 'complete' })
});
```

## Performance Metrics

**Single Session:**
- Task throughput: 1-3 tasks/hour (complexity dependent)
- Session duration: Typically 2-4 hours before pause/review

**Multi-Session (3 parallel):**
- Task throughput: 3-9 tasks/hour
- Requires manual conflict resolution: ~5% of tasks

**Multi-Session (5 parallel):**
- Task throughput: 5-15 tasks/hour
- Requires manual conflict resolution: ~15% of tasks

## Support

**Issues:**
- Create Plane issue in SYNAP project
- Tag with `automation` label

**Questions:**
- `#synapse-questions` Slack channel

**Documentation:**
- `docs/autonomous-development-guide.md` (this file)
- `docs/collaborative-development-workflow.md`
- `docs/multi-agent-coordination-report.md`

---

**Remember:** The autonomous system is designed for continuous, unattended development. Set it up, let it run, and check back periodically to review progress!
