#!/usr/bin/env node

/**
 * Synapse PM-Swarm Dashboard
 * Real-time monitoring and control interface
 */

const { execSync, spawn } = require('child_process');
const readline = require('readline');
const fs = require('fs');
const path = require('path');

// Terminal colors
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  green: '\x1b[32m',
  blue: '\x1b[34m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m',
  bgBlue: '\x1b[44m',
  bgGreen: '\x1b[42m',
  bgYellow: '\x1b[43m',
  bgRed: '\x1b[41m'
};

class PMDashboard {
  constructor() {
    this.refreshInterval = 5000; // 5 seconds
    this.isRunning = false;
    this.currentPhase = 'initializing';
    this.phases = [
      'legacy-analysis',
      'architecture-design',
      'ui-ux-design',
      'cortex-ingestion',
      'neurogarden-reader',
      'integration',
      'launch'
    ];
  }

  clearScreen() {
    console.clear();
  }

  drawHeader() {
    const width = process.stdout.columns || 80;
    const title = ' 🧠 SYNAPSE PM-SWARM DASHBOARD ';
    const padding = Math.floor((width - title.length) / 2);
    
    console.log(`${colors.bgBlue}${colors.bright}${' '.repeat(width)}${colors.reset}`);
    console.log(`${colors.bgBlue}${colors.bright}${' '.repeat(padding)}${title}${' '.repeat(width - padding - title.length)}${colors.reset}`);
    console.log(`${colors.bgBlue}${colors.bright}${' '.repeat(width)}${colors.reset}`);
    console.log();
  }

  async getSwarmStatus() {
    try {
      const status = execSync('npx claude-flow@alpha swarm status --format json', { 
        encoding: 'utf8',
        stdio: ['pipe', 'pipe', 'ignore']
      });
      return JSON.parse(status);
    } catch (error) {
      return { 
        active_swarms: 0, 
        total_agents: 0,
        status: 'unknown'
      };
    }
  }

  async getMemoryStats() {
    try {
      const stats = execSync('npx claude-flow@alpha memory usage --format json', {
        encoding: 'utf8',
        stdio: ['pipe', 'pipe', 'ignore']
      });
      return JSON.parse(stats);
    } catch (error) {
      return {
        namespaces: 0,
        total_keys: 0,
        size: '0 KB'
      };
    }
  }

  async getCurrentPhase() {
    try {
      const phase = execSync('npx claude-flow@alpha memory query "current_phase" --namespace "pm-roadmap" 2>/dev/null | grep "Value:" | cut -d":" -f2 | head -1', {
        encoding: 'utf8',
        shell: true,
        stdio: ['pipe', 'pipe', 'ignore']
      }).trim();
      
      // If no phase found, return default
      if (!phase || phase.includes('MEMORY') || phase.includes('COMMANDS')) {
        return 'legacy-analysis';
      }
      return phase;
    } catch (error) {
      return 'legacy-analysis';
    }
  }

  async getProgress() {
    try {
      const progress = execSync('npx claude-flow@alpha task progress --format json', {
        encoding: 'utf8',
        stdio: ['pipe', 'pipe', 'ignore']
      });
      return JSON.parse(progress);
    } catch (error) {
      return {
        completed: 0,
        in_progress: 0,
        pending: 0,
        total: 0
      };
    }
  }

  async getQualityMetrics() {
    try {
      const metrics = execSync('npx claude-flow@alpha metrics collect --components quality --format json', {
        encoding: 'utf8',
        stdio: ['pipe', 'pipe', 'ignore']
      });
      return JSON.parse(metrics);
    } catch (error) {
      return {
        code_quality: 0,
        test_coverage: 0,
        documentation: 0
      };
    }
  }

  async getRisks() {
    try {
      const risks = execSync('npx claude-flow@alpha memory get --namespace pm/risks --key current', {
        encoding: 'utf8',
        stdio: ['pipe', 'pipe', 'ignore']
      });
      return JSON.parse(risks || '[]');
    } catch (error) {
      return [];
    }
  }

  formatProgressBar(percentage, width = 30) {
    const filled = Math.floor((percentage / 100) * width);
    const empty = width - filled;
    
    let color = colors.green;
    if (percentage < 30) color = colors.red;
    else if (percentage < 70) color = colors.yellow;
    
    return `${color}${'█'.repeat(filled)}${colors.dim}${'░'.repeat(empty)}${colors.reset} ${percentage}%`;
  }

