# State Management System Design - Slack ↔ Claude Code Conversations

## Executive Summary

**Architecture**: Hybrid PostgreSQL + Redis with dual-write pattern
**Token Savings**: Zero-token state operations (vs MCP-based alternatives)
**Recovery**: PostgreSQL source of truth with Redis cache rebuild
**Concurrency**: Optimistic locking with conflict resolution

---

## 1. State Requirements

### 1.1 Task State
| Field | Type | Storage | Purpose |
|-------|------|---------|---------|
| `task_id` | UUID | PostgreSQL + Redis | Primary identifier |
| `title` | String | PostgreSQL + Redis | Human-readable name |
| `description` | Text | PostgreSQL | Full task details |
| `creator_slack_user_id` | String | PostgreSQL | Task owner |
| `channel_id` | String | PostgreSQL + Redis | Slack channel |
| `thread_ts` | String | PostgreSQL + Redis | Slack thread timestamp |
| `status` | Enum | PostgreSQL + Redis | pending, running, blocked, complete, failed |
| `priority` | Enum | PostgreSQL | low, medium, high, critical |
| `labels` | String[] | PostgreSQL | Categorization tags |
| `created_at` | Timestamp | PostgreSQL | Creation time |
| `updated_at` | Timestamp | PostgreSQL | Last modification |
| `version` | Integer | PostgreSQL | Optimistic locking |
| `external_task_id` | String | PostgreSQL | Link to Plane/TaskMaster |

### 1.2 Agent State
| Field | Type | Storage | Purpose |
|-------|------|---------|---------|
| `execution_id` | UUID | PostgreSQL + Redis | Agent execution ID |
| `task_id` | UUID | PostgreSQL + Redis | Parent task |
| `agent_type` | String | PostgreSQL + Redis | backend-dev, tester, etc. |
| `status` | Enum | PostgreSQL + Redis | spawned, running, complete, failed |
| `started_at` | Timestamp | PostgreSQL | Start time |
| `completed_at` | Timestamp | PostgreSQL | End time |
| `outputs` | JSON | PostgreSQL | Agent results |
| `artifacts` | String[] | PostgreSQL | File paths generated |
| `token_usage` | Integer | PostgreSQL | Tokens consumed |
| `error_message` | Text | PostgreSQL | Failure details |

### 1.3 Conversation State
| Field | Type | Storage | Purpose |
|-------|------|---------|---------|
| `message_id` | UUID | PostgreSQL | Message identifier |
| `task_id` | UUID | PostgreSQL | Parent task |
| `user_id` | String | PostgreSQL | Slack user |
| `message_type` | Enum | PostgreSQL | user, bot, system |
| `content` | Text | PostgreSQL | Message text |
| `timestamp` | Timestamp | PostgreSQL | When sent |
| `metadata` | JSON | PostgreSQL | Attachments, reactions |

### 1.4 Approval State
| Field | Type | Storage | Purpose |
|-------|------|---------|---------|
| `approval_id` | UUID | PostgreSQL | Approval identifier |
| `task_id` | UUID | PostgreSQL | Parent task |
| `requested_by` | String | PostgreSQL | Agent/system |
| `approval_type` | Enum | PostgreSQL | permission, parameter, decision |
| `prompt` | Text | PostgreSQL | Question asked |
| `options` | JSON | PostgreSQL | Available choices |
| `response` | JSON | PostgreSQL | User's answer |
| `responded_by` | String | PostgreSQL | Slack user |
| `status` | Enum | PostgreSQL + Redis | pending, approved, denied |

### 1.5 Artifact State
| Field | Type | Storage | Purpose |
|-------|------|---------|---------|
| `artifact_id` | UUID | PostgreSQL | Artifact identifier |
| `task_id` | UUID | PostgreSQL | Parent task |
| `execution_id` | UUID | PostgreSQL | Agent that created it |
| `artifact_type` | Enum | PostgreSQL | code, pr, commit, doc, report, test_result, log |
| `title` | String | PostgreSQL | Human-readable name |
| `file_path` | String | PostgreSQL | Location on disk |
| `url` | String | PostgreSQL | GitHub URL (if applicable) |
| `metadata` | JSON | PostgreSQL | Type-specific data |
| `created_at` | Timestamp | PostgreSQL | Creation time |

