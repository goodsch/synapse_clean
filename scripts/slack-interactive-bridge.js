#!/usr/bin/env node
/**
 * Slack Interactive Bridge
 * Handles bidirectional communication between Slack and Claude Code
 */

const { execSync } = require('child_process');

// Available commands that can be triggered from Slack
const COMMANDS = {
  'run-tests': {
    emoji: '🧪',
    title: 'Run Test Suite',
    description: 'Execute all tests and report results',
    command: 'npm test'
  },
  'check-status': {
    emoji: '📊',
    title: 'Project Status',
    description: 'Get current project health and metrics',
    command: 'npm run workflow:status'
  },
  'lint-code': {
    emoji: '🔍',
    title: 'Lint Code',
    description: 'Run ESLint and report issues',
    command: 'npm run lint'
  },
  'build-project': {
    emoji: '🏗️',
    title: 'Build Project',
    description: 'Run full build pipeline',
    command: 'npm run build'
  },
  'git-status': {
    emoji: '📝',
    title: 'Git Status',
    description: 'Show current git status and changes',
    command: 'git status --short && git log -1 --oneline'
  }
};

/**
 * Create interactive command menu in Slack
 */
function createCommandMenu() {
  const blocks = [
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: '🤖 *Claude Code Interactive Console*\n\nSelect a command to execute:'
      }
    },
    {
      type: 'divider'
    }
  ];

  // Add buttons for each command
  const buttons = Object.entries(COMMANDS).map(([id, cmd]) => ({
    type: 'button',
    text: {
      type: 'plain_text',
      text: `${cmd.emoji} ${cmd.title}`
    },
    action_id: id,
    value: id
  }));

  // Split buttons into rows of 2
  for (let i = 0; i < buttons.length; i += 2) {
    blocks.push({
      type: 'actions',
      elements: buttons.slice(i, i + 2)
    });
  }

  blocks.push(
    {
      type: 'divider'
    },
    {
      type: 'context',
      elements: [
        {
          type: 'mrkdwn',
          text: '💡 Click any button to execute that command'
        }
      ]
    }
  );

  return blocks;
}

/**
 * Execute a command and format the result for Slack
 */
function executeCommand(commandId) {
  const cmd = COMMANDS[commandId];
  if (!cmd) {
    return {
      success: false,
      error: `Unknown command: ${commandId}`
    };
  }

  try {
    console.log(`Executing: ${cmd.command}`);
    const output = execSync(cmd.command, {
      encoding: 'utf8',
      maxBuffer: 10 * 1024 * 1024, // 10MB
      timeout: 60000 // 60 seconds
    });

    return {
      success: true,
      command: cmd.title,
      emoji: cmd.emoji,
      output: output.trim()
    };
  } catch (error) {
    return {
      success: false,
      command: cmd.title,
      emoji: cmd.emoji,
      error: error.message,
      output: error.stdout?.toString() || ''
    };
  }
}

/**
 * Format command result as Slack blocks
 */
function formatResult(result) {
  const blocks = [
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: result.success
          ? `✅ *${result.emoji} ${result.command}* - Completed`
          : `❌ *${result.emoji} ${result.command}* - Failed`
      }
    },
    {
      type: 'divider'
    }
  ];

  if (result.output) {
    // Truncate output if too long
    let output = result.output;
    if (output.length > 2000) {
      output = output.substring(0, 2000) + '\n... (output truncated)';
    }

    blocks.push({
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: '```\n' + output + '\n```'
      }
    });
  }

  if (result.error) {
    blocks.push({
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*Error:*\n\`\`\`${result.error}\`\`\``
      }
    });
  }

  blocks.push(
    {
      type: 'divider'
    },
    {
      type: 'actions',
      elements: [
        {
          type: 'button',
          text: {
            type: 'plain_text',
            text: '🔄 Run Another Command'
          },
          action_id: 'show_menu',
          style: 'primary'
        }
      ]
    }
  );

  return blocks;
}

module.exports = {
  COMMANDS,
  createCommandMenu,
  executeCommand,
  formatResult
};

// CLI mode
if (require.main === module) {
  const args = process.argv.slice(2);
  const action = args[0];

  if (action === 'menu') {
    console.log(JSON.stringify(createCommandMenu(), null, 2));
  } else if (action === 'execute' && args[1]) {
    const result = executeCommand(args[1]);
    console.log(JSON.stringify(formatResult(result), null, 2));
  } else {
    console.log('Usage:');
    console.log('  slack-interactive-bridge.js menu          - Generate command menu');
    console.log('  slack-interactive-bridge.js execute <cmd> - Execute a command');
    console.log('\nAvailable commands:', Object.keys(COMMANDS).join(', '));
  }
}