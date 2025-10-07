# Slack-Driven Agent Orchestration System

**Purpose**: Automatically select and coordinate Claude Code agents based on Slack message analysis

**Status**: Design specification for intelligent agent spawning from Slack workflows

---

## 1. AGENT SELECTION ALGORITHM

### 1.1 Message Parsing Pipeline

```javascript
// Stage 1: Intent Analysis
const parseSlackMessage = (message) => {
  return {
    // Core intent detection
    intent: detectIntent(message.text),           // 'fix_bug', 'build_feature', 'review_code', etc.

    // Entity extraction
    entities: {
      taskType: extractTaskType(message.text),    // 'backend', 'frontend', 'database', 'testing'
      files: extractMentionedFiles(message.text), // ['src/api/routes.py', 'tests/test_api.py']
      technologies: extractTech(message.text),    // ['FastAPI', 'PostgreSQL', 'React']
      priority: extractPriority(message.text),    // 'urgent', 'high', 'medium', 'low'
      scope: estimateScope(message.text)          // 'simple', 'medium', 'complex', 'enterprise'
    },

    // Context signals
    context: {
      channel: message.channel,                   // '#synapse-backend' → backend focus
      thread: message.thread_ts,                  // Part of ongoing conversation?
      attachments: analyzeAttachments(message),   // Code files, screenshots, logs
      mentions: message.mentions,                 // @backend-team, @chris
      reactions: message.reactions                // 🐛 → bug, 🚀 → feature
    },

    // Historical signals
    history: {
      threadContext: getThreadHistory(message.thread_ts),
      previousAttempts: checkPreviousWork(message),
      relatedIssues: findRelatedPlaneIssues(message)
    }
  };
};

// Stage 2: Intent Classification
const detectIntent = (text) => {
  const intentPatterns = {
    fix_bug: /\b(fix|bug|error|issue|broken|crash|fail)\b/i,
    build_feature: /\b(build|create|add|implement|new feature)\b/i,
    review_code: /\b(review|check|audit|analyze code)\b/i,
    explain_code: /\b(explain|understand|how does|why)\b/i,
    optimize: /\b(optimize|improve|performance|faster)\b/i,
    refactor: /\b(refactor|cleanup|reorganize|restructure)\b/i,
    test: /\b(test|coverage|testing|verify)\b/i,
    deploy: /\b(deploy|release|production|launch)\b/i,
    investigate: /\b(investigate|debug|trace|diagnose)\b/i,
    document: /\b(document|docs|readme|guide)\b/i
  };

  for (const [intent, pattern] of Object.entries(intentPatterns)) {
    if (pattern.test(text)) return intent;
  }

  return 'general_request';
};

// Stage 3: Complexity Assessment
const assessComplexity = (parsed) => {
  let complexityScore = 0;

  // File count signals
  if (parsed.entities.files.length === 0) complexityScore += 1;
  else if (parsed.entities.files.length <= 2) complexityScore += 2;
  else if (parsed.entities.files.length <= 5) complexityScore += 5;
  else complexityScore += 10;

  // Technology stack complexity
  complexityScore += parsed.entities.technologies.length * 2;

  // Intent complexity weights
  const intentWeights = {
    fix_bug: 2,
    build_feature: 8,
    review_code: 3,
    explain_code: 2,
    optimize: 6,
    refactor: 7,
    test: 4,
    deploy: 9,
    investigate: 5,
    document: 3
  };
  complexityScore += intentWeights[parsed.intent] || 5;

  // Historical context
  if (parsed.history.previousAttempts > 0) complexityScore += 3;

  // Classify final complexity
  if (complexityScore <= 5) return 'simple';
  if (complexityScore <= 12) return 'medium';
  if (complexityScore <= 20) return 'complex';
  return 'enterprise';
};
```

### 1.2 Channel-Based Context Enrichment

```javascript
const CHANNEL_CONTEXT_MAP = {
  // Backend channels → backend-focused agents
  '#synapse-backend': {
    primaryAgents: ['backend-dev', 'code-analyzer'],
    supportAgents: ['tester', 'api-documenter'],
    technologies: ['FastAPI', 'PostgreSQL', 'Python'],
    defaultScope: 'backend'
  },

  // Frontend channels → frontend-focused agents
  '#synapse-frontend': {
    primaryAgents: ['coder', 'reviewer'],
    supportAgents: ['tester', 'documentation-engineer'],
    technologies: ['React', 'TypeScript', 'CSS'],
    defaultScope: 'frontend'
  },

  // Database channels → data-focused agents
  '#synapse-database': {
    primaryAgents: ['code-analyzer', 'backend-dev'],
    supportAgents: ['system-architect', 'tester'],
    technologies: ['PostgreSQL', 'Neo4j', 'Qdrant'],
    defaultScope: 'database'
  },

  // Neural processing → specialized agents
  '#synapse-neural': {
    primaryAgents: ['researcher', 'code-analyzer', 'system-architect'],
    supportAgents: ['backend-dev', 'tester', 'performance-monitor'],
    technologies: ['Cognee', 'Neo4j', 'ML'],
    defaultScope: 'neural-processing'
  },

  // Testing channels → testing-focused agents
  '#synapse-testing': {
    primaryAgents: ['tester', 'production-validator'],
    supportAgents: ['backend-dev', 'coder'],
    technologies: ['Jest', 'Pytest', 'Playwright'],
    defaultScope: 'testing'
  },

  // General development → balanced team
  '#synapse-dev': {
    primaryAgents: ['agent-organizer'],
    supportAgents: ['backend-dev', 'coder', 'tester'],
    technologies: [],
    defaultScope: 'general'
  }
};

const enrichWithChannelContext = (parsed, channelName) => {
  const channelContext = CHANNEL_CONTEXT_MAP[channelName] || CHANNEL_CONTEXT_MAP['#synapse-dev'];

  return {
    ...parsed,
    channelContext,
    suggestedAgents: channelContext.primaryAgents,
    scope: parsed.entities.taskType || channelContext.defaultScope
  };
};
```

---

## 2. TASK TYPE → AGENT TEAM MAPPINGS

### 2.1 Core Intent Mappings

