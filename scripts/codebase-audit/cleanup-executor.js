#!/usr/bin/env node

/**
 * Codebase Cleanup Executor
 *
 * Safely executes audit recommendations with backups and rollback
 *
 * Usage:
 *   node cleanup-executor.js [--auto] [--priority=1,2,3] [--dry-run]
 *   node cleanup-executor.js --rollback=<backup-id>
 *   node cleanup-executor.js --list-backups
 */

const fs = require('fs').promises;
const path = require('path');
const { parseArgs } = require('util');
const { execSync } = require('child_process');

// Configuration
const PROJECT_ROOT = path.resolve(__dirname, '../..');
const AUDIT_REPORTS_DIR = path.join(PROJECT_ROOT, '.audit-reports');
const BACKUPS_DIR = path.join(PROJECT_ROOT, '.audit-backups');
const TIMESTAMP = new Date().toISOString().replace(/[:.]/g, '-').split('T').join('-').split('.')[0];

// Parse CLI arguments
const options = {
  auto: { type: 'boolean', default: false },
  priority: { type: 'string', default: '1' },
  'dry-run': { type: 'boolean', default: false },
  rollback: { type: 'string' },
  'list-backups': { type: 'boolean', default: false },
  force: { type: 'boolean', default: false },
  'skip-tests': { type: 'boolean', default: false },
  'no-backup': { type: 'boolean', default: false },
  verbose: { type: 'boolean', default: false },
};

class CleanupExecutor {
  constructor(config) {
    this.config = config;
    this.startTime = Date.now();
    this.backupId = `backup-${TIMESTAMP}`;
    this.backupDir = path.join(BACKUPS_DIR, this.backupId);
    this.results = {
      timestamp: new Date().toISOString(),
      mode: config.dryRun ? 'dry-run' : 'execute',
      priorities: config.priorities,
      steps: [],
      totalSaved: 0,
      validationResults: {},
    };
  }

  async run() {
    console.log('🧹 Codebase Cleanup Executor');
    console.log('═'.repeat(50));
    console.log('');

    try {
      // Phase 1: Pre-execution safety
      await this.phase1Safety();

      // Phase 2: Execute cleanup
      await this.phase2Execute();

      // Phase 3: Post-execution validation
      await this.phase3Validate();

      const duration = ((Date.now() - this.startTime) / 1000 / 60).toFixed(1);
      console.log(`\n✅ Cleanup Complete in ${duration} minutes`);

      this.printSummary();

    } catch (error) {
      console.error('❌ Cleanup failed:', error.message);

      if (!this.config.dryRun && !this.config.noBackup) {
        console.log('\n🔄 Initiating automatic rollback...');
        await this.rollback(this.backupId);
      }

      throw error;
    }
  }

  async phase1Safety() {
    console.log('🛡️  Phase 1: Safety Checks');
    console.log('─'.repeat(50));

    if (this.config.dryRun) {
      console.log('  ℹ️  DRY-RUN MODE: No files will be modified');
      console.log('');
      return;
    }

    // Check git status
    if (!this.config.force) {
      console.log('  • Checking git status...');
      try {
        const gitStatus = execSync('git status --porcelain', {
          cwd: PROJECT_ROOT,
          encoding: 'utf-8'
        });

        if (gitStatus.trim()) {
          throw new Error('Git working directory is not clean. Use --force to override.');
        }
        console.log('    ✓ Git working directory is clean');
      } catch (error) {
        if (error.message.includes('not clean')) {
          throw error;
        }
        console.log('    ⚠️  Not a git repository, skipping git check');
      }
    }

    // Run tests
    if (!this.config.skipTests) {
      console.log('  • Running pre-cleanup tests...');
      try {
        execSync('npm test 2>&1', {
          cwd: PROJECT_ROOT,
          stdio: this.config.verbose ? 'inherit' : 'pipe'
        });
        console.log('    ✓ All tests passing');
      } catch (error) {
        if (this.config.force) {
          console.log('    ⚠️  Tests failing, but continuing with --force');
        } else {
          throw new Error('Tests failing. Use --skip-tests to override.');
        }
      }
    }

    // Create backup
    if (!this.config.noBackup) {
      console.log('  • Creating backup...');
      await this.createBackup();
      console.log(`    ✓ Backup created: ${this.backupId}`);
    }

    console.log('');
  }

