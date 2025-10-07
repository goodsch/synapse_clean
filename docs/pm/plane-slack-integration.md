# Plane-Slack Integration Guide

**Version**: 1.0
**Last Updated**: 2025-09-30
**Purpose**: Complete guide for integrating Plane project management with Slack communication

---

## 🎯 Integration Overview

This guide connects Plane (project management) with Slack (team communication) to create seamless workflow automation where:
- Plane issue updates post to Slack channels
- Slack commands create and query Plane issues
- MCP tools enable Claude Code to manage both systems
- Automated workflows reduce manual status updates

---

## 📋 Prerequisites

### Plane Setup
- **URL**: http://192.168.86.60:8887
- **Workspace**: synapse
- **Project ID**: 67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13
- **Project Identifier**: SYNAP
- **API Key**: plane_api_CqG2o6Xw8EBXnvJJA3V3iw

### Slack Setup
- Workspace created
- Bot user created with appropriate permissions
- Incoming webhooks configured
- Slash commands registered

### MCP Tools Available
```javascript
// Plane MCP tools
mcp__plane__create_issue
mcp__plane__update_issue
mcp__plane__get_issue_using_readable_identifier
mcp__plane__list_modules
mcp__plane__list_labels
mcp__plane__list_states

// Slack MCP tools
mcp__slack-block-mcp__post_interactive_message
mcp__slack-block-mcp__create_modal
mcp__slack-block-mcp__create_progress_tracker
mcp__slack-block-mcp__update_progress
```

---

## 🔗 Integration Architecture

### Data Flow

```
┌─────────────────────────────────────────────────────────────┐
│                       USER ACTIONS                           │
└───────────────┬─────────────────────────────────────────────┘
                │
        ┌───────┴───────┐
        │               │
        ▼               ▼
   ┌────────┐      ┌────────┐
   │  Plane │      │ Slack  │
   │  Web   │      │  App   │
   └────┬───┘      └───┬────┘
        │              │
        ▼              ▼
   ┌────────────────────────┐
   │   Plane API Server     │
   │   (192.168.86.60:8887) │
   └─────────┬──────────────┘
             │
             ▼
   ┌─────────────────────────┐
   │  Claude Code MCP Tools  │
   │  - mcp__plane__*        │
   │  - mcp__slack-block-*   │
   └─────────┬───────────────┘
             │
      ┌──────┴──────┐
      │             │
      ▼             ▼
┌──────────┐  ┌──────────┐
│  Plane   │  │  Slack   │
│ Updates  │  │ Messages │
└──────────┘  └──────────┘
```

### Integration Points

1. **Issue Creation** → Slack notification
2. **Issue Status Change** → Slack update
3. **Slack Command** → Plane query/action
4. **Automated Progress** → Both systems updated
5. **Sprint Events** → Coordinated notifications

---

## 🚀 Quick Start Integration

### Step 1: Test Plane Connection

```javascript
// Verify Plane API access
mcp__plane__get_user()

// List project modules
mcp__plane__list_modules({
  project_id: "67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13"
})

// Get issue by ID
mcp__plane__get_issue_using_readable_identifier({
  project_identifier: "SYNAP",
  issue_identifier: "1"
})
```

### Step 2: Test Slack Connection

```javascript
// Send test message
mcp__slack-block-mcp__post_interactive_message({
  channel: "#synapse-status",
  text: "Integration Test",
  blocks: [
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: "✅ Slack integration working!"
      }
    }
  ]
})
```

### Step 3: Create First Integrated Workflow

