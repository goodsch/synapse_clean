/**
 * Knowledge Graph API Routes
 * Handles graph data (nodes, edges, relationships)
 */

const express = require('express');
const { pagination, validate, validationRules } = require('../middleware');
const { query, body, param } = require('express-validator');

const router = express.Router();

/**
 * @route GET /api/ui/knowledge-graph
 * @desc Get knowledge graph data with nodes and edges
 */
router.get('/',
  validate([
    query('limit').optional().isInt({ min: 1, max: 5000 }).withMessage('Limit must be between 1 and 5000'),
    query('entity_types').optional().isString().withMessage('Entity types must be a comma-separated string'),
    query('relationship_types').optional().isString().withMessage('Relationship types must be a comma-separated string'),
    query('min_confidence').optional().isFloat({ min: 0, max: 1 }).withMessage('Confidence must be between 0 and 1'),
    query('center_node').optional().isUUID().withMessage('Center node must be a valid UUID'),
    query('depth').optional().isInt({ min: 1, max: 3 }).withMessage('Depth must be between 1 and 3')
  ]),
  async (req, res, next) => {
    try {
      const {
        limit = 1000,
        entity_types,
        relationship_types,
        min_confidence = 0.3,
        center_node,
        depth = 2
      } = req.query;

      const filters = {
        limit: parseInt(limit),
        entity_types: entity_types ? entity_types.split(',').map(t => t.trim()) : null,
        relationship_types: relationship_types ? relationship_types.split(',').map(t => t.trim()) : null,
        min_confidence: parseFloat(min_confidence),
        center_node,
        depth: parseInt(depth)
      };

      const dbService = req.app.locals.dbService;
      const graphData = await dbService.getKnowledgeGraphData(filters);

      // Add graph metrics
      const metrics = await dbService.db.query(`
        SELECT 
          COUNT(DISTINCT e.id) as total_entities,
          COUNT(DISTINCT r.id) as total_relationships,
          COUNT(DISTINCT e.type) as entity_types_count,
          COUNT(DISTINCT r.relationship_type) as relationship_types_count,
          AVG(e.confidence) as avg_entity_confidence,
          AVG(r.weight) as avg_relationship_weight
        FROM knowledge.entities e
        FULL OUTER JOIN knowledge.relationships r ON (e.id = r.from_entity_id OR e.id = r.to_entity_id)
      `);

      const enhancedGraphData = {
        ...graphData,
        metadata: {
          ...graphData.metadata,
          database_stats: metrics.rows[0],
          filters_applied: filters
        }
      };

      res.success(enhancedGraphData, 'Knowledge graph data retrieved successfully');
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route GET /api/ui/knowledge-graph/entity/:id
 * @desc Get detailed information about a specific entity
 */
router.get('/entity/:id',
  validate([validationRules.uuid]),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const dbService = req.app.locals.dbService;

      // Get entity details
      const entity = await dbService.findById('knowledge.entities', id);
      if (!entity) {
        return res.error('ENTITY_NOT_FOUND', 'Entity not found', 404);
      }

      // Get related relationships
      const relationships = await dbService.db.query(`
        SELECT 
          r.*,
          CASE 
            WHEN r.from_entity_id = $1 THEN 'outgoing'
            ELSE 'incoming'
          END as direction,
          CASE 
            WHEN r.from_entity_id = $1 THEN e2.name
            ELSE e1.name
          END as related_entity_name,
          CASE 
            WHEN r.from_entity_id = $1 THEN e2.type
            ELSE e1.type
          END as related_entity_type,
          CASE 
            WHEN r.from_entity_id = $1 THEN r.to_entity_id
            ELSE r.from_entity_id
          END as related_entity_id
        FROM knowledge.relationships r
        JOIN knowledge.entities e1 ON r.from_entity_id = e1.id
        JOIN knowledge.entities e2 ON r.to_entity_id = e2.id
        WHERE r.from_entity_id = $1 OR r.to_entity_id = $1
        ORDER BY r.weight DESC
      `, [id]);

      // Get connected documents
      const documents = await dbService.db.query(`
        SELECT DISTINCT d.id, d.title, d.content_type, d.created_at
        FROM documents.documents d
        JOIN documents.overlays ov ON d.id = ov.document_id
        WHERE ov.properties->>'entity_id' = $1
        ORDER BY d.created_at DESC
        LIMIT 20
      `, [id]);

      const entityDetails = {
        entity,
        relationships: relationships.rows,
        connected_documents: documents.rows,
        statistics: {
          total_relationships: relationships.rows.length,
          incoming_relationships: relationships.rows.filter(r => r.direction === 'incoming').length,
          outgoing_relationships: relationships.rows.filter(r => r.direction === 'outgoing').length,
          connected_documents_count: documents.rows.length
        }
      };

      res.success(entityDetails, 'Entity details retrieved successfully');
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route GET /api/ui/knowledge-graph/relationship/:id
 * @desc Get detailed information about a specific relationship
 */
router.get('/relationship/:id',
  validate([validationRules.uuid]),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const dbService = req.app.locals.dbService;

      const relationship = await dbService.db.query(`
        SELECT 
          r.*,
          e1.name as source_name,
          e1.type as source_type,
          e1.confidence as source_confidence,
          e2.name as target_name,
          e2.type as target_type,
          e2.confidence as target_confidence
        FROM knowledge.relationships r
        JOIN knowledge.entities e1 ON r.from_entity_id = e1.id
        JOIN knowledge.entities e2 ON r.to_entity_id = e2.id
        WHERE r.id = $1
      `, [id]);

      if (relationship.rows.length === 0) {
        return res.error('RELATIONSHIP_NOT_FOUND', 'Relationship not found', 404);
      }

      // Get supporting evidence (documents where this relationship appears)
      const evidence = await dbService.db.query(`
        SELECT DISTINCT 
          d.id,
          d.title,
          d.content_type,
          ov1.span_start as source_span_start,
          ov1.span_end as source_span_end,
          ov2.span_start as target_span_start,
          ov2.span_end as target_span_end
        FROM documents.documents d
        JOIN documents.overlays ov1 ON d.id = ov1.document_id
        JOIN documents.overlays ov2 ON d.id = ov2.document_id
        WHERE ov1.properties->>'entity_id' = $1
          AND ov2.properties->>'entity_id' = $2
          AND ov1.overlay_type = 'entity'
          AND ov2.overlay_type = 'entity'
        LIMIT 10
      `, [relationship.rows[0].from_entity_id, relationship.rows[0].to_entity_id]);

      const relationshipDetails = {
        relationship: relationship.rows[0],
        evidence: evidence.rows,
        statistics: {
          evidence_count: evidence.rows.length
        }
      };

      res.success(relationshipDetails, 'Relationship details retrieved successfully');
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route POST /api/ui/knowledge-graph/entity
 * @desc Create a new entity
 */
router.post('/entity',
  validate([
    ...validationRules.entity,
    body('properties').optional().isObject().withMessage('Properties must be an object')
  ]),
  async (req, res, next) => {
    try {
      const { name, type, confidence = 1.0, properties = {} } = req.body;
      const dbService = req.app.locals.dbService;

      const newEntity = await dbService.create('knowledge.entities', {
        name,
        type,
        confidence,
        properties: JSON.stringify(properties)
      });

      // Emit WebSocket event
      if (req.app.locals.io) {
        req.app.locals.io.emit('entity_update', {
          action: 'created',
          entity: newEntity
        });
      }

      res.success(newEntity, 'Entity created successfully');
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route POST /api/ui/knowledge-graph/relationship
 * @desc Create a new relationship between entities
 */
router.post('/relationship',
  validate([
    ...validationRules.relationship,
    body('properties').optional().isObject().withMessage('Properties must be an object')
  ]),
  async (req, res, next) => {
    try {
      const {
        source_entity_id,
        target_entity_id,
        type,
        weight = 1.0,
        properties = {}
      } = req.body;

      const dbService = req.app.locals.dbService;

      // Verify entities exist
      const sourceEntity = await dbService.findById('knowledge.entities', source_entity_id);
      const targetEntity = await dbService.findById('knowledge.entities', target_entity_id);

      if (!sourceEntity || !targetEntity) {
        return res.error('ENTITY_NOT_FOUND', 'One or both entities not found', 404);
      }

      const newRelationship = await dbService.create('knowledge.relationships', {
        from_entity_id: source_entity_id,
        to_entity_id: target_entity_id,
        relationship_type: type,
        weight,
        properties: JSON.stringify(properties)
      });

      // Emit WebSocket event
      if (req.app.locals.io) {
        req.app.locals.io.emit('relationship_change', {
          action: 'created',
          relationship: newRelationship
        });
      }

      res.success(newRelationship, 'Relationship created successfully');
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route PUT /api/ui/knowledge-graph/entity/:id
 * @desc Update an existing entity
 */
router.put('/entity/:id',
  validate([
    validationRules.uuid,
    body('name').optional().isLength({ max: 500 }).withMessage('Name must be less than 500 characters'),
    body('type').optional().isLength({ max: 100 }).withMessage('Type must be less than 100 characters'),
    body('confidence').optional().isFloat({ min: 0, max: 1 }).withMessage('Confidence must be between 0 and 1'),
    body('properties').optional().isObject().withMessage('Properties must be an object')
  ]),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const updates = req.body;
      const dbService = req.app.locals.dbService;

      if (updates.properties) {
        updates.properties = JSON.stringify(updates.properties);
      }

      const updatedEntity = await dbService.update('knowledge.entities', id, updates);

      if (!updatedEntity) {
        return res.error('ENTITY_NOT_FOUND', 'Entity not found', 404);
      }

      // Emit WebSocket event
      if (req.app.locals.io) {
        req.app.locals.io.emit('entity_update', {
          action: 'updated',
          entity: updatedEntity,
          changes: updates
        });
      }

      res.success(updatedEntity, 'Entity updated successfully');
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route DELETE /api/ui/knowledge-graph/entity/:id
 * @desc Delete an entity and its relationships
 */
router.delete('/entity/:id',
  validate([validationRules.uuid]),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const dbService = req.app.locals.dbService;

      // Check if entity exists
      const entity = await dbService.findById('knowledge.entities', id);
      if (!entity) {
        return res.error('ENTITY_NOT_FOUND', 'Entity not found', 404);
      }

      // Delete relationships first (CASCADE should handle this, but being explicit)
      await dbService.db.query(
        'DELETE FROM knowledge.relationships WHERE from_entity_id = $1 OR to_entity_id = $1',
        [id]
      );

      // Delete the entity
      const deletedEntity = await dbService.delete('knowledge.entities', id);

      // Emit WebSocket event
      if (req.app.locals.io) {
        req.app.locals.io.emit('entity_update', {
          action: 'deleted',
          entity_id: id,
          entity: deletedEntity
        });
      }

      res.success({ id }, 'Entity and related relationships deleted successfully');
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route GET /api/ui/knowledge-graph/search
 * @desc Search entities and relationships
 */
router.get('/search',
  validate([
    query('q').notEmpty().withMessage('Search query is required'),
    query('type').optional().isIn(['entity', 'relationship', 'both']).withMessage('Type must be entity, relationship, or both'),
    query('entity_types').optional().isString(),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100')
  ]),
  async (req, res, next) => {
    try {
      const { q, type = 'both', entity_types, limit = 20 } = req.query;
      const dbService = req.app.locals.dbService;

      let results = { entities: [], relationships: [] };

      // Search entities
      if (type === 'entity' || type === 'both') {
        let entityQuery = `
          SELECT *, 
                 ts_rank(to_tsvector('english', name || ' ' || COALESCE(description, '')), plainto_tsquery('english', $1)) as rank
          FROM knowledge.entities
          WHERE to_tsvector('english', name || ' ' || COALESCE(description, '')) @@ plainto_tsquery('english', $1)
        `;
        const entityParams = [q];

        if (entity_types) {
          entityQuery += ` AND type = ANY($${entityParams.length + 1})`;
          entityParams.push(entity_types.split(',').map(t => t.trim()));
        }

        entityQuery += ` ORDER BY rank DESC, confidence DESC LIMIT $${entityParams.length + 1}`;
        entityParams.push(limit);

        const entityResults = await dbService.db.query(entityQuery, entityParams);
        results.entities = entityResults.rows;
      }

      // Search relationships
      if (type === 'relationship' || type === 'both') {
        const relationshipQuery = `
          SELECT r.*,
                 e1.name as source_name,
                 e1.type as source_type,
                 e2.name as target_name,
                 e2.type as target_type,
                 ts_rank(to_tsvector('english', r.relationship_type), plainto_tsquery('english', $1)) as rank
          FROM knowledge.relationships r
          JOIN knowledge.entities e1 ON r.from_entity_id = e1.id
          JOIN knowledge.entities e2 ON r.to_entity_id = e2.id
          WHERE to_tsvector('english', r.relationship_type) @@ plainto_tsquery('english', $1)
             OR to_tsvector('english', e1.name || ' ' || e2.name) @@ plainto_tsquery('english', $1)
          ORDER BY rank DESC, r.weight DESC
          LIMIT $2
        `;

        const relationshipResults = await dbService.db.query(relationshipQuery, [q, limit]);
        results.relationships = relationshipResults.rows;
      }

      const searchResults = {
        query: q,
        results,
        total_results: results.entities.length + results.relationships.length
      };

      res.success(searchResults, 'Search completed successfully');
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route GET /api/ui/knowledge-graph/types
 * @desc Get available entity and relationship types
 */
router.get('/types', async (req, res, next) => {
  try {
    const dbService = req.app.locals.dbService;

    const entityTypes = await dbService.db.query(`
      SELECT 
        type,
        COUNT(*) as count,
        AVG(confidence) as avg_confidence
      FROM knowledge.entities
      GROUP BY type
      ORDER BY count DESC
    `);

    const relationshipTypes = await dbService.db.query(`
      SELECT 
        relationship_type as type,
        COUNT(*) as count,
        AVG(weight) as avg_weight
      FROM knowledge.relationships
      GROUP BY relationship_type
      ORDER BY count DESC
    `);

    const types = {
      entity_types: entityTypes.rows,
      relationship_types: relationshipTypes.rows
    };

    res.success(types, 'Knowledge graph types retrieved successfully');
  } catch (error) {
    next(error);
  }
});

module.exports = router;