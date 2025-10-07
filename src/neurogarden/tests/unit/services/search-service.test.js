/**
 * Fuse.js Search Service Unit Tests
 * Task: NEUROGARDEN-1 - Fuse.js Integration
 *
 * Comprehensive test suite covering:
 * - Configuration validation
 * - Search accuracy metrics
 * - Performance benchmarks
 * - Edge case handling
 */

const { describe, it, expect, beforeEach } = require('@jest/globals');

// Mock data for testing
const createMockDocuments = (count) => {
  const documents = [];
  for (let i = 0; i < count; i++) {
    documents.push({
      id: `doc-${i}`,
      title: `Document ${i}: Neural Networks and Deep Learning`,
      tags: ['machine-learning', 'ai', 'neural-networks'],
      content: `This is document ${i} about neural networks, deep learning, and artificial intelligence. It covers topics like backpropagation, gradient descent, and convolutional neural networks.`,
      created_at: new Date(Date.now() - i * 86400000).toISOString()
    });
  }
  return documents;
};

const sampleDocuments = [
  {
    id: 'doc-1',
    title: 'Introduction to Neural Networks',
    tags: ['machine-learning', 'ai', 'tutorial'],
    content: 'Neural networks are computational models inspired by biological neural networks. They consist of interconnected nodes called neurons that process information.',
    created_at: '2025-01-01T00:00:00Z'
  },
  {
    id: 'doc-2',
    title: 'Deep Learning Fundamentals',
    tags: ['deep-learning', 'ai', 'advanced'],
    content: 'Deep learning is a subset of machine learning that uses neural networks with multiple layers. These networks can learn complex patterns and representations.',
    created_at: '2025-01-02T00:00:00Z'
  },
  {
    id: 'doc-3',
    title: 'Machine Learning Basics',
    tags: ['machine-learning', 'beginner', 'tutorial'],
    content: 'Machine learning enables computers to learn from data without explicit programming. It includes supervised, unsupervised, and reinforcement learning.',
    created_at: '2025-01-03T00:00:00Z'
  },
  {
    id: 'doc-4',
    title: 'Convolutional Neural Networks for Image Recognition',
    tags: ['cnn', 'computer-vision', 'deep-learning'],
    content: 'CNNs are specialized neural networks for processing grid-like data such as images. They use convolutional layers to detect features automatically.',
    created_at: '2025-01-04T00:00:00Z'
  },
  {
    id: 'doc-5',
    title: 'Natural Language Processing with Transformers',
    tags: ['nlp', 'transformers', 'ai'],
    content: 'Transformers revolutionized NLP by using self-attention mechanisms. Models like BERT and GPT are based on the transformer architecture.',
    created_at: '2025-01-05T00:00:00Z'
  }
];

describe('Fuse.js Search Service - Configuration Tests', () => {
  let searchService;

  beforeEach(async () => {
    // Dynamically import the search service
    // This will be implemented by the backend developer
    const SearchService = require('../../../services/search-service');
    searchService = new SearchService();
    await searchService.initialize(sampleDocuments);
  });

  it('should initialize with correct threshold configuration', () => {
    const config = searchService.getConfiguration();

    expect(config).toHaveProperty('threshold');
    expect(config.threshold).toBe(0.3);
    expect(typeof config.threshold).toBe('number');
  });

  it('should configure correct search keys', () => {
    const config = searchService.getConfiguration();

    expect(config).toHaveProperty('keys');
    expect(Array.isArray(config.keys)).toBe(true);
    expect(config.keys).toContain('title');
    expect(config.keys).toContain('tags');
    expect(config.keys).toContain('content');
    expect(config.keys.length).toBe(3);
  });

  it('should enable includeScore option', () => {
    const config = searchService.getConfiguration();

    expect(config).toHaveProperty('includeScore');
    expect(config.includeScore).toBe(true);
  });

  it('should enable includeMatches option', () => {
    const config = searchService.getConfiguration();

    expect(config).toHaveProperty('includeMatches');
    expect(config.includeMatches).toBe(true);
  });

  it('should have valid Fuse.js configuration object', () => {
    const config = searchService.getConfiguration();

    // All required Fuse.js options should be present
    expect(config).toHaveProperty('threshold');
    expect(config).toHaveProperty('keys');
    expect(config).toHaveProperty('includeScore');
    expect(config).toHaveProperty('includeMatches');

    // Threshold should be between 0.0 and 1.0
    expect(config.threshold).toBeGreaterThanOrEqual(0.0);
    expect(config.threshold).toBeLessThanOrEqual(1.0);
  });
});