```javascript
const AGENT_TEAM_MAPPINGS = {
  // Bug fixes: Quick, focused, surgical
  fix_bug: {
    simple: {
      agents: ['backend-dev', 'tester'],
      pattern: 'sequential',
      estimatedTime: '15-30min'
    },
    medium: {
      agents: ['agent-organizer', 'backend-dev', 'tester', 'reviewer'],
      pattern: 'coordinated',
      estimatedTime: '1-2hr'
    },
    complex: {
      agents: [
        'multi-agent-coordinator',
        'researcher',           // Investigate root cause
        'backend-dev',          // Implement fix
        'tester',               // Regression tests
        'reviewer',             // Code review
        'error-coordinator'     // Error handling patterns
      ],
      pattern: 'hierarchical',
      estimatedTime: '2-4hr'
    }
  },

  // Feature development: Comprehensive, multi-faceted
  build_feature: {
    simple: {
      agents: ['backend-dev', 'tester', 'documentation-engineer'],
      pattern: 'sequential',
      estimatedTime: '1-2hr'
    },
    medium: {
      agents: [
        'agent-organizer',
        'system-architect',     // Design phase
        'backend-dev',          // Backend implementation
        'coder',                // Frontend implementation
        'tester',               // Test suite
        'documentation-engineer'
      ],
      pattern: 'pipeline',
      estimatedTime: '4-8hr'
    },
    complex: {
      agents: [
        'multi-agent-coordinator',
        'agent-organizer',
        'system-architect',
        'researcher',
        'backend-dev',
        'coder',
        'code-analyzer',        // Database schema
        'tester',
        'performance-monitor',
        'production-validator',
        'documentation-engineer',
        'error-coordinator'
      ],
      pattern: 'hierarchical-swarm',
      estimatedTime: '1-3 days'
    },
    enterprise: {
      agents: [
        'multi-agent-coordinator',
        'agent-organizer',
        'workflow-orchestrator',
        'context-manager',
        'knowledge-synthesizer',
        'system-architect',
        'planner',
        'researcher',
        'backend-dev',
        'coder',
        'code-analyzer',
        'tester',
        'performance-monitor',
        'production-validator',
        'cicd-engineer',
        'documentation-engineer',
        'api-documenter',
        'error-coordinator'
      ],
      pattern: 'full-coordination-stack',
      estimatedTime: '3+ days'
    }
  },

  // Code review: Analysis-focused
  review_code: {
    simple: {
      agents: ['reviewer', 'code-analyzer'],
      pattern: 'parallel',
      estimatedTime: '15-30min'
    },
    medium: {
      agents: ['code-analyzer', 'reviewer', 'tester', 'security-auditor'],
      pattern: 'parallel-aggregation',
      estimatedTime: '30-60min'
    },
    complex: {
      agents: [
        'agent-organizer',
        'code-analyzer',
        'reviewer',
        'tester',
        'performance-monitor',
        'security-auditor',
        'documentation-engineer'
      ],
      pattern: 'coordinated-review',
      estimatedTime: '1-2hr'
    }
  },

  // Code explanation: Educational focus
  explain_code: {
    simple: {
      agents: ['researcher', 'code-analyzer'],
      pattern: 'sequential',
      estimatedTime: '10-20min'
    },
    medium: {
      agents: ['researcher', 'code-analyzer', 'documentation-engineer'],
      pattern: 'sequential',
      estimatedTime: '20-40min'
    }
  },

  // Performance optimization: Metrics-driven
  optimize: {
    simple: {
      agents: ['performance-monitor', 'backend-dev'],
      pattern: 'iterative',
      estimatedTime: '1-2hr'
    },
    medium: {
      agents: [
        'agent-organizer',
        'perf-analyzer',
        'performance-monitor',
        'backend-dev',
        'code-analyzer',
        'tester'
      ],
      pattern: 'coordinated',
      estimatedTime: '2-4hr'
    },
    complex: {
      agents: [
        'multi-agent-coordinator',
        'performance-monitor',
        'perf-analyzer',
        'system-architect',
        'backend-dev',
        'code-analyzer',
        'tester',
        'production-validator'
      ],
      pattern: 'hierarchical',
      estimatedTime: '4-8hr'
    }
  },

  // Deployment: Operations-focused
  deploy: {
    medium: {
      agents: [
        'agent-organizer',
        'cicd-engineer',
        'production-validator',
        'tester',
        'performance-monitor'
      ],
      pattern: 'sequential-gates',
      estimatedTime: '1-2hr'
    },
    complex: {
      agents: [
        'multi-agent-coordinator',
        'cicd-engineer',
        'production-validator',
        'tester',
        'performance-monitor',
        'error-coordinator',
        'documentation-engineer'
      ],
      pattern: 'deployment-pipeline',
      estimatedTime: '2-4hr'
    }
  },

  // Investigation: Exploratory analysis
  investigate: {
    simple: {
      agents: ['researcher', 'code-analyzer'],
      pattern: 'exploratory',
      estimatedTime: '30-60min'
    },
    medium: {
      agents: [
        'agent-organizer',
        'researcher',
        'code-analyzer',
        'performance-monitor',
        'error-coordinator'
      ],
      pattern: 'coordinated-investigation',
      estimatedTime: '1-2hr'
    },
    complex: {
      agents: [
        'multi-agent-coordinator',
        'researcher',
        'code-analyzer',
        'system-architect',
        'performance-monitor',
        'error-coordinator',
        'knowledge-synthesizer'
      ],
      pattern: 'hierarchical-investigation',
      estimatedTime: '2-4hr'
    }
  }
};
```

### 2.2 Scope-Based Agent Selection

```javascript
const selectAgentsByScope = (scope, complexity) => {
  const scopeAgentMap = {
    backend: {
      primary: 'backend-dev',
      support: ['code-analyzer', 'tester', 'api-documenter']
    },
    frontend: {
      primary: 'coder',
      support: ['reviewer', 'tester', 'documentation-engineer']
    },
    database: {
      primary: 'code-analyzer',
      support: ['backend-dev', 'system-architect', 'tester']
    },
    'neural-processing': {
      primary: 'researcher',
      support: ['code-analyzer', 'system-architect', 'backend-dev', 'performance-monitor']
    },
    testing: {
      primary: 'tester',
      support: ['production-validator', 'backend-dev', 'coder']
    },
    fullstack: {
      primary: 'agent-organizer',
      support: ['backend-dev', 'coder', 'code-analyzer', 'tester']
    }
  };

  const baseAgents = scopeAgentMap[scope] || scopeAgentMap['fullstack'];

  // Add coordination layer based on complexity
  if (complexity === 'complex' || complexity === 'enterprise') {
    return {
      coordination: ['multi-agent-coordinator', 'agent-organizer'],
      implementation: [baseAgents.primary, ...baseAgents.support],
      quality: ['tester', 'reviewer', 'production-validator'],
      support: ['documentation-engineer', 'error-coordinator']
    };
  } else if (complexity === 'medium') {
    return {
      coordination: ['agent-organizer'],
      implementation: [baseAgents.primary, ...baseAgents.support.slice(0, 2)],
      quality: ['tester']
    };
  } else {
    return {
      implementation: [baseAgents.primary, baseAgents.support[0]]
    };
  }
};
```

---

## 3. SPAWNING STRATEGY

### 3.1 Confirmation vs. Immediate Execution

