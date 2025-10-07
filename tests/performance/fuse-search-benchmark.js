/**
 * Fuse.js Search Performance Benchmark
 *
 * Validates search latency requirements:
 * - 100 docs: <50ms
 * - 1,000 docs: <500ms (requirement)
 * - 10,000 docs: <2000ms
 *
 * Measures:
 * - Average latency
 * - P95 latency
 * - P99 latency
 * - Memory usage
 */

const Fuse = require('fuse.js');
const { performance } = require('perf_hooks');
const fs = require('fs');
const path = require('path');

// Mock Document Generator
class DocumentGenerator {
  constructor() {
    this.titles = [
      'Neural Networks', 'Machine Learning', 'Deep Learning', 'AI Systems',
      'Data Science', 'Computer Vision', 'Natural Language Processing',
      'Reinforcement Learning', 'Pattern Recognition', 'Knowledge Graphs',
      'Semantic Search', 'Information Retrieval', 'Text Mining',
      'Cognitive Computing', 'Expert Systems', 'Fuzzy Logic',
      'Genetic Algorithms', 'Neural Architecture', 'Transfer Learning',
      'Ensemble Methods', 'Feature Engineering', 'Model Optimization'
    ];

    this.topics = [
      'algorithms', 'optimization', 'classification', 'regression',
      'clustering', 'dimensionality reduction', 'ensemble learning',
      'supervised learning', 'unsupervised learning', 'semi-supervised',
      'active learning', 'online learning', 'batch processing',
      'real-time systems', 'distributed computing', 'edge computing'
    ];

    this.authors = [
      'Dr. Smith', 'Prof. Johnson', 'Dr. Williams', 'Prof. Brown',
      'Dr. Davis', 'Prof. Miller', 'Dr. Wilson', 'Prof. Moore',
      'Dr. Taylor', 'Prof. Anderson', 'Dr. Thomas', 'Prof. Jackson'
    ];
  }

  generateDocument(id) {
    const title = this.titles[Math.floor(Math.random() * this.titles.length)];
    const topic = this.topics[Math.floor(Math.random() * this.topics.length)];
    const author = this.authors[Math.floor(Math.random() * this.authors.length)];

    return {
      id: `doc_${id}`,
      title: `${title} for ${topic} - Part ${id}`,
      content: this.generateContent(title, topic),
      author,
      topic,
      tags: this.generateTags(),
      created_at: new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000).toISOString(),
      metadata: {
        views: Math.floor(Math.random() * 10000),
        citations: Math.floor(Math.random() * 100),
        category: topic
      }
    };
  }

  generateContent(title, topic) {
    const sentences = [
      `This document explores ${title.toLowerCase()} in the context of ${topic}.`,
      `We present a comprehensive analysis of ${topic} techniques.`,
      `The methodology involves advanced ${title.toLowerCase()} approaches.`,
      `Results demonstrate significant improvements in ${topic} performance.`,
      `Our experiments validate the effectiveness of ${title.toLowerCase()}.`,
      `The proposed framework enhances ${topic} capabilities.`,
      `We evaluate multiple scenarios for ${title.toLowerCase()} applications.`,
      `Integration with existing ${topic} systems is seamless.`
    ];

    const paragraphs = Math.floor(Math.random() * 3) + 2;
    let content = '';

    for (let i = 0; i < paragraphs; i++) {
      const sentenceCount = Math.floor(Math.random() * 4) + 3;
      for (let j = 0; j < sentenceCount; j++) {
        content += sentences[Math.floor(Math.random() * sentences.length)] + ' ';
      }
      content += '\n\n';
    }

    return content.trim();
  }

  generateTags() {
    const allTags = ['AI', 'ML', 'DL', 'NLP', 'CV', 'RL', 'optimization', 'research', 'production'];
    const count = Math.floor(Math.random() * 4) + 2;
    const tags = new Set();

    while (tags.size < count) {
      tags.add(allTags[Math.floor(Math.random() * allTags.length)]);
    }

    return Array.from(tags);
  }

  generateDataset(size) {
    const documents = [];
    for (let i = 0; i < size; i++) {
      documents.push(this.generateDocument(i + 1));
    }
    return documents;
  }
}

// Latency Measurement Utilities
class LatencyMeasure {
  constructor() {
    this.measurements = [];
  }

  measure(fn) {
    const start = performance.now();
    const result = fn();
    const end = performance.now();
    const latency = end - start;

    this.measurements.push(latency);
    return { result, latency };
  }

  async measureAsync(fn) {
    const start = performance.now();
    const result = await fn();
    const end = performance.now();
    const latency = end - start;

    this.measurements.push(latency);
    return { result, latency };
  }

