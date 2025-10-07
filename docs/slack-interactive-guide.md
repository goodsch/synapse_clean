# Slack Interactive Communication Guide

## Overview

This system enables **bidirectional communication** between Claude Code and Slack using interactive buttons, forms, and workflows. While you can't send free-form text messages to Claude Code via Slack, you can trigger predefined commands and workflows through interactive UI elements.

## Architecture

```
User in Slack → Clicks Button → Claude Code Detects → Executes Command → Posts Results → Back to Slack
```

## Quick Start

### 1. Post an Interactive Menu

```javascript
const { createCommandMenu } = require('./scripts/slack-interactive-bridge');

// Create the menu
const menuBlocks = createCommandMenu();

// Post to Slack using MCP
const response = await mcp__slack-block-mcp__post_interactive_message({
  channel: "#general",
  text: "Claude Code Console",
  blocks: menuBlocks
});

// Save the interaction_id for later
const interactionId = response.interaction_id;
```

### 2. Wait for User Input

```javascript
// Wait for user to click a button (up to 5 minutes)
const interaction = await mcp__slack-block-mcp__wait_for_interaction({
  interaction_id: interactionId,
  timeout_seconds: 300
});

// User clicked a button!
console.log('User selected:', interaction.action_id);
console.log('User:', interaction.user.name);
```

### 3. Execute the Command

```javascript
const { executeCommand, formatResult } = require('./scripts/slack-interactive-bridge');

// Execute the command the user selected
const result = executeCommand(interaction.action_id);

// Format results for Slack
const resultBlocks = formatResult(result);
```

### 4. Update the Message with Results

```javascript
// Update the original message with the results
await mcp__slack-block-mcp__update_message({
  channel: response.channel,
  message_ts: response.message_ts,
  blocks: resultBlocks
});
```

## Available Commands

The system comes with these predefined commands:

| Command ID | Title | Description |
|------------|-------|-------------|
| `run-tests` | 🧪 Run Test Suite | Execute all tests and report results |
| `check-status` | 📊 Project Status | Get current project health and metrics |
| `lint-code` | 🔍 Lint Code | Run ESLint and report issues |
| `build-project` | 🏗️ Build Project | Run full build pipeline |
| `git-status` | 📝 Git Status | Show current git status and changes |

## Usage Patterns

### Pattern 1: Simple One-Time Command

```javascript
// Post menu → Wait for click → Execute → Show results
async function runCommand() {
  const menuBlocks = createCommandMenu();

  const response = await mcp__slack-block-mcp__post_interactive_message({
    channel: "#general",
    text: "Run a command",
    blocks: menuBlocks
  });

  const interaction = await mcp__slack-block-mcp__wait_for_interaction({
    interaction_id: response.interaction_id,
    timeout_seconds: 300
  });

  const result = executeCommand(interaction.action_id);
  const resultBlocks = formatResult(result);

  await mcp__slack-block-mcp__update_message({
    channel: response.channel,
    message_ts: response.message_ts,
    blocks: resultBlocks
  });
}
```

### Pattern 2: Continuous Command Loop

```javascript
// Keep accepting commands in a loop
async function commandLoop() {
  while (true) {
    // Post menu
    const menuBlocks = createCommandMenu();
    const response = await mcp__slack-block-mcp__post_interactive_message({
      channel: "#general",
      text: "Command Menu",
      blocks: menuBlocks
    });

    // Wait for command selection
    const interaction = await mcp__slack-block-mcp__wait_for_interaction({
      interaction_id: response.interaction_id,
      timeout_seconds: 300
    });

    // Execute command
    const result = executeCommand(interaction.action_id);
    const resultBlocks = formatResult(result);

    // Add "Run Another Command" button to results
    await mcp__slack-block-mcp__update_message({
      channel: response.channel,
      message_ts: response.message_ts,
      blocks: resultBlocks
    });

    // Wait for user to click "Run Another Command"
    const nextAction = await mcp__slack-block-mcp__wait_for_interaction({
      interaction_id: response.interaction_id,
      timeout_seconds: 60
    });

    if (nextAction.action_id !== 'show_menu') {
      break; // User chose to exit
    }
  }
}
```

### Pattern 3: Multi-Step Workflow

```javascript
// Guide user through multiple steps
async function deploymentWorkflow() {
  const steps = [
    { id: 'run-tests', name: 'Run Tests', required: true },
    { id: 'lint-code', name: 'Lint Code', required: true },
    { id: 'build-project', name: 'Build Project', required: true },
    { id: 'git-status', name: 'Verify Git', required: false }
  ];

  for (const step of steps) {
    // Show progress
    await mcp__slack-block-mcp__post_interactive_message({
      channel: "#general",
      text: `Step: ${step.name}`,
      blocks: [/* progress indicator */]
    });

    // Execute step
    const result = executeCommand(step.id);

    // If required step fails, abort
    if (!result.success && step.required) {
      await postError(`${step.name} failed - aborting deployment`);
      return;
    }
  }

  await postSuccess('✅ Deployment workflow complete!');
}
```

### Pattern 4: Custom Command Input

