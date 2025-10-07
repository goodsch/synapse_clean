/**
 * Neural API Server Tests
 * Tests for Express server initialization and endpoints
 */

const request = require('supertest');
const { NeuralAPIServer } = require('../../src/api/standalone-server');

describe('Neural API Server', () => {
  let server;
  let app;

  beforeAll(async () => {
    server = new NeuralAPIServer({ port: 3002 });
    await server.start();
    app = server.app;
  }, 30000); // Increase timeout for database connections

  afterAll(async () => {
    await server.stop();
  });

  describe('Health Endpoints', () => {
    test('GET /api/health should return healthy status', async () => {
      const response = await request(app).get('/api/health');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('status', 'healthy');
      expect(response.body).toHaveProperty('uptime');
      expect(response.body).toHaveProperty('timestamp');
    });

    test('GET /api/health/detailed should return database status', async () => {
      const response = await request(app).get('/api/health/detailed');

      expect(response.status).toBeGreaterThanOrEqual(200);
      expect(response.body).toHaveProperty('status');
      expect(response.body).toHaveProperty('databases');
      expect(response.body.databases).toHaveProperty('postgres');
      expect(response.body.databases).toHaveProperty('neo4j');
      expect(response.body.databases).toHaveProperty('redis');
      expect(response.body.databases).toHaveProperty('qdrant');
    });
  });

  describe('Neural Pipeline Endpoints', () => {
    test('POST /api/neural/pipeline/process should accept text processing request', async () => {
      const response = await request(app)
        .post('/api/neural/pipeline/process')
        .send({
          text: 'This is a test document for neural processing.',
          options: {
            extractEntities: true,
            extractRelationships: true,
          },
        });

      expect(response.status).toBe(202);
      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('processingId');
      expect(response.body).toHaveProperty('documentId');
      expect(response.body).toHaveProperty('statusUrl');
    });

    test('POST /api/neural/pipeline/process should validate required fields', async () => {
      const response = await request(app)
        .post('/api/neural/pipeline/process')
        .send({});

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('Knowledge Graph Endpoints', () => {
    test('GET /api/knowledge/entities should return entities list', async () => {
      const response = await request(app).get('/api/knowledge/entities');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(Array.isArray(response.body.data)).toBe(true);
    });

    test('GET /api/knowledge/stats should return graph statistics', async () => {
      const response = await request(app).get('/api/knowledge/stats');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('entities');
      expect(response.body.data).toHaveProperty('relationships');
      expect(response.body.data).toHaveProperty('documents');
    });
  });

  describe('Metrics Endpoints', () => {
    test('GET /api/metrics should return system metrics', async () => {
      const response = await request(app).get('/api/metrics');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('system');
      expect(response.body.data).toHaveProperty('databases');
      expect(response.body.data).toHaveProperty('knowledgeGraph');
    });
  });

  describe('Error Handling', () => {
    test('404 for unknown routes', async () => {
      const response = await request(app).get('/api/unknown');

      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error', 'Not Found');
    });
  });
});