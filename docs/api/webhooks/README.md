# Slack Webhook API Documentation

## Table of Contents

1. [Overview](#overview)
2. [Quick Start](#quick-start)
3. [API Reference](#api-reference)
4. [Payload Schemas](#payload-schemas)
5. [Security](#security)
6. [Integration Examples](#integration-examples)
7. [Troubleshooting](#troubleshooting)
8. [Advanced Features](#advanced-features)

---

## Overview

The Synapse Slack Webhook system enables **interactive approvals** for sensitive operations triggered by Claude Code hooks. Users receive real-time approval requests in Slack and can approve/deny operations via button clicks, with decisions propagated back to the executing process.

### Key Features

- **Interactive Buttons**: Approve/deny operations directly in Slack
- **Real-time Processing**: Sub-second decision propagation via file-based state
- **Secure Validation**: HMAC-SHA256 request signature verification
- **Timeout Handling**: Automatic rejection after configurable timeout (default: 30s)
- **Audit Trail**: Complete logging of all approval decisions
- **Multiple Workflows**: Support for different approval types and requirements

### Architecture

```
┌───────────────────┐         ┌──────────────┐         ┌────────────────┐
│   Claude Code     │────────▶│  Slack API   │────────▶│  Webhook       │
│   Hook Script     │         │  (Post msg)  │         │  Server        │
└───────────────────┘         └──────────────┘         └────────────────┘
         │                                                      │
         │ Polls state file                                    │ Writes state
         │                                                      │
         └──────────────────────────────────────────────────────┘
                        State Directory
                  (.claude/hooks/.approval-state/)
```

---

## Quick Start

### Prerequisites

- **Node.js 16+** installed
- **Slack Bot Token** with permissions: `chat:write`, `chat:update`
- **Slack Signing Secret** from app settings
- **Port 3456** available (or configure custom port)

### Installation

```bash
# 1. Navigate to webhook server directory
cd scripts/webhook-server

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.example .env
# Edit .env with your Slack credentials

# 4. Start webhook server
npm start
```

### Slack App Configuration

1. **Create Slack App**: https://api.slack.com/apps
2. **Enable Interactive Components**:
   - Navigate to **Interactivity & Shortcuts**
   - Toggle **Interactivity** to **On**
   - Set **Request URL**: `https://your-domain.com/slack/interactions`
   - Click **Save Changes**
3. **Add Bot Scopes**:
   - Navigate to **OAuth & Permissions**
   - Add scopes: `chat:write`, `chat:update`
4. **Install App** to workspace and copy **Bot Token**

### Basic Usage

```bash
# Request approval for dangerous operation
RESULT=$(bash .claude/hooks/slack-approval.sh "rm -rf /tmp/cache" "Cleanup temporary files")

# Parse result
APPROVED=$(echo "$RESULT" | jq -r '.approved')

if [ "$APPROVED" == "true" ]; then
  echo "Approved! Executing command..."
  rm -rf /tmp/cache
else
  echo "Denied or timeout"
fi
```

---

## API Reference

### POST /slack/interactions

Receives interactive button clicks from Slack.

**Request Headers**:
```
Content-Type: application/json
X-Slack-Signature: v0=a2114d57b48eac39b9ad189dd8316235a7b4a8d21a10bd27519666489c69b503
X-Slack-Request-Timestamp: 1531420618
```

**Request Body** (Slack Block Actions Payload):
```json
{
  "type": "block_actions",
  "team": {
    "id": "T098G68J468",
    "domain": "yourworkspace"
  },
  "user": {
    "id": "U123456789",
    "username": "john.doe",
    "name": "John Doe"
  },
  "api_app_id": "A123456789",
  "token": "deprecated-verification-token",
  "container": {
    "type": "message",
    "message_ts": "1234567890.123456",
    "channel_id": "C123456789",
    "is_ephemeral": false
  },
  "trigger_id": "1234567890123.1234567890123.abcdef1234567890",
  "channel": {
    "id": "C123456789",
    "name": "synapse-approvals"
  },
  "message": {
    "type": "message",
    "subtype": null,
    "text": "🔐 Approval Required",
    "ts": "1234567890.123456",
    "username": "Synapse Bot",
    "bot_id": "B123456789",
    "blocks": [...]
  },
  "response_url": "https://hooks.slack.com/actions/T098G68J468/...",
  "actions": [
    {
      "action_id": "approve",
      "block_id": "actions",
      "text": {
        "type": "plain_text",
        "text": "✅ Approve",
        "emoji": true
      },
      "value": "approval-1696348800-12345",
      "style": "primary",
      "type": "button",
      "action_ts": "1696348850.123456"
    }
  ]
}
```

**Response**:
```json
{
  "success": true,
  "approval_id": "approval-1696348800-12345",
  "decision": "approved",
  "user": {
    "id": "U123456789",
    "name": "John Doe"
  },
  "timestamp": "2025-10-03T14:30:50.123Z"
}
```

**Status Codes**:
- `200 OK` - Request processed successfully
- `400 Bad Request` - Invalid approval ID or missing required fields
- `401 Unauthorized` - Signature validation failed
- `500 Internal Server Error` - Server error (check logs)

---

### GET /health

Health check endpoint for monitoring.

**Response**:
```json
{
  "status": "ok",
  "uptime": 3456.78,
  "timestamp": "2025-10-03T14:30:50.123Z",
  "version": "1.0.0"
}
```

---

### GET /metrics

Returns webhook server metrics (optional, for monitoring).

**Response**:
```json
{
  "total_requests": 1234,
  "approvals": 890,
  "denials": 234,
  "timeouts": 110,
  "errors": 0,
  "avg_response_time_ms": 45.6,
  "uptime_seconds": 86400
}
```

---

## Payload Schemas

### Approval Request (Posted to Slack)

```typescript
interface ApprovalRequest {
  channel: string;              // "#synapse-approvals"
  text: string;                 // "🔐 Approval Required"
  blocks: Block[];              // Slack Block Kit blocks
}

interface Block {
  type: string;
  text?: {
    type: string;
    text: string;
  };
  elements?: ActionElement[];
}

interface ActionElement {
  type: "button";
  text: {
    type: "plain_text";
    text: string;               // "✅ Approve" or "❌ Deny"
  };
  style: "primary" | "danger";
  action_id: string;            // "approve" or "deny"
  value: string;                // approval_id
}
```

**Example Slack Message Blocks**:
```json
{
  "channel": "#synapse-approvals",
  "text": "🔐 Approval Required",
  "blocks": [
    {
      "type": "section",
      "text": {
        "type": "mrkdwn",
        "text": "*🔐 Approval Required*\n\n*Command:* `rm -rf /tmp/cache`\n*Reason:* Cleanup temporary files\n*Session:* chris@synapse-dev\n*Timeout:* 30 seconds"
      }
    },
    {
      "type": "actions",
      "block_id": "actions",
      "elements": [
        {
          "type": "button",
          "text": {
            "type": "plain_text",
            "text": "✅ Approve",
            "emoji": true
          },
          "style": "primary",
          "action_id": "approve",
          "value": "approval-1696348800-12345"
        },
        {
          "type": "button",
          "text": {
            "type": "plain_text",
            "text": "❌ Deny",
            "emoji": true
          },
          "style": "danger",
          "action_id": "deny",
          "value": "approval-1696348800-12345"
        }
      ]
    },
    {
      "type": "context",
      "elements": [
        {
          "type": "mrkdwn",
          "text": "⏱️ Requested at 2025-10-03 14:30:00 UTC"
        }
      ]
    }
  ]
}
```

---

### Approval State File

**Location**: `.claude/hooks/.approval-state/{approval_id}.json`

**Schema**:
```typescript
interface ApprovalState {
  approval_id: string;          // "approval-1696348800-12345"
  decision: "pending" | "approved" | "denied";
  timestamp: number;            // Unix timestamp (milliseconds)
  timeout_at: number;           // Unix timestamp (milliseconds)
  metadata: {
    command?: string;           // Command requiring approval
    reason?: string;            // Human-readable reason
    session?: string;           // "user@hostname"
    user_id?: string;           // Slack user ID (U123456789)
    user_name?: string;         // Slack user display name
    channel_id?: string;        // Slack channel ID
    message_ts?: string;        // Slack message timestamp
  };
}
```

**Example**:
```json
{
  "approval_id": "approval-1696348800-12345",
  "decision": "approved",
  "timestamp": 1696348850123,
  "timeout_at": 1696348830000,
  "metadata": {
    "command": "rm -rf /tmp/cache",
    "reason": "Cleanup temporary files",
    "session": "chris@synapse-dev",
    "user_id": "U123456789",
    "user_name": "John Doe",
    "channel_id": "C123456789",
    "message_ts": "1696348800.123456"
  }
}
```

---

### Hook Script Response

**Success (Approved)**:
```json
{
  "approved": true,
  "approval_id": "approval-1696348800-12345",
  "approved_by": "U123456789",
  "user_name": "John Doe",
  "timestamp": "2025-10-03T14:30:50.123Z",
  "elapsed_seconds": 12.5
}
```

**Failure (Denied)**:
```json
{
  "approved": false,
  "reason": "denied",
  "approval_id": "approval-1696348800-12345",
  "denied_by": "U123456789",
  "user_name": "John Doe",
  "timestamp": "2025-10-03T14:30:50.123Z",
  "elapsed_seconds": 8.3
}
```

**Failure (Timeout)**:
```json
{
  "approved": false,
  "reason": "timeout",
  "approval_id": "approval-1696348800-12345",
  "timeout_seconds": 30,
  "timestamp": "2025-10-03T14:31:00.123Z",
  "elapsed_seconds": 30.0
}
```

---

## Security

### Slack Request Signature Verification

All requests from Slack **MUST** be verified using HMAC-SHA256 signature validation to prevent:
- **Unauthorized approvals** from malicious actors
- **Man-in-the-middle attacks**
- **Request replay attacks**

#### How It Works

1. Slack signs each request with your **Signing Secret**
2. Signature includes **timestamp** to prevent replay attacks
3. Webhook server **recomputes** signature and compares
4. Requests are **rejected** if signatures don't match or timestamp is too old (>5 minutes)

#### Implementation

```javascript
const crypto = require('crypto');

function verifySlackSignature(req) {
  const slackSignature = req.headers['x-slack-signature'];
  const timestamp = req.headers['x-slack-request-timestamp'];
  const body = req.rawBody; // Raw request body (string)

  // Prevent replay attacks (timestamp > 5 minutes old)
  const currentTime = Math.floor(Date.now() / 1000);
  if (Math.abs(currentTime - timestamp) > 300) {
    console.error('Signature verification failed: timestamp too old');
    return false;
  }

  // Compute expected signature
  const sigBasestring = `v0:${timestamp}:${body}`;
  const expectedSignature = 'v0=' + crypto
    .createHmac('sha256', process.env.SLACK_SIGNING_SECRET)
    .update(sigBasestring, 'utf8')
    .digest('hex');

  // Timing-safe comparison
  try {
    return crypto.timingSafeEqual(
      Buffer.from(expectedSignature, 'utf8'),
      Buffer.from(slackSignature, 'utf8')
    );
  } catch (e) {
    return false;
  }
}

// Usage in Express middleware
app.use('/slack/interactions', (req, res, next) => {
  if (!verifySlackSignature(req)) {
    return res.status(401).json({ error: 'Invalid signature' });
  }
  next();
});
```

#### Configuration

```bash
# .env
SLACK_SIGNING_SECRET=your_signing_secret_here  # Get from Slack app settings
REQUIRE_SIGNATURE_VALIDATION=true  # Always true in production
```

**Getting Your Signing Secret**:
1. Go to https://api.slack.com/apps
2. Select your Slack app
3. Navigate to **Basic Information** > **App Credentials**
4. Copy **Signing Secret**

---

### State File Security

#### Permissions

```bash
# Create state directory with restricted permissions
mkdir -p .claude/hooks/.approval-state
chmod 700 .claude/hooks/.approval-state

# State files are readable only by owner
chmod 600 .claude/hooks/.approval-state/*.json
```

#### Atomic Writes

State files are written **atomically** to prevent race conditions:

```javascript
const fs = require('fs').promises;
const path = require('path');

async function updateApprovalState(approvalId, decision, metadata) {
  const stateFile = path.join(STATE_DIR, `${approvalId}.json`);
  const tempFile = `${stateFile}.tmp`;

  const state = {
    approval_id: approvalId,
    decision: decision,
    timestamp: Date.now(),
    metadata: metadata || {}
  };

  // Atomic write: write to temp, then rename
  await fs.writeFile(tempFile, JSON.stringify(state, null, 2), 'utf8');
  await fs.rename(tempFile, stateFile);
}
```

#### Cleanup

Expired state files are automatically cleaned up:

```javascript
// Periodic cleanup (runs every 5 minutes)
setInterval(async () => {
  const files = await fs.readdir(STATE_DIR);
  const now = Date.now();

  for (const file of files) {
    if (!file.endsWith('.json')) continue;

    const filePath = path.join(STATE_DIR, file);
    const stats = await fs.stat(filePath);

    // Delete files older than 10 minutes
    if (now - stats.mtimeMs > 10 * 60 * 1000) {
      await fs.unlink(filePath);
    }
  }
}, 5 * 60 * 1000);
```

---

### Network Security

#### Development (ngrok)

```bash
# Start ngrok tunnel
ngrok http 3456

# Configure Slack app Request URL
# https://abc123.ngrok.io/slack/interactions
```

**Security Features**:
- HTTPS encryption
- Random subdomain (use `ngrok http 3456 --subdomain=synapse-webhook` for custom)
- Automatic certificate management

#### Production (nginx + Let's Encrypt)

```nginx
server {
    listen 443 ssl http2;
    server_name webhooks.yourdomain.com;

    ssl_certificate /etc/letsencrypt/live/webhooks.yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/webhooks.yourdomain.com/privkey.pem;

    # SSL configuration
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;

    # Rate limiting
    limit_req_zone $binary_remote_addr zone=slack_webhook:10m rate=10r/s;
    limit_req zone=slack_webhook burst=20 nodelay;

    location /slack/interactions {
        proxy_pass http://127.0.0.1:3456;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Host $host;

        # Timeout settings
        proxy_connect_timeout 5s;
        proxy_send_timeout 10s;
        proxy_read_timeout 10s;
    }

    location /health {
        proxy_pass http://127.0.0.1:3456;
        access_log off;
    }
}
```

---

## Integration Examples

### Example 1: Bash Hook Script

```bash
#!/bin/bash
# .claude/hooks/slack-approval.sh

set -euo pipefail

COMMAND="${1:-}"
REASON="${2:-Manual approval required}"

if [ -z "$COMMAND" ]; then
  echo '{"approved": false, "reason": "No command provided"}' >&2
  exit 1
fi

# Generate unique approval ID
APPROVAL_ID="approval-$(date +%s)-$$"
STATE_FILE=".claude/hooks/.approval-state/${APPROVAL_ID}.json"
TIMEOUT=30  # seconds
POLL_INTERVAL=1  # seconds

# Ensure state directory exists
mkdir -p .claude/hooks/.approval-state

# Initialize state file
cat > "$STATE_FILE" <<EOF
{
  "approval_id": "$APPROVAL_ID",
  "decision": "pending",
  "timestamp": $(date +%s)000,
  "timeout_at": $(($(date +%s) + TIMEOUT))000,
  "metadata": {
    "command": $(echo "$COMMAND" | jq -Rs .),
    "reason": $(echo "$REASON" | jq -Rs .),
    "session": "$(whoami)@$(hostname)"
  }
}
EOF

# Post interactive message to Slack
CHANNEL="#synapse-approvals"
SAFE_COMMAND=$(echo "$COMMAND" | sed 's/`/\\`/g' | sed 's/\*/\\*/g')

MESSAGE=$(cat <<EOF
{
  "channel": "$CHANNEL",
  "text": "🔐 Approval Required",
  "blocks": [
    {
      "type": "section",
      "text": {
        "type": "mrkdwn",
        "text": "*🔐 Approval Required*\n\n*Command:* \`$SAFE_COMMAND\`\n*Reason:* $REASON\n*Session:* $(whoami)@$(hostname)\n*Timeout:* $TIMEOUT seconds"
      }
    },
    {
      "type": "actions",
      "block_id": "actions",
      "elements": [
        {
          "type": "button",
          "text": {"type": "plain_text", "text": "✅ Approve"},
          "style": "primary",
          "action_id": "approve",
          "value": "$APPROVAL_ID"
        },
        {
          "type": "button",
          "text": {"type": "plain_text", "text": "❌ Deny"},
          "style": "danger",
          "action_id": "deny",
          "value": "$APPROVAL_ID"
        }
      ]
    }
  ]
}
EOF
)

curl -s -X POST -H "Content-type: application/json" \
  -H "Authorization: Bearer $SLACK_BOT_TOKEN" \
  -d "$MESSAGE" \
  https://slack.com/api/chat.postMessage > /dev/null

# Poll for decision
START_TIME=$(date +%s)
while true; do
  CURRENT_TIME=$(date +%s)
  ELAPSED=$((CURRENT_TIME - START_TIME))

  if [ $ELAPSED -gt $TIMEOUT ]; then
    # Timeout
    rm -f "$STATE_FILE"
    echo "{\"approved\": false, \"reason\": \"timeout\", \"timeout_seconds\": $TIMEOUT, \"elapsed_seconds\": $ELAPSED}"
    exit 1
  fi

  if [ -f "$STATE_FILE" ]; then
    DECISION=$(jq -r '.decision' "$STATE_FILE")

    if [ "$DECISION" == "approved" ]; then
      USER_ID=$(jq -r '.metadata.user_id // "unknown"' "$STATE_FILE")
      USER_NAME=$(jq -r '.metadata.user_name // "unknown"' "$STATE_FILE")
      rm -f "$STATE_FILE"
      echo "{\"approved\": true, \"approval_id\": \"$APPROVAL_ID\", \"approved_by\": \"$USER_ID\", \"user_name\": \"$USER_NAME\", \"elapsed_seconds\": $ELAPSED}"
      exit 0
    elif [ "$DECISION" == "denied" ]; then
      USER_ID=$(jq -r '.metadata.user_id // "unknown"' "$STATE_FILE")
      USER_NAME=$(jq -r '.metadata.user_name // "unknown"' "$STATE_FILE")
      rm -f "$STATE_FILE"
      echo "{\"approved\": false, \"reason\": \"denied\", \"approval_id\": \"$APPROVAL_ID\", \"denied_by\": \"$USER_ID\", \"user_name\": \"$USER_NAME\", \"elapsed_seconds\": $ELAPSED}"
      exit 1
    fi
  fi

  sleep $POLL_INTERVAL
done
```

---

### Example 2: Node.js Webhook Server

See complete implementation: [`scripts/webhook-server/server.js`](../../scripts/webhook-server/server.js)

**Key Features**:
- Express.js HTTP server
- Slack signature verification middleware
- Atomic state file updates
- Slack message updates after approval/denial
- Health check endpoint
- Error handling and logging

---

### Example 3: Python Integration

```python
#!/usr/bin/env python3
"""Request approval for dangerous operation."""

import json
import subprocess
import sys

def request_approval(command: str, reason: str = "Manual approval required") -> bool:
    """
    Request approval via Slack webhook.

    Args:
        command: Command requiring approval
        reason: Human-readable reason for approval

    Returns:
        True if approved, False otherwise
    """
    try:
        # Call bash hook script
        result = subprocess.run(
            ['.claude/hooks/slack-approval.sh', command, reason],
            capture_output=True,
            text=True,
            timeout=60
        )

        # Parse JSON response
        response = json.loads(result.stdout)

        if response.get('approved'):
            print(f"✅ Approved by {response.get('user_name', 'unknown')}")
            return True
        else:
            reason = response.get('reason', 'unknown')
            print(f"❌ Denied: {reason}")
            return False

    except subprocess.TimeoutExpired:
        print("⏱️ Timeout waiting for approval")
        return False
    except json.JSONDecodeError as e:
        print(f"❌ Invalid response: {e}")
        return False
    except Exception as e:
        print(f"❌ Error: {e}")
        return False

# Example usage
if __name__ == '__main__':
    if request_approval('rm -rf /tmp/cache', 'Cleanup temporary files'):
        subprocess.run(['rm', '-rf', '/tmp/cache'])
        print("✅ Command executed successfully")
    else:
        print("❌ Command not executed")
        sys.exit(1)
```

---

### Example 4: JavaScript/TypeScript Integration

```typescript
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

interface ApprovalResult {
  approved: boolean;
  approval_id?: string;
  approved_by?: string;
  user_name?: string;
  reason?: string;
  elapsed_seconds?: number;
}

async function requestApproval(
  command: string,
  reason: string = 'Manual approval required'
): Promise<ApprovalResult> {
  try {
    const { stdout } = await execAsync(
      `.claude/hooks/slack-approval.sh "${command}" "${reason}"`,
      { timeout: 60000 }
    );

    return JSON.parse(stdout.trim()) as ApprovalResult;
  } catch (error: any) {
    // Script exited with non-zero code (denied or timeout)
    if (error.stdout) {
      return JSON.parse(error.stdout.trim()) as ApprovalResult;
    }

    return {
      approved: false,
      reason: error.message
    };
  }
}

// Example usage
async function cleanupCache() {
  const result = await requestApproval('rm -rf /tmp/cache', 'Cleanup temporary files');

  if (result.approved) {
    console.log(`✅ Approved by ${result.user_name}`);
    await execAsync('rm -rf /tmp/cache');
    console.log('✅ Command executed successfully');
  } else {
    console.error(`❌ Denied: ${result.reason}`);
    process.exit(1);
  }
}

cleanupCache().catch(console.error);
```

---

## Troubleshooting

### Issue: Webhook Not Receiving Interactions

**Symptoms**:
- User clicks button in Slack
- No response in hook script
- Webhook server logs show no incoming requests

**Solutions**:

1. **Verify ngrok is running** (development):
   ```bash
   curl https://your-ngrok-url.ngrok.io/health
   # Should return: {"status":"ok",...}
   ```

2. **Check Slack Request URL**:
   - Go to Slack app settings > **Interactivity & Shortcuts**
   - Verify **Request URL** matches your ngrok/domain URL
   - Click **Verify** button to test connection

3. **Inspect Slack delivery attempts**:
   - Slack app settings > **Event Subscriptions**
   - View recent delivery attempts and error messages

4. **Check firewall rules** (production):
   ```bash
   sudo ufw status
   sudo ufw allow 3456/tcp
   sudo ufw reload
   ```

---

### Issue: Signature Validation Failing

**Symptoms**:
- Webhook receives requests
- Returns `401 Unauthorized`
- Logs show "Invalid signature"

**Solutions**:

1. **Verify Signing Secret**:
   ```bash
   # Check .env file
   cat scripts/webhook-server/.env | grep SIGNING_SECRET

   # Compare with Slack app settings
   # Basic Information > App Credentials > Signing Secret
   ```

2. **Check timestamp drift**:
   - Signature validation fails if request is >5 minutes old
   - Synchronize system clock:
   ```bash
   sudo ntpdate pool.ntp.org
   ```

3. **Disable validation for testing** (NOT for production):
   ```bash
   # In .env
   REQUIRE_SIGNATURE_VALIDATION=false
   ```

---

### Issue: Hook Script Times Out

**Symptoms**:
- Hook waits 30 seconds
- Returns "Timeout waiting for approval"
- State file never created/updated

**Solutions**:

1. **Check state directory permissions**:
   ```bash
   mkdir -p .claude/hooks/.approval-state
   chmod 755 .claude/hooks/.approval-state
   ls -la .claude/hooks/.approval-state/
   ```

2. **Enable debug logging**:
   ```bash
   # In webhook server
   DEBUG=* npm start

   # In hook script
   set -x
   bash .claude/hooks/slack-approval.sh "test command" "test reason"
   ```

3. **Verify approval ID consistency**:
   ```bash
   # Watch state directory in real-time
   watch -n 1 'ls -la .claude/hooks/.approval-state/'
   ```

---

### Issue: Multiple Approvals/Race Conditions

**Symptoms**:
- User clicks button multiple times
- Multiple state files created
- Hook reads wrong decision

**Solutions**:

1. **Automatic cleanup** verifies state integrity:
   ```bash
   # Manual cleanup (should be automatic)
   find .claude/hooks/.approval-state -type f -mmin +5 -delete
   ```

2. **Add cron job for cleanup**:
   ```bash
   # Add to crontab
   crontab -e

   # Add line:
   */5 * * * * find /home/chris/dev/projects/claude/synapse/.claude/hooks/.approval-state -type f -mmin +5 -delete
   ```

---

## Advanced Features

### Multi-Approval Workflows

Require multiple approvers for sensitive operations:

```javascript
// In webhook server
const workflows = {
  'production-deploy': {
    required_approvers: 2,
    approved_users: new Set(),
    timeout: 300  // 5 minutes
  },
  'database-migration': {
    required_approvers: 3,
    approved_users: new Set(),
    timeout: 600  // 10 minutes
  }
};

app.action('approve', async ({ ack, action, body }) => {
  await ack();

  const workflowType = getWorkflowType(action.value);
  const workflow = workflows[workflowType];

  workflow.approved_users.add(body.user.id);

  if (workflow.approved_users.size >= workflow.required_approvers) {
    // All required approvers have approved
    await updateApprovalState(action.value, 'approved', {...});
  } else {
    // Update message showing progress
    await updateMessage({
      text: `Approved by ${workflow.approved_users.size}/${workflow.required_approvers} users`
    });
  }
});
```

---

### Audit Trail

Log all approval decisions for compliance:

```javascript
const fs = require('fs');
const auditLog = './audit.jsonl';

function logDecision(data) {
  const entry = {
    timestamp: new Date().toISOString(),
    approval_id: data.approvalId,
    decision: data.decision,
    user_id: data.userId,
    user_name: data.userName,
    command: data.command,
    reason: data.reason,
    session: data.session,
    elapsed_ms: data.elapsedMs
  };

  fs.appendFileSync(auditLog, JSON.stringify(entry) + '\n');
}

// Usage
app.action('approve', async ({ ack, action, body }) => {
  await ack();

  const startTime = Date.now();
  await updateApprovalState(action.value, 'approved', {...});

  logDecision({
    approvalId: action.value,
    decision: 'approved',
    userId: body.user.id,
    userName: body.user.name,
    command: state.metadata.command,
    reason: state.metadata.reason,
    session: state.metadata.session,
    elapsedMs: Date.now() - startTime
  });
});
```

---

### Slack Notifications

Send confirmation DMs to users:

```javascript
const { WebClient } = require('@slack/web-api');
const slackClient = new WebClient(process.env.SLACK_BOT_TOKEN);

app.action('approve', async ({ ack, action, body }) => {
  await ack();

  await updateApprovalState(action.value, 'approved', {...});

  // Send confirmation DM
  await slackClient.chat.postMessage({
    channel: body.user.id,  // DM to user
    text: `✅ Your approval for \`${state.metadata.command}\` has been recorded. The operation will now proceed.`
  });
});
```

---

## Related Documentation

- [Webhook Architecture](../../docs/webhook-architecture.md)
- [Setup Guide](../../docs/webhook-setup-guide.md)
- [Server Implementation](../../scripts/webhook-server/README.md)
- [Hook Integration](../../.claude/hooks/INTERACTIVE_HOOKS.md)

---

## Support

- **Issues**: Create in Plane (SYNAP project)
- **Slack**: `#synapse-dev` channel
- **Documentation**: This directory (`docs/api/webhooks/`)

