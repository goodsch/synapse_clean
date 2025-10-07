#!/usr/bin/env node
/**
 * Complete Working Example: Slack Interactive Communication
 *
 * This demonstrates how to use Slack as a command interface for Claude Code
 */

const { createCommandMenu, executeCommand, formatResult } = require('./slack-interactive-bridge');

/**
 * EXAMPLE 1: Post menu and wait for user input
 * This is the simplest pattern - post a menu and wait for the user to click
 */
async function exampleSimpleInteraction() {
  console.log('\n📋 EXAMPLE 1: Simple Interactive Menu\n');

  // Step 1: Create the menu
  const menuBlocks = createCommandMenu();

  // Step 2: Post to Slack (you'll use MCP tool here)
  console.log('Posting menu to Slack...');
  console.log('MCP Call: mcp__slack-block-mcp__post_interactive_message');

  // In real usage, you'd do:
  // const response = await mcp__slack-block-mcp__post_interactive_message({
  //   channel: "#general",
  //   text: "Claude Code Console",
  //   blocks: menuBlocks
  // });

  const mockResponse = {
    interaction_id: "example-id-123",
    message_ts: "1234567890.123456"
  };

  console.log('✅ Menu posted, interaction_id:', mockResponse.interaction_id);

  // Step 3: Wait for user to click a button
  console.log('\nWaiting for user to click a button...');
  console.log('MCP Call: mcp__slack-block-mcp__wait_for_interaction');

  // In real usage:
  // const interaction = await mcp__slack-block-mcp__wait_for_interaction({
  //   interaction_id: mockResponse.interaction_id,
  //   timeout_seconds: 300
  // });

  const mockInteraction = {
    action_id: "run-tests",
    user: { id: "U123", name: "Chris" }
  };

  console.log('✅ User clicked:', mockInteraction.action_id);

  // Step 4: Execute the command
  console.log('\nExecuting command:', mockInteraction.action_id);
  const result = executeCommand(mockInteraction.action_id);
  console.log('✅ Result:', result.success ? 'Success' : 'Failed');

  // Step 5: Update the message with results
  const resultBlocks = formatResult(result);
  console.log('\nUpdating Slack message with results...');
  console.log('MCP Call: mcp__slack-block-mcp__update_message');

  // In real usage:
  // await mcp__slack-block-mcp__update_message({
  //   channel: "#general",
  //   message_ts: mockResponse.message_ts,
  //   blocks: resultBlocks
  // });

  console.log('✅ Message updated with results');

  return { menuBlocks, resultBlocks };
}

/**
 * EXAMPLE 2: Continuous listening loop
 * This keeps listening for commands in a loop
 */
async function exampleContinuousListening() {
  console.log('\n📋 EXAMPLE 2: Continuous Command Loop\n');

  let iteration = 1;
  const maxIterations = 3; // Demo limit

  while (iteration <= maxIterations) {
    console.log(`\n--- Iteration ${iteration}/${maxIterations} ---`);

    // Post menu
    const menuBlocks = createCommandMenu();
    console.log('1. Posted menu to Slack');

    // Simulate waiting for interaction
    console.log('2. Waiting for user input...');

    // Simulate different commands
    const commands = ['run-tests', 'check-status', 'git-status'];
    const commandId = commands[iteration - 1];

    console.log(`3. User selected: ${commandId}`);

    // Execute
    const result = executeCommand(commandId);
    console.log(`4. Executed: ${result.success ? '✅' : '❌'}`);

    // Post results
    const resultBlocks = formatResult(result);
    console.log('5. Posted results to Slack');

    iteration++;

    // In real usage, wait for user to click "Run Another Command" button
    if (iteration <= maxIterations) {
      console.log('6. User clicked "Run Another Command"');
    }
  }

  console.log('\n✅ Continuous loop complete (demo ended)');
}

/**
 * EXAMPLE 3: Custom command with form input
 * This shows how to collect additional input from the user
 */
async function exampleCustomCommand() {
  console.log('\n📋 EXAMPLE 3: Custom Command with Form\n');

  // Create a custom form for user input
  const formBlocks = [
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: '🔧 *Run Custom Command*\n\nEnter the command you want to execute:'
      }
    },
    {
      type: 'input',
      block_id: 'command_input',
      element: {
        type: 'plain_text_input',
        action_id: 'command_text',
        placeholder: {
          type: 'plain_text',
          text: 'e.g., npm run test:unit'
        }
      },
      label: {
        type: 'plain_text',
        text: 'Command'
      }
    },
    {
      type: 'actions',
      elements: [
        {
          type: 'button',
          text: {
            type: 'plain_text',
            text: '▶️ Execute'
          },
          style: 'primary',
          action_id: 'execute_custom'
        },
        {
          type: 'button',
          text: {
            type: 'plain_text',
            text: '❌ Cancel'
          },
          action_id: 'cancel'
        }
      ]
    }
  ];

  console.log('1. Posted custom command form');
  console.log('2. User enters command: "npm run test:watch"');
  console.log('3. User clicks Execute');
  console.log('4. Executing custom command...');
  console.log('5. ✅ Results posted to Slack');

  return formBlocks;
}

/**
 * EXAMPLE 4: Multi-step workflow
 * Shows how to guide user through multiple steps
 */
async function exampleMultiStepWorkflow() {
  console.log('\n📋 EXAMPLE 4: Multi-Step Workflow\n');

  const steps = [
    { name: 'Run Tests', command: 'run-tests' },
    { name: 'Check Coverage', command: 'check-status' },
    { name: 'Build Project', command: 'build-project' },
    { name: 'Verify Git', command: 'git-status' }
  ];

  console.log('🔄 Starting multi-step workflow...\n');

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    console.log(`Step ${i + 1}/${steps.length}: ${step.name}`);

    const result = executeCommand(step.command);
    console.log(`  ${result.success ? '✅' : '❌'} ${step.name}`);

    if (!result.success && step.required) {
      console.log(`  ⚠️  Required step failed, aborting workflow`);
      break;
    }
  }

  console.log('\n✅ Workflow complete');
}

/**
 * Main demo runner
 */
async function main() {
  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║  Slack Interactive Communication - Complete Examples    ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  const examples = [
    { name: 'Simple Interaction', fn: exampleSimpleInteraction },
    { name: 'Continuous Listening', fn: exampleContinuousListening },
    { name: 'Custom Command Form', fn: exampleCustomCommand },
    { name: 'Multi-Step Workflow', fn: exampleMultiStepWorkflow }
  ];

  const selected = process.argv[2];

  if (selected && !isNaN(selected)) {
    const index = parseInt(selected) - 1;
    if (index >= 0 && index < examples.length) {
      await examples[index].fn();
      return;
    }
  }

  // Run all examples
  for (const example of examples) {
    await example.fn();
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  console.log('\n🎉 All examples complete!\n');
  console.log('To run a specific example:');
  examples.forEach((ex, i) => {
    console.log(`  node scripts/slack-interactive-example.js ${i + 1}  # ${ex.name}`);
  });
}

if (require.main === module) {
  main().catch(console.error);
}

module.exports = {
  exampleSimpleInteraction,
  exampleContinuousListening,
  exampleCustomCommand,
  exampleMultiStepWorkflow
};