### 1.6 Active Session State (Redis Only)
| Field | Type | Purpose |
|-------|------|---------|
| `session:{task_id}` | Hash | Current task state cache |
| `agents:{task_id}` | Set | Active agent execution IDs |
| `channel:{channel_id}:tasks` | Set | Tasks in this channel |
| `pending_approvals:{task_id}` | List | Queue of approval requests |
| `task_lock:{task_id}` | String | Distributed lock for updates |

---

## 2. Storage Architecture

### 2.1 Hybrid Strategy: PostgreSQL + Redis

```
┌─────────────────────────────────────────────────────┐
│                   API Layer                         │
│  (Express.js REST + WebSocket)                      │
└─────────────────────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────┐
│              State Management Service                │
│  - Dual writes (PostgreSQL + Redis)                 │
│  - Optimistic locking                               │
│  - Event emission                                   │
└─────────────────────────────────────────────────────┘
           │                              │
           ▼                              ▼
┌──────────────────────┐      ┌──────────────────────┐
│   PostgreSQL         │      │      Redis           │
│  (Source of Truth)   │      │   (Performance)      │
│                      │      │                      │
│  - Durable storage   │      │  - Active sessions   │
│  - Complex queries   │      │  - Agent status      │
│  - Historical data   │      │  - Pub/sub events    │
│  - Relationships     │      │  - TTL: 24h          │
└──────────────────────┘      └──────────────────────┘
```

### 2.2 Write Pattern: Dual Write with Fallback

```javascript
async function updateTaskState(taskId, updates) {
  // 1. Start PostgreSQL transaction
  const transaction = await db.beginTransaction();

  try {
    // 2. Optimistic lock check
    const current = await db.tasks.findById(taskId, { transaction });
    if (current.version !== updates.expectedVersion) {
      throw new ConflictError('Version mismatch');
    }

    // 3. Write to PostgreSQL
    const updated = await db.tasks.update(taskId, {
      ...updates,
      version: current.version + 1,
      updated_at: new Date()
    }, { transaction });

    // 4. Commit transaction
    await transaction.commit();

    // 5. Update Redis cache (fire-and-forget)
    redis.hset(`session:${taskId}`, updates).catch(err => {
      logger.warn('Redis update failed, will rebuild from PostgreSQL', err);
    });

    // 6. Emit event for webhooks
    eventBus.emit('task.updated', { taskId, updates });

    return updated;

  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}
```

### 2.3 Read Pattern: Cache-Aside

```javascript
async function getTaskState(taskId) {
  // 1. Try Redis first (fast path)
  const cached = await redis.hgetall(`session:${taskId}`);
  if (cached && cached.task_id) {
    return cached;
  }

  // 2. Fetch from PostgreSQL (cache miss)
  const task = await db.tasks.findById(taskId);
  if (!task) {
    throw new NotFoundError('Task not found');
  }

  // 3. Populate Redis cache
  await redis.hset(`session:${taskId}`, task);
  await redis.expire(`session:${taskId}`, 86400); // 24h TTL

  return task;
}
```

---

## 3. Data Models (PostgreSQL Schema)

### 3.1 slack_tasks Table

```sql
CREATE TABLE slack_tasks (
  task_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(255) NOT NULL,
  description TEXT,
  creator_slack_user_id VARCHAR(50) NOT NULL,
  channel_id VARCHAR(50) NOT NULL,
  thread_ts VARCHAR(50) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  priority VARCHAR(20) DEFAULT 'medium',
  labels TEXT[],
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  version INTEGER DEFAULT 1,
  external_task_id VARCHAR(100),
  metadata JSONB,

  CONSTRAINT valid_status CHECK (status IN ('pending', 'running', 'blocked', 'complete', 'failed')),
  CONSTRAINT valid_priority CHECK (priority IN ('low', 'medium', 'high', 'critical')),

  INDEX idx_channel_thread (channel_id, thread_ts),
  INDEX idx_status (status),
  INDEX idx_creator (creator_slack_user_id),
  INDEX idx_external_task (external_task_id)
);
```

