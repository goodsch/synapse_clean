/**
 * Standalone Neural API Server
 * Express server with REST endpoints and WebSocket support for neural UI components
 * This is a simplified, standalone version that can run independently
 */

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

// Database pools
const PostgreSQLPool = require('../database/pools/postgres-pool');
const Neo4jPool = require('../database/pools/neo4j-pool');
const RedisPool = require('../database/pools/redis-pool');
const QdrantPool = require('../database/pools/qdrant-pool');

// Routes
const neuralRoutes = require('./routes/neural');
const knowledgeRoutes = require('./routes/knowledge');
const memoryRoutes = require('./routes/memory');
const metricsRoutes = require('./routes/metrics');

// Middleware
const errorHandler = require('./middleware/error-handler');
const requestLogger = require('./middleware/request-logger');

// WebSocket handlers
const { setupWebSocketHandlers } = require('./websocket/handlers');

class NeuralAPIServer {
  constructor(config = {}) {
    this.config = {
      port: config.port || process.env.NEURAL_API_PORT || 3001,
      host: config.host || process.env.NEURAL_API_HOST || '0.0.0.0',
      corsOrigins: config.corsOrigins || process.env.CORS_ORIGINS?.split(',') || ['http://localhost:5173', 'http://localhost:3000'],
    };

    this.app = express();
    this.server = http.createServer(this.app);
    this.io = new Server(this.server, {
      cors: {
        origin: this.config.corsOrigins,
        methods: ['GET', 'POST'],
        credentials: true,
      },
    });

    // Database pools
    this.postgres = new PostgreSQLPool();
    this.neo4j = new Neo4jPool();
    this.redis = new RedisPool();
    this.qdrant = new QdrantPool();

    this.isInitialized = false;
    this.isListening = false;
  }

  /**
   * Initialize database connections
   */
  async initializeDatabases() {
    console.log('🔌 Initializing database connections...');

    try {
      await Promise.all([
        this.postgres.initialize(),
        this.neo4j.initialize(),
        this.redis.initialize(),
        this.qdrant.initialize(),
      ]);

      console.log('✅ All database connections initialized successfully');
    } catch (error) {
      console.error('❌ Database initialization failed:', error);
      throw error;
    }
  }

  /**
   * Setup Express middleware
   */
  setupMiddleware() {
    // CORS
    this.app.use(cors({
      origin: this.config.corsOrigins,
      credentials: true,
    }));

    // Body parsing
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    // Request logging
    this.app.use(requestLogger);

    // Attach database pools to request
    this.app.use((req, res, next) => {
      req.db = {
        postgres: this.postgres,
        neo4j: this.neo4j,
        redis: this.redis,
        qdrant: this.qdrant,
      };
      req.io = this.io;
      next();
    });
  }

  /**
   * Setup API routes
   */
  setupRoutes() {
    // Health check routes (no auth required)
    this.app.get('/api/health', async (req, res) => {
      const health = await this.getHealth();
      const statusCode = health.status === 'healthy' ? 200 : 503;
      res.status(statusCode).json(health);
    });

    this.app.get('/api/health/live', (req, res) => {
      res.json({
        status: 'alive',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
      });
    });

    this.app.get('/api/health/ready', async (req, res) => {
      const allReady = this.postgres.isConnected && this.neo4j.isConnected;
      const statusCode = allReady ? 200 : 503;
      res.status(statusCode).json({
        status: allReady ? 'ready' : 'not_ready',
        postgres: this.postgres.isConnected,
        neo4j: this.neo4j.isConnected,
        redis: this.redis.isConnected,
        qdrant: this.qdrant.isConnected,
      });
    });

    // API routes
    this.app.use('/api/neural', neuralRoutes);
    this.app.use('/api/knowledge', knowledgeRoutes);
    this.app.use('/api/memory', memoryRoutes);
    this.app.use('/api/metrics', metricsRoutes);

    // Root endpoint
    this.app.get('/', (req, res) => {
      res.json({
        name: 'Neural API Server',
        version: '1.0.0',
        status: 'online',
        endpoints: {
          health: '/api/health',
          neural: '/api/neural',
          knowledge: '/api/knowledge',
          memory: '/api/memory',
          metrics: '/api/metrics',
        },
        websocket: {
          url: `ws://${req.hostname}:${this.config.port}`,
          status: 'active',
        },
      });
    });

    // 404 handler
    this.app.use((req, res) => {
      res.status(404).json({
        error: 'Not Found',
        message: `Route ${req.method} ${req.path} not found`,
        timestamp: new Date().toISOString(),
      });
    });

    // Error handler (must be last)
    this.app.use(errorHandler);
  }

