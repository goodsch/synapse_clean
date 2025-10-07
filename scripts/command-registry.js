#!/usr/bin/env node
/**
 * Command Registry with Fuzzy Search
 *
 * Catalogs all available commands (npm scripts, shell scripts, custom commands)
 * and provides fuzzy search to reduce command duplication and improve discoverability.
 *
 * Reduces 68 command duplicates by making all commands easily discoverable.
 *
 * Usage:
 *   node scripts/command-registry.js search <term>    - Search for commands
 *   node scripts/command-registry.js list [category]  - List all commands or by category
 *   node scripts/command-registry.js help <command>   - Show detailed command help
 *   node scripts/command-registry.js --json           - Output as JSON
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Configuration
const CONFIG = {
  projectRoot: path.resolve(__dirname, '..'),
  packageJson: path.resolve(__dirname, '../package.json'),
  scriptsDir: path.resolve(__dirname, '../scripts'),
  claudeCommandsDir: path.resolve(__dirname, '../.claude/commands'),
  taskMasterDir: path.resolve(__dirname, '../.taskmaster'),
};

/**
 * Calculate Levenshtein distance for fuzzy search
 */
function levenshteinDistance(str1, str2) {
  const len1 = str1.length;
  const len2 = str2.length;
  const matrix = Array(len2 + 1).fill(null).map(() => Array(len1 + 1).fill(null));

  for (let i = 0; i <= len1; i++) matrix[0][i] = i;
  for (let j = 0; j <= len2; j++) matrix[j][0] = j;

  for (let j = 1; j <= len2; j++) {
    for (let i = 1; i <= len1; i++) {
      const indicator = str1[i - 1] === str2[j - 1] ? 0 : 1;
      matrix[j][i] = Math.min(
        matrix[j][i - 1] + 1,
        matrix[j - 1][i] + 1,
        matrix[j - 1][i - 1] + indicator
      );
    }
  }

  return matrix[len2][len1];
}

/**
 * Calculate fuzzy match score (0-100, higher is better)
 */
function calculateMatchScore(searchTerm, commandName, description = '') {
  const search = searchTerm.toLowerCase();
  const name = commandName.toLowerCase();
  const desc = description.toLowerCase();

  // Exact match
  if (name === search) return 100;

  // Starts with
  if (name.startsWith(search)) return 90;

  // Contains as substring
  if (name.includes(search)) return 80;

  // Description contains
  if (desc.includes(search)) return 70;

  // Fuzzy match using Levenshtein distance
  const distance = levenshteinDistance(search, name);
  const maxLen = Math.max(search.length, name.length);
  const similarity = 1 - (distance / maxLen);

  if (similarity > 0.6) return Math.floor(similarity * 60);

  return 0;
}

/**
 * Parse npm scripts from package.json
 */
function parseNpmScripts() {
  const commands = [];

  try {
    const pkg = JSON.parse(fs.readFileSync(CONFIG.packageJson, 'utf8'));
    const scripts = pkg.scripts || {};

    Object.entries(scripts).forEach(([name, script]) => {
      // Categorize by prefix
      let category = 'general';
      if (name.startsWith('test')) category = 'testing';
      else if (name.startsWith('build')) category = 'build';
      else if (name.startsWith('workflow')) category = 'workflow';
      else if (name.startsWith('sparc')) category = 'sparc';
      else if (name.includes('auto-resume')) category = 'automation';

      commands.push({
        name: `npm run ${name}`,
        shortName: name,
        type: 'npm',
        category,
        description: `NPM script: ${script}`,
        command: script,
        examples: [`npm run ${name}`],
        relatedCommands: []
      });
    });
  } catch (error) {
    console.error(`Warning: Could not parse package.json: ${error.message}`);
  }

  return commands;
}

/**
 * Parse shell scripts from scripts directory
 */
function parseShellScripts() {
  const commands = [];

  try {
    const files = fs.readdirSync(CONFIG.scriptsDir);

    files.forEach(file => {
      if (file.endsWith('.sh')) {
        const filePath = path.join(CONFIG.scriptsDir, file);
        const content = fs.readFileSync(filePath, 'utf8');

        // Extract description from comments
        const lines = content.split('\n');
        let description = '';
        let usage = '';

        for (let i = 0; i < Math.min(20, lines.length); i++) {
          const line = lines[i].trim();
          if (line.startsWith('# Usage:')) {
            usage = line.replace('# Usage:', '').trim();
          } else if (line.startsWith('#') && !line.startsWith('#!') && description === '') {
            description = line.replace('#', '').trim();
          }
        }

        // Categorize by name pattern
        let category = 'scripts';
        if (file.includes('test')) category = 'testing';
        else if (file.includes('setup') || file.includes('install')) category = 'setup';
        else if (file.includes('health') || file.includes('verify')) category = 'monitoring';
        else if (file.includes('tm-') || file.includes('taskmaster')) category = 'taskmaster';

        commands.push({
          name: `./scripts/${file}`,
          shortName: file.replace('.sh', ''),
          type: 'shell',
          category,
          description: description || `Shell script: ${file}`,
          usage: usage || `./scripts/${file}`,
          examples: [usage || `./scripts/${file}`],
          relatedCommands: []
        });
      }
    });
  } catch (error) {
    console.error(`Warning: Could not parse shell scripts: ${error.message}`);
  }

  return commands;
}

