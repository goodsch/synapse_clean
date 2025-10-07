#!/usr/bin/env node

/**
 * Synapse PM Command Interface
 * Simple commands for interacting with the autonomous PM
 */

const { execSync } = require('child_process');
const readline = require('readline');
const fs = require('fs');
const path = require('path');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// Color codes
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  blue: '\x1b[34m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  cyan: '\x1b[36m'
};

class SynapsePM {
  constructor() {
    this.configPath = path.join(__dirname, '..', 'config', 'synapse-pm.yaml');
    this.memoryNamespace = 'synapse-pm';
  }

  // Check PM status
  async status() {
    console.log(`${colors.blue}📊 PM Status Report${colors.reset}\n`);
    
    try {
      // Get swarm status
      const swarmStatus = execSync('npx claude-flow@alpha swarm status', { encoding: 'utf8' });
      console.log(`${colors.cyan}Active Swarms:${colors.reset}`);
      console.log(swarmStatus);
      
      // Get memory status
      const memoryStatus = execSync(`npx claude-flow@alpha memory list --namespace ${this.memoryNamespace}`, { encoding: 'utf8' });
      console.log(`${colors.cyan}Memory State:${colors.reset}`);
      console.log(memoryStatus);
      
      // Get current tasks
      const tasks = execSync('npx claude-flow@alpha task status', { encoding: 'utf8' });
      console.log(`${colors.cyan}Current Tasks:${colors.reset}`);
      console.log(tasks);
      
    } catch (error) {
      console.error(`${colors.red}Error getting status: ${error.message}${colors.reset}`);
    }
  }

  // Approve checkpoint
  async approve(checkpointId) {
    console.log(`${colors.green}✅ Approving checkpoint: ${checkpointId || 'current'}${colors.reset}`);
    
    try {
      execSync(`npx claude-flow@alpha memory store --namespace ${this.memoryNamespace}/checkpoints --key "${checkpointId || 'current'}" --value "approved"`);
      execSync(`npx claude-flow@alpha hooks trigger --event checkpoint-approved --data "${checkpointId || 'current'}"`);
      console.log(`${colors.green}Checkpoint approved. PM continuing...${colors.reset}`);
    } catch (error) {
      console.error(`${colors.red}Error approving checkpoint: ${error.message}${colors.reset}`);
    }
  }

  // Provide feedback
  async feedback(message) {
    console.log(`${colors.blue}💬 Recording feedback...${colors.reset}`);
    
    try {
      const timestamp = new Date().toISOString();
      execSync(`npx claude-flow@alpha memory store --namespace ${this.memoryNamespace}/feedback --key "${timestamp}" --value "${message}"`);
      execSync(`npx claude-flow@alpha hooks trigger --event user-feedback --data "${message}"`);
      console.log(`${colors.green}Feedback recorded. PM will adapt accordingly.${colors.reset}`);
    } catch (error) {
      console.error(`${colors.red}Error recording feedback: ${error.message}${colors.reset}`);
    }
  }

  // Pause operations
  async pause() {
    console.log(`${colors.yellow}⏸️  Pausing PM operations...${colors.reset}`);
    
    try {
      execSync('npx claude-flow@alpha swarm pause --all');
      execSync(`npx claude-flow@alpha memory store --namespace ${this.memoryNamespace}/state --key "status" --value "paused"`);
      console.log(`${colors.yellow}PM paused. Use 'resume' to continue.${colors.reset}`);
    } catch (error) {
      console.error(`${colors.red}Error pausing PM: ${error.message}${colors.reset}`);
    }
  }

  // Resume operations
  async resume() {
    console.log(`${colors.green}▶️  Resuming PM operations...${colors.reset}`);
    
    try {
      execSync('npx claude-flow@alpha swarm resume --all');
      execSync(`npx claude-flow@alpha memory store --namespace ${this.memoryNamespace}/state --key "status" --value "active"`);
      console.log(`${colors.green}PM resumed.${colors.reset}`);
    } catch (error) {
      console.error(`${colors.red}Error resuming PM: ${error.message}${colors.reset}`);
    }
  }

  // View progress report
  async report() {
    console.log(`${colors.bright}${colors.blue}📈 Progress Report${colors.reset}\n`);
    
    try {
      const report = execSync('npx claude-flow@alpha performance report --format detailed', { encoding: 'utf8' });
      console.log(report);
      
      // Get completion percentage
      const metrics = execSync('npx claude-flow@alpha metrics collect --components all', { encoding: 'utf8' });
      console.log(`${colors.cyan}Metrics:${colors.reset}`);
      console.log(metrics);
    } catch (error) {
      console.error(`${colors.red}Error generating report: ${error.message}${colors.reset}`);
    }
  }

  // Interactive mode
  async interactive() {
    console.log(`${colors.bright}${colors.green}🤖 Synapse PM Interactive Mode${colors.reset}`);
    console.log(`${colors.yellow}Commands: status, approve, feedback <msg>, pause, resume, report, exit${colors.reset}\n`);
    
    const prompt = () => {
      rl.question(`${colors.cyan}synapse-pm> ${colors.reset}`, async (input) => {
        const [command, ...args] = input.trim().split(' ');
        
        switch(command) {
          case 'status':
            await this.status();
            break;
          case 'approve':
            await this.approve(args[0]);
            break;
          case 'feedback':
            await this.feedback(args.join(' '));
            break;
          case 'pause':
            await this.pause();
            break;
          case 'resume':
            await this.resume();
            break;
          case 'report':
            await this.report();
            break;
          case 'exit':
          case 'quit':
            console.log(`${colors.yellow}Goodbye!${colors.reset}`);
            rl.close();
            process.exit(0);
            break;
          default:
            console.log(`${colors.red}Unknown command: ${command}${colors.reset}`);
        }
        
        prompt();
      });
    };
    
    prompt();
  }
}

// Main execution
const pm = new SynapsePM();
const command = process.argv[2];
const args = process.argv.slice(3);

switch(command) {
  case 'status':
    pm.status();
    break;
  case 'approve':
    pm.approve(args[0]);
    break;
  case 'feedback':
    pm.feedback(args.join(' '));
    break;
  case 'pause':
    pm.pause();
    break;
  case 'resume':
    pm.resume();
    break;
  case 'report':
    pm.report();
    break;
  case 'interactive':
  case 'i':
    pm.interactive();
    break;
  default:
    console.log(`${colors.bright}Synapse PM Commands:${colors.reset}`);
    console.log('  node pm-commands.js status              - Check PM status');
    console.log('  node pm-commands.js approve [id]        - Approve checkpoint');
    console.log('  node pm-commands.js feedback <message>  - Provide feedback');
    console.log('  node pm-commands.js pause               - Pause operations');
    console.log('  node pm-commands.js resume              - Resume operations');
    console.log('  node pm-commands.js report              - View progress report');
    console.log('  node pm-commands.js interactive         - Enter interactive mode');
}