```javascript
const SPAWNING_STRATEGIES = {
  // Immediate execution (no confirmation needed)
  immediate: {
    triggers: [
      'Simple tasks (1-2 agents)',
      'Explicit command (e.g., "@synapse-bot execute: ...")',
      'Low-risk operations (read-only, analysis)',
      'Trusted user in thread'
    ],
    pattern: 'spawn_immediately',
    notification: 'post_after_spawn'
  },

  // Ask confirmation first
  confirm_first: {
    triggers: [
      'Medium/complex tasks (4+ agents)',
      'High-risk operations (deployment, database changes)',
      'First time user request',
      'Ambiguous intent (< 70% confidence)'
    ],
    pattern: 'propose_then_confirm',
    notification: 'post_proposal'
  },

  // Interactive refinement
  refine_first: {
    triggers: [
      'Enterprise-scale tasks (12+ agents)',
      'Unclear scope or requirements',
      'Multiple valid interpretations'
    ],
    pattern: 'ask_clarifying_questions',
    notification: 'post_questions'
  }
};

const determineSpawningStrategy = (parsed, agentCount) => {
  // Immediate execution criteria
  if (
    parsed.complexity === 'simple' &&
    agentCount <= 2 &&
    parsed.entities.priority !== 'urgent' &&
    !isHighRiskOperation(parsed.intent)
  ) {
    return SPAWNING_STRATEGIES.immediate;
  }

  // Refinement needed
  if (
    parsed.complexity === 'enterprise' ||
    agentCount >= 12 ||
    parsed.confidence < 0.7
  ) {
    return SPAWNING_STRATEGIES.refine_first;
  }

  // Default: confirm first
  return SPAWNING_STRATEGIES.confirm_first;
};
```

### 3.2 Execution Patterns

```javascript
const EXECUTION_PATTERNS = {
  // Sequential: One agent finishes before next starts
  sequential: {
    description: 'Agents execute in order, each waiting for previous',
    use_cases: ['Simple bugs', 'Linear workflows', 'Dependencies between steps'],
    coordination: 'none',
    example: 'researcher → backend-dev → tester'
  },

  // Parallel: All agents start simultaneously
  parallel: {
    description: 'All agents start at once, work independently',
    use_cases: ['Code review', 'Independent analysis', 'Multi-file operations'],
    coordination: 'minimal',
    example: 'reviewer + code-analyzer + tester (concurrent)'
  },

  // Pipeline: Staged execution with handoffs
  pipeline: {
    description: 'Agents grouped in stages, stages execute sequentially',
    use_cases: ['Feature development', 'Multi-phase tasks'],
    coordination: 'stage-based',
    example: 'Stage 1: architect → Stage 2: backend-dev + coder → Stage 3: tester'
  },

  // Coordinated: Organizer distributes work
  coordinated: {
    description: 'Organizer agent delegates and monitors sub-agents',
    use_cases: ['Medium complexity', '4-8 agents'],
    coordination: 'agent-organizer',
    example: 'agent-organizer manages backend-dev, tester, documenter'
  },

  // Hierarchical: Multi-level coordination
  hierarchical: {
    description: 'Coordinator → Organizer → Workers (3 levels)',
    use_cases: ['Complex tasks', '8-12 agents'],
    coordination: 'multi-agent-coordinator + agent-organizer',
    example: 'coordinator → organizer → specialists'
  },

  // Swarm: Distributed intelligence
  'hierarchical-swarm': {
    description: 'Full coordination stack with knowledge synthesis',
    use_cases: ['Enterprise tasks', '12-20 agents'],
    coordination: 'full stack (coordinator, organizer, workflow, context, knowledge)',
    example: 'Complete coordination + implementation + quality + operations'
  }
};

const selectExecutionPattern = (agentTeam, complexity) => {
  const agentCount = Object.values(agentTeam).flat().length;

  if (agentCount <= 2) return 'sequential';
  if (agentCount <= 4 && !agentTeam.coordination) return 'parallel';
  if (agentCount <= 6 && agentTeam.coordination?.includes('agent-organizer')) return 'coordinated';
  if (agentCount <= 8) return 'pipeline';
  if (agentCount <= 12) return 'hierarchical';
  return 'hierarchical-swarm';
};
```

### 3.3 Context Passing to Agents

```javascript
const buildAgentContext = (parsed, slackMessage) => {
  return {
    // Task identification
    task: {
      id: `SLACK-${slackMessage.ts}`,
      title: extractTitle(slackMessage.text),
      description: slackMessage.text,
      intent: parsed.intent,
      complexity: parsed.complexity,
      priority: parsed.entities.priority,
      scope: parsed.scope
    },

    // Slack context
    slack: {
      channel: slackMessage.channel,
      channelName: slackMessage.channel_name,
      user: slackMessage.user,
      userName: slackMessage.user_name,
      thread: slackMessage.thread_ts,
      timestamp: slackMessage.ts,
      permalink: slackMessage.permalink
    },

    // Technical context
    technical: {
      files: parsed.entities.files,
      technologies: parsed.entities.technologies,
      relatedIssues: parsed.history.relatedIssues,
      codebase: {
        language: detectLanguage(parsed.entities.files),
        framework: detectFramework(parsed.entities.technologies)
      }
    },

    // Execution context
    execution: {
      pattern: selectExecutionPattern(parsed.agentTeam, parsed.complexity),
      estimatedTime: parsed.agentTeam.estimatedTime,
      resources: calculateResourceLimits(parsed.complexity),
      checkpoints: defineCheckpoints(parsed.complexity)
    },

    // Notification context
    notifications: {
      hookPath: '/home/chris/dev/projects/claude/synapse/.claude/hooks/smart-notify.sh',
      slackThread: slackMessage.thread_ts || slackMessage.ts,
      updateFrequency: determineUpdateFrequency(parsed.complexity)
    }
  };
};
```

### 3.4 Resource Limits

```javascript
const RESOURCE_LIMITS = {
  simple: {
    maxConcurrentAgents: 2,
    maxExecutionTime: '30min',
    maxTokens: 50000,
    checkpoints: ['start', 'complete']
  },
  medium: {
    maxConcurrentAgents: 6,
    maxExecutionTime: '2hr',
    maxTokens: 150000,
    checkpoints: ['start', 'midpoint', 'complete']
  },
  complex: {
    maxConcurrentAgents: 12,
    maxExecutionTime: '4hr',
    maxTokens: 300000,
    checkpoints: ['start', 'design', 'implementation', 'testing', 'complete']
  },
  enterprise: {
    maxConcurrentAgents: 20,
    maxExecutionTime: '1day',
    maxTokens: 500000,
    checkpoints: ['start', 'architecture', 'backend', 'frontend', 'integration', 'testing', 'validation', 'complete']
  }
};

const calculateResourceLimits = (complexity) => {
  return RESOURCE_LIMITS[complexity] || RESOURCE_LIMITS.medium;
};
```

---

## 4. PROGRESS REPORTING PROTOCOL

### 4.1 What to Report