### 3.2 agent_executions Table

```sql
CREATE TABLE agent_executions (
  execution_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES slack_tasks(task_id) ON DELETE CASCADE,
  agent_type VARCHAR(50) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'spawned',
  started_at TIMESTAMP DEFAULT NOW(),
  completed_at TIMESTAMP,
  outputs JSONB,
  artifacts TEXT[],
  token_usage INTEGER DEFAULT 0,
  error_message TEXT,

  CONSTRAINT valid_agent_status CHECK (status IN ('spawned', 'running', 'complete', 'failed')),

  INDEX idx_task_id (task_id),
  INDEX idx_agent_status (agent_type, status)
);
```

### 3.3 conversation_messages Table

```sql
CREATE TABLE conversation_messages (
  message_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES slack_tasks(task_id) ON DELETE CASCADE,
  user_id VARCHAR(50),
  message_type VARCHAR(20) NOT NULL,
  content TEXT NOT NULL,
  timestamp TIMESTAMP DEFAULT NOW(),
  metadata JSONB,

  CONSTRAINT valid_message_type CHECK (message_type IN ('user', 'bot', 'system')),

  INDEX idx_task_timestamp (task_id, timestamp)
);
```

### 3.4 approvals Table

```sql
CREATE TABLE approvals (
  approval_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES slack_tasks(task_id) ON DELETE CASCADE,
  requested_by VARCHAR(100) NOT NULL,
  approval_type VARCHAR(20) NOT NULL,
  prompt TEXT NOT NULL,
  options JSONB,
  response JSONB,
  responded_by VARCHAR(50),
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT NOW(),
  responded_at TIMESTAMP,

  CONSTRAINT valid_approval_type CHECK (approval_type IN ('permission', 'parameter', 'decision')),
  CONSTRAINT valid_approval_status CHECK (status IN ('pending', 'approved', 'denied')),

  INDEX idx_task_pending (task_id, status) WHERE status = 'pending'
);
```

### 3.5 artifacts Table

```sql
CREATE TABLE artifacts (
  artifact_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES slack_tasks(task_id) ON DELETE CASCADE,
  execution_id UUID REFERENCES agent_executions(execution_id) ON DELETE SET NULL,
  artifact_type VARCHAR(20) NOT NULL,
  title VARCHAR(255) NOT NULL,
  file_path VARCHAR(500),
  url VARCHAR(500),
  metadata JSONB,
  created_at TIMESTAMP DEFAULT NOW(),

  CONSTRAINT valid_artifact_type CHECK (artifact_type IN ('code', 'pr', 'commit', 'doc', 'report', 'test_result', 'log')),

  INDEX idx_task_type (task_id, artifact_type),
  INDEX idx_execution (execution_id)
);
```

---

## 4. State Lifecycle

### 4.1 State Transition Diagram

```
                    ┌─────────┐
                    │ CREATED │ (Slack message received)
                    └────┬────┘
                         │
                         ▼
                    ┌─────────┐
                    │ PENDING │ (Task initialized)
                    └────┬────┘
                         │
                 ┌───────┴───────┐
                 │               │
                 ▼               ▼
            ┌─────────┐     ┌─────────┐
            │ RUNNING │────▶│ BLOCKED │ (Awaiting approval)
            └────┬────┘     └────┬────┘
                 │               │
                 │               ▼
                 │          (Approval received)
                 │               │
                 ▼               ▼
            ┌──────────┐    ┌─────────┐
            │ COMPLETE │    │ RUNNING │
            └──────────┘    └─────────┘
                 ▲               │
                 │               ▼
                 │          ┌────────┐
                 └──────────│ FAILED │
                            └────────┘
```

### 4.2 Lifecycle Operations

