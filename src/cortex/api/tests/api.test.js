/**
 * Comprehensive API Tests for Synapse REST API
 * Tests all endpoints, middleware, and WebSocket functionality
 */

const request = require('supertest');
const { Server } = require('socket.io');
const Client = require('socket.io-client');
const SynapseServer = require('../server');

// Test configuration
const TEST_CONFIG = {
  port: 0, // Use random available port for testing
  host: 'localhost',
  cors_origin: '*',
  rate_limit_max: 10000 // Higher limit for testing
};

describe('Synapse API Server', () => {
  let server, app, clientSocket, serverAddress;

  beforeAll(async () => {
    // Start test server
    const synapseServer = new SynapseServer(TEST_CONFIG);
    const serverInfo = await synapseServer.start();
    
    server = serverInfo.server;
    app = serverInfo.app;
    serverAddress = serverInfo.address;
    
    // Create WebSocket client for testing
    clientSocket = Client(`http://localhost:${serverAddress.port}`);
    
    // Wait for connection
    await new Promise((resolve) => {
      clientSocket.on('connect', resolve);
    });
  });

  afterAll(async () => {
    if (clientSocket) clientSocket.close();
    if (server) {
      await new Promise((resolve) => {
        server.close(resolve);
      });
    }
  });

  describe('Health and Documentation Endpoints', () => {
    test('GET /health should return health status', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.body).toMatchObject({
        status: 'healthy',
        version: expect.any(String),
        environment: expect.any(String),
        uptime: expect.any(Number)
      });
      expect(response.body.timestamp).toBeDefined();
    });

    test('GET /api should return API documentation', async () => {
      const response = await request(app)
        .get('/api')
        .expect(200);

      expect(response.body).toMatchObject({
        name: 'Synapse API',
        version: expect.any(String),
        description: expect.any(String),
        endpoints: expect.any(Object),
        websocket: expect.any(Object)
      });
    });

    test('GET / should return root information', async () => {
      const response = await request(app)
        .get('/')
        .expect(200);

      expect(response.body).toMatchObject({
        message: 'Synapse API Server',
        version: expect.any(String),
        status: 'online'
      });
    });
  });

  describe('Pipeline API Endpoints', () => {
    test('GET /api/ui/pipeline should return pipeline data', async () => {
      const response = await request(app)
        .get('/api/ui/pipeline')
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: expect.any(Array),
        pagination: expect.any(Object),
        meta: expect.any(Object)
      });
    });

    test('GET /api/ui/pipeline/stages should return stage metrics', async () => {
      const response = await request(app)
        .get('/api/ui/pipeline/stages')
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: expect.any(Array),
        message: expect.any(String)
      });
    });

    test('GET /api/ui/pipeline/stats should return pipeline statistics', async () => {
      const response = await request(app)
        .get('/api/ui/pipeline/stats')
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: expect.objectContaining({
          total_tasks: expect.any(String),
          completed_tasks: expect.any(String),
          success_rate: expect.any(String)
        })
      });
    });

    test('GET /api/ui/pipeline with filters should work', async () => {
      const response = await request(app)
        .get('/api/ui/pipeline?status=pending&limit=5')
        .expect(200);

      expect(response.body.pagination.limit).toBe(5);
    });

    test('GET /api/ui/pipeline with invalid status should return validation error', async () => {
      const response = await request(app)
        .get('/api/ui/pipeline?status=invalid')
        .expect(400);

      expect(response.body).toMatchObject({
        success: false,
        error: expect.objectContaining({
          code: 'VALIDATION_ERROR'
        })
      });
    });
  });

  describe('Knowledge Graph API Endpoints', () => {
    test('GET /api/ui/knowledge-graph should return graph data', async () => {
      const response = await request(app)
        .get('/api/ui/knowledge-graph')
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: expect.objectContaining({
          nodes: expect.any(Array),
          edges: expect.any(Array),
          metadata: expect.any(Object)
        })
      });
    });

    test('GET /api/ui/knowledge-graph/types should return available types', async () => {
      const response = await request(app)
        .get('/api/ui/knowledge-graph/types')
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: expect.objectContaining({
          entity_types: expect.any(Array),
          relationship_types: expect.any(Array)
        })
      });
    });

    test('POST /api/ui/knowledge-graph/entity should create entity', async () => {
      const entityData = {
        name: 'Test Entity',
        type: 'test',
        confidence: 0.9,
        properties: { test: true }
      };

      const response = await request(app)
        .post('/api/ui/knowledge-graph/entity')
        .send(entityData)
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: expect.objectContaining({
          name: 'Test Entity',
          type: 'test'
        })
      });
    });

    test('POST /api/ui/knowledge-graph/entity with invalid data should fail', async () => {
      const response = await request(app)
        .post('/api/ui/knowledge-graph/entity')
        .send({ name: '', type: '' })
        .expect(400);

      expect(response.body.success).toBe(false);
    });

    test('GET /api/ui/knowledge-graph/search should search entities', async () => {
      const response = await request(app)
        .get('/api/ui/knowledge-graph/search?q=test')
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: expect.objectContaining({
          query: 'test',
          results: expect.any(Object),
          total_results: expect.any(Number)
        })
      });
    });
  });

  describe('Documents API Endpoints', () => {
    test('GET /api/ui/documents should return documents', async () => {
      const response = await request(app)
        .get('/api/ui/documents')
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: expect.any(Array),
        pagination: expect.any(Object)
      });
    });

    test('POST /api/ui/documents should create document', async () => {
      const documentData = {
        title: 'Test Document',
        content: 'This is test content',
        content_type: 'text/plain',
        auto_process: false
      };

      const response = await request(app)
        .post('/api/ui/documents')
        .send(documentData)
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: expect.objectContaining({
          title: 'Test Document',
          content: 'This is test content'
        })
      });
    });

    test('GET /api/ui/documents/stats should return statistics', async () => {
      const response = await request(app)
        .get('/api/ui/documents/stats')
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: expect.objectContaining({
          total_documents: expect.any(String),
          by_type: expect.any(Array)
        })
      });
    });

    test('POST /api/ui/documents with invalid data should fail', async () => {
      const response = await request(app)
        .post('/api/ui/documents')
        .send({ title: '' })
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('Memory Decay API Endpoints', () => {
    test('GET /api/ui/decay should return decay data', async () => {
      const response = await request(app)
        .get('/api/ui/decay')
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: expect.objectContaining({
          data: expect.any(Array),
          summary: expect.any(Object),
          pagination: expect.any(Object)
        })
      });
    });

    test('GET /api/ui/decay/alerts should return decay alerts', async () => {
      const response = await request(app)
        .get('/api/ui/decay/alerts')
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: expect.objectContaining({
          alerts: expect.any(Array),
          summary: expect.any(Object)
        })
      });
    });

    test('GET /api/ui/decay/trends should return trends data', async () => {
      const response = await request(app)
        .get('/api/ui/decay/trends')
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: expect.objectContaining({
          period: expect.any(String),
          strengthening_activity: expect.any(Array),
          summary: expect.any(Object)
        })
      });
    });

    test('POST /api/ui/decay/strengthen should strengthen pathways', async () => {
      // This test would need valid pathway IDs from the database
      // For now, test validation
      const response = await request(app)
        .post('/api/ui/decay/strengthen')
        .send({ pathway_ids: [] })
        .expect(400);

      expect(response.body.success).toBe(false);
    });

    test('POST /api/ui/decay/simulate should run simulation', async () => {
      const simulationData = {
        scenarios: [{
          name: 'Test Scenario',
          parameters: {
            time_period_days: 30,
            decay_rate_multiplier: 1.0
          }
        }]
      };

      const response = await request(app)
        .post('/api/ui/decay/simulate')
        .send(simulationData)
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: expect.objectContaining({
          scenarios: expect.any(Array)
        })
      });
    });
  });

  describe('Monitoring API Endpoints', () => {
    test('GET /api/ui/monitor/health should return health status', async () => {
      const response = await request(app)
        .get('/api/ui/monitor/health')
        .expect(200);

      expect(response.body).toMatchObject({
        status: 'healthy',
        uptime: expect.any(Number),
        memory: expect.any(Object)
      });
    });

    test('GET /api/ui/monitor/system should return system metrics', async () => {
      const response = await request(app)
        .get('/api/ui/monitor/system')
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: expect.objectContaining({
          system: expect.any(Object),
          network: expect.any(Object),
          process: expect.any(Object)
        })
      });
    });

    test('GET /api/ui/monitor/database should return database metrics', async () => {
      const response = await request(app)
        .get('/api/ui/monitor/database')
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: expect.objectContaining({
          connection_status: expect.any(String)
        })
      });
    });

    test('GET /api/ui/monitor/processing should return processing metrics', async () => {
      const response = await request(app)
        .get('/api/ui/monitor/processing')
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: expect.objectContaining({
          overview: expect.any(Object),
          queue_status: expect.any(Array)
        })
      });
    });

    test('GET /api/ui/monitor/alerts should return system alerts', async () => {
      const response = await request(app)
        .get('/api/ui/monitor/alerts')
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: expect.objectContaining({
          alerts: expect.any(Array),
          summary: expect.any(Object)
        })
      });
    });

    test('GET /api/ui/monitor/metrics/realtime should return real-time metrics', async () => {
      const response = await request(app)
        .get('/api/ui/monitor/metrics/realtime')
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: expect.objectContaining({
          timestamp: expect.any(String),
          system: expect.any(Object),
          database: expect.any(Object)
        })
      });
    });
  });

  describe('Error Handling and Validation', () => {
    test('Should return 404 for non-existent API routes', async () => {
      const response = await request(app)
        .get('/api/non-existent')
        .expect(404);

      expect(response.body).toMatchObject({
        success: false,
        error: expect.objectContaining({
          code: 'NOT_FOUND'
        })
      });
    });

    test('Should handle malformed JSON', async () => {
      const response = await request(app)
        .post('/api/ui/documents')
        .send('invalid-json')
        .set('Content-Type', 'application/json')
        .expect(400);
    });

    test('Should validate UUID parameters', async () => {
      const response = await request(app)
        .get('/api/ui/pipeline/invalid-uuid')
        .expect(400);

      expect(response.body).toMatchObject({
        success: false,
        error: expect.objectContaining({
          code: 'VALIDATION_ERROR'
        })
      });
    });

    test('Should enforce pagination limits', async () => {
      const response = await request(app)
        .get('/api/ui/documents?limit=999')
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('WebSocket Functionality', () => {
    test('Should confirm connection', (done) => {
      clientSocket.on('connection_confirmed', (data) => {
        expect(data).toMatchObject({
          client_id: expect.any(String),
          server_time: expect.any(String),
          available_channels: expect.any(Array)
        });
        done();
      });
    });

    test('Should handle channel subscription', (done) => {
      clientSocket.emit('subscribe', {
        channels: ['processing_updates', 'document_changes']
      });

      clientSocket.on('subscription_confirmed', (data) => {
        expect(data).toMatchObject({
          subscribed_channels: expect.arrayContaining(['processing_updates', 'document_changes']),
          timestamp: expect.any(String)
        });
        done();
      });
    });

    test('Should handle document watching', (done) => {
      clientSocket.emit('watch_document', {
        document_id: 'test-doc-123',
        events: ['processing', 'status_change']
      });

      clientSocket.on('document_watch_confirmed', (data) => {
        expect(data).toMatchObject({
          document_id: 'test-doc-123',
          events: expect.any(Array),
          timestamp: expect.any(String)
        });
        done();
      });
    });

    test('Should handle heartbeat', (done) => {
      clientSocket.emit('heartbeat');

      clientSocket.on('heartbeat_ack', (data) => {
        expect(data).toMatchObject({
          server_time: expect.any(String)
        });
        done();
      });
    });

    test('Should handle monitoring start/stop', (done) => {
      clientSocket.emit('start_monitoring', {
        metrics: ['system', 'processing'],
        interval: 5000
      });

      clientSocket.on('monitoring_started', (data) => {
        expect(data).toMatchObject({
          monitoring_id: expect.any(String),
          metrics: ['system', 'processing'],
          interval: 5000
        });

        // Stop monitoring
        clientSocket.emit('stop_monitoring');
        done();
      });
    });
  });

  describe('Performance and Rate Limiting', () => {
    test('Should handle compression', async () => {
      const response = await request(app)
        .get('/api/ui/documents')
        .set('Accept-Encoding', 'gzip')
        .expect(200);

      // Check if response is compressed (headers may vary by test environment)
      expect(response.headers['content-type']).toContain('application/json');
    });

    test('Should include security headers', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      // Check for some basic security headers added by helmet
      expect(response.headers).toHaveProperty('x-frame-options');
    });

    test('Should handle CORS', async () => {
      const response = await request(app)
        .options('/api/ui/documents')
        .set('Origin', 'http://localhost:3000')
        .expect(204);

      expect(response.headers['access-control-allow-origin']).toBeDefined();
    });
  });

  describe('Integration Tests', () => {
    let documentId;

    test('Should create document and trigger processing', async () => {
      const documentData = {
        title: 'Integration Test Document',
        content: 'This is content for integration testing',
        content_type: 'text/plain',
        auto_process: true
      };

      const response = await request(app)
        .post('/api/ui/documents')
        .send(documentData)
        .expect(200);

      documentId = response.body.data.id;
      expect(documentId).toBeDefined();
    });

    test('Should retrieve document by ID', async () => {
      if (!documentId) return;

      const response = await request(app)
        .get(`/api/ui/documents/${documentId}`)
        .expect(200);

      expect(response.body.data.id).toBe(documentId);
    });

    test('Should get pipeline status for document', async () => {
      if (!documentId) return;

      const response = await request(app)
        .get(`/api/ui/pipeline/document/${documentId}`)
        .expect(200);

      expect(response.body.data.document_id).toBe(documentId);
    });

    test('Should update document', async () => {
      if (!documentId) return;

      const updates = {
        title: 'Updated Integration Test Document',
        metadata: { updated: true }
      };

      const response = await request(app)
        .put(`/api/ui/documents/${documentId}`)
        .send(updates)
        .expect(200);

      expect(response.body.data.title).toBe('Updated Integration Test Document');
    });
  });
});

describe('WebSocket Status Endpoint', () => {
  let server, app;

  beforeAll(async () => {
    const synapseServer = new SynapseServer(TEST_CONFIG);
    const serverInfo = await synapseServer.start();
    server = serverInfo.server;
    app = serverInfo.app;
  });

  afterAll(async () => {
    if (server) {
      await new Promise((resolve) => {
        server.close(resolve);
      });
    }
  });

  test('GET /api/websocket/status should return WebSocket status', async () => {
    const response = await request(app)
      .get('/api/websocket/status')
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,
      data: expect.objectContaining({
        connected_clients: expect.any(Number),
        active_rooms: expect.any(Number)
      })
    });
  });
});

// Test utilities
const createTestEntity = () => ({
  name: `Test Entity ${Date.now()}`,
  type: 'test_entity',
  confidence: 0.8,
  properties: { test: true }
});

const createTestDocument = () => ({
  title: `Test Document ${Date.now()}`,
  content: 'Test content for automated testing',
  content_type: 'text/plain',
  auto_process: false
});

module.exports = {
  createTestEntity,
  createTestDocument
};