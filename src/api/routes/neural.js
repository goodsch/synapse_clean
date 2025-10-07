/**
 * Neural Pipeline Routes
 * Handles text processing through neural pipeline and status tracking
 */

const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { validateRequest } = require('../middleware/validation');

// In-memory processing status cache (consider Redis for production)
const processingCache = new Map();

/**
 * POST /api/neural/pipeline/process
 * Process text through neural pipeline
 */
router.post('/pipeline/process', validateRequest({
  body: {
    text: { type: 'string', required: true, minLength: 1, maxLength: 100000 },
    documentId: { type: 'string', required: false },
    options: {
      type: 'object',
      required: false,
      properties: {
        extractEntities: { type: 'boolean', default: true },
        extractRelationships: { type: 'boolean', default: true },
        generateVectors: { type: 'boolean', default: true },
        decayEnabled: { type: 'boolean', default: true },
      },
    },
  },
}), async (req, res, next) => {
  try {
    const { text, documentId, options = {} } = req.body;
    const processingId = uuidv4();

    // Default options
    const processOptions = {
      extractEntities: options.extractEntities !== false,
      extractRelationships: options.extractRelationships !== false,
      generateVectors: options.generateVectors !== false,
      decayEnabled: options.decayEnabled !== false,
    };

    // Initialize processing status
    const status = {
      id: processingId,
      documentId: documentId || uuidv4(),
      status: 'processing',
      progress: 0,
      stages: {
        parsing: 'pending',
        entityExtraction: 'pending',
        relationshipExtraction: 'pending',
        vectorGeneration: 'pending',
        graphStorage: 'pending',
      },
      startedAt: new Date().toISOString(),
      text: text.substring(0, 100) + '...',
    };

    processingCache.set(processingId, status);

    // Emit WebSocket event
    req.io.emit('processing:started', { processingId, documentId: status.documentId });

    // Start async processing (don't await)
    processTextAsync(processingId, text, status.documentId, processOptions, req.db, req.io)
      .catch(error => {
        console.error('Processing error:', error);
        const errorStatus = processingCache.get(processingId);
        if (errorStatus) {
          errorStatus.status = 'failed';
          errorStatus.error = error.message;
          errorStatus.completedAt = new Date().toISOString();
          processingCache.set(processingId, errorStatus);
          req.io.emit('processing:failed', { processingId, error: error.message });
        }
      });

    res.status(202).json({
      success: true,
      processingId,
      documentId: status.documentId,
      message: 'Text processing started',
      statusUrl: `/api/neural/pipeline/status/${processingId}`,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/neural/pipeline/status/:id
 * Get processing status
 */
router.get('/pipeline/status/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const status = processingCache.get(id);

    if (!status) {
      return res.status(404).json({
        error: 'Not Found',
        message: `Processing ID ${id} not found`,
      });
    }

    res.json({
      success: true,
      data: status,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/neural/pipeline/history
 * Get recent processing history
 */
router.get('/pipeline/history', async (req, res, next) => {
  try {
    const { limit = 50, status: statusFilter } = req.query;

    let history = Array.from(processingCache.values());

    // Filter by status if provided
    if (statusFilter) {
      history = history.filter(item => item.status === statusFilter);
    }

    // Sort by startedAt descending
    history.sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt));

    // Limit results
    history = history.slice(0, parseInt(limit));

    res.json({
      success: true,
      data: history,
      count: history.length,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Async text processing function
 */
async function processTextAsync(processingId, text, documentId, options, db, io) {
  const updateStatus = (updates) => {
    const status = processingCache.get(processingId);
    if (status) {
      Object.assign(status, updates);
      processingCache.set(processingId, status);
      io.emit('processing:update', { processingId, updates });
    }
  };

  try {
    // Stage 1: Parsing
    updateStatus({ stages: { ...processingCache.get(processingId).stages, parsing: 'processing' }, progress: 10 });
    await new Promise(resolve => setTimeout(resolve, 100)); // Simulate processing

    // Store document in PostgreSQL
    await db.postgres.query(
      `INSERT INTO documents (id, content, created_at, updated_at)
       VALUES ($1, $2, NOW(), NOW())
       ON CONFLICT (id) DO UPDATE SET content = $2, updated_at = NOW()`,
      [documentId, text]
    );

    updateStatus({ stages: { ...processingCache.get(processingId).stages, parsing: 'completed' }, progress: 20 });

    // Stage 2: Entity Extraction
    if (options.extractEntities) {
      updateStatus({ stages: { ...processingCache.get(processingId).stages, entityExtraction: 'processing' }, progress: 35 });

      // Extract entities (simplified - integrate with actual NLP service)
      const entities = extractEntitiesSimple(text);

      // Store entities in Neo4j
      for (const entity of entities) {
        await db.neo4j.write(
          `MERGE (e:Entity {text: $text, type: $type})
           ON CREATE SET e.documentId = $documentId, e.createdAt = datetime()
           MERGE (d:Document {id: $documentId})
           MERGE (d)-[:CONTAINS]->(e)
           RETURN e`,
          { text: entity.text, type: entity.type, documentId }
        );
      }

      updateStatus({
        stages: { ...processingCache.get(processingId).stages, entityExtraction: 'completed' },
        progress: 50,
        entities: entities.length,
      });
    }

    // Stage 3: Relationship Extraction
    if (options.extractRelationships) {
      updateStatus({ stages: { ...processingCache.get(processingId).stages, relationshipExtraction: 'processing' }, progress: 65 });

      // Extract relationships (simplified)
      const relationships = extractRelationshipsSimple(text);

      // Store relationships in Neo4j
      for (const rel of relationships) {
        await db.neo4j.write(
          `MATCH (source:Entity {text: $source})
           MATCH (target:Entity {text: $target})
           MERGE (source)-[r:${rel.type}]->(target)
           ON CREATE SET r.confidence = $confidence, r.createdAt = datetime()
           RETURN r`,
          { source: rel.source, target: rel.target, confidence: rel.confidence }
        );
      }

      updateStatus({
        stages: { ...processingCache.get(processingId).stages, relationshipExtraction: 'completed' },
        progress: 75,
        relationships: relationships.length,
      });
    }

    // Stage 4: Vector Generation
    if (options.generateVectors) {
      updateStatus({ stages: { ...processingCache.get(processingId).stages, vectorGeneration: 'processing' }, progress: 85 });

      // Generate embeddings (integrate with actual embedding service)
      const vector = generateEmbeddingSimple(text);

      // Store in Qdrant
      await db.qdrant.upsert('documents', {
        points: [{
          id: documentId,
          vector,
          payload: {
            text: text.substring(0, 1000),
            createdAt: new Date().toISOString(),
          },
        }],
      });

      updateStatus({ stages: { ...processingCache.get(processingId).stages, vectorGeneration: 'completed' }, progress: 95 });
    }

    // Stage 5: Graph Storage Complete
    updateStatus({
      stages: { ...processingCache.get(processingId).stages, graphStorage: 'completed' },
      status: 'completed',
      progress: 100,
      completedAt: new Date().toISOString(),
    });

    io.emit('processing:completed', { processingId, documentId });

  } catch (error) {
    updateStatus({
      status: 'failed',
      error: error.message,
      completedAt: new Date().toISOString(),
    });
    throw error;
  }
}

/**
 * Simple entity extraction (placeholder - integrate with NLP service)
 */
function extractEntitiesSimple(text) {
  const entities = [];
  const words = text.split(/\s+/);

  // Extract capitalized words as potential entities
  for (const word of words) {
    if (word.length > 3 && /^[A-Z]/.test(word)) {
      entities.push({
        text: word,
        type: 'UNKNOWN',
        confidence: 0.8,
      });
    }
  }

  return entities.slice(0, 20); // Limit to 20 entities
}

/**
 * Simple relationship extraction (placeholder)
 */
function extractRelationshipsSimple(text) {
  // Very basic relationship extraction
  return [];
}

/**
 * Simple embedding generation (placeholder - integrate with actual service)
 */
function generateEmbeddingSimple(text) {
  // Generate a random 384-dim vector (placeholder)
  return Array.from({ length: 384 }, () => Math.random());
}

module.exports = router;