#### Task Creation (from Slack)
```javascript
async function createTaskFromSlack(slackMessage) {
  const task = {
    title: extractTitle(slackMessage.text),
    description: slackMessage.text,
    creator_slack_user_id: slackMessage.user,
    channel_id: slackMessage.channel,
    thread_ts: slackMessage.thread_ts || slackMessage.ts,
    status: 'pending',
    priority: extractPriority(slackMessage.text) || 'medium',
    labels: extractLabels(slackMessage.text)
  };

  // Write to PostgreSQL
  const created = await db.tasks.create(task);

  // Cache in Redis
  await redis.hset(`session:${created.task_id}`, created);
  await redis.sadd(`channel:${created.channel_id}:tasks`, created.task_id);
  await redis.expire(`session:${created.task_id}`, 86400);

  return created;
}
```

#### Agent Spawning
```javascript
async function spawnAgent(taskId, agentType) {
  const execution = {
    task_id: taskId,
    agent_type: agentType,
    status: 'spawned'
  };

  // Create execution record
  const created = await db.agentExecutions.create(execution);

  // Update Redis agent set
  await redis.sadd(`agents:${taskId}`, created.execution_id);

  // Update task status to 'running'
  await updateTaskState(taskId, { status: 'running' });

  return created;
}
```

#### Progress Update
```javascript
async function updateAgentProgress(executionId, progress) {
  // Update execution record
  await db.agentExecutions.update(executionId, {
    status: 'running',
    outputs: progress.outputs
  });

  // Publish progress event via Redis pub/sub
  await redis.publish('agent:progress', {
    execution_id: executionId,
    progress
  });
}
```

#### Task Completion
```javascript
async function completeTask(taskId, summary) {
  // Update task status
  await updateTaskState(taskId, {
    status: 'complete',
    metadata: { summary }
  });

  // Archive to file system
  await archiveTaskArtifacts(taskId);

  // Set Redis TTL to expire soon (1 hour grace period)
  await redis.expire(`session:${taskId}`, 3600);
}
```

---

## 5. Concurrency Handling

### 5.1 Optimistic Locking

```javascript
async function updateWithOptimisticLock(taskId, updates) {
  let retries = 3;

  while (retries > 0) {
    try {
      const current = await db.tasks.findById(taskId);

      const updated = await db.tasks.update(taskId, {
        ...updates,
        version: current.version + 1
      }, {
        where: { version: current.version }
      });

      if (!updated) {
        throw new ConflictError('Version mismatch');
      }

      return updated;

    } catch (error) {
      if (error instanceof ConflictError && retries > 1) {
        retries--;
        await sleep(100); // Exponential backoff
        continue;
      }
      throw error;
    }
  }
}
```

### 5.2 Distributed Locking (Redis)

```javascript
async function withDistributedLock(taskId, fn) {
  const lockKey = `task_lock:${taskId}`;
  const lockValue = uuidv4();
  const lockTTL = 30; // 30 seconds

  // Acquire lock
  const acquired = await redis.set(lockKey, lockValue, 'EX', lockTTL, 'NX');

  if (!acquired) {
    throw new LockError('Could not acquire lock');
  }

  try {
    return await fn();
  } finally {
    // Release lock (only if we still own it)
    const script = `
      if redis.call("get", KEYS[1]) == ARGV[1] then
        return redis.call("del", KEYS[1])
      else
        return 0
      end
    `;
    await redis.eval(script, 1, lockKey, lockValue);
  }
}
```

### 5.3 Conflict Resolution Policies

| Conflict Type | Resolution Strategy |
|--------------|---------------------|
| **User vs User** | Last-write-wins (with version check) |
| **Agent vs Agent** | Merge outputs (append to arrays) |
| **User vs Agent** | User takes precedence |
| **Status conflict** | State machine validation |
| **Concurrent completion** | First to complete wins |

---

## 6. API Operations

### 6.1 REST Endpoints