  /**
   * Setup WebSocket handlers
   */
  setupWebSocket() {
    setupWebSocketHandlers(this.io, {
      postgres: this.postgres,
      neo4j: this.neo4j,
      redis: this.redis,
      qdrant: this.qdrant,
    });

    this.io.on('connection', (socket) => {
      console.log(`🔌 WebSocket client connected: ${socket.id}`);

      socket.on('disconnect', (reason) => {
        console.log(`🔌 WebSocket client disconnected: ${socket.id}, reason: ${reason}`);
      });
    });
  }

  /**
   * Initialize and start the server
   */
  async start() {
    if (this.isListening) {
      console.log('⚠️  Server already running');
      return;
    }

    try {
      // Initialize databases
      await this.initializeDatabases();

      // Setup middleware and routes
      this.setupMiddleware();
      this.setupRoutes();
      this.setupWebSocket();

      // Start listening
      await new Promise((resolve, reject) => {
        this.server.listen(this.config.port, this.config.host, (err) => {
          if (err) {
            reject(err);
          } else {
            this.isListening = true;
            this.isInitialized = true;

            console.log(`
🚀 Neural API Server is running!

📡 HTTP Server:
   Local:    http://localhost:${this.config.port}
   Network:  http://${this.config.host}:${this.config.port}

🔌 WebSocket Server:
   Local:    ws://localhost:${this.config.port}
   Network:  ws://${this.config.host}:${this.config.port}

📊 API Endpoints:
   GET  /api/health                        - Health check
   POST /api/neural/pipeline/process       - Process text
   GET  /api/neural/pipeline/status/:id    - Get processing status
   GET  /api/knowledge/graph/:documentId   - Get knowledge graph
   GET  /api/knowledge/relationships       - Get relationships
   GET  /api/knowledge/entities            - List entities
   GET  /api/memory/decay                  - Get decay status
   GET  /api/metrics                       - System metrics

🔌 WebSocket Events:
   processing:started    - Processing started
   processing:update     - Processing progress
   processing:completed  - Processing done
   decay:update          - Decay state changed
   metrics:update        - System metrics update

💾 Database Status:
   PostgreSQL: ${this.postgres.isConnected ? '✅' : '❌'}
   Neo4j:      ${this.neo4j.isConnected ? '✅' : '❌'}
   Redis:      ${this.redis.isConnected ? '✅' : '❌'}
   Qdrant:     ${this.qdrant.isConnected ? '✅' : '❌'}

Press Ctrl+C to stop the server
            `);

            resolve();
          }
        });
      });
    } catch (error) {
      console.error('❌ Failed to start server:', error);
      throw error;
    }
  }

  /**
   * Gracefully shutdown the server
   */
  async stop() {
    if (!this.isListening) {
      return;
    }

    console.log('\n🛑 Shutting down Neural API Server...');

    try {
      // Close WebSocket connections
      this.io.close();
      console.log('✅ WebSocket connections closed');

      // Close HTTP server
      await new Promise((resolve) => {
        this.server.close(resolve);
      });
      console.log('✅ HTTP server closed');

      // Close database connections
      await Promise.all([
        this.postgres.close(),
        this.neo4j.close(),
        this.redis.close(),
        this.qdrant.close(),
      ]);
      console.log('✅ Database connections closed');

      this.isListening = false;
      console.log('✅ Server shut down successfully');
    } catch (error) {
      console.error('❌ Error during shutdown:', error);
      throw error;
    }
  }

  /**
   * Get server health status
   */
  async getHealth() {
    const dbHealth = await Promise.all([
      this.postgres.healthCheck().catch(e => ({ status: 'error', error: e.message })),
      this.neo4j.healthCheck().catch(e => ({ status: 'error', error: e.message })),
      this.redis.healthCheck().catch(e => ({ status: 'error', error: e.message })),
      this.qdrant.healthCheck().catch(e => ({ status: 'error', error: e.message })),
    ]);

    const allHealthy = dbHealth.every(h => h.status === 'healthy');

    return {
      status: this.isListening && allHealthy ? 'healthy' : 'degraded',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      databases: {
        postgres: dbHealth[0],
        neo4j: dbHealth[1],
        redis: dbHealth[2],
        qdrant: dbHealth[3],
      },
    };
  }
}

// Singleton instance
let serverInstance = null;

/**
 * Get or create server instance
 */
function getServerInstance(config) {
  if (!serverInstance) {
    serverInstance = new NeuralAPIServer(config);
  }
  return serverInstance;
}

/**
 * Start server if run directly
 */
if (require.main === module) {
  const server = getServerInstance();

  // Handle graceful shutdown
  process.on('SIGTERM', async () => {
    console.log('\nSIGTERM received, shutting down gracefully...');
    await server.stop();
    process.exit(0);
  });

  process.on('SIGINT', async () => {
    console.log('\nSIGINT received, shutting down gracefully...');
    await server.stop();
    process.exit(0);
  });

  // Start server
  server.start().catch((error) => {
    console.error('Failed to start server:', error);
    process.exit(1);
  });
}

module.exports = { NeuralAPIServer, getServerInstance };