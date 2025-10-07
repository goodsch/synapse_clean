#!/usr/bin/env node

/**
 * Slack Webhook Server
 *
 * Bolt.js-based server that listens for approval button interactions
 * and communicates decisions via IPC (named pipes).
 */

const { App } = require('@slack/bolt');
const fs = require('fs');
const path = require('path');
const ApprovalStateManager = require('./approval-state-manager');

// Load environment variables
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

// Configuration
const CONFIG = {
  slackBotToken: process.env.SLACK_BOT_TOKEN,
  slackAppToken: process.env.SLACK_APP_TOKEN,
  slackSigningSecret: process.env.SLACK_SIGNING_SECRET,
  port: parseInt(process.env.SLACK_WEBHOOK_PORT || '3000', 10),
  ipcPipePath: process.env.SLACK_IPC_PIPE || '/tmp/slack-approval-pipe',
  defaultTimeout: parseInt(process.env.APPROVAL_TIMEOUT || '60000', 10)
};

// Validate configuration
function validateConfig() {
  const required = ['slackBotToken', 'slackSigningSecret'];
  const missing = required.filter(key => !CONFIG[key]);

  if (missing.length > 0) {
    console.error('❌ Missing required configuration:');
    missing.forEach(key => console.error(`   - ${key}`));
    console.error('\nPlease set these environment variables in .env file');
    process.exit(1);
  }
}

validateConfig();

// Initialize Bolt app
const app = new App({
  token: CONFIG.slackBotToken,
  signingSecret: CONFIG.slackSigningSecret,
  socketMode: CONFIG.slackAppToken ? true : false,
  appToken: CONFIG.slackAppToken,
  port: CONFIG.port
});

// Initialize state manager
const stateManager = new ApprovalStateManager(CONFIG.defaultTimeout);

// IPC Manager
class IPCManager {
  constructor(pipePath) {
    this.pipePath = pipePath;
    this.initPipe();
  }

  initPipe() {
    // Create named pipe if it doesn't exist
    if (!fs.existsSync(this.pipePath)) {
      try {
        // Try to create FIFO (named pipe)
        const { execSync } = require('child_process');
        execSync(`mkfifo ${this.pipePath}`);
        console.log(`✅ Created IPC pipe: ${this.pipePath}`);
      } catch (error) {
        console.warn(`⚠️  Could not create FIFO, using regular file: ${error.message}`);
      }
    }
  }

  writeDecision(approvalId, decision, metadata = {}) {
    const message = JSON.stringify({
      approvalId,
      decision,
      timestamp: Date.now(),
      metadata
    }) + '\n';

    try {
      // Append to pipe/file
      fs.appendFileSync(this.pipePath, message, 'utf8');
      console.log(`✅ Wrote decision to IPC: ${approvalId} -> ${decision}`);
      return true;
    } catch (error) {
      console.error(`❌ Failed to write to IPC: ${error.message}`);
      return false;
    }
  }

  cleanup() {
    try {
      if (fs.existsSync(this.pipePath)) {
        fs.unlinkSync(this.pipePath);
        console.log('✅ Cleaned up IPC pipe');
      }
    } catch (error) {
      console.warn(`⚠️  Could not cleanup IPC pipe: ${error.message}`);
    }
  }
}

const ipcManager = new IPCManager(CONFIG.ipcPipePath);

// Approval button handlers
app.action('approve_button', async ({ ack, body, client }) => {
  await ack();

  const approvalId = body.actions[0].value;
  const userId = body.user.id;
  const userName = body.user.name || body.user.id;

  console.log(`📥 Approval received: ${approvalId} by ${userName}`);

  // Check if approval is still pending
  if (!stateManager.isPending(approvalId)) {
    await updateMessage(client, body, approvalId, 'expired', userName);
    return;
  }

  // Record decision
  const approval = stateManager.recordDecision(approvalId, 'approved', userId);

  // Write to IPC
  ipcManager.writeDecision(approvalId, 'approved', {
    userId,
    userName,
    duration: approval.duration
  });

  // Update Slack message
  await updateMessage(client, body, approvalId, 'approved', userName);
});

app.action('deny_button', async ({ ack, body, client }) => {
  await ack();

  const approvalId = body.actions[0].value;
  const userId = body.user.id;
  const userName = body.user.name || body.user.id;

  console.log(`📥 Denial received: ${approvalId} by ${userName}`);

  // Check if approval is still pending
  if (!stateManager.isPending(approvalId)) {
    await updateMessage(client, body, approvalId, 'expired', userName);
    return;
  }

  // Record decision
  const approval = stateManager.recordDecision(approvalId, 'denied', userId);

  // Write to IPC
  ipcManager.writeDecision(approvalId, 'denied', {
    userId,
    userName,
    duration: approval.duration
  });

  // Update Slack message
  await updateMessage(client, body, approvalId, 'denied', userName);
});

// Update Slack message after decision
async function updateMessage(client, body, approvalId, decision, userName) {
  try {
    const emoji = decision === 'approved' ? '✅' : decision === 'denied' ? '❌' : '⏰';
    const text = decision === 'approved'
      ? `Approved by ${userName}`
      : decision === 'denied'
      ? `Denied by ${userName}`
      : 'Request expired';

    await client.chat.update({
      channel: body.channel.id,
      ts: body.message.ts,
      text: `${emoji} ${text}`,
      blocks: [
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `${emoji} *${text}*\n\n${body.message.blocks[0].text.text}`
          }
        }
      ]
    });
  } catch (error) {
    console.error(`❌ Failed to update message: ${error.message}`);
  }
}

// Health check endpoint
app.event('app_mention', async ({ event, client }) => {
  await client.chat.postMessage({
    channel: event.channel,
    text: `👋 Webhook server is running! Stats: ${JSON.stringify(stateManager.getStats())}`
  });
});

// Periodic cleanup
setInterval(() => {
  stateManager.cleanupHistory();
}, 60 * 60 * 1000); // Every hour

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down webhook server...');
  ipcManager.cleanup();
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n🛑 Shutting down webhook server...');
  ipcManager.cleanup();
  process.exit(0);
});

// Start server
(async () => {
  try {
    await app.start();

    console.log('⚡ Slack Webhook Server started successfully!');
    console.log(`📡 Mode: ${CONFIG.slackAppToken ? 'Socket Mode' : 'HTTP'}`);
    console.log(`🔌 Port: ${CONFIG.port}`);
    console.log(`📂 IPC Pipe: ${CONFIG.ipcPipePath}`);
    console.log(`⏱️  Default Timeout: ${CONFIG.defaultTimeout}ms`);
    console.log('\n✅ Ready to handle approval requests');

    // Log initial stats
    console.log(`📊 Stats: ${JSON.stringify(stateManager.getStats())}`);
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
})();

// Export for testing
module.exports = {
  app,
  stateManager,
  ipcManager,
  CONFIG
};
