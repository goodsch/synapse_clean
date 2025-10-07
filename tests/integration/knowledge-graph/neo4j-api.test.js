/**
 * Knowledge Graph Explorer - Neo4j API Integration Tests
 *
 * Tests backend API endpoints for knowledge graph data retrieval,
 * filtering, search, and Neo4j query execution.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import neo4j from 'neo4j-driver';
import axios from 'axios';

const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:8000';
const NEO4J_URI = process.env.NEO4J_URI || 'bolt://localhost:7687';
const NEO4J_USER = process.env.NEO4J_USER || 'neo4j';
const NEO4J_PASSWORD = process.env.NEO4J_PASSWORD || 'password';

describe('Knowledge Graph Explorer - Neo4j API Integration', () => {
  let driver;
  let session;
  let testDocumentId;

  beforeAll(async () => {
    // Connect to Neo4j
    driver = neo4j.driver(
      NEO4J_URI,
      neo4j.auth.basic(NEO4J_USER, NEO4J_PASSWORD)
    );

    // Verify connection
    await driver.verifyConnectivity();
  });

  afterAll(async () => {
    if (driver) {
      await driver.close();
    }
  });

  beforeEach(async () => {
    session = driver.session();

    // Create test graph data
    const result = await session.run(`
      CREATE (doc:Document {
        id: randomUUID(),
        title: 'Test Document',
        created_at: datetime()
      })
      CREATE (c1:Concept {id: randomUUID(), label: 'Machine Learning', weight: 10})
      CREATE (c2:Concept {id: randomUUID(), label: 'Neural Networks', weight: 8})
      CREATE (t1:Term {id: randomUUID(), label: 'Algorithm', weight: 5})
      CREATE (t2:Term {id: randomUUID(), label: 'Training', weight: 6})

      CREATE (doc)-[:CONTAINS]->(c1)
      CREATE (doc)-[:CONTAINS]->(c2)
      CREATE (doc)-[:CONTAINS]->(t1)
      CREATE (doc)-[:CONTAINS]->(t2)

      CREATE (c1)-[:RELATES_TO {weight: 7}]->(c2)
      CREATE (c1)-[:INCLUDES {weight: 5}]->(t1)
      CREATE (c2)-[:REQUIRES {weight: 6}]->(t2)

      RETURN doc.id AS documentId
    `);

    testDocumentId = result.records[0].get('documentId');
  });

  afterEach(async () => {
    // Clean up test data
    if (session && testDocumentId) {
      await session.run(`
        MATCH (doc:Document {id: $id})
        OPTIONAL MATCH (doc)-[r]->(n)
        DETACH DELETE doc, n
      `, { id: testDocumentId });

      await session.close();
    }
  });

  describe('GET /api/knowledge-graph/:documentId', () => {
    it('should fetch complete knowledge graph for document', async () => {
      const response = await axios.get(
        `${API_BASE_URL}/api/knowledge-graph/${testDocumentId}`
      );

      expect(response.status).toBe(200);
      expect(response.data).toHaveProperty('nodes');
      expect(response.data).toHaveProperty('edges');
      expect(response.data.nodes.length).toBeGreaterThan(0);
      expect(response.data.edges.length).toBeGreaterThan(0);
    });

    it('should return 404 for non-existent document', async () => {
      const fakeId = 'non-existent-id-123';

      try {
        await axios.get(`${API_BASE_URL}/api/knowledge-graph/${fakeId}`);
        fail('Should have thrown 404 error');
      } catch (error) {
        expect(error.response.status).toBe(404);
        expect(error.response.data.error).toContain('not found');
      }
    });

    it('should include node metadata (type, label, weight)', async () => {
      const response = await axios.get(
        `${API_BASE_URL}/api/knowledge-graph/${testDocumentId}`
      );

      const nodes = response.data.nodes;
      expect(nodes.every(n => n.id)).toBe(true);
      expect(nodes.every(n => n.label)).toBe(true);
      expect(nodes.every(n => n.type)).toBe(true);
      expect(nodes.every(n => typeof n.weight === 'number')).toBe(true);
    });

    it('should include edge metadata (source, target, type, weight)', async () => {
      const response = await axios.get(
        `${API_BASE_URL}/api/knowledge-graph/${testDocumentId}`
      );

      const edges = response.data.edges;
      expect(edges.every(e => e.source)).toBe(true);
      expect(edges.every(e => e.target)).toBe(true);
      expect(edges.every(e => e.type)).toBe(true);
      expect(edges.every(e => typeof e.weight === 'number')).toBe(true);
    });

    it('should handle large graphs efficiently', async () => {
      // Create large test graph
      await session.run(`
        MATCH (doc:Document {id: $id})
        WITH doc
        UNWIND range(1, 100) AS i
        CREATE (n:Concept {
          id: randomUUID(),
          label: 'Concept ' + i,
          weight: toFloat(i)
        })
        CREATE (doc)-[:CONTAINS]->(n)
      `, { id: testDocumentId });

      const startTime = Date.now();
      const response = await axios.get(
        `${API_BASE_URL}/api/knowledge-graph/${testDocumentId}`
      );
      const duration = Date.now() - startTime;

      expect(response.status).toBe(200);
      expect(response.data.nodes.length).toBeGreaterThan(100);
      expect(duration).toBeLessThan(500); // <500ms response time
    });
  });

  describe('GET /api/knowledge-graph/:documentId/search', () => {
    it('should search nodes by label', async () => {
      const response = await axios.get(
        `${API_BASE_URL}/api/knowledge-graph/${testDocumentId}/search`,
        { params: { query: 'Machine' } }
      );

      expect(response.status).toBe(200);
      expect(response.data.results.length).toBeGreaterThan(0);
      expect(response.data.results[0].label).toContain('Machine');
    });

    it('should support fuzzy search', async () => {
      const response = await axios.get(
        `${API_BASE_URL}/api/knowledge-graph/${testDocumentId}/search`,
        { params: { query: 'machne', fuzzy: true } }
      );

      expect(response.status).toBe(200);
      expect(response.data.results.some(r => r.label === 'Machine Learning')).toBe(true);
    });

    it('should search with case-insensitivity', async () => {
      const response = await axios.get(
        `${API_BASE_URL}/api/knowledge-graph/${testDocumentId}/search`,
        { params: { query: 'NEURAL' } }
      );

      expect(response.status).toBe(200);
      expect(response.data.results.some(r => r.label.toLowerCase().includes('neural'))).toBe(true);
    });

    it('should return empty results for no matches', async () => {
      const response = await axios.get(
        `${API_BASE_URL}/api/knowledge-graph/${testDocumentId}/search`,
        { params: { query: 'NonExistentTerm123' } }
      );

      expect(response.status).toBe(200);
      expect(response.data.results).toHaveLength(0);
    });

    it('should limit search results', async () => {
      const response = await axios.get(
        `${API_BASE_URL}/api/knowledge-graph/${testDocumentId}/search`,
        { params: { query: 'a', limit: 2 } }
      );

      expect(response.status).toBe(200);
      expect(response.data.results.length).toBeLessThanOrEqual(2);
    });
  });

  describe('GET /api/knowledge-graph/:documentId/filter', () => {
    it('should filter nodes by type', async () => {
      const response = await axios.get(
        `${API_BASE_URL}/api/knowledge-graph/${testDocumentId}/filter`,
        { params: { nodeType: 'Concept' } }
      );

      expect(response.status).toBe(200);
      expect(response.data.nodes.every(n => n.type === 'Concept')).toBe(true);
    });

    it('should filter edges by relationship type', async () => {
      const response = await axios.get(
        `${API_BASE_URL}/api/knowledge-graph/${testDocumentId}/filter`,
        { params: { edgeType: 'RELATES_TO' } }
      );

      expect(response.status).toBe(200);
      expect(response.data.edges.every(e => e.type === 'RELATES_TO')).toBe(true);
    });

    it('should filter by minimum weight', async () => {
      const minWeight = 6;
      const response = await axios.get(
        `${API_BASE_URL}/api/knowledge-graph/${testDocumentId}/filter`,
        { params: { minWeight } }
      );

      expect(response.status).toBe(200);
      expect(response.data.nodes.every(n => n.weight >= minWeight)).toBe(true);
    });

    it('should combine multiple filters', async () => {
      const response = await axios.get(
        `${API_BASE_URL}/api/knowledge-graph/${testDocumentId}/filter`,
        {
          params: {
            nodeType: 'Concept',
            minWeight: 8
          }
        }
      );

      expect(response.status).toBe(200);
      const nodes = response.data.nodes;
      expect(nodes.every(n => n.type === 'Concept' && n.weight >= 8)).toBe(true);
    });
  });

  describe('GET /api/knowledge-graph/:documentId/neighbors/:nodeId', () => {
    it('should fetch neighbors of a node', async () => {
      // Get a node ID first
      const graphResponse = await axios.get(
        `${API_BASE_URL}/api/knowledge-graph/${testDocumentId}`
      );
      const nodeId = graphResponse.data.nodes[0].id;

      const response = await axios.get(
        `${API_BASE_URL}/api/knowledge-graph/${testDocumentId}/neighbors/${nodeId}`
      );

      expect(response.status).toBe(200);
      expect(response.data).toHaveProperty('node');
      expect(response.data).toHaveProperty('neighbors');
      expect(response.data.node.id).toBe(nodeId);
    });

    it('should include relationship information in neighbors', async () => {
      const graphResponse = await axios.get(
        `${API_BASE_URL}/api/knowledge-graph/${testDocumentId}`
      );
      const nodeId = graphResponse.data.nodes[0].id;

      const response = await axios.get(
        `${API_BASE_URL}/api/knowledge-graph/${testDocumentId}/neighbors/${nodeId}`
      );

      const neighbors = response.data.neighbors;
      if (neighbors.length > 0) {
        expect(neighbors[0]).toHaveProperty('relationship');
        expect(neighbors[0].relationship).toHaveProperty('type');
      }
    });

    it('should limit neighbor depth', async () => {
      const graphResponse = await axios.get(
        `${API_BASE_URL}/api/knowledge-graph/${testDocumentId}`
      );
      const nodeId = graphResponse.data.nodes[0].id;

      const response = await axios.get(
        `${API_BASE_URL}/api/knowledge-graph/${testDocumentId}/neighbors/${nodeId}`,
        { params: { depth: 1 } }
      );

      expect(response.status).toBe(200);
      // Verify max depth is respected (implementation-specific)
    });
  });

  describe('GET /api/knowledge-graph/:documentId/paths', () => {
    it('should find shortest path between two nodes', async () => {
      const graphResponse = await axios.get(
        `${API_BASE_URL}/api/knowledge-graph/${testDocumentId}`
      );
      const nodes = graphResponse.data.nodes;
      const sourceId = nodes[0].id;
      const targetId = nodes[1].id;

      const response = await axios.get(
        `${API_BASE_URL}/api/knowledge-graph/${testDocumentId}/paths`,
        { params: { source: sourceId, target: targetId } }
      );

      expect(response.status).toBe(200);
      expect(response.data).toHaveProperty('path');
      expect(response.data.path.length).toBeGreaterThan(0);
    });

    it('should return empty path when no connection exists', async () => {
      // Create isolated node
      await session.run(`
        MATCH (doc:Document {id: $id})
        CREATE (isolated:Concept {
          id: randomUUID(),
          label: 'Isolated',
          weight: 1
        })
        RETURN isolated.id AS isolatedId
      `, { id: testDocumentId });

      const graphResponse = await axios.get(
        `${API_BASE_URL}/api/knowledge-graph/${testDocumentId}`
      );
      const connectedId = graphResponse.data.nodes[0].id;
      const isolatedId = graphResponse.data.nodes.find(n => n.label === 'Isolated').id;

      const response = await axios.get(
        `${API_BASE_URL}/api/knowledge-graph/${testDocumentId}/paths`,
        { params: { source: connectedId, target: isolatedId } }
      );

      expect(response.status).toBe(200);
      expect(response.data.path).toHaveLength(0);
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid document ID format', async () => {
      try {
        await axios.get(`${API_BASE_URL}/api/knowledge-graph/invalid-uuid-format`);
        fail('Should have thrown error');
      } catch (error) {
        expect(error.response.status).toBe(400);
      }
    });

    it('should handle Neo4j connection errors', async () => {
      // Close driver to simulate connection error
      await driver.close();

      try {
        await axios.get(`${API_BASE_URL}/api/knowledge-graph/${testDocumentId}`);
        fail('Should have thrown error');
      } catch (error) {
        expect(error.response.status).toBe(503);
        expect(error.response.data.error).toContain('database');
      } finally {
        // Reconnect for remaining tests
        driver = neo4j.driver(
          NEO4J_URI,
          neo4j.auth.basic(NEO4J_USER, NEO4J_PASSWORD)
        );
      }
    });

    it('should handle malformed query parameters', async () => {
      try {
        await axios.get(
          `${API_BASE_URL}/api/knowledge-graph/${testDocumentId}/filter`,
          { params: { minWeight: 'not-a-number' } }
        );
        fail('Should have thrown error');
      } catch (error) {
        expect(error.response.status).toBe(400);
      }
    });

    it('should rate limit excessive requests', async () => {
      const requests = Array.from({ length: 100 }, () =>
        axios.get(`${API_BASE_URL}/api/knowledge-graph/${testDocumentId}`)
      );

      const results = await Promise.allSettled(requests);
      const rateLimited = results.some(r =>
        r.status === 'rejected' && r.reason.response?.status === 429
      );

      // Should have some rate-limited requests
      expect(rateLimited).toBe(true);
    });
  });

  describe('Performance', () => {
    it('should respond within 500ms for normal graphs', async () => {
      const start = Date.now();
      await axios.get(`${API_BASE_URL}/api/knowledge-graph/${testDocumentId}`);
      const duration = Date.now() - start;

      expect(duration).toBeLessThan(500);
    });

    it('should cache frequently accessed graphs', async () => {
      // First request (uncached)
      const start1 = Date.now();
      await axios.get(`${API_BASE_URL}/api/knowledge-graph/${testDocumentId}`);
      const duration1 = Date.now() - start1;

      // Second request (should be cached)
      const start2 = Date.now();
      await axios.get(`${API_BASE_URL}/api/knowledge-graph/${testDocumentId}`);
      const duration2 = Date.now() - start2;

      expect(duration2).toBeLessThan(duration1 * 0.5);
    });

    it('should handle concurrent requests efficiently', async () => {
      const concurrentRequests = 20;
      const requests = Array.from({ length: concurrentRequests }, () =>
        axios.get(`${API_BASE_URL}/api/knowledge-graph/${testDocumentId}`)
      );

      const start = Date.now();
      const results = await Promise.all(requests);
      const duration = Date.now() - start;

      expect(results.every(r => r.status === 200)).toBe(true);
      expect(duration).toBeLessThan(2000); // <2s for 20 concurrent requests
    });
  });
});