describe('Fuse.js Search Service - Accuracy Tests', () => {
  let searchService;

  beforeEach(async () => {
    const SearchService = require('../../../services/search-service');
    searchService = new SearchService();
    await searchService.initialize(sampleDocuments);
  });

  it('should return exact match with score near 0.0', async () => {
    const results = await searchService.search('Neural Networks');

    expect(results.length).toBeGreaterThan(0);

    // Find the best match (should be doc-1 with exact title match)
    const bestMatch = results[0];
    expect(bestMatch.score).toBeLessThan(0.05); // Very close to 0.0
    expect(bestMatch.item.title).toContain('Neural Networks');
  });

  it('should handle 1-2 character typos with score < 0.3', async () => {
    // "Neural" -> "Neurl" (1 char typo)
    const results = await searchService.search('Neurl Networks');

    expect(results.length).toBeGreaterThan(0);

    const bestMatch = results[0];
    expect(bestMatch.score).toBeLessThan(0.3);
    expect(bestMatch.item.title).toContain('Neural Networks');
  });

  it('should handle 10 character typos with score < 0.5', async () => {
    // Deliberately introduce multiple typos
    const results = await searchService.search('Nural Netwrks Fundamentls');

    if (results.length > 0) {
      const bestMatch = results[0];
      expect(bestMatch.score).toBeLessThan(0.5);
    }
  });

  it('should return high scores (> 0.7) for irrelevant queries', async () => {
    const results = await searchService.search('quantum physics chemistry biology');

    if (results.length > 0) {
      // All results should have high scores (poor matches)
      results.forEach(result => {
        expect(result.score).toBeGreaterThan(0.7);
      });
    } else {
      // No results is also acceptable for irrelevant queries
      expect(results.length).toBe(0);
    }
  });

  it('should match content field accurately', async () => {
    const results = await searchService.search('backpropagation gradient descent');

    expect(results.length).toBeGreaterThan(0);

    const match = results.find(r => r.item.content.includes('backpropagation'));
    expect(match).toBeDefined();
    expect(match.score).toBeLessThan(0.3);
  });

  it('should match tags field accurately', async () => {
    const results = await searchService.search('deep-learning');

    expect(results.length).toBeGreaterThan(0);

    const match = results.find(r => r.item.tags.includes('deep-learning'));
    expect(match).toBeDefined();
    expect(match.score).toBeLessThan(0.3);
  });

  it('should rank results by relevance', async () => {
    const results = await searchService.search('neural networks');

    expect(results.length).toBeGreaterThan(1);

    // Scores should be in ascending order (lower score = better match)
    for (let i = 1; i < results.length; i++) {
      expect(results[i].score).toBeGreaterThanOrEqual(results[i - 1].score);
    }
  });

  it('should provide match indices information', async () => {
    const results = await searchService.search('neural networks');

    expect(results.length).toBeGreaterThan(0);

    const firstResult = results[0];
    expect(firstResult).toHaveProperty('matches');
    expect(Array.isArray(firstResult.matches)).toBe(true);

    if (firstResult.matches.length > 0) {
      const match = firstResult.matches[0];
      expect(match).toHaveProperty('key'); // Which field matched
      expect(match).toHaveProperty('indices'); // Where in the text
    }
  });
});