```javascript
// Create issue in Plane
const issue = await mcp__plane__create_issue({
  project_id: "67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13",
  issue_data: {
    name: "Test Integration Issue",
    description_html: "<p>Testing Plane-Slack integration</p>",
    priority: "medium",
    labels: ["backend"]
  }
});

// Notify in Slack
await mcp__slack-block-mcp__post_interactive_message({
  channel: "#synapse-status",
  text: "New Issue Created",
  blocks: [
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: `📝 *New Issue Created*\n\n*[${issue.project_detail.identifier}-${issue.sequence_id}]* ${issue.name}`
      }
    },
    {
      type: "actions",
      elements: [
        {
          type: "button",
          text: { type: "plain_text", text: "View in Plane" },
          url: `http://192.168.86.60:8887/synapse/projects/${issue.project}/issues/${issue.id}`
        }
      ]
    }
  ]
});
```

---

## 📊 Automated Workflows

### Workflow 1: Issue Created Notification

**Trigger**: New Plane issue created
**Action**: Post to Slack with details and action buttons

```javascript
async function notifyIssueCreated(issue) {
  const channel = determineChannel(issue); // Based on labels/module

  await mcp__slack-block-mcp__post_interactive_message({
    channel,
    text: `New Issue: ${issue.name}`,
    blocks: [
      {
        type: "header",
        text: { type: "plain_text", text: "📝 New Issue Created" }
      },
      {
        type: "section",
        fields: [
          { type: "mrkdwn", text: `*Issue:*\n[SYNAP-${issue.sequence_id}]` },
          { type: "mrkdwn", text: `*Priority:*\n${getPriorityEmoji(issue.priority)} ${issue.priority}` },
          { type: "mrkdwn", text: `*Module:*\n${issue.module?.name || 'Unassigned'}` },
          { type: "mrkdwn", text: `*Labels:*\n${issue.labels.map(l => l.name).join(', ')}` }
        ]
      },
      {
        type: "section",
        text: { type: "mrkdwn", text: `*${issue.name}*\n${stripHtml(issue.description_html)}` }
      },
      {
        type: "actions",
        elements: [
          {
            type: "button",
            text: { type: "plain_text", text: "🔗 View in Plane" },
            url: getPlaneIssueUrl(issue),
            style: "primary"
          },
          {
            type: "button",
            text: { type: "plain_text", text: "🙋 Claim Issue" },
            value: `claim_${issue.id}`
          }
        ]
      }
    ]
  });
}

function determineChannel(issue) {
  // Route to appropriate channel based on context
  const labelNames = issue.labels.map(l => l.name);

  if (labelNames.includes('critical') || labelNames.includes('bug')) {
    return '#synapse-alerts';
  }
  if (labelNames.includes('backend')) {
    return '#synapse-backend';
  }
  if (labelNames.includes('frontend')) {
    return '#synapse-frontend';
  }
  if (labelNames.includes('database')) {
    return '#synapse-database';
  }

  return '#synapse-dev'; // Default
}
```

### Workflow 2: Status Change Update

**Trigger**: Issue status changed in Plane
**Action**: Update progress tracker in Slack

```javascript
async function notifyStatusChange(issue, oldState, newState) {
  // Determine channel based on visibility
  const channel = oldState.group === 'backlog' ? '#synapse-planning' : '#synapse-status';

  await mcp__slack-block-mcp__post_interactive_message({
    channel,
    text: `Issue Status Updated: ${issue.name}`,
    blocks: [
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `📊 *Status Update*\n\n*[SYNAP-${issue.sequence_id}]* ${issue.name}\n\n${getStateEmoji(oldState)} ${oldState.name} → ${getStateEmoji(newState)} ${newState.name}`
        }
      },
      {
        type: "context",
        elements: [
          { type: "mrkdwn", text: `Updated by ${issue.updated_by?.display_name || 'System'}` },
          { type: "mrkdwn", text: `<${getPlaneIssueUrl(issue)}|View in Plane>` }
        ]
      }
    ]
  });

  // If completed, also post to wins channel
  if (newState.group === 'completed') {
    await mcp__slack-block-mcp__post_interactive_message({
      channel: '#synapse-wins',
      text: `Issue Completed: ${issue.name}`,
      blocks: [
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: `🎉 *Issue Completed!*\n\n*[SYNAP-${issue.sequence_id}]* ${issue.name}\n\nGreat work ${issue.assignees.map(a => `<@${a.id}>`).join(', ')}! 🚀`
          }
        }
      ]
    });
  }
}

function getStateEmoji(state) {
  const emojiMap = {
    'backlog': '📋',
    'unstarted': '⏸️',
    'started': '🔄',
    'completed': '✅',
    'cancelled': '❌'
  };
  return emojiMap[state.group] || '📌';
}
```

### Workflow 3: Sprint Progress Tracker

**Trigger**: Sprint starts, updates hourly
**Action**: Maintain live progress tracker in Slack

```javascript
async function createSprintProgressTracker(sprint) {
  const trackerId = await mcp__slack-block-mcp__create_progress_tracker({
    channel: '#synapse-progress',
    title: `Sprint ${sprint.name}`,
    total_steps: sprint.total_issues,
    estimated_duration: calculateSprintDuration(sprint)
  });

  // Store tracker ID for updates
  return trackerId;
}

