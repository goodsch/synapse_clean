# Slack → Claude Code Control System Architecture

**Date**: 2025-10-03
**Author**: System Architecture Designer
**Status**: Design Complete
**Project**: SLACK-ARCH

---

## Executive Summary

A bidirectional control system enabling Slack users to trigger, monitor, and interact with Claude Code agents through natural language commands and interactive UI components. The system extends the existing webhook infrastructure to enable real-time agent orchestration, progress tracking, and approval workflows.

**Key Features**:
- Natural language command interpretation
- Real-time agent spawning and monitoring
- Interactive approval workflows with buttons
- Thread-based conversation context
- Zero-token progress notifications via hooks
- Multi-agent coordination support

**Technology Stack**:
- **Webhook Server**: Flask (existing) + extensions
- **Event Queue**: Redis with priority queues
- **State Storage**: PostgreSQL + Redis cache
- **Agent Execution**: Claude Code CLI via subprocess
- **Communication**: Slack Web API + Block Kit

---

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                          Slack Workspace                            │
│  ┌──────────────┐  ┌─────────────┐  ┌──────────────────────────┐  │
│  │  Messages    │  │ Slash       │  │  Interactive Buttons/    │  │
│  │  @mentions   │  │ Commands    │  │  Modals/Dropdowns        │  │
│  └──────┬───────┘  └──────┬──────┘  └───────────┬──────────────┘  │
└─────────┼──────────────────┼──────────────────────┼─────────────────┘
          │                  │                      │
          └──────────────────┴──────────────────────┘
                             ▼
          ┌───────────────────────────────────────────────────────┐
          │          Slack Events API (Webhooks)                  │
          │      HTTPS POST with HMAC-SHA256 signature            │
          └──────────────────────┬────────────────────────────────┘
                                 ▼
┌────────────────────────────────────────────────────────────────────┐
│                    Webhook Server (Flask)                          │
│                   src/cortex/api/webhooks/                         │
│  ┌───────────────────────────────────────────────────────────┐   │
│  │  Routes (slack_routes.py)                                 │   │
│  │  • /slack/events  - Messages, mentions, reactions         │   │
│  │  • /slack/interactions - Button clicks, modal submissions │   │
│  │  • /slack/commands - Slash commands (/synapse ...)        │   │
│  └────────────────────┬──────────────────────────────────────┘   │
│                       ▼                                            │
│  ┌───────────────────────────────────────────────────────────┐   │
│  │  Signature Verification Middleware                        │   │
│  │  • HMAC-SHA256 validation                                 │   │
│  │  • Timestamp verification (5min window)                   │   │
│  │  • Reject invalid requests (401)                          │   │
│  └────────────────────┬──────────────────────────────────────┘   │
└────────────────────────┼──────────────────────────────────────────┘
                         ▼
          ┌──────────────────────────────────────┐
          │     Event Queue (Redis)              │
          │  • Priority queue (interactions)     │
          │  • FIFO for messages                 │
          │  • Retry logic (3 attempts)          │
          └──────────────┬───────────────────────┘
                         ▼
┌────────────────────────────────────────────────────────────────────┐
│              Event Processor (Async Workers)                       │
│            src/cortex/api/webhooks/event_processor.py              │
│  ┌────────────────────┬────────────────────┬──────────────────┐   │
│  │  Message Router    │  Intent Classifier │  Agent Selector  │   │
│  └──────┬─────────────┴──────┬─────────────┴──────┬───────────┘   │
│         ▼                    ▼                    ▼               │
│  ┌────────────────────────────────────────────────────────────┐   │
│  │            Claude Code Agent Orchestrator                  │   │
│  │  • Parse intent from natural language                      │   │
│  │  • Select appropriate agents (Task tool spawning)          │   │
│  │  • Build agent instructions with context                   │   │
│  │  • Manage agent lifecycle (spawn, monitor, terminate)      │   │
│  └────────────────────┬───────────────────────────────────────┘   │
└────────────────────────┼──────────────────────────────────────────┘
                         ▼