  getStats() {
    if (this.measurements.length === 0) {
      return null;
    }

    const sorted = [...this.measurements].sort((a, b) => a - b);
    const sum = sorted.reduce((a, b) => a + b, 0);

    return {
      count: sorted.length,
      average: sum / sorted.length,
      median: sorted[Math.floor(sorted.length / 2)],
      min: sorted[0],
      max: sorted[sorted.length - 1],
      p95: sorted[Math.floor(sorted.length * 0.95)],
      p99: sorted[Math.floor(sorted.length * 0.99)],
      stdDev: this.calculateStdDev(sorted, sum / sorted.length)
    };
  }

  calculateStdDev(values, mean) {
    const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
    return Math.sqrt(variance);
  }

  reset() {
    this.measurements = [];
  }
}

// Memory Usage Tracker
class MemoryTracker {
  getUsage() {
    const usage = process.memoryUsage();
    return {
      heapUsed: usage.heapUsed / 1024 / 1024, // MB
      heapTotal: usage.heapTotal / 1024 / 1024, // MB
      external: usage.external / 1024 / 1024, // MB
      rss: usage.rss / 1024 / 1024 // MB
    };
  }

  getDelta(before, after) {
    return {
      heapUsed: after.heapUsed - before.heapUsed,
      heapTotal: after.heapTotal - before.heapTotal,
      external: after.external - before.external,
      rss: after.rss - before.rss
    };
  }
}

// Fuse.js Configuration
const FUSE_OPTIONS = {
  keys: [
    { name: 'title', weight: 0.4 },
    { name: 'content', weight: 0.3 },
    { name: 'author', weight: 0.15 },
    { name: 'tags', weight: 0.15 }
  ],
  threshold: 0.3,
  includeScore: true,
  includeMatches: true,
  minMatchCharLength: 2,
  shouldSort: true,
  findAllMatches: false,
  location: 0,
  distance: 100
};

// Benchmark Runner
class FuseBenchmark {
  constructor() {
    this.generator = new DocumentGenerator();
    this.latencyMeasure = new LatencyMeasure();
    this.memoryTracker = new MemoryTracker();
    this.results = {
      timestamp: new Date().toISOString(),
      datasets: []
    };
  }

  async runBenchmark() {
    console.log('🚀 Fuse.js Performance Benchmark\n');
    console.log('Testing search latency with different dataset sizes...\n');

    const datasetSizes = [
      { size: 100, target: 50, name: 'Small' },
      { size: 1000, target: 500, name: 'Medium' },
      { size: 10000, target: 2000, name: 'Large' }
    ];

    for (const config of datasetSizes) {
      await this.benchmarkDataset(config);
    }

    this.generateReport();
  }

  async benchmarkDataset(config) {
    console.log(`\n${'='.repeat(70)}`);
    console.log(`📊 Dataset: ${config.name} (${config.size.toLocaleString()} documents)`);
    console.log(`🎯 Target Latency: <${config.target}ms`);
    console.log('='.repeat(70));

    // Generate dataset
    console.log('\n⏳ Generating mock documents...');
    const documents = this.generator.generateDataset(config.size);

    // Initialize Fuse
    console.log('⏳ Initializing Fuse.js index...');
    const memBefore = this.memoryTracker.getUsage();
    const initStart = performance.now();
    const fuse = new Fuse(documents, FUSE_OPTIONS);
    const initEnd = performance.now();
    const memAfter = this.memoryTracker.getUsage();

    console.log(`✅ Index built in ${(initEnd - initStart).toFixed(2)}ms`);
    console.log(`💾 Memory delta: ${this.memoryTracker.getDelta(memBefore, memAfter).heapUsed.toFixed(2)} MB`);

    // Test scenarios
    const scenarios = [
      { name: 'Single Query', queries: 1 },
      { name: '10 Consecutive Queries', queries: 10 },
      { name: '100 Consecutive Queries', queries: 100 }
    ];

    const datasetResults = {
      size: config.size,
      name: config.name,
      target: config.target,
      indexBuildTime: initEnd - initStart,
      memoryUsage: this.memoryTracker.getDelta(memBefore, memAfter),
      scenarios: []
    };

    for (const scenario of scenarios) {
      const scenarioResult = await this.benchmarkScenario(fuse, scenario, documents);
      datasetResults.scenarios.push(scenarioResult);
    }

    this.results.datasets.push(datasetResults);
  }

  async benchmarkScenario(fuse, scenario, documents) {
    console.log(`\n📝 Scenario: ${scenario.name}`);

    this.latencyMeasure.reset();
    const queries = this.generateQueries(scenario.queries, documents);

    // Warm-up run
    fuse.search(queries[0]);

    // Actual benchmark
    const memBefore = this.memoryTracker.getUsage();

    for (const query of queries) {
      this.latencyMeasure.measure(() => fuse.search(query));
    }

    const memAfter = this.memoryTracker.getUsage();
    const stats = this.latencyMeasure.getStats();

    // Display results
    console.log(`   Queries: ${stats.count}`);
    console.log(`   Average: ${stats.average.toFixed(2)}ms`);
    console.log(`   Median:  ${stats.median.toFixed(2)}ms`);
    console.log(`   Min:     ${stats.min.toFixed(2)}ms`);
    console.log(`   Max:     ${stats.max.toFixed(2)}ms`);
    console.log(`   P95:     ${stats.p95.toFixed(2)}ms`);
    console.log(`   P99:     ${stats.p99.toFixed(2)}ms`);
    console.log(`   StdDev:  ${stats.stdDev.toFixed(2)}ms`);

    return {
      name: scenario.name,
      queryCount: scenario.queries,
      stats,
      memoryDelta: this.memoryTracker.getDelta(memBefore, memAfter)
    };
  }

