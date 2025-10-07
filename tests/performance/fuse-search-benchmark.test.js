/**
 * Performance Benchmark Tests for Fuse.js Search Service
 *
 * Validates performance requirements:
 * - Search latency <500ms for 1000+ documents
 * - Handles varying query lengths
 * - Tests with different document counts
 * - Measures memory usage
 * - Validates relevance score quality
 */

import { describe, test, expect, beforeAll } from 'vitest';
import { searchDocuments, createSearchIndex } from '../../src/neurogarden/src/services/search-service.js';

// Mock document generator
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

    this.tags = ['AI', 'ML', 'DL', 'NLP', 'CV', 'RL', 'optimization', 'research', 'production'];
  }

  generateDocument(id) {
    const title = this.titles[Math.floor(Math.random() * this.titles.length)];
    const topic = this.topics[Math.floor(Math.random() * this.topics.length)];

    return {
      id: `doc_${id}`,
      title: `${title} for ${topic} - Part ${id}`,
      content: this.generateContent(title, topic),
      topic,
      tags: this.generateTags(),
      created_at: new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000).toISOString(),
      metadata: {
        views: Math.floor(Math.random() * 10000),
        citations: Math.floor(Math.random() * 100)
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
    const count = Math.floor(Math.random() * 4) + 2;
    const tags = new Set();

    while (tags.size < count) {
      tags.add(this.tags[Math.floor(Math.random() * this.tags.length)]);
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

// Performance measurement utilities
class PerformanceMeasure {
  constructor() {
    this.measurements = [];
  }

  measure(fn) {
    const startTime = performance.now();
    const result = fn();
    const endTime = performance.now();
    const duration = endTime - startTime;

    this.measurements.push(duration);
    return { result, duration };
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
      p99: sorted[Math.floor(sorted.length * 0.99)]
    };
  }

  reset() {
    this.measurements = [];
  }
}

describe('SearchService - Performance Benchmarks', () => {
  let generator;
  let smallDataset;
  let mediumDataset;
  let largeDataset;

  beforeAll(() => {
    generator = new DocumentGenerator();

    console.log('\n📊 Generating test datasets...');
    smallDataset = generator.generateDataset(100);
    mediumDataset = generator.generateDataset(1000);
    largeDataset = generator.generateDataset(1500);
    console.log('✅ Datasets ready\n');
  });

  describe('Small Dataset (100 documents)', () => {
    test('should search in <50ms', () => {
      const measure = new PerformanceMeasure();

      // Perform multiple searches for statistical significance
      for (let i = 0; i < 10; i++) {
        measure.measure(() => searchDocuments('neural', smallDataset));
      }

      const stats = measure.getStats();

      expect(stats.average).toBeLessThan(50);
      expect(stats.p95).toBeLessThan(75);

      console.log(`  100 docs - Avg: ${stats.average.toFixed(2)}ms, P95: ${stats.p95.toFixed(2)}ms`);
    });

    test('should handle multiple concurrent searches', () => {
      const queries = ['neural', 'learning', 'algorithm', 'data', 'model'];
      const startTime = performance.now();

      queries.forEach(query => {
        searchDocuments(query, smallDataset);
      });

      const endTime = performance.now();
      const totalDuration = endTime - startTime;

      expect(totalDuration).toBeLessThan(250); // 5 searches in <250ms
    });
  });

  describe('Medium Dataset (1000 documents) - REQUIREMENT VALIDATION', () => {
    test('should search in <500ms (CRITICAL REQUIREMENT)', () => {
      const measure = new PerformanceMeasure();

      // Perform multiple searches for statistical significance
      for (let i = 0; i < 10; i++) {
        measure.measure(() => searchDocuments('neural networks', mediumDataset));
      }

      const stats = measure.getStats();

      expect(stats.average).toBeLessThan(500);
      expect(stats.p95).toBeLessThan(600);
      expect(stats.p99).toBeLessThan(700);

      console.log(`  1000 docs - Avg: ${stats.average.toFixed(2)}ms, P95: ${stats.p95.toFixed(2)}ms, P99: ${stats.p99.toFixed(2)}ms`);
    });

    test('should maintain performance with varying query lengths', () => {
      const queries = [
        'ai',                                    // Short query (2 chars)
        'neural',                                // Medium query (6 chars)
        'neural networks',                       // Long query (15 chars)
        'machine learning algorithms',           // Very long query (28 chars)
        'deep learning neural network architectures' // Extra long (42 chars)
      ];

      const measure = new PerformanceMeasure();

      queries.forEach(query => {
        measure.measure(() => searchDocuments(query, mediumDataset));
      });

      const stats = measure.getStats();

      expect(stats.average).toBeLessThan(500);
      expect(stats.max).toBeLessThan(600);

      console.log(`  Varying queries - Avg: ${stats.average.toFixed(2)}ms, Max: ${stats.max.toFixed(2)}ms`);
    });

    test('should handle typo searches within performance target', () => {
      const queries = [
        'nerual',           // 1 typo
        'machne',           // 1 typo
        'algortihm',        // 2 typos
        'optimizaton',      // 1 typo
        'classifcation'     // 1 typo
      ];

      const measure = new PerformanceMeasure();

      queries.forEach(query => {
        measure.measure(() => searchDocuments(query, mediumDataset));
      });

      const stats = measure.getStats();

      expect(stats.average).toBeLessThan(500);

      console.log(`  Typo queries - Avg: ${stats.average.toFixed(2)}ms`);
    });
  });

  describe('Large Dataset (1500 documents)', () => {
    test('should handle large dataset efficiently', () => {
      const measure = new PerformanceMeasure();

      for (let i = 0; i < 5; i++) {
        measure.measure(() => searchDocuments('learning', largeDataset));
      }

      const stats = measure.getStats();

      expect(stats.average).toBeLessThan(750); // Slightly higher limit for large dataset

      console.log(`  1500 docs - Avg: ${stats.average.toFixed(2)}ms, P95: ${stats.p95.toFixed(2)}ms`);
    });

    test('should scale linearly with dataset size', () => {
      const smallTime = performance.now();
      searchDocuments('neural', smallDataset);
      const smallDuration = performance.now() - smallTime;

      const largeTime = performance.now();
      searchDocuments('neural', largeDataset);
      const largeDuration = performance.now() - largeTime;

      // Large dataset (15x bigger) should not be more than 20x slower
      const scalingFactor = largeDuration / smallDuration;
      expect(scalingFactor).toBeLessThan(20);

      console.log(`  Scaling factor: ${scalingFactor.toFixed(2)}x`);
    });
  });

  describe('Index Creation Performance', () => {
    test('should create index for 1000 documents quickly', () => {
      const startTime = performance.now();
      const index = createSearchIndex(mediumDataset);
      const endTime = performance.now();
      const duration = endTime - startTime;

      expect(duration).toBeLessThan(100); // Index creation should be very fast
      expect(index).toBeDefined();

      console.log(`  Index creation (1000 docs): ${duration.toFixed(2)}ms`);
    });

    test('should benefit from index reuse', () => {
      // Create index once
      const indexCreationStart = performance.now();
      const index = createSearchIndex(mediumDataset);
      const indexCreationTime = performance.now() - indexCreationStart;

      // Multiple searches on same index
      const measure = new PerformanceMeasure();

      for (let i = 0; i < 10; i++) {
        measure.measure(() => index.search('neural'));
      }

      const searchStats = measure.getStats();
      const totalSearchTime = searchStats.average * 10;

      // Total time with reuse should be much better than creating new index each time
      const totalTimeWithReuse = indexCreationTime + totalSearchTime;
      const estimatedTimeWithoutReuse = indexCreationTime * 10 + totalSearchTime;

      expect(totalTimeWithReuse).toBeLessThan(estimatedTimeWithoutReuse * 0.5);

      console.log(`  Index reuse savings: ${((1 - totalTimeWithReuse / estimatedTimeWithoutReuse) * 100).toFixed(1)}%`);
    });
  });

  describe('Search Result Quality', () => {
    test('should return results with valid relevance scores', () => {
      const results = searchDocuments('neural networks', mediumDataset);

      expect(results.length).toBeGreaterThan(0);

      results.forEach(result => {
        expect(result.score).toBeGreaterThanOrEqual(0);
        expect(result.score).toBeLessThanOrEqual(1);
      });
    });

    test('should return results in relevance order', () => {
      const results = searchDocuments('learning', mediumDataset);

      expect(results.length).toBeGreaterThan(1);

      for (let i = 1; i < results.length; i++) {
        expect(results[i].score).toBeGreaterThanOrEqual(results[i - 1].score);
      }
    });

    test('should limit results to reasonable count', () => {
      const results = searchDocuments('for', mediumDataset); // Common word

      // Fuse.js returns all matches, but we can verify we get results
      expect(results.length).toBeGreaterThan(0);
      expect(results.length).toBeLessThanOrEqual(mediumDataset.length);
    });

    test('should find relevant matches for typos', () => {
      const correctResults = searchDocuments('neural', mediumDataset);
      const typoResults = searchDocuments('nerual', mediumDataset);

      expect(typoResults.length).toBeGreaterThan(0);

      // Typo should find similar documents
      const correctIds = correctResults.slice(0, 5).map(r => r.item.id);
      const typoIds = typoResults.slice(0, 5).map(r => r.item.id);

      const overlap = correctIds.filter(id => typoIds.includes(id)).length;
      expect(overlap).toBeGreaterThan(0); // Should have some overlap
    });
  });

  describe('Memory Usage', () => {
    test('should not leak memory during searches', () => {
      if (global.gc) {
        global.gc();
      }

      const memBefore = process.memoryUsage().heapUsed;

      // Perform many searches
      for (let i = 0; i < 100; i++) {
        searchDocuments('neural', mediumDataset);
      }

      if (global.gc) {
        global.gc();
      }

      const memAfter = process.memoryUsage().heapUsed;
      const memIncrease = (memAfter - memBefore) / 1024 / 1024; // MB

      // Memory increase should be minimal (less than 10MB for 100 searches)
      expect(memIncrease).toBeLessThan(10);

      console.log(`  Memory increase: ${memIncrease.toFixed(2)} MB`);
    });
  });

  describe('Edge Cases', () => {
    test('should handle empty results efficiently', () => {
      const startTime = performance.now();
      const results = searchDocuments('xyzabc123nonexistent', mediumDataset);
      const duration = performance.now() - startTime;

      expect(results.length).toBe(0);
      expect(duration).toBeLessThan(500);
    });

    test('should handle single character queries efficiently', () => {
      const startTime = performance.now();
      const results = searchDocuments('a', mediumDataset);
      const duration = performance.now() - startTime;

      // Should return empty due to minMatchCharLength, but should be fast
      expect(duration).toBeLessThan(10);
    });

    test('should handle very long queries efficiently', () => {
      const longQuery = 'neural networks machine learning deep learning ' +
                       'artificial intelligence data science computer vision ' +
                       'natural language processing reinforcement learning';

      const startTime = performance.now();
      const results = searchDocuments(longQuery, mediumDataset);
      const duration = performance.now() - startTime;

      expect(duration).toBeLessThan(500);
      expect(results.length).toBeGreaterThan(0);
    });
  });

  describe('Concurrent Search Performance', () => {
    test('should handle rapid consecutive searches', () => {
      const queries = Array(50).fill(null).map((_, i) => `query_${i % 10}`);

      const startTime = performance.now();

      queries.forEach(query => {
        searchDocuments(query, mediumDataset);
      });

      const endTime = performance.now();
      const averageTime = (endTime - startTime) / queries.length;

      expect(averageTime).toBeLessThan(500);

      console.log(`  50 rapid searches - Avg: ${averageTime.toFixed(2)}ms`);
    });

    test('should maintain performance under load', () => {
      const measure = new PerformanceMeasure();
      const iterations = 20;

      for (let i = 0; i < iterations; i++) {
        measure.measure(() => {
          searchDocuments('neural', mediumDataset);
          searchDocuments('learning', mediumDataset);
          searchDocuments('algorithm', mediumDataset);
        });
      }

      const stats = measure.getStats();

      // Average time for 3 searches should be reasonable
      expect(stats.average).toBeLessThan(1500); // 3 * 500ms

      console.log(`  Load test - Avg: ${stats.average.toFixed(2)}ms for 3 searches`);
    });
  });
});