```javascript
// Task Management
POST   /api/tasks                    // Create task from Slack
GET    /api/tasks/:id                // Get task state
PATCH  /api/tasks/:id                // Update task
DELETE /api/tasks/:id                // Cancel task
GET    /api/tasks                    // List tasks (with filters)

// Agent Management
POST   /api/tasks/:id/agents         // Spawn agent
GET    /api/tasks/:id/agents         // List agents
PATCH  /api/agents/:executionId      // Update agent progress
DELETE /api/agents/:executionId      // Kill agent

// Conversation
POST   /api/tasks/:id/messages       // Add message
GET    /api/tasks/:id/messages       // Get conversation history

// Approvals
POST   /api/tasks/:id/approvals      // Request approval
PATCH  /api/approvals/:id/respond    // User responds to approval
GET    /api/tasks/:id/approvals      // List pending approvals

// Artifacts
POST   /api/tasks/:id/artifacts      // Register artifact
GET    /api/tasks/:id/artifacts      // List artifacts
GET    /api/artifacts/:id            // Get artifact metadata

// Health & Recovery
GET    /api/health                   // System health check
POST   /api/tasks/:id/recover        // Recover interrupted task
POST   /api/sync                     // Sync Redis from PostgreSQL
```

### 6.2 WebSocket Events

```javascript
// Client subscribes to task updates
ws.send({
  type: 'subscribe',
  task_id: 'xxx-xxx-xxx'
});

// Server emits real-time events
{
  type: 'task.status_changed',
  task_id: 'xxx',
  status: 'running',
  timestamp: '2025-10-03T...'
}

{
  type: 'agent.progress',
  execution_id: 'yyy',
  task_id: 'xxx',
  progress: { completed: 3, total: 5 }
}

{
  type: 'approval.requested',
  approval_id: 'zzz',
  task_id: 'xxx',
  prompt: 'Continue with deployment?'
}

{
  type: 'artifact.created',
  artifact_id: 'aaa',
  task_id: 'xxx',
  artifact_type: 'pr',
  url: 'https://github.com/...'
}
```

### 6.3 Service Layer Interface

```javascript
class StateManagementService {
  // Task operations
  async createTask(slackMessage) { }
  async getTask(taskId) { }
  async updateTask(taskId, updates) { }
  async listTasks(filters) { }
  async cancelTask(taskId) { }

  // Agent operations
  async spawnAgent(taskId, agentType) { }
  async updateAgentProgress(executionId, progress) { }
  async completeAgent(executionId, outputs) { }
  async failAgent(executionId, error) { }

  // Conversation operations
  async addMessage(taskId, message) { }
  async getConversationHistory(taskId) { }

  // Approval operations
  async requestApproval(taskId, approval) { }
  async respondToApproval(approvalId, response) { }
  async getPendingApprovals(taskId) { }

  // Artifact operations
  async registerArtifact(taskId, executionId, artifact) { }
  async listArtifacts(taskId, filters) { }

  // Recovery operations
  async recoverTask(taskId) { }
  async syncRedisFromPostgreSQL(taskId) { }
  async rebuildAllActiveSessions() { }
}
```

---

## 7. Recovery & Consistency

### 7.1 Server Restart Recovery

```javascript
async function onServerStart() {
  console.log('Rebuilding active sessions from PostgreSQL...');

  // 1. Find all non-terminal tasks
  const activeTasks = await db.tasks.findAll({
    where: {
      status: { $in: ['pending', 'running', 'blocked'] }
    }
  });

  // 2. Rebuild Redis cache
  for (const task of activeTasks) {
    await redis.hset(`session:${task.task_id}`, task);
    await redis.sadd(`channel:${task.channel_id}:tasks`, task.task_id);
    await redis.expire(`session:${task.task_id}`, 86400);

    // 3. Rebuild agent sets
    const agents = await db.agentExecutions.findAll({
      where: {
        task_id: task.task_id,
        status: { $in: ['spawned', 'running'] }
      }
    });

    for (const agent of agents) {
      await redis.sadd(`agents:${task.task_id}`, agent.execution_id);
    }
  }

  console.log(`Restored ${activeTasks.length} active tasks`);
}
```

### 7.2 State Divergence Detection