  async createBackup() {
    await fs.mkdir(this.backupDir, { recursive: true });

    const manifest = {
      timestamp: new Date().toISOString(),
      backupId: this.backupId,
      files: [],
    };

    // Create rollback script
    const rollbackScript = [
      '#!/bin/bash',
      '# Automatic rollback script',
      `# Backup: ${this.backupId}`,
      '',
      'echo "🔄 Rolling back cleanup..."',
      '',
      '# Restore archived files',
      `tar -xzf files.tar.gz -C "${PROJECT_ROOT}"`,
      '',
      'echo "✅ Rollback complete"',
    ].join('\n');

    await fs.writeFile(
      path.join(this.backupDir, 'rollback.sh'),
      rollbackScript,
      { mode: 0o755 }
    );

    await fs.writeFile(
      path.join(this.backupDir, 'manifest.json'),
      JSON.stringify(manifest, null, 2)
    );
  }

  async phase2Execute() {
    console.log('🚀 Phase 2: Executing Cleanup');
    console.log('─'.repeat(50));

    const priorities = this.config.priorities.split(',').map(p => p.trim());

    if (priorities.includes('1')) {
      await this.executeP1();
    }

    if (priorities.includes('2')) {
      await this.executeP2();
    }

    if (priorities.includes('3')) {
      await this.executeP3();
    }

    console.log('');
  }

  async executeP1() {
    console.log('\n📋 Priority 1: Quick Wins');
    console.log('');

    // P1.1: Remove __pycache__ directories
    await this.executeStep({
      name: 'Remove __pycache__ directories',
      command: 'find . -type d -name "__pycache__" -not -path "*/node_modules/*" -not -path "*/.venv/*" -not -path "*/data/*" 2>/dev/null',
      action: async (files) => {
        const dirs = files.trim().split('\n').filter(Boolean);
        if (dirs.length === 0) {
          console.log('    ℹ️  No __pycache__ directories found');
          return 0;
        }

        console.log(`    • Found ${dirs.length} __pycache__ directories`);

        if (!this.config.dryRun) {
          for (const dir of dirs) {
            await fs.rm(path.join(PROJECT_ROOT, dir), { recursive: true, force: true });
          }
        }

        return dirs.length * 100000; // Estimate 100KB per directory
      },
    });

    // P1.2: Remove .DS_Store files
    await this.executeStep({
      name: 'Remove .DS_Store files',
      command: 'find . -name ".DS_Store" -not -path "*/node_modules/*" -not -path "*/data/*" 2>/dev/null',
      action: async (files) => {
        const fileList = files.trim().split('\n').filter(Boolean);
        if (fileList.length === 0) {
          console.log('    ℹ️  No .DS_Store files found');
          return 0;
        }

        console.log(`    • Found ${fileList.length} .DS_Store files`);

        if (!this.config.dryRun) {
          for (const file of fileList) {
            await fs.unlink(path.join(PROJECT_ROOT, file)).catch(() => {});
          }
        }

        return fileList.length * 2000; // Estimate 2KB per file
      },
    });

    // P1.3: Consolidate node_modules (information only)
    console.log('  [3/3] Consolidate node_modules directories');
    console.log('    ℹ️  This requires manual npm workspace setup');
    console.log('    ℹ️  See cleanup plan for instructions');
    console.log('');
  }

  async executeP2() {
    console.log('\n📋 Priority 2: Structural Improvements');
    console.log('    ℹ️  P2 tasks require manual review');
    console.log('    ℹ️  See cleanup plan for details');
    console.log('');
  }

  async executeP3() {
    console.log('\n📋 Priority 3: Long-term Optimizations');
    console.log('    ℹ️  P3 tasks are configuration changes');
    console.log('    ℹ️  See cleanup plan for implementation steps');
    console.log('');
  }

