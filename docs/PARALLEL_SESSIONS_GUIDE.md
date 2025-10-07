# Parallel Claude Code Sessions - Memory & Context Sharing Guide

## Overview

This guide explains how to share memory and context between multiple parallel Claude Code sessions working on the Synapse project using git worktrees.

## Architecture

```
Main Repository (/home/chris/dev/projects/claude/synapse)
├── .shared-memory/           # Shared across all sessions
│   ├── context/             # Project state and decisions
│   ├── todos/               # Shared task lists
│   ├── communication/       # Inter-session messages
│   └── memory/              # Claude-Flow persistent memory
│
├── worktrees/
│   ├── readest-integration/    # Session 2 workspace
│   ├── ui-development/         # Session 3 workspace
│   └── backend-optimization/   # Session 4 workspace
```

## Three-Layer Memory System

### 1. Filesystem-Based Shared Memory
- **Location**: `.shared-memory/` in main repository
- **Access**: All worktrees can read/write via relative paths
- **Best for**: JSON configs, markdown docs, quick file sharing

### 2. Claude-Flow Memory (MCP)
- **Namespace**: `synapse/shared/*`
- **Access**: Via `npx claude-flow@alpha memory` commands
- **Best for**: Persistent state, cross-session data, TTL-based storage

### 3. Git-Based Sharing
- **Method**: Commits and merges between branches
- **Access**: Standard git operations
- **Best for**: Code changes, permanent decisions

## Session Initialization

### For Each New Claude Code Session:

1. **Navigate to your worktree**:
```bash
# Main session
cd /home/chris/dev/projects/claude/synapse

# OR Readest integration session
cd /home/chris/dev/projects/claude/synapse/worktrees/readest-integration

# OR UI development session
cd /home/chris/dev/projects/claude/synapse/worktrees/ui-development

# OR Backend optimization session
cd /home/chris/dev/projects/claude/synapse/worktrees/backend-optimization
```

2. **Initialize shared memory**:
```bash
# Set session environment
export CLAUDE_SESSION_ID="session-$(date +%s)"
export GIT_BRANCH=$(git branch --show-current)

# Initialize
node scripts/shared-memory-claude.js init
```

3. **Sync context**:
```bash
./scripts/sync-context.sh
```

## Memory Operations

### Reading Shared Context

```bash
# Read current project state
cat ../.shared-memory/context/current.json | jq '.'

# Or via Claude-Flow
npx claude-flow@alpha memory retrieve "synapse/shared/context/current"
```

### Updating Shared State

```javascript
// In your code
const SharedMemoryManager = require('./scripts/shared-memory-claude');
const memory = new SharedMemoryManager();

// Store a decision
await memory.shareDecision({
  title: "Use WebSocket for real-time updates",
  rationale: "Better performance for neural overlay updates",
  impact: "Requires socket.io integration"
});

// Add a todo
await memory.addTodo({
  task: "Implement WebSocket connection",
  assignedTo: "ui-development",
  priority: "high"
});
```

### Sending Messages Between Sessions

```bash
# Send message from command line
node scripts/shared-memory-claude.js message all "API Change" "Updated neural API endpoint to /api/v2/process"

# Check messages
node scripts/shared-memory-claude.js messages
```

## Practical Workflows

### Workflow 1: API Contract Changes

**Session 1 (Backend)** makes API changes:
```javascript
// Store API contract in shared memory
await memory.storeMemory('api/contracts/neural', {
  endpoint: '/api/v2/neural/process',
  method: 'POST',
  request: { text: 'string', options: 'object' },
  response: { entities: 'array', confidence: 'number' }
});

// Notify other sessions
await memory.sendMessage('all', 'API Update', 'Neural API contract updated - see api/contracts/neural');
```

**Session 2 (Frontend)** receives update:
```javascript
// Check for messages on start
const messages = await memory.getUnreadMessages();
// Sees API update message

// Retrieve new contract
const apiContract = await memory.retrieveMemory('api/contracts/neural');
// Updates frontend code to match
```

### Workflow 2: Shared Component Development

**Session 3 (UI)** creates component interface:
```javascript
// Define component props
await memory.storeMemory('components/NeuralOverlay/props', {
  documentId: 'string',
  entities: 'NeuralEntity[]',
  config: 'OverlayConfig',
  onEntityClick: '(entity: NeuralEntity) => void'
});
```

**Session 2 (Readest)** implements component:
```javascript
// Retrieve component contract
const props = await memory.retrieveMemory('components/NeuralOverlay/props');
// Implement according to spec
```

### Workflow 3: Progress Tracking

