# Slack Webhook Listener Architecture

## Overview

This document describes the architecture for handling Slack interactive approvals in the Synapse project. The system enables Claude Code hooks to request human approval for sensitive operations through Slack interactive messages.

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                         Claude Code Session                         │
│                                                                     │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  Hook Script (.claude/hooks/slack-approval.sh)               │  │
│  │                                                               │  │
│  │  1. Generate unique approval_id                              │  │
│  │  2. Post interactive message to Slack                        │  │
│  │  3. Create pending state file                                │  │
│  │  4. Poll state file for decision (2s interval, 5min timeout) │  │
│  │  5. Return JSON decision to Claude                           │  │
│  │  6. Cleanup state file                                       │  │
│  └────────────┬─────────────────────────────────────────┬────────┘  │
│               │                                         │            │
│               │ Write state                    Read state│           │
│               ▼                                         ▼            │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │      State Directory (.claude/hooks/.approval-state/)       │   │
│  │                                                              │   │
│  │  {approval_id}.json:                                        │   │
│  │  {                                                           │   │
│  │    "approval_id": "uuid",                                   │   │
│  │    "decision": "pending|approved|denied",                   │   │
│  │    "timestamp": 1234567890,                                 │   │
│  │    "metadata": { "command": "...", "user_id": "..." }       │   │
│  │  }                                                           │   │
│  └───────────────────────────▲──────────────────────────────────┘  │
└────────────────────────────────│─────────────────────────────────────┘
                                 │
                                 │ Update state (atomic write)
                                 │
┌────────────────────────────────┴─────────────────────────────────────┐
│                    Webhook Server (Port 3001)                        │
│                     (scripts/slack-webhook-server.js)                │
│                                                                      │
│  ┌────────────────────────────────────────────────────────────────┐ │
│  │  Bolt.js App                                                   │ │
│  │                                                                 │ │
│  │  app.action('approve_action', async ({ ack, action, ... }) => {│ │
│  │    1. Acknowledge action (<3s)                                 │ │
│  │    2. Validate approval_id                                     │ │
│  │    3. Atomically update state file:                            │ │
│  │       - Write to temp file                                     │ │
│  │       - Rename to {approval_id}.json                           │ │
│  │    4. Update Slack message (buttons → result)                  │ │
│  │  })                                                             │ │
│  │                                                                 │ │
│  │  app.action('deny_action', ...)  // Same flow for deny        │ │
│  │                                                                 │ │
│  │  Periodic cleanup (every 5 minutes):                           │ │
│  │    - Delete state files older than 10 minutes                  │ │
│  └────────────────────────────────────────────────────────────────┘ │
│                                                                      │
│  Express middleware:                                                 │
│    - Slack signature verification                                   │
│    - JSON body parsing                                              │
│    - Error handling & logging                                       │
└──────────────────────────────┬───────────────────────────────────────┘
                               │
                               │ Interactive message actions
                               │
┌──────────────────────────────▼───────────────────────────────────────┐
│                         Slack Workspace                              │
│                                                                      │
│  #synapse-approvals channel                                          │
│                                                                      │
│  ┌────────────────────────────────────────────────────────────────┐ │
│  │ 🔐 Approval Required                                           │ │
│  │                                                                 │ │
│  │ Command: rm -rf /tmp/cache                                     │ │
│  │ Reason: Cleanup temporary files                                │ │
│  │ Session: Claude Code - chris@synapse                           │ │
│  │                                                                 │ │
│  │ [✅ Approve]  [❌ Deny]                                         │ │
│  └────────────────────────────────────────────────────────────────┘ │
│                                                                      │
│  User clicks button → Webhook server receives action                │
└──────────────────────────────────────────────────────────────────────┘
```

## Component Design

### 1. Webhook Server (`scripts/slack-webhook-server.js`)

**Technology**: Node.js with `@slack/bolt` framework

**Responsibilities**:
- Listen for Slack interactive message actions
- Validate Slack request signatures
- Manage approval state with atomic file operations
- Update Slack messages with approval results
- Cleanup expired state files

**Key Implementation Details**:

```javascript
const { App } = require('@slack/bolt');
const fs = require('fs').promises;
const path = require('path');
const crypto = require('crypto');

