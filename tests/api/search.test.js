/**
 * Search API Tests - SYNAP-57
 *
 * Tests for search endpoints:
 * - Full-text search
 * - Semantic search
 * - Hybrid search
 * - Autocomplete suggestions
 */

const request = require('supertest');
const { describe, it, expect, beforeAll, afterAll } = require('@jest/globals');

// Mock data
const mockDocuments = [
  {
    id: '123e4567-e89b-12d3-a456-426614174000',
    title: 'Introduction to Neural Networks',
    excerpt: 'Neural networks are computational models...',
    score: 0.95,
    source_type: 'pdf',
    created_at: '2025-01-15T10:00:00Z'
  },
  {
    id: '123e4567-e89b-12d3-a456-426614174001',
    title: 'Deep Learning Fundamentals',
    excerpt: 'Deep learning is a subset of machine learning...',
    score: 0.87,
    source_type: 'text',
    created_at: '2025-01-14T10:00:00Z'
  }
];

describe('Search API - Full-Text Search', () => {
  const baseURL = process.env.API_URL || 'http://localhost:8000';

  it('should perform basic full-text search', async () => {
    const response = await request(baseURL)
      .post('/api/search/text')
      .query({ query: 'neural networks' })
      .expect('Content-Type', /json/)
      .expect(200);

    expect(response.body).toHaveProperty('query');
    expect(response.body).toHaveProperty('results');
    expect(response.body).toHaveProperty('total_found');
    expect(response.body).toHaveProperty('search_type', 'full_text');
    expect(response.body.query).toBe('neural networks');
    expect(Array.isArray(response.body.results)).toBe(true);
  });

  it('should handle pagination', async () => {
    const response = await request(baseURL)
      .post('/api/search/text')
      .query({
        query: 'machine learning',
        page: 2,
        page_size: 10
      })
      .expect(200);

    expect(response.body.page).toBe(2);
    expect(response.body.page_size).toBe(10);
    expect(response.body.results.length).toBeLessThanOrEqual(10);
  });

  it('should filter by source type', async () => {
    const response = await request(baseURL)
      .post('/api/search/text')
      .query({
        query: 'artificial intelligence',
        source_types: ['pdf', 'epub']
      })
      .expect(200);

    // All results should be from specified source types
    response.body.results.forEach(result => {
      expect(['pdf', 'epub']).toContain(result.source_type);
    });
  });

  it('should respect minimum score threshold', async () => {
    const response = await request(baseURL)
      .post('/api/search/text')
      .query({
        query: 'deep learning',
        min_score: 0.5
      })
      .expect(200);

    // All results should meet minimum score
    response.body.results.forEach(result => {
      expect(result.score).toBeGreaterThanOrEqual(0.5);
    });
  });

  it('should return empty results for non-matching query', async () => {
    const response = await request(baseURL)
      .post('/api/search/text')
      .query({ query: 'xyznonexistentquery123' })
      .expect(200);

    expect(response.body.results).toEqual([]);
    expect(response.body.total_found).toBe(0);
  });

  it('should reject query shorter than 2 characters', async () => {
    const response = await request(baseURL)
      .post('/api/search/text')
      .query({ query: 'a' })
      .expect(422);  // Validation error
  });

  it('should include search timing information', async () => {
    const response = await request(baseURL)
      .post('/api/search/text')
      .query({ query: 'neural' })
      .expect(200);

    expect(response.body).toHaveProperty('search_time_ms');
    expect(typeof response.body.search_time_ms).toBe('number');
    expect(response.body.search_time_ms).toBeGreaterThan(0);
  });
});

describe('Search API - Autocomplete Suggestions', () => {
  const baseURL = process.env.API_URL || 'http://localhost:8000';

  it('should provide autocomplete suggestions', async () => {
    const response = await request(baseURL)
      .get('/api/search/suggest')
      .query({ query: 'neur' })
      .expect('Content-Type', /json/)
      .expect(200);

    expect(Array.isArray(response.body)).toBe(true);

    // Check suggestion structure
    if (response.body.length > 0) {
      const suggestion = response.body[0];
      expect(suggestion).toHaveProperty('text');
      expect(suggestion).toHaveProperty('score');
      expect(suggestion).toHaveProperty('type');
      expect(suggestion).toHaveProperty('count');
    }
  });

  it('should limit number of suggestions', async () => {
    const response = await request(baseURL)
      .get('/api/search/suggest')
      .query({
        query: 'neural',
        limit: 5
      })
      .expect(200);

    expect(response.body.length).toBeLessThanOrEqual(5);
  });

  it('should rank suggestions by relevance', async () => {
    const response = await request(baseURL)
      .get('/api/search/suggest')
      .query({ query: 'learn' })
      .expect(200);

    // Scores should be in descending order
    for (let i = 1; i < response.body.length; i++) {
      expect(response.body[i].score).toBeLessThanOrEqual(response.body[i - 1].score);
    }
  });
});