┌────────────────────────────────────────────────────────────────────┐
│                  Thread/Session Manager                            │
│               src/cortex/services/slack_control/                   │
│  ┌────────────────────────────────────────────────────────────┐   │
│  │  State Store (PostgreSQL + Redis)                          │   │
│  │  • Slack thread ID → Agent session mapping                 │   │
│  │  • Conversation context & history                          │   │
│  │  • Agent status (spawned, running, completed, failed)      │   │
│  │  • Approval workflow states                                │   │
│  └─────────────────────┬──────────────────────────────────────┘   │
└─────────────────────────┼─────────────────────────────────────────┘
                          ▼
          ┌───────────────────────────────────────┐
          │    Claude Code Agent Execution        │
          │  • Spawned via Python subprocess      │
          │  • Execute with context from Slack    │
          │  • Stream output to file/socket       │
          │  • Report progress via hooks          │
          └──────────────┬────────────────────────┘
                         ▼
          ┌───────────────────────────────────────┐
          │    Smart Hooks (Zero-token)           │
          │  .claude/hooks/smart-notify.sh        │
          │  • Post progress to Slack thread      │
          │  • Rate-limited (1/5min)              │
          │  • Auto-format Block Kit messages     │
          └──────────────┬────────────────────────┘
                         ▼
          ┌───────────────────────────────────────┐
          │   Response Formatter & Sender         │
          │  • Convert agent output → Block Kit   │
          │  • Thread replies to maintain context │
          │  • Interactive elements (buttons, etc)│
          │  • Code blocks, file uploads          │
          └──────────────┬────────────────────────┘
                         ▼
          ┌───────────────────────────────────────┐
          │   Slack Web API Client                │
          │  • chat.postMessage (thread replies)  │
          │  • chat.update (edit messages)        │
          │  • files.upload (code/logs)           │
          │  • views.open (modals)                │
          └───────────────────────────────────────┘
```

---

## Core Components

### 1. Message Router
**Location**: `src/cortex/services/slack_control/message_router.py`

Parse incoming Slack events and route to appropriate handlers.

**Key Methods**:
```python
class MessageRouter:
    async def route_event(self, event: Dict[str, Any]) -> HandlerResponse
    async def extract_context(self, event: Dict[str, Any]) -> MessageContext
    async def get_thread_history(self, thread_ts: str, channel: str) -> List[Message]
```

---

### 2. Intent Classifier
**Location**: `src/cortex/services/slack_control/intent_classifier.py`

Classify user intent from natural language and extract parameters.

**Intent Types**:
- `task_start` - "Work on SYNAP-123"
- `code_review` - "Review the authentication module"
- `debug_issue` - "Debug the failing test in test_auth.py"
- `create_feature` - "Implement user login endpoint"
- `run_tests` - "Run all integration tests"
- `explain_code` - "Explain how the pathway manager works"
- `approval_request` - Button click on approval message
- `status_query` - "What's the status of SYNAP-123?"

---

### 3. Agent Orchestrator
**Location**: `src/cortex/services/slack_control/agent_orchestrator.py`

Spawn and manage Claude Code agents based on classified intent.

**Key Responsibilities**:
- Select agent type based on intent
- Build agent instructions with Slack context
- Spawn agents via subprocess (claude-code CLI)
- Monitor agent execution
- Stream output back to Slack thread
- Handle agent failures and retries

**Example Agent Spawn**:
```python
session = await orchestrator.spawn_agent(
    agent_type="backend-dev",
    instruction="Work on SYNAP-123: Implement neural decay...",
    tools=["serena", "task-master"],
    slack_thread=context.thread_ts,
    channel=context.channel
)
```

---

### 4. Thread Manager
**Location**: `src/cortex/services/slack_control/thread_manager.py`

Manage Slack threads, agent sessions, and conversation context.

**Database Schema** (PostgreSQL):
```sql
CREATE TABLE slack_agent_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slack_thread_ts VARCHAR(50) NOT NULL,
    slack_channel_id VARCHAR(50) NOT NULL,
    agent_session_id VARCHAR(100) NOT NULL,
    agent_type VARCHAR(50) NOT NULL,
    intent VARCHAR(50) NOT NULL,
    parameters JSONB,
    status VARCHAR(20) NOT NULL,  -- spawned, running, completed, failed
    started_at TIMESTAMP NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMP,
    error_message TEXT,
    output_summary TEXT,
    created_by VARCHAR(50),
    UNIQUE(slack_thread_ts, agent_session_id)
);

CREATE TABLE slack_conversation_context (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slack_thread_ts VARCHAR(50) NOT NULL,
    message_ts VARCHAR(50) NOT NULL,
    user_id VARCHAR(50) NOT NULL,
    message_text TEXT NOT NULL,
    intent VARCHAR(50),
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE(slack_thread_ts, message_ts)
);
```

---

### 5. Response Formatter
**Location**: `src/cortex/services/slack_control/response_formatter.py`

Convert agent output to Slack Block Kit format.

**Formatting Examples**:
- **Progress**: Context block + progress bar emoji
- **Code**: Code block with syntax highlighting
- **Error**: Danger-styled section with ❌ emoji
- **Success**: Success-styled section with ✅ emoji
- **Approval**: Interactive buttons [Approve] [Deny]
- **Files**: Upload diff/log files for large outputs

---

### 6. Approval System
**Location**: `src/cortex/services/slack_control/approval_system.py`

Handle approval workflows for risky operations.

**Approval Flow**:
```
Agent needs approval
    ↓