  generateQueries(count, documents) {
    const queries = [];
    const searchTerms = [
      'neural', 'learning', 'algorithm', 'optimization', 'data',
      'model', 'training', 'classification', 'network', 'analysis',
      'Deep Learning', 'Machine Learning', 'optimization techniques',
      'neural architecture', 'pattern recognition'
    ];

    for (let i = 0; i < count; i++) {
      queries.push(searchTerms[i % searchTerms.length]);
    }

    return queries;
  }

  generateReport() {
    console.log('\n\n' + '='.repeat(70));
    console.log('📈 PERFORMANCE SUMMARY');
    console.log('='.repeat(70));

    for (const dataset of this.results.datasets) {
      console.log(`\n${dataset.name} Dataset (${dataset.size.toLocaleString()} documents):`);
      console.log(`  Index Build Time: ${dataset.indexBuildTime.toFixed(2)}ms`);
      console.log(`  Memory Usage: ${dataset.memoryUsage.heapUsed.toFixed(2)} MB`);
      console.log(`  Target: <${dataset.target}ms`);

      for (const scenario of dataset.scenarios) {
        const passed = scenario.stats.average < dataset.target;
        const status = passed ? '✅ PASSED' : '❌ FAILED';
        console.log(`\n  ${scenario.name}: ${status}`);
        console.log(`    Average: ${scenario.stats.average.toFixed(2)}ms (target: <${dataset.target}ms)`);
        console.log(`    P95: ${scenario.stats.p95.toFixed(2)}ms`);
        console.log(`    P99: ${scenario.stats.p99.toFixed(2)}ms`);
      }
    }

    // Overall assessment
    console.log('\n\n' + '='.repeat(70));
    console.log('🎯 REQUIREMENT VALIDATION');
    console.log('='.repeat(70));

    const requirements = [
      { size: 100, target: 50, name: 'Small' },
      { size: 1000, target: 500, name: 'Medium' },
      { size: 10000, target: 2000, name: 'Large' }
    ];

    let allPassed = true;

    for (const req of requirements) {
      const dataset = this.results.datasets.find(d => d.size === req.size);
      if (dataset) {
        const singleQuery = dataset.scenarios.find(s => s.name === 'Single Query');
        const passed = singleQuery.stats.average < req.target;
        allPassed = allPassed && passed;

        const status = passed ? '✅' : '❌';
        console.log(`${status} ${req.name} (${req.size} docs): ${singleQuery.stats.average.toFixed(2)}ms / ${req.target}ms`);
      }
    }

    console.log('\n' + '='.repeat(70));
    console.log(allPassed ? '✅ ALL REQUIREMENTS PASSED' : '❌ SOME REQUIREMENTS FAILED');
    console.log('='.repeat(70));

    // Save detailed report
    this.saveReport();
  }

  saveReport() {
    const reportDir = path.join(__dirname, '../../reports');
    if (!fs.existsSync(reportDir)) {
      fs.mkdirSync(reportDir, { recursive: true });
    }

    const reportPath = path.join(reportDir, 'fuse-search-benchmark-report.json');

    const detailedReport = {
      ...this.results,
      metadata: {
        nodeVersion: process.version,
        platform: process.platform,
        arch: process.arch,
        fuseOptions: FUSE_OPTIONS
      },
      summary: this.generateSummary()
    };

    fs.writeFileSync(reportPath, JSON.stringify(detailedReport, null, 2));
    console.log(`\n📄 Detailed report saved to: ${reportPath}`);
  }

  generateSummary() {
    const summary = {
      totalDatasets: this.results.datasets.length,
      requirements: []
    };

    for (const dataset of this.results.datasets) {
      const singleQuery = dataset.scenarios.find(s => s.name === 'Single Query');
      summary.requirements.push({
        size: dataset.size,
        name: dataset.name,
        target: dataset.target,
        actual: singleQuery.stats.average,
        passed: singleQuery.stats.average < dataset.target,
        p95: singleQuery.stats.p95,
        p99: singleQuery.stats.p99
      });
    }

    summary.allPassed = summary.requirements.every(r => r.passed);
    return summary;
  }
}

// Main execution
if (require.main === module) {
  const benchmark = new FuseBenchmark();

  benchmark.runBenchmark()
    .then(() => {
      console.log('\n✅ Benchmark complete!\n');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Benchmark failed:', error);
      process.exit(1);
    });
}

module.exports = { FuseBenchmark, DocumentGenerator, LatencyMeasure, MemoryTracker };
