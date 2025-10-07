/**
 * Synapse API Server
 * Main server file for the Synapse REST API with WebSocket support
 */

const express = require('express');
const http = require('http');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');

// Import middleware and services
const {
  errorHandler,
  requestLogger,
  responseFormatter,
  corsHandler,
  rateLimiter
} = require('./middleware');

const DatabaseService = require('./services/database-service');
const WebSocketManager = require('./websocket');

// Import route handlers
const pipelineRoutes = require('./routes/pipeline');
const knowledgeGraphRoutes = require('./routes/knowledge-graph');
const documentsRoutes = require('./routes/documents');
const decayRoutes = require('./routes/decay');
const monitorRoutes = require('./routes/monitor');
const contentRoutes = require('./routes/content');

class SynapseServer {
  constructor(config = {}) {
    this.config = {
      port: config.port || process.env.PORT || 8080,
      host: config.host || process.env.HOST || '0.0.0.0',
      cors_origin: config.cors_origin || process.env.CORS_ORIGIN || '*',
      rate_limit_window: config.rate_limit_window || 15 * 60 * 1000, // 15 minutes
      rate_limit_max: config.rate_limit_max || 1000,
      ...config
    };

    this.app = express();
    this.server = http.createServer(this.app);
    this.dbService = null;
    this.wsManager = null;
    
    this.setupMiddleware();
    this.setupRoutes();
    this.setupErrorHandling();
  }

  async initialize() {
    try {
      // Initialize database service
      const DatabaseManager = require('../database/DatabaseManager');
      const dbManager = new DatabaseManager();
      await dbManager.initialize();
      
      this.dbService = new DatabaseService(dbManager);
      this.app.locals.dbService = this.dbService;

      // Initialize WebSocket manager
      this.wsManager = new WebSocketManager(this.server);
      this.app.locals.io = this.wsManager.io;

      // Start cleanup tasks
      this.wsManager.startCleanupTask();

      // Setup WebSocket event handlers for API events
      this.setupWebSocketIntegration();

      console.log('✅ Synapse API Server initialized successfully');
      return true;
    } catch (error) {
      console.error('❌ Failed to initialize Synapse API Server:', error);
      throw error;
    }
  }