```javascript
const REPORTABLE_EVENTS = {
  // Critical events (always report immediately)
  critical: {
    work_started: {
      trigger: 'Agent team spawned and initialized',
      format: 'work-started notification',
      audience: 'original requester + channel',
      hook: 'smart-notify.sh work-started'
    },
    work_completed: {
      trigger: 'All agents finished, results ready',
      format: 'completion notification with summary',
      audience: 'original requester + channel + #synapse-wins',
      hook: 'smart-notify.sh completed'
    },
    blocker_encountered: {
      trigger: 'Agent stuck, needs human intervention',
      format: 'blocker alert with details',
      audience: 'original requester + #synapse-alerts + relevant team',
      hook: 'smart-notify.sh blocker'
    },
    error_occurred: {
      trigger: 'Agent crashed or unrecoverable error',
      format: 'error notification with stack trace',
      audience: 'original requester + #synapse-alerts',
      hook: 'error-coordinator reports'
    }
  },

  // Progress events (rate-limited, smart filtering)
  progress: {
    milestone_reached: {
      trigger: 'Agent completes major checkpoint',
      format: 'progress update with percentage',
      audience: 'original thread',
      hook: 'smart-notify.sh progress',
      rateLimitMinutes: 5
    },
    agent_handoff: {
      trigger: 'One agent finishes, next agent starts',
      format: 'pipeline transition update',
      audience: 'original thread',
      hook: 'smart-notify.sh progress',
      rateLimitMinutes: 5
    },
    test_results: {
      trigger: 'Tests complete (pass or fail)',
      format: 'test results summary',
      audience: 'original thread + #synapse-testing',
      hook: 'synapse-updates.sh test-results',
      rateLimitMinutes: 0  // No rate limit for test results
    }
  },

  // Optional events (only if useful)
  optional: {
    file_modified: {
      trigger: 'Agent modifies code file',
      format: 'file change summary',
      audience: 'original thread',
      hook: 'smart-notify.sh file-changes',
      condition: 'only if > 5 files changed'
    },
    insight_discovered: {
      trigger: 'Agent finds important insight',
      format: 'insight message',
      audience: 'original thread',
      condition: 'researcher or code-analyzer only'
    }
  }
};
```

### 4.2 Reporting Frequency

```javascript
const determineUpdateFrequency = (complexity, pattern) => {
  const FREQUENCY_MAP = {
    simple: {
      sequential: 'on_completion_only',
      parallel: 'on_completion_only'
    },
    medium: {
      sequential: 'per_agent',
      parallel: 'on_completion_only',
      coordinated: 'per_milestone',
      pipeline: 'per_stage'
    },
    complex: {
      hierarchical: 'per_checkpoint',
      'hierarchical-swarm': 'per_checkpoint_and_critical'
    },
    enterprise: {
      'hierarchical-swarm': 'continuous_with_rate_limiting'
    }
  };

  return FREQUENCY_MAP[complexity]?.[pattern] || 'per_milestone';
};

const FREQUENCY_CONFIGS = {
  on_completion_only: {
    events: ['work_started', 'work_completed', 'blocker_encountered'],
    progressUpdates: false
  },
  per_agent: {
    events: ['work_started', 'agent_handoff', 'work_completed', 'blocker_encountered'],
    progressUpdates: true,
    minInterval: 300  // 5 min
  },
  per_milestone: {
    events: ['work_started', 'milestone_reached', 'work_completed', 'blocker_encountered'],
    progressUpdates: true,
    minInterval: 300
  },
  per_checkpoint: {
    events: ['work_started', 'milestone_reached', 'test_results', 'work_completed', 'blocker_encountered'],
    progressUpdates: true,
    minInterval: 180  // 3 min
  },
  continuous_with_rate_limiting: {
    events: 'all',
    progressUpdates: true,
    minInterval: 120  // 2 min
  }
};
```

### 4.3 Format Templates

```javascript
const SLACK_MESSAGE_TEMPLATES = {
  work_started: (context) => ({
    channel: context.slack.thread || context.slack.channel,
    thread_ts: context.slack.thread,
    blocks: [
      {
        type: 'header',
        text: { type: 'plain_text', text: `🚀 Starting: ${context.task.title}` }
      },
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: [
            `*Intent:* ${context.task.intent}`,
            `*Complexity:* ${context.task.complexity}`,
            `*Pattern:* ${context.execution.pattern}`,
            `*Estimated Time:* ${context.execution.estimatedTime}`,
            `*Agents:* ${context.agentTeam.length} spawned`
          ].join('\n')
        }
      },
      {
        type: 'context',
        elements: [
          { type: 'mrkdwn', text: `Requested by <@${context.slack.user}>` },
          { type: 'mrkdwn', text: `Task ID: ${context.task.id}` }
        ]
      }
    ]
  }),

  progress_update: (context, agentName, step, total, message) => ({
    channel: context.slack.thread || context.slack.channel,
    thread_ts: context.slack.thread,
    blocks: [
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: [
            `*${context.task.id} Progress*`,
            `\`${'█'.repeat(Math.floor(step/total*10))}${'░'.repeat(10-Math.floor(step/total*10))}\` *${Math.floor(step/total*100)}%*`,
            `*Current:* ${agentName}`,
            message
          ].join('\n')
        }
      }
    ]
  }),

  work_completed: (context, summary, results) => ({
    channel: context.slack.thread || context.slack.channel,
    thread_ts: context.slack.thread,
    blocks: [
      {
        type: 'header',
        text: { type: 'plain_text', text: `✅ Completed: ${context.task.title}`, emoji: true }
      },
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: [
            `*Summary:* ${summary}`,
            '',
            '*Results:*',
            ...results.map(r => `• ${r}`)
          ].join('\n')
        }
      },
      {
        type: 'section',
        fields: [
          { type: 'mrkdwn', text: `*Agents:* ${context.agentTeam.length}` },
          { type: 'mrkdwn', text: `*Duration:* ${calculateDuration(context)}` },
          { type: 'mrkdwn', text: `*Files Changed:* ${results.filesChanged}` },
          { type: 'mrkdwn', text: `*Tests:* ${results.testsPassed}/${results.testsTotal}` }
        ]
      },
      {
        type: 'actions',
        elements: [
          {
            type: 'button',
            text: { type: 'plain_text', text: 'View Changes' },
            url: results.diffUrl
          },
          {
            type: 'button',
            text: { type: 'plain_text', text: 'Create PR' },
            action_id: 'create_pr'
          }
        ]
      }
    ]
  }),

  blocker_alert: (context, agentName, blockerDescription) => ({
    channel: '#synapse-alerts',
    thread_ts: context.slack.thread,
    blocks: [
      {
        type: 'header',
        text: { type: 'plain_text', text: `🚨 BLOCKER: ${context.task.id}`, emoji: true }
      },
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: [
            `*Task:* ${context.task.title}`,
            `*Blocked Agent:* ${agentName}`,
            `*Issue:* ${blockerDescription}`,
            `*Requires:* Human intervention`,
            '',
            `cc: <@${context.slack.user}>`
          ].join('\n')
        }
      },
      {
        type: 'actions',
        elements: [
          {
            type: 'button',
            text: { type: 'plain_text', text: 'View Thread' },
            url: context.slack.permalink
          },
          {
            type: 'button',
            text: { type: 'plain_text', text: 'Take Over' },
            action_id: 'human_takeover',
            style: 'primary'
          }
        ]
      }
    ],
    attachments: [
      { color: '#ff0000', footer: 'Urgent - Requires Attention' }
    ]
  })
};
```

### 4.4 Thread Management

```javascript
const THREAD_STRATEGY = {
  // Reply to parent message
  reply_to_parent: {
    use_when: 'All updates related to original request',
    thread_ts: 'message.ts (original request)',
    keeps: 'All updates in single thread'
  },

  // Create sub-thread for agent
  create_subthread: {
    use_when: 'Long-running agent with many updates',
    thread_ts: 'first_agent_message.ts',
    keeps: 'Agent updates isolated, parent thread clean'
  },

  // Use different channels for different events
  channel_routing: {
    use_when: 'Different stakeholders for different events',
    routing: {
      progress: 'original thread',
      completion: 'original thread + #synapse-wins',
      blocker: 'original thread + #synapse-alerts',
      test_results: 'original thread + #synapse-testing'
    }
  }
};

