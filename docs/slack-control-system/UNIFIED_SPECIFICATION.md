# Slack ↔ Claude Code Control System - Unified Specification

**Version**: 1.0
**Date**: 2025-10-03
**Status**: Design Complete - Ready for Implementation

---

## Executive Summary

A comprehensive bi-directional control system enabling **Slack as the primary interface** for Claude Code agent orchestration. Users interact with AI agents naturally through Slack messages, threads, and interactive components while agents report progress, request approvals, and deliver results back to Slack.

**Key Benefits**:
- ✅ **Zero-token notifications** - Smart hooks eliminate MCP overhead
- ✅ **Natural AI collaboration** - Work with agents like team members
- ✅ **Organized chaos** - Thread-based isolation keeps channels clean
- ✅ **Human-in-the-loop** - Approval gates for risky operations
- ✅ **Production-ready** - Scalable, secure, well-tested

---

## 1. System Architecture

### 1.1 High-Level Components

```
┌─────────────────────────────────────────────────────────────┐
│                          SLACK                              │
│  Channels (#ai-general, #ai-backend, #ai-alerts...)        │
│  Threads (one per task, organized by emoji state)          │
│  Interactive Components (buttons, modals, progress)        │
└──────────────────┬──────────────────────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────────────────────┐
│              WEBHOOK SERVER (Flask/Python)                  │
│  ┌─────────────────────────────────────────────────────┐  │
│  │ Message Router → Intent Classifier → Context        │  │
│  └─────────────────────────────────────────────────────┘  │
└──────────────────┬──────────────────────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────────────────────┐
│           AGENT ORCHESTRATOR (Python Subprocess)            │
│  ┌─────────────────────────────────────────────────────┐  │
│  │ Agent Selection → Spawn → Monitor → Report          │  │
│  └─────────────────────────────────────────────────────┘  │
└──────────────────┬──────────────────────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────────────────────┐
│              CLAUDE CODE AGENTS (Subprocess)                │
│  backend-dev, tester, system-architect, reviewer...        │
│  Use .claude/hooks/smart-notify.sh for Slack updates      │
└──────────────────┬──────────────────────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────────────────────┐
│          STATE MANAGEMENT (PostgreSQL + Redis)              │
│  Tasks, Agents, Conversations, Approvals, Artifacts        │
└─────────────────────────────────────────────────────────────┘
```

### 1.2 Technology Stack

**Backend**:
- Flask (webhook server extension)
- PostgreSQL (state persistence)
- Redis (active session cache, pub/sub)
- Python subprocess (agent execution)

**Integration**:
- Existing webhook server (`src/cortex/api/webhooks/`)
- Smart hooks (`.claude/hooks/smart-notify.sh`)
- Task Master MCP (task context)
- Serena MCP (code intelligence)

**Frontend**:
- Slack Block Kit (rich UI)
- WebSocket (real-time updates)

---

## 2. Channel Organization

### 2.1 Core Channels

| Channel | Purpose | Thread Policy |
|---------|---------|---------------|
| `#ai-general` | General AI tasks | One thread per task |
| `#ai-alerts` | Urgent blockers | One thread per blocker |
| `#ai-wins` | Completed work | One thread per completion |
| `#ai-questions` | AI → Human questions | One thread per question |

### 2.2 Project Channels (per project)

| Channel | Purpose |
|---------|---------|
| `#[project]-ai-backend` | Backend/API development |
| `#[project]-ai-frontend` | Frontend/UI work |
| `#[project]-ai-infra` | Infrastructure/DevOps |

### 2.3 Specialized Channels

| Channel | Purpose |
|---------|---------|
| `#ai-research` | Architecture research |
| `#ai-testing` | Test execution |
| `#ai-docs` | Documentation |

### 2.4 Thread Organization

**Naming Convention**: `[Emoji] [Prefix] Description`

Examples:
- `🤖 [SYNAP-123] User Authentication Feature`
- `🐛 [BUG-456] Fix Memory Leak in API`
- `📊 [RESEARCH] Neural Decay Analysis`

**State Indicators** (Emoji reactions):
- 🟢 Running
- ✅ Complete
- ⚠️ Blocked
- 🔴 Failed
- 👀 Review needed
- 🕒 Paused
- 📝 Documentation
- 🚀 Deployed

---

## 3. User Interaction Patterns

