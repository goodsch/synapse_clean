# Webhook System Setup Guide

## Overview

This guide covers setting up the Slack webhook server for **true interactive approvals** in Claude Code hooks. The webhook server enables real-time user responses to approval requests via Slack buttons.

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Claude Code Session                       │
│  ┌────────────────────────────────────────────────────┐     │
│  │  Hook: Pre-Tool Use (Bash command)                 │     │
│  │  1. Detects high-risk operation                    │     │
│  │  2. Sends approval request to Slack                │     │
│  │  3. Waits for webhook response                     │     │
│  └────────────────────────────────────────────────────┘     │
└────────────────────┬────────────────────────────────────────┘
                     │
                     │ HTTP POST
                     ▼
┌─────────────────────────────────────────────────────────────┐
│                      Slack API                               │
│  • Displays approval request with buttons                   │
│  • User clicks Approve/Deny                                 │
│  • Sends interaction payload to webhook                     │
└────────────────────┬────────────────────────────────────────┘
                     │
                     │ HTTPS POST (interaction payload)
                     ▼
┌─────────────────────────────────────────────────────────────┐
│               Webhook Server (localhost:3456)                │
│  ┌────────────────────────────────────────────────────┐     │
│  │  1. Receives Slack interaction                     │     │
│  │  2. Validates request signature                    │     │
│  │  3. Stores decision in state file                  │     │
│  │  4. Returns 200 OK to Slack                        │     │
│  └────────────────────────────────────────────────────┘     │
└────────────────────┬────────────────────────────────────────┘
                     │
                     │ Reads state file
                     ▼
┌─────────────────────────────────────────────────────────────┐
│                    Hook Script (waiting)                     │
│  • Polls state file every 1 second                          │
│  • Times out after 30 seconds                               │
│  • Returns {"decision": "allow|deny"} to Claude             │
└─────────────────────────────────────────────────────────────┘
```

## Prerequisites

- **Node.js 16+** - For webhook server
- **Slack Bot Token** - Already configured in hooks
- **ngrok** (or similar) - For exposing localhost to Slack (development)
- **Public domain** (optional) - For production deployment

## Installation

### 1. Install Dependencies

```bash
# Navigate to webhook server directory
cd /home/chris/dev/projects/claude/synapse/scripts/webhook-server

# Install dependencies
npm install
```

**Dependencies installed:**
- `express` - HTTP server
- `@slack/web-api` - Slack API client
- `crypto` - Request signature validation
- `dotenv` - Environment variable management

### 2. Configure Environment Variables

Create `.env` file in webhook-server directory:

```bash
# Slack Configuration
SLACK_BOT_TOKEN=xoxb-YOUR_BOT_TOKEN_HERE
SLACK_SIGNING_SECRET=your_signing_secret_here  # Get from Slack app settings
SLACK_TEAM_ID=T098G68J468

# Server Configuration
PORT=3456
HOST=0.0.0.0

# State Management
STATE_DIR=/home/chris/dev/projects/claude/synapse/.claude/hooks/.state
STATE_TIMEOUT=30  # seconds

# Security
REQUIRE_SIGNATURE_VALIDATION=true  # Set false for development only
```

### 3. Get Slack Signing Secret

1. Go to https://api.slack.com/apps
2. Select your Slack app
3. Navigate to **Basic Information** > **App Credentials**
4. Copy **Signing Secret**
5. Add to `.env` file

### 4. Configure Slack Interactive Components

1. In Slack app settings, go to **Interactivity & Shortcuts**
2. Enable **Interactivity**
3. Set **Request URL** to:
   - **Development**: `https://your-ngrok-url.ngrok.io/slack/interactions`
   - **Production**: `https://your-domain.com/slack/interactions`
4. Click **Save Changes**

## Starting the Webhook Server

### Development (with ngrok)

```bash
# Terminal 1: Start webhook server
cd scripts/webhook-server
npm start

# Terminal 2: Expose to internet via ngrok
ngrok http 3456

# Copy the HTTPS URL (e.g., https://abc123.ngrok.io)
# Update Slack app Request URL to https://abc123.ngrok.io/slack/interactions
```

### Production

```bash
# Using PM2 (recommended)
cd scripts/webhook-server
pm2 start server.js --name slack-webhook

# Or systemd service (see deployment section)
sudo systemctl start slack-webhook
```

## Testing the Integration

### Test 1: Webhook Health Check

```bash
# Verify server is running
curl http://localhost:3456/health

# Expected response:
# {"status":"ok","uptime":123.45}
```

### Test 2: Simulate Slack Interaction

```bash
# Send test interaction payload
curl -X POST http://localhost:3456/slack/interactions \
  -H "Content-Type: application/json" \
  -d '{
    "type": "block_actions",
    "actions": [{"action_id": "approve", "value": "approve"}],
    "message": {"ts": "1234567890.123456"},
    "user": {"id": "U123456", "name": "testuser"},
    "response_url": "https://hooks.slack.com/actions/..."
  }'
```