  async drawDashboard() {
    this.clearScreen();
    this.drawHeader();
    
    // Get all data
    const [swarmStatus, memoryStats, currentPhase, progress, quality, risks] = await Promise.all([
      this.getSwarmStatus(),
      this.getMemoryStats(),
      this.getCurrentPhase(),
      this.getProgress(),
      this.getQualityMetrics(),
      this.getRisks()
    ]);
    
    // Current Phase
    const phaseIndex = this.phases.indexOf(currentPhase);
    const overallProgress = Math.floor(((phaseIndex + 1) / this.phases.length) * 100);
    
    console.log(`${colors.cyan}${colors.bright}📍 Current Phase:${colors.reset} ${colors.yellow}${currentPhase.toUpperCase()}${colors.reset}`);
    console.log(`${colors.cyan}Overall Progress:${colors.reset} ${this.formatProgressBar(overallProgress)}`);
    console.log();
    
    // Swarm Activity
    console.log(`${colors.cyan}${colors.bright}🐝 Swarm Activity${colors.reset}`);
    console.log(`├─ Active Swarms: ${colors.green}${swarmStatus.active_swarms}${colors.reset}`);
    console.log(`├─ Total Agents: ${colors.green}${swarmStatus.total_agents}${colors.reset}`);
    console.log(`└─ Status: ${swarmStatus.status === 'active' ? colors.green : colors.yellow}${swarmStatus.status}${colors.reset}`);
    console.log();
    
    // Task Progress
    const taskCompletion = progress.total > 0 
      ? Math.floor((progress.completed / progress.total) * 100) 
      : 0;
    
    console.log(`${colors.cyan}${colors.bright}📋 Task Progress${colors.reset}`);
    console.log(`├─ Completed: ${colors.green}${progress.completed}${colors.reset}`);
    console.log(`├─ In Progress: ${colors.yellow}${progress.in_progress}${colors.reset}`);
    console.log(`├─ Pending: ${colors.dim}${progress.pending}${colors.reset}`);
    console.log(`└─ Completion: ${this.formatProgressBar(taskCompletion)}`);
    console.log();
    
    // Quality Gates
    console.log(`${colors.cyan}${colors.bright}✅ Quality Gates${colors.reset}`);
    console.log(`├─ Code Quality: ${this.formatProgressBar(quality.code_quality || 0, 20)}`);
    console.log(`├─ Test Coverage: ${this.formatProgressBar(quality.test_coverage || 0, 20)}`);
    console.log(`└─ Documentation: ${this.formatProgressBar(quality.documentation || 0, 20)}`);
    console.log();
    
    // Memory Usage
    console.log(`${colors.cyan}${colors.bright}💾 Memory System${colors.reset}`);
    console.log(`├─ Namespaces: ${colors.green}${memoryStats.namespaces}${colors.reset}`);
    console.log(`├─ Total Keys: ${colors.green}${memoryStats.total_keys}${colors.reset}`);
    console.log(`└─ Size: ${colors.green}${memoryStats.size}${colors.reset}`);
    console.log();
    
    // Active Risks
    if (risks.length > 0) {
      console.log(`${colors.yellow}${colors.bright}⚠️  Active Risks${colors.reset}`);
      risks.slice(0, 3).forEach((risk, i) => {
        const prefix = i === risks.length - 1 ? '└─' : '├─';
        console.log(`${prefix} ${risk.level}: ${risk.description}`);
      });
      console.log();
    }
    
    // Commands
    console.log(`${colors.dim}${'─'.repeat(60)}${colors.reset}`);
    console.log(`${colors.dim}Commands: [s]tatus [a]pprove [f]eedback [p]ause [r]efresh [q]uit${colors.reset}`);
  }

  async handleCommand(cmd) {
    switch(cmd.toLowerCase()) {
      case 's':
        console.log(`\n${colors.cyan}Fetching detailed status...${colors.reset}`);
        const status = execSync('npm run pm:status', { encoding: 'utf8' });
        console.log(status);
        console.log(`\n${colors.dim}Press any key to continue...${colors.reset}`);
        await this.waitForKey();
        break;
        
      case 'a':
        console.log(`\n${colors.green}Approving current checkpoint...${colors.reset}`);
        execSync('npm run pm:approve');
        console.log(`${colors.green}✓ Checkpoint approved${colors.reset}`);
        await this.sleep(2000);
        break;
        
      case 'f':
        const rl = readline.createInterface({
          input: process.stdin,
          output: process.stdout
        });
        
        const feedback = await new Promise(resolve => {
          rl.question(`\n${colors.cyan}Enter feedback: ${colors.reset}`, resolve);
        });
        rl.close();
        
        if (feedback) {
          execSync(`npm run pm:feedback "${feedback}"`);
          console.log(`${colors.green}✓ Feedback recorded${colors.reset}`);
          await this.sleep(2000);
        }
        break;
        
      case 'p':
        console.log(`\n${colors.yellow}Pausing PM operations...${colors.reset}`);
        execSync('npm run pm:pause');
        console.log(`${colors.yellow}⏸ PM paused${colors.reset}`);
        await this.sleep(2000);
        break;
        
      case 'r':
        console.log(`\n${colors.cyan}Refreshing...${colors.reset}`);
        break;
        
      case 'q':
        this.isRunning = false;
        console.log(`\n${colors.yellow}Exiting dashboard...${colors.reset}`);
        process.exit(0);
        break;
        
      default:
        // Ignore other keys
        break;
    }
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  waitForKey() {
    return new Promise(resolve => {
      process.stdin.once('data', resolve);
    });
  }

  async run() {
    this.isRunning = true;
    
    // Set up raw mode for single key input
    if (process.stdin.isTTY) {
      process.stdin.setRawMode(true);
    }
    process.stdin.resume();
    process.stdin.setEncoding('utf8');
    
    // Handle keypress
    process.stdin.on('data', async (key) => {
      if (key === '\u0003') { // Ctrl+C
        this.isRunning = false;
        process.exit(0);
      }
      await this.handleCommand(key);
    });
    
    // Main loop
    while (this.isRunning) {
      await this.drawDashboard();
      await this.sleep(this.refreshInterval);
    }
  }
}

// Launch dashboard
const dashboard = new PMDashboard();

console.log(`${colors.cyan}${colors.bright}Launching PM Dashboard...${colors.reset}`);
console.log(`${colors.dim}Dashboard will refresh every 5 seconds${colors.reset}\n`);

setTimeout(() => {
  dashboard.run().catch(error => {
    console.error(`${colors.red}Dashboard error: ${error.message}${colors.reset}`);
    process.exit(1);
  });
}, 1000);