const STATE_DIR = '.claude/hooks/.approval-state';
const APPROVAL_TIMEOUT = 5 * 60 * 1000; // 5 minutes

// Atomic state write
async function updateApprovalState(approvalId, decision, metadata) {
  const stateFile = path.join(STATE_DIR, `${approvalId}.json`);
  const tempFile = `${stateFile}.tmp`;

  const state = {
    approval_id: approvalId,
    decision: decision, // 'approved' | 'denied' | 'pending'
    timestamp: Date.now(),
    metadata: metadata || {}
  };

  // Atomic write: write to temp, then rename
  await fs.writeFile(tempFile, JSON.stringify(state, null, 2));
  await fs.rename(tempFile, stateFile);
}

// Button click handlers
app.action('approve_action', async ({ ack, action, body, client }) => {
  await ack(); // Must acknowledge within 3 seconds

  const approvalId = action.value;

  // Update state file
  await updateApprovalState(approvalId, 'approved', {
    user_id: body.user.id,
    user_name: body.user.name,
    timestamp: Date.now()
  });

  // Update Slack message
  await client.chat.update({
    channel: body.channel.id,
    ts: body.message.ts,
    text: '✅ Approved',
    blocks: [/* updated blocks showing approval */]
  });
});

app.action('deny_action', async ({ ack, action, body, client }) => {
  // Similar to approve, but set decision to 'denied'
});

// Periodic cleanup of expired state
setInterval(async () => {
  const files = await fs.readdir(STATE_DIR);
  const now = Date.now();

  for (const file of files) {
    if (!file.endsWith('.json')) continue;

    const filePath = path.join(STATE_DIR, file);
    const stats = await fs.stat(filePath);

    // Delete files older than 10 minutes
    if (now - stats.mtimeMs > APPROVAL_TIMEOUT * 2) {
      await fs.unlink(filePath);
    }
  }
}, 5 * 60 * 1000); // Every 5 minutes
```

### 2. Hook Script (`.claude/hooks/slack-approval.sh`)

**Technology**: Bash script with `curl` and `jq`

**Responsibilities**:
- Generate unique approval IDs
- Post interactive messages to Slack
- Poll state file for user decision
- Return structured JSON to Claude Code
- Cleanup state on completion/timeout

**Key Implementation Details**:

```bash
#!/bin/bash

# Generate unique approval ID
APPROVAL_ID=$(uuidgen)
STATE_FILE=".claude/hooks/.approval-state/${APPROVAL_ID}.json"
TIMEOUT=300  # 5 minutes
POLL_INTERVAL=2  # seconds

# Initialize state file
cat > "$STATE_FILE" <<EOF
{
  "approval_id": "$APPROVAL_ID",
  "decision": "pending",
  "timestamp": $(date +%s),
  "metadata": {
    "command": "$1",
    "reason": "$2",
    "session": "$(whoami)@$(hostname)"
  }
}
EOF

# Post interactive message to Slack
CHANNEL="#synapse-approvals"
MESSAGE=$(cat <<EOF
{
  "channel": "$CHANNEL",
  "text": "🔐 Approval Required",
  "blocks": [
    {
      "type": "section",
      "text": {
        "type": "mrkdwn",
        "text": "*🔐 Approval Required*\n\n*Command:* \`$1\`\n*Reason:* $2\n*Session:* $(whoami)@$(hostname)"
      }
    },
    {
      "type": "actions",
      "elements": [
        {
          "type": "button",
          "text": {"type": "plain_text", "text": "✅ Approve"},
          "style": "primary",
          "action_id": "approve_action",
          "value": "$APPROVAL_ID"
        },
        {
          "type": "button",
          "text": {"type": "plain_text", "text": "❌ Deny"},
          "style": "danger",
          "action_id": "deny_action",
          "value": "$APPROVAL_ID"
        }
      ]
    }
  ]
}
EOF
)