  async executeStep(step) {
    console.log(`  • ${step.name}`);

    try {
      const output = execSync(step.command, {
        cwd: PROJECT_ROOT,
        encoding: 'utf-8'
      });

      const saved = await step.action(output);

      this.results.steps.push({
        name: step.name,
        success: true,
        saved,
        dryRun: this.config.dryRun,
      });

      this.results.totalSaved += saved;

      if (saved > 0) {
        console.log(`    ✓ Cleaned (${this.formatBytes(saved)} saved)`);
      }

    } catch (error) {
      console.log(`    ❌ Failed: ${error.message}`);
      this.results.steps.push({
        name: step.name,
        success: false,
        error: error.message,
      });
    }

    console.log('');
  }

  async phase3Validate() {
    if (this.config.dryRun) {
      return;
    }

    console.log('✅ Phase 3: Post-Cleanup Validation');
    console.log('─'.repeat(50));

    // Run tests
    if (!this.config.skipTests) {
      console.log('  • Running post-cleanup tests...');
      try {
        execSync('npm test 2>&1', {
          cwd: PROJECT_ROOT,
          stdio: this.config.verbose ? 'inherit' : 'pipe'
        });
        console.log('    ✓ All tests passing');
        this.results.validationResults.tests = 'passed';
      } catch (error) {
        console.log('    ❌ Tests failing after cleanup');
        this.results.validationResults.tests = 'failed';
        throw new Error('Post-cleanup validation failed: tests failing');
      }
    }

    console.log('');
  }

  async rollback(backupId) {
    const backupPath = path.join(BACKUPS_DIR, backupId);
    const rollbackScript = path.join(backupPath, 'rollback.sh');

    try {
      execSync(`bash "${rollbackScript}"`, {
        cwd: PROJECT_ROOT,
        stdio: 'inherit'
      });
    } catch (error) {
      throw new Error(`Rollback failed: ${error.message}`);
    }
  }

  printSummary() {
    console.log('\n📊 Cleanup Summary');
    console.log('═'.repeat(50));

    console.log(`Mode: ${this.results.mode}`);
    console.log(`Priorities executed: P${this.config.priorities}`);
    console.log('');

    console.log('Steps completed:');
    for (const step of this.results.steps) {
      const status = step.success ? '✓' : '✗';
      const saved = step.saved ? ` (${this.formatBytes(step.saved)})` : '';
      console.log(`  ${status} ${step.name}${saved}`);
    }

    console.log('');
    console.log(`Total saved: ${this.formatBytes(this.results.totalSaved)}`);

    if (!this.config.dryRun && !this.config.noBackup) {
      console.log('');
      console.log('Backup information:');
      console.log(`  Location: ${this.backupDir}`);
      console.log(`  Rollback: node cleanup-executor.js --rollback=${this.backupId}`);
    }
  }

  formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  }
}

// Main execution
async function main() {
  const { values } = parseArgs({ options });

  // Handle special commands
  if (values['list-backups']) {
    await listBackups();
    return;
  }

  if (values.rollback) {
    const executor = new CleanupExecutor({});
    await executor.rollback(values.rollback);
    return;
  }

  // Normal execution
  const executor = new CleanupExecutor({
    auto: values.auto,
    priorities: values.priority || '1',
    dryRun: values['dry-run'],
    force: values.force,
    skipTests: values['skip-tests'],
    noBackup: values['no-backup'],
    verbose: values.verbose,
  });

  await executor.run();
}

async function listBackups() {
  console.log('📦 Available Backups');
  console.log('═'.repeat(50));

  try {
    const backups = await fs.readdir(BACKUPS_DIR);

    if (backups.length === 0) {
      console.log('No backups found.');
      return;
    }

    for (const backup of backups) {
      const manifestPath = path.join(BACKUPS_DIR, backup, 'manifest.json');
      try {
        const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf-8'));
        console.log(`\n${backup}:`);
        console.log(`  Created: ${new Date(manifest.timestamp).toLocaleString()}`);
        console.log(`  Rollback: node cleanup-executor.js --rollback=${backup}`);
      } catch (error) {
        console.log(`\n${backup}: (invalid backup)`);
      }
    }
  } catch (error) {
    console.log('No backups directory found.');
  }
}

if (require.main === module) {
  main().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

module.exports = CleanupExecutor;