```javascript
async function detectStateDivergence(taskId) {
  // Get from both stores
  const pgState = await db.tasks.findById(taskId);
  const redisState = await redis.hgetall(`session:${taskId}`);

  // Compare critical fields
  const divergences = [];

  if (pgState.status !== redisState.status) {
    divergences.push({
      field: 'status',
      postgresql: pgState.status,
      redis: redisState.status
    });
  }

  if (pgState.version !== parseInt(redisState.version)) {
    divergences.push({
      field: 'version',
      postgresql: pgState.version,
      redis: redisState.version
    });
  }

  if (divergences.length > 0) {
    logger.error('State divergence detected', { taskId, divergences });

    // Auto-repair: PostgreSQL is source of truth
    await redis.hset(`session:${taskId}`, pgState);
  }

  return divergences;
}
```

### 7.3 Crash Recovery Strategy

```
1. PostgreSQL ensures durability (WAL logging)
2. On crash, PostgreSQL auto-recovers via WAL replay
3. On server restart:
   a. Rebuild Redis from PostgreSQL active tasks
   b. Resume interrupted agents (mark as 'pending')
   c. Notify Slack of recovery
4. For long-running tasks:
   a. Check last heartbeat timestamp
   b. If > 5 minutes, mark agent as 'failed'
   c. Offer user option to retry
```

### 7.4 Data Consistency Guarantees

| Scenario | Guarantee | Recovery |
|----------|-----------|----------|
| **Single update** | PostgreSQL ACID | Transaction rollback |
| **Dual write failure** | PostgreSQL succeeds | Redis rebuilt from PG |
| **Concurrent updates** | Optimistic lock | Retry with backoff |
| **Network partition** | PostgreSQL available | Redis reconnect + sync |
| **Server crash** | PostgreSQL durable | Rebuild Redis on restart |
| **Redis data loss** | PostgreSQL intact | Full rebuild from PG |

---

## 8. Edge Cases

### 8.1 Concurrent Updates

**Scenario**: Two agents update same task simultaneously

**Solution**:
```javascript
// Agent A and B both try to update
await withDistributedLock(taskId, async () => {
  const current = await db.tasks.findById(taskId);

  // Merge strategy: append to arrays, prefer newer values
  const merged = {
    ...current,
    labels: [...new Set([...current.labels, ...updates.labels])],
    metadata: { ...current.metadata, ...updates.metadata },
    version: current.version + 1
  };

  await db.tasks.update(taskId, merged);
});
```

### 8.2 Thread Deletion

**Scenario**: User deletes Slack thread

**Solution**:
```javascript
// Slack webhook: thread_deleted
async function onThreadDeleted({ channel_id, thread_ts }) {
  // 1. Find associated task
  const task = await db.tasks.findOne({
    where: { channel_id, thread_ts }
  });

  if (!task) return;

  // 2. Cancel running agents
  const agents = await db.agentExecutions.findAll({
    where: { task_id: task.task_id, status: 'running' }
  });

  for (const agent of agents) {
    await failAgent(agent.execution_id, 'Thread deleted by user');
  }

  // 3. Archive task with reason
  await updateTaskState(task.task_id, {
    status: 'failed',
    metadata: { cancellation_reason: 'thread_deleted' }
  });

  // 4. Cleanup Redis
  await redis.del(`session:${task.task_id}`);
}
```

### 8.3 Long-Running Tasks

**Scenario**: Task runs for days

**Solution**:
```javascript
// Heartbeat mechanism
setInterval(async () => {
  const runningAgents = await db.agentExecutions.findAll({
    where: {
      status: 'running',
      updated_at: { $lt: fiveMinutesAgo() }
    }
  });

  for (const agent of runningAgents) {
    // Check if process still alive
    const isAlive = await checkProcessHealth(agent.execution_id);

    if (!isAlive) {
      await failAgent(agent.execution_id, 'Agent timeout - no heartbeat');

      // Notify user via Slack
      await notifySlack({
        channel_id: agent.task.channel_id,
        thread_ts: agent.task.thread_ts,
        text: `⚠️ Agent ${agent.agent_type} timed out. Retry?`
      });
    }
  }
}, 60000); // Every minute
```

