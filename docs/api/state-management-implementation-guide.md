# State Management Implementation Guide

## Quick Start

This guide provides step-by-step instructions for implementing the state management system designed in `state-management-design.md`.

---

## 1. Database Setup

### Step 1.1: Create Migration

```bash
# Create migration file
npx sequelize-cli migration:generate --name add-state-management-tables
```

### Step 1.2: Migration Content

```javascript
// migrations/YYYYMMDD-add-state-management-tables.js
'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    // slack_tasks table
    await queryInterface.createTable('slack_tasks', {
      task_id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true
      },
      title: {
        type: Sequelize.STRING(255),
        allowNull: false
      },
      description: Sequelize.TEXT,
      creator_slack_user_id: {
        type: Sequelize.STRING(50),
        allowNull: false
      },
      channel_id: {
        type: Sequelize.STRING(50),
        allowNull: false
      },
      thread_ts: {
        type: Sequelize.STRING(50),
        allowNull: false
      },
      status: {
        type: Sequelize.STRING(20),
        allowNull: false,
        defaultValue: 'pending'
      },
      priority: {
        type: Sequelize.STRING(20),
        defaultValue: 'medium'
      },
      labels: {
        type: Sequelize.ARRAY(Sequelize.TEXT),
        defaultValue: []
      },
      created_at: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.NOW
      },
      updated_at: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.NOW
      },
      version: {
        type: Sequelize.INTEGER,
        defaultValue: 1
      },
      external_task_id: Sequelize.STRING(100),
      metadata: Sequelize.JSONB
    });

    // Indexes for slack_tasks
    await queryInterface.addIndex('slack_tasks', ['channel_id', 'thread_ts']);
    await queryInterface.addIndex('slack_tasks', ['status']);
    await queryInterface.addIndex('slack_tasks', ['creator_slack_user_id']);
    await queryInterface.addIndex('slack_tasks', ['external_task_id']);

    // agent_executions table
    await queryInterface.createTable('agent_executions', {
      execution_id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true
      },
      task_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'slack_tasks',
          key: 'task_id'
        },
        onDelete: 'CASCADE'
      },
      agent_type: {
        type: Sequelize.STRING(50),
        allowNull: false
      },
      status: {
        type: Sequelize.STRING(20),
        allowNull: false,
        defaultValue: 'spawned'
      },
      started_at: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.NOW
      },
      completed_at: Sequelize.DATE,
      outputs: Sequelize.JSONB,
      artifacts: {
        type: Sequelize.ARRAY(Sequelize.TEXT),
        defaultValue: []
      },
      token_usage: {
        type: Sequelize.INTEGER,
        defaultValue: 0
      },
      error_message: Sequelize.TEXT
    });

    await queryInterface.addIndex('agent_executions', ['task_id']);
    await queryInterface.addIndex('agent_executions', ['agent_type', 'status']);

    // conversation_messages table
    await queryInterface.createTable('conversation_messages', {
      message_id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true
      },
      task_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'slack_tasks',
          key: 'task_id'
        },
        onDelete: 'CASCADE'
      },
      user_id: Sequelize.STRING(50),
      message_type: {
        type: Sequelize.STRING(20),
        allowNull: false
      },
      content: {
        type: Sequelize.TEXT,
        allowNull: false
      },
      timestamp: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.NOW
      },
      metadata: Sequelize.JSONB
    });

    await queryInterface.addIndex('conversation_messages', ['task_id', 'timestamp']);

    // approvals table
    await queryInterface.createTable('approvals', {
      approval_id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true
      },
      task_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'slack_tasks',
          key: 'task_id'
        },
        onDelete: 'CASCADE'
      },
      requested_by: {
        type: Sequelize.STRING(100),
        allowNull: false
      },
      approval_type: {
        type: Sequelize.STRING(20),
        allowNull: false
      },
      prompt: {
        type: Sequelize.TEXT,
        allowNull: false
      },
      options: Sequelize.JSONB,
      response: Sequelize.JSONB,
      responded_by: Sequelize.STRING(50),
      status: {
        type: Sequelize.STRING(20),
        allowNull: false,
        defaultValue: 'pending'
      },
      created_at: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.NOW
      },
      responded_at: Sequelize.DATE
    });

    await queryInterface.addIndex('approvals', ['task_id', 'status']);

    // artifacts table
    await queryInterface.createTable('artifacts', {
      artifact_id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true
      },
      task_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'slack_tasks',
          key: 'task_id'
        },
        onDelete: 'CASCADE'
      },
      execution_id: {
        type: Sequelize.UUID,
        references: {
          model: 'agent_executions',
          key: 'execution_id'
        },
        onDelete: 'SET NULL'
      },
      artifact_type: {
        type: Sequelize.STRING(20),
        allowNull: false
      },
      title: {
        type: Sequelize.STRING(255),
        allowNull: false
      },
      file_path: Sequelize.STRING(500),
      url: Sequelize.STRING(500),
      metadata: Sequelize.JSONB,
      created_at: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.NOW
      }
    });

    await queryInterface.addIndex('artifacts', ['task_id', 'artifact_type']);
    await queryInterface.addIndex('artifacts', ['execution_id']);
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable('artifacts');
    await queryInterface.dropTable('approvals');
    await queryInterface.dropTable('conversation_messages');
    await queryInterface.dropTable('agent_executions');
    await queryInterface.dropTable('slack_tasks');
  }
};
```

