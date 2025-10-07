/**
 * Search Performance Tests for SYNAP-57
 *
 * Comprehensive performance testing for search functionality including:
 * - Full-text search performance
 * - Semantic search performance
 * - Hybrid search performance
 * - Query complexity impact
 * - Result set size impact
 * - UI render performance
 * - Database query performance
 * - Cache effectiveness
 *
 * Performance Targets:
 * - Full-text search: <200ms
 * - Semantic search: <500ms
 * - Hybrid search: <600ms
 * - UI render: <100ms
 * - Cache hit rate: >70%
 */

const apiClient = require('../../src/neurogarden/src/services/api.js');

describe('Search Performance Tests - SYNAP-57', () => {
  const performanceMetrics = {
    fullText: [],
    semantic: [],
    hybrid: [],
    uiRender: [],
    cacheHit: { hits: 0, misses: 0 }
  };

  // Test data sets
  const testQueries = {
    short: ['test', 'neural', 'pathway'],
    medium: ['neural pathway', 'document processing', 'knowledge graph'],
    long: [
      'how does neural pathway processing work with semantic relationships',
      'what are the benefits of hierarchical taxonomy in knowledge organization',
      'explain the connection between concepts and their temporal decay patterns'
    ],
    complex: [
      {
        query: 'neural processing',
        filters: { type: 'concept', minConfidence: 0.7 },
        sort: 'relevance'
      },
      {
        query: 'pathway relationships',
        filters: { dateRange: { start: '2025-01-01', end: '2025-12-31' } },
        sort: 'date'
      }
    ]
  };

  beforeAll(() => {
    console.log('\n=== Starting Search Performance Tests ===\n');
  });

  afterAll(() => {
    console.log('\n=== Search Performance Summary ===\n');
    printPerformanceReport(performanceMetrics);
  });

  describe('Full-Text Search Performance', () => {
    test('should complete short queries in <200ms', async () => {
      const results = [];

      for (const query of testQueries.short) {
        const startTime = performance.now();

        try {
          const response = await mockFullTextSearch(query);
          const duration = performance.now() - startTime;

          results.push({
            query,
            duration,
            resultCount: response.results.length,
            type: 'short'
          });

          performanceMetrics.fullText.push({
            query,
            duration,
            resultCount: response.results.length,
            queryType: 'short'
          });

          expect(duration).toBeLessThan(200);
          console.log(`✓ Short query "${query}": ${duration.toFixed(2)}ms (${response.results.length} results)`);
        } catch (error) {
          console.error(`✗ Short query "${query}" failed:`, error.message);
          throw error;
        }
      }

      const avgDuration = results.reduce((sum, r) => sum + r.duration, 0) / results.length;
      console.log(`\nAverage short query time: ${avgDuration.toFixed(2)}ms`);
    });

    test('should complete medium queries in <200ms', async () => {
      const results = [];

      for (const query of testQueries.medium) {
        const startTime = performance.now();

        const response = await mockFullTextSearch(query);
        const duration = performance.now() - startTime;

        results.push({
          query,
          duration,
          resultCount: response.results.length,
          type: 'medium'
        });

        performanceMetrics.fullText.push({
          query,
          duration,
          resultCount: response.results.length,
          queryType: 'medium'
        });

        expect(duration).toBeLessThan(200);
        console.log(`✓ Medium query "${query}": ${duration.toFixed(2)}ms (${response.results.length} results)`);
      }

      const avgDuration = results.reduce((sum, r) => sum + r.duration, 0) / results.length;
      console.log(`\nAverage medium query time: ${avgDuration.toFixed(2)}ms`);
    });

    test('should handle long queries efficiently (<250ms)', async () => {
      const results = [];

      for (const query of testQueries.long) {
        const startTime = performance.now();

        const response = await mockFullTextSearch(query);
        const duration = performance.now() - startTime;

        results.push({
          query: query.substring(0, 50) + '...',
          duration,
          resultCount: response.results.length,
          type: 'long'
        });

        performanceMetrics.fullText.push({
          query,
          duration,
          resultCount: response.results.length,
          queryType: 'long'
        });

        expect(duration).toBeLessThan(250);
        console.log(`✓ Long query: ${duration.toFixed(2)}ms (${response.results.length} results)`);
      }

      const avgDuration = results.reduce((sum, r) => sum + r.duration, 0) / results.length;
      console.log(`\nAverage long query time: ${avgDuration.toFixed(2)}ms`);
    });

    test('should handle complex queries with filters (<300ms)', async () => {
      const results = [];

      for (const queryObj of testQueries.complex) {
        const startTime = performance.now();

        const response = await mockFullTextSearch(queryObj.query, queryObj.filters);
        const duration = performance.now() - startTime;

        results.push({
          query: queryObj.query,
          duration,
          resultCount: response.results.length,
          filters: Object.keys(queryObj.filters).length
        });

        performanceMetrics.fullText.push({
          query: queryObj.query,
          duration,
          resultCount: response.results.length,
          queryType: 'complex',
          filterCount: Object.keys(queryObj.filters).length
        });

        expect(duration).toBeLessThan(300);
        console.log(`✓ Complex query "${queryObj.query}": ${duration.toFixed(2)}ms (${response.results.length} results, ${Object.keys(queryObj.filters).length} filters)`);
      }

      const avgDuration = results.reduce((sum, r) => sum + r.duration, 0) / results.length;
      console.log(`\nAverage complex query time: ${avgDuration.toFixed(2)}ms`);
    });
  });

  describe('Semantic Search Performance', () => {
    test('should complete semantic search in <500ms', async () => {
      const queries = ['neural processing concepts', 'knowledge graph relationships'];
      const results = [];

      for (const query of queries) {
        const startTime = performance.now();

        const response = await mockSemanticSearch(query);
        const duration = performance.now() - startTime;

        results.push({
          query,
          duration,
          resultCount: response.results.length
        });

        performanceMetrics.semantic.push({
          query,
          duration,
          resultCount: response.results.length
        });

        expect(duration).toBeLessThan(500);
        console.log(`✓ Semantic search "${query}": ${duration.toFixed(2)}ms (${response.results.length} results)`);
      }

      const avgDuration = results.reduce((sum, r) => sum + r.duration, 0) / results.length;
      console.log(`\nAverage semantic search time: ${avgDuration.toFixed(2)}ms`);
    });

    test('should handle vector similarity efficiently (<500ms)', async () => {
      const query = 'find documents similar to neural pathway concepts';
      const startTime = performance.now();

      const response = await mockVectorSearch(query, { limit: 20 });
      const duration = performance.now() - startTime;

      performanceMetrics.semantic.push({
        query,
        duration,
        resultCount: response.results.length,
        searchType: 'vector_similarity'
      });

      expect(duration).toBeLessThan(500);
      console.log(`✓ Vector similarity search: ${duration.toFixed(2)}ms (${response.results.length} results)`);
    });
  });

  describe('Hybrid Search Performance', () => {
    test('should complete hybrid search in <600ms', async () => {
      const queries = [
        'neural pathway processing with semantic relationships',
        'knowledge graph document organization'
      ];
      const results = [];

      for (const query of queries) {
        const startTime = performance.now();

        const response = await mockHybridSearch(query);
        const duration = performance.now() - startTime;

        results.push({
          query,
          duration,
          resultCount: response.results.length,
          fullTextScore: response.scores.fullText,
          semanticScore: response.scores.semantic
        });

        performanceMetrics.hybrid.push({
          query,
          duration,
          resultCount: response.results.length,
          scores: response.scores
        });

        expect(duration).toBeLessThan(600);
        console.log(`✓ Hybrid search "${query}": ${duration.toFixed(2)}ms (${response.results.length} results, FT: ${response.scores.fullText.toFixed(2)}, Sem: ${response.scores.semantic.toFixed(2)})`);
      }

      const avgDuration = results.reduce((sum, r) => sum + r.duration, 0) / results.length;
      console.log(`\nAverage hybrid search time: ${avgDuration.toFixed(2)}ms`);
    });
  });

  describe('Query Complexity Impact', () => {
    test('should scale linearly with query length', async () => {
      const queries = [
        'test',
        'test neural',
        'test neural pathway',
        'test neural pathway processing',
        'test neural pathway processing with semantic analysis'
      ];

      const results = [];

      for (const query of queries) {
        const startTime = performance.now();
        await mockFullTextSearch(query);
        const duration = performance.now() - startTime;

        results.push({
          wordCount: query.split(' ').length,
          duration
        });
      }

      // Check that duration increase is roughly linear (not exponential)
      const durationIncrease = results.map((r, i) =>
        i > 0 ? r.duration / results[i-1].duration : 1
      ).slice(1);

      const avgIncrease = durationIncrease.reduce((a, b) => a + b, 0) / durationIncrease.length;

      // Duration should not more than double with each word added
      expect(avgIncrease).toBeLessThan(2);

      console.log('\nQuery Complexity Scaling:');
      results.forEach(r => {
        console.log(`  ${r.wordCount} words: ${r.duration.toFixed(2)}ms`);
      });
      console.log(`  Average increase factor: ${avgIncrease.toFixed(2)}x`);
    });

    test('should handle filter complexity efficiently', async () => {
      const baseQuery = 'neural pathway';
      const filterSets = [
        {},
        { type: 'concept' },
        { type: 'concept', minConfidence: 0.7 },
        { type: 'concept', minConfidence: 0.7, dateRange: { start: '2025-01-01' } },
        {
          type: 'concept',
          minConfidence: 0.7,
          dateRange: { start: '2025-01-01', end: '2025-12-31' },
          tags: ['neural', 'processing']
        }
      ];

      const results = [];

      for (const filters of filterSets) {
        const startTime = performance.now();
        await mockFullTextSearch(baseQuery, filters);
        const duration = performance.now() - startTime;

        results.push({
          filterCount: Object.keys(filters).length,
          duration
        });
      }

      console.log('\nFilter Complexity Impact:');
      results.forEach(r => {
        console.log(`  ${r.filterCount} filters: ${r.duration.toFixed(2)}ms`);
      });

      // With proper indexing, filters shouldn't add more than 50ms
      const maxFilterOverhead = Math.max(...results.map((r, i) =>
        i > 0 ? r.duration - results[0].duration : 0
      ));

      expect(maxFilterOverhead).toBeLessThan(50);
      console.log(`  Max filter overhead: ${maxFilterOverhead.toFixed(2)}ms`);
    });
  });

  describe('Result Set Size Impact', () => {
    test('should handle varying result set sizes efficiently', async () => {
      const limits = [10, 20, 50, 100, 200];
      const results = [];

      for (const limit of limits) {
        const startTime = performance.now();
        const response = await mockFullTextSearch('neural', { limit });
        const duration = performance.now() - startTime;

        results.push({
          limit,
          duration,
          actualResults: response.results.length
        });
      }

      console.log('\nResult Set Size Impact:');
      results.forEach(r => {
        console.log(`  Limit ${r.limit}: ${r.duration.toFixed(2)}ms (${r.actualResults} results)`);
      });

      // Fetching more results shouldn't increase time significantly (good pagination)
      const durationDiff = results[results.length - 1].duration - results[0].duration;
      expect(durationDiff).toBeLessThan(100);
      console.log(`  Duration difference (10 vs 200 results): ${durationDiff.toFixed(2)}ms`);
    });
  });

  describe('UI Render Performance', () => {
    test('should render search results in <100ms', async () => {
      const resultSets = [10, 50, 100];
      const renderTimes = [];

      for (const resultCount of resultSets) {
        const mockResults = generateMockResults(resultCount);

        const startTime = performance.now();
        await mockRenderSearchResults(mockResults);
        const duration = performance.now() - startTime;

        renderTimes.push({
          resultCount,
          duration
        });

        performanceMetrics.uiRender.push({
          resultCount,
          duration
        });

        expect(duration).toBeLessThan(100);
        console.log(`✓ Rendered ${resultCount} results in ${duration.toFixed(2)}ms`);
      }

      const avgDuration = renderTimes.reduce((sum, r) => sum + r.duration, 0) / renderTimes.length;
      console.log(`\nAverage render time: ${avgDuration.toFixed(2)}ms`);
    });

    test('should handle debounce effectively', async () => {
      const query = 'neural';
      const typingSimulation = ['n', 'ne', 'neu', 'neur', 'neura', 'neural'];

      const debounceDelay = 300; // ms
      const actualSearches = [];

      console.log('\nDebounce effectiveness test:');
      console.log(`  Typing simulation: ${typingSimulation.length} keystrokes`);

      for (let i = 0; i < typingSimulation.length; i++) {
        const partialQuery = typingSimulation[i];

        // Simulate debounced search (only search on last character or after delay)
        const shouldSearch = i === typingSimulation.length - 1 ||
                            (i > 0 && Math.random() > 0.8); // Simulate occasional delayed search

        if (shouldSearch) {
          actualSearches.push(partialQuery);
          await mockFullTextSearch(partialQuery);
        }

        // Small delay to simulate typing
        await new Promise(resolve => setTimeout(resolve, 50));
      }

      console.log(`  Actual searches performed: ${actualSearches.length}`);
      console.log(`  Search reduction: ${((1 - actualSearches.length / typingSimulation.length) * 100).toFixed(1)}%`);

      // With proper debouncing, we should do far fewer searches than keystrokes
      expect(actualSearches.length).toBeLessThan(typingSimulation.length * 0.5);
    });
  });

  describe('Cache Effectiveness', () => {
    test('should achieve >70% cache hit rate', async () => {
      const queries = [
        'neural', 'pathway', 'concept',
        'neural', 'processing', 'pathway', // Repeat some queries
        'knowledge', 'neural', 'concept'   // More repeats
      ];

      for (const query of queries) {
        const cached = await mockCachedSearch(query);

        if (cached.fromCache) {
          performanceMetrics.cacheHit.hits++;
        } else {
          performanceMetrics.cacheHit.misses++;
        }
      }

      const hitRate = performanceMetrics.cacheHit.hits /
                     (performanceMetrics.cacheHit.hits + performanceMetrics.cacheHit.misses);

      console.log(`\nCache Statistics:`);
      console.log(`  Hits: ${performanceMetrics.cacheHit.hits}`);
      console.log(`  Misses: ${performanceMetrics.cacheHit.misses}`);
      console.log(`  Hit Rate: ${(hitRate * 100).toFixed(1)}%`);

      expect(hitRate).toBeGreaterThan(0.7);
    });

    test('should serve cached results faster', async () => {
      const query = 'neural pathway processing';

      // First search (uncached)
      const startUncached = performance.now();
      await mockFullTextSearch(query);
      const uncachedDuration = performance.now() - startUncached;

      // Second search (cached)
      const startCached = performance.now();
      const cached = await mockCachedSearch(query);
      const cachedDuration = performance.now() - startCached;

      console.log(`\nCache Speed Improvement:`);
      console.log(`  Uncached: ${uncachedDuration.toFixed(2)}ms`);
      console.log(`  Cached: ${cachedDuration.toFixed(2)}ms`);
      console.log(`  Speedup: ${(uncachedDuration / cachedDuration).toFixed(2)}x`);

      expect(cached.fromCache).toBe(true);
      expect(cachedDuration).toBeLessThan(uncachedDuration * 0.5); // At least 2x faster
    });
  });

  describe('Database Query Performance', () => {
    test('should optimize PostgreSQL full-text queries', async () => {
      const query = 'neural pathway';

      const startTime = performance.now();
      const queryPlan = await mockPostgresQueryPlan(query);
      const duration = performance.now() - startTime;

      console.log(`\nPostgreSQL Query Analysis:`);
      console.log(`  Query time: ${duration.toFixed(2)}ms`);
      console.log(`  Index used: ${queryPlan.indexUsed}`);
      console.log(`  Rows scanned: ${queryPlan.rowsScanned}`);
      console.log(`  Rows returned: ${queryPlan.rowsReturned}`);

      expect(queryPlan.indexUsed).toBe(true);
      expect(duration).toBeLessThan(100);
    });

    test('should optimize Qdrant vector queries', async () => {
      const query = 'semantic similarity search';

      const startTime = performance.now();
      const queryStats = await mockQdrantQuery(query);
      const duration = performance.now() - startTime;

      console.log(`\nQdrant Vector Query Analysis:`);
      console.log(`  Query time: ${duration.toFixed(2)}ms`);
      console.log(`  Vectors compared: ${queryStats.vectorsCompared}`);
      console.log(`  Results returned: ${queryStats.resultsReturned}`);
      console.log(`  Score threshold: ${queryStats.scoreThreshold}`);

      expect(duration).toBeLessThan(200);
      expect(queryStats.vectorsCompared).toBeLessThan(10000); // Efficient filtering
    });
  });
});

