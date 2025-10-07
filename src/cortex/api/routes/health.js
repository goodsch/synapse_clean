/**
 * Health Check Routes
 * Provides health status for all system components including databases
 */

const express = require('express');
const router = express.Router();
const { databasePools } = require('../../database/pools');

/**
 * Overall system health check
 * GET /api/health
 */
router.get('/', async (req, res) => {
  try {
    const health = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      environment: process.env.NODE_ENV || 'development',
    };

    // Check if databases are initialized
    if (databasePools.isInitialized) {
      health.databases = await databasePools.healthCheckAll();

      // Set overall status based on database health
      if (health.databases.overall === 'unhealthy') {
        health.status = 'unhealthy';
        res.status(503);
      } else if (health.databases.overall === 'degraded') {
        health.status = 'degraded';
        res.status(200); // Still return 200 for degraded
      }
    } else {
      health.databases = { status: 'not_initialized' };
      health.status = 'degraded';
    }

    res.json(health);
  } catch (error) {
    res.status(503).json({
      status: 'unhealthy',
      error: error.message,
      timestamp: new Date().toISOString(),
    });
  }
});

/**
 * Database health check
 * GET /api/health/databases
 */
router.get('/databases', async (req, res) => {
  try {
    if (!databasePools.isInitialized) {
      return res.status(503).json({
        status: 'not_initialized',
        message: 'Database pools not initialized',
      });
    }

    const health = await databasePools.healthCheckAll();
    const statusCode = health.overall === 'unhealthy' ? 503 : 200;

    res.status(statusCode).json(health);
  } catch (error) {
    res.status(503).json({
      status: 'error',
      error: error.message,
    });
  }
});

/**
 * PostgreSQL health check
 * GET /api/health/postgres
 */
router.get('/postgres', async (req, res) => {
  try {
    const postgres = databasePools.getPostgres();
    const health = await postgres.healthCheck();
    const statusCode = health.status === 'healthy' ? 200 : 503;

    res.status(statusCode).json(health);
  } catch (error) {
    res.status(503).json({
      status: 'unhealthy',
      error: error.message,
    });
  }
});

/**
 * Neo4j health check
 * GET /api/health/neo4j
 */
router.get('/neo4j', async (req, res) => {
  try {
    const neo4j = databasePools.getNeo4j();
    const health = await neo4j.healthCheck();
    const statusCode = health.status === 'healthy' ? 200 : 503;

    res.status(statusCode).json(health);
  } catch (error) {
    res.status(503).json({
      status: 'unhealthy',
      error: error.message,
    });
  }
});

/**
 * Redis health check
 * GET /api/health/redis
 */
router.get('/redis', async (req, res) => {
  try {
    const redis = databasePools.getRedis();
    const health = await redis.healthCheck();
    const statusCode = health.status === 'healthy' ? 200 : 503;

    res.status(statusCode).json(health);
  } catch (error) {
    res.status(503).json({
      status: 'unhealthy',
      error: error.message,
    });
  }
});

/**
 * Qdrant health check
 * GET /api/health/qdrant
 */
router.get('/qdrant', async (req, res) => {
  try {
    const qdrant = databasePools.getQdrant();
    const health = await qdrant.healthCheck();
    const statusCode = health.status === 'healthy' ? 200 : 503;

    res.status(statusCode).json(health);
  } catch (error) {
    res.status(503).json({
      status: 'unhealthy',
      error: error.message,
    });
  }
});

/**
 * Database statistics
 * GET /api/health/stats
 */
router.get('/stats', async (req, res) => {
  try {
    if (!databasePools.isInitialized) {
      return res.status(503).json({
        status: 'not_initialized',
        message: 'Database pools not initialized',
      });
    }

    const stats = databasePools.getAllStats();
    res.json(stats);
  } catch (error) {
    res.status(500).json({
      status: 'error',
      error: error.message,
    });
  }
});

/**
 * Readiness probe (Kubernetes-style)
 * GET /api/health/ready
 */
router.get('/ready', async (req, res) => {
  try {
    if (!databasePools.isInitialized) {
      return res.status(503).json({
        ready: false,
        reason: 'databases_not_initialized',
      });
    }

    const health = await databasePools.healthCheckAll();

    if (health.overall === 'unhealthy') {
      return res.status(503).json({
        ready: false,
        reason: 'databases_unhealthy',
        details: health.databases,
      });
    }

    res.json({
      ready: true,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(503).json({
      ready: false,
      error: error.message,
    });
  }
});

/**
 * Liveness probe (Kubernetes-style)
 * GET /api/health/live
 */
router.get('/live', (req, res) => {
  res.json({
    alive: true,
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

module.exports = router;