curl -X POST -H "Content-type: application/json" \
  -H "Authorization: Bearer $SLACK_BOT_TOKEN" \
  -d "$MESSAGE" \
  https://slack.com/api/chat.postMessage

# Poll for decision
START_TIME=$(date +%s)
while true; do
  CURRENT_TIME=$(date +%s)
  ELAPSED=$((CURRENT_TIME - START_TIME))

  if [ $ELAPSED -gt $TIMEOUT ]; then
    # Timeout
    rm -f "$STATE_FILE"
    echo '{"approved": false, "reason": "timeout", "timeout_seconds": '$TIMEOUT'}'
    exit 1
  fi

  if [ -f "$STATE_FILE" ]; then
    DECISION=$(jq -r '.decision' "$STATE_FILE")

    if [ "$DECISION" == "approved" ]; then
      USER_ID=$(jq -r '.metadata.user_id' "$STATE_FILE")
      rm -f "$STATE_FILE"
      echo '{"approved": true, "approved_by": "'$USER_ID'"}'
      exit 0
    elif [ "$DECISION" == "denied" ]; then
      USER_ID=$(jq -r '.metadata.user_id' "$STATE_FILE")
      rm -f "$STATE_FILE"
      echo '{"approved": false, "reason": "denied", "denied_by": "'$USER_ID'"}'
      exit 1
    fi
  fi

  sleep $POLL_INTERVAL
done
```

### 3. State File Management

**Location**: `.claude/hooks/.approval-state/`

**File Naming**: `{approval_id}.json`

**State Schema**:
```typescript
interface ApprovalState {
  approval_id: string;        // UUID
  decision: 'pending' | 'approved' | 'denied';
  timestamp: number;          // Unix timestamp (ms)
  metadata: {
    command?: string;         // Command requiring approval
    reason?: string;          // Human-readable reason
    session?: string;         // User@host identifier
    user_id?: string;         // Slack user who responded
    user_name?: string;       // Slack user name
  };
}
```

**Lifecycle**:
1. **Creation**: Hook script creates with `decision: 'pending'`
2. **Update**: Webhook server atomically updates with approval/denial
3. **Polling**: Hook script reads every 2 seconds
4. **Cleanup**: Hook script deletes on completion, webhook server purges expired files

## Integration with Existing Hooks

### `.claude/hooks/interactive-slack.sh`

This is the primary entry point for command approval workflow:

```bash
#!/bin/bash
# Wrapper that integrates with slack-approval.sh

COMMAND="$1"
REASON="${2:-Requires manual approval}"

# Request approval
RESULT=$(bash .claude/hooks/slack-approval.sh "$COMMAND" "$REASON")

# Parse result
APPROVED=$(echo "$RESULT" | jq -r '.approved')

if [ "$APPROVED" == "true" ]; then
  # Execute command
  eval "$COMMAND"
  echo "Command executed successfully"
else
  REASON=$(echo "$RESULT" | jq -r '.reason')
  echo "Command denied: $REASON" >&2
  exit 1
fi
```

### Example Usage from Claude Code

```javascript
// In a Claude Code agent task
Task("System Admin",
  "Use interactive approval for dangerous operations: " +
  "bash .claude/hooks/interactive-slack.sh 'rm -rf /tmp/cache' 'Cleanup temp files'",
  "coder")
```

## Security Considerations

### 1. Slack Signature Verification

The webhook server MUST verify that requests come from Slack:

```javascript
const crypto = require('crypto');