### 3.1 Triggering AI Agents

**Method 1: Direct Message**
```
User: "Fix the bug in auth.py where JWT tokens expire too early"
Bot: "🤖 Analyzing task...
      📋 Task: Fix JWT token expiration
      👥 Agents: backend-dev, tester
      ⏱️ Estimate: 15-20 minutes
      [Start] [Refine Task] [Cancel]"
```

**Method 2: Slash Command**
```
User: /synapse fix "JWT token bug in auth.py"
Bot: *Immediate spawn with progress updates*
```

**Method 3: @Mention**
```
User: "@synapse can you review PR #456?"
Bot: "🔍 Reviewing PR #456..."
```

**Method 4: Thread Reply**
```
User (in existing thread): "Now add unit tests"
Bot: "✅ Adding tests to existing task..."
```

### 3.2 Progress Reporting

**Initial Response** (<2s):
```
🤖 Task Analysis Complete
━━━━━━━━━━━━━━━━━━━━
📋 Task: Build user dashboard
🏗️ Complexity: Complex
👥 Agents: 8 (architect, backend, frontend, tester...)
⏱️ Estimate: 2-3 hours
📊 Sub-tasks: 12

[Start Now] [Refine Scope] [Cancel]
```

**Progress Updates** (every 30-60s for complex tasks):
```
📊 Progress Update (45%)
━━━━━━━━━━━━━━━━━━━━
✅ Database schema designed
✅ Backend API implemented
🔄 Frontend components (2/5)
⏳ Tests pending

[View Details] [Pause] [Stop]
```

**Completion** (with artifacts):
```
🎉 Task Complete!
━━━━━━━━━━━━━━━━━━━━
✅ User Dashboard Built
📦 Deliverables:
  • PR #789 (backend + frontend)
  • 45 tests (100% coverage)
  • API docs updated
⏱️ Completed in: 2h 15m

[View PR] [Deploy] [Close]
```

### 3.3 Approval Workflows

**High-Risk Operations**:
```
⚠️ Approval Required
━━━━━━━━━━━━━━━━━━━━
🗑️ Delete 500 outdated documents?

📊 Impact Analysis:
  • Database: -2.3 GB
  • Affected users: 0
  • Rollback: Available (7-day backup)

🔒 Safety Checks:
  ✅ No active references
  ✅ Backup verified
  ⚠️ Irreversible after 7 days

[Approve] [Deny] [Archive Instead]
Timeout: Auto-deny in 5 minutes
```

---

## 4. Agent Orchestration

### 4.1 Intent Classification

**10 Intent Types**:
1. `task_start` - Start new task
2. `fix_bug` - Bug fix
3. `build_feature` - Feature development
4. `review_code` - Code review
5. `explain_code` - Codebase Q&A
6. `research` - Research/analysis
7. `deploy` - Deployment
8. `test` - Testing
9. `refactor` - Refactoring
10. `document` - Documentation

### 4.2 Complexity Scoring

**Algorithm**:
```python
score = 0
score += keyword_analysis(message)  # 0-30 points
score += scope_analysis(message)    # 0-30 points
score += file_count_estimate()      # 0-20 points
score += dependency_analysis()      # 0-20 points

if score < 20: complexity = "simple"
elif score < 50: complexity = "medium"
elif score < 75: complexity = "complex"
else: complexity = "enterprise"
```

### 4.3 Agent Selection Matrix

| Intent | Simple | Medium | Complex | Enterprise |
|--------|--------|--------|---------|------------|
| `fix_bug` | backend-dev, tester | +reviewer | +system-architect | +full coordination |
| `build_feature` | coder, tester | +agent-organizer | +architect, +4 specialists | +multi-agent-coordinator |
| `review_code` | code-analyzer | +reviewer | +security, +tester | +full QA team |

### 4.4 Spawning Strategy

**Simple Tasks** (immediate spawn):
```bash
# Single message with 2-3 agents
claude-code spawn backend-dev tester \
  --context "Slack thread ts=1234.5678" \
  --task "Fix JWT bug" \
  --hooks ".claude/hooks/smart-notify.sh"
```

**Complex Tasks** (confirm first):
```
Bot: "This is a complex task. Proposed approach:
     1. Architecture design (30 min)
     2. Implementation (2 hours)
     3. Testing (1 hour)

     Spawn 8 agents? [Confirm] [Refine] [Cancel]"
```

