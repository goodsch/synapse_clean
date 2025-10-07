/**
 * Knowledge Graph Routes
 * Handles knowledge graph queries and entity relationships
 */

const express = require('express');
const router = express.Router();

/**
 * GET /api/knowledge/graph/:documentId
 * Get knowledge graph for a specific document
 */
router.get('/graph/:documentId', async (req, res, next) => {
  try {
    const { documentId } = req.params;
    const { depth = 2, limit = 100 } = req.query;

    // Query Neo4j for document graph
    const graphData = await req.db.neo4j.read(
      `MATCH (d:Document {id: $documentId})
       OPTIONAL MATCH (d)-[:CONTAINS]->(e:Entity)
       OPTIONAL MATCH (e)-[r]-(related:Entity)
       WHERE r IS NOT NULL
       WITH d, e, collect(DISTINCT {
         source: e.text,
         target: related.text,
         type: type(r),
         properties: properties(r)
       }) as relationships
       RETURN d.id as documentId,
              collect(DISTINCT {
                id: id(e),
                text: e.text,
                type: e.type,
                properties: properties(e)
              }) as entities,
              relationships
       LIMIT $limit`,
      { documentId, depth: parseInt(depth), limit: parseInt(limit) }
    );

    if (!graphData || graphData.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: `Knowledge graph for document ${documentId} not found`,
      });
    }

    // Transform to graph format
    const result = graphData[0];
    const nodes = result.entities.map(e => ({
      id: e.id.toString(),
      label: e.text,
      type: e.type || 'Entity',
      properties: e.properties,
    }));

    const edges = result.relationships.filter(r => r.source && r.target).map((r, idx) => ({
      id: `rel-${idx}`,
      source: nodes.find(n => n.label === r.source)?.id,
      target: nodes.find(n => n.label === r.target)?.id,
      type: r.type,
      properties: r.properties,
    })).filter(e => e.source && e.target);

    res.json({
      success: true,
      data: {
        documentId: result.documentId,
        nodes,
        edges,
        stats: {
          nodeCount: nodes.length,
          edgeCount: edges.length,
        },
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/knowledge/relationships
 * Get entity relationships with filtering
 */
router.get('/relationships', async (req, res, next) => {
  try {
    const {
      entityId,
      entityText,
      relationshipType,
      limit = 50,
      offset = 0,
    } = req.query;

    let cypher = '';
    let params = { limit: parseInt(limit), offset: parseInt(offset) };

    if (entityId) {
      cypher = `
        MATCH (e:Entity)
        WHERE id(e) = $entityId
        MATCH (e)-[r]-(related:Entity)
        RETURN e, r, related
        ORDER BY r.confidence DESC
        SKIP $offset
        LIMIT $limit
      `;
      params.entityId = parseInt(entityId);
    } else if (entityText) {
      cypher = `
        MATCH (e:Entity {text: $entityText})
        MATCH (e)-[r]-(related:Entity)
        ${relationshipType ? 'WHERE type(r) = $relationshipType' : ''}
        RETURN e, r, related
        ORDER BY r.confidence DESC
        SKIP $offset
        LIMIT $limit
      `;
      params.entityText = entityText;
      if (relationshipType) {
        params.relationshipType = relationshipType;
      }
    } else {
      cypher = `
        MATCH (e:Entity)-[r]-(related:Entity)
        ${relationshipType ? 'WHERE type(r) = $relationshipType' : ''}
        RETURN e, r, related
        ORDER BY r.confidence DESC
        SKIP $offset
        LIMIT $limit
      `;
      if (relationshipType) {
        params.relationshipType = relationshipType;
      }
    }

    const results = await req.db.neo4j.read(cypher, params);

    const relationships = results.map((record, idx) => {
      const e = record.e;
      const r = record.r;
      const related = record.related;

      return {
        id: `rel-${idx}`,
        source: {
          id: e.identity?.toString() || e.id?.toString(),
          text: e.properties?.text || e.text,
          type: e.properties?.type || e.type,
        },
        target: {
          id: related.identity?.toString() || related.id?.toString(),
          text: related.properties?.text || related.text,
          type: related.properties?.type || related.type,
        },
        relationship: {
          type: r.type,
          confidence: r.properties?.confidence || r.confidence,
          properties: r.properties,
        },
      };
    });

    res.json({
      success: true,
      data: relationships,
      count: relationships.length,
      pagination: {
        limit: parseInt(limit),
        offset: parseInt(offset),
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/knowledge/entities
 * Search and list entities
 */
router.get('/entities', async (req, res, next) => {
  try {
    const {
      search,
      type,
      documentId,
      limit = 50,
      offset = 0,
    } = req.query;

    let cypher = 'MATCH (e:Entity)';
    const conditions = [];
    const params = { limit: parseInt(limit), offset: parseInt(offset) };

    if (search) {
      conditions.push('e.text CONTAINS $search');
      params.search = search;
    }

    if (type) {
      conditions.push('e.type = $type');
      params.type = type;
    }

    if (documentId) {
      cypher += '\nMATCH (d:Document {id: $documentId})-[:CONTAINS]->(e)';
      params.documentId = documentId;
    }

    if (conditions.length > 0) {
      cypher += '\nWHERE ' + conditions.join(' AND ');
    }

    cypher += `
      RETURN e, id(e) as entityId
      ORDER BY e.text
      SKIP $offset
      LIMIT $limit
    `;

    const results = await req.db.neo4j.read(cypher, params);

    const entities = results.map(record => ({
      id: record.entityId.toString(),
      text: record.e.text,
      type: record.e.type,
      properties: record.e.properties || {},
      documentId: record.e.documentId,
    }));

    res.json({
      success: true,
      data: entities,
      count: entities.length,
      pagination: {
        limit: parseInt(limit),
        offset: parseInt(offset),
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/knowledge/stats
 * Get knowledge graph statistics
 */
router.get('/stats', async (req, res, next) => {
  try {
    const stats = await req.db.neo4j.read(`
      MATCH (e:Entity)
      WITH count(e) as entityCount
      MATCH ()-[r]->()
      WITH entityCount, count(r) as relationshipCount
      MATCH (d:Document)
      WITH entityCount, relationshipCount, count(d) as documentCount
      RETURN entityCount, relationshipCount, documentCount
    `);

    const result = stats[0] || { entityCount: 0, relationshipCount: 0, documentCount: 0 };

    res.json({
      success: true,
      data: {
        entities: parseInt(result.entityCount) || 0,
        relationships: parseInt(result.relationshipCount) || 0,
        documents: parseInt(result.documentCount) || 0,
      },
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;