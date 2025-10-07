# Slack App Configuration Guide

Complete step-by-step guide for setting up a Slack app for webhook approvals.

---

## Prerequisites

- Slack workspace with admin permissions
- Ability to install apps to workspace
- Access to https://api.slack.com/apps

---

## Step 1: Create Slack App

### 1.1 Create New App

1. Navigate to https://api.slack.com/apps
2. Click **Create New App**
3. Choose **From scratch**
4. Enter app details:
   - **App Name**: `Synapse Webhook`
   - **Workspace**: Select your workspace
5. Click **Create App**

---

## Step 2: Configure App Settings

### 2.1 Basic Information

1. Navigate to **Basic Information** (sidebar)
2. Under **App Credentials**, note:
   - **App ID**: Save for reference
   - **Signing Secret**: Click **Show** and copy (needed for `.env`)
   - **Verification Token**: (deprecated, not needed)

**Save Signing Secret**:
```bash
# Add to scripts/webhook-server/.env
SLACK_SIGNING_SECRET=abc123def456...
```

### 2.2 App Display Information

1. Scroll to **Display Information**
2. Configure app appearance:
   - **App name**: `Synapse Webhook`
   - **Short description**: `Interactive approval system for Claude Code operations`
   - **App icon**: Upload icon (optional, 512x512 PNG)
   - **Background color**: `#3AA3E3` (Synapse blue)
3. Click **Save Changes**

---

## Step 3: Enable Interactive Components

### 3.1 Configure Interactivity

1. Navigate to **Interactivity & Shortcuts** (sidebar)
2. Toggle **Interactivity** to **On**
3. Set **Request URL**:
   - **Development**: `https://your-ngrok-url.ngrok.io/slack/interactions`
   - **Production**: `https://webhooks.yourdomain.com/slack/interactions`
4. Click **Save Changes**

**Important**: Slack will verify the URL immediately. Ensure webhook server is running!

### 3.2 Verify Request URL

Slack sends a POST request to verify the URL:

```json
{
  "type": "url_verification",
  "challenge": "random_string_123"
}
```

Your webhook server must respond with:

```json
{
  "challenge": "random_string_123"
}
```

**Webhook server handles this automatically** in `server.js`:

```javascript
app.post('/slack/interactions', (req, res) => {
  // Handle URL verification
  if (req.body.type === 'url_verification') {
    return res.json({ challenge: req.body.challenge });
  }

  // Handle button clicks
  // ...
});
```

---

## Step 4: Add Bot Scopes

### 4.1 OAuth & Permissions

1. Navigate to **OAuth & Permissions** (sidebar)
2. Scroll to **Scopes** section
3. Under **Bot Token Scopes**, click **Add an OAuth Scope**
4. Add the following scopes:

| Scope | Purpose |
|-------|---------|
| `chat:write` | Post approval requests to channels |
| `chat:write.public` | Post to channels without being a member |
| `chat:update` | Update messages after approval/denial |
| `users:read` | Read user information (optional, for audit logging) |

### 4.2 Install App to Workspace

1. Scroll to **OAuth Tokens for Your Workspace**
2. Click **Install to Workspace**
3. Review permissions and click **Allow**
4. Copy **Bot User OAuth Token** (starts with `xoxb-`)

**Save Bot Token**:
```bash
# Add to scripts/webhook-server/.env
SLACK_BOT_TOKEN=xoxb-YOUR_BOT_TOKEN_HERE
```

---

## Step 5: Configure Channels

### 5.1 Create Approval Channel

1. In Slack, create a new channel: `#synapse-approvals`
2. Set channel topic: `🔐 Interactive approval requests for sensitive operations`
3. Invite Synapse Webhook bot:
   - Type `/invite @Synapse Webhook`
   - Or: Right-click channel > **View channel details** > **Integrations** > **Add apps**

### 5.2 Set Default Channel

```bash
# Add to scripts/webhook-server/.env
SLACK_APPROVALS_CHANNEL="#synapse-approvals"
```

---

## Step 6: Test Integration