async function updateSprintProgress(sprint, trackerId) {
  const completedIssues = sprint.completed_issues;
  const totalIssues = sprint.total_issues;
  const percentage = (completedIssues / totalIssues) * 100;

  const statusText = `${completedIssues}/${totalIssues} issues completed | ` +
                    `${sprint.started_issues} in progress | ` +
                    `${sprint.unstarted_issues} remaining`;

  await mcp__slack-block-mcp__update_progress({
    progress_id: trackerId,
    percentage,
    status_text: statusText
  });
}
```

### Workflow 4: Daily Standup Automation

**Trigger**: 9:00 AM daily (weekdays)
**Action**: Collect status from Plane, post to Slack

```javascript
async function postDailyStandup() {
  // Get all in-progress issues
  const issues = await getInProgressIssues();

  // Group by assignee
  const byAssignee = groupBy(issues, i => i.assignees[0]?.id);

  // Create standup message
  const blocks = [
    {
      type: "header",
      text: { type: "plain_text", text: "☀️ Daily Standup" }
    },
    {
      type: "section",
      text: { type: "mrkdwn", text: `*${new Date().toLocaleDateString()}*\n\nCurrent Sprint Progress:` }
    }
  ];

  // Add each team member's work
  for (const [userId, userIssues] of Object.entries(byAssignee)) {
    blocks.push({
      type: "section",
      text: {
        type: "mrkdwn",
        text: `*<@${userId}>* (${userIssues.length} issues)\n` +
              userIssues.map(i => `• [SYNAP-${i.sequence_id}] ${i.name}`).join('\n')
      }
    });
  }

  blocks.push({
    type: "context",
    elements: [
      { type: "mrkdwn", text: "💬 Reply in thread with your daily update" }
    ]
  });

  await mcp__slack-block-mcp__post_interactive_message({
    channel: '#synapse-status',
    text: 'Daily Standup',
    blocks
  });
}
```

### Workflow 5: Blocker Escalation

**Trigger**: Issue labeled as "blocked"
**Action**: Alert team leads with escalation

```javascript
async function escalateBlocker(issue) {
  await mcp__slack-block-mcp__post_interactive_message({
    channel: '#synapse-alerts',
    text: `Blocker Alert: ${issue.name}`,
    blocks: [
      {
        type: "header",
        text: { type: "plain_text", text: "🚧 Blocker Alert" }
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*[SYNAP-${issue.sequence_id}]* ${issue.name}\n\n` +
                `*Assigned:* ${issue.assignees.map(a => `<@${a.id}>`).join(', ')}\n` +
                `*Module:* ${issue.module?.name}\n` +
                `*Impact:* ${calculateImpact(issue)}`
        }
      },
      {
        type: "section",
        fields: [
          { type: "mrkdwn", text: `*Blocker Reason:*\n${getBlockerReason(issue)}` },
          { type: "mrkdwn", text: `*Possible Solutions:*\n${getPossibleSolutions(issue)}` }
        ]
      },
      {
        type: "actions",
        elements: [
          {
            type: "button",
            text: { type: "plain_text", text: "🔓 Help Unblock" },
            style: "primary"
          },
          {
            type: "button",
            text: { type: "plain_text", text: "📋 View in Plane" },
            url: getPlaneIssueUrl(issue)
          }
        ]
      }
    ]
  });

  // Also DM the team lead
  await dmTeamLead(issue.module?.lead, issue);
}
```

---

## 🎛️ Claude Code Integration Patterns

### Pattern 1: Issue Creation with Notification

```javascript
// When Claude Code creates an issue, automatically notify Slack
async function createIssueWithNotification(issueData) {
  // Create in Plane
  const issue = await mcp__plane__create_issue({
    project_id: "67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13",
    issue_data: issueData
  });

  // Notify in Slack
  await mcp__slack-block-mcp__post_interactive_message({
    channel: determineChannel(issue),
    text: `New issue: ${issue.name}`,
    blocks: createIssueBlocks(issue)
  });

  return issue;
}
```

### Pattern 2: Batch Updates with Progress

```javascript
// When processing multiple issues, show live progress
async function batchUpdateIssuesWithProgress(issueIds, updates) {
  // Create progress tracker
  const trackerId = await mcp__slack-block-mcp__create_progress_tracker({
    channel: '#synapse-progress',
    title: 'Batch Issue Update',
    total_steps: issueIds.length
  });

  // Process each issue
  for (let i = 0; i < issueIds.length; i++) {
    await mcp__plane__update_issue({
      project_id: "67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13",
      issue_id: issueIds[i],
      issue_data: updates
    });

    // Update progress
    await mcp__slack-block-mcp__update_progress({
      progress_id: trackerId,
      percentage: ((i + 1) / issueIds.length) * 100,
      status_text: `Updated ${i + 1}/${issueIds.length} issues`
    });
  }

  // Final notification
  await mcp__slack-block-mcp__post_interactive_message({
    channel: '#synapse-status',
    text: 'Batch update complete',
    blocks: [{
      type: "section",
      text: { type: "mrkdwn", text: `✅ Updated ${issueIds.length} issues successfully` }
    }]
  });
}
```

### Pattern 3: Error Handling with Alerts

```javascript
// When operations fail, alert team
async function safeExecuteWithAlert(operation, context) {
  try {
    const result = await operation();
    return result;
  } catch (error) {
    // Log error
    console.error(`Operation failed: ${context}`, error);

    // Alert in Slack
    await mcp__slack-block-mcp__post_interactive_message({
      channel: '#synapse-alerts',
      text: 'Operation Failed',
      blocks: [
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: `⚠️ *Operation Failed*\n\n` +
                  `*Context:* ${context}\n` +
                  `*Error:* ${error.message}\n` +
                  `*Time:* ${new Date().toISOString()}`
          }
        }
      ]
    });

    throw error;
  }
}
```

---

## 📋 CLAUDE.md Integration Requirements

### Mandatory Agent Spawning

Update CLAUDE.md to require these patterns:

```javascript
// ALWAYS spawn these agents for ANY significant work
[First Message]:
  // 1. Slack Communication Agent (MANDATORY)
  Task("Slack Communication Agent",
    "Monitor all work and post updates to Slack channels. " +
    "Use mcp__slack-block-mcp__post_interactive_message for: " +
    "- Task start in #synapse-status " +
    "- Progress updates in #synapse-progress " +
    "- Completions in #synapse-wins " +
    "- Blockers in #synapse-alerts " +
    "Format messages with Block Kit for rich formatting.",
    "general-purpose")

  // 2. Plane Project Manager (MANDATORY)
  Task("Plane Project Manager",
    "Create and update Plane issues for all work. " +
    "Use mcp__plane__* tools to: " +
    "- Create issues (project_id: 67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13) " +
    "- Update status as work progresses " +
    "- Add labels and priorities " +
    "- Link related issues " +
    "Always include Plane URLs in Slack messages.",
    "planner")

  // 3. Your specialized work agents
  Task("Backend Developer", "Implement feature...", "backend-dev")
```

### Communication Protocol

Every agent must:
1. **Start**: Post to #synapse-status announcing work
2. **Progress**: Update #synapse-progress every significant step
3. **Blocked**: Alert #synapse-alerts immediately
4. **Complete**: Post to #synapse-wins with summary
5. **Error**: Alert #synapse-alerts with details

---

## 🔧 Helper Functions

### Plane URL Builder

```javascript
function getPlaneIssueUrl(issue) {
  return `http://192.168.86.60:8887/synapse/projects/${issue.project}/issues/${issue.id}`;
}

function getPlaneModuleUrl(moduleId) {
  return `http://192.168.86.60:8887/synapse/projects/67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13/modules/${moduleId}`;
}
```

### Priority Helpers

```javascript
function getPriorityEmoji(priority) {
  const emojiMap = {
    'urgent': '🔴',
    'high': '🟠',
    'medium': '🟡',
    'low': '🟢',
    'none': '⚪'
  };
  return emojiMap[priority] || '⚪';
}
```

### HTML Stripper

```javascript
function stripHtml(html) {
  return html
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .trim()
    .substring(0, 200) + '...';
}
```

---

## 📊 Monitoring Integration Health

### Health Check Script

```javascript
async function checkIntegrationHealth() {
  const health = {
    plane: false,
    slack: false,
    timestamp: new Date().toISOString()
  };

  // Test Plane
  try {
    await mcp__plane__get_user();
    health.plane = true;
  } catch (error) {
    console.error('Plane health check failed:', error);
  }

  // Test Slack
  try {
    await mcp__slack-block-mcp__post_interactive_message({
      channel: '#synapse-monitoring',
      text: 'Health check',
      blocks: [{ type: "section", text: { type: "plain_text", text: "✅ Integration healthy" }}]
    });
    health.slack = true;
  } catch (error) {
    console.error('Slack health check failed:', error);
  }

  return health;
}
```

### Metrics to Track

- Issues created via Slack: Target > 30% of total
- Slack notifications sent: Target < 50 per day
- Response time to Slack messages: Target < 2 hours
- Integration errors: Target < 1% of operations

---

## 🚀 Next Steps

1. **Test Integration**: Run health checks and test workflows
2. **Train Team**: Share channel guides and bot commands
3. **Monitor Usage**: Track metrics and optimize workflows
4. **Iterate**: Gather feedback and improve automation
5. **Scale**: Add more integrations as team grows

---

**Related Docs**:
- `slack-structure.md` - Channel organization
- `slack-workflows.md` - Workflow templates
- `plane-audit.md` - Project structure