const determineThreadStrategy = (context) => {
  // For simple tasks: reply to parent
  if (context.task.complexity === 'simple') {
    return THREAD_STRATEGY.reply_to_parent;
  }

  // For complex tasks with many updates: use sub-threads per agent
  if (context.task.complexity === 'complex' || context.task.complexity === 'enterprise') {
    return THREAD_STRATEGY.create_subthread;
  }

  // Default: channel routing
  return THREAD_STRATEGY.channel_routing;
};
```

---

## 5. COORDINATION PATTERNS

### 5.1 Multi-Agent Coordination

```javascript
const COORDINATION_MECHANISMS = {
  // No coordination (independent agents)
  none: {
    description: 'Agents work independently, no communication',
    suitable_for: 'Parallel analysis, code review',
    implementation: 'Spawn agents, collect results',
    communication: 'none'
  },

  // Minimal coordination (shared context)
  minimal: {
    description: 'Agents share context via memory, no direct communication',
    suitable_for: 'Parallel implementation with shared context',
    implementation: 'Use Serena memory for context sharing',
    communication: 'read-only shared memory'
  },

  // Agent Organizer coordination
  'agent-organizer': {
    description: 'Organizer distributes work and monitors progress',
    suitable_for: 'Medium complexity (4-6 agents)',
    implementation: 'Organizer spawns and manages sub-agents',
    communication: 'organizer ↔ workers',
    responsibilities: {
      organizer: [
        'Task decomposition',
        'Work distribution',
        'Progress monitoring',
        'Load balancing',
        'Result aggregation'
      ],
      workers: [
        'Execute assigned tasks',
        'Report progress to organizer',
        'Store results in shared memory'
      ]
    }
  },

  // Multi-Agent Coordinator + Organizer
  hierarchical: {
    description: 'Coordinator manages strategy, organizer manages tactics',
    suitable_for: 'Complex tasks (8-12 agents)',
    implementation: 'Two-level hierarchy',
    communication: 'coordinator ↔ organizer ↔ workers',
    responsibilities: {
      coordinator: [
        'Strategic planning',
        'Resource allocation',
        'Dependency resolution',
        'Quality gates',
        'Escalation handling'
      ],
      organizer: [
        'Tactical task distribution',
        'Progress tracking',
        'Load balancing',
        'Worker supervision'
      ],
      workers: [
        'Task execution',
        'Progress reporting',
        'Result delivery'
      ]
    }
  },

  // Full coordination stack
  'full-stack': {
    description: 'Complete coordination infrastructure',
    suitable_for: 'Enterprise tasks (12-20 agents)',
    implementation: 'Coordinator + Organizer + Workflow + Context + Knowledge',
    communication: 'multi-level with knowledge synthesis',
    responsibilities: {
      'multi-agent-coordinator': 'Strategic orchestration',
      'agent-organizer': 'Tactical distribution',
      'workflow-orchestrator': 'Process automation',
      'context-manager': 'Context preservation',
      'knowledge-synthesizer': 'Learning consolidation',
      'performance-monitor': 'Metrics tracking',
      'error-coordinator': 'Error handling'
    }
  }
};
```

### 5.2 Handoff Protocols

```javascript
const HANDOFF_PATTERNS = {
  // Sequential handoff
  sequential: {
    pattern: 'Agent A completes → Agent B starts',
    implementation: `
      1. Agent A completes task
      2. Agent A stores results in Serena memory
      3. Agent A posts completion notification
      4. System spawns Agent B
      5. Agent B reads context from memory
      6. Agent B executes
    `,
    notification: 'Post handoff message in thread',
    example: 'researcher completes → backend-dev starts with research results'
  },

  // Parallel handoff
  parallel: {
    pattern: 'Agent A completes → Multiple agents start',
    implementation: `
      1. Agent A completes (e.g., system-architect)
      2. Agent A stores architecture in memory
      3. System spawns multiple agents in parallel (backend-dev, coder, code-analyzer)
      4. Each agent reads shared architecture
      5. Agents execute concurrently
    `,
    notification: 'Post fan-out notification',
    example: 'architect completes → backend, frontend, database agents start'
  },

  // Converging handoff
  converging: {
    pattern: 'Multiple agents complete → Single agent aggregates',
    implementation: `
      1. Multiple agents execute in parallel
      2. Each agent stores results in memory
      3. All agents post completion
      4. System waits for all to complete
      5. System spawns aggregator agent
      6. Aggregator reads all results
      7. Aggregator synthesizes
    `,
    notification: 'Post convergence notification',
    example: 'reviewer + code-analyzer + tester complete → knowledge-synthesizer aggregates'
  },

  // Conditional handoff
  conditional: {
    pattern: 'Agent completes → Next agent chosen based on result',
    implementation: `
      1. Agent completes with result
      2. System evaluates result
      3. System chooses next agent based on condition
      4. System spawns chosen agent
    `,
    notification: 'Post conditional branch notification',
    example: 'tester completes → if tests pass: production-validator, else: backend-dev (fix bugs)'
  }
};
```

### 5.3 Blocking Dependencies

```javascript
const DEPENDENCY_MANAGEMENT = {
  // No dependencies
  independent: {
    pattern: 'All agents can start immediately',
    blocking: false,
    example: 'Code review agents analyzing different aspects'
  },

  // Linear dependencies
  linear: {
    pattern: 'Agent B waits for Agent A',
    blocking: true,
    implementation: `
      dependencies: {
        'backend-dev': ['system-architect'],  // backend waits for architect
        'tester': ['backend-dev'],            // tester waits for backend
        'documentation-engineer': ['tester']   // docs wait for tests
      }
    `,
    handling: 'Sequential execution chain'
  },

  // Tree dependencies
  tree: {
    pattern: 'Multiple agents wait for one parent',
    blocking: true,
    implementation: `
      dependencies: {
        'backend-dev': ['system-architect'],
        'coder': ['system-architect'],
        'code-analyzer': ['system-architect'],
        'tester': ['backend-dev', 'coder']  // tester waits for both
      }
    `,
    handling: 'DAG execution (directed acyclic graph)'
  },

  // Partial dependencies
  partial: {
    pattern: 'Agent can start but needs intermediate results',
    blocking: false,
    implementation: `
      // Agent starts immediately but checks for results periodically
      agent.start();
      while (!agent.isComplete()) {
        if (dependency.hasNewResults()) {
          agent.consumeResults(dependency.getResults());
        }
        agent.continueExecution();
      }
    `,
    example: 'Performance monitor starts early, consumes results as backend builds'
  }
};
```

### 5.4 Failure Handling

```javascript
const FAILURE_RECOVERY = {
  // Agent crash
  agent_crash: {
    detection: 'Agent process exits unexpectedly',
    actions: [
      '1. Detect crash via process monitor',
      '2. Log error details',
      '3. Post blocker alert to Slack',
      '4. Notify error-coordinator agent',
      '5. Attempt automatic recovery (restart with same context)',
      '6. If recovery fails 3x: escalate to human'
    ],
    notification: 'blocker_encountered event'
  },

  // Agent timeout
  agent_timeout: {
    detection: 'Agent exceeds max execution time',
    actions: [
      '1. Detect timeout via timer',
      '2. Attempt graceful shutdown',
      '3. Post blocker alert',
      '4. Ask human: continue with more time or abort?'
    ],
    notification: 'blocker_encountered with timeout details'
  },

  // Task failure
  task_failure: {
    detection: 'Agent completes but reports failure (e.g., tests fail)',
    actions: [
      '1. Agent posts failure results',
      '2. System evaluates: recoverable or not?',
      '3. If recoverable: spawn fix agent (e.g., backend-dev to fix failing tests)',
      '4. If not recoverable: escalate to human'
    ],
    notification: 'task_failure event with details'
  },

  // Dependency failure
  dependency_failure: {
    detection: 'Upstream agent fails, downstream blocked',
    actions: [
      '1. Detect upstream failure',
      '2. Pause downstream agents',
      '3. Attempt to fix upstream (retry or spawn fix agent)',
      '4. If fixed: resume downstream',
      '5. If not fixed: abort entire workflow, notify human'
    ],
    notification: 'dependency_chain_broken event'
  },

  // Coordination failure
  coordination_failure: {
    detection: 'Coordinator/organizer agent fails',
    actions: [
      '1. Detect coordinator failure',
      '2. Pause all worker agents',
      '3. Spawn backup coordinator',
      '4. Restore state from memory',
      '5. Resume coordination'
    ],
    notification: 'coordination_failure with recovery status'
  }
};
```

### 5.5 Human Checkpoints

```javascript
const HUMAN_CHECKPOINTS = {
  // When to ask for approval
  approval_gates: {
    before_spawn: {
      triggers: [
        'Enterprise-scale tasks (12+ agents)',
        'High-risk operations (database migrations, deployments)',
        'First-time complex pattern',
        'Ambiguous requirements (confidence < 70%)'
      ],
      format: 'Propose plan → Wait for 👍 reaction or "approved" comment'
    },
    before_deployment: {
      triggers: [
        'Any deployment to production',
        'Database schema changes',
        'Breaking API changes'
      ],
      format: 'Show preview → Wait for explicit approval'
    },
    after_failure: {
      triggers: [
        'Agent fails 3+ times',
        'Tests fail after fix attempt',
        'Blocker encountered'
      ],
      format: 'Report failure → Ask: retry, abort, or human takeover?'
    }
  },

  // Approval mechanisms
  approval_mechanisms: {
    slack_reaction: {
      description: 'User reacts with 👍 to approve',
      implementation: 'Listen for reactions.added event',
      timeout: '15 minutes',
      fallback: 'Ask again with mention'
    },
    slack_command: {
      description: 'User types "approved" or "go ahead"',
      implementation: 'Parse message for approval keywords',
      timeout: '15 minutes',
      fallback: 'Ask again'
    },
    interactive_button: {
      description: 'Slack Block Kit button: "Approve" / "Reject"',
      implementation: 'Post message with action buttons',
      timeout: '30 minutes',
      fallback: 'Abort and notify'
    }
  },

  // Timeout handling
  timeout_handling: {
    no_response_15min: 'Send reminder with mention',
    no_response_30min: 'Abort workflow, post summary',
    no_response_1hr: 'Archive context, notify in #synapse-alerts'
  }
};
```

---

## 6. INTEGRATION WITH CLAUDE CODE TASK TOOL

### 6.1 Agent Spawn Template

```javascript
const generateAgentSpawnInstructions = (context, agentTeam) => {
  const instructions = [];

  // 1. Work started hook
  instructions.push(`
    bash ${context.notifications.hookPath} work-started '${context.task.id}' '${context.task.title}'
  `);

  // 2. Spawn agents based on pattern
  const pattern = context.execution.pattern;

  if (pattern === 'sequential') {
    // Sequential: spawn first agent with full context
    const firstAgent = agentTeam.implementation[0];
    instructions.push(generateAgentTask(firstAgent, context, {
      isFirst: true,
      nextAgent: agentTeam.implementation[1],
      hookNotifications: true
    }));
  } else if (pattern === 'parallel') {
    // Parallel: spawn all agents simultaneously
    agentTeam.implementation.forEach((agent, index) => {
      instructions.push(generateAgentTask(agent, context, {
        index,
        total: agentTeam.implementation.length,
        hookNotifications: true
      }));
    });
  } else if (pattern === 'coordinated' || pattern === 'hierarchical') {
    // Hierarchical: spawn coordinator first, it spawns workers
    const coordinator = agentTeam.coordination[0];
    instructions.push(generateCoordinatorTask(coordinator, context, agentTeam));
  }

  // 3. TodoWrite (batch all todos)
  instructions.push(generateTodoList(context, agentTeam));

  return instructions;
};