### 6.1 Start Webhook Server

```bash
cd scripts/webhook-server
npm install
npm start
```

Expected output:
```
✅ Webhook server running on port 3456
✅ Signature verification enabled
✅ State directory: /home/chris/dev/projects/claude/synapse/.claude/hooks/.approval-state
```

### 6.2 Start ngrok (Development)

```bash
ngrok http 3456
```

Copy HTTPS URL (e.g., `https://abc123.ngrok.io`)

### 6.3 Update Request URL

1. Go back to Slack app settings > **Interactivity & Shortcuts**
2. Update **Request URL** to: `https://abc123.ngrok.io/slack/interactions`
3. Click **Save Changes**
4. Verify URL is accepted ✅

### 6.4 Test Approval Flow

```bash
# Send test approval request
bash .claude/hooks/slack-approval.sh "echo 'Hello World'" "Test approval"
```

**Expected behavior**:
1. Message appears in `#synapse-approvals` channel
2. Message contains two buttons: **✅ Approve** and **❌ Deny**
3. Click **Approve**
4. Hook script prints: `{"approved": true, ...}`
5. Message updates to show approval status

---

## Step 7: Production Deployment

### 7.1 Configure Production Domain

**Requirements**:
- Public domain or subdomain (e.g., `webhooks.yourdomain.com`)
- SSL certificate (Let's Encrypt recommended)
- Webhook server accessible via HTTPS

**nginx Configuration**:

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
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Host $host;
    }

    location /health {
        proxy_pass http://127.0.0.1:3456;
        access_log off;
    }
}
```

### 7.2 Update Slack Request URL

1. Slack app settings > **Interactivity & Shortcuts**
2. Update **Request URL** to: `https://webhooks.yourdomain.com/slack/interactions`
3. Click **Save Changes**

### 7.3 Deploy Webhook Server

**Option 1: systemd Service**

```bash
# Create service file
sudo nano /etc/systemd/system/slack-webhook.service
```

```ini
[Unit]
Description=Slack Webhook Server for Synapse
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

```bash
# Start service
sudo systemctl daemon-reload
sudo systemctl enable slack-webhook
sudo systemctl start slack-webhook
sudo systemctl status slack-webhook
```

**Option 2: PM2 Process Manager**

```bash
npm install -g pm2
cd scripts/webhook-server
pm2 start server.js --name slack-webhook
pm2 startup systemd
pm2 save
```

---

## Step 8: Advanced Configuration

### 8.1 Rate Limiting

Prevent abuse by limiting request rate:

**nginx Rate Limiting**:

```nginx
# In http block
limit_req_zone $binary_remote_addr zone=slack_webhook:10m rate=10r/s;

# In server block
location /slack/interactions {
    limit_req zone=slack_webhook burst=20 nodelay;
    # ... proxy_pass config
}
```

**Application-Level Rate Limiting** (Express.js):

```javascript
const rateLimit = require('express-rate-limit');

const limiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 60, // 60 requests per minute
  message: 'Too many requests, please try again later'
});

app.use('/slack/interactions', limiter);
```

### 8.2 Monitoring & Alerts

**Health Check Monitoring**:

```bash
# Add to crontab
*/5 * * * * curl -f http://localhost:3456/health || echo "Webhook server down!" | mail -s "Alert: Webhook Server Down" admin@yourdomain.com
```

**Uptime Monitoring Services**:
- UptimeRobot: https://uptimerobot.com
- Pingdom: https://www.pingdom.com
- Datadog: https://www.datadoghq.com

**Slack Notifications for Server Issues**:

```javascript
// In webhook server
const { WebClient } = require('@slack/web-api');
const slackClient = new WebClient(process.env.SLACK_BOT_TOKEN);

process.on('uncaughtException', async (error) => {
  await slackClient.chat.postMessage({
    channel: '#synapse-ops',
    text: `🚨 Webhook server error: ${error.message}\n\`\`\`${error.stack}\`\`\``
  });

  process.exit(1);
});
```

### 8.3 Audit Logging

Track all approval decisions:

```javascript
// In webhook server
const fs = require('fs');
const auditLog = '/var/log/synapse/approvals.jsonl';