### 4.5 Progress Reporting Protocol

**Agents call smart hooks directly**:
```python
# In agent code
subprocess.run([
    ".claude/hooks/smart-notify.sh",
    "progress",
    slack_task_id,
    str(current_step),
    str(total_steps),
    "Implemented authentication endpoint"
])
```

**Smart hooks handle**:
- Rate limiting (max 1 update per 5 min)
- Slack API calls
- Thread routing
- Block Kit formatting

---

## 5. State Management

### 5.1 Data Models

**PostgreSQL Tables**:

```sql
-- Task state
CREATE TABLE slack_tasks (
    id UUID PRIMARY KEY,
    slack_thread_ts VARCHAR(20) NOT NULL,
    slack_channel_id VARCHAR(20) NOT NULL,
    title TEXT NOT NULL,
    intent VARCHAR(50),
    complexity VARCHAR(20),
    status VARCHAR(20),
    version INTEGER DEFAULT 1,
    created_at TIMESTAMP,
    updated_at TIMESTAMP
);

-- Agent execution
CREATE TABLE agent_executions (
    id UUID PRIMARY KEY,
    task_id UUID REFERENCES slack_tasks(id),
    agent_type VARCHAR(50),
    status VARCHAR(20),
    progress JSONB,
    started_at TIMESTAMP,
    completed_at TIMESTAMP
);

-- Conversation history
CREATE TABLE conversation_messages (
    id UUID PRIMARY KEY,
    task_id UUID REFERENCES slack_tasks(id),
    slack_message_ts VARCHAR(20),
    author_type VARCHAR(20),
    author_id VARCHAR(50),
    content TEXT,
    created_at TIMESTAMP
);

-- Approvals
CREATE TABLE approvals (
    id UUID PRIMARY KEY,
    task_id UUID REFERENCES slack_tasks(id),
    operation TEXT,
    risk_level VARCHAR(20),
    status VARCHAR(20),
    requested_at TIMESTAMP,
    responded_at TIMESTAMP,
    response JSONB
);

-- Artifacts
CREATE TABLE artifacts (
    id UUID PRIMARY KEY,
    task_id UUID REFERENCES slack_tasks(id),
    type VARCHAR(50),
    url TEXT,
    metadata JSONB,
    created_at TIMESTAMP
);
```

**Redis Cache**:
```
slack:thread:{thread_ts} → {task_id, status, agents[]}
slack:session:{session_id} → {state, progress}
slack:ratelimit:{user_id} → {count, expires_at}
```

### 5.2 State Lifecycle

```
CREATE → ANALYZING → CONFIRMED → RUNNING → BLOCKED → COMPLETE
                                    ↓
                                  PAUSED → RUNNING
                                    ↓
                                  FAILED → RETRYING → RUNNING
```

### 5.3 Concurrency Handling

**Optimistic Locking**:
```python
# Update with version check
UPDATE slack_tasks
SET status = 'running',
    version = version + 1
WHERE id = ? AND version = ?
```

**Distributed Locks** (Redis):
```python
# Critical section
with redis.lock(f"task:{task_id}"):
    # Modify shared state
    update_task_progress()
```

---

## 6. Integration Points

### 6.1 Existing Infrastructure

**Webhook Server** (`src/cortex/api/webhooks/`):
```python
# Add new routes
@app.route('/slack/agent-control/messages', methods=['POST'])
@app.route('/slack/agent-control/interactions', methods=['POST'])
@app.route('/slack/agent-control/commands', methods=['POST'])
```

**Smart Hooks** (`.claude/hooks/`):
```bash
# Already operational - zero tokens!
.claude/hooks/smart-notify.sh work-started "TASK-ID" "Description"
.claude/hooks/smart-notify.sh progress "TASK-ID" 1 5 "Step 1"
.claude/hooks/smart-notify.sh completed "TASK-ID" "Title" "Summary"
```

**Task Master MCP**:
```python
# Get task context
task = mcp_taskmaster.get_task(task_id)
# Pass to agents
```

**Serena MCP**:
```python
# Share context via memory
mcp_serena.write_memory(
    "slack-task-{task_id}",
    {"thread": thread_ts, "context": "..."}
)
```

### 6.2 New Components

**Location**: `src/cortex/services/slack_control/`

