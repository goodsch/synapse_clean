# Synapse User Guide

**Complete guide to developing with Synapse's autonomous neural processing system**

Version: 1.0.0
Last Updated: October 2025

---

## 📖 Table of Contents

1. [Introduction](#introduction)
2. [Getting Started](#getting-started)
3. [Daily Workflows](#daily-workflows)
4. [Development Patterns](#development-patterns)
5. [Session Management](#session-management)
6. [Command Reference](#command-reference)
7. [Health Monitoring](#health-monitoring)
8. [Troubleshooting](#troubleshooting)
9. [Best Practices](#best-practices)
10. [Advanced Usage](#advanced-usage)

---

## Introduction

### What is Synapse?

Synapse is an **AI-driven neural processing system** that combines:
- **Neural Processing Pipeline**: 6-layer biological-inspired learning
- **Autonomous Development**: SPARC methodology with zero manual intervention
- **Session Health Monitoring**: Automatic retry detection and context tracking
- **Command Discovery**: Fuzzy search across 79+ npm scripts
- **State Persistence**: Automatic checkpointing and recovery

### Who Should Use This Guide?

- **Developers** building features with the SPARC autonomous workflow
- **Researchers** exploring neural pathway processing
- **System Administrators** maintaining session health and performance
- **Contributors** following Synapse development patterns

### Key Concepts

- **Session Health**: Continuous monitoring of command retries, context usage, errors
- **Pre/Post-Task Hooks**: Automatic validation before tasks, state persistence after
- **Command Registry**: Centralized discovery system for all available commands
- **Context Management**: Sub-100ms agent context retrieval with auto-repair
- **Neural Pathways**: Biological decay mechanisms with memory consolidation

---

## Getting Started

### Prerequisites Checklist

Before starting with Synapse, ensure you have:

```bash
# Required software
✓ Node.js ≥16.0.0
✓ Python ≥3.9
✓ Docker & Docker Compose
✓ PostgreSQL ≥13
✓ Redis ≥6.0
✓ Git

# Required tools (auto-checked by pre-task hook)
✓ jq (JSON processor)
✓ curl (HTTP client)
```

### Initial Setup (5 minutes)

#### 1. Environment Configuration

```bash
# Run the interactive setup wizard
./scripts/setup-environment.sh

# This will prompt for:
# - SLACK_BOT_TOKEN (for notifications)
# - SLACK_TEAM_ID (your workspace)
# - PLANE_API_KEY (optional, for project management)

# The script automatically:
# ✓ Creates .env with proper permissions (600)
# ✓ Adds .env to .gitignore
# ✓ Validates token format
# ✓ Generates commented API key placeholders
```

#### 2. Install Dependencies

```bash
# Install Node.js dependencies
npm install

# Install Python dependencies
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

#### 3. Database Setup

```bash
# Start services with Docker
docker-compose up -d

# Initialize databases
npm run db:migrate

# Verify health
npm run health
```

Expected output:
```
✅ [HEALTH] Session health: 100/100 (excellent)
✅ [HEALTH] Disk space: 245GB available
✅ [HEALTH] Memory: 7824MB available
✅ [HEALTH] Node.js v20.18.0 detected
```

#### 4. Verify Installation

```bash
# Test command registry
npm run help

# Test session health monitoring
npm run health:session

# Test hooks
./.claude/hooks/pre-task.sh --help
./.claude/hooks/post-task.sh --help

# Start development environment
npm run dev
```

### First Session

```bash
# 1. Check session health before starting work
npm run health:session

# 2. Use command discovery to find what you need
npm run commands:search neural

# 3. Start your work (pre-task hook runs automatically)
npm run dev

# 4. Monitor session health during work
npm run health:watch  # Live monitoring

# 5. When done, session closure runs automatically
# Creates checkpoint, updates PROJECT_CONTEXT.md, sends notifications
```

---

## Daily Workflows

### Workflow 1: Feature Development with SPARC

**Use Case**: Implementing a new feature autonomously

```bash
# 1. Start SPARC autonomous workflow
npm run sparc:auto

# The system automatically:
# ✓ Runs pre-task validation (disk space, memory, git status)
# ✓ Analyzes requirements and creates specification
# ✓ Designs architecture and component structure
# ✓ Implements with test-driven development
# ✓ Runs comprehensive testing
# ✓ Updates documentation
# ✓ Creates git checkpoint
# ✓ Sends Slack notification

# 2. Monitor progress in real-time
npm run sparc:monitor

# Or attach to the tmux dashboard
tmux attach-session -t synapse-workflow

# 3. Check workflow status
npm run sparc:status

# Expected output:
# Phase 1: Specification   [████████████████████] 100%
# Phase 2: Pseudocode      [████████████████████] 100%
# Phase 3: Architecture    [████████████████░░░░] 75%
# ...
```

**Benefits**:
- Zero manual intervention required
- Automatic agent spawning based on file patterns
- Real-time progress tracking
- Self-healing if issues occur
- Complete audit trail in `.sessions/`

### Workflow 2: Bug Fix with Session Tracking

**Use Case**: Fixing a bug with full state tracking

```bash
# 1. Pre-task validation runs automatically
./.claude/hooks/pre-task.sh "Fix authentication bug in /api/login"

# Output:
# ✅ [PRE-TASK] Node.js v20.18.0 detected
# ✅ [PRE-TASK] Git repository on branch: main
# ✅ [PRE-TASK] Disk space: 245GB available
# ✅ [PRE-TASK] Session health: 100/100 (excellent)
# ✅ [PRE-TASK] Task context prepared: task-1759637622

# 2. Make your changes
# ... edit files ...

# 3. Test your fix
npm run test

# 4. Post-task persistence runs automatically
./.claude/hooks/post-task.sh success "Fixed authentication bug"

# Output:
# ✅ [POST-TASK] Task results saved
# ✅ [POST-TASK] Health metrics updated
# ✅ [POST-TASK] Task summary saved
# ✅ [POST-TASK] PROJECT_CONTEXT.md updated
# ✅ [POST-TASK] Checkpoint created: task-checkpoint-20251005-102345
```

**What Gets Tracked**:
- Task start/end time and duration
- Files modified during session
- Git changes (files modified, files added)
- Session health score (retry rate, context usage)
- Error patterns and recovery attempts

### Workflow 3: Command Discovery

**Use Case**: Finding the right command for your task

```bash
# Fuzzy search for commands
npm run commands:search test

# Output with relevance scores:
# 📋 Search Results (8 matches):
#
# Score: 100 - test
#   Run all tests
#   npm test
#
# Score: 95 - test:watch
#   Run tests in watch mode
#   npm run test:watch
#
# Score: 90 - test:coverage
#   Run tests with coverage report
#   npm run test:coverage
# ...

# Browse by category
npm run commands:categories

# Output:
# 📂 Available Categories:
#
# development (12 commands)
#   start, dev, dev:ui, api:start, api:dev, ...
#
# testing (15 commands)
#   test, test:watch, test:coverage, test:integration, ...
#
# sparc (9 commands)
#   sparc:auto, sparc:monitor, sparc:status, ...
```

### Workflow 4: Health Monitoring

**Use Case**: Monitoring session health during development

```bash
# Quick health check
npm run health:session

# Output:
# 📊 Session Health Report
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# Overall Score: 100/100 🟢
# Status: excellent
#
# Metrics:
# • Retry Rate: 0% (0 retries detected)
# • Context Usage: 29% (47,059 / 160,000 tokens)
# • Active Sessions: 5
# • Stale Sessions: 0
#
# Context Health: 🟢 HEALTHY
# Session Freshness: 🟢 ACTIVE

# Continuous monitoring
npm run health:watch

# Output refreshes every 30 seconds:
# [10:23:45] Health: 100/100 | Context: 31% | Retries: 0
# [10:24:15] Health: 97/100 | Context: 35% | Retries: 1
# [10:24:45] Health: 97/100 | Context: 38% | Retries: 1
# ...
```

**Health Score Breakdown**:
- **100 points** base score
- **-5 points** per command retry (max -30)
- **-3 points** per context warning (max -20)
- **-10 points** per error (max -40)

**Score Ranges**:
- 90-100: 🟢 Excellent
- 70-89: 🟡 Good
- 50-69: 🟠 Degraded
- 0-49: 🔴 Critical

### Workflow 5: Session Recovery

**Use Case**: Recovering from a failed session

```bash
# 1. Check session health
npm run health:session

# Output:
# ⚠️  Session health: 45/100 (critical)
# ⚠️  Retry Rate: 25% (15 retries detected)
# ⚠️  Context Usage: 89% (142,400 / 160,000 tokens)

# 2. Run session closure agent for cleanup
npm run session:close

# Output:
# === Session Closure Agent ===
# Health Score: 45/100 🔴
# Command Retries: 15
# Context Warnings: 3
# Error Count: 2
#
# 🔧 Recommendations:
# - Consider restarting session (high retry rate)
# - Context approaching limit (89%)
# - Review error patterns in logs

# 3. Restore from checkpoint if needed
git log --oneline | grep checkpoint

# Output:
# a1b2c3d 🔖 Post-task checkpoint: task-1759637622
# e4f5g6h 🔖 Post-task checkpoint: task-1759636890

git checkout a1b2c3d  # Restore to last good checkpoint

# 4. Start fresh session
npm run session:close  # Generate final summary
# ... restart Claude Code or terminal ...
npm run health:session  # Verify fresh state
```

---

## Development Patterns

### Pattern 1: TDD with London School

**Use Case**: Implementing a feature with outside-in TDD

```bash
# Synapse uses London School TDD (mock-driven)
# The tdd-london-swarm agent handles this automatically

# Example: Adding a new authentication method

# 1. Start with the public interface (controller test)
npm run test:watch tests/api/auth.controller.test.js

# 2. Write failing test (red)
# Test mocks the service layer:
describe('POST /api/auth/login', () => {
  it('should authenticate valid credentials', async () => {
    // Mock the auth service
    authService.validateUser.mockResolvedValue({ id: 1, email: 'test@example.com' });

    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'test@example.com', password: 'password' });

    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty('token');
  });
});

# 3. Implement just enough to pass (green)
# Controller code:
app.post('/api/auth/login', async (req, res) => {
  const user = await authService.validateUser(req.body.email, req.body.password);
  const token = generateToken(user);
  res.json({ token });
});

# 4. Refactor
# Move token generation to service, improve error handling

# 5. Move to next layer (service tests with repository mocks)
npm run test:watch tests/services/auth.service.test.js
```

**Benefits of London School in Synapse**:
- Tests focus on behavior, not implementation
- Fast execution (no database calls)
- Clear contract definition between layers
- Easy to parallelize (swarm can work on multiple layers)

### Pattern 2: Neural Processing Integration

**Use Case**: Processing documents through the neural pipeline

```javascript
// Synapse provides comprehensive neural processing

// 1. Basic document processing
const { processDocument } = require('./src/cortex/neural-processor');

const result = await processDocument({
  content: 'Machine learning is transforming AI...',
  options: {
    extractEntities: true,
    generatePathways: true,
    depth: 'deep'
  }
});

// Result structure:
{
  concepts: [
    { id: 'c1', label: 'Machine Learning', confidence: 0.95 }
  ],
  pathways: [
    { source: 'c1', target: 'c2', type: 'supports', strength: 0.8 }
  ],
  processingTimeMs: 245
}

// 2. Pathway query with decay
const { queryPathways } = require('./src/cortex/pathway-engine');

const pathways = await queryPathways({
  conceptId: 'c1',
  relationshipType: 'supports',
  minStrength: 0.7,  // After decay calculation
  maxResults: 50
});

// 3. Memory consolidation (runs automatically)
const { consolidatePathways } = require('./src/cortex/consolidation');

// Manual trigger (usually automatic via cron)
await consolidatePathways({
  threshold: 0.5,  // Strengthen pathways > 50% strength
  pruneBelow: 0.1  // Remove pathways < 10% strength
});
```

### Pattern 3: Context-Aware Agent Development

**Use Case**: Building agents that use the context foundation

```javascript
// Synapse provides sub-100ms context retrieval

const { ContextCoordinator } = require('./src/context-foundation/coordinator');

class ReadingAgent {
  constructor() {
    this.context = new ContextCoordinator('agent_reader_01');
  }

  async saveReadingPosition(documentId, position) {
    // Context automatically persisted
    await this.context.store('current_document', {
      documentId,
      position,
      timestamp: new Date(),
      annotations: []
    });
  }

  async resumeReading() {
    // Fast retrieval with auto-repair
    const context = await this.context.retrieve('current_document');

    if (!context) {
      // Context foundation auto-repairs missing data
      return this.startNewDocument();
    }

    return {
      documentId: context.documentId,
      position: context.position,
      canResume: true
    };
  }

  async searchRelatedConcepts(query) {
    // Context-aware search across agent history
    const results = await this.context.search({
      query,
      limit: 10,
      includeMetadata: true
    });

    return results;
  }
}
```

**Context Foundation Features**:
- **Sub-100ms retrieval**: Optimized for real-time agent coordination
- **Auto-repair**: Self-healing validation and recovery
- **Namespacing**: Isolated contexts per agent
- **Search**: Fast query across agent history
- **Monitoring**: Real-time health tracking

### Pattern 4: Slack Integration

**Use Case**: Sending notifications from your code

```bash
# The slack-notify.sh hook provides structured notifications

# 1. Tool execution notification
./.claude/hooks/slack-notify.sh tool Read success

# Output (sent to Slack):
# 🔧 Claude Code Tool Execution
# Tool: Read
# Status: success

# 2. File change notification
./.claude/hooks/slack-notify.sh file src/api/auth.js modified "Added JWT validation"

# Output (sent to Slack):
# ✏️ File Modified
# File: src/api/auth.js
# Details: Added JWT validation

# 3. Task completion notification
./.claude/hooks/slack-notify.sh task "Implement authentication" completed "25 minutes"

# Output (sent to Slack):
# ✅ Task Completed
# Task: Implement authentication
# Duration: 25 minutes

# 4. Custom message
./.claude/hooks/slack-notify.sh message "#dev-updates" "Deployment to staging complete"

# 5. Rate limiting (automatic)
# Max 1 message per 5 minutes per channel
# Prevents API abuse during high-frequency operations
```

**Rate Limiting Details**:
- **Interval**: 5 minutes (300 seconds)
- **Limit**: 1 message per channel per interval
- **Storage**: `.claude/.notify-timestamps`
- **Cleanup**: Automatic (24-hour retention)
- **Bypass**: Not possible (prevents abuse)

---

## Session Management

### Understanding Session Lifecycle

```
┌─────────────────────────────────────────────────────────────┐
│                   SESSION LIFECYCLE                         │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  1. PRE-TASK HOOK                                          │
│     • Validate Node.js environment                         │
│     • Check disk space (>1GB required)                     │
│     • Check memory (>2GB recommended)                      │
│     • Verify git status                                    │
│     • Load .env securely                                   │
│     • Check session health                                 │
│     • Create task context                                  │
│     │                                                       │
│     ↓                                                       │
│  2. TASK EXECUTION                                         │
│     • Your work happens here                               │
│     • Session health monitored continuously                │
│     • Retry detection active                               │
│     • Context usage tracked                                │
│     │                                                       │
│     ↓                                                       │
│  3. POST-TASK HOOK                                         │
│     • Save task results + metadata                         │
│     • Update session health metrics                        │
│     • Generate task summary                                │
│     • Update PROJECT_CONTEXT.md                            │
│     • Create git checkpoint (if successful)                │
│     • Send Slack notification                              │
│     • Cleanup old session files                            │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### Session Health Metrics

**What Gets Tracked**:

```javascript
// .sessions/health.json structure
{
  "score": 100,
  "status": "excellent",
  "timestamp": "2025-10-05T02:26:09.127Z",
  "metrics": {
    "commandRetries": 0,
    "contextWarnings": 0,
    "errorCount": 0,
    "totalCommands": 47,
    "successRate": 1.0,
    "averageResponseTime": 245
  },
  "errorPatterns": {
    "rateLimitErrors": 0,
    "authErrors": 0,
    "networkErrors": 0,
    "timeoutErrors": 0
  },
  "context": {
    "estimatedTokens": 47059,
    "maxTokens": 160000,
    "usagePercentage": 29,
    "nearLimit": false
  }
}
```

**Retry Detection Algorithm**:

```bash
# A retry is detected when:
# 1. Same command runs within 5 seconds
# 2. Command appears in last 100 history entries
# 3. Commands are identical (exact string match)

# Example:
# 10:23:15 - npm run test        # First attempt
# 10:23:18 - npm run test        # RETRY (3 seconds later)
# 10:23:45 - npm run test        # NOT a retry (>5 seconds)
```

### Session Files

```
.sessions/
├── health.json                    # Current session health
├── current-task.json              # Active task metadata
├── task-1759637622-result.json   # Completed task results
├── task-1759637622-summary.md    # Human-readable summary
├── session-1759637890.json        # Historical session data
└── latest.json                    # Most recent session state
```

**Task Result Structure**:

```json
{
  "taskId": "task-1759637622",
  "description": "Implement user authentication",
  "startTime": "2025-10-05T10:23:15Z",
  "endTime": "2025-10-05T10:48:32Z",
  "durationSeconds": 1517,
  "status": "completed",
  "filesChanged": 8,
  "filesAdded": 3,
  "healthScore": 100,
  "output": "Successfully implemented JWT authentication with refresh tokens"
}
```

### PROJECT_CONTEXT.md Integration

The session closure agent automatically updates PROJECT_CONTEXT.md:

```markdown
## Session Health

**Last Updated:** 2025-10-05T10:48:32.127Z
**Health Score:** 100/100 🟢

### Metrics
- Command Retries: 0
- Context Warnings: 0
- Error Count: 0
- Total Commands: 47
- Success Rate: 100%

### Error Patterns
- Rate Limit Errors: 0
- Authentication Errors: 0
- Network Errors: 0
- Timeout Errors: 0

### Recent Activity
- Active Sessions: 5
- Stale Sessions: 0
- Average Session Duration: 25 minutes

## Recent Tasks

- 2025-10-05 10:48 - [task-1759637622](.sessions/task-1759637622-summary.md)
- 2025-10-05 09:15 - [task-1759636890](.sessions/task-1759636890-summary.md)
```

---

## Command Reference

### Development Commands

```bash
# Core development
npm start               # Start production server
npm run dev            # Start development with hot reload
npm run dev:ui         # Start UI development server
npm run api:start      # Start API server
npm run api:dev        # Start API with hot reload

# Building
npm run build          # Full build (tests + lint + UI)
npm run build:ui       # Build UI only
npm run preview:ui     # Preview production UI build
```

### Testing Commands

```bash
# Unit tests
npm test                      # Run all tests
npm run test:watch           # Watch mode
npm run test:coverage        # With coverage report

# Integration tests
npm run test:integration           # Run integration tests
npm run test:integration:watch     # Watch mode
npm run test:integration:coverage  # With coverage

# E2E tests
npm run test:e2e                  # Basic E2E tests
npm run test:e2e:mobile          # Mobile-specific tests
npm run test:e2e:all             # All E2E tests
npm run test:e2e:neural          # Neural workflow tests

# Specialized tests
npm run test:accessibility       # Accessibility tests
npm run test:performance        # Performance benchmarks
npm run test:neural-ui          # Complete neural UI test suite
npm run test:search-graph       # Search graph tests
```

### SPARC Workflow Commands

```bash
# Autonomous workflow
npm run sparc:auto            # Start complete SPARC workflow
npm run sparc:monitor         # Monitor progress
npm run sparc:status          # Check current status

# Workflow management
npm run workflow:start        # Start workflow
npm run workflow:monitor      # Monitor execution
npm run workflow:status       # Get status
npm run workflow:cleanup      # Cleanup and reset
```

### Service Management

```bash
# Service control
npm run services              # Check service status
npm run services:start        # Start all services
npm run services:stop         # Stop all services
npm run services:restart      # Restart all services
npm run services:logs         # View service logs

# PM2 management (production)
npm run pm2:start            # Start with PM2
npm run pm2:stop             # Stop PM2 processes
npm run pm2:restart          # Restart PM2 processes
npm run pm2:logs             # View PM2 logs
npm run pm2:monit            # PM2 monitoring dashboard
```

### Health & Monitoring

```bash
# Health checks
npm run health               # Full health check
npm run health:session       # Session health only
npm run health:watch         # Continuous monitoring

# Monitoring
npm run monitoring           # Start monitoring dashboard
npm run monitoring:dashboard # Open dashboard in browser
```

### Session Management

```bash
# Session operations
npm run session:close               # Close current session
npm run session:close:help         # Show help

# Work automation
npm run work                # Start autonomous work agent
npm run work:resume         # Resume previous work
npm run work:max            # Max tasks mode (5 concurrent)
npm run work:monitor        # Monitor autonomous agent
npm run work:multi          # Multi-session coordinator
npm run work:multi:3        # 3 parallel sessions
npm run work:multi:5        # 5 parallel sessions
```

### Utility Commands

```bash
# Code quality
npm run lint                # Run linter
npm run lint:fix           # Fix linting issues
npm run typecheck          # Type checking
npm run typecheck:ui       # UI type checking

# Command discovery
npm run help               # Show command help
npm run commands           # List all commands
npm run commands:search    # Search commands
npm run commands:categories # Browse by category

# Benchmarking
npm run benchmark:search          # Search benchmarks
npm run benchmark:search:quick    # Quick benchmark
npm run benchmark:search:baseline # Save baseline
npm run benchmark:search:compare  # Compare to baseline
```

---

## Health Monitoring

### Understanding Health Scores

**Health Score Formula**:

```
Base Score: 100 points

Deductions:
- Command Retries: -5 points each (max -30)
- Context Warnings: -3 points each (max -20)
- Errors: -10 points each (max -40)

Final Score: max(0, min(100, Base - Deductions))
```

**Status Classifications**:

| Score | Status | Indicator | Action |
|-------|--------|-----------|--------|
| 90-100 | Excellent | 🟢 | Continue normally |
| 70-89 | Good | 🟡 | Monitor trends |
| 50-69 | Degraded | 🟠 | Review errors, consider break |
| 0-49 | Critical | 🔴 | Stop work, restart session |

### Health Monitoring Best Practices

**1. Pre-Work Health Check**

```bash
# Always check health before starting work
npm run health:session

# If score < 70:
# - Review recent errors
# - Check context usage
# - Consider starting fresh session
```

**2. During Work Monitoring**

```bash
# Option A: Periodic checks (every 30 minutes)
npm run health:session

# Option B: Continuous monitoring (recommended for long sessions)
npm run health:watch
```

**3. Post-Work Analysis**

```bash
# Review session summary
cat .sessions/latest.json | jq '.sessionState'

# Check for patterns
grep "RETRY" .sessions/session-*.json | wc -l

# Analyze error types
npm run session:close  # Generates comprehensive report
```

### Context Usage Monitoring

**Warning Thresholds**:

```
Context Limit: 160,000 tokens (Claude Code default)

Warning Levels:
- 80%+ (128,000 tokens): ⚠️  WARN - Consider session closure
- 90%+ (144,000 tokens): 🚨 HIGH - Close session soon
- 95%+ (152,000 tokens): 🔴 CRITICAL - Close immediately
```

**Context Management Strategies**:

```bash
# 1. Monitor current usage
npm run health:session | grep "Context Usage"

# 2. Clear unnecessary files from memory
# Close irrelevant file tabs in your editor

# 3. Use focused tools
# Instead of reading entire files, use:
npm run commands:search <term>  # Find specific commands
# Use Serena's symbolic tools for code exploration

# 4. Start fresh session when needed
npm run session:close
# ... restart Claude Code ...
```

### Retry Detection

**What Triggers Retry Detection**:

```bash
# Scenario 1: Rapid rerun (detected)
10:23:15 $ npm run test
10:23:18 $ npm run test  # RETRY: 3 seconds apart

# Scenario 2: Spaced rerun (not detected)
10:23:15 $ npm run test
10:23:45 $ npm run test  # OK: 30 seconds apart

# Scenario 3: Different commands (not detected)
10:23:15 $ npm run test
10:23:17 $ npm run lint  # OK: different commands
```

**Interpreting Retry Rate**:

| Retry Rate | Meaning | Recommended Action |
|------------|---------|-------------------|
| 0-5% | Normal | No action needed |
| 6-15% | Elevated | Review errors, check command output |
| 16-30% | High | Investigate root cause, fix issues |
| 30%+ | Critical | Stop work, debug thoroughly |

---

## Troubleshooting

### Common Issues

#### Issue 1: High Retry Rate

**Symptoms**:
```bash
npm run health:session
# Output:
# ⚠️  Retry Rate: 25% (15 retries detected)
```

**Diagnosis**:
```bash
# Check recent history
tail -100 ~/.claude-code/history.jsonl | grep -A2 "npm run test"

# Look for patterns
grep "npm run test" ~/.claude-code/history.jsonl | wc -l
```

**Solutions**:
1. **Fix failing tests**: Address the root cause
2. **Review command**: Ensure correct syntax
3. **Check resources**: Verify disk space, memory
4. **Restart session**: If issue persists

#### Issue 2: Context Near Limit

**Symptoms**:
```bash
npm run health:session
# Output:
# 🚨 Context Usage: 91% (145,600 / 160,000 tokens)
```

**Solutions**:

```bash
# 1. Close current session and save state
npm run session:close

# Output:
# === Session Summary ===
# Session state saved to: .sessions/session-1759637890.json
# Project context updated: PROJECT_CONTEXT.md
# Checkpoint created: task-checkpoint-20251005-102345

# 2. Review what's consuming context
# Large files currently open? Close unnecessary tabs
# Deep command history? Session closure resets this

# 3. Start fresh session
# ... restart Claude Code or terminal ...

# 4. Resume with context restored
# The system automatically:
# - Loads PROJECT_CONTEXT.md (session health preserved)
# - Restores git state (checkpoint available)
# - Maintains command registry
```

#### Issue 3: Pre-Task Hook Failures

**Symptoms**:
```bash
./.claude/hooks/pre-task.sh "My task"
# Output:
# ❌ [PRE-TASK] Low disk space: 0.5GB available
# ❌ [PRE-TASK] Pre-task validation failed
```

**Solutions**:

```bash
# Check disk space
df -h .

# Free up space
npm run workflow:cleanup  # Clean old workflow data
docker system prune -a   # Clean Docker (caution!)
rm -rf node_modules && npm install  # Clean dependencies

# Verify fix
npm run health
```

#### Issue 4: Slack Notifications Not Working

**Symptoms**:
```bash
./.claude/hooks/slack-notify.sh message "#dev" "Test"
# Output:
# Error: SLACK_BOT_TOKEN not set
```

**Solutions**:

```bash
# 1. Run environment setup
./scripts/setup-environment.sh

# 2. Verify .env file exists and has correct permissions
ls -la .env
# Expected: -rw------- (600)

# 3. Check token format
grep SLACK_BOT_TOKEN .env
# Should start with: xoxb-

# 4. Test notification manually
source .env
./.claude/hooks/slack-notify.sh message "#dev-updates" "Test notification"
```

#### Issue 5: Session Closure Agent Errors

**Symptoms**:
```bash
npm run session:close
# Output:
# Error: Cannot calculate session health
```

**Solutions**:

```bash
# 1. Check session directory
ls -la .sessions/

# 2. Verify health file
cat .sessions/health.json | jq '.'

# 3. Regenerate if corrupted
rm .sessions/health.json
npm run health:session  # Recreates health.json

# 4. Run closure again
npm run session:close
```

### Log Analysis

**Key Log Locations**:

```bash
# Session logs
.sessions/              # All session data
.sessions/*.json        # Session state files
.sessions/*-summary.md  # Human-readable summaries

# Slack notification logs
.claude/.notify-timestamps  # Rate limiting data

# Command history
~/.claude-code/history.jsonl  # Full command history

# Application logs
logs/synapse.log       # Main application log
logs/cortex.log        # Neural processing log
logs/neurogarden.log   # UI log
```

**Useful Log Commands**:

```bash
# Recent session activity
ls -lt .sessions/ | head -10

# Session health over time
for f in .sessions/session-*.json; do
  echo "$(basename $f): $(jq -r '.sessionHealth.healthScore' $f)"
done

# Recent errors
grep ERROR logs/*.log | tail -20

# Retry patterns
grep "RETRY" ~/.claude-code/history.jsonl | cut -d'"' -f4 | sort | uniq -c

# Context warnings
grep "context.*warning" logs/synapse.log | tail -10
```

### Recovery Procedures

**Full Session Reset**:

```bash
# 1. Save current state
npm run session:close

# 2. Backup session data
cp -r .sessions .sessions.backup-$(date +%Y%m%d-%H%M%S)

# 3. Clear session files (keeps backups)
rm .sessions/current-task.json
rm .sessions/health.json

# 4. Restart with clean state
npm run health:session  # Regenerates health.json
```

**Checkpoint Restoration**:

```bash
# 1. List available checkpoints
git tag -l "task-checkpoint-*" | tail -5

# Output:
# task-checkpoint-20251005-094523
# task-checkpoint-20251005-100145
# task-checkpoint-20251005-102345

# 2. View checkpoint details
git show task-checkpoint-20251005-102345

# 3. Restore to checkpoint
git checkout task-checkpoint-20251005-102345

# 4. Create new branch from checkpoint
git checkout -b restore-$(date +%Y%m%d) task-checkpoint-20251005-102345
```

---

## Best Practices

### 1. Session Health Hygiene

**DO**:
✅ Check health before starting work
✅ Monitor during long sessions
✅ Close sessions properly
✅ Review session summaries
✅ Keep context usage < 80%

**DON'T**:
❌ Ignore health warnings
❌ Let context reach 95%+
❌ Skip session closure
❌ Ignore high retry rates
❌ Work through critical health scores

### 2. Command Discovery

**DO**:
✅ Use fuzzy search: `npm run commands:search <term>`
✅ Browse categories: `npm run commands:categories`
✅ Check command help: `npm run help`
✅ Learn common patterns

**DON'T**:
❌ Memorize all 79+ commands
❌ Guess command names
❌ Use trial-and-error
❌ Skip command registry

### 3. SPARC Workflow

**DO**:
✅ Let SPARC run autonomously
✅ Monitor progress periodically
✅ Trust the autonomous agents
✅ Review final output

**DON'T**:
❌ Interrupt mid-workflow
❌ Manually intervene
❌ Skip phases
❌ Override agent decisions without reason

### 4. Hook Integration

**DO**:
✅ Let pre-task hook validate
✅ Let post-task hook persist state
✅ Review hook output
✅ Act on warnings

**DON'T**:
❌ Disable hooks
❌ Skip validation
❌ Ignore warnings
❌ Bypass checkpointing

### 5. Context Management

**DO**:
✅ Use focused tools (Serena for code exploration)
✅ Close unnecessary file tabs
✅ Start fresh sessions at 80% context
✅ Use symbolic tools over full file reads

**DON'T**:
❌ Read entire files unnecessarily
❌ Keep all files open in memory
❌ Work past 90% context
❌ Accumulate large command histories

### 6. Error Handling

**DO**:
✅ Review error patterns in health metrics
✅ Fix root causes, not symptoms
✅ Use session summaries for debugging
✅ Restore from checkpoints when needed

**DON'T**:
❌ Repeatedly retry failing commands
❌ Ignore error patterns
❌ Skip error analysis
❌ Continue with critical health

---

## Advanced Usage

### Custom Hook Development

Create custom hooks in `.claude/hooks/`:

```bash
# Example: Custom deployment notification
# File: .claude/hooks/post-deploy.sh

#!/bin/bash
source "$(dirname "$0")/../../.env"

ENVIRONMENT="${1:-staging}"
VERSION=$(git describe --tags --always)

./.claude/hooks/slack-notify.sh message \
  "#deployments" \
  "🚀 Deployment to $ENVIRONMENT complete\nVersion: $VERSION\nTime: $(date)"

# Exit with success
exit 0
```

### Multi-Session Coordination

Run multiple autonomous sessions:

```bash
# Start 3 parallel sessions
npm run work:multi:3

# Each session:
# - Has isolated health tracking
# - Reports to central coordinator
# - Shares knowledge via PROJECT_CONTEXT.md
# - Prevents work conflicts

# Monitor all sessions
npm run work:monitor
```

### Custom Health Metrics

Extend health tracking:

```javascript
// File: scripts/custom-health-metrics.js

const fs = require('fs');
const path = require('path');

class CustomHealthMetrics {
  constructor() {
    this.metricsFile = path.join(process.cwd(), '.sessions', 'custom-health.json');
  }

  async trackCustomMetric(name, value) {
    const metrics = JSON.parse(fs.readFileSync(this.metricsFile, 'utf8'));
    metrics[name] = {
      value,
      timestamp: new Date().toISOString()
    };
    fs.writeFileSync(this.metricsFile, JSON.stringify(metrics, null, 2));
  }

  async getMetric(name) {
    const metrics = JSON.parse(fs.readFileSync(this.metricsFile, 'utf8'));
    return metrics[name];
  }
}

// Usage:
// const health = new CustomHealthMetrics();
// await health.trackCustomMetric('deployment_count', 42);
```

### Neural Processing Tuning

Optimize neural pathways:

```bash
# Adjust decay rate
export DECAY_RATE=0.005  # Slower decay

# Adjust consolidation interval
export CONSOLIDATION_INTERVAL=1800  # 30 minutes

# Set pathway threshold
export PATHWAY_THRESHOLD=0.8  # Higher confidence required

# Test processing performance
npm run benchmark:processing
```

### Automation Examples

**Automated Health Monitoring**:

```bash
#!/bin/bash
# File: scripts/auto-health-monitor.sh

while true; do
  SCORE=$(npm run health:session --silent | grep "Score:" | awk '{print $2}' | cut -d'/' -f1)

  if [ "$SCORE" -lt 70 ]; then
    npm run session:close
    echo "Session closed due to health score: $SCORE"
    break
  fi

  sleep 1800  # Check every 30 minutes
done
```

**Auto-Checkpoint on Success**:

```bash
#!/bin/bash
# File: .claude/hooks/auto-checkpoint.sh

# Run after successful tests
npm test && {
  git add -A
  git commit -m "✅ Tests passing - auto checkpoint"
  git tag "auto-checkpoint-$(date +%Y%m%d-%H%M%S)"
}
```

---

## Appendix

### Environment Variables Reference

```bash
# Session Management
SLACK_BOT_TOKEN=xoxb-...           # Slack notifications
SLACK_TEAM_ID=T01234567            # Workspace ID
PLANE_API_KEY=...                  # Project management (optional)

# Health Thresholds
HEALTH_RETRY_THRESHOLD=10          # Max retry % before warning
HEALTH_CONTEXT_WARNING=80          # Context % warning level
HEALTH_CONTEXT_CRITICAL=90         # Context % critical level

# Session Settings
SESSION_MAX_DURATION=14400         # 4 hours in seconds
SESSION_CHECKPOINT_INTERVAL=1800   # 30 minutes
SESSION_AUTO_CLOSE=true            # Auto-close on critical health

# Command Registry
COMMAND_FUZZY_THRESHOLD=60         # Minimum fuzzy match score
COMMAND_MAX_RESULTS=20             # Max search results

# Neural Processing
NEURAL_PROCESSING_ENABLED=true
PATHWAY_THRESHOLD=0.7
DECAY_RATE=0.01
CONSOLIDATION_INTERVAL=3600

# SPARC Workflow
SPARC_AUTO_ENABLED=true
SPARC_MONITOR_ENABLED=true
SPARC_GITHUB_INTEGRATION=true
```

### Keyboard Shortcuts

When using tmux monitoring:

```
# tmux session: synapse-workflow

Navigation:
Ctrl+b n     - Next window
Ctrl+b p     - Previous window
Ctrl+b 0-4   - Switch to window 0-4

Windows:
0: Main      - Workflow execution
1: Swarm     - Agent monitoring
2: Memory    - Context usage
3: Metrics   - Performance data
4: Logs      - Live log tail

Copy Mode:
Ctrl+b [     - Enter copy mode
Space        - Start selection
Enter        - Copy selection
Ctrl+b ]     - Paste

Detach:
Ctrl+b d     - Detach (workflow continues)

Reattach:
tmux attach-session -t synapse-workflow
```

### File Structure Reference

```
synapse/
├── .claude/
│   ├── hooks/
│   │   ├── pre-task.sh         # Pre-execution validation
│   │   ├── post-task.sh        # State persistence
│   │   └── slack-notify.sh     # Slack integration
│   └── .notify-timestamps      # Rate limiting data
│
├── .sessions/
│   ├── health.json             # Current health state
│   ├── current-task.json       # Active task metadata
│   ├── task-*-result.json      # Task results
│   ├── task-*-summary.md       # Human-readable summaries
│   └── session-*.json          # Historical sessions
│
├── docs/
│   ├── USER_GUIDE.md          # This file
│   ├── mcp-optimization.md    # MCP coordination guide
│   ├── QUICK_REFERENCE.md     # Command quick reference
│   └── ...                    # Other documentation
│
├── scripts/
│   ├── setup-environment.sh   # Interactive setup
│   ├── health-check.sh        # Health monitoring
│   ├── session-closure-agent.js  # Session management
│   ├── command-registry.js    # Command discovery
│   └── ...                    # Other utilities
│
├── CLAUDE.md                  # Claude Code configuration
├── PROJECT_CONTEXT.md         # Session health + context
└── package.json               # 79+ npm scripts
```

---

## Support

### Getting Help

1. **Command Discovery**: `npm run help`
2. **Search Commands**: `npm run commands:search <term>`
3. **Check Health**: `npm run health`
4. **View Logs**: `tail -f logs/synapse.log`
5. **Documentation**: See `docs/` directory

### Community Resources

- **GitHub**: [Issues & Discussions](https://github.com/synapseai/synapse)
- **Documentation**: [https://docs.synapse.ai](https://docs.synapse.ai)
- **Discord**: [Community Server](https://discord.gg/synapse)

### Version History

- **1.0.0** (Oct 2025): Initial user guide release
  - Session health monitoring
  - Command registry integration
  - Hook system documentation
  - SPARC workflow patterns

---

**Built with 🧠 by the Synapse Team**

*For technical implementation details, see [README.md](../README.md)*
*For MCP optimization strategies, see [docs/mcp-optimization.md](mcp-optimization.md)*