function logApproval(data) {
  const entry = {
    timestamp: new Date().toISOString(),
    approval_id: data.approvalId,
    decision: data.decision,
    user_id: data.userId,
    user_name: data.userName,
    command: data.command,
    session: data.session
  };

  fs.appendFileSync(auditLog, JSON.stringify(entry) + '\n');
}

app.action('approve', async ({ ack, action, body }) => {
  await ack();

  await updateApprovalState(action.value, 'approved', {...});

  logApproval({
    approvalId: action.value,
    decision: 'approved',
    userId: body.user.id,
    userName: body.user.name,
    command: state.metadata.command,
    session: state.metadata.session
  });
});
```

---

## Troubleshooting

### Issue: "url_verification failed"

**Symptom**: Slack says "Request URL couldn't be verified"

**Solutions**:
1. Ensure webhook server is running: `curl http://localhost:3456/health`
2. Ensure ngrok is running: `curl https://your-ngrok-url.ngrok.io/health`
3. Check webhook server logs for errors
4. Verify signature validation is working (check `.env`)

### Issue: "Invalid signature"

**Symptom**: Webhook returns 401 Unauthorized

**Solutions**:
1. Verify `SLACK_SIGNING_SECRET` in `.env` matches Slack app settings
2. Check timestamp drift: `sudo ntpdate pool.ntp.org`
3. Temporarily disable validation for testing:
   ```bash
   REQUIRE_SIGNATURE_VALIDATION=false npm start
   ```

### Issue: Buttons don't respond

**Symptom**: Clicking buttons does nothing

**Solutions**:
1. Check webhook server logs for incoming requests
2. Verify action IDs match: `approve` and `deny`
3. Check state file is being created/updated
4. Enable debug logging: `DEBUG=* npm start`

---

## Security Checklist

- [ ] **Signing Secret** configured correctly
- [ ] **Signature validation** enabled in production (`REQUIRE_SIGNATURE_VALIDATION=true`)
- [ ] **HTTPS** enabled (Let's Encrypt or valid SSL cert)
- [ ] **Rate limiting** configured (nginx or Express.js)
- [ ] **Firewall** rules restrict access to webhook port
- [ ] **Audit logging** enabled for compliance
- [ ] **State directory** permissions set to 700
- [ ] **Environment variables** not committed to git
- [ ] **Webhook server** running as non-root user
- [ ] **Health checks** configured for monitoring

---

## Environment Variables Reference

```bash
# Slack Configuration
SLACK_BOT_TOKEN=xoxb-your-bot-token-here
SLACK_SIGNING_SECRET=your-signing-secret-here
SLACK_TEAM_ID=T098G68J468
SLACK_APPROVALS_CHANNEL="#synapse-approvals"

# Server Configuration
PORT=3456
HOST=0.0.0.0
NODE_ENV=production

# State Management
STATE_DIR=/home/chris/dev/projects/claude/synapse/.claude/hooks/.approval-state
STATE_TIMEOUT=30  # seconds

# Security
REQUIRE_SIGNATURE_VALIDATION=true

# Logging
LOG_LEVEL=info  # debug, info, warn, error
AUDIT_LOG_PATH=/var/log/synapse/approvals.jsonl
```

---

## Next Steps

1. ✅ Complete Slack app setup
2. ✅ Test approval flow end-to-end
3. ✅ Deploy webhook server to production
4. ✅ Configure monitoring and alerts
5. ✅ Enable audit logging
6. ✅ Document workflow for team

---

## Related Documentation

- [Webhook API Reference](./README.md)
- [Webhook Architecture](../../webhook-architecture.md)
- [Setup Guide](../../webhook-setup-guide.md)
- [Server Implementation](../../../scripts/webhook-server/README.md)

---

## Support

- **Issues**: Create in Plane (SYNAP project)
- **Slack**: `#synapse-dev` channel
- **Email**: support@yourdomain.com