### Step 1.3: Run Migration

```bash
npx sequelize-cli db:migrate
```

---

## 2. Model Definitions

### Step 2.1: Create Models Directory

```bash
mkdir -p src/cortex/models/state
```

### Step 2.2: SlackTask Model

```javascript
// src/cortex/models/state/SlackTask.js
const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const SlackTask = sequelize.define('SlackTask', {
    task_id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    title: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    description: DataTypes.TEXT,
    creator_slack_user_id: {
      type: DataTypes.STRING(50),
      allowNull: false
    },
    channel_id: {
      type: DataTypes.STRING(50),
      allowNull: false
    },
    thread_ts: {
      type: DataTypes.STRING(50),
      allowNull: false
    },
    status: {
      type: DataTypes.ENUM('pending', 'running', 'blocked', 'complete', 'failed'),
      defaultValue: 'pending'
    },
    priority: {
      type: DataTypes.ENUM('low', 'medium', 'high', 'critical'),
      defaultValue: 'medium'
    },
    labels: {
      type: DataTypes.ARRAY(DataTypes.TEXT),
      defaultValue: []
    },
    version: {
      type: DataTypes.INTEGER,
      defaultValue: 1
    },
    external_task_id: DataTypes.STRING(100),
    metadata: DataTypes.JSONB
  }, {
    tableName: 'slack_tasks',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  });

  SlackTask.associate = (models) => {
    SlackTask.hasMany(models.AgentExecution, {
      foreignKey: 'task_id',
      as: 'agents'
    });
    SlackTask.hasMany(models.ConversationMessage, {
      foreignKey: 'task_id',
      as: 'messages'
    });
    SlackTask.hasMany(models.Approval, {
      foreignKey: 'task_id',
      as: 'approvals'
    });
    SlackTask.hasMany(models.Artifact, {
      foreignKey: 'task_id',
      as: 'artifacts'
    });
  };

  return SlackTask;
};
```

### Step 2.3: Other Models (Similar Pattern)

```javascript
// src/cortex/models/state/AgentExecution.js
// src/cortex/models/state/ConversationMessage.js
// src/cortex/models/state/Approval.js
// src/cortex/models/state/Artifact.js
```

### Step 2.4: Index File

```javascript
// src/cortex/models/state/index.js
const fs = require('fs');
const path = require('path');
const Sequelize = require('sequelize');
const config = require('../../../config/database');

const sequelize = new Sequelize(config);
const db = {};

fs.readdirSync(__dirname)
  .filter(file => file !== 'index.js' && file.endsWith('.js'))
  .forEach(file => {
    const model = require(path.join(__dirname, file))(sequelize, Sequelize.DataTypes);
    db[model.name] = model;
  });

Object.keys(db).forEach(modelName => {
  if (db[modelName].associate) {
    db[modelName].associate(db);
  }
});

db.sequelize = sequelize;
db.Sequelize = Sequelize;

module.exports = db;
```

---

## 3. State Management Service

### Step 3.1: Create Service File