All sessions update progress:
```bash
# Each session updates progress
echo "[$(date -Iseconds)] [feature/ui-development] Completed neural overlay component" >> ../.shared-memory/context/progress.md

# View combined progress
tail -f ../.shared-memory/context/progress.md
```

## Best Practices

### 1. Session Naming Convention
```bash
export CLAUDE_SESSION_ID="$(git branch --show-current)-$(date +%Y%m%d-%H%M%S)"
```

### 2. Regular Synchronization
```bash
# Create a sync loop (run in background)
while true; do
  node scripts/shared-memory-claude.js sync
  sleep 300  # Sync every 5 minutes
done &
```

### 3. Conflict Resolution
- **Filesystem conflicts**: Last write wins, use timestamps
- **Claude-Flow conflicts**: Use namespaced keys
- **Git conflicts**: Standard merge resolution

### 4. Memory Cleanup
```bash
# Clean old messages (>7 days)
npx claude-flow@alpha memory prune "synapse/shared/messages" --older-than 7d

# Archive completed todos
node scripts/shared-memory-claude.js archive-todos
```

## Monitoring Active Sessions

### Check all active sessions:
```bash
# List git worktrees
git worktree list

# Check Claude-Flow sessions
node scripts/shared-memory-claude.js sessions

# Monitor activity
watch -n 5 'echo "=== Active Sessions ==="; node scripts/shared-memory-claude.js sessions'
```

### Dashboard view:
```bash
# Start monitoring dashboard
tmux new-session -s monitor -d
tmux send-keys -t monitor "watch -n 2 'git worktree list; echo; tail -5 .shared-memory/context/progress.md'" C-m
tmux attach -t monitor
```

## Troubleshooting

### Issue: Memory not syncing
```bash
# Force sync
node scripts/shared-memory-claude.js sync

# Check Claude-Flow connection
npx claude-flow@alpha memory list "synapse/shared"
```

### Issue: Can't access shared memory from worktree
```bash
# Ensure you're using relative path to main repo
MAIN_REPO=$(git worktree list | head -1 | awk '{print $1}')
cat $MAIN_REPO/.shared-memory/context/current.json
```

### Issue: Session conflicts
```bash
# Clear session lock
rm ../.shared-memory/sessions/*.lock

# Reset session
export CLAUDE_SESSION_ID="reset-$(date +%s)"
node scripts/shared-memory-claude.js init
```

## Example: Complete Parallel Session Setup

### Terminal 1: Main Development
```bash
cd /home/chris/dev/projects/claude/synapse
export CLAUDE_SESSION_ID="main-$(date +%Y%m%d)"
node scripts/shared-memory-claude.js init
# Work on core features
```

### Terminal 2: Readest Integration
```bash
cd /home/chris/dev/projects/claude/synapse/worktrees/readest-integration
export CLAUDE_SESSION_ID="readest-$(date +%Y%m%d)"
node scripts/shared-memory-claude.js init
# Work on Readest enhancements
```

### Terminal 3: UI Development
```bash
cd /home/chris/dev/projects/claude/synapse/worktrees/ui-development
export CLAUDE_SESSION_ID="ui-$(date +%Y%m%d)"
node scripts/shared-memory-claude.js init
# Work on visualization components
```

### Terminal 4: Backend Optimization
```bash
cd /home/chris/dev/projects/claude/synapse/worktrees/backend-optimization
export CLAUDE_SESSION_ID="backend-$(date +%Y%m%d)"
node scripts/shared-memory-claude.js init
# Work on performance improvements
```

## Memory Keys Reference

### Standard Namespaces
- `synapse/shared/context/*` - Project context
- `synapse/shared/decisions/*` - Technical decisions
- `synapse/shared/todos/*` - Task management
- `synapse/shared/messages/*` - Inter-session communication
- `synapse/shared/api/*` - API contracts
- `synapse/shared/components/*` - Component interfaces
- `synapse/shared/sessions/*` - Active session tracking

### Session-Specific Keys
- `synapse/shared/sessions/{sessionId}/context` - Session context
- `synapse/shared/sessions/{sessionId}/progress` - Session progress
- `synapse/shared/sessions/{sessionId}/state` - Session state

## Benefits

1. **True Parallel Development**: No file conflicts between sessions
2. **Shared Context**: All sessions aware of project state
3. **Async Communication**: Messages queue for offline sessions
4. **Persistent Memory**: Survives session restarts
5. **Git Integration**: Changes tracked per branch
6. **Flexible Storage**: Choose appropriate memory layer

## Next Steps

1. Start your parallel sessions using the worktrees
2. Initialize shared memory in each session
3. Use memory operations to coordinate work
4. Regularly sync and communicate between sessions
5. Merge completed features back to main