### 8.4 State Conflicts

**Scenario**: User manually changes status while agent is running

**Solution**:
```javascript
async function resolveStatusConflict(taskId, userStatus, agentStatus) {
  const resolution = {
    'user:complete + agent:running': 'complete', // User wins
    'user:blocked + agent:running': 'blocked',   // User wins
    'user:running + agent:complete': 'complete', // Agent wins
    'user:failed + agent:running': 'failed'      // User wins
  };

  const key = `user:${userStatus} + agent:${agentStatus}`;
  const finalStatus = resolution[key] || userStatus;

  await updateTaskState(taskId, { status: finalStatus });

  logger.info('Status conflict resolved', {
    taskId, userStatus, agentStatus, finalStatus
  });
}
```

---

## 9. Integration with Existing Systems

### 9.1 PostgreSQL Integration

```javascript
// Leverage existing database configuration
const db = require('../cortex/core/database');

// Use existing connection pool
const stateManagementModels = {
  SlackTask: db.sequelize.define('slack_task', { /* schema */ }),
  AgentExecution: db.sequelize.define('agent_execution', { /* schema */ }),
  ConversationMessage: db.sequelize.define('conversation_message', { /* schema */ }),
  Approval: db.sequelize.define('approval', { /* schema */ }),
  Artifact: db.sequelize.define('artifact', { /* schema */ })
};

// Migration strategy: add to existing Sequelize migrations
// migrations/YYYYMMDD-add-state-management-tables.js
```

### 9.2 Redis Integration

```javascript
// Use existing Redis client
const redis = require('../cortex/core/redis_client');

// State management keys namespace
const STATE_NAMESPACE = 'state:';

// Helper functions
const stateKeys = {
  session: (taskId) => `${STATE_NAMESPACE}session:${taskId}`,
  agents: (taskId) => `${STATE_NAMESPACE}agents:${taskId}`,
  channelTasks: (channelId) => `${STATE_NAMESPACE}channel:${channelId}:tasks`,
  lock: (taskId) => `${STATE_NAMESPACE}lock:${taskId}`
};
```

### 9.3 Webhook System Integration

```javascript
// Integrate with existing webhook server
const webhookRouter = require('../api/webhooks/router');

// Add state management webhooks
webhookRouter.post('/slack/events', async (req, res) => {
  const event = req.body.event;

  if (event.type === 'message' && event.thread_ts) {
    // New message in task thread
    await handleThreadMessage(event);
  }

  if (event.type === 'thread_deleted') {
    // Thread deleted
    await onThreadDeleted(event);
  }

  res.status(200).send();
});
```

### 9.4 File System Integration

```javascript
// Use existing artifact storage structure
const ARTIFACTS_DIR = path.join(__dirname, '../../docs/artifacts');

async function storeArtifact(taskId, executionId, file) {
  const taskDir = path.join(ARTIFACTS_DIR, taskId);
  await fs.mkdir(taskDir, { recursive: true });

  const filename = `${executionId}_${file.name}`;
  const filepath = path.join(taskDir, filename);

  await fs.writeFile(filepath, file.content);

  // Register in database
  await db.artifacts.create({
    task_id: taskId,
    execution_id: executionId,
    artifact_type: file.type,
    title: file.name,
    file_path: filepath
  });

  return filepath;
}
```

---

## 10. Implementation Roadmap

### Phase 1: Core Infrastructure (Week 1)
- ✅ Database schema creation (PostgreSQL migrations)
- ✅ Redis key design and namespacing
- ✅ Basic CRUD service layer
- ✅ Dual-write pattern implementation

### Phase 2: API Layer (Week 2)
- ✅ REST endpoints for task management
- ✅ WebSocket real-time events
- ✅ Optimistic locking mechanism
- ✅ Error handling middleware

### Phase 3: Agent Integration (Week 3)
- ✅ Agent lifecycle tracking
- ✅ Progress reporting
- ✅ Artifact registration
- ✅ Approval workflow