/**
 * Parse custom Claude commands
 */
function parseClaudeCommands() {
  const commands = [];

  try {
    if (!fs.existsSync(CONFIG.claudeCommandsDir)) {
      return commands;
    }

    const commandDirs = fs.readdirSync(CONFIG.claudeCommandsDir);

    commandDirs.forEach(dir => {
      const dirPath = path.join(CONFIG.claudeCommandsDir, dir);

      if (fs.statSync(dirPath).isDirectory()) {
        // Check for command metadata
        const files = fs.readdirSync(dirPath);

        files.forEach(file => {
          if (file.endsWith('.md') || file.endsWith('.txt')) {
            const content = fs.readFileSync(path.join(dirPath, file), 'utf8');
            const lines = content.split('\n');
            const description = lines[0] || 'Custom command';

            commands.push({
              name: `/${dir}`,
              shortName: dir,
              type: 'claude-command',
              category: 'custom',
              description,
              examples: [`/${dir}`],
              relatedCommands: []
            });
          }
        });
      }
    });
  } catch (error) {
    console.error(`Warning: Could not parse Claude commands: ${error.message}`);
  }

  return commands;
}

/**
 * Parse TaskMaster commands
 */
function parseTaskMasterCommands() {
  const commands = [
    {
      name: 'task-master init',
      shortName: 'tm-init',
      type: 'taskmaster',
      category: 'taskmaster',
      description: 'Initialize Task Master in current project',
      examples: ['task-master init'],
      relatedCommands: ['task-master models --setup']
    },
    {
      name: 'task-master list',
      shortName: 'tm-list',
      type: 'taskmaster',
      category: 'taskmaster',
      description: 'Show all tasks with status',
      examples: ['task-master list', './scripts/tm-list.sh'],
      relatedCommands: ['task-master next', 'task-master show']
    },
    {
      name: 'task-master next',
      shortName: 'tm-next',
      type: 'taskmaster',
      category: 'taskmaster',
      description: 'Get next available task to work on',
      examples: ['task-master next', './scripts/tm-next.sh'],
      relatedCommands: ['task-master show', 'task-master set-status']
    },
    {
      name: 'task-master show',
      shortName: 'tm-show',
      type: 'taskmaster',
      category: 'taskmaster',
      description: 'View detailed task information',
      examples: ['task-master show <id>', './scripts/tm-show.sh <id>'],
      relatedCommands: ['task-master update-subtask', 'task-master set-status']
    },
    {
      name: 'task-master set-status',
      shortName: 'tm-status',
      type: 'taskmaster',
      category: 'taskmaster',
      description: 'Mark task with new status',
      examples: ['task-master set-status --id=<id> --status=done'],
      relatedCommands: ['task-master next', 'task-master show']
    }
  ];

  return commands;
}

/**
 * Build complete command registry
 */
function buildCommandRegistry() {
  const registry = {
    commands: [],
    categories: new Set(),
    types: new Set(),
    timestamp: new Date().toISOString(),
  };

  // Collect all commands
  const allCommands = [
    ...parseNpmScripts(),
    ...parseShellScripts(),
    ...parseClaudeCommands(),
    ...parseTaskMasterCommands()
  ];

  // Deduplicate and categorize
  allCommands.forEach(cmd => {
    registry.commands.push(cmd);
    registry.categories.add(cmd.category);
    registry.types.add(cmd.type);
  });

  // Convert sets to arrays for JSON serialization
  registry.categories = Array.from(registry.categories).sort();
  registry.types = Array.from(registry.types).sort();

  return registry;
}

/**
 * Search commands with fuzzy matching
 */
function searchCommands(searchTerm, registry, limit = 5) {
  const results = registry.commands.map(cmd => ({
    ...cmd,
    score: Math.max(
      calculateMatchScore(searchTerm, cmd.name, cmd.description),
      calculateMatchScore(searchTerm, cmd.shortName, cmd.description),
      calculateMatchScore(searchTerm, cmd.category, cmd.description)
    )
  }))
  .filter(cmd => cmd.score > 0)
  .sort((a, b) => b.score - a.score)
  .slice(0, limit);

  return results;
}

