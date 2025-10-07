#!/usr/bin/env node

/**
 * Codebase Audit Orchestrator
 *
 * Implements 3-phase audit workflow:
 * - Phase 1: Discovery (Serena-powered, 2-3 min)
 * - Phase 2: Analysis (6 parallel agents, 5-8 min)
 * - Phase 3: Reporting (Plane + Cognee + Serena, 1-2 min)
 *
 * Usage:
 *   node orchestrator.js [--quick] [--focus=code|docs|config|deps]
 */

const fs = require('fs').promises;
const path = require('path');
const { parseArgs } = require('util');

// Module imports
const FileSystemAnalyzer = require('./modules/file-system-analyzer');
const CodeAnalyzer = require('./modules/code-analyzer');
const DependencyAnalyzer = require('./modules/dependency-analyzer');
const CleanupPlanGenerator = require('./modules/cleanup-plan-generator');
const PlaneIntegration = require('./modules/plane-integration');

// Configuration
const PROJECT_ROOT = path.resolve(__dirname, '../..');
const AUDIT_REPORTS_DIR = path.join(PROJECT_ROOT, '.audit-reports');
const TIMESTAMP = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0];

// Parse CLI arguments
const options = {
  quick: { type: 'boolean', default: false },
  focus: { type: 'string', default: 'all' },
};

class CodebaseAuditOrchestrator {
  constructor(config) {
    this.config = config;
    this.startTime = Date.now();
    this.results = {
      metadata: {
        timestamp: new Date().toISOString(),
        projectRoot: PROJECT_ROOT,
        mode: config.quick ? 'quick' : 'full',
        focus: config.focus,
      },
      discovery: {},
      analysis: {},
      recommendations: [],
    };
  }

  async run() {
    console.log('🚀 Starting Codebase Audit...\n');

    try {
      // Phase 1: Discovery (2-3 min)
      await this.phase1Discovery();

      // Phase 2: Analysis (5-8 min) - Parallel execution
      await this.phase2Analysis();

      // Phase 3: Reporting (1-2 min)
      await this.phase3Reporting();

      const duration = ((Date.now() - this.startTime) / 1000 / 60).toFixed(1);
      console.log(`\n✅ Audit Complete in ${duration} minutes`);

      this.printSummary();

    } catch (error) {
      console.error('❌ Audit failed:', error.message);
      throw error;
    }
  }

  async phase1Discovery() {
    console.log('📊 Phase 1: Discovery (Serena-powered)');
    console.log('─'.repeat(50));

    const fsAnalyzer = new FileSystemAnalyzer(PROJECT_ROOT);

    // Map project structure
    console.log('  • Mapping project structure...');
    this.results.discovery.fileInventory = await fsAnalyzer.scanDirectory();

    // Identify obvious bloat
    console.log('  • Identifying obvious bloat...');
    this.results.discovery.bloat = await fsAnalyzer.detectBloat();

    console.log(`  ✓ Discovered ${this.results.discovery.fileInventory.totalFiles} files`);
    console.log(`  ✓ Total size: ${this.formatBytes(this.results.discovery.fileInventory.totalSize)}`);
    console.log('');
  }

  async phase2Analysis() {
    console.log('🔍 Phase 2: Deep Analysis (Parallel Agents)');
    console.log('─'.repeat(50));

    // Run all analyzers in parallel
    const [codeAnalysis, depAnalysis] = await Promise.all([
      this.analyzeCode(),
      this.analyzeDependencies(),
    ]);

    this.results.analysis.code = codeAnalysis;
    this.results.analysis.dependencies = depAnalysis;

    console.log('');
  }

  async analyzeCode() {
    if (this.config.focus !== 'all' && this.config.focus !== 'code') {
      return { skipped: true };
    }

    console.log('  • Analyzing code with Serena...');
    const codeAnalyzer = new CodeAnalyzer(PROJECT_ROOT);

    const analysis = {
      deadCode: await codeAnalyzer.findDeadCode(),
      duplicates: await codeAnalyzer.findDuplicates(),
      complexity: await codeAnalyzer.analyzeComplexity(),
    };

    console.log(`    - Dead code: ${analysis.deadCode.length} symbols`);
    console.log(`    - Duplicates: ${analysis.duplicates.length} groups`);

    return analysis;
  }