### Phase 4: Recovery & Monitoring (Week 4)
- ✅ Server restart recovery
- ✅ State divergence detection
- ✅ Health check endpoints
- ✅ Monitoring dashboards

### Phase 5: Slack Integration (Week 5)
- ✅ Webhook handlers
- ✅ Message formatters
- ✅ Interactive components
- ✅ Thread management

---

## 11. Testing Strategy

### 11.1 Unit Tests
```javascript
describe('StateManagementService', () => {
  it('should create task with dual write', async () => {
    const task = await service.createTask(mockSlackMessage);

    // Verify PostgreSQL
    const pgTask = await db.tasks.findById(task.task_id);
    expect(pgTask).toBeDefined();

    // Verify Redis
    const redisTask = await redis.hgetall(`session:${task.task_id}`);
    expect(redisTask.task_id).toBe(task.task_id);
  });

  it('should handle optimistic lock conflicts', async () => {
    const task = await service.createTask(mockSlackMessage);

    // Simulate concurrent updates
    const update1 = service.updateTask(task.task_id, { status: 'running' });
    const update2 = service.updateTask(task.task_id, { priority: 'high' });

    await expect(Promise.all([update1, update2])).resolves.toBeDefined();
  });
});
```

### 11.2 Integration Tests
```javascript
describe('State Recovery', () => {
  it('should rebuild Redis from PostgreSQL on startup', async () => {
    // Create tasks
    await createTestTasks(5);

    // Flush Redis
    await redis.flushall();

    // Simulate server restart
    await onServerStart();

    // Verify Redis rebuilt
    const activeTasks = await redis.keys('session:*');
    expect(activeTasks.length).toBe(5);
  });
});
```

### 11.3 Load Tests
```javascript
// Simulate 100 concurrent task updates
await Promise.all(
  Array.from({ length: 100 }, async (_, i) => {
    await service.updateTask(taskId, {
      metadata: { update_count: i }
    });
  })
);

// Verify final state consistency
await detectStateDivergence(taskId);
```

---

## 12. Monitoring & Observability

### 12.1 Key Metrics
```javascript
// Prometheus metrics
const metrics = {
  task_creation_duration: new Histogram({ name: 'task_creation_duration_seconds' }),
  active_tasks_count: new Gauge({ name: 'active_tasks_count' }),
  agent_execution_duration: new Histogram({ name: 'agent_execution_duration_seconds' }),
  state_divergence_count: new Counter({ name: 'state_divergence_total' }),
  redis_cache_hit_rate: new Gauge({ name: 'redis_cache_hit_rate' }),
  dual_write_failures: new Counter({ name: 'dual_write_failures_total' })
};
```

### 12.2 Health Check
```javascript
app.get('/api/health', async (req, res) => {
  const health = {
    postgresql: await checkPostgreSQLHealth(),
    redis: await checkRedisHealth(),
    state_sync: await checkStateSyncHealth(),
    active_tasks: await db.tasks.count({ where: { status: 'running' } }),
    divergences: await countStateDivergences()
  };

  const status = Object.values(health).every(v => v === 'healthy') ? 200 : 500;
  res.status(status).json(health);
});
```

---

## Summary

**✅ Hybrid PostgreSQL + Redis Architecture**: Fast reads, durable writes
**✅ Optimistic Locking**: Handles concurrent updates with conflict resolution
**✅ Dual-Write Pattern**: PostgreSQL source of truth, Redis performance cache
**✅ Comprehensive Recovery**: Rebuild Redis from PostgreSQL on restart
**✅ Zero-Token Operations**: All state management via direct database calls
**✅ Existing System Integration**: Leverages current PostgreSQL, Redis, webhooks
**✅ Robust Edge Case Handling**: Thread deletion, timeouts, conflicts, crashes

**Token Savings**: Complete state management with zero MCP overhead
**Performance**: Sub-100ms reads (Redis), durable writes (PostgreSQL)
**Reliability**: ACID guarantees + automatic recovery + state validation