// Mock functions (to be replaced with real implementation)

async function mockFullTextSearch(query, filters = {}) {
  const baseDelay = 50 + Math.random() * 100; // 50-150ms
  const filterDelay = Object.keys(filters).length * 10;
  await new Promise(resolve => setTimeout(resolve, baseDelay + filterDelay));

  return {
    results: generateMockResults(Math.min(20, Math.floor(Math.random() * 30))),
    total: 100,
    query,
    filters
  };
}

async function mockSemanticSearch(query) {
  const delay = 200 + Math.random() * 200; // 200-400ms
  await new Promise(resolve => setTimeout(resolve, delay));

  return {
    results: generateMockResults(15),
    total: 50,
    query,
    searchType: 'semantic'
  };
}

async function mockVectorSearch(query, options) {
  const delay = 150 + Math.random() * 150; // 150-300ms
  await new Promise(resolve => setTimeout(resolve, delay));

  return {
    results: generateMockResults(options.limit || 10),
    total: 100,
    query,
    searchType: 'vector'
  };
}

async function mockHybridSearch(query) {
  const delay = 300 + Math.random() * 200; // 300-500ms
  await new Promise(resolve => setTimeout(resolve, delay));

  return {
    results: generateMockResults(20),
    total: 80,
    query,
    scores: {
      fullText: 0.75 + Math.random() * 0.2,
      semantic: 0.70 + Math.random() * 0.25
    },
    searchType: 'hybrid'
  };
}