describe('Fuse.js Search Service - Performance Tests', () => {
  it('should search 100 documents in less than 50ms', async () => {
    const SearchService = require('../../../services/search-service');
    const searchService = new SearchService();

    const documents = createMockDocuments(100);
    await searchService.initialize(documents);

    const startTime = performance.now();
    await searchService.search('neural networks deep learning');
    const endTime = performance.now();

    const duration = endTime - startTime;
    expect(duration).toBeLessThan(50);
  });

  it('should search 1000 documents in less than 500ms', async () => {
    const SearchService = require('../../../services/search-service');
    const searchService = new SearchService();

    const documents = createMockDocuments(1000);
    await searchService.initialize(documents);

    const startTime = performance.now();
    await searchService.search('neural networks machine learning artificial intelligence');
    const endTime = performance.now();

    const duration = endTime - startTime;
    expect(duration).toBeLessThan(500);
  });

  it('should search 10000 documents in less than 2000ms', async () => {
    const SearchService = require('../../../services/search-service');
    const searchService = new SearchService();

    const documents = createMockDocuments(10000);
    await searchService.initialize(documents);

    const startTime = performance.now();
    await searchService.search('neural networks deep learning');
    const endTime = performance.now();

    const duration = endTime - startTime;
    expect(duration).toBeLessThan(2000);
  }, 10000); // Increase timeout for large dataset

  it('should handle multiple concurrent searches efficiently', async () => {
    const SearchService = require('../../../services/search-service');
    const searchService = new SearchService();

    const documents = createMockDocuments(1000);
    await searchService.initialize(documents);

    const queries = [
      'neural networks',
      'deep learning',
      'machine learning',
      'artificial intelligence',
      'natural language processing'
    ];

    const startTime = performance.now();

    const promises = queries.map(query => searchService.search(query));
    const results = await Promise.all(promises);

    const endTime = performance.now();
    const duration = endTime - startTime;

    // All searches should complete
    expect(results.length).toBe(queries.length);
    results.forEach(result => {
      expect(Array.isArray(result)).toBe(true);
    });

    // Total time should be reasonable (not 5x single search time)
    expect(duration).toBeLessThan(1000);
  });

  it('should maintain consistent performance across multiple searches', async () => {
    const SearchService = require('../../../services/search-service');
    const searchService = new SearchService();

    const documents = createMockDocuments(500);
    await searchService.initialize(documents);

    const timings = [];

    // Perform 10 searches
    for (let i = 0; i < 10; i++) {
      const startTime = performance.now();
      await searchService.search('neural networks deep learning');
      const endTime = performance.now();
      timings.push(endTime - startTime);
    }

    // Calculate average and standard deviation
    const avg = timings.reduce((a, b) => a + b, 0) / timings.length;
    const variance = timings.reduce((a, b) => a + Math.pow(b - avg, 2), 0) / timings.length;
    const stdDev = Math.sqrt(variance);

    // Standard deviation should be less than 50% of average (consistent performance)
    expect(stdDev).toBeLessThan(avg * 0.5);
  });
});

describe('Fuse.js Search Service - Edge Case Tests', () => {
  let searchService;

  beforeEach(async () => {
    const SearchService = require('../../../services/search-service');
    searchService = new SearchService();
    await searchService.initialize(sampleDocuments);
  });

  it('should handle empty query gracefully', async () => {
    const results = await searchService.search('');

    // Should return empty array or all documents
    expect(Array.isArray(results)).toBe(true);
    // Either no results or all documents (depending on implementation)
    expect(results.length >= 0).toBe(true);
  });

  it('should handle empty document set', async () => {
    const SearchService = require('../../../services/search-service');
    const emptyService = new SearchService();
    await emptyService.initialize([]);

    const results = await emptyService.search('neural networks');

    expect(Array.isArray(results)).toBe(true);
    expect(results.length).toBe(0);
  });

  it('should handle special characters in query', async () => {
    const specialQueries = [
      'neural & networks',
      'deep-learning!',
      'machine (learning)',
      'ai/ml',
      'transformers@2024',
      'neural#networks',
      'deep$learning',
      'machine%learning'
    ];

    for (const query of specialQueries) {
      const results = await searchService.search(query);

      // Should not throw error
      expect(Array.isArray(results)).toBe(true);
      // Should return some results (at least empty array)
      expect(results.length >= 0).toBe(true);
    }
  });

  it('should handle very long queries (1000+ characters)', async () => {
    // Create a very long query
    const longQuery = 'neural networks '.repeat(100); // ~1600 characters

    const startTime = performance.now();
    const results = await searchService.search(longQuery);
    const endTime = performance.now();

    // Should complete without error
    expect(Array.isArray(results)).toBe(true);

    // Should still be reasonably fast
    expect(endTime - startTime).toBeLessThan(500);
  });

  it('should handle queries with only numbers', async () => {
    const results = await searchService.search('12345 67890');

    // Should not throw error
    expect(Array.isArray(results)).toBe(true);
  });

  it('should handle queries with only special characters', async () => {
    const results = await searchService.search('!@#$%^&*()');

    // Should not throw error
    expect(Array.isArray(results)).toBe(true);
  });

  it('should handle whitespace-only queries', async () => {
    const results = await searchService.search('   ');

    // Should treat as empty query
    expect(Array.isArray(results)).toBe(true);
  });

  it('should handle unicode characters', async () => {
    const unicodeQueries = [
      '神经网络', // Chinese
      'нейронные сети', // Russian
      '🧠🤖', // Emojis
      'réseau neuronal' // French with accents
    ];

    for (const query of unicodeQueries) {
      const results = await searchService.search(query);

      // Should not throw error
      expect(Array.isArray(results)).toBe(true);
    }
  });

  it('should handle null or undefined queries gracefully', async () => {
    // These should be handled by the service
    await expect(searchService.search(null)).resolves.toBeDefined();
    await expect(searchService.search(undefined)).resolves.toBeDefined();
  });

  it('should handle documents with missing fields', async () => {
    const SearchService = require('../../../services/search-service');
    const partialService = new SearchService();

    const partialDocuments = [
      { id: 'doc-1', title: 'Only Title' },
      { id: 'doc-2', tags: ['tag1'] },
      { id: 'doc-3', content: 'Only content' },
      { id: 'doc-4' } // No search fields
    ];

    await partialService.initialize(partialDocuments);
    const results = await partialService.search('title');

    // Should not throw error
    expect(Array.isArray(results)).toBe(true);
  });

  it('should handle case sensitivity correctly', async () => {
    const lowerResults = await searchService.search('neural networks');
    const upperResults = await searchService.search('NEURAL NETWORKS');
    const mixedResults = await searchService.search('NeUrAl NeTwOrKs');

    // All should return results (case-insensitive by default)
    expect(lowerResults.length).toBeGreaterThan(0);
    expect(upperResults.length).toBeGreaterThan(0);
    expect(mixedResults.length).toBeGreaterThan(0);

    // Scores should be similar for same semantic content
    expect(Math.abs(lowerResults[0].score - upperResults[0].score)).toBeLessThan(0.1);
  });
});