describe('Search API - Semantic Search', () => {
  const baseURL = process.env.API_URL || 'http://localhost:8000';

  it('should perform semantic search', async () => {
    const response = await request(baseURL)
      .post('/api/search/semantic')
      .query({ query: 'how do neural networks learn' })
      .expect('Content-Type', /json/)
      .expect(200);

    expect(response.body).toHaveProperty('query');
    expect(response.body).toHaveProperty('results');
    expect(response.body).toHaveProperty('search_type', 'semantic');
    expect(Array.isArray(response.body.results)).toBe(true);
  });

  it('should handle similarity threshold', async () => {
    const response = await request(baseURL)
      .post('/api/search/semantic')
      .query({
        query: 'artificial intelligence concepts',
        min_score: 0.8
      })
      .expect(200);

    // All results should meet minimum similarity score
    response.body.results.forEach(result => {
      expect(result.score).toBeGreaterThanOrEqual(0.8);
    });
  });
});

describe('Search API - Hybrid Search', () => {
  const baseURL = process.env.API_URL || 'http://localhost:8000';

  it('should perform hybrid search', async () => {
    const response = await request(baseURL)
      .post('/api/search/hybrid')
      .query({ query: 'neural network training' })
      .expect('Content-Type', /json/)
      .expect(200);

    expect(response.body).toHaveProperty('query');
    expect(response.body).toHaveProperty('results');
    expect(response.body).toHaveProperty('search_type', 'hybrid');
    expect(Array.isArray(response.body.results)).toBe(true);
  });

  it('should accept custom weights', async () => {
    const response = await request(baseURL)
      .post('/api/search/hybrid')
      .query({
        query: 'machine learning',
        text_weight: 0.7,
        semantic_weight: 0.3
      })
      .expect(200);

    expect(response.body.search_type).toBe('hybrid');
  });

  it('should combine results from multiple sources', async () => {
    const response = await request(baseURL)
      .post('/api/search/hybrid')
      .query({ query: 'deep learning' })
      .expect(200);

    // Hybrid search should potentially return results with different match types
    expect(Array.isArray(response.body.results)).toBe(true);
  });
});

describe('Search API - Performance', () => {
  const baseURL = process.env.API_URL || 'http://localhost:8000';

  it('should complete search within performance threshold', async () => {
    const startTime = Date.now();

    const response = await request(baseURL)
      .post('/api/search/text')
      .query({ query: 'neural networks' })
      .expect(200);

    const endTime = Date.now();
    const totalTime = endTime - startTime;

    // Search should complete within 1 second
    expect(totalTime).toBeLessThan(1000);

    // Reported time should be reasonable
    expect(response.body.search_time_ms).toBeLessThan(500);
  });

  it('should handle concurrent searches', async () => {
    const queries = [
      'neural networks',
      'machine learning',
      'artificial intelligence',
      'deep learning',
      'natural language processing'
    ];

    const promises = queries.map(query =>
      request(baseURL)
        .post('/api/search/text')
        .query({ query })
    );

    const responses = await Promise.all(promises);

    // All searches should succeed
    responses.forEach(response => {
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('results');
    });
  });
});

describe('Search API - Error Handling', () => {
  const baseURL = process.env.API_URL || 'http://localhost:8000';

  it('should handle missing query parameter', async () => {
    const response = await request(baseURL)
      .post('/api/search/text')
      .expect(422);  // Validation error
  });

  it('should handle invalid pagination parameters', async () => {
    const response = await request(baseURL)
      .post('/api/search/text')
      .query({
        query: 'test',
        page: -1,
        page_size: 0
      })
      .expect(422);
  });

  it('should handle invalid score threshold', async () => {
    const response = await request(baseURL)
      .post('/api/search/text')
      .query({
        query: 'test',
        min_score: 1.5  // Invalid: > 1.0
      })
      .expect(422);
  });
});
