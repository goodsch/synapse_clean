/**
 * Cleanup Plan Generator
 *
 * Generates prioritized cleanup plan from audit results
 */

class CleanupPlanGenerator {
  constructor(auditResults) {
    this.results = auditResults;
  }

  async generate() {
    const plan = {
      p1: [], // Quick wins (2-4 hours, high savings)
      p2: [], // Structural (8-16 hours, medium savings)
      p3: [], // Long-term (16-32 hours, ongoing)
      totalSavings: 0,
      savingsPercentage: 0,
      markdown: '',
    };

    // Priority 1: Quick wins
    this.addBloatCleanup(plan);

    // Priority 2: Structural improvements
    this.addDeadCodeCleanup(plan);
    this.addDependencyCleanup(plan);

    // Priority 3: Long-term optimizations
    this.addRefactoringTasks(plan);

    // Calculate totals
    plan.totalSavings = this.results.discovery.bloat.totalBloatSize;
    const totalSize = this.results.discovery.fileInventory.totalSize;
    plan.savingsPercentage = Math.round((plan.totalSavings / totalSize) * 100);

    // Generate markdown
    plan.markdown = this.generateMarkdown(plan);

    return plan;
  }

  addBloatCleanup(plan) {
    const bloat = this.results.discovery.bloat;

    if (bloat.pycache.length > 0) {
      const totalSize = bloat.pycache.reduce((sum, item) => sum + item.size, 0);
      plan.p1.push({
        title: `Remove ${bloat.pycache.length} __pycache__ directories`,
        description: 'Python bytecode cache directories that can be safely removed',
        command: 'find . -type d -name "__pycache__" -exec rm -rf {} +',
        savings: totalSize,
        savingsFormatted: this.formatBytes(totalSize),
        effort: '5 minutes',
        risk: 'low',
        rollback: 'Directories will be recreated automatically on next Python execution',
      });
    }

    if (bloat.nodeModules.length > 1) {
      const totalSize = bloat.nodeModules.reduce((sum, item) => sum + item.size, 0);
      plan.p1.push({
        title: `Consolidate ${bloat.nodeModules.length} node_modules directories`,
        description: 'Multiple node_modules indicate duplicate dependencies',
        command: 'Implement npm workspaces or remove redundant package.json files',
        savings: totalSize * 0.7, // Estimate 70% savings from consolidation
        savingsFormatted: this.formatBytes(totalSize * 0.7),
        effort: '2-4 hours',
        risk: 'medium',
        rollback: 'Keep backup of package.json files before consolidation',
      });
    }

    if (bloat.dsStore.length > 0) {
      plan.p1.push({
        title: `Remove ${bloat.dsStore.length} .DS_Store files`,
        description: 'macOS metadata files',
        command: 'find . -name ".DS_Store" -delete',
        savings: bloat.dsStore.reduce((sum, item) => sum + item.size, 0),
        savingsFormatted: this.formatBytes(bloat.dsStore.reduce((sum, item) => sum + item.size, 0)),
        effort: '1 minute',
        risk: 'low',
        rollback: 'Files are harmless and will be recreated by macOS',
      });
    }
  }

  addDeadCodeCleanup(plan) {
    if (this.results.analysis.code && this.results.analysis.code.deadCode) {
      const deadCode = this.results.analysis.code.deadCode;

      if (deadCode.length > 0) {
        plan.p2.push({
          title: `Remove ${deadCode.length} dead code symbols`,
          description: 'Functions/classes that are defined but never called',
          command: 'Manual review and removal (use Serena for surgical edits)',
          savings: 50000, // Estimate
          savingsFormatted: '50 KB',
          effort: '4-8 hours',
          risk: 'medium',
          rollback: 'Create backup branch before deletion',
        });
      }
    }
  }

  addDependencyCleanup(plan) {
    if (this.results.analysis.dependencies && this.results.analysis.dependencies.unused) {
      const unused = this.results.analysis.dependencies.unused;

      if (unused.length > 0) {
        plan.p2.push({
          title: `Remove ${unused.length} unused dependencies`,
          description: 'Packages declared but not imported in code',
          command: 'Review and remove from package.json/requirements.txt',
          savings: 150000000, // Estimate 150MB
          savingsFormatted: '150 MB',
          effort: '2-4 hours',
          risk: 'medium',
          rollback: 'Keep backup of dependency files',
        });
      }
    }
  }

  addRefactoringTasks(plan) {
    plan.p3.push({
      title: 'Implement monitoring retention policy',
      description: 'Archive or delete old monitoring metrics',
      command: 'Create cleanup script for metrics older than 90 days',
      savings: 0,
      savingsFormatted: 'N/A',
      effort: '8-16 hours',
      risk: 'low',
      rollback: 'Backup metrics before implementing retention policy',
    });

    plan.p3.push({
      title: 'Consolidate root-level markdown files',
      description: 'Reduce 32 markdown files in root to 3-5 essential docs',
      command: 'Move files to docs/ directory or merge related content',
      savings: 5000000, // Estimate 5MB
      savingsFormatted: '5 MB',
      effort: '4-8 hours',
      risk: 'low',
      rollback: 'Keep backup of all markdown files',
    });
  }

  generateMarkdown(plan) {
    const lines = [];

    lines.push('# Codebase Cleanup Plan - Synapse');
    lines.push('');
    lines.push(`Generated: ${new Date().toLocaleDateString()}`);
    lines.push('');
    lines.push(`**Total Savings:** ${this.formatBytes(plan.totalSavings)} (${plan.savingsPercentage}% reduction)`);
    lines.push('');

    // Priority 1
    lines.push('## Priority 1: Quick Wins');
    lines.push('');
    for (const item of plan.p1) {
      lines.push(`### ${item.title}`);
      lines.push('');
      lines.push(`**Description:** ${item.description}`);
      lines.push(`**Savings:** ${item.savingsFormatted}`);
      lines.push(`**Effort:** ${item.effort}`);
      lines.push(`**Risk:** ${item.risk}`);
      lines.push('');
      lines.push('**Command:**');
      lines.push('```bash');
      lines.push(item.command);
      lines.push('```');
      lines.push('');
      lines.push(`**Rollback:** ${item.rollback}`);
      lines.push('');
    }

    // Priority 2
    lines.push('## Priority 2: Structural Improvements');
    lines.push('');
    for (const item of plan.p2) {
      lines.push(`### ${item.title}`);
      lines.push('');
      lines.push(`**Description:** ${item.description}`);
      lines.push(`**Savings:** ${item.savingsFormatted}`);
      lines.push(`**Effort:** ${item.effort}`);
      lines.push(`**Risk:** ${item.risk}`);
      lines.push('');
      lines.push('**Command:**');
      lines.push('```bash');
      lines.push(item.command);
      lines.push('```');
      lines.push('');
      lines.push(`**Rollback:** ${item.rollback}`);
      lines.push('');
    }

    // Priority 3
    lines.push('## Priority 3: Long-term Optimizations');
    lines.push('');
    for (const item of plan.p3) {
      lines.push(`### ${item.title}`);
      lines.push('');
      lines.push(`**Description:** ${item.description}`);
      lines.push(`**Effort:** ${item.effort}`);
      lines.push(`**Risk:** ${item.risk}`);
      lines.push('');
      lines.push('**Command:**');
      lines.push('```bash');
      lines.push(item.command);
      lines.push('```');
      lines.push('');
      lines.push(`**Rollback:** ${item.rollback}`);
      lines.push('');
    }

    return lines.join('\n');
  }

  formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  }
}

module.exports = CleanupPlanGenerator;
