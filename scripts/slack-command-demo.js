#!/usr/bin/env node
/**
 * Slack Command Demo
 * Demonstrates actual MCP integration with Slack interactive features
 */

const { createCommandMenu, executeCommand, formatResult } = require('./slack-interactive-bridge');

/**
 * Demo: Send interactive menu and wait for response
 *
 * This demonstrates the actual pattern you'll use with Claude Code:
 * 1. Post interactive message with buttons
 * 2. Wait for user interaction
 * 3. Process the action
 * 4. Respond with results
 */
async function demonstrateInteractiveWorkflow() {
  console.log('🎬 Slack Interactive Workflow Demo\n');

  console.log('Step 1: Create command menu');
  const menuBlocks = createCommandMenu();
  console.log('✅ Menu created with', menuBlocks.length, 'blocks\n');

  console.log('Step 2: Post to Slack');
  console.log('   Use: mcp__slack-block-mcp__post_interactive_message');
  console.log('   Channel: #general');
  console.log('   Blocks:', JSON.stringify(menuBlocks, null, 2), '\n');

  console.log('Step 3: Wait for user interaction');
  console.log('   Use: mcp__slack-block-mcp__wait_for_interaction');
  console.log('   Timeout: 300 seconds\n');

  console.log('Step 4: Process the command');
  console.log('   Example: User clicks "Run Test Suite"');
  const result = executeCommand('run-tests');
  console.log('   Result:', result.success ? '✅ Success' : '❌ Failed\n');

  console.log('Step 5: Format and send results');
  const resultBlocks = formatResult(result);
  console.log('   Use: mcp__slack-block-mcp__update_message');
  console.log('   Blocks:', JSON.stringify(resultBlocks, null, 2), '\n');

  console.log('🎉 Workflow complete!\n');

  return {
    menuBlocks,
    resultBlocks,
    executionResult: result
  };
}

/**
 * Print usage instructions
 */
function printUsage() {
  console.log('╔═══════════════════════════════════════════════════════════╗');
  console.log('║        Slack Interactive Bridge - Usage Guide            ║');
  console.log('╚═══════════════════════════════════════════════════════════╝\n');

  console.log('📚 How to use from Claude Code:\n');

  console.log('1. Import the bridge:');
  console.log('   const bridge = require("./scripts/slack-interactive-bridge");\n');

  console.log('2. Create and post menu:');
  console.log('   const blocks = bridge.createCommandMenu();');
  console.log('   mcp__slack-block-mcp__post_interactive_message({');
  console.log('     channel: "#general",');
  console.log('     text: "Command Menu",');
  console.log('     blocks: blocks');
  console.log('   });\n');

  console.log('3. Wait for user input:');
  console.log('   const interaction = await mcp__slack-block-mcp__wait_for_interaction({');
  console.log('     interaction_id: "your-interaction-id",');
  console.log('     timeout_seconds: 300');
  console.log('   });\n');

  console.log('4. Execute command:');
  console.log('   const result = bridge.executeCommand(interaction.action_id);\n');

  console.log('5. Send results:');
  console.log('   const resultBlocks = bridge.formatResult(result);');
  console.log('   mcp__slack-block-mcp__update_message({');
  console.log('     channel: "#general",');
  console.log('     message_ts: "timestamp",');
  console.log('     blocks: resultBlocks');
  console.log('   });\n');

  console.log('🎯 Available Commands:');
  const bridge = require('./slack-interactive-bridge');
  Object.entries(bridge.COMMANDS).forEach(([id, cmd]) => {
    console.log(`   ${cmd.emoji} ${cmd.title} (${id})`);
    console.log(`      ${cmd.description}`);
  });
  console.log();
}

// CLI mode
if (require.main === module) {
  const action = process.argv[2];

  if (action === 'demo') {
    demonstrateInteractiveWorkflow();
  } else {
    printUsage();
  }
}

module.exports = { demonstrateInteractiveWorkflow, printUsage };