Post interactive message with buttons
    ↓
Update state file (.claude/hooks/.approval-state/{id}.json)
    ↓
User clicks Approve/Deny button
    ↓
Webhook updates state file
    ↓
Agent polls state, reads decision
    ↓
Agent proceeds or aborts
```

**Database Schema**:
```sql
CREATE TABLE approval_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    approval_id VARCHAR(100) UNIQUE NOT NULL,
    agent_session_id UUID REFERENCES slack_agent_sessions(id),
    slack_thread_ts VARCHAR(50) NOT NULL,
    slack_message_ts VARCHAR(50),
    operation_type VARCHAR(50) NOT NULL,
    operation_details JSONB NOT NULL,
    required_approvers INT DEFAULT 1,
    status VARCHAR(20) NOT NULL,  -- pending, approved, denied, timeout
    timeout_at TIMESTAMP NOT NULL,
    decided_at TIMESTAMP,
    decided_by JSONB,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
```

---

## Data Flow Examples

### Example 1: Task Start Flow

```
User: "@synapse work on SYNAP-123"
    ↓
Slack Events API → /slack/events webhook
    ↓
Signature verification ✓
    ↓
Event queued in Redis
    ↓
Event processor dequeues event
    ↓
Message router extracts context:
  - Thread: C123.1234567890
  - User: U987 (john.doe)
  - Text: "work on SYNAP-123"
    ↓
Intent classifier:
  - Intent: task_start
  - Params: {task_id: "SYNAP-123"}
    ↓
Agent orchestrator:
  - Fetch task from Task Master
  - Build instruction with task context
  - Spawn backend-dev agent
    ↓
Thread manager creates session:
  - Session ID: sess-uuid-123
  - Thread: C123.1234567890
  - Status: spawned
    ↓
Agent execution begins:
  - Read task with Task Master MCP
  - Navigate code with Serena MCP
  - Make changes
  - Post progress via smart hooks
    ↓
Smart hook → Slack thread reply:
  "⚙️ Step 1/3 complete: Updated pathway_manager.py"
    ↓
User sees real-time progress in thread
```

### Example 2: Approval Flow

```
Agent encounters risky operation
    ↓
Agent calls: bash .claude/hooks/slack-approval.sh "ALTER TABLE..." "Add column"
    ↓
Hook generates approval ID: approval-1234567890-12345
    ↓
Hook creates state file with decision: "pending"
    ↓
Hook posts approval request to Slack thread:
  [Approve] [Deny] buttons
    ↓
User clicks [Approve]
    ↓
Slack → /slack/interactions webhook
    ↓
Event processor handles button click:
  - Extract approval_id from action.value
  - Extract user info
    ↓
Approval system updates state file:
  {decision: "approved", metadata: {user_id, user_name}}
    ↓
Approval system updates database (audit trail)
    ↓
Approval system updates Slack message:
  "✅ Approved by John Doe"
    ↓
Agent hook polls state file, detects approval
    ↓
Agent proceeds with operation
    ↓