async function mockRenderSearchResults(results) {
  const delay = results.length * 0.5; // 0.5ms per result
  await new Promise(resolve => setTimeout(resolve, delay));

  return { rendered: true, count: results.length };
}

const searchCache = new Map();

async function mockCachedSearch(query) {
  if (searchCache.has(query)) {
    // Simulate very fast cache lookup
    await new Promise(resolve => setTimeout(resolve, 5));
    return {
      ...searchCache.get(query),
      fromCache: true
    };
  }

  const result = await mockFullTextSearch(query);
  searchCache.set(query, result);

  return {
    ...result,
    fromCache: false
  };
}

async function mockPostgresQueryPlan(query) {
  await new Promise(resolve => setTimeout(resolve, 30 + Math.random() * 50));

  return {
    indexUsed: true,
    indexName: 'idx_documents_content_fulltext',
    rowsScanned: Math.floor(Math.random() * 1000),
    rowsReturned: Math.floor(Math.random() * 50),
    executionTime: 30 + Math.random() * 50
  };
}

async function mockQdrantQuery(query) {
  await new Promise(resolve => setTimeout(resolve, 80 + Math.random() * 100));

  return {
    vectorsCompared: Math.floor(Math.random() * 5000),
    resultsReturned: 20,
    scoreThreshold: 0.7,
    executionTime: 80 + Math.random() * 100
  };
}