```javascript
// src/cortex/services/state_management_service.js
const { SlackTask, AgentExecution, ConversationMessage, Approval, Artifact } = require('../models/state');
const redis = require('../core/redis_client');
const { v4: uuidv4 } = require('uuid');
const EventEmitter = require('events');

class StateManagementService extends EventEmitter {
  constructor() {
    super();
    this.STATE_NAMESPACE = 'state:';
  }

  // Redis key helpers
  sessionKey(taskId) { return `${this.STATE_NAMESPACE}session:${taskId}`; }
  agentsKey(taskId) { return `${this.STATE_NAMESPACE}agents:${taskId}`; }
  channelKey(channelId) { return `${this.STATE_NAMESPACE}channel:${channelId}:tasks`; }
  lockKey(taskId) { return `${this.STATE_NAMESPACE}lock:${taskId}`; }

  // Task operations
  async createTask(slackMessage) {
    const task = await SlackTask.create({
      title: this.extractTitle(slackMessage.text),
      description: slackMessage.text,
      creator_slack_user_id: slackMessage.user,
      channel_id: slackMessage.channel,
      thread_ts: slackMessage.thread_ts || slackMessage.ts,
      priority: this.extractPriority(slackMessage.text),
      labels: this.extractLabels(slackMessage.text)
    });

    // Cache in Redis
    await redis.hset(this.sessionKey(task.task_id), task.toJSON());
    await redis.sadd(this.channelKey(task.channel_id), task.task_id);
    await redis.expire(this.sessionKey(task.task_id), 86400); // 24h

    this.emit('task.created', task);
    return task;
  }

  async getTask(taskId) {
    // Try Redis first
    const cached = await redis.hgetall(this.sessionKey(taskId));
    if (cached && cached.task_id) {
      return cached;
    }

    // Fallback to PostgreSQL
    const task = await SlackTask.findByPk(taskId);
    if (!task) {
      throw new Error('Task not found');
    }

    // Populate cache
    await redis.hset(this.sessionKey(taskId), task.toJSON());
    await redis.expire(this.sessionKey(taskId), 86400);

    return task;
  }

  async updateTask(taskId, updates, expectedVersion = null) {
    return await this.withOptimisticLock(taskId, async (current) => {
      if (expectedVersion !== null && current.version !== expectedVersion) {
        throw new Error('Version mismatch');
      }

      const updated = await current.update({
        ...updates,
        version: current.version + 1
      });

      // Update Redis (fire-and-forget)
      redis.hset(this.sessionKey(taskId), updated.toJSON()).catch(err => {
        console.warn('Redis update failed:', err);
      });

      this.emit('task.updated', updated);
      return updated;
    });
  }

  // Agent operations
  async spawnAgent(taskId, agentType) {
    const execution = await AgentExecution.create({
      task_id: taskId,
      agent_type: agentType,
      status: 'spawned'
    });

    await redis.sadd(this.agentsKey(taskId), execution.execution_id);
    await this.updateTask(taskId, { status: 'running' });

    this.emit('agent.spawned', execution);
    return execution;
  }

  async updateAgentProgress(executionId, progress) {
    const execution = await AgentExecution.findByPk(executionId);
    if (!execution) {
      throw new Error('Execution not found');
    }

    await execution.update({
      status: 'running',
      outputs: { ...execution.outputs, ...progress.outputs }
    });

    // Publish progress via Redis pub/sub
    await redis.publish('agent:progress', JSON.stringify({
      execution_id: executionId,
      progress
    }));

    this.emit('agent.progress', { executionId, progress });
  }

  async completeAgent(executionId, outputs) {
    const execution = await AgentExecution.findByPk(executionId);
    if (!execution) {
      throw new Error('Execution not found');
    }

    await execution.update({
      status: 'complete',
      completed_at: new Date(),
      outputs
    });

    await redis.srem(this.agentsKey(execution.task_id), executionId);

    this.emit('agent.completed', execution);
    return execution;
  }

  // Approval operations
  async requestApproval(taskId, approval) {
    const created = await Approval.create({
      task_id: taskId,
      ...approval,
      status: 'pending'
    });

    await this.updateTask(taskId, { status: 'blocked' });

    this.emit('approval.requested', created);
    return created;
  }

  async respondToApproval(approvalId, response) {
    const approval = await Approval.findByPk(approvalId);
    if (!approval) {
      throw new Error('Approval not found');
    }

    await approval.update({
      response,
      responded_by: response.user_id,
      responded_at: new Date(),
      status: response.approved ? 'approved' : 'denied'
    });

    await this.updateTask(approval.task_id, { status: 'running' });

    this.emit('approval.responded', approval);
    return approval;
  }

  // Artifact operations
  async registerArtifact(taskId, executionId, artifact) {
    const created = await Artifact.create({
      task_id: taskId,
      execution_id: executionId,
      ...artifact
    });

    this.emit('artifact.created', created);
    return created;
  }

  // Utility methods
  async withOptimisticLock(taskId, fn) {
    let retries = 3;
    while (retries > 0) {
      try {
        const task = await SlackTask.findByPk(taskId);
        if (!task) {
          throw new Error('Task not found');
        }
        return await fn(task);
      } catch (error) {
        if (error.message === 'Version mismatch' && retries > 1) {
          retries--;
          await new Promise(resolve => setTimeout(resolve, 100));
          continue;
        }
        throw error;
      }
    }
  }

  async withDistributedLock(taskId, fn) {
    const lockValue = uuidv4();
    const lockKey = this.lockKey(taskId);
    const acquired = await redis.set(lockKey, lockValue, 'EX', 30, 'NX');

    if (!acquired) {
      throw new Error('Could not acquire lock');
    }

    try {
      return await fn();
    } finally {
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

  // Recovery
  async rebuildActiveSessions() {
    const activeTasks = await SlackTask.findAll({
      where: {
        status: ['pending', 'running', 'blocked']
      }
    });

    for (const task of activeTasks) {
      await redis.hset(this.sessionKey(task.task_id), task.toJSON());
      await redis.sadd(this.channelKey(task.channel_id), task.task_id);
      await redis.expire(this.sessionKey(task.task_id), 86400);

      const agents = await AgentExecution.findAll({
        where: {
          task_id: task.task_id,
          status: ['spawned', 'running']
        }
      });

      for (const agent of agents) {
        await redis.sadd(this.agentsKey(task.task_id), agent.execution_id);
      }
    }

    console.log(`Restored ${activeTasks.length} active tasks`);
  }

  // Helpers
  extractTitle(text) {
    return text.split('\n')[0].substring(0, 255);
  }

  extractPriority(text) {
    if (text.includes('critical') || text.includes('urgent')) return 'critical';
    if (text.includes('high priority')) return 'high';
    if (text.includes('low priority')) return 'low';
    return 'medium';
  }

  extractLabels(text) {
    const labelMatches = text.match(/#(\w+)/g);
    return labelMatches ? labelMatches.map(l => l.substring(1)) : [];
  }
}

module.exports = new StateManagementService();
```