### Test 3: End-to-End Hook Test

```bash
# In Claude Code, trigger a high-risk operation
# (This will be blocked by default until webhook is set up)

# Option 1: Via Claude prompt
"delete all test files"

# Option 2: Direct hook test
echo '{"tool_name": "Bash", "tool_input": {"command": "rm -rf /tmp/test"}}' | \
  .claude/hooks/slack-approval.sh

# Check Slack channel for approval request
# Click Approve or Deny
# Watch terminal for hook response
```

### Test 4: State File Verification

```bash
# Create a test approval state
APPROVAL_ID="test-$(date +%s)"

# Hook script waits for this file to appear
touch ".claude/hooks/.state/${APPROVAL_ID}.json"
echo '{"decision": "allow", "user": "testuser", "timestamp": "'$(date -Iseconds)'"}' \
  > ".claude/hooks/.state/${APPROVAL_ID}.json"

# Verify cleanup (file should be deleted after read)
sleep 2
ls .claude/hooks/.state/${APPROVAL_ID}.json  # Should not exist
```

## Troubleshooting

### Issue: Webhook Not Receiving Interactions

**Symptoms:**
- User clicks button in Slack
- No response in Claude hook
- Webhook server logs show no incoming requests

**Solutions:**

1. **Check ngrok is running** (development):
   ```bash
   curl https://your-ngrok-url.ngrok.io/health
   ```

2. **Verify Slack Request URL**:
   - Go to Slack app settings > Interactivity & Shortcuts
   - Ensure Request URL matches your ngrok/domain URL
   - Click "Verify" to test connection

3. **Check firewall rules** (production):
   ```bash
   sudo ufw allow 3456/tcp
   sudo ufw reload
   ```

4. **Inspect Slack delivery attempts**:
   - Slack app settings > Event Subscriptions
   - View recent delivery attempts and errors

### Issue: Signature Validation Failing

**Symptoms:**
- Webhook receives requests
- Returns `401 Unauthorized`
- Logs show "Invalid signature"

**Solutions:**

1. **Verify Signing Secret**:
   ```bash
   # Check .env file
   cat scripts/webhook-server/.env | grep SIGNING_SECRET

   # Compare with Slack app settings
   # Basic Information > App Credentials > Signing Secret
   ```

2. **Disable validation for testing** (NOT for production):
   ```bash
   # In .env
   REQUIRE_SIGNATURE_VALIDATION=false
   ```

3. **Check timestamp tolerance**:
   - Signature validation fails if request is >5 minutes old
   - Ensure system clock is synchronized: `sudo ntpdate pool.ntp.org`

### Issue: Hook Times Out

**Symptoms:**
- Hook waits 30 seconds
- Returns "Timeout waiting for approval"
- State file never created

**Solutions:**

1. **Check state directory permissions**:
   ```bash
   mkdir -p .claude/hooks/.state
   chmod 755 .claude/hooks/.state
   ```

2. **Verify webhook server is writing state**:
   ```bash
   # Enable debug logging
   DEBUG=* npm start

   # Watch state directory
   watch -n 1 ls -la .claude/hooks/.state/
   ```

3. **Check approval ID consistency**:
   ```bash
   # Hook generates ID like: approval-1696348800-12345
   # Webhook must use same ID when writing state

   # Enable debug in hook script
   set -x
   bash .claude/hooks/slack-approval.sh
   ```

### Issue: Multiple Clicks/Race Conditions

**Symptoms:**
- User clicks button multiple times
- Multiple state files created
- Hook reads wrong decision

**Solutions:**

1. **State file cleanup** is automatic but verify:
   ```bash
   # Old state files should be deleted
   find .claude/hooks/.state -type f -mmin +5 -delete
   ```

2. **Add cron job for cleanup**:
   ```bash
   # Add to crontab
   */5 * * * * find /home/chris/dev/projects/claude/synapse/.claude/hooks/.state -type f -mmin +5 -delete
   ```

## Security Considerations

### Request Signature Validation

The webhook server **MUST** validate Slack request signatures to prevent:
- Unauthorized approval injections
- Man-in-the-middle attacks
- Request replay attacks

**How it works:**
1. Slack signs each request with HMAC-SHA256
2. Signature includes timestamp to prevent replay
3. Server recomputes signature and compares
4. Rejects if signatures don't match or timestamp too old

**Configuration:**
```bash
# .env
REQUIRE_SIGNATURE_VALIDATION=true  # Always true in production
SLACK_SIGNING_SECRET=your_secret_here
```

### State File Security

**Current implementation:**
- State files are temporary (deleted after read)
- Stored in `.claude/hooks/.state/` (gitignored)
- Permissions: 644 (owner read/write)

**Production enhancements:**
- Use encrypted Redis/Memcached instead of files
- Add API authentication for state reads
- Implement audit logging

### Network Security

**Development:**
- ngrok provides HTTPS encryption
- ngrok URLs change on restart (use custom subdomain)

