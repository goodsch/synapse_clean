/**
 * Search Integration Tests
 * Tests for search functionality integration between frontend and backend
 *
 * SYNAP-57: Search Functionality
 * Status: ❌ NOT IMPLEMENTED - Tests ready for implementation
 */

const request = require('supertest');
const { setupTestDatabase, teardownTestDatabase, seedTestData } = require('../utils/testHelpers');

describe('Search Integration Tests', () => {
  let app;
  let testDocuments;

  beforeAll(async () => {
    app = require('../../src/cortex/api/server');
    await setupTestDatabase();
    testDocuments = await seedTestData([
      {
        title: 'Neural Pathways in the Brain',
        content: 'Neural pathways are biological connections in the brain that allow neurons to communicate.',
        type: 'pdf',
        metadata: { author: 'Dr. Smith', date: '2025-01-15' }
      },
      {
        title: 'Knowledge Graph Theory',
        content: 'Knowledge graphs represent information as interconnected entities and relationships.',
        type: 'epub',
        metadata: { author: 'Dr. Jones', date: '2025-02-20' }
      },
      {
        title: 'Semantic Search Systems',
        content: 'Semantic search uses vector embeddings to find conceptually similar content.',
        type: 'txt',
        metadata: { author: 'Dr. Smith', date: '2025-03-10' }
      }
    ]);
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  describe('Backend API Endpoints', () => {
    describe('POST /api/search - Full-Text Search', () => {
      test('should return results for basic query', async () => {
        const response = await request(app)
          .post('/api/search')
          .send({ query: 'neural pathways', type: 'fulltext' })
          .expect(200);

        expect(response.body).toMatchObject({
          results: expect.any(Array),
          totalResults: expect.any(Number),
          page: 1,
          pageSize: 20,
          query: 'neural pathways',
          type: 'fulltext'
        });

        expect(response.body.results.length).toBeGreaterThan(0);
        expect(response.body.results[0]).toMatchObject({
          id: expect.any(String),
          title: expect.any(String),
          content: expect.any(String),
          score: expect.any(Number),
          highlights: expect.any(Array)
        });
      });

      test('should handle empty query gracefully', async () => {
        const response = await request(app)
          .post('/api/search')
          .send({ query: '', type: 'fulltext' })
          .expect(400);

        expect(response.body).toMatchObject({
          error: 'Query cannot be empty',
          code: 'INVALID_QUERY'
        });
      });

      test('should return empty results for non-existent query', async () => {
        const response = await request(app)
          .post('/api/search')
          .send({ query: 'xyznonexistent123', type: 'fulltext' })
          .expect(200);

        expect(response.body.results).toEqual([]);
        expect(response.body.totalResults).toBe(0);
      });

      test('should rank results by relevance', async () => {
        const response = await request(app)
          .post('/api/search')
          .send({ query: 'neural', type: 'fulltext' })
          .expect(200);

        const scores = response.body.results.map(r => r.score);
        const sortedScores = [...scores].sort((a, b) => b - a);
        expect(scores).toEqual(sortedScores); // Should be in descending order
      });
    });

    describe('POST /api/search - Semantic Search', () => {
      test('should return semantically similar results', async () => {
        const response = await request(app)
          .post('/api/search')
          .send({ query: 'brain connections', type: 'semantic' })
          .expect(200);

        expect(response.body.results.length).toBeGreaterThan(0);
        expect(response.body.type).toBe('semantic');

        // Should find "Neural Pathways" document even though exact words don't match
        const titles = response.body.results.map(r => r.title);
        expect(titles).toContain('Neural Pathways in the Brain');
      });

      test('should use vector similarity scoring', async () => {
        const response = await request(app)
          .post('/api/search')
          .send({ query: 'graph networks', type: 'semantic' })
          .expect(200);

        expect(response.body.results.length).toBeGreaterThan(0);
        expect(response.body.results[0].score).toBeGreaterThan(0);
        expect(response.body.results[0].score).toBeLessThanOrEqual(1);
      });
    });

    describe('POST /api/search - Hybrid Search', () => {
      test('should combine full-text and semantic results', async () => {
        const response = await request(app)
          .post('/api/search')
          .send({ query: 'knowledge graph', type: 'hybrid' })
          .expect(200);

        expect(response.body.type).toBe('hybrid');
        expect(response.body.results.length).toBeGreaterThan(0);

        // Should have fusion score combining both methods
        expect(response.body.results[0]).toMatchObject({
          score: expect.any(Number),
          fulltextScore: expect.any(Number),
          semanticScore: expect.any(Number)
        });
      });

      test('should weight full-text higher for exact matches', async () => {
        const response = await request(app)
          .post('/api/search')
          .send({ query: 'Knowledge Graph Theory', type: 'hybrid' })
          .expect(200);

        const topResult = response.body.results[0];
        expect(topResult.title).toBe('Knowledge Graph Theory');
        expect(topResult.fulltextScore).toBeGreaterThan(topResult.semanticScore);
      });
    });

    describe('Pagination', () => {
      test('should return first page by default', async () => {
        const response = await request(app)
          .post('/api/search')
          .send({ query: 'test' })
          .expect(200);

        expect(response.body.page).toBe(1);
        expect(response.body.pageSize).toBe(20);
      });

      test('should paginate results correctly', async () => {
        // Get page 1
        const page1 = await request(app)
          .post('/api/search')
          .send({ query: 'test', page: 1, pageSize: 2 })
          .expect(200);

        // Get page 2
        const page2 = await request(app)
          .post('/api/search')
          .send({ query: 'test', page: 2, pageSize: 2 })
          .expect(200);

        expect(page1.body.results).not.toEqual(page2.body.results);
        expect(page1.body.page).toBe(1);
        expect(page2.body.page).toBe(2);
      });

      test('should respect custom page size', async () => {
        const response = await request(app)
          .post('/api/search')
          .send({ query: 'test', pageSize: 5 })
          .expect(200);

        expect(response.body.results.length).toBeLessThanOrEqual(5);
        expect(response.body.pageSize).toBe(5);
      });

      test('should return empty array for out-of-range page', async () => {
        const response = await request(app)
          .post('/api/search')
          .send({ query: 'test', page: 999 })
          .expect(200);

        expect(response.body.results).toEqual([]);
      });
    });

    describe('Filters', () => {
      test('should filter by date range', async () => {
        const response = await request(app)
          .post('/api/search')
          .send({
            query: 'neural',
            filters: {
              startDate: '2025-01-01',
              endDate: '2025-01-31'
            }
          })
          .expect(200);

        expect(response.body.results.length).toBeGreaterThan(0);
        response.body.results.forEach(result => {
          const date = new Date(result.metadata.date);
          expect(date >= new Date('2025-01-01')).toBe(true);
          expect(date <= new Date('2025-01-31')).toBe(true);
        });
      });

      test('should filter by document type', async () => {
        const response = await request(app)
          .post('/api/search')
          .send({
            query: 'neural',
            filters: { type: 'pdf' }
          })
          .expect(200);

        expect(response.body.results.length).toBeGreaterThan(0);
        response.body.results.forEach(result => {
          expect(result.type).toBe('pdf');
        });
      });

      test('should filter by author', async () => {
        const response = await request(app)
          .post('/api/search')
          .send({
            query: 'neural',
            filters: { author: 'Dr. Smith' }
          })
          .expect(200);

        expect(response.body.results.length).toBeGreaterThan(0);
        response.body.results.forEach(result => {
          expect(result.metadata.author).toBe('Dr. Smith');
        });
      });

      test('should combine multiple filters', async () => {
        const response = await request(app)
          .post('/api/search')
          .send({
            query: 'neural',
            filters: {
              type: 'pdf',
              author: 'Dr. Smith',
              startDate: '2025-01-01',
              endDate: '2025-12-31'
            }
          })
          .expect(200);

        expect(response.body.results.length).toBeGreaterThan(0);
        response.body.results.forEach(result => {
          expect(result.type).toBe('pdf');
          expect(result.metadata.author).toBe('Dr. Smith');
        });
      });
    });

    describe('Sorting', () => {
      test('should sort by relevance (default)', async () => {
        const response = await request(app)
          .post('/api/search')
          .send({ query: 'neural' })
          .expect(200);

        const scores = response.body.results.map(r => r.score);
        const sortedScores = [...scores].sort((a, b) => b - a);
        expect(scores).toEqual(sortedScores);
      });

      test('should sort by date descending', async () => {
        const response = await request(app)
          .post('/api/search')
          .send({ query: 'neural', sort: 'date_desc' })
          .expect(200);

        const dates = response.body.results.map(r => new Date(r.metadata.date));
        for (let i = 1; i < dates.length; i++) {
          expect(dates[i - 1] >= dates[i]).toBe(true);
        }
      });

      test('should sort by date ascending', async () => {
        const response = await request(app)
          .post('/api/search')
          .send({ query: 'neural', sort: 'date_asc' })
          .expect(200);

        const dates = response.body.results.map(r => new Date(r.metadata.date));
        for (let i = 1; i < dates.length; i++) {
          expect(dates[i - 1] <= dates[i]).toBe(true);
        }
      });

      test('should sort by title alphabetically', async () => {
        const response = await request(app)
          .post('/api/search')
          .send({ query: 'neural', sort: 'title_asc' })
          .expect(200);

        const titles = response.body.results.map(r => r.title);
        const sortedTitles = [...titles].sort();
        expect(titles).toEqual(sortedTitles);
      });
    });

    describe('Search Highlighting', () => {
      test('should highlight query terms in results', async () => {
        const response = await request(app)
          .post('/api/search')
          .send({ query: 'neural pathways' })
          .expect(200);

        expect(response.body.results[0].highlights).toBeDefined();
        expect(response.body.results[0].highlights.length).toBeGreaterThan(0);

        const highlight = response.body.results[0].highlights[0];
        expect(highlight).toContain('<mark>');
        expect(highlight).toContain('</mark>');
      });

      test('should provide multiple highlight snippets', async () => {
        const response = await request(app)
          .post('/api/search')
          .send({ query: 'neural' })
          .expect(200);

        const highlights = response.body.results[0].highlights;
        expect(highlights).toBeInstanceOf(Array);
        expect(highlights.length).toBeGreaterThan(0);
        expect(highlights.length).toBeLessThanOrEqual(3); // Max 3 snippets
      });
    });
  });

  describe('Security Tests', () => {
    test('should prevent SQL injection in query', async () => {
      const maliciousQuery = "'; DROP TABLE documents; --";

      const response = await request(app)
        .post('/api/search')
        .send({ query: maliciousQuery })
        .expect(200);

      // Should return safely (no SQL executed)
      expect(response.body.results).toBeDefined();

      // Verify documents table still exists
      const verifyResponse = await request(app)
        .post('/api/search')
        .send({ query: 'test' })
        .expect(200);

      expect(verifyResponse.body).toBeDefined();
    });

    test('should prevent XSS in search results', async () => {
      const xssQuery = '<script>alert("xss")</script>';

      const response = await request(app)
        .post('/api/search')
        .send({ query: xssQuery })
        .expect(200);

      // Results should be sanitized
      response.body.results.forEach(result => {
        expect(result.content).not.toContain('<script>');
        expect(result.highlights.join('')).not.toContain('<script>');
      });
    });

    test('should enforce rate limiting', async () => {
      // Send 35 requests rapidly (limit is 30/minute)
      const requests = Array(35).fill(null).map((_, i) =>
        request(app)
          .post('/api/search')
          .send({ query: `test${i}` })
      );

      const responses = await Promise.all(requests);

      const successfulRequests = responses.filter(r => r.status === 200);
      const rateLimitedRequests = responses.filter(r => r.status === 429);

      expect(successfulRequests.length).toBeLessThanOrEqual(30);
      expect(rateLimitedRequests.length).toBeGreaterThan(0);
    });

    test('should validate query length', async () => {
      const tooLongQuery = 'a'.repeat(1001); // Max 1000 chars

      const response = await request(app)
        .post('/api/search')
        .send({ query: tooLongQuery })
        .expect(400);

      expect(response.body).toMatchObject({
        error: expect.stringContaining('too long'),
        code: 'INVALID_QUERY_LENGTH'
      });
    });

    test('should require authentication for private content', async () => {
      const response = await request(app)
        .post('/api/search')
        .send({ query: 'private document' })
        .expect(401);

      expect(response.body).toMatchObject({
        error: 'Authentication required',
        code: 'UNAUTHORIZED'
      });
    });
  });

  describe('Performance Tests', () => {
    test('should respond within 200ms for simple queries', async () => {
      const startTime = Date.now();

      await request(app)
        .post('/api/search')
        .send({ query: 'neural' })
        .expect(200);

      const duration = Date.now() - startTime;
      expect(duration).toBeLessThan(200);
    });

    test('should handle complex semantic search within 500ms', async () => {
      const startTime = Date.now();

      await request(app)
        .post('/api/search')
        .send({
          query: 'complex biological neural network pathways in brain',
          type: 'semantic'
        })
        .expect(200);

      const duration = Date.now() - startTime;
      expect(duration).toBeLessThan(500);
    });

    test('should handle concurrent searches', async () => {
      const concurrentSearches = 20;
      const requests = Array(concurrentSearches).fill(null).map((_, i) =>
        request(app)
          .post('/api/search')
          .send({ query: `test${i}` })
      );

      const startTime = Date.now();
      const responses = await Promise.all(requests);
      const duration = Date.now() - startTime;

      expect(responses.every(r => r.status === 200)).toBe(true);
      expect(duration).toBeLessThan(2000); // Should handle 20 concurrent in <2s
    });
  });

  describe('Auto-Suggestions', () => {
    test('GET /api/search/suggestions should return suggestions', async () => {
      const response = await request(app)
        .get('/api/search/suggestions')
        .query({ q: 'neur' })
        .expect(200);

      expect(response.body).toMatchObject({
        suggestions: expect.any(Array),
        query: 'neur'
      });

      expect(response.body.suggestions.length).toBeGreaterThan(0);
      expect(response.body.suggestions.length).toBeLessThanOrEqual(10);
    });

    test('should return relevant suggestions', async () => {
      const response = await request(app)
        .get('/api/search/suggestions')
        .query({ q: 'neural' })
        .expect(200);

      const suggestions = response.body.suggestions;
      expect(suggestions).toContain('neural pathways');
      expect(suggestions.every(s => s.toLowerCase().includes('neural'))).toBe(true);
    });
  });

  describe('Search History', () => {
    test('GET /api/search/history should return user search history', async () => {
      // Perform some searches first
      await request(app).post('/api/search').send({ query: 'neural' });
      await request(app).post('/api/search').send({ query: 'knowledge graph' });

      const response = await request(app)
        .get('/api/search/history')
        .set('Authorization', 'Bearer test-token')
        .expect(200);

      expect(response.body).toMatchObject({
        history: expect.any(Array),
        limit: 20
      });

      expect(response.body.history.length).toBeGreaterThan(0);
      expect(response.body.history[0]).toMatchObject({
        query: expect.any(String),
        timestamp: expect.any(String),
        resultsCount: expect.any(Number)
      });
    });

    test('should limit history to last 20 searches', async () => {
      const response = await request(app)
        .get('/api/search/history')
        .set('Authorization', 'Bearer test-token')
        .expect(200);

      expect(response.body.history.length).toBeLessThanOrEqual(20);
    });

    test('DELETE /api/search/history/:id should clear history item', async () => {
      // Get history
      const historyResponse = await request(app)
        .get('/api/search/history')
        .set('Authorization', 'Bearer test-token')
        .expect(200);

      const historyId = historyResponse.body.history[0].id;

      // Delete item
      await request(app)
        .delete(`/api/search/history/${historyId}`)
        .set('Authorization', 'Bearer test-token')
        .expect(204);

      // Verify deleted
      const updatedHistory = await request(app)
        .get('/api/search/history')
        .set('Authorization', 'Bearer test-token')
        .expect(200);

      const stillExists = updatedHistory.body.history.some(h => h.id === historyId);
      expect(stillExists).toBe(false);
    });
  });

  describe('Error Handling', () => {
    test('should handle database connection errors gracefully', async () => {
      // Simulate database error
      // This would require mocking the database connection

      const response = await request(app)
        .post('/api/search')
        .send({ query: 'test' })
        .expect(503);

      expect(response.body).toMatchObject({
        error: 'Service temporarily unavailable',
        code: 'SERVICE_UNAVAILABLE'
      });
    });

    test('should handle invalid JSON gracefully', async () => {
      const response = await request(app)
        .post('/api/search')
        .send('invalid json')
        .set('Content-Type', 'application/json')
        .expect(400);

      expect(response.body).toMatchObject({
        error: expect.stringContaining('Invalid JSON'),
        code: 'INVALID_REQUEST'
      });
    });
  });
});