function verifySlackSignature(req) {
  const slackSignature = req.headers['x-slack-signature'];
  const timestamp = req.headers['x-slack-request-timestamp'];
  const body = JSON.stringify(req.body);

  // Prevent replay attacks (timestamp > 5 minutes old)
  if (Math.abs(Date.now() / 1000 - timestamp) > 300) {
    return false;
  }

  // Verify signature
  const sigBasestring = `v0:${timestamp}:${body}`;
  const mySignature = 'v0=' + crypto
    .createHmac('sha256', process.env.SLACK_SIGNING_SECRET)
    .update(sigBasestring)
    .digest('hex');

  return crypto.timingSafeEqual(
    Buffer.from(mySignature),
    Buffer.from(slackSignature)
  );
}
```

### 2. Approval ID Validation

- Use cryptographically secure UUIDs
- Validate format before processing
- Check existence before updating state

### 3. State File Permissions

```bash
# Create state directory with restricted permissions
mkdir -p .claude/hooks/.approval-state
chmod 700 .claude/hooks/.approval-state

# State files are readable only by owner
chmod 600 .claude/hooks/.approval-state/*.json
```

### 4. Command Sanitization

The hook script should sanitize displayed commands to prevent injection attacks in Slack messages:

```bash
# Escape special characters for Slack markdown
SAFE_COMMAND=$(echo "$COMMAND" | sed 's/`/\\`/g' | sed 's/\*/\\*/g')
```

## Error Handling

### Webhook Server Errors

| Error | Handling |
|-------|----------|
| Slack API failure | Retry with exponential backoff (max 3 retries) |
| State file write failure | Log error, respond with 500 status |
| Invalid approval ID | Respond with 400 status, log warning |
| Signature verification fails | Respond with 401 status, log security alert |

### Hook Script Errors

| Error | Handling |
|-------|----------|
| State file missing | Continue polling (may be race condition) |
| Timeout reached | Return `{"approved": false, "reason": "timeout"}` |
| Invalid JSON | Treat as pending, continue polling |
| Slack API failure | Return error JSON, suggest manual execution |

## Performance Characteristics

### Latency

- **Webhook response**: <100ms (signature verification + state update)
- **Slack message update**: 200-500ms (Slack API latency)
- **Hook polling interval**: 2 seconds
- **Approval detection**: 2-4 seconds (average 1 poll interval)

### Resource Usage

- **Webhook server memory**: ~50MB (Node.js + Bolt.js)
- **State file size**: ~500 bytes per approval
- **Concurrent approvals**: Unlimited (file-based isolation)
- **Disk I/O**: <10ms per atomic write/read

### Scalability

- **Max approvals/minute**: Limited by Slack rate limits (~1 message/second)
- **State cleanup overhead**: Negligible (runs every 5 minutes)
- **Polling overhead**: O(1) per approval, no cross-approval interference

## Deployment

### Prerequisites

1. **Slack App Configuration**:
   - Create Slack app with interactive components enabled
   - Set Request URL: `https://your-domain.com/slack/events`
   - Add bot token scopes: `chat:write`, `chat:update`
   - Install app to workspace

2. **Environment Variables**:
   ```bash
   export SLACK_BOT_TOKEN="xoxb-your-bot-token"
   export SLACK_SIGNING_SECRET="your-signing-secret"
   export SLACK_APPROVALS_CHANNEL="#synapse-approvals"
   ```

3. **Dependencies**:
   ```bash
   npm install @slack/bolt express
   ```

### Starting the Webhook Server

```bash
# Development
node scripts/slack-webhook-server.js

# Production (with PM2)
pm2 start scripts/slack-webhook-server.js --name slack-webhook

# Production (with systemd)
sudo systemctl start slack-webhook.service
```

### Systemd Service Configuration

Create `/etc/systemd/system/slack-webhook.service`:

