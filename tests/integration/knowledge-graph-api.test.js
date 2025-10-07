/**
 * Integration tests for Knowledge Graph Explorer API
 *
 * Tests all 5 API endpoints with Redis caching and Neo4j integration
 */

const request = require('supertest');

const BASE_URL = process.env.API_BASE_URL || 'http://localhost:8000';

describe('Knowledge Graph Explorer API', () => {
  describe('GET /api/knowledge/graph', () => {
    it('should return graph data with default filters', async () => {
      const response = await request(BASE_URL)
        .get('/api/knowledge/graph')
        .expect(200);

      expect(response.body).toHaveProperty('nodes');
      expect(response.body).toHaveProperty('relationships');
      expect(response.body).toHaveProperty('total_count');
      expect(response.body).toHaveProperty('has_more');

      expect(Array.isArray(response.body.nodes)).toBe(true);
      expect(Array.isArray(response.body.relationships)).toBe(true);
    });

    it('should filter by concept types', async () => {
      const response = await request(BASE_URL)
        .get('/api/knowledge/graph')
        .query({ concept_types: 'term,concept' })
        .expect(200);

      response.body.nodes.forEach((node) => {
        expect(['term', 'concept']).toContain(node.type);
      });
    });

    it('should paginate results', async () => {
      const page1 = await request(BASE_URL)
        .get('/api/knowledge/graph')
        .query({ offset: 0, limit: 10 })
        .expect(200);

      const page2 = await request(BASE_URL)
        .get('/api/knowledge/graph')
        .query({ offset: 10, limit: 10 })
        .expect(200);

      expect(page1.body.nodes).not.toEqual(page2.body.nodes);
    });

    it('should respect min_confidence filter', async () => {
      const response = await request(BASE_URL)
        .get('/api/knowledge/graph')
        .query({ min_confidence: 0.8 })
        .expect(200);

      response.body.nodes.forEach((node) => {
        expect(node.confidence).toBeGreaterThanOrEqual(0.8);
      });
    });

    it('should complete within 500ms performance target', async () => {
      const start = Date.now();

      await request(BASE_URL)
        .get('/api/knowledge/graph')
        .query({ limit: 100 })
        .expect(200);

      const duration = Date.now() - start;
      expect(duration).toBeLessThan(500);
    });

    it('should use Redis caching for repeated queries', async () => {
      const query = { offset: 0, limit: 50 };

      // First request (cache miss)
      const first = await request(BASE_URL)
        .get('/api/knowledge/graph')
        .query(query)
        .expect(200);

      const firstDuration = first.duration;

      // Second request (cache hit)
      const second = await request(BASE_URL)
        .get('/api/knowledge/graph')
        .query(query)
        .expect(200);

      const secondDuration = second.duration;

      // Cached response should be faster
      expect(secondDuration).toBeLessThan(firstDuration);
      expect(first.body).toEqual(second.body);
    });
  });

  describe('GET /api/knowledge/node/:id', () => {
    let testNodeId;

    beforeAll(async () => {
      // Get a node ID from the graph
      const graphResponse = await request(BASE_URL)
        .get('/api/knowledge/graph')
        .query({ limit: 1 });

      testNodeId = graphResponse.body.nodes[0]?.label || 'machine_learning';
    });

    it('should return node details', async () => {
      const response = await request(BASE_URL)
        .get(`/api/knowledge/node/${testNodeId}`)
        .expect(200);

      expect(response.body).toHaveProperty('id');
      expect(response.body).toHaveProperty('label');
      expect(response.body).toHaveProperty('node_type');
      expect(response.body).toHaveProperty('properties');
      expect(response.body).toHaveProperty('relationships');
      expect(response.body).toHaveProperty('neighbor_count');

      expect(Array.isArray(response.body.relationships)).toBe(true);
      expect(typeof response.body.neighbor_count).toBe('number');
    });

    it('should include relationships', async () => {
      const response = await request(BASE_URL)
        .get(`/api/knowledge/node/${testNodeId}`)
        .expect(200);

      if (response.body.relationships.length > 0) {
        const rel = response.body.relationships[0];
        expect(rel).toHaveProperty('type');
        expect(rel).toHaveProperty('source');
        expect(rel).toHaveProperty('target');
        expect(rel).toHaveProperty('strength');
        expect(rel).toHaveProperty('confidence');
      }
    });

    it('should return 404 for non-existent node', async () => {
      await request(BASE_URL)
        .get('/api/knowledge/node/nonexistent-node-12345')
        .expect(404);
    });

    it('should complete within 200ms performance target', async () => {
      const start = Date.now();

      await request(BASE_URL)
        .get(`/api/knowledge/node/${testNodeId}`)
        .expect(200);

      const duration = Date.now() - start;
      expect(duration).toBeLessThan(200);
    });
  });

  describe('GET /api/knowledge/neighbors/:id', () => {
    let testNodeId;

    beforeAll(async () => {
      const graphResponse = await request(BASE_URL)
        .get('/api/knowledge/graph')
        .query({ limit: 1 });

      testNodeId = graphResponse.body.nodes[0]?.label || 'machine_learning';
    });

    it('should return neighbor nodes', async () => {
      const response = await request(BASE_URL)
        .get(`/api/knowledge/neighbors/${testNodeId}`)
        .expect(200);

      expect(response.body).toHaveProperty('neighbors');
      expect(response.body).toHaveProperty('total');

      expect(Array.isArray(response.body.neighbors)).toBe(true);
    });

    it('should respect depth parameter', async () => {
      const depth1 = await request(BASE_URL)
        .get(`/api/knowledge/neighbors/${testNodeId}`)
        .query({ depth: 1 })
        .expect(200);

      const depth2 = await request(BASE_URL)
        .get(`/api/knowledge/neighbors/${testNodeId}`)
        .query({ depth: 2 })
        .expect(200);

      // Depth 2 should return more or equal neighbors
      expect(depth2.body.neighbors.length).toBeGreaterThanOrEqual(
        depth1.body.neighbors.length
      );
    });

    it('should filter by confidence', async () => {
      const response = await request(BASE_URL)
        .get(`/api/knowledge/neighbors/${testNodeId}`)
        .query({ min_confidence: 0.7 })
        .expect(200);

      response.body.neighbors.forEach((neighbor) => {
        expect(neighbor.confidence).toBeGreaterThanOrEqual(0.7);
      });
    });

    it('should include distance information', async () => {
      const response = await request(BASE_URL)
        .get(`/api/knowledge/neighbors/${testNodeId}`)
        .expect(200);

      if (response.body.neighbors.length > 0) {
        const neighbor = response.body.neighbors[0];
        expect(neighbor).toHaveProperty('distance');
        expect(neighbor).toHaveProperty('relationship_types');
        expect(neighbor).toHaveProperty('strengths');
      }
    });

    it('should complete within 300ms performance target', async () => {
      const start = Date.now();

      await request(BASE_URL)
        .get(`/api/knowledge/neighbors/${testNodeId}`)
        .expect(200);

      const duration = Date.now() - start;
      expect(duration).toBeLessThan(300);
    });
  });

  describe('POST /api/knowledge/query', () => {
    it('should execute valid Cypher query', async () => {
      const response = await request(BASE_URL)
        .post('/api/knowledge/query')
        .send({
          query: 'MATCH (c:Concept) RETURN c.label as label, c.confidence as confidence',
          limit: 10,
        })
        .expect(200);

      expect(response.body).toHaveProperty('results');
      expect(response.body).toHaveProperty('count');
      expect(response.body).toHaveProperty('query');

      expect(Array.isArray(response.body.results)).toBe(true);
      expect(response.body.count).toBeLessThanOrEqual(10);
    });

    it('should accept query parameters', async () => {
      const response = await request(BASE_URL)
        .post('/api/knowledge/query')
        .send({
          query:
            'MATCH (c:Concept) WHERE c.confidence >= $min_conf RETURN c.label',
          parameters: { min_conf: 0.8 },
          limit: 5,
        })
        .expect(200);

      expect(response.body.results.length).toBeLessThanOrEqual(5);
    });

    it('should block destructive operations', async () => {
      // Test DELETE
      await request(BASE_URL)
        .post('/api/knowledge/query')
        .send({
          query: 'MATCH (c:Concept) DELETE c',
          limit: 10,
        })
        .expect(400);

      // Test CREATE
      await request(BASE_URL)
        .post('/api/knowledge/query')
        .send({
          query: 'CREATE (c:Concept {label: "test"})',
          limit: 10,
        })
        .expect(400);

      // Test MERGE
      await request(BASE_URL)
        .post('/api/knowledge/query')
        .send({
          query: 'MERGE (c:Concept {label: "test"})',
          limit: 10,
        })
        .expect(400);
    });

    it('should enforce result limit', async () => {
      const response = await request(BASE_URL)
        .post('/api/knowledge/query')
        .send({
          query: 'MATCH (c:Concept) RETURN c',
          limit: 20,
        })
        .expect(200);

      expect(response.body.count).toBeLessThanOrEqual(20);
    });
  });

  describe('GET /api/knowledge/paths', () => {
    let startNode, endNode;

    beforeAll(async () => {
      // Get two connected nodes from the graph
      const graphResponse = await request(BASE_URL)
        .get('/api/knowledge/graph')
        .query({ limit: 2 });

      const nodes = graphResponse.body.nodes;
      startNode = nodes[0]?.label || 'machine_learning';
      endNode = nodes[1]?.label || 'neural_network';
    });

    it('should find shortest paths between nodes', async () => {
      const response = await request(BASE_URL)
        .get('/api/knowledge/paths')
        .query({ start: startNode, end: endNode })
        .expect(200);

      expect(response.body).toHaveProperty('paths');
      expect(response.body).toHaveProperty('total_paths');

      expect(Array.isArray(response.body.paths)).toBe(true);
    });

    it('should return path details', async () => {
      const response = await request(BASE_URL)
        .get('/api/knowledge/paths')
        .query({ start: startNode, end: endNode })
        .expect(200);

      if (response.body.paths.length > 0) {
        const path = response.body.paths[0];
        expect(path).toHaveProperty('nodes');
        expect(path).toHaveProperty('relationships');
        expect(path).toHaveProperty('length');

        expect(Array.isArray(path.nodes)).toBe(true);
        expect(Array.isArray(path.relationships)).toBe(true);
        expect(path.nodes[0].label).toBe(startNode);
        expect(path.nodes[path.nodes.length - 1].label).toBe(endNode);
      }
    });

    it('should respect max_depth parameter', async () => {
      const shallow = await request(BASE_URL)
        .get('/api/knowledge/paths')
        .query({ start: startNode, end: endNode, max_depth: 2 })
        .expect(200);

      shallow.body.paths.forEach((path) => {
        expect(path.length).toBeLessThanOrEqual(2);
      });
    });

    it('should limit number of paths returned', async () => {
      const response = await request(BASE_URL)
        .get('/api/knowledge/paths')
        .query({ start: startNode, end: endNode, limit: 3 })
        .expect(200);

      expect(response.body.paths.length).toBeLessThanOrEqual(3);
    });

    it('should return 404 when no path exists', async () => {
      await request(BASE_URL)
        .get('/api/knowledge/paths')
        .query({ start: 'nonexistent-start', end: 'nonexistent-end' })
        .expect(404);
    });
  });

  describe('GET /api/knowledge/statistics', () => {
    it('should return graph statistics', async () => {
      const response = await request(BASE_URL)
        .get('/api/knowledge/statistics')
        .expect(200);

      expect(response.body).toHaveProperty('concepts');
      expect(response.body).toHaveProperty('relationships');
      expect(response.body).toHaveProperty('concept_types');
      expect(response.body).toHaveProperty('density');

      expect(typeof response.body.concepts).toBe('number');
      expect(typeof response.body.relationships).toBe('number');
      expect(typeof response.body.density).toBe('number');
    });

    it('should cache statistics for 15 minutes', async () => {
      const first = await request(BASE_URL)
        .get('/api/knowledge/statistics')
        .expect(200);

      const second = await request(BASE_URL)
        .get('/api/knowledge/statistics')
        .expect(200);

      // Cached response should be identical
      expect(first.body).toEqual(second.body);
    });
  });

  describe('Cache Management', () => {
    it('should invalidate cache on demand', async () => {
      await request(BASE_URL)
        .post('/api/knowledge/cache/invalidate')
        .query({ pattern: 'kg:graph:*' })
        .expect(200);
    });
  });

  describe('GET /api/knowledge/health', () => {
    it('should return healthy status', async () => {
      const response = await request(BASE_URL)
        .get('/api/knowledge/health')
        .expect(200);

      expect(response.body).toHaveProperty('status');
      expect(response.body.status).toBe('healthy');
      expect(response.body).toHaveProperty('neo4j');
      expect(response.body).toHaveProperty('redis');
    });
  });

  describe('Performance Benchmarks', () => {
    it('should handle 100 nodes within 500ms', async () => {
      const start = Date.now();

      await request(BASE_URL)
        .get('/api/knowledge/graph')
        .query({ limit: 100 })
        .expect(200);

      const duration = Date.now() - start;
      expect(duration).toBeLessThan(500);
    });

    it('should handle concurrent requests efficiently', async () => {
      const promises = [];

      for (let i = 0; i < 10; i++) {
        promises.push(
          request(BASE_URL)
            .get('/api/knowledge/graph')
            .query({ offset: i * 10, limit: 10 })
        );
      }

      const start = Date.now();
      const responses = await Promise.all(promises);
      const duration = Date.now() - start;

      // All requests should succeed
      responses.forEach((response) => {
        expect(response.status).toBe(200);
      });

      // Should complete in reasonable time even with concurrent load
      expect(duration).toBeLessThan(2000);
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid pagination parameters', async () => {
      await request(BASE_URL)
        .get('/api/knowledge/graph')
        .query({ offset: -1 })
        .expect(422);

      await request(BASE_URL)
        .get('/api/knowledge/graph')
        .query({ limit: 10000 })
        .expect(422);
    });

    it('should handle invalid confidence values', async () => {
      await request(BASE_URL)
        .get('/api/knowledge/graph')
        .query({ min_confidence: 1.5 })
        .expect(422);
    });

    it('should handle database connection errors gracefully', async () => {
      // This test assumes database is temporarily unavailable
      // Implementation depends on test environment
    });
  });
});