const generateAgentTask = (agentType, context, options) => {
  const agentInstructions = [
    `Task: ${context.task.description}`,
    `Scope: ${context.scope}`,
    `Files: ${context.technical.files.join(', ')}`,
    '',
    'EXECUTION STEPS:',
    '1. Read context from Serena memory if available',
    `   mcp__serena__read_memory({ memory_file_name: "${context.task.id}-context.md" })`,
    '',
    '2. Execute your specialized task',
    '',
    '3. Store results in Serena memory',
    `   mcp__serena__write_memory({ memory_name: "${context.task.id}-${agentType}-results", content: "..." })`,
    ''
  ];

  if (options.hookNotifications) {
    agentInstructions.push(
      '4. Report progress via hooks:',
      `   At start: bash ${context.notifications.hookPath} progress '${context.task.id}' ${options.index + 1} ${options.total} 'Starting ${agentType}'`,
      `   At end: bash ${context.notifications.hookPath} progress '${context.task.id}' ${options.index + 1} ${options.total} 'Completed ${agentType}'`,
      ''
    );
  }

  if (options.nextAgent) {
    agentInstructions.push(
      `5. On completion, notify system to spawn next agent: ${options.nextAgent}`,
      ''
    );
  }

  return `Task("${agentType}", "${agentInstructions.join('\\n')}", "${agentType}")`;
};