Agent posts completion via hook
```

---

## API Contracts

### Webhook Endpoints

#### POST /slack/events
Handles Slack event subscriptions (messages, mentions).

**Request**:
```json
{
  "type": "event_callback",
  "event": {
    "type": "app_mention",
    "user": "U123456789",
    "text": "<@U0BOTID> work on SYNAP-123",
    "ts": "1234567890.123456",
    "channel": "C123456789",
    "thread_ts": "1234567890.123456"
  }
}
```

**Response**: `{"ok": true}`

#### POST /slack/interactions
Handles interactive component actions (buttons).

**Request** (form-encoded `payload`):
```json
{
  "type": "block_actions",
  "user": {"id": "U123", "name": "John Doe"},
  "actions": [{"action_id": "approve", "value": "approval-123"}],
  "container": {"channel_id": "C123", "thread_ts": "1234567890.123"}
}
```

**Response**: `{"ok": true}`

#### POST /slack/commands
Handles slash commands (/synapse ...).

**Request** (form-encoded):
```
command=/synapse
text=status SYNAP-123
user_id=U123456789
channel_id=C123456789
```

**Response**:
```json
{
  "response_type": "in_channel",
  "text": "Fetching status for SYNAP-123..."
}
```

---

## Database Schemas

### PostgreSQL Tables

**slack_agent_sessions** - Track agent sessions
```sql
CREATE TABLE slack_agent_sessions (
    id UUID PRIMARY KEY,
    slack_thread_ts VARCHAR(50) NOT NULL,
    slack_channel_id VARCHAR(50) NOT NULL,
    agent_session_id VARCHAR(100) NOT NULL,
    agent_type VARCHAR(50) NOT NULL,
    intent VARCHAR(50) NOT NULL,
    parameters JSONB,
    status VARCHAR(20) NOT NULL,
    started_at TIMESTAMP NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMP,
    error_message TEXT,
    created_by VARCHAR(50)
);
```

**slack_conversation_context** - Conversation history
```sql
CREATE TABLE slack_conversation_context (
    id UUID PRIMARY KEY,
    slack_thread_ts VARCHAR(50) NOT NULL,
    message_ts VARCHAR(50) NOT NULL,
    user_id VARCHAR(50) NOT NULL,
    message_text TEXT NOT NULL,
    intent VARCHAR(50),
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
```

**approval_requests** - Approval workflow audit trail
```sql
CREATE TABLE approval_requests (
    id UUID PRIMARY KEY,
    approval_id VARCHAR(100) UNIQUE NOT NULL,
    agent_session_id UUID REFERENCES slack_agent_sessions(id),
    slack_thread_ts VARCHAR(50) NOT NULL,
    operation_type VARCHAR(50) NOT NULL,
    operation_details JSONB NOT NULL,
    status VARCHAR(20) NOT NULL,
    timeout_at TIMESTAMP NOT NULL,
    decided_at TIMESTAMP,
    decided_by JSONB,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
```

---

## Redis Cache Structure

### Thread → Sessions Mapping
```python
redis.hset("slack:thread:1234567890.123456", {
    "channel": "C123456789",
    "active_sessions": json.dumps(["sess-1", "sess-2"]),
    "created_at": "2025-10-03T14:30:00Z",
    "user_id": "U123456789"
})
redis.expire("slack:thread:1234567890.123456", 86400)  # 24 hours
```

### Session Status
```python
redis.hset("slack:session:sess-uuid-123", {
    "status": "running",
    "thread": "1234567890.123456",
    "channel": "C123456789",
    "agent_type": "backend-dev",
    "started_at": "2025-10-03T14:30:00Z"
})
redis.expire("slack:session:sess-uuid-123", 86400)
```

### Rate Limiting
```python
redis.incr("slack:rate_limit:U123456789")
redis.expire("slack:rate_limit:U123456789", 60)  # 1 minute window

count = redis.get("slack:rate_limit:U123456789")
if count > 10:
    raise RateLimitExceeded("Max 10 requests per minute")
```

---

## Integration Points

### Existing Systems

1. **Task Master MCP** - Fetch task details, update status
2. **Serena MCP** - Code navigation, surgical edits
3. **Smart Hooks** - Zero-token Slack notifications
4. **Webhook Server** - Foundation for Slack integration
5. **Event Processor** - Async event handling
6. **Neo4j Knowledge Graph** - Optional conversation context storage

---

## Security Considerations

### 1. Request Verification
- HMAC-SHA256 signature validation (existing)
- Timestamp verification (5-minute window)
- Reject replayed requests

### 2. Agent Execution
- Isolated subprocess per agent
- Resource limits (CPU, memory, timeout)
- File system restrictions (chroot/containers)

### 3. Approval Workflows
- Multi-approver support for critical operations
- Role-based approval (manager, admin)
- Complete audit trail
- Auto-deny on timeout

### 4. Rate Limiting
- Per-user: 10 requests/minute
- Per-channel: 50 requests/minute
- Global: 1000 requests/minute

---

## Performance Targets

| Metric | Target |
|--------|--------|
| Webhook response time | <3s (95th percentile) |
| Agent spawn time | <10s (mean) |
| Message → Agent response | <15s (95th percentile) |
| Approval flow latency | <2s (mean) |
| Concurrent sessions | 100+ (peak load) |
| Event throughput | 1000/min (sustained) |

---

## Deployment Architecture

```
Load Balancer (nginx + Let's Encrypt)
    ↓
Webhook Server (Flask + Gunicorn, 4 workers)
    ↓
Event Queue (Redis Cluster, 3 nodes)
    ↓
Event Processor Workers (4 processes, systemd)
    ↓
Agent Execution Environment (Docker containers)
    ↓
State Storage (PostgreSQL + Redis)
```

---

## Testing Strategy

### Unit Tests
- Intent classifier (pattern matching, parameter extraction)
- Message router (event parsing, thread context)
- Response formatter (Block Kit generation)

### Integration Tests
- End-to-end agent spawn from Slack message
- Approval workflow (request → button click → decision)
- Multi-agent coordination

### Load Testing
- 100 concurrent Slack events
- 10,000 events/minute throughput
- Agent pool stress testing

---

## Documentation Deliverables

### User Documentation
1. **Quick Start Guide** - Slack app setup, first agent spawn
2. **Command Reference** - All supported intents with examples
3. **Troubleshooting Guide** - Common errors and solutions

### Developer Documentation
1. **Architecture Overview** - This document
2. **Adding New Intents** - Extension guide
3. **API Reference** - All internal APIs and endpoints

---

## Future Enhancements

### Phase 1 (3-6 months)
- Multi-agent workflows
- Conversation memory across sessions
- Advanced approval rules (conditional, role-based)

### Phase 2 (6-12 months)
- Voice/audio integration
- AI-powered intent classification (fine-tuned LLM)
- Analytics dashboard

---

## File Structure

```
src/cortex/
├── api/
│   └── webhooks/
│       ├── server.py              # (Existing) Flask app
│       ├── event_processor.py     # (Extend) Add agent orchestration
│       └── routes/
│           └── slack_routes.py    # (Extend) Add agent control routes
└── services/
    └── slack_control/             # (New) Slack control system
        ├── __init__.py
        ├── message_router.py      # Parse and route Slack events
        ├── intent_classifier.py   # Classify user intent
        ├── agent_orchestrator.py  # Spawn and manage agents
        ├── thread_manager.py      # Thread/session management
        ├── response_formatter.py  # Slack Block Kit formatting
        └── approval_system.py     # Approval workflows

docs/
└── slack-control/                 # (New) Documentation
    ├── architecture.md            # This document
    ├── quick-start.md
    ├── command-reference.md
    ├── troubleshooting.md
    ├── adding-intents.md
    └── api-reference.md

tests/
├── unit/
│   └── slack_control/
│       ├── test_intent_classifier.py
│       ├── test_message_router.py
│       └── test_response_formatter.py
└── integration/
    └── slack_control/
        ├── test_agent_orchestration.py
        └── test_approval_workflow.py
```

---

## ADRs (Architecture Decision Records)

### ADR-001: Use PostgreSQL + Redis for State Management
**Decision**: Use PostgreSQL for persistent state, Redis for cache.
**Rationale**: PostgreSQL provides ACID guarantees for audit trail. Redis provides fast lookups for active sessions.
**Alternatives**: MongoDB (schema flexibility) - rejected due to team familiarity with PostgreSQL.

### ADR-002: Subprocess-based Agent Execution
**Decision**: Spawn agents via Python subprocess (claude-code CLI).
**Rationale**: Simple, reliable, easy to monitor and terminate. Leverages existing CLI.
**Alternatives**: API-based execution, long-running agent pool - rejected due to complexity.

### ADR-003: File-based Approval Polling
**Decision**: Extend existing .claude/hooks/.approval-state file-based polling.
**Rationale**: Already implemented and tested. Zero infrastructure changes.
**Alternatives**: WebSocket-based real-time updates - deferred to Phase 2.

---

## Risk Mitigation

| Risk | Mitigation |
|------|------------|
| Agent crashes | Auto-restart, error logging, timeout handling |
| Slack API downtime | Queue buffering, retry logic, graceful degradation |
| Redis failure | Failover to replica, fallback to PostgreSQL |
| Malicious input | Sanitization, sandboxed execution, approval workflows |
| Rate limits | Batching, queueing, exponential backoff |

---

## Success Metrics

**MVP Launch**:
- ✅ End-to-end Slack → Agent spawn working
- ✅ Progress updates in threads
- ✅ Approval workflows functional
- ✅ 80%+ test coverage
- ✅ <15s response time
- ✅ Zero security vulnerabilities

**3 Months Post-Launch**:
- 50+ active users
- 100+ agent sessions/week
- 99.5% uptime
- 4.5/5 user satisfaction

---

## Conclusion

This architecture provides a robust, scalable foundation for Slack → Claude Code control. The design integrates seamlessly with existing Synapse infrastructure while providing a powerful new interface for human-AI collaboration.

**Key Principles**:
1. Separation of concerns (routing, orchestration, execution)
2. Async everything (non-blocking webhooks, event processing)
3. State persistence (PostgreSQL + Redis)
4. Security first (verification, sandboxing, approvals)
5. Extensibility (pluggable intents, agents, approval rules)
