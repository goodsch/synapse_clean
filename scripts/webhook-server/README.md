# Slack Webhook Server

Bolt.js-based webhook listener for handling Slack approval workflows with IPC communication.

## Features

- ✅ **Approval Workflow**: Handle approve/deny button interactions
- ⏱️ **Timeout Management**: Auto-deny after configurable timeout
- 📡 **IPC Communication**: Named pipe-based inter-process communication
- 📊 **State Management**: Track approval history and statistics
- 🔄 **Socket Mode**: Optional WebSocket mode for development

## Installation

```bash
cd scripts/webhook-server
npm install
```

## Configuration

Create `.env` file in project root:

```bash
# Required
SLACK_BOT_TOKEN=xoxb-your-bot-token
SLACK_SIGNING_SECRET=your-signing-secret

# Optional
SLACK_APP_TOKEN=xapp-your-app-token  # For Socket Mode
SLACK_WEBHOOK_PORT=3000
SLACK_IPC_PIPE=/tmp/slack-approval-pipe
APPROVAL_TIMEOUT=60000  # milliseconds
```

## Usage

### Start Server

```bash
# Production
npm start

# Development (with auto-reload)
npm run dev
```

### IPC Communication

The server writes approval decisions to a named pipe in JSON format:

```json
{
  "approvalId": "approval-12345",
  "decision": "approved",
  "timestamp": 1704321600000,
  "metadata": {
    "userId": "U12345",
    "userName": "john.doe",
    "duration": 5432
  }
}
```

### Read from IPC Pipe

```bash
# Bash
tail -f /tmp/slack-approval-pipe | while read line; do
  echo "Decision: $line"
done

# Node.js
const fs = require('fs');
const readline = require('readline');

const stream = fs.createReadStream('/tmp/slack-approval-pipe');
const rl = readline.createInterface({ input: stream });

rl.on('line', (line) => {
  const decision = JSON.parse(line);
  console.log('Decision:', decision);
});
```

## API

### ApprovalStateManager

```javascript
const manager = new ApprovalStateManager(timeoutMs);

// Register approval
manager.registerApproval('approval-123', {
  task: 'Deploy to production',
  user: 'admin'
}, 60000);

// Record decision
manager.recordDecision('approval-123', 'approved', 'U12345');

// Get stats
const stats = manager.getStats();
// {
//   total: 100,
//   pending: 5,
//   approved: 80,
//   denied: 15,
//   timedOut: 5,
//   approvalRate: "80.0",
//   avgResponseTime: 12
// }
```

### IPCManager

```javascript
const ipc = new IPCManager('/tmp/slack-approval-pipe');

// Write decision
ipc.writeDecision('approval-123', 'approved', {
  userId: 'U12345',
  userName: 'john.doe'
});

// Cleanup
ipc.cleanup();
```

## Message Format

The server expects Slack messages with approve/deny buttons:

```javascript
{
  "type": "section",
  "text": {
    "type": "mrkdwn",
    "text": "Approval request message"
  }
},
{
  "type": "actions",
  "elements": [
    {
      "type": "button",
      "text": { "type": "plain_text", "text": "✅ Approve" },
      "style": "primary",
      "action_id": "approve_button",
      "value": "approval-12345"
    },
    {
      "type": "button",
      "text": { "type": "plain_text", "text": "❌ Deny" },
      "style": "danger",
      "action_id": "deny_button",
      "value": "approval-12345"
    }
  ]
}
```

## Monitoring

### Health Check

Mention the bot in any channel:

```
@webhook-bot
```

Response includes current statistics.

### Logs

```bash
# View server logs
tail -f /var/log/slack-webhook-server.log

# Debug mode
DEBUG=* npm start
```

## Architecture

```
┌─────────────────┐
│  Slack Client   │
└────────┬────────┘
         │ Button Click
         ▼
┌─────────────────┐
│   Bolt.js App   │
│  (Port 3000)    │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ State Manager   │
│  - Pending      │
│  - History      │
│  - Timeouts     │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  IPC Manager    │
│  (Named Pipe)   │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Hook Scripts   │
│  (Readers)      │
└─────────────────┘
```

## Troubleshooting

### Permission Denied on Pipe

```bash
# Check pipe permissions
ls -la /tmp/slack-approval-pipe

# Recreate pipe
rm /tmp/slack-approval-pipe
mkfifo /tmp/slack-approval-pipe
chmod 666 /tmp/slack-approval-pipe
```

### Timeouts Not Working

Check `APPROVAL_TIMEOUT` in `.env` and ensure it's in milliseconds.

### Socket Mode Connection Issues

Verify `SLACK_APP_TOKEN` is set and has correct scopes in Slack app settings.

## Production Deployment

### Systemd Service

```ini
[Unit]
Description=Slack Webhook Server
After=network.target

[Service]
Type=simple
User=webhook
WorkingDirectory=/opt/synapse/scripts/webhook-server
ExecStart=/usr/bin/node slack-webhook-server.js
Restart=always
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```

### PM2

```bash
pm2 start slack-webhook-server.js --name slack-webhook
pm2 save
pm2 startup
```

## Testing

```javascript
// Test approval workflow
const { stateManager } = require('./slack-webhook-server');

const approval = stateManager.registerApproval('test-123', {
  task: 'Test task'
}, 5000);

console.log('Pending:', stateManager.isPending('test-123'));

setTimeout(() => {
  stateManager.recordDecision('test-123', 'approved', 'U12345');
  console.log('Stats:', stateManager.getStats());
}, 2000);
```

## License

MIT