const generateCoordinatorTask = (coordinatorType, context, agentTeam) => {
  return `Task("${coordinatorType}",
    "Coordinate ${agentTeam.implementation.length} agents for: ${context.task.description}

    YOUR RESPONSIBILITIES:
    1. Decompose task into subtasks for each agent
    2. Determine execution order and dependencies
    3. Spawn agents using Claude Code Task tool
    4. Monitor progress via Serena memory
    5. Handle failures and blockers
    6. Aggregate results

    AGENTS TO COORDINATE:
    ${agentTeam.implementation.map(a => `- ${a}`).join('\\n')}

    CONTEXT:
    - Task ID: ${context.task.id}
    - Complexity: ${context.task.complexity}
    - Pattern: ${context.execution.pattern}
    - Slack thread: ${context.slack.thread}

    NOTIFICATION HOOKS:
    - Progress: bash ${context.notifications.hookPath} progress '${context.task.id}' STEP TOTAL 'Message'
    - Blocker: bash ${context.notifications.hookPath} blocker '${context.task.id}' 'Title' 'Issue'
    - Complete: bash ${context.notifications.hookPath} completed '${context.task.id}' 'Title' 'Summary'

    STORE all coordination decisions in Serena memory for auditability.
    ",
    "${coordinatorType}")`;
};

const generateTodoList = (context, agentTeam) => {
  const allAgents = [
    ...(agentTeam.coordination || []),
    ...(agentTeam.implementation || []),
    ...(agentTeam.quality || []),
    ...(agentTeam.support || [])
  ];

  const todos = allAgents.map((agent, index) => ({
    id: `${context.task.id}-${index + 1}`,
    content: `Agent: ${agent}`,
    status: index === 0 ? 'in_progress' : 'pending',
    priority: context.task.priority,
    assignee: agent
  }));

  // Add final summary todo
  todos.push({
    id: `${context.task.id}-summary`,
    content: 'Aggregate results and report to Slack',
    status: 'pending',
    priority: context.task.priority
  });

  return `TodoWrite({ todos: ${JSON.stringify(todos, null, 2)} })`;
};
```

### 6.2 Complete Workflow Example

```javascript
// Example: User posts in #synapse-backend: "Fix the bug in /api/users endpoint - it's returning 500 errors"

// Step 1: Parse Slack message
const slackMessage = {
  text: "Fix the bug in /api/users endpoint - it's returning 500 errors",
  channel: "C123456",
  channel_name: "synapse-backend",
  user: "U789012",
  user_name: "chris",
  ts: "1730000000.123456"
};

const parsed = parseSlackMessage(slackMessage);
// Result: { intent: 'fix_bug', complexity: 'simple', scope: 'backend', ... }

// Step 2: Select agents
const agentTeam = AGENT_TEAM_MAPPINGS.fix_bug.simple;
// Result: { agents: ['backend-dev', 'tester'], pattern: 'sequential' }

// Step 3: Determine strategy
const strategy = determineSpawningStrategy(parsed, agentTeam.agents.length);
// Result: SPAWNING_STRATEGIES.immediate (simple task, 2 agents, low risk)

// Step 4: Build context
const context = buildAgentContext(parsed, slackMessage);

// Step 5: Generate spawn instructions
const spawnCode = generateAgentSpawnInstructions(context, {
  implementation: ['backend-dev', 'tester']
});

// Step 6: Execute in Claude Code (single message)
/*
[Single Message]:

  bash /home/chris/dev/projects/claude/synapse/.claude/hooks/smart-notify.sh work-started 'SLACK-1730000000' 'Fix /api/users 500 error'

  Task("backend-dev",
    "Fix bug in /api/users endpoint causing 500 errors.

    EXECUTION STEPS:
    1. Use Serena to locate endpoint code:
       mcp__serena__find_symbol({ name_path: 'users_endpoint', relative_path: 'src/cortex/api/routes/' })

    2. Analyze error (check logs, identify root cause)

    3. Implement fix using surgical edit:
       mcp__serena__replace_symbol_body({ name_path: '...', body: '...' })

    4. Store fix details:
       mcp__serena__write_memory({ memory_name: 'SLACK-1730000000-backend-fix', content: '...' })

    5. Report progress:
       bash /home/chris/dev/projects/claude/synapse/.claude/hooks/smart-notify.sh progress 'SLACK-1730000000' 1 2 'Fixed bug in endpoint'

    On completion: Signal to spawn tester agent
    ",
    "backend-dev")

  Task("tester",
    "Wait for backend-dev to complete, then test the fix.

    EXECUTION STEPS:
    1. Read fix details from memory:
       mcp__serena__read_memory({ memory_file_name: 'SLACK-1730000000-backend-fix.md' })

    2. Create regression test to verify fix

    3. Run test suite

    4. Report results:
       bash /home/chris/dev/projects/claude/synapse/.claude/hooks/synapse-updates.sh test-results 'Users Endpoint' 15 0

    5. Complete work:
       bash /home/chris/dev/projects/claude/synapse/.claude/hooks/smart-notify.sh completed 'SLACK-1730000000' 'Fix /api/users bug' 'Fixed 500 error, added regression test, all tests passing'
    ",
    "tester")

  TodoWrite({ todos: [
    { id: "SLACK-1730000000-1", content: "Agent: backend-dev - Fix bug", status: "in_progress", priority: "high" },
    { id: "SLACK-1730000000-2", content: "Agent: tester - Test fix", status: "pending", priority: "high" },
    { id: "SLACK-1730000000-summary", content: "Report results to Slack", status: "pending", priority: "high" }
  ]})
*/
```

---

## 7. DECISION TREE SUMMARY

```
                                    SLACK MESSAGE RECEIVED
                                            |
                                            v
                        ┌─────────────────────────────────────┐
                        │  Parse Message (Intent + Context)   │
                        └─────────────────────────────────────┘
                                            |
                                            v
                        ┌─────────────────────────────────────┐
                        │  Assess Complexity (simple/medium/  │
                        │  complex/enterprise)                │
                        └─────────────────────────────────────┘
                                            |
                                            v
                        ┌─────────────────────────────────────┐
                        │  Select Agent Team from Mappings   │
                        │  (intent + complexity → agents)     │
                        └─────────────────────────────────────┘
                                            |
                                            v
                        ┌─────────────────────────────────────┐
                        │  Determine Spawning Strategy        │
                        │  - Immediate? Confirm? Refine?      │
                        └─────────────────────────────────────┘
                                            |
                    ┌───────────────────────┴────────────────────────┐
                    |                                                 |
                    v                                                 v
            ┌──────────────┐                                ┌─────────────────┐
            │  IMMEDIATE   │                                │ CONFIRM / REFINE│
            └──────────────┘                                └─────────────────┘
                    |                                                 |
                    v                                                 v
        ┌────────────────────┐                          ┌────────────────────────┐
        │ Build Context      │                          │ Post Proposal to Slack │
        │ Generate Spawn     │                          │ Wait for Approval      │
        │ Execute in 1 Msg   │                          └────────────────────────┘
        └────────────────────┘                                       |
                    |                                                 v
                    |                                    ┌────────────────────────┐
                    |                                    │ Approved?              │
                    |                                    │  Yes → Build & Execute │
                    |                                    │  No → Abort            │
                    |                                    └────────────────────────┘
                    |                                                 |
                    └─────────────────────┬───────────────────────────┘
                                          v
                        ┌──────────────────────────────────┐
                        │  AGENTS EXECUTING                │
                        │  - Monitor progress              │
                        │  - Handle failures               │
                        │  - Report via smart hooks        │
                        └──────────────────────────────────┘
                                          |
                    ┌─────────────────────┴─────────────────────┐
                    |                     |                     |
                    v                     v                     v
            ┌──────────────┐     ┌──────────────┐     ┌──────────────┐
            │  SUCCESS     │     │  BLOCKER     │     │  FAILURE     │
            └──────────────┘     └──────────────┘     └──────────────┘
                    |                     |                     |
                    v                     v                     v
        ┌────────────────────┐  ┌────────────────────┐ ┌────────────────────┐
        │ Post completion    │  │ Alert to Slack     │ │ Attempt recovery   │
        │ to Slack thread    │  │ Ask for human help │ │ or escalate        │
        │ + #synapse-wins    │  │                    │ │                    │
        └────────────────────┘  └────────────────────┘ └────────────────────┘
