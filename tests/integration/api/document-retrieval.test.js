/**
 * Integration tests for document retrieval API endpoints
 * Tests GET /api/ui/documents/:id/content
 * Tests GET /api/ui/documents/:id/pathways
 * Tests GET /api/ui/documents/:id/relationships
 */

const request = require('supertest');
const { v4: uuidv4 } = require('uuid');

describe('Document Retrieval API Integration Tests', () => {
  let app;
  let server;
  let testDocumentId;
  let testEntityId1;
  let testEntityId2;
  let testPathwayId;

  beforeAll(async () => {
    // Import and initialize the Synapse server
    const SynapseServer = require('../../../src/cortex/api/server');
    const synapseServer = new SynapseServer({ port: 0 }); // Random port for testing
    await synapseServer.initialize();
    const serverInfo = await synapseServer.start();
    app = serverInfo.app;
    server = serverInfo.server;

    // Setup test data
    const dbService = app.locals.dbService;

    // Create test document
    const testDoc = await dbService.create('documents.documents', {
      title: 'Test Neural Document',
      content: 'This is a test document about neural networks and machine learning. Neural networks are computational models inspired by biological neural networks.',
      content_type: 'text/plain',
      file_size: 150,
      checksum: 'test-checksum',
      status: 'uploaded',
      processing_status: 'completed'
    });
    testDocumentId = testDoc.id;

    // Create test entities
    const entity1 = await dbService.db.query(
      `INSERT INTO knowledge.entities (id, document_id, name, type, confidence, properties)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [uuidv4(), testDocumentId, 'Neural Networks', 'concept', 0.92, JSON.stringify({ domain: 'AI' })]
    );
    testEntityId1 = entity1.rows[0].id;

    const entity2 = await dbService.db.query(
      `INSERT INTO knowledge.entities (id, document_id, name, type, confidence, properties)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [uuidv4(), testDocumentId, 'Machine Learning', 'concept', 0.88, JSON.stringify({ domain: 'AI' })]
    );
    testEntityId2 = entity2.rows[0].id;

    // Create test relationship
    await dbService.db.query(
      `INSERT INTO knowledge.relationships (id, from_entity_id, to_entity_id, relationship_type, weight, properties)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [uuidv4(), testEntityId1, testEntityId2, 'relates_to', 0.85, JSON.stringify({ context: 'subset' })]
    );

    // Create test neural pathway
    const pathway = await dbService.db.query(
      `INSERT INTO neural.pathways (id, pathway_type, from_entity_id, to_entity_id, strength, decay_rate, last_activation, activation_count, properties)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
      [
        uuidv4(),
        'semantic',
        testEntityId1,
        testEntityId2,
        0.85,
        0.01,
        new Date(),
        15,
        JSON.stringify({ source: 'text_analysis' })
      ]
    );
    testPathwayId = pathway.rows[0].id;

    // Create pathway activation history
    await dbService.db.query(
      `INSERT INTO neural.pathway_activations (id, pathway_id, activated_at, activation_source, strength_before, strength_after)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [uuidv4(), testPathwayId, new Date(), 'user_interaction', 0.80, 0.85]
    );
  });

  afterAll(async () => {
    // Cleanup test data
    if (app.locals.dbService) {
      await app.locals.dbService.db.query('DELETE FROM neural.pathway_activations WHERE pathway_id = $1', [testPathwayId]);
      await app.locals.dbService.db.query('DELETE FROM neural.pathways WHERE id = $1', [testPathwayId]);
      await app.locals.dbService.db.query('DELETE FROM knowledge.relationships WHERE from_entity_id = $1 OR to_entity_id = $1', [testEntityId1]);
      await app.locals.dbService.db.query('DELETE FROM knowledge.entities WHERE id = ANY($1)', [[testEntityId1, testEntityId2]]);
      await app.locals.dbService.delete('documents.documents', testDocumentId);
    }

    // Close server
    if (server) {
      await new Promise(resolve => server.close(resolve));
    }
  });

  describe('GET /api/ui/documents/:id/content', () => {
    it('should retrieve document content with default format', async () => {
      const response = await request(app)
        .get(`/api/ui/documents/${testDocumentId}/content`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('document_id', testDocumentId);
      expect(response.body.data).toHaveProperty('content');
      expect(response.body.data).toHaveProperty('statistics');
      expect(response.body.data.statistics).toHaveProperty('words');
      expect(response.body.data.statistics).toHaveProperty('reading_time_minutes');
    });

    it('should retrieve document content in markdown format', async () => {
      const response = await request(app)
        .get(`/api/ui/documents/${testDocumentId}/content`)
        .query({ format: 'markdown' })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.format).toBe('markdown');
      expect(response.body.data).toHaveProperty('content');
    });

    it('should retrieve document content in HTML format', async () => {
      const response = await request(app)
        .get(`/api/ui/documents/${testDocumentId}/content`)
        .query({ format: 'html' })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.format).toBe('html');
      expect(response.body.data.content).toContain('<p>');
    });

    it('should retrieve document content with metadata', async () => {
      const response = await request(app)
        .get(`/api/ui/documents/${testDocumentId}/content`)
        .query({ include_metadata: true })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('metadata');
      expect(response.body.data.metadata).toHaveProperty('created_at');
      expect(response.body.data.metadata).toHaveProperty('file_size');
    });

    it('should return 404 for non-existent document', async () => {
      const fakeId = uuidv4();
      const response = await request(app)
        .get(`/api/ui/documents/${fakeId}/content`)
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('DOCUMENT_NOT_FOUND');
    });

    it('should validate format parameter', async () => {
      const response = await request(app)
        .get(`/api/ui/documents/${testDocumentId}/content`)
        .query({ format: 'invalid_format' })
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/ui/documents/:id/pathways', () => {
    it('should retrieve neural pathways for document', async () => {
      const response = await request(app)
        .get(`/api/ui/documents/${testDocumentId}/pathways`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('document_id', testDocumentId);
      expect(response.body.data).toHaveProperty('pathways');
      expect(response.body.data).toHaveProperty('summary');
      expect(Array.isArray(response.body.data.pathways)).toBe(true);

      if (response.body.data.pathways.length > 0) {
        const pathway = response.body.data.pathways[0];
        expect(pathway).toHaveProperty('id');
        expect(pathway).toHaveProperty('type');
        expect(pathway).toHaveProperty('from_entity');
        expect(pathway).toHaveProperty('to_entity');
        expect(pathway).toHaveProperty('strength');
        expect(pathway.strength).toHaveProperty('original');
        expect(pathway.strength).toHaveProperty('current');
        expect(pathway.strength).toHaveProperty('decay_rate');
        expect(pathway).toHaveProperty('activation');
      }
    });

    it('should filter pathways by minimum strength', async () => {
      const response = await request(app)
        .get(`/api/ui/documents/${testDocumentId}/pathways`)
        .query({ min_strength: 0.8 })
        .expect(200);

      expect(response.body.success).toBe(true);
      response.body.data.pathways.forEach(pathway => {
        expect(pathway.strength.original).toBeGreaterThanOrEqual(0.8);
      });
    });

    it('should filter pathways by type', async () => {
      const response = await request(app)
        .get(`/api/ui/documents/${testDocumentId}/pathways`)
        .query({ pathway_type: 'semantic' })
        .expect(200);

      expect(response.body.success).toBe(true);
      response.body.data.pathways.forEach(pathway => {
        expect(pathway.type).toBe('semantic');
      });
    });

    it('should include activation history when requested', async () => {
      const response = await request(app)
        .get(`/api/ui/documents/${testDocumentId}/pathways`)
        .query({ include_history: true })
        .expect(200);

      expect(response.body.success).toBe(true);
      if (response.body.data.pathways.length > 0) {
        const pathway = response.body.data.pathways[0];
        expect(pathway).toHaveProperty('activation_history');
        expect(Array.isArray(pathway.activation_history)).toBe(true);
      }
    });

    it('should respect limit parameter', async () => {
      const response = await request(app)
        .get(`/api/ui/documents/${testDocumentId}/pathways`)
        .query({ limit: 5 })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.pathways.length).toBeLessThanOrEqual(5);
    });

    it('should return 404 for non-existent document', async () => {
      const fakeId = uuidv4();
      const response = await request(app)
        .get(`/api/ui/documents/${fakeId}/pathways`)
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('DOCUMENT_NOT_FOUND');
    });
  });

  describe('GET /api/ui/documents/:id/relationships', () => {
    it('should retrieve knowledge graph relationships for document', async () => {
      const response = await request(app)
        .get(`/api/ui/documents/${testDocumentId}/relationships`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('document_id', testDocumentId);
      expect(response.body.data).toHaveProperty('entities');
      expect(response.body.data).toHaveProperty('relationships');
      expect(response.body.data).toHaveProperty('summary');
      expect(Array.isArray(response.body.data.entities)).toBe(true);
      expect(Array.isArray(response.body.data.relationships)).toBe(true);

      if (response.body.data.entities.length > 0) {
        const entity = response.body.data.entities[0];
        expect(entity).toHaveProperty('id');
        expect(entity).toHaveProperty('name');
        expect(entity).toHaveProperty('type');
        expect(entity).toHaveProperty('confidence');
      }

      if (response.body.data.relationships.length > 0) {
        const relationship = response.body.data.relationships[0];
        expect(relationship).toHaveProperty('id');
        expect(relationship).toHaveProperty('type');
        expect(relationship).toHaveProperty('from');
        expect(relationship).toHaveProperty('to');
        expect(relationship).toHaveProperty('weight');
      }
    });

    it('should filter relationships by minimum confidence', async () => {
      const response = await request(app)
        .get(`/api/ui/documents/${testDocumentId}/relationships`)
        .query({ min_confidence: 0.9 })
        .expect(200);

      expect(response.body.success).toBe(true);
      response.body.data.entities.forEach(entity => {
        expect(entity.confidence).toBeGreaterThanOrEqual(0.9);
      });
    });

    it('should filter by entity types', async () => {
      const response = await request(app)
        .get(`/api/ui/documents/${testDocumentId}/relationships`)
        .query({ entity_types: 'concept' })
        .expect(200);

      expect(response.body.success).toBe(true);
      response.body.data.entities.forEach(entity => {
        expect(entity.type).toBe('concept');
      });
    });

    it('should filter by relationship types', async () => {
      const response = await request(app)
        .get(`/api/ui/documents/${testDocumentId}/relationships`)
        .query({ relationship_types: 'relates_to' })
        .expect(200);

      expect(response.body.success).toBe(true);
      response.body.data.relationships.forEach(rel => {
        expect(rel.type).toBe('relates_to');
      });
    });

    it('should exclude properties when requested', async () => {
      const response = await request(app)
        .get(`/api/ui/documents/${testDocumentId}/relationships`)
        .query({ include_properties: false })
        .expect(200);

      expect(response.body.success).toBe(true);
      if (response.body.data.entities.length > 0) {
        expect(response.body.data.entities[0]).not.toHaveProperty('properties');
      }
    });

    it('should return summary statistics', async () => {
      const response = await request(app)
        .get(`/api/ui/documents/${testDocumentId}/relationships`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.summary).toHaveProperty('total_entities');
      expect(response.body.data.summary).toHaveProperty('total_relationships');
      expect(response.body.data.summary).toHaveProperty('entity_types');
      expect(response.body.data.summary).toHaveProperty('relationship_types');
      expect(response.body.data.summary).toHaveProperty('avg_confidence');
      expect(response.body.data.summary).toHaveProperty('avg_relationship_weight');
    });

    it('should return 404 for non-existent document', async () => {
      const fakeId = uuidv4();
      const response = await request(app)
        .get(`/api/ui/documents/${fakeId}/relationships`)
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('DOCUMENT_NOT_FOUND');
    });

    it('should handle document with no knowledge graph data', async () => {
      // Create document without entities
      const dbService = app.locals.dbService;
      const emptyDoc = await dbService.create('documents.documents', {
        title: 'Empty Document',
        content: 'Simple text',
        content_type: 'text/plain',
        file_size: 11,
        checksum: 'empty-checksum',
        status: 'uploaded',
        processing_status: 'completed'
      });

      const response = await request(app)
        .get(`/api/ui/documents/${emptyDoc.id}/relationships`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.entities).toEqual([]);
      expect(response.body.data.relationships).toEqual([]);
      expect(response.body.data.summary.total_entities).toBe(0);
      expect(response.body.data.summary.total_relationships).toBe(0);

      // Cleanup
      await dbService.delete('documents.documents', emptyDoc.id);
    });
  });

  describe('Edge Cases and Error Handling', () => {
    it('should validate UUID format for document ID', async () => {
      const response = await request(app)
        .get('/api/ui/documents/invalid-uuid/content')
        .expect(400);

      expect(response.body.success).toBe(false);
    });

    it('should handle query parameter validation', async () => {
      const response = await request(app)
        .get(`/api/ui/documents/${testDocumentId}/pathways`)
        .query({ min_strength: 2.5 }) // Invalid: must be 0-1
        .expect(400);

      expect(response.body.success).toBe(false);
    });

    it('should handle database errors gracefully', async () => {
      // Close database connection temporarily
      const originalQuery = app.locals.dbService.db.query;
      app.locals.dbService.db.query = jest.fn().mockRejectedValue(new Error('Database error'));

      const response = await request(app)
        .get(`/api/ui/documents/${testDocumentId}/content`)
        .expect(500);

      expect(response.body.success).toBe(false);

      // Restore original query method
      app.locals.dbService.db.query = originalQuery;
    });
  });
});