  async analyzeDependencies() {
    if (this.config.focus !== 'all' && this.config.focus !== 'deps') {
      return { skipped: true };
    }

    console.log('  • Analyzing dependencies...');
    const depAnalyzer = new DependencyAnalyzer(PROJECT_ROOT);

    const analysis = {
      unused: await depAnalyzer.findUnused(),
      conflicts: await depAnalyzer.findConflicts(),
    };

    console.log(`    - Unused dependencies: ${analysis.unused.length}`);

    return analysis;
  }

  async phase3Reporting() {
    console.log('📄 Phase 3: Reporting & Integration');
    console.log('─'.repeat(50));

    // Generate cleanup plan
    console.log('  • Generating cleanup plan...');
    const planGenerator = new CleanupPlanGenerator(this.results);
    const cleanupPlan = await planGenerator.generate();
    this.results.cleanupPlan = cleanupPlan;

    // Save reports
    console.log('  • Saving audit reports...');
    await this.saveReports(cleanupPlan);

    // Create Plane issues
    console.log('  • Creating Plane issues...');
    const planeIntegration = new PlaneIntegration();
    const planeResult = await planeIntegration.createIssues(cleanupPlan);
    this.results.planeEpicId = planeResult.epicId;

    console.log(`  ✓ Plane Epic: SYNAP-${planeResult.epicId}`);
    console.log(`  ✓ Created ${planeResult.subIssues.length} sub-issues`);
  }

  async saveReports(cleanupPlan) {
    // Ensure reports directory exists
    await fs.mkdir(AUDIT_REPORTS_DIR, { recursive: true });

    // Save JSON audit report
    const auditReportPath = path.join(
      AUDIT_REPORTS_DIR,
      `audit-${TIMESTAMP}.json`
    );
    await fs.writeFile(
      auditReportPath,
      JSON.stringify(this.results, null, 2)
    );

    // Save markdown cleanup plan
    const cleanupPlanPath = path.join(
      AUDIT_REPORTS_DIR,
      `cleanup-plan-${TIMESTAMP}.md`
    );
    await fs.writeFile(cleanupPlanPath, cleanupPlan.markdown);

    console.log(`  ✓ Saved: ${auditReportPath}`);
    console.log(`  ✓ Saved: ${cleanupPlanPath}`);
  }

  printSummary() {
    const { discovery, analysis, cleanupPlan } = this.results;

    console.log('\n📊 Audit Summary');
    console.log('═'.repeat(50));

    // File statistics
    console.log(`📁 Files Analyzed: ${discovery.fileInventory.totalFiles}`);
    console.log(`  ├─ Source Code: ${discovery.fileInventory.codeFiles} files`);
    console.log(`  ├─ Tests: ${discovery.fileInventory.testFiles} files`);
    console.log(`  ├─ Documentation: ${discovery.fileInventory.docFiles} files`);
    console.log(`  └─ Other: ${discovery.fileInventory.otherFiles} files`);

    // Issues found
    console.log('\n🔍 Issues Found:');
    if (analysis.code && !analysis.code.skipped) {
      console.log(`  ├─ Dead Code: ${analysis.code.deadCode.length} symbols`);
      console.log(`  ├─ Duplicates: ${analysis.code.duplicates.length} groups`);
    }
    if (analysis.dependencies && !analysis.dependencies.skipped) {
      console.log(`  ├─ Unused Dependencies: ${analysis.dependencies.unused.length} packages`);
    }
    console.log(`  └─ Build Artifacts: ${discovery.bloat.pycache.length} __pycache__ dirs`);

    // Cleanup potential
    if (cleanupPlan) {
      const savings = this.formatBytes(cleanupPlan.totalSavings);
      const percentage = cleanupPlan.savingsPercentage;
      console.log(`\n🎯 Cleanup Potential: ${savings} (${percentage}% reduction)`);

      console.log('\n📋 Priority Actions:');
      console.log(`  ✅ P1 (HIGH): ${cleanupPlan.p1.length} quick wins`);
      console.log(`  ✅ P2 (MEDIUM): ${cleanupPlan.p2.length} structural improvements`);
      console.log(`  ✅ P3 (LOW): ${cleanupPlan.p3.length} long-term optimizations`);
    }

    console.log('\n📄 Full reports:');
    console.log(`  - ${AUDIT_REPORTS_DIR}/audit-${TIMESTAMP}.json`);
    console.log(`  - ${AUDIT_REPORTS_DIR}/cleanup-plan-${TIMESTAMP}.md`);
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

  const orchestrator = new CodebaseAuditOrchestrator({
    quick: values.quick,
    focus: values.focus || 'all',
  });

  await orchestrator.run();
}

if (require.main === module) {
  main().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

module.exports = CodebaseAuditOrchestrator;
