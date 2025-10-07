#!/usr/bin/env node
/**
 * Quick Performance Test for Fuse.js Search Service
 *
 * Tests search performance with varying dataset sizes:
 * - 100 documents: <50ms target
 * - 1000 documents: <500ms target (REQUIREMENT)
 * - 1500 documents: <750ms target
 */

import SearchService from '../../src/neurogarden/src/services/search-service.js';

// Document generator
class DocumentGenerator {
  constructor() {
    this.titles = [
      'Neural Networks', 'Machine Learning', 'Deep Learning', 'AI Systems',
      'Data Science', 'Computer Vision', 'Natural Language Processing',
      'Reinforcement Learning', 'Pattern Recognition', 'Knowledge Graphs'
    ];

    this.tags = ['AI', 'ML', 'DL', 'NLP', 'CV', 'RL', 'optimization', 'research'];
  }

  generateDocument(id) {
    const title = this.titles[Math.floor(Math.random() * this.titles.length)];
    return {
      id: `doc_${id}`,
      title: `${title} - Part ${id}`,
      content: `This is a document about ${title.toLowerCase()}. It contains information about various aspects of the field.`,
      tags: [this.tags[Math.floor(Math.random() * this.tags.length)],
             this.tags[Math.floor(Math.random() * this.tags.length)]],
      created_at: new Date().toISOString()
    };
  }

  generateDataset(size) {
    return Array.from({ length: size }, (_, i) => this.generateDocument(i + 1));
  }
}

// Performance test runner
async function runPerformanceTests() {
  console.log('\n🚀 Fuse.js Search Performance Tests\n');
  console.log('='.repeat(70));

  const generator = new DocumentGenerator();
  const service = new SearchService();

  const testCases = [
    { size: 100, target: 50, name: 'Small Dataset' },
    { size: 1000, target: 500, name: 'Medium Dataset (REQUIREMENT)' },
    { size: 1500, target: 750, name: 'Large Dataset' }
  ];

  const results = [];

  for (const testCase of testCases) {
    console.log(`\n📊 ${testCase.name} (${testCase.size} documents)`);
    console.log(`🎯 Target: <${testCase.target}ms\n`);

    // Generate dataset
    const documents = generator.generateDataset(testCase.size);

    // Run multiple searches for statistical significance
    const durations = [];
    const queries = ['Neural', 'Learning', 'AI', 'Networks', 'Data'];

    for (const query of queries) {
      const result = await service.searchWithPerformance(documents, query);
      durations.push(result.metadata.duration);
    }

    // Calculate statistics
    const sorted = durations.sort((a, b) => a - b);
    const avg = sorted.reduce((a, b) => a + b, 0) / sorted.length;
    const p95 = sorted[Math.floor(sorted.length * 0.95)];

    const passed = avg < testCase.target;
    const status = passed ? '✅ PASSED' : '❌ FAILED';

    console.log(`   Average: ${avg.toFixed(2)}ms`);
    console.log(`   P95:     ${p95.toFixed(2)}ms`);
    console.log(`   Min:     ${sorted[0].toFixed(2)}ms`);
    console.log(`   Max:     ${sorted[sorted.length - 1].toFixed(2)}ms`);
    console.log(`   Status:  ${status}`);

    results.push({
      name: testCase.name,
      size: testCase.size,
      target: testCase.target,
      average: avg,
      p95: p95,
      passed: passed
    });
  }

  // Summary
  console.log('\n' + '='.repeat(70));
  console.log('📈 PERFORMANCE SUMMARY');
  console.log('='.repeat(70) + '\n');

  for (const result of results) {
    const status = result.passed ? '✅' : '❌';
    console.log(`${status} ${result.name}:`);
    console.log(`   ${result.average.toFixed(2)}ms average (target: <${result.target}ms)`);
  }

  const allPassed = results.every(r => r.passed);

  console.log('\n' + '='.repeat(70));
  console.log(allPassed ? '✅ ALL REQUIREMENTS MET' : '❌ SOME REQUIREMENTS NOT MET');
  console.log('='.repeat(70) + '\n');

  process.exit(allPassed ? 0 : 1);
}

// Run tests
runPerformanceTests().catch(error => {
  console.error('❌ Performance test failed:', error);
  process.exit(1);
});
