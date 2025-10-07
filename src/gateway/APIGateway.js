/**
 * API Gateway
 * Routes requests between services and handles cross-cutting concerns
 */

const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const compression = require('compression');

class APIGateway {
  constructor(config = {}) {
    this.config = config;
    this.router = express.Router();
    this.services = new Map();
    this.metrics = {
      requests: 0,
      errors: 0,
      responses: new Map() // status code -> count
    };
    this.isInitialized = false;
  }

  /**
   * Initialize API Gateway
   */
  async initialize(dependencies = {}) {
    this.cortexService = dependencies.cortex;
    this.databaseManager = dependencies.database;
    this.messageQueue = dependencies.messageQueue;

    // Setup middleware
    this.setupSecurity();
    this.setupCompression();
    this.setupRateLimit();
    this.setupLogging();
    this.setupCORS();

    // Setup routes
    this.setupHealthRoutes();
    this.setupAuthRoutes();
    this.setupCortexRoutes();
    this.setupNeuroGardenRoutes();
    this.setupSystemRoutes();

    // Setup error handling
    this.setupErrorHandling();

    this.isInitialized = true;
  }

  /**
   * Setup security middleware
   */
  setupSecurity() {
    // Security headers
    this.router.use(helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
          fontSrc: ["'self'", "https://fonts.gstatic.com"],
          scriptSrc: ["'self'"],
          imgSrc: ["'self'", "data:", "https:"],
          connectSrc: ["'self'", "ws:", "wss:"]
        }
      },
      hsts: {
        maxAge: 31536000,
        includeSubDomains: true
      }
    }));

    // Request size limits
    this.router.use(express.json({ limit: '10mb' }));
    this.router.use(express.urlencoded({ extended: true, limit: '10mb' }));
  }

  /**
   * Setup compression middleware
   */
  setupCompression() {
    this.router.use(compression({
      filter: (req, res) => {
        if (req.headers['x-no-compression']) {
          return false;
        }
        return compression.filter(req, res);
      },
      level: 6,
      threshold: 1024
    }));
  }

  /**
   * Setup rate limiting
   */
  setupRateLimit() {
    // Global rate limit
    const globalLimiter = rateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 1000, // requests per window per IP
      message: {
        error: 'Too many requests',
        message: 'Rate limit exceeded. Please try again later.'
      },
      standardHeaders: true,
      legacyHeaders: false
    });

    // API-specific rate limits
    const apiLimiter = rateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 100, // requests per window per IP
      message: {
        error: 'API rate limit exceeded',
        message: 'Too many API requests. Please slow down.'
      }
    });

    this.router.use(globalLimiter);
    this.router.use('/cortex', apiLimiter);
    this.router.use('/documents', apiLimiter);
  }

  /**
   * Setup request logging
   */
  setupLogging() {
    this.router.use((req, res, next) => {
      const start = Date.now();

      // Log request
      console.log(`[API] ${req.method} ${req.path} - ${req.ip}`);

      // Track metrics
      this.metrics.requests++;

      // Override res.end to capture response metrics
      const originalEnd = res.end;
      res.end = function(chunk, encoding) {
        const duration = Date.now() - start;
        
        // Update response metrics
        const statusCode = res.statusCode;
        const count = this.metrics.responses.get(statusCode) || 0;
        this.metrics.responses.set(statusCode, count + 1);

        if (statusCode >= 400) {
          this.metrics.errors++;
        }

        console.log(`[API] ${req.method} ${req.path} - ${statusCode} (${duration}ms)`);
        originalEnd.call(res, chunk, encoding);
      }.bind(this);

      next();
    });
  }

  /**
   * Setup CORS middleware
   */
  setupCORS() {
    this.router.use((req, res, next) => {
      res.header('Access-Control-Allow-Origin', '*');
      res.header('Access-Control-Allow-Methods', 'GET,PUT,POST,DELETE,OPTIONS');
      res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
      
      if (req.method === 'OPTIONS') {
        res.sendStatus(200);
      } else {
        next();
      }
    });
  }

  /**
   * Setup health check routes
   */
  setupHealthRoutes() {
    this.router.get('/health', async (req, res) => {
      try {
        const health = await this.performHealthCheck();
        res.status(health.overall === 'healthy' ? 200 : 503).json(health);
      } catch (error) {
        res.status(503).json({
          overall: 'unhealthy',
          error: error.message,
          timestamp: new Date().toISOString()
        });
      }
    });

    this.router.get('/health/detailed', async (req, res) => {
      try {
        const health = await this.performDetailedHealthCheck();
        res.json(health);
      } catch (error) {
        res.status(500).json({
          error: 'Health check failed',
          message: error.message
        });
      }
    });
  }

  /**
   * Setup authentication routes
   */
  setupAuthRoutes() {
    // JWT validation middleware
    const validateJWT = (req, res, next) => {
      const token = req.headers.authorization?.replace('Bearer ', '');
      
      if (!token) {
        return res.status(401).json({
          error: 'Authentication required',
          message: 'No token provided'
        });
      }

      // TODO: Implement JWT validation
      // For now, just pass through
      req.user = { id: 'anonymous' };
      next();
    };

    this.router.post('/auth/login', async (req, res) => {
      try {
        // TODO: Implement authentication logic
        res.json({
          success: true,
          token: 'placeholder-jwt-token',
          user: { id: 'user-1', name: 'Test User' }
        });
      } catch (error) {
        res.status(401).json({
          error: 'Authentication failed',
          message: error.message
        });
      }
    });

    this.router.post('/auth/logout', validateJWT, (req, res) => {
      res.json({ success: true, message: 'Logged out successfully' });
    });

    this.router.get('/auth/me', validateJWT, (req, res) => {
      res.json({ user: req.user });
    });
  }

  /**
   * Setup Cortex service routes
   */
  setupCortexRoutes() {
    // Document processing routes
    this.router.post('/cortex/documents', async (req, res) => {
      try {
        if (!this.cortexService) {
          return res.status(503).json({
            error: 'Service unavailable',
            message: 'Cortex service not available'
          });
        }

        // TODO: Forward to Cortex service
        res.json({
          success: true,
          message: 'Document processing initiated',
          endpoint: this.cortexService.endpoint
        });
      } catch (error) {
        res.status(500).json({
          error: 'Processing failed',
          message: error.message
        });
      }
    });

    this.router.get('/cortex/documents/:id', async (req, res) => {
      try {
        const documentId = req.params.id;
        
        if (!this.databaseManager) {
          return res.status(503).json({
            error: 'Service unavailable',
            message: 'Database not available'
          });
        }

        const result = await this.databaseManager.query(
          'SELECT * FROM documents.documents WHERE id = $1',
          [documentId]
        );

        if (result.rows.length === 0) {
          return res.status(404).json({
            error: 'Not found',
            message: 'Document not found'
          });
        }

        res.json(result.rows[0]);
      } catch (error) {
        res.status(500).json({
          error: 'Query failed',
          message: error.message
        });
      }
    });

    // Knowledge graph routes
    this.router.get('/cortex/knowledge/entities', async (req, res) => {
      try {
        const { type, limit = 100 } = req.query;
        
        let query = 'SELECT * FROM knowledge.entities';
        const params = [];
        
        if (type) {
          query += ' WHERE type = $1';
          params.push(type);
        }
        
        query += ' ORDER BY created_at DESC LIMIT $' + (params.length + 1);
        params.push(parseInt(limit));

        const result = await this.databaseManager.query(query, params);
        
        res.json({
          entities: result.rows,
          count: result.rows.length
        });
      } catch (error) {
        res.status(500).json({
          error: 'Query failed',
          message: error.message
        });
      }
    });

    this.router.get('/cortex/knowledge/relationships', async (req, res) => {
      try {
        const { entityId, type, limit = 100 } = req.query;
        
        let query = `
          SELECT r.*, 
                 e1.name as from_entity_name,
                 e2.name as to_entity_name
          FROM knowledge.relationships r
          JOIN knowledge.entities e1 ON r.from_entity_id = e1.id
          JOIN knowledge.entities e2 ON r.to_entity_id = e2.id
        `;
        const params = [];
        const conditions = [];
        
        if (entityId) {
          conditions.push(`(r.from_entity_id = $${params.length + 1} OR r.to_entity_id = $${params.length + 1})`);
          params.push(entityId);
        }
        
        if (type) {
          conditions.push(`r.relationship_type = $${params.length + 1}`);
          params.push(type);
        }
        
        if (conditions.length > 0) {
          query += ' WHERE ' + conditions.join(' AND ');
        }
        
        query += ' ORDER BY r.created_at DESC LIMIT $' + (params.length + 1);
        params.push(parseInt(limit));

        const result = await this.databaseManager.query(query, params);
        
        res.json({
          relationships: result.rows,
          count: result.rows.length
        });
      } catch (error) {
        res.status(500).json({
          error: 'Query failed',
          message: error.message
        });
      }
    });
  }

  /**
   * Setup NeuroGarden routes
   */
  setupNeuroGardenRoutes() {
    // User preferences
    this.router.get('/neurogarden/preferences', async (req, res) => {
      try {
        // TODO: Get user preferences from database
        res.json({
          theme: 'dark',
          layout: 'graph',
          notifications: true
        });
      } catch (error) {
        res.status(500).json({
          error: 'Failed to get preferences',
          message: error.message
        });
      }
    });

    this.router.post('/neurogarden/preferences', async (req, res) => {
      try {
        // TODO: Save user preferences to database
        res.json({
          success: true,
          message: 'Preferences updated'
        });
      } catch (error) {
        res.status(500).json({
          error: 'Failed to save preferences',
          message: error.message
        });
      }
    });

    // Annotations
    this.router.get('/neurogarden/annotations', async (req, res) => {
      try {
        const { documentId, userId = 'anonymous' } = req.query;
        
        let query = 'SELECT * FROM users.annotations WHERE user_id = $1';
        const params = [userId];
        
        if (documentId) {
          query += ' AND document_id = $2';
          params.push(documentId);
        }
        
        query += ' ORDER BY created_at DESC';

        const result = await this.databaseManager.query(query, params);
        
        res.json({
          annotations: result.rows,
          count: result.rows.length
        });
      } catch (error) {
        res.status(500).json({
          error: 'Query failed',
          message: error.message
        });
      }
    });

    this.router.post('/neurogarden/annotations', async (req, res) => {
      try {
        const { documentId, content, spanStart, spanEnd, type = 'highlight' } = req.body;
        const userId = req.user?.id || 'anonymous';
        
        const result = await this.databaseManager.query(`
          INSERT INTO users.annotations (user_id, document_id, annotation_type, content, span_start, span_end)
          VALUES ($1, $2, $3, $4, $5, $6)
          RETURNING *
        `, [userId, documentId, type, content, spanStart, spanEnd]);
        
        res.json({
          success: true,
          annotation: result.rows[0]
        });
      } catch (error) {
        res.status(500).json({
          error: 'Failed to create annotation',
          message: error.message
        });
      }
    });
  }

  /**
   * Setup system routes
   */
  setupSystemRoutes() {
    this.router.get('/system/metrics', (req, res) => {
      res.json({
        gateway: this.metrics,
        timestamp: new Date().toISOString()
      });
    });

    this.router.get('/system/status', async (req, res) => {
      try {
        const status = {
          gateway: {
            initialized: this.isInitialized,
            services: this.services.size,
            uptime: process.uptime()
          },
          services: {}
        };

        // Check service status
        if (this.cortexService) {
          status.services.cortex = {
            endpoint: this.cortexService.endpoint,
            status: 'available'
          };
        }

        if (this.databaseManager) {
          status.services.database = {
            connected: this.databaseManager.isConnected,
            status: await this.databaseManager.healthCheck() ? 'healthy' : 'unhealthy'
          };
        }

        if (this.messageQueue) {
          status.services.messageQueue = {
            connected: this.messageQueue.isConnected,
            status: await this.messageQueue.healthCheck() ? 'healthy' : 'unhealthy'
          };
        }

        res.json(status);
      } catch (error) {
        res.status(500).json({
          error: 'Status check failed',
          message: error.message
        });
      }
    });
  }

  /**
   * Setup error handling middleware
   */
  setupErrorHandling() {
    // 404 handler
    this.router.use('*', (req, res) => {
      res.status(404).json({
        error: 'Not Found',
        message: `Endpoint ${req.method} ${req.originalUrl} not found`,
        timestamp: new Date().toISOString()
      });
    });

    // General error handler
    this.router.use((error, req, res, next) => {
      console.error('API Gateway Error:', error);

      this.metrics.errors++;

      res.status(error.status || 500).json({
        error: error.name || 'Internal Server Error',
        message: error.message || 'An unexpected error occurred',
        timestamp: new Date().toISOString(),
        ...(process.env.NODE_ENV === 'development' && { stack: error.stack })
      });
    });
  }

  /**
   * Perform health check on all services
   */
  async performHealthCheck() {
    const services = {};
    let overall = 'healthy';

    // Check database
    if (this.databaseManager) {
      const dbHealthy = await this.databaseManager.healthCheck();
      services.database = dbHealthy ? 'healthy' : 'unhealthy';
      if (!dbHealthy) overall = 'degraded';
    }

    // Check message queue
    if (this.messageQueue) {
      const mqHealthy = await this.messageQueue.healthCheck();
      services.messageQueue = mqHealthy ? 'healthy' : 'unhealthy';
      if (!mqHealthy) overall = 'degraded';
    }

    // Check Cortex service
    if (this.cortexService) {
      // TODO: Implement actual health check
      services.cortex = 'healthy';
    }

    return {
      overall,
      services,
      timestamp: new Date().toISOString(),
      gateway: {
        initialized: this.isInitialized,
        requests: this.metrics.requests,
        errors: this.metrics.errors
      }
    };
  }

  /**
   * Perform detailed health check
   */
  async performDetailedHealthCheck() {
    const health = await this.performHealthCheck();
    
    // Add detailed metrics
    health.details = {
      responseCodeDistribution: Object.fromEntries(this.metrics.responses),
      systemResources: {
        memory: process.memoryUsage(),
        cpu: process.cpuUsage(),
        uptime: process.uptime()
      }
    };

    if (this.databaseManager) {
      try {
        health.details.database = await this.databaseManager.getStatistics();
      } catch (error) {
        health.details.database = { error: error.message };
      }
    }

    if (this.messageQueue) {
      health.details.messageQueue = this.messageQueue.getMetrics();
    }

    return health;
  }

  /**
   * Get API metrics
   */
  getMetrics() {
    return {
      ...this.metrics,
      responseDistribution: Object.fromEntries(this.metrics.responses),
      errorRate: this.metrics.requests > 0 ? this.metrics.errors / this.metrics.requests : 0
    };
  }
}

module.exports = APIGateway;