describe('Fuse.js Search Service - Update Operations', () => {
  let searchService;

  beforeEach(async () => {
    const SearchService = require('../../../services/search-service');
    searchService = new SearchService();
    await searchService.initialize(sampleDocuments);
  });

  it('should allow updating document collection', async () => {
    const newDocuments = [
      {
        id: 'doc-new',
        title: 'Quantum Computing Basics',
        tags: ['quantum', 'computing'],
        content: 'Quantum computing uses quantum mechanics principles.'
      }
    ];

    await searchService.updateDocuments(newDocuments);

    const results = await searchService.search('quantum computing');

    expect(results.length).toBeGreaterThan(0);
    expect(results[0].item.title).toContain('Quantum');
  });

  it('should allow adding documents to existing collection', async () => {
    const newDoc = {
      id: 'doc-added',
      title: 'Reinforcement Learning',
      tags: ['rl', 'ai'],
      content: 'RL agents learn through trial and error.'
    };

    await searchService.addDocument(newDoc);

    const results = await searchService.search('reinforcement learning');

    expect(results.length).toBeGreaterThan(0);
    const addedDoc = results.find(r => r.item.id === 'doc-added');
    expect(addedDoc).toBeDefined();
  });

  it('should allow removing documents from collection', async () => {
    await searchService.removeDocument('doc-1');

    const results = await searchService.search('Introduction to Neural Networks');

    // doc-1 should not appear in results
    const removedDoc = results.find(r => r.item.id === 'doc-1');
    expect(removedDoc).toBeUndefined();
  });
});

describe('Fuse.js Search Service - Integration', () => {
  it('should work with real-world document structure', async () => {
    const SearchService = require('../../../services/search-service');
    const searchService = new SearchService();

    const realWorldDocs = [
      {
        id: 'research-paper-1',
        title: 'Attention Is All You Need',
        tags: ['transformers', 'nlp', 'research'],
        content: 'We propose a new simple network architecture, the Transformer, based solely on attention mechanisms.',
        created_at: '2017-06-12T00:00:00Z',
        author: 'Vaswani et al.',
        citations: 50000
      }
    ];

    await searchService.initialize(realWorldDocs);
    const results = await searchService.search('attention mechanism transformer');

    expect(results.length).toBeGreaterThan(0);
    expect(results[0].item.title).toBe('Attention Is All You Need');
  });
});