**Production:**
- Use valid SSL certificate (Let's Encrypt)
- Restrict webhook server to localhost only
- Use reverse proxy (nginx) for HTTPS termination
- Implement rate limiting

**Example nginx config:**
```nginx
server {
    listen 443 ssl http2;
    server_name webhooks.yourdomain.com;

    ssl_certificate /etc/letsencrypt/live/webhooks.yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/webhooks.yourdomain.com/privkey.pem;

    location /slack/interactions {
        proxy_pass http://127.0.0.1:3456;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header Host $host;

        # Rate limiting
        limit_req zone=slack_webhook burst=10 nodelay;
    }
}
```

## Production Deployment

### Option 1: systemd Service

Create `/etc/systemd/system/slack-webhook.service`:

```ini
[Unit]
Description=Slack Webhook Server for Claude Code
After=network.target

[Service]
Type=simple
User=chris
WorkingDirectory=/home/chris/dev/projects/claude/synapse/scripts/webhook-server
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=10
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```

**Start service:**
```bash
sudo systemctl daemon-reload
sudo systemctl enable slack-webhook
sudo systemctl start slack-webhook
sudo systemctl status slack-webhook
```

### Option 2: PM2 Process Manager

```bash
# Install PM2
npm install -g pm2

# Start webhook server
cd scripts/webhook-server
pm2 start server.js --name slack-webhook

# Configure startup
pm2 startup systemd
pm2 save

# Monitor
pm2 monit
pm2 logs slack-webhook
```

### Option 3: Docker Container

```dockerfile
# Dockerfile
FROM node:16-alpine

WORKDIR /app
COPY package*.json ./
RUN npm ci --production
COPY . .

EXPOSE 3456
CMD ["node", "server.js"]
```

**Build and run:**
```bash
docker build -t slack-webhook .
docker run -d -p 3456:3456 --env-file .env --name slack-webhook slack-webhook
```

## Monitoring and Logging

### Health Checks

```bash
# HTTP health check
curl http://localhost:3456/health

# Monitor uptime
watch -n 5 curl -s http://localhost:3456/health
```

### Logs

**Development:**
```bash
# Enable debug logging
DEBUG=* npm start
```

**Production:**
```bash
# systemd logs
sudo journalctl -u slack-webhook -f

# PM2 logs
pm2 logs slack-webhook --lines 100

# File-based logging (add to server.js)
const winston = require('winston');
const logger = winston.createLogger({
  transports: [
    new winston.transports.File({ filename: 'webhook.log' })
  ]
});
```

### Metrics

Track key metrics:
- **Request rate**: Interactions per minute
- **Response time**: Time to write state file
- **Success rate**: Approved vs denied vs timeout
- **Error rate**: Signature validation failures

**Implementation:**
```javascript
// In server.js
const metrics = {
  total: 0,
  approved: 0,
  denied: 0,
  errors: 0
};

app.get('/metrics', (req, res) => {
  res.json(metrics);
});
```

## Advanced Features

### Multiple Approval Workflows

Support different approval types:

```javascript
// In webhook server
const workflows = {
  'dangerous-operation': {
    timeout: 60,
    requiresMultipleApprovers: true,
    approvers: ['U123456', 'U789012']
  },
  'deploy-production': {
    timeout: 300,
    requiresMultipleApprovers: true,
    approvers: ['U123456', 'U789012', 'U345678']
  }
};
```

### Audit Trail

Log all approval decisions:

```javascript
// In webhook server
const fs = require('fs');
const auditLog = './audit.jsonl';

function logDecision(data) {
  const entry = {
    timestamp: new Date().toISOString(),
    user: data.user,
    decision: data.decision,
    operation: data.operation,
    approvalId: data.approvalId
  };

  fs.appendFileSync(auditLog, JSON.stringify(entry) + '\n');
}
```

### Slack Notifications

Send confirmation messages:

```javascript
// After user clicks button
await slackClient.chat.postMessage({
  channel: userId,  // DM to user
  text: `✅ Your ${decision} for operation "${operation}" has been recorded.`
});
```

## Next Steps

1. **Set up ngrok** for development testing
2. **Configure Slack app** Request URL
3. **Test end-to-end** workflow with real approvals
4. **Deploy to production** with systemd/PM2
5. **Monitor and optimize** based on usage

## Support

- **Documentation**: `/docs/webhook-setup-guide.md` (this file)
- **Server README**: `/scripts/webhook-server/README.md`
- **Hook Integration**: `/.claude/hooks/INTERACTIVE_HOOKS.md`
- **Issues**: Create in Plane (SYNAP project)

## Related Documentation

- [Slack Interactive Components](https://api.slack.com/interactivity)
- [Slack Request Signing](https://api.slack.com/authentication/verifying-requests-from-slack)
- [ngrok Documentation](https://ngrok.com/docs)
- [PM2 Guide](https://pm2.keymetrics.io/docs/usage/quick-start/)
