/**
 * Memory Decay Routes
 * Handles memory decay tracking and status
 */

const express = require('express');
const router = express.Router();

/**
 * GET /api/memory/decay
 * Get decay status for entities and relationships
 */
router.get('/decay', async (req, res, next) => {
  try {
    const { documentId, entityId, limit = 50 } = req.query;

    // Build query based on filters
    let cypher = `
      MATCH (e:Entity)
      WHERE exists(e.lastAccessed)
    `;

    const params = { limit: parseInt(limit) };

    if (documentId) {
      cypher += ' AND e.documentId = $documentId';
      params.documentId = documentId;
    }

    if (entityId) {
      cypher += ' AND id(e) = $entityId';
      params.entityId = parseInt(entityId);
    }

    cypher += `
      WITH e,
           duration.between(datetime(e.lastAccessed), datetime()).days as daysSinceAccess,
           coalesce(e.accessCount, 1) as accessCount
      WITH e, daysSinceAccess, accessCount,
           1.0 / (1.0 + exp(0.1 * (daysSinceAccess - 30.0))) as strength
      RETURN id(e) as entityId,
             e.text as text,
             e.type as type,
             e.documentId as documentId,
             e.lastAccessed as lastAccessed,
             accessCount,
             daysSinceAccess,
             strength,
             CASE
               WHEN strength > 0.7 THEN 'strong'
               WHEN strength > 0.4 THEN 'medium'
               ELSE 'weak'
             END as decayStatus
      ORDER BY strength DESC
      LIMIT $limit
    `;

    const results = await req.db.neo4j.read(cypher, params);

    const decayData = results.map(record => ({
      entityId: record.entityId.toString(),
      text: record.text,
      type: record.type,
      documentId: record.documentId,
      lastAccessed: record.lastAccessed,
      accessCount: parseInt(record.accessCount) || 0,
      daysSinceAccess: parseInt(record.daysSinceAccess) || 0,
      strength: parseFloat(record.strength) || 0,
      decayStatus: record.decayStatus,
    }));

    // Calculate summary statistics
    const summary = {
      total: decayData.length,
      strong: decayData.filter(d => d.decayStatus === 'strong').length,
      medium: decayData.filter(d => d.decayStatus === 'medium').length,
      weak: decayData.filter(d => d.decayStatus === 'weak').length,
      averageStrength: decayData.reduce((sum, d) => sum + d.strength, 0) / (decayData.length || 1),
    };

    res.json({
      success: true,
      data: decayData,
      summary,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/memory/access
 * Record entity access to update decay
 */
router.post('/access', async (req, res, next) => {
  try {
    const { entityId, entityText } = req.body;

    if (!entityId && !entityText) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Either entityId or entityText must be provided',
      });
    }

    let cypher = '';
    let params = {};

    if (entityId) {
      cypher = `
        MATCH (e:Entity)
        WHERE id(e) = $entityId
        SET e.lastAccessed = datetime(),
            e.accessCount = coalesce(e.accessCount, 0) + 1
        RETURN e, id(e) as entityId
      `;
      params.entityId = parseInt(entityId);
    } else {
      cypher = `
        MATCH (e:Entity {text: $entityText})
        SET e.lastAccessed = datetime(),
            e.accessCount = coalesce(e.accessCount, 0) + 1
        RETURN e, id(e) as entityId
      `;
      params.entityText = entityText;
    }

    const results = await req.db.neo4j.write(cypher, params);

    if (!results || results.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Entity not found',
      });
    }

    const entity = results[0];

    res.json({
      success: true,
      message: 'Entity access recorded',
      data: {
        entityId: entity.entityId.toString(),
        text: entity.e.text,
        lastAccessed: entity.e.lastAccessed,
        accessCount: entity.e.accessCount,
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/memory/decay/timeline
 * Get decay timeline for visualization
 */
router.get('/decay/timeline', async (req, res, next) => {
  try {
    const { documentId, days = 90 } = req.query;

    let cypher = `
      MATCH (e:Entity)
      WHERE exists(e.lastAccessed)
    `;

    const params = { days: parseInt(days) };

    if (documentId) {
      cypher += ' AND e.documentId = $documentId';
      params.documentId = documentId;
    }

    cypher += `
      WITH e,
           duration.between(datetime(e.lastAccessed), datetime()).days as daysSinceAccess
      WHERE daysSinceAccess <= $days
      WITH daysSinceAccess,
           count(*) as entityCount,
           avg(1.0 / (1.0 + exp(0.1 * (daysSinceAccess - 30.0)))) as avgStrength
      RETURN daysSinceAccess, entityCount, avgStrength
      ORDER BY daysSinceAccess
    `;

    const results = await req.db.neo4j.read(cypher, params);

    const timeline = results.map(record => ({
      daysAgo: parseInt(record.daysSinceAccess) || 0,
      entityCount: parseInt(record.entityCount) || 0,
      averageStrength: parseFloat(record.avgStrength) || 0,
    }));

    res.json({
      success: true,
      data: timeline,
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;