  setupMiddleware() {
    // Security middleware
    this.app.use(helmet({
      contentSecurityPolicy: false, // Allow WebSocket connections
      crossOriginEmbedderPolicy: false // Allow cross-origin resources
    }));

    // CORS configuration
    this.app.use(cors({
      origin: this.config.cors_origin,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Request-ID']
    }));

    // Compression
    this.app.use(compression());

    // Body parsing
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    // Request logging
    this.app.use(requestLogger);

    // Response formatter
    this.app.use(responseFormatter);

    // Rate limiting
    if (process.env.NODE_ENV !== 'test') {
      const limiter = rateLimit({
        windowMs: this.config.rate_limit_window,
        max: this.config.rate_limit_max,
        message: {
          success: false,
          error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message: 'Too many requests, please try again later'
          }
        },
        standardHeaders: true,
        legacyHeaders: false
      });
      this.app.use('/api/', limiter);
    }
  }

  setupRoutes() {
    // Health check endpoint
    this.app.get('/health', (req, res) => {
      const health = {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        version: process.env.API_VERSION || '1.0.0',
        environment: process.env.NODE_ENV || 'development',
        uptime: process.uptime(),
        database: this.dbService ? 'connected' : 'disconnected',
        websockets: this.wsManager ? 'active' : 'inactive'
      };

      res.json(health);
    });

    // API documentation endpoint
    this.app.get('/api', (req, res) => {
      res.json({
        name: 'Synapse API',
        version: process.env.API_VERSION || '1.0.0',
        description: 'REST API for Synapse neural text processing system',
        documentation: '/api/docs',
        endpoints: {
          pipeline: '/api/ui/pipeline',
          knowledge_graph: '/api/ui/knowledge-graph',
          documents: '/api/ui/documents',
          decay: '/api/ui/decay',
          monitor: '/api/ui/monitor'
        },
        websocket: {
          endpoint: process.env.WS_ENDPOINT || 'ws://localhost:8080',
          events: [
            'processing_update',
            'document_change',
            'entity_update',
            'relationship_change',
            'decay_alert',
            'system_health'
          ]
        }
      });
    });

    // Mount API routes
    this.app.use('/api/ui/pipeline', pipelineRoutes);
    this.app.use('/api/ui/knowledge-graph', knowledgeGraphRoutes);
    this.app.use('/api/ui/documents', documentsRoutes);
    this.app.use('/api/ui/decay', decayRoutes);
    this.app.use('/api/ui/monitor', monitorRoutes);
    this.app.use('/content', contentRoutes);

    // WebSocket status endpoint
    this.app.get('/api/websocket/status', (req, res) => {
      if (!this.wsManager) {
        return res.error('WEBSOCKET_UNAVAILABLE', 'WebSocket manager not initialized', 503);
      }

      const status = this.wsManager.getStatus();
      res.success(status, 'WebSocket status retrieved successfully');
    });

    // 404 handler for API routes
    this.app.use('/api/*', (req, res) => {
      res.status(404).json({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'API endpoint not found',
          available_endpoints: [
            'GET /api/ui/pipeline',
            'GET /api/ui/knowledge-graph',
            'GET /api/ui/documents',
            'GET /api/ui/decay',
            'GET /api/ui/monitor'
          ]
        },
        meta: {
          timestamp: new Date().toISOString(),
          request_id: req.id,
          version: process.env.API_VERSION || '1.0.0'
        }
      });
    });

    // Root endpoint
    this.app.get('/', (req, res) => {
      res.json({
        message: 'Synapse API Server',
        version: process.env.API_VERSION || '1.0.0',
        status: 'online',
        api_docs: '/api',
        health_check: '/health',
        websocket_status: '/api/websocket/status'
      });
    });
  }

  setupWebSocketIntegration() {
    if (!this.wsManager) return;

    // Helper function to emit WebSocket events from API routes
    this.app.locals.emitProcessingUpdate = (data) => {
      this.wsManager.emitProcessingUpdate(data);
    };

    this.app.locals.emitDocumentChange = (data) => {
      this.wsManager.emitDocumentChange(data);
    };

    this.app.locals.emitEntityUpdate = (data) => {
      this.wsManager.emitEntityUpdate(data);
    };

    this.app.locals.emitRelationshipChange = (data) => {
      this.wsManager.emitRelationshipChange(data);
    };

    this.app.locals.emitDecayAlert = (data) => {
      this.wsManager.emitDecayAlert(data);
    };

    this.app.locals.emitSystemHealth = (data) => {
      this.wsManager.emitSystemHealth(data);
    };

    // Periodic system health broadcasts
    setInterval(async () => {
      try {
        const systemHealth = await this.dbService.getSystemMetrics();
        this.wsManager.emitSystemHealth(systemHealth);
      } catch (error) {
        console.error('Error broadcasting system health:', error);
      }
    }, 30000); // Every 30 seconds
  }

  setupErrorHandling() {
    // Global error handler
    this.app.use(errorHandler);

    // Uncaught exception handler
    process.on('uncaughtException', (error) => {
      console.error('Uncaught Exception:', error);
      this.shutdown();
    });

    // Unhandled rejection handler
    process.on('unhandledRejection', (reason, promise) => {
      console.error('Unhandled Rejection at:', promise, 'reason:', reason);
      this.shutdown();
    });

    // Graceful shutdown on signals
    process.on('SIGTERM', () => {
      console.log('SIGTERM received, shutting down gracefully');
      this.shutdown();
    });

    process.on('SIGINT', () => {
      console.log('SIGINT received, shutting down gracefully');
      this.shutdown();
    });
  }

  async start() {
    try {
      await this.initialize();

      return new Promise((resolve, reject) => {
        this.server.listen(this.config.port, this.config.host, (error) => {
          if (error) {
            reject(error);
            return;
          }

          const address = this.server.address();
          const networkInterfaces = require('os').networkInterfaces();
          const primaryInterface = Object.values(networkInterfaces)
            .flat()
            .find(iface => !iface.internal && iface.family === 'IPv4');
          
          const networkIP = primaryInterface?.address || this.config.host;

          console.log(`
🚀 Synapse API Server is running!

  Local:    http://localhost:${address.port}
  Network:  http://${networkIP}:${address.port}
  
  WebSocket:
  Local:    ws://localhost:${address.port}
  Network:  ws://${networkIP}:${address.port}

📊 Available Endpoints:
  GET  /health                      - Health check
  GET  /api                        - API documentation
  GET  /api/ui/pipeline            - Processing pipeline status
  GET  /api/ui/knowledge-graph     - Knowledge graph data
  GET  /api/ui/documents           - Document management
  GET  /api/ui/decay               - Memory decay monitoring
  GET  /api/ui/monitor             - System monitoring

🔌 WebSocket Events:
  - processing_update              - Real-time processing updates
  - document_change               - Document CRUD events
  - entity_update                 - Entity changes
  - relationship_change           - Relationship updates
  - decay_alert                   - Memory decay warnings
  - system_health                 - System health updates

Environment: ${process.env.NODE_ENV || 'development'}
Version: ${process.env.API_VERSION || '1.0.0'}
Database: ${this.dbService ? '✅ Connected' : '❌ Disconnected'}
WebSockets: ${this.wsManager ? '✅ Active' : '❌ Inactive'}

Press Ctrl+C to stop the server
          `);

          resolve({
            server: this.server,
            app: this.app,
            wsManager: this.wsManager,
            dbService: this.dbService,
            address: {
              host: this.config.host,
              port: address.port,
              network: networkIP
            }
          });
        });
      });
    } catch (error) {
      console.error('Failed to start Synapse API Server:', error);
      throw error;
    }
  }

  async shutdown() {
    console.log('Shutting down Synapse API Server...');

    try {
      // Close WebSocket connections
      if (this.wsManager && this.wsManager.io) {
        this.wsManager.io.close();
        console.log('✅ WebSocket connections closed');
      }

      // Close HTTP server
      if (this.server) {
        await new Promise((resolve) => {
          this.server.close(resolve);
        });
        console.log('✅ HTTP server closed');
      }

      // Close database connection
      if (this.dbService && this.dbService.db) {
        await this.dbService.db.close();
        console.log('✅ Database connection closed');
      }

      console.log('✅ Synapse API Server shutdown complete');
      process.exit(0);
    } catch (error) {
      console.error('❌ Error during shutdown:', error);
      process.exit(1);
    }
  }

  getApp() {
    return this.app;
  }

  getServer() {
    return this.server;
  }

  getWebSocketManager() {
    return this.wsManager;
  }

  getDatabaseService() {
    return this.dbService;
  }
}

// Export for use as module
module.exports = SynapseServer;

// Start server if run directly
if (require.main === module) {
  const config = {
    port: process.env.PORT || 8080,
    host: process.env.HOST || '0.0.0.0',
    cors_origin: process.env.CORS_ORIGIN || '*'
  };

  const server = new SynapseServer(config);
  
  server.start().catch((error) => {
    console.error('Failed to start server:', error);
    process.exit(1);
  });
}