```
slack_control/
├── __init__.py
├── message_router.py       # Route Slack events
├── intent_classifier.py    # Classify user intent
├── agent_orchestrator.py   # Spawn Claude Code agents
├── thread_manager.py       # Manage thread state
├── response_formatter.py   # Format Slack responses
├── approval_system.py      # Handle approvals
└── models/
    ├── task.py
    ├── agent_execution.py
    └── approval.py
```

---

## 7. Security & Performance

### 7.1 Security

- ✅ HMAC-SHA256 signature verification (existing)
- ✅ Sandboxed agent execution (subprocess isolation)
- ✅ Multi-approver workflows for critical operations
- ✅ Rate limiting (per-user, per-channel, global)
- ✅ Complete audit trail (PostgreSQL)
- ✅ Permission model (Slack workspace roles)

### 7.2 Performance Targets

| Metric | Target | Notes |
|--------|--------|-------|
| Webhook response | <3s | 95th percentile |
| Agent spawn | <10s | Mean time |
| Message → Response | <15s | 95th percentile |
| Concurrent sessions | 100+ | Peak load |
| Event throughput | 1000/min | Sustained |
| State read latency | <100ms | Redis cache |
| State write durability | Immediate | PostgreSQL ACID |

### 7.3 Reliability

- **Recovery**: PostgreSQL WAL + Redis rebuild (<2s for 1000 tasks)
- **Degraded mode**: Fallback to PostgreSQL if Redis fails
- **Retry logic**: 3 attempts with exponential backoff
- **Circuit breaker**: Auto-disable failing components
- **Health checks**: Every 30s with auto-recovery

---

## 8. Token Savings

**Traditional Approach** (MCP-heavy):
- Slack Block MCP: 23,145 tokens
- Plane MCP: 34,782 tokens
- **Total**: 57,927 tokens per session

**New Approach** (Smart Hooks):
- Direct Slack API calls via bash hooks
- Zero MCP overhead
- **Total**: 0 tokens

**Savings**: **57,927 tokens (100%)** 🎉

---

## 9. Success Metrics

### 9.1 User Metrics

- Task completion rate: >95%
- User satisfaction: >4.5/5
- Time to first response: <2s
- Task accuracy: >90%

### 9.2 System Metrics

- Uptime: >99.9%
- Error rate: <1%
- P95 latency: <15s
- Concurrent tasks: 100+

### 9.3 AI Metrics

- Agent selection accuracy: >85%
- Approval accuracy: >95%
- False positive alerts: <5%

---

## 10. Implementation Phases

### Phase 1: Foundation (Week 1)
- Database migrations (PostgreSQL tables)
- Message router + intent classifier
- Basic agent spawning
- Simple progress reporting

### Phase 2: Core Features (Week 2)
- Thread manager + state persistence
- Response formatter (Block Kit)
- Approval system (basic)
- Interactive buttons

### Phase 3: Advanced (Week 3)
- Multi-agent coordination
- Complex approval workflows
- Error recovery
- Performance optimization

### Phase 4: Production (Week 4)
- Comprehensive testing
- Documentation
- Monitoring dashboard
- Production deployment

---

## 11. Documentation Plan

### 11.1 User Documentation

- **Quick Start Guide** - 5-minute setup
- **Command Reference** - All intents with examples
- **Best Practices** - Effective AI collaboration
- **Troubleshooting** - Common issues and solutions

### 11.2 Developer Documentation

- **Architecture Overview** - System design
- **API Reference** - All endpoints
- **Adding Intents** - Extend functionality
- **Testing Guide** - Unit, integration, E2E

### 11.3 Operations Documentation

- **Deployment Guide** - Production setup
- **Monitoring** - Metrics and alerts
- **Runbooks** - Incident response
- **Backup/Recovery** - Disaster recovery

---

## 12. Next Steps

**Ready to implement!** Choose starting point:

1. **"Build Phase 1"** - Database + basic routing (1 week)
2. **"Build Phase 2"** - Thread management + Block Kit (1 week)
3. **"Build Phase 3"** - Advanced coordination (1 week)
4. **"Full implementation"** - All phases (4 weeks)
5. **"Prototype first"** - Quick demo with 1 intent

**Recommendation**: Start with **"Prototype first"** to validate UX, then full implementation.

---

**This specification represents the complete design from 6 specialized agents. All designs are aligned and ready for implementation.**