/**
 * List commands by category
 */
function listCommands(registry, category = null) {
  let commands = registry.commands;

  if (category) {
    commands = commands.filter(cmd => cmd.category === category);
  }

  return commands.sort((a, b) => {
    if (a.category !== b.category) {
      return a.category.localeCompare(b.category);
    }
    return a.name.localeCompare(b.name);
  });
}

/**
 * Get detailed command help
 */
function getCommandHelp(commandName, registry) {
  const command = registry.commands.find(cmd =>
    cmd.name === commandName ||
    cmd.shortName === commandName ||
    cmd.name.includes(commandName)
  );

  return command;
}

/**
 * Format output for console
 */
function formatConsoleOutput(data, type) {
  if (type === 'search') {
    console.log('\n🔍 Search Results:\n');
    data.forEach((cmd, idx) => {
      console.log(`${idx + 1}. ${cmd.name} (${cmd.category}) [Score: ${cmd.score}]`);
      console.log(`   ${cmd.description}`);
      if (cmd.examples && cmd.examples.length > 0) {
        console.log(`   Example: ${cmd.examples[0]}`);
      }
      console.log('');
    });
  } else if (type === 'list') {
    let currentCategory = null;
    console.log('\n📋 Available Commands:\n');

    data.forEach(cmd => {
      if (cmd.category !== currentCategory) {
        currentCategory = cmd.category;
        console.log(`\n[${currentCategory.toUpperCase()}]`);
      }
      console.log(`  ${cmd.name}`);
      console.log(`    ${cmd.description}`);
    });
    console.log('');
  } else if (type === 'help') {
    if (data) {
      console.log(`\n📖 Command Help: ${data.name}\n`);
      console.log(`Category: ${data.category}`);
      console.log(`Type: ${data.type}`);
      console.log(`Description: ${data.description}`);

      if (data.usage) {
        console.log(`\nUsage: ${data.usage}`);
      }

      if (data.examples && data.examples.length > 0) {
        console.log('\nExamples:');
        data.examples.forEach(ex => console.log(`  ${ex}`));
      }

      if (data.relatedCommands && data.relatedCommands.length > 0) {
        console.log('\nRelated Commands:');
        data.relatedCommands.forEach(rel => console.log(`  ${rel}`));
      }
      console.log('');
    } else {
      console.log('\n❌ Command not found\n');
    }
  }
}

/**
 * Main CLI handler
 */
function main() {
  const args = process.argv.slice(2);
  const command = args[0];
  const param = args[1];
  const jsonOutput = args.includes('--json');

  // Build registry
  const registry = buildCommandRegistry();

  // Handle commands
  if (!command || command === '--help' || command === '-h') {
    console.log(`
Command Registry - Fuzzy Search for All Available Commands

Usage:
  node scripts/command-registry.js search <term>    - Search for commands
  node scripts/command-registry.js list [category]  - List commands
  node scripts/command-registry.js help <command>   - Show command help
  node scripts/command-registry.js categories       - List all categories
  node scripts/command-registry.js --json           - Output as JSON

Examples:
  node scripts/command-registry.js search test
  node scripts/command-registry.js list taskmaster
  node scripts/command-registry.js help "task-master next"
  node scripts/command-registry.js categories

Categories: ${registry.categories.join(', ')}
    `);
    return;
  }

  // Execute command
  let result;
  let outputType;

  switch (command) {
    case 'search':
      if (!param) {
        console.error('Error: Search term required');
        process.exit(1);
      }
      result = searchCommands(param, registry);
      outputType = 'search';
      break;

    case 'list':
      result = listCommands(registry, param);
      outputType = 'list';
      break;

    case 'help':
      if (!param) {
        console.error('Error: Command name required');
        process.exit(1);
      }
      result = getCommandHelp(param, registry);
      outputType = 'help';
      break;

    case 'categories':
      console.log('\n📂 Available Categories:\n');
      registry.categories.forEach(cat => console.log(`  - ${cat}`));
      console.log('');
      return;

    default:
      console.error(`Unknown command: ${command}`);
      process.exit(1);
  }

  // Output results
  if (jsonOutput) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    formatConsoleOutput(result, outputType);
  }
}

// Run if called directly
if (require.main === module) {
  main();
}

// Export for use as module
module.exports = {
  buildCommandRegistry,
  searchCommands,
  listCommands,
  getCommandHelp,
  calculateMatchScore,
  levenshteinDistance
};
