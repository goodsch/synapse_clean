#!/usr/bin/env node

/**
 * QA Monitor - Quality and Performance Monitoring for Tasks 2 & 6
 *
 * Monitors:
 * - Frontend search performance (<500ms for 1000+ docs)
 * - Backend API performance (<200ms)
 * - Test execution and coverage
 * - Code quality gates
 * - Real-time progress tracking
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Configuration
const CONFIG = {
  PERFORMANCE_TARGETS: {
    FRONTEND_SEARCH: 500, // ms
    BACKEND_API: 200, // ms
    FUSE_INIT: 100, // ms
    QDRANT_QUERY: 150, // ms
    NEO4J_QUERY: 100, // ms
  },
  TEST_COVERAGE_TARGET: 80, // percent
  CHECK_INTERVAL: 2 * 60 * 60 * 1000, // 2 hours in ms
  SLACK_CHANNELS: {
    status: '#synapse-status',
    testing: '#synapse-testing',
    alerts: '#synapse-alerts',
  },
  PLANE_PROJECT_ID: '67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13',
};

// Performance tracking
class PerformanceMonitor {
  constructor() {
    this.metrics = {
      frontend: [],
      backend: [],
      database: [],
    };
  }

  async measureFrontendPerformance() {
    console.log('\n=== Frontend Performance Test ===');

    try {
      // Run Fuse.js benchmark
      const fuseBenchmark = execSync(
        'npm test -- tests/performance/fuse-search-benchmark.test.js --json',
        { encoding: 'utf8', cwd: process.cwd() }
      );

      const fuseResults = JSON.parse(fuseBenchmark);

      // Run SearchBar integration test
      const searchBarTest = execSync(
        'npm test -- tests/integration/searchbar-hybrid-search.test.js --json',
        { encoding: 'utf8', cwd: process.cwd() }
      );

      const searchBarResults = JSON.parse(searchBarTest);

      const metrics = {
        timestamp: new Date().toISOString(),
        fuseInitTime: fuseResults.fuseInitTime || 0,
        searchLatency: fuseResults.searchLatency || 0,
        qdrantApiTime: searchBarResults.qdrantApiTime || 0,
        totalResponseTime: fuseResults.searchLatency + searchBarResults.qdrantApiTime,
        passed: fuseResults.success && searchBarResults.success,
      };

      this.metrics.frontend.push(metrics);

      // Check against targets
      const warnings = [];
      if (metrics.totalResponseTime > CONFIG.PERFORMANCE_TARGETS.FRONTEND_SEARCH) {
        warnings.push(`⚠️ Frontend search exceeded target: ${metrics.totalResponseTime}ms > ${CONFIG.PERFORMANCE_TARGETS.FRONTEND_SEARCH}ms`);
      }
      if (metrics.fuseInitTime > CONFIG.PERFORMANCE_TARGETS.FUSE_INIT) {
        warnings.push(`⚠️ Fuse.js init exceeded target: ${metrics.fuseInitTime}ms > ${CONFIG.PERFORMANCE_TARGETS.FUSE_INIT}ms`);
      }

      console.log(`Frontend Total Response Time: ${metrics.totalResponseTime}ms`);
      console.log(`  - Fuse Init: ${metrics.fuseInitTime}ms`);
      console.log(`  - Search Latency: ${metrics.searchLatency}ms`);
      console.log(`  - Qdrant API: ${metrics.qdrantApiTime}ms`);
      console.log(`Status: ${metrics.passed ? '✅ PASSED' : '❌ FAILED'}`);

      if (warnings.length > 0) {
        console.log('\nWarnings:');
        warnings.forEach(w => console.log(w));
      }

      return { metrics, warnings };
    } catch (error) {
      console.error('Frontend performance test failed:', error.message);
      return { metrics: null, warnings: [`Error: ${error.message}`] };
    }
  }

  async measureBackendPerformance() {
    console.log('\n=== Backend Performance Test ===');

    try {
      // Run search API performance test
      const apiPerfTest = execSync(
        'npm test -- tests/performance/search-performance.test.js --json',
        { encoding: 'utf8', cwd: process.cwd() }
      );

      const apiResults = JSON.parse(apiPerfTest);

      const metrics = {
        timestamp: new Date().toISOString(),
        postgresQueryTime: apiResults.postgresQueryTime || 0,
        qdrantVectorTime: apiResults.qdrantVectorTime || 0,
        neo4jGraphTime: apiResults.neo4jGraphTime || 0,
        decayComputeTime: apiResults.decayComputeTime || 0,
        totalApiTime: apiResults.totalApiTime || 0,
        passed: apiResults.success,
      };

      this.metrics.backend.push(metrics);

      // Check against targets
      const warnings = [];
      if (metrics.totalApiTime > CONFIG.PERFORMANCE_TARGETS.BACKEND_API) {
        warnings.push(`⚠️ Backend API exceeded target: ${metrics.totalApiTime}ms > ${CONFIG.PERFORMANCE_TARGETS.BACKEND_API}ms`);
      }
      if (metrics.qdrantVectorTime > CONFIG.PERFORMANCE_TARGETS.QDRANT_QUERY) {
        warnings.push(`⚠️ Qdrant query exceeded target: ${metrics.qdrantVectorTime}ms > ${CONFIG.PERFORMANCE_TARGETS.QDRANT_QUERY}ms`);
      }
      if (metrics.neo4jGraphTime > CONFIG.PERFORMANCE_TARGETS.NEO4J_QUERY) {
        warnings.push(`⚠️ Neo4j query exceeded target: ${metrics.neo4jGraphTime}ms > ${CONFIG.PERFORMANCE_TARGETS.NEO4J_QUERY}ms`);
      }

      console.log(`Backend Total API Time: ${metrics.totalApiTime}ms`);
      console.log(`  - PostgreSQL: ${metrics.postgresQueryTime}ms`);
      console.log(`  - Qdrant: ${metrics.qdrantVectorTime}ms`);
      console.log(`  - Neo4j: ${metrics.neo4jGraphTime}ms`);
      console.log(`  - Decay Compute: ${metrics.decayComputeTime}ms`);
      console.log(`Status: ${metrics.passed ? '✅ PASSED' : '❌ FAILED'}`);

      if (warnings.length > 0) {
        console.log('\nWarnings:');
        warnings.forEach(w => console.log(w));
      }

      return { metrics, warnings };
    } catch (error) {
      console.error('Backend performance test failed:', error.message);
      return { metrics: null, warnings: [`Error: ${error.message}`] };
    }
  }

  generateReport() {
    const frontendAvg = this.metrics.frontend.reduce((sum, m) => sum + m.totalResponseTime, 0) / this.metrics.frontend.length;
    const backendAvg = this.metrics.backend.reduce((sum, m) => sum + m.totalApiTime, 0) / this.metrics.backend.length;

    return {
      frontend: {
        averageResponseTime: frontendAvg,
        target: CONFIG.PERFORMANCE_TARGETS.FRONTEND_SEARCH,
        status: frontendAvg <= CONFIG.PERFORMANCE_TARGETS.FRONTEND_SEARCH ? 'PASS' : 'FAIL',
        samples: this.metrics.frontend.length,
      },
      backend: {
        averageResponseTime: backendAvg,
        target: CONFIG.PERFORMANCE_TARGETS.BACKEND_API,
        status: backendAvg <= CONFIG.PERFORMANCE_TARGETS.BACKEND_API ? 'PASS' : 'FAIL',
        samples: this.metrics.backend.length,
      },
    };
  }
}

// Test execution and coverage
class TestRunner {
  async runTests(testType) {
    console.log(`\n=== Running ${testType} Tests ===`);

    const testPaths = {
      'frontend-unit': [
        'tests/unit/stores/search.test.js',
        'src/neurogarden/tests/unit/services/search-service.test.js',
      ],
      'backend-unit': [
        'tests/api/search.test.js',
      ],
      'integration': [
        'tests/integration/searchbar-hybrid-search.test.js',
        'tests/integration/searchbar-integration.test.js',
        'tests/integration/search-integration.test.js',
      ],
      'e2e': [
        'tests/e2e/search-e2e.spec.js',
        'tests/e2e/search-graph-user-flows.spec.js',
      ],
    };

    try {
      const tests = testPaths[testType] || [];
      const results = [];

      for (const testPath of tests) {
        try {
          console.log(`Running: ${testPath}`);
          const output = execSync(
            `npm test -- ${testPath} --coverage --json`,
            { encoding: 'utf8', cwd: process.cwd() }
          );

          const result = JSON.parse(output);
          results.push({
            testPath,
            passed: result.success,
            coverage: result.coverage || 0,
            duration: result.duration || 0,
          });

          console.log(`  ✅ Passed (${result.duration}ms)`);
        } catch (error) {
          results.push({
            testPath,
            passed: false,
            error: error.message,
          });
          console.log(`  ❌ Failed: ${error.message}`);
        }
      }

      return results;
    } catch (error) {
      console.error(`Test execution failed:`, error.message);
      return [];
    }
  }

  async getCoverage() {
    console.log('\n=== Coverage Analysis ===');

    try {
      const coverage = execSync(
        'npm run test:coverage -- --json',
        { encoding: 'utf8', cwd: process.cwd() }
      );

      const coverageData = JSON.parse(coverage);

      console.log(`Overall Coverage: ${coverageData.total}%`);
      console.log(`  - Statements: ${coverageData.statements}%`);
      console.log(`  - Branches: ${coverageData.branches}%`);
      console.log(`  - Functions: ${coverageData.functions}%`);
      console.log(`  - Lines: ${coverageData.lines}%`);

      const status = coverageData.total >= CONFIG.TEST_COVERAGE_TARGET ? '✅ PASSED' : '❌ FAILED';
      console.log(`Status: ${status} (Target: ${CONFIG.TEST_COVERAGE_TARGET}%)`);

      return coverageData;
    } catch (error) {
      console.error('Coverage analysis failed:', error.message);
      return null;
    }
  }
}

// Quality gate enforcement
class QualityGate {
  constructor(performanceMonitor, testRunner) {
    this.performanceMonitor = performanceMonitor;
    this.testRunner = testRunner;
  }

  async checkGates() {
    console.log('\n========================================');
    console.log('QUALITY GATE CHECK');
    console.log('========================================');

    const results = {
      timestamp: new Date().toISOString(),
      gates: [],
      passed: true,
    };

    // Gate 1: Performance targets
    const perfReport = this.performanceMonitor.generateReport();
    const perfGate = {
      name: 'Performance Targets',
      passed: perfReport.frontend.status === 'PASS' && perfReport.backend.status === 'PASS',
      details: perfReport,
    };
    results.gates.push(perfGate);
    results.passed = results.passed && perfGate.passed;

    console.log(`\nGate 1: Performance Targets - ${perfGate.passed ? '✅ PASSED' : '❌ FAILED'}`);

    // Gate 2: Test coverage
    const coverage = await this.testRunner.getCoverage();
    const coverageGate = {
      name: 'Test Coverage',
      passed: coverage && coverage.total >= CONFIG.TEST_COVERAGE_TARGET,
      details: coverage,
    };
    results.gates.push(coverageGate);
    results.passed = results.passed && coverageGate.passed;

    console.log(`\nGate 2: Test Coverage - ${coverageGate.passed ? '✅ PASSED' : '❌ FAILED'}`);

    // Gate 3: All tests passing
    const unitTests = await this.testRunner.runTests('frontend-unit');
    const integrationTests = await this.testRunner.runTests('integration');

    const allTestsPassing = [...unitTests, ...integrationTests].every(t => t.passed);
    const testsGate = {
      name: 'All Tests Passing',
      passed: allTestsPassing,
      details: { unitTests, integrationTests },
    };
    results.gates.push(testsGate);
    results.passed = results.passed && testsGate.passed;

    console.log(`\nGate 3: All Tests Passing - ${testsGate.passed ? '✅ PASSED' : '❌ FAILED'}`);

    // Overall result
    console.log('\n========================================');
    console.log(`OVERALL QUALITY GATE: ${results.passed ? '✅ PASSED' : '❌ FAILED'}`);
    console.log('========================================\n');

    return results;
  }

  async blockSubtaskIfFailing(taskId, subtaskId) {
    const gateResults = await this.checkGates();

    if (!gateResults.passed) {
      console.log(`\n⚠️  BLOCKING SUBTASK ${taskId}.${subtaskId} COMPLETION`);
      console.log('Quality gates failed. Fix issues before marking subtask complete.\n');

      return {
        blocked: true,
        reason: 'Quality gates failed',
        details: gateResults,
      };
    }

    console.log(`\n✅ Subtask ${taskId}.${subtaskId} can be marked complete`);

    return {
      blocked: false,
      details: gateResults,
    };
  }
}

// Main monitoring loop
class QAMonitor {
  constructor() {
    this.performanceMonitor = new PerformanceMonitor();
    this.testRunner = new TestRunner();
    this.qualityGate = new QualityGate(this.performanceMonitor, this.testRunner);
    this.lastCheck = null;
  }

  async runMonitoringCycle() {
    console.log('\n╔════════════════════════════════════════════════════════╗');
    console.log('║         QA MONITORING CYCLE - TASKS 2 & 6              ║');
    console.log('╚════════════════════════════════════════════════════════╝');

    // Performance monitoring
    const frontendPerf = await this.performanceMonitor.measureFrontendPerformance();
    const backendPerf = await this.performanceMonitor.measureBackendPerformance();

    // Test execution
    const frontendTests = await this.testRunner.runTests('frontend-unit');
    const backendTests = await this.testRunner.runTests('backend-unit');
    const integrationTests = await this.testRunner.runTests('integration');

    // Quality gate check
    const gateResults = await this.qualityGate.checkGates();

    // Save results
    this.saveResults({
      timestamp: new Date().toISOString(),
      performance: {
        frontend: frontendPerf,
        backend: backendPerf,
      },
      tests: {
        frontend: frontendTests,
        backend: backendTests,
        integration: integrationTests,
      },
      qualityGate: gateResults,
    });

    this.lastCheck = new Date();

    return gateResults;
  }

  saveResults(results) {
    const reportDir = path.join(process.cwd(), 'tests', 'monitoring', 'reports');

    if (!fs.existsSync(reportDir)) {
      fs.mkdirSync(reportDir, { recursive: true });
    }

    const reportFile = path.join(
      reportDir,
      `qa-report-${new Date().toISOString().replace(/[:.]/g, '-')}.json`
    );

    fs.writeFileSync(reportFile, JSON.stringify(results, null, 2));
    console.log(`\n📊 Report saved: ${reportFile}`);
  }

  async continuousMonitoring() {
    console.log('Starting continuous monitoring...');
    console.log(`Check interval: ${CONFIG.CHECK_INTERVAL / 1000 / 60} minutes\n`);

    // Initial run
    await this.runMonitoringCycle();

    // Schedule periodic runs
    setInterval(async () => {
      await this.runMonitoringCycle();
    }, CONFIG.CHECK_INTERVAL);
  }
}

// CLI interface
if (require.main === module) {
  const monitor = new QAMonitor();

  const args = process.argv.slice(2);
  const command = args[0];

  switch (command) {
    case 'check':
      monitor.runMonitoringCycle().then(() => process.exit(0));
      break;

    case 'continuous':
      monitor.continuousMonitoring();
      break;

    case 'gate':
      const taskId = args[1];
      const subtaskId = args[2];
      if (!taskId || !subtaskId) {
        console.error('Usage: node qa-monitor.js gate <taskId> <subtaskId>');
        process.exit(1);
      }
      monitor.qualityGate.blockSubtaskIfFailing(taskId, subtaskId)
        .then(result => {
          if (result.blocked) {
            process.exit(1);
          } else {
            process.exit(0);
          }
        });
      break;

    default:
      console.log('Usage: node qa-monitor.js [check|continuous|gate <taskId> <subtaskId>]');
      console.log('\nCommands:');
      console.log('  check      - Run single monitoring cycle');
      console.log('  continuous - Run continuous monitoring (every 2 hours)');
      console.log('  gate       - Check quality gate for specific subtask');
      process.exit(1);
  }
}

module.exports = { QAMonitor, PerformanceMonitor, TestRunner, QualityGate };
