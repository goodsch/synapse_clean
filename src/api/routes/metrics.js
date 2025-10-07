/**
 * System Metrics Routes
 * Handles system performance and health metrics
 */

const express = require('express');
const router = express.Router();
const os = require('os');

/**
 * GET /api/metrics
 * Get comprehensive system metrics
 */
router.get('/', async (req, res, next) => {
  try {
    // System metrics
    const systemMetrics = {
      uptime: process.uptime(),
      memory: {
        used: process.memoryUsage().heapUsed,
        total: process.memoryUsage().heapTotal,
        external: process.memoryUsage().external,
        percentage: (process.memoryUsage().heapUsed / process.memoryUsage().heapTotal) * 100,
      },
      cpu: {
        usage: process.cpuUsage(),
        loadAverage: os.loadavg(),
        cores: os.cpus().length,
      },
    };

    // Database metrics
    const postgresStats = req.db.postgres.getStats();
    const neo4jStats = req.db.neo4j.getStats();
    const redisStats = req.db.redis.getStats();
    const qdrantStats = req.db.qdrant.getStats();

    // Knowledge graph stats
    let graphStats = { entities: 0, relationships: 0, documents: 0 };
    try {
      const stats = await req.db.neo4j.read(`
        MATCH (e:Entity)
        WITH count(e) as entityCount
        MATCH ()-[r]->()
        WITH entityCount, count(r) as relationshipCount
        MATCH (d:Document)
        RETURN entityCount, relationshipCount, count(d) as documentCount
      `);
      if (stats && stats.length > 0) {
        graphStats = {
          entities: parseInt(stats[0].entityCount) || 0,
          relationships: parseInt(stats[0].relationshipCount) || 0,
          documents: parseInt(stats[0].documentCount) || 0,
        };
      }
    } catch (error) {
      console.error('Failed to get graph stats:', error);
    }

    // Processing metrics (from cache)
    const processingMetrics = {
      total: 0,
      completed: 0,
      failed: 0,
      processing: 0,
    };

    res.json({
      success: true,
      timestamp: new Date().toISOString(),
      data: {
        system: systemMetrics,
        databases: {
          postgres: postgresStats,
          neo4j: neo4jStats,
          redis: redisStats,
          qdrant: qdrantStats,
        },
        knowledgeGraph: graphStats,
        processing: processingMetrics,
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/metrics/performance
 * Get performance metrics over time
 */
router.get('/performance', async (req, res, next) => {
  try {
    const { hours = 24 } = req.query;

    // Query performance metrics from Redis (if stored)
    const metrics = [];

    // Generate sample data for now
    const now = Date.now();
    const interval = (parseInt(hours) * 3600 * 1000) / 24;

    for (let i = 0; i < 24; i++) {
      metrics.push({
        timestamp: new Date(now - (23 - i) * interval).toISOString(),
        cpu: Math.random() * 100,
        memory: 40 + Math.random() * 30,
        requests: Math.floor(Math.random() * 100),
        responseTime: 50 + Math.random() * 100,
      });
    }

    res.json({
      success: true,
      data: metrics,
      period: {
        hours: parseInt(hours),
        points: metrics.length,
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/metrics/database
 * Get detailed database metrics
 */
router.get('/database', async (req, res, next) => {
  try {
    const [postgresHealth, neo4jHealth, redisHealth, qdrantHealth] = await Promise.all([
      req.db.postgres.healthCheck(),
      req.db.neo4j.healthCheck(),
      req.db.redis.healthCheck(),
      req.db.qdrant.healthCheck(),
    ]);

    res.json({
      success: true,
      data: {
        postgres: {
          ...req.db.postgres.getStats(),
          health: postgresHealth,
        },
        neo4j: {
          ...req.db.neo4j.getStats(),
          health: neo4jHealth,
        },
        redis: {
          ...req.db.redis.getStats(),
          health: redisHealth,
        },
        qdrant: {
          ...req.db.qdrant.getStats(),
          health: qdrantHealth,
        },
      },
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;