```ini
[Unit]
Description=Slack Webhook Server for Synapse Approvals
After=network.target

[Service]
Type=simple
User=synapse
WorkingDirectory=/path/to/synapse
Environment="SLACK_BOT_TOKEN=xoxb-..."
Environment="SLACK_SIGNING_SECRET=..."
Environment="NODE_ENV=production"
ExecStart=/usr/bin/node scripts/slack-webhook-server.js
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

## Testing Strategy

### Unit Tests

```javascript
// Test atomic state updates
describe('updateApprovalState', () => {
  it('should atomically write state file', async () => {
    const approvalId = 'test-uuid';
    await updateApprovalState(approvalId, 'approved', {});

    const state = JSON.parse(await fs.readFile(
      `.approval-state/${approvalId}.json`, 'utf8'
    ));

    expect(state.decision).toBe('approved');
  });
});

// Test signature verification
describe('verifySlackSignature', () => {
  it('should reject old timestamps', () => {
    const req = {
      headers: {
        'x-slack-request-timestamp': Date.now() / 1000 - 400,
        'x-slack-signature': 'v0=...'
      }
    };
    expect(verifySlackSignature(req)).toBe(false);
  });
});
```

### Integration Tests

```bash
# Test full approval workflow
./.claude/hooks/test-approval-workflow.sh

# Test timeout handling
APPROVAL_TIMEOUT=5 ./.claude/hooks/slack-approval.sh "echo test" "Test" &
sleep 10  # Wait for timeout
# Should return timeout error
```

### Load Testing

```javascript
// Simulate 100 concurrent approvals
const approvals = Array(100).fill().map((_, i) => {
  return requestApproval(`test-command-${i}`, `Test ${i}`);
});

const results = await Promise.allSettled(approvals);
// Verify all handled correctly
```

## Monitoring and Observability

### Metrics to Track

1. **Approval latency**: Time from request to decision
2. **Timeout rate**: Percentage of approvals that timeout
3. **Denial rate**: Percentage of approvals denied
4. **Webhook errors**: Failed signature verifications, API errors
5. **State file count**: Current number of pending approvals

### Logging

```javascript
// Webhook server logging
const logger = {
  info: (msg, meta) => console.log(JSON.stringify({ level: 'info', msg, ...meta })),
  error: (msg, meta) => console.error(JSON.stringify({ level: 'error', msg, ...meta }))
};

app.action('approve_action', async ({ ack, action, body }) => {
  const startTime = Date.now();

  try {
    await ack();
    await updateApprovalState(action.value, 'approved', {...});

    logger.info('Approval processed', {
      approval_id: action.value,
      user: body.user.name,
      latency_ms: Date.now() - startTime
    });
  } catch (error) {
    logger.error('Approval failed', {
      approval_id: action.value,
      error: error.message
    });
  }
});
```

## Future Enhancements

### Phase 2 Features

1. **Approval History**: Store all approvals in database for audit trail
2. **Multi-User Approvals**: Require N approvals from specific users/roles
3. **Approval Templates**: Pre-configured approval workflows for common operations
4. **Slack Threads**: Group related approvals in threads
5. **Mobile Notifications**: Push notifications for urgent approvals

### Phase 3 Features

1. **AI-Assisted Risk Assessment**: Automatically categorize commands by risk level
2. **Approval Delegation**: Allow users to delegate approval authority
3. **Scheduled Approvals**: Pre-approve commands for specific time windows
4. **Integration with RBAC**: Tie approvals to role-based access control
5. **Analytics Dashboard**: Visualize approval patterns and bottlenecks

## References

- [Slack Bolt.js Documentation](https://slack.dev/bolt-js/)
- [Slack Interactive Components](https://api.slack.com/messaging/interactivity)
- [Slack Security Best Practices](https://api.slack.com/authentication/verifying-requests-from-slack)
- [Node.js File System Atomicity](https://nodejs.org/api/fs.html#file-system-flags)

## Appendix: Complete Code Examples

See:
- `scripts/slack-webhook-server.js` - Full webhook server implementation
- `.claude/hooks/slack-approval.sh` - Full hook script implementation
- `.claude/hooks/interactive-slack.sh` - Workflow wrapper script
- `tests/integration/approval-workflow.test.js` - Integration tests