```javascript
// Let user enter custom commands
async function customCommand() {
  // Post form with text input
  const formBlocks = [
    {
      type: 'input',
      block_id: 'command_input',
      element: {
        type: 'plain_text_input',
        action_id: 'command_text',
        placeholder: { type: 'plain_text', text: 'Enter command' }
      },
      label: { type: 'plain_text', text: 'Command' }
    },
    {
      type: 'actions',
      elements: [
        {
          type: 'button',
          text: { type: 'plain_text', text: '▶️ Execute' },
          action_id: 'execute',
          style: 'primary'
        }
      ]
    }
  ];

  const response = await mcp__slack-block-mcp__post_interactive_message({
    channel: "#general",
    text: "Custom Command",
    blocks: formBlocks
  });

  const interaction = await mcp__slack-block-mcp__wait_for_interaction({
    interaction_id: response.interaction_id,
    timeout_seconds: 300
  });

  // Extract user's command from form data
  const userCommand = interaction.state.values.command_input.command_text.value;

  // Execute it (with safety checks!)
  const result = executeCommand(userCommand);
  // ... post results
}
```

## Adding New Commands

Edit `scripts/slack-interactive-bridge.js`:

```javascript
const COMMANDS = {
  'my-new-command': {
    emoji: '🚀',
    title: 'My New Command',
    description: 'Description of what it does',
    command: 'npm run my-script'
  },
  // ... other commands
};
```

The command will automatically appear in the menu!

## Error Handling

```javascript
try {
  const interaction = await mcp__slack-block-mcp__wait_for_interaction({
    interaction_id: interactionId,
    timeout_seconds: 300
  });

  const result = executeCommand(interaction.action_id);

  if (!result.success) {
    // Command failed - post error to Slack
    await mcp__slack-block-mcp__post_interactive_message({
      channel: "#general",
      text: "Command failed",
      blocks: formatResult(result)
    });
  }

} catch (error) {
  if (error.message.includes('timeout')) {
    // User didn't respond in time
    await mcp__slack-block-mcp__post_interactive_message({
      channel: "#general",
      text: "⏱️ Command request timed out"
    });
  }
}
```

## Security Considerations

1. **Command Validation**: Only execute predefined commands from the `COMMANDS` object
2. **User Authentication**: Check `interaction.user.id` to verify who clicked
3. **Channel Restrictions**: Only allow certain commands in certain channels
4. **Rate Limiting**: Prevent spam by tracking interaction frequency
5. **Audit Logging**: Log all executed commands for security audit

## Testing

### Test Individual Components

```bash
# Test menu generation
node scripts/slack-interactive-bridge.js menu

# Test command execution
node scripts/slack-interactive-bridge.js execute run-tests

# Run all examples
node scripts/slack-interactive-example.js

# Run specific example
node scripts/slack-interactive-example.js 1  # Simple interaction
node scripts/slack-interactive-example.js 2  # Continuous loop
node scripts/slack-interactive-example.js 3  # Custom form
node scripts/slack-interactive-example.js 4  # Multi-step workflow
```

### Live Testing with Slack

See the messages posted in your Slack #general channel - click the buttons to test the full workflow!

## Troubleshooting

### Timeout Issues

If `wait_for_interaction` times out:
- Increase timeout: `timeout_seconds: 600` (10 minutes)
- Check that buttons have correct `action_id` values
- Verify Slack app has interactive components enabled

### Buttons Not Working

- Ensure Slack app has "Interactivity" enabled in app settings
- Verify the interaction endpoint is configured
- Check that `action_id` values match between button and handler

### Commands Not Executing

- Check that command exists in `COMMANDS` object
- Verify command syntax is correct
- Test command manually in terminal first
- Check file permissions on scripts

## Best Practices

1. **Keep Commands Simple**: Each button should do one clear thing
2. **Provide Feedback**: Always update the message with results
3. **Handle Timeouts**: Set appropriate timeout values and handle expiration
4. **Use Progress Indicators**: Show progress for long-running commands
5. **Error Messages**: Make errors clear and actionable
6. **Security First**: Never execute arbitrary user input without validation

## Advanced Features

### Progress Tracking

```javascript
// Create progress tracker
const tracker = await mcp__slack-block-mcp__create_progress_tracker({
  channel: "#general",
  title: "Running Test Suite",
  total_steps: 100
});

// Update as command progresses
for (let i = 0; i <= 100; i += 10) {
  await mcp__slack-block-mcp__update_progress({
    progress_id: tracker.progress_id,
    percentage: i,
    status_text: `Running test ${i}/100...`
  });
}
```

### Workflow Forms

```javascript
// Multi-step form workflow
await mcp__slack-block-mcp__create_workflow_form({
  channel: "#general",
  workflow_id: "deployment-workflow",
  title: "Deploy to Production",
  steps: [
    {
      id: "confirm",
      title: "Confirmation",
      fields: [
        { type: "select", label: "Environment", options: ["staging", "production"] }
      ]
    },
    {
      id: "options",
      title: "Deployment Options",
      fields: [
        { type: "checkbox", label: "Run migrations" },
        { type: "checkbox", label: "Clear cache" }
      ]
    }
  ]
});
```

## Examples in Action

Check `scripts/slack-interactive-example.js` for complete working examples of:
- ✅ Simple one-time command execution
- ✅ Continuous command loop
- ✅ Custom command input with forms
- ✅ Multi-step workflow orchestration

## Next Steps

1. Review the example scripts in `scripts/`
2. Test the system by running the examples
3. Customize commands for your needs
4. Add error handling and logging
5. Deploy to production with monitoring