---

## 4. API Routes

### Step 4.1: Create Routes File

```javascript
// src/cortex/api/routes/state.js
const express = require('express');
const router = express.Router();
const stateService = require('../../services/state_management_service');

// Task management
router.post('/tasks', async (req, res, next) => {
  try {
    const task = await stateService.createTask(req.body);
    res.status(201).json(task);
  } catch (error) {
    next(error);
  }
});

router.get('/tasks/:id', async (req, res, next) => {
  try {
    const task = await stateService.getTask(req.params.id);
    res.json(task);
  } catch (error) {
    next(error);
  }
});

router.patch('/tasks/:id', async (req, res, next) => {
  try {
    const task = await stateService.updateTask(
      req.params.id,
      req.body.updates,
      req.body.expectedVersion
    );
    res.json(task);
  } catch (error) {
    next(error);
  }
});

// Agent management
router.post('/tasks/:id/agents', async (req, res, next) => {
  try {
    const execution = await stateService.spawnAgent(
      req.params.id,
      req.body.agent_type
    );
    res.status(201).json(execution);
  } catch (error) {
    next(error);
  }
});

router.patch('/agents/:executionId', async (req, res, next) => {
  try {
    await stateService.updateAgentProgress(
      req.params.executionId,
      req.body.progress
    );
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

// Approval management
router.post('/tasks/:id/approvals', async (req, res, next) => {
  try {
    const approval = await stateService.requestApproval(
      req.params.id,
      req.body
    );
    res.status(201).json(approval);
  } catch (error) {
    next(error);
  }
});

router.patch('/approvals/:id/respond', async (req, res, next) => {
  try {
    const approval = await stateService.respondToApproval(
      req.params.id,
      req.body
    );
    res.json(approval);
  } catch (error) {
    next(error);
  }
});

// Artifact management
router.post('/tasks/:id/artifacts', async (req, res, next) => {
  try {
    const artifact = await stateService.registerArtifact(
      req.params.id,
      req.body.execution_id,
      req.body.artifact
    );
    res.status(201).json(artifact);
  } catch (error) {
    next(error);
  }
});

// Health check
router.get('/health', async (req, res) => {
  res.json({
    postgresql: 'healthy',
    redis: 'healthy',
    timestamp: new Date().toISOString()
  });
});

module.exports = router;
```

### Step 4.2: Register Routes

```javascript
// src/cortex/api/main.py (or main.js if Node)
const stateRoutes = require('./routes/state');
app.use('/api/state', stateRoutes);
```

---

## 5. WebSocket Integration

### Step 5.1: WebSocket Server

```javascript
// src/cortex/api/websocket/state_socket.js
const WebSocket = require('ws');
const stateService = require('../../services/state_management_service');

function setupStateWebSocket(server) {
  const wss = new WebSocket.Server({ server, path: '/ws/state' });

  wss.on('connection', (ws) => {
    let subscribedTasks = new Set();

    ws.on('message', (message) => {
      const data = JSON.parse(message);

      if (data.type === 'subscribe') {
        subscribedTasks.add(data.task_id);
      }

      if (data.type === 'unsubscribe') {
        subscribedTasks.delete(data.task_id);
      }
    });

    // Listen to state service events
    const onTaskUpdated = (task) => {
      if (subscribedTasks.has(task.task_id)) {
        ws.send(JSON.stringify({
          type: 'task.updated',
          task
        }));
      }
    };

    const onAgentProgress = ({ executionId, progress }) => {
      // Check if execution belongs to subscribed task
      ws.send(JSON.stringify({
        type: 'agent.progress',
        execution_id: executionId,
        progress
      }));
    };

    stateService.on('task.updated', onTaskUpdated);
    stateService.on('agent.progress', onAgentProgress);

    ws.on('close', () => {
      stateService.off('task.updated', onTaskUpdated);
      stateService.off('agent.progress', onAgentProgress);
    });
  });
}

module.exports = setupStateWebSocket;
```

---

## 6. Server Startup Hook

### Step 6.1: Add to Server Initialization

```javascript
// src/cortex/api/main.js
const stateService = require('./services/state_management_service');

async function startServer() {
  // ... existing setup ...

  // Rebuild Redis cache on startup
  await stateService.rebuildActiveSessions();

  // ... start server ...
}

startServer();
```

---

## 7. Testing

### Step 7.1: Create Test File

```javascript
// tests/services/state_management_service.test.js
const stateService = require('../../src/cortex/services/state_management_service');
const { SlackTask } = require('../../src/cortex/models/state');
const redis = require('../../src/cortex/core/redis_client');

describe('StateManagementService', () => {
  beforeEach(async () => {
    await SlackTask.destroy({ where: {}, truncate: true });
    await redis.flushall();
  });

  it('should create task with dual write', async () => {
    const task = await stateService.createTask({
      text: 'Test task #bug',
      user: 'U123',
      channel: 'C123',
      ts: '1234567890.123456'
    });

    expect(task.task_id).toBeDefined();
    expect(task.status).toBe('pending');

    // Verify Redis
    const cached = await redis.hgetall(`state:session:${task.task_id}`);
    expect(cached.task_id).toBe(task.task_id);
  });

  it('should handle concurrent updates', async () => {
    const task = await stateService.createTask({ /* ... */ });

    const results = await Promise.all([
      stateService.updateTask(task.task_id, { status: 'running' }),
      stateService.updateTask(task.task_id, { priority: 'high' })
    ]);

    expect(results[0]).toBeDefined();
    expect(results[1]).toBeDefined();
  });
});
```

### Step 7.2: Run Tests

```bash
npm test -- tests/services/state_management_service.test.js
```

---

## 8. Monitoring

### Step 8.1: Add Prometheus Metrics

```javascript
// src/cortex/services/state_management_service.js
const prometheus = require('prom-client');

const metrics = {
  taskCreationDuration: new prometheus.Histogram({
    name: 'task_creation_duration_seconds',
    help: 'Task creation duration'
  }),
  activeTasksCount: new prometheus.Gauge({
    name: 'active_tasks_count',
    help: 'Number of active tasks'
  })
};

// In createTask method
const end = metrics.taskCreationDuration.startTimer();
// ... create task ...
end();

// Update gauge periodically
setInterval(async () => {
  const count = await SlackTask.count({ where: { status: 'running' } });
  metrics.activeTasksCount.set(count);
}, 10000);
```

---

## 9. Deployment Checklist

- [ ] Run database migrations
- [ ] Verify Redis connection
- [ ] Test dual-write pattern
- [ ] Test optimistic locking
- [ ] Test server restart recovery
- [ ] Configure monitoring
- [ ] Set up alerting for divergences
- [ ] Load test with 100+ concurrent updates
- [ ] Document API endpoints
- [ ] Train team on state management patterns

---

## 10. Troubleshooting

### Issue: State divergence detected

**Solution**:
```bash
# Check state sync
curl http://localhost:3000/api/state/health

# Manual sync
node scripts/sync-state.js --task-id <id>
```

### Issue: Redis cache miss rate high

**Solution**:
- Increase TTL from 24h to 48h
- Add more Redis memory
- Review eviction policy

### Issue: Optimistic lock conflicts

**Solution**:
- Increase retry count from 3 to 5
- Add exponential backoff
- Review concurrent update patterns

---

## Next Steps

1. Integrate with Slack webhook system
2. Add Plane task synchronization
3. Implement artifact storage
4. Build monitoring dashboard
5. Add GraphQL API layer
6. Implement real-time notifications

**Reference**: See `state-management-design.md` for full architectural details.