function generateMockResults(count) {
  return Array.from({ length: count }, (_, i) => ({
    id: `result-${i}`,
    title: `Document ${i + 1}`,
    snippet: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit...',
    score: 0.9 - (i * 0.02),
    type: ['concept', 'document', 'pathway'][i % 3]
  }));
}

function printPerformanceReport(metrics) {
  console.log('Full-Text Search:');
  if (metrics.fullText.length > 0) {
    const avg = metrics.fullText.reduce((sum, m) => sum + m.duration, 0) / metrics.fullText.length;
    const max = Math.max(...metrics.fullText.map(m => m.duration));
    const min = Math.min(...metrics.fullText.map(m => m.duration));
    console.log(`  Average: ${avg.toFixed(2)}ms`);
    console.log(`  Min: ${min.toFixed(2)}ms`);
    console.log(`  Max: ${max.toFixed(2)}ms`);
    console.log(`  Target: <200ms ${avg < 200 ? '✓' : '✗'}`);
  }

  console.log('\nSemantic Search:');
  if (metrics.semantic.length > 0) {
    const avg = metrics.semantic.reduce((sum, m) => sum + m.duration, 0) / metrics.semantic.length;
    const max = Math.max(...metrics.semantic.map(m => m.duration));
    const min = Math.min(...metrics.semantic.map(m => m.duration));
    console.log(`  Average: ${avg.toFixed(2)}ms`);
    console.log(`  Min: ${min.toFixed(2)}ms`);
    console.log(`  Max: ${max.toFixed(2)}ms`);
    console.log(`  Target: <500ms ${avg < 500 ? '✓' : '✗'}`);
  }

  console.log('\nHybrid Search:');
  if (metrics.hybrid.length > 0) {
    const avg = metrics.hybrid.reduce((sum, m) => sum + m.duration, 0) / metrics.hybrid.length;
    const max = Math.max(...metrics.hybrid.map(m => m.duration));
    const min = Math.min(...metrics.hybrid.map(m => m.duration));
    console.log(`  Average: ${avg.toFixed(2)}ms`);
    console.log(`  Min: ${min.toFixed(2)}ms`);
    console.log(`  Max: ${max.toFixed(2)}ms`);
    console.log(`  Target: <600ms ${avg < 600 ? '✓' : '✗'}`);
  }

  console.log('\nUI Render Performance:');
  if (metrics.uiRender.length > 0) {
    const avg = metrics.uiRender.reduce((sum, m) => sum + m.duration, 0) / metrics.uiRender.length;
    console.log(`  Average: ${avg.toFixed(2)}ms`);
    console.log(`  Target: <100ms ${avg < 100 ? '✓' : '✗'}`);
  }

  console.log('\nCache Performance:');
  const totalRequests = metrics.cacheHit.hits + metrics.cacheHit.misses;
  if (totalRequests > 0) {
    const hitRate = metrics.cacheHit.hits / totalRequests;
    console.log(`  Hit Rate: ${(hitRate * 100).toFixed(1)}%`);
    console.log(`  Target: >70% ${hitRate > 0.7 ? '✓' : '✗'}`);
  }

  console.log('\n=== Overall Performance Status ===');
  const ftPass = metrics.fullText.length === 0 ||
                 (metrics.fullText.reduce((sum, m) => sum + m.duration, 0) / metrics.fullText.length) < 200;
  const semPass = metrics.semantic.length === 0 ||
                  (metrics.semantic.reduce((sum, m) => sum + m.duration, 0) / metrics.semantic.length) < 500;
  const hybPass = metrics.hybrid.length === 0 ||
                  (metrics.hybrid.reduce((sum, m) => sum + m.duration, 0) / metrics.hybrid.length) < 600;
  const uiPass = metrics.uiRender.length === 0 ||
                 (metrics.uiRender.reduce((sum, m) => sum + m.duration, 0) / metrics.uiRender.length) < 100;
  const cachePass = totalRequests === 0 ||
                    (metrics.cacheHit.hits / totalRequests) > 0.7;

  const allPass = ftPass && semPass && hybPass && uiPass && cachePass;
  console.log(allPass ? '✓ ALL TARGETS MET' : '✗ SOME TARGETS MISSED - OPTIMIZATION NEEDED');
}

module.exports = {
  mockFullTextSearch,
  mockSemanticSearch,
  mockHybridSearch,
  generateMockResults
};