```

---

## 8. IMPLEMENTATION CHECKLIST

### Phase 1: Core Infrastructure
- [ ] Slack message parser (intent detection, entity extraction)
- [ ] Complexity assessment algorithm
- [ ] Agent team mapping database (intent × complexity → agents)
- [ ] Context builder (Slack → agent context)
- [ ] Smart hooks integration (progress reporting)

### Phase 2: Spawning Logic
- [ ] Spawning strategy selector (immediate/confirm/refine)
- [ ] Agent spawn instruction generator
- [ ] Execution pattern handler (sequential/parallel/coordinated/hierarchical)
- [ ] Resource limit calculator
- [ ] Approval mechanism (Slack reactions/buttons)

### Phase 3: Coordination
- [ ] Dependency resolver (linear/tree/partial)
- [ ] Handoff protocol executor (sequential/parallel/converging/conditional)
- [ ] Failure detection and recovery
- [ ] Human checkpoint manager
- [ ] Thread management (reply/subthread/routing)

### Phase 4: Reporting
- [ ] Event classification (critical/progress/optional)
- [ ] Frequency calculator (per task complexity)
- [ ] Slack message formatter (templates)
- [ ] Rate limiter integration (smart hooks)
- [ ] Multi-channel routing

### Phase 5: Testing & Validation
- [ ] Unit tests for parser
- [ ] Integration tests for full workflow
- [ ] Slack bot testing environment
- [ ] Performance benchmarks
- [ ] User acceptance testing

### Phase 6: Documentation
- [ ] User guide (how to request work via Slack)
- [ ] Agent selection reference
- [ ] Troubleshooting guide
- [ ] Example workflows

---

## 9. EXAMPLE SCENARIOS

### Scenario 1: Simple Bug Fix
**Slack Message**: "The login endpoint is broken, returns 401 even with valid credentials"

**System Response**:
1. Parse: intent=fix_bug, complexity=simple, scope=backend
2. Select: backend-dev + tester
3. Strategy: immediate (2 agents, low risk)
4. Execute: Spawn agents in one message
5. Report: Work started → Progress (backend done) → Test results → Completed

**Timeline**: 15-30 minutes

---

### Scenario 2: Medium Feature
**Slack Message**: "Add a forgot password feature with email reset link"

**System Response**:
1. Parse: intent=build_feature, complexity=medium, scope=fullstack
2. Select: agent-organizer + system-architect + backend-dev + coder + tester + documentation-engineer
3. Strategy: confirm_first (6 agents, medium risk)
4. Propose: Post plan to Slack, wait for 👍
5. Execute: Organizer coordinates agents in pipeline pattern
6. Report: Work started → Design done → Backend done → Frontend done → Tests pass → Completed

**Timeline**: 4-8 hours

---

### Scenario 3: Complex Investigation
**Slack Message**: "Production performance degraded by 40% since last deploy, need root cause analysis"

**System Response**:
1. Parse: intent=investigate, complexity=complex, scope=performance
2. Select: multi-agent-coordinator + researcher + code-analyzer + performance-monitor + error-coordinator + knowledge-synthesizer
3. Strategy: confirm_first (6 agents, high impact)
4. Propose: Investigation plan, wait for approval
5. Execute: Hierarchical coordination
   - researcher: analyze deployment diff
   - code-analyzer: identify hot paths
   - performance-monitor: collect metrics
   - error-coordinator: check error logs
   - knowledge-synthesizer: aggregate findings
6. Report: Work started → Research findings → Code analysis → Metrics → Root cause identified → Recommendations

**Timeline**: 2-4 hours

---

## 10. METRICS & OPTIMIZATION

### Success Metrics
- **Accuracy**: Agent selection accuracy > 95% (correct agents for task)
- **Speed**: Time from Slack message to first agent spawned < 10 seconds
- **Completion Rate**: Tasks completed without human intervention > 90%
- **User Satisfaction**: Positive reactions to completed work > 85%

### Optimization Opportunities
1. **Machine Learning**: Train model on historical Slack messages → agent selections → outcomes
2. **Context Caching**: Cache channel context, user preferences, common patterns
3. **Predictive Spawning**: Pre-spawn common agent combinations (backend-dev + tester)
4. **Smart Batching**: Combine related Slack requests into single coordinated effort
5. **Feedback Loop**: Learn from successful/failed agent combinations

---

**END OF SPECIFICATION**

This design provides a complete framework for intelligent agent orchestration from Slack messages, leveraging Claude Code's Task tool for execution and smart hooks for zero-token communication.
