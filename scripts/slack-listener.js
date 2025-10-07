#!/usr/bin/env node
/**
 * Slack Interaction Listener
 * Waits for Slack button clicks and processes them
 */

const { createCommandMenu, executeCommand, formatResult } = require('./slack-interactive-bridge');

// Simulated MCP calls (you'll replace these with actual MCP tool calls)
async function postSlackMessage(channel, text, blocks) {
  console.log('📤 Posting to Slack:', { channel, text });
  // In actual usage: mcp__slack-block-mcp__post_interactive_message
  return {
    interaction_id: `interaction-${Date.now()}`,
    message_ts: `${Date.now() / 1000}`
  };
}

async function waitForInteraction(interactionId, timeout = 300) {
  console.log('⏳ Waiting for user interaction...');
  // In actual usage: mcp__slack-block-mcp__wait_for_interaction
  // For now, simulate waiting
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({
        action_id: 'run-tests',
        user: { id: 'U123', name: 'User' }
      });
    }, 2000);
  });
}

async function updateMessage(channel, messageTs, blocks) {
  console.log('🔄 Updating Slack message');
  // In actual usage: mcp__slack-block-mcp__update_message
}

/**
 * Main interactive loop
 */
async function runInteractiveLoop(channel = '#general') {
  console.log('🚀 Starting Slack interactive bridge...\n');

  while (true) {
    try {
      // 1. Post command menu
      console.log('1️⃣ Posting command menu to Slack...');
      const menuBlocks = createCommandMenu();
      const { interaction_id, message_ts } = await postSlackMessage(
        channel,
        'Claude Code Interactive Console',
        menuBlocks
      );

      console.log(`✅ Menu posted (interaction_id: ${interaction_id})\n`);

      // 2. Wait for user to click a button
      console.log('2️⃣ Waiting for user to select a command...');
      const interaction = await waitForInteraction(interaction_id);

      const commandId = interaction.action_id;
      const userName = interaction.user?.name || 'Unknown';

      console.log(`✅ User "${userName}" selected: ${commandId}\n`);

      // 3. Execute the command
      console.log(`3️⃣ Executing command: ${commandId}...`);
      const result = executeCommand(commandId);
      console.log(`✅ Command ${result.success ? 'succeeded' : 'failed'}\n`);

      // 4. Post result back to Slack
      console.log('4️⃣ Posting results to Slack...');
      const resultBlocks = formatResult(result);
      await updateMessage(channel, message_ts, resultBlocks);
      console.log('✅ Results posted\n');

      // 5. Check if user wants to run another command
      console.log('5️⃣ Waiting for next action...');
      const nextAction = await waitForInteraction(interaction_id, 60);

      if (nextAction.action_id === 'show_menu') {
        console.log('🔄 User requested another command, restarting loop...\n');
        continue;
      } else {
        console.log('👋 Session ended\n');
        break;
      }

    } catch (error) {
      console.error('❌ Error in interactive loop:', error.message);

      // Post error to Slack
      await postSlackMessage(
        channel,
        'Error in interactive bridge',
        [
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: `❌ *Error:*\n\`\`\`${error.message}\`\`\``
            }
          }
        ]
      );

      // Wait a bit before retrying
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
  }
}

// CLI mode
if (require.main === module) {
  const channel = process.argv[2] || '#general';

  console.log('╔════════════════════════════════════════════╗');
  console.log('║  Slack Interactive Bridge - Listener Mode ║');
  console.log('╚════════════════════════════════════════════╝\n');
  console.log(`Channel: ${channel}\n`);

  runInteractiveLoop(channel).catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

module.exports = { runInteractiveLoop };