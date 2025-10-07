/**
 * Express Middleware for Performance Monitoring
 * Automatically tracks API requests, database queries, and processing times
 */

const { v4: uuidv4 } = require('uuid');

/**
 * Create performance monitoring middleware
 */
function createMonitoringMiddleware(performanceMonitor) {
  return (req, res, next) => {
    const requestId = uuidv4();
    const startTime = Date.now();

    // Start tracking
    const tracker = performanceMonitor.startTracking('request', requestId, {
      method: req.method,
      path: req.path,
      ip: req.ip,
      userAgent: req.get('user-agent')
    });

    // Attach tracker to request
    req.performanceTracker = tracker;
    req.requestId = requestId;

    // Track response
    const originalSend = res.send;
    res.send = function (data) {
      // End tracking
      performanceMonitor.endTracking('request', requestId, {
        endpoint: req.path,
        method: req.method,
        statusCode: res.statusCode,
        responseSize: Buffer.byteLength(JSON.stringify(data))
      });

      // Call original send
      return originalSend.call(this, data);
    };

    next();
  };
}

/**
 * Database query monitoring wrapper
 */
function createDatabaseMonitor(performanceMonitor, database) {
  return {
    /**
     * Wrap database query execution
     */
    async executeQuery(queryFn, queryType, metadata = {}) {
      const startTime = Date.now();
      let error = null;
      let result = null;

      try {
        result = await queryFn();
      } catch (err) {
        error = err;
        throw err;
      } finally {
        const latency = Date.now() - startTime;

        performanceMonitor.trackDatabaseQuery(database, queryType, latency, {
          ...metadata,
          error: error ? error.message : null,
          success: !error
        });
      }

      return result;
    },

    /**
     * Wrap Neo4j session
     */
    wrapNeo4jSession(session) {
      const originalRun = session.run.bind(session);

      session.run = async function (query, parameters) {
        return performanceMonitor.databaseMonitor.executeQuery(
          () => originalRun(query, parameters),
          'cypher_query',
          { query: query.substring(0, 100), paramCount: Object.keys(parameters || {}).length }
        );
      };

      return session;
    },

    /**
     * Wrap PostgreSQL client
     */
    wrapPostgresClient(client) {
      const originalQuery = client.query.bind(client);

      client.query = async function (text, params) {
        return performanceMonitor.databaseMonitor.executeQuery(
          () => originalQuery(text, params),
          'sql_query',
          { query: text.substring(0, 100), paramCount: (params || []).length }
        );
      };

      return client;
    },

    /**
     * Wrap Qdrant operations
     */
    wrapQdrantClient(client) {
      const operations = ['search', 'upsert', 'retrieve', 'scroll'];

      operations.forEach(operation => {
        if (client[operation]) {
          const originalOp = client[operation].bind(client);

          client[operation] = async function (...args) {
            return performanceMonitor.databaseMonitor.executeQuery(
              () => originalOp(...args),
              `qdrant_${operation}`,
              { argsCount: args.length }
            );
          };
        }
      });

      return client;
    }
  };
}

/**
 * Layer processing monitor
 */
function createLayerMonitor(performanceMonitor) {
  return {
    /**
     * Track layer processing
     */
    async trackLayer(layerId, documentId, processFn, metadata = {}) {
      const startTime = Date.now();
      const startMemory = process.memoryUsage().heapUsed;
      let error = null;
      let result = null;

      try {
        result = await processFn();
      } catch (err) {
        error = err;
        throw err;
      } finally {
        const latency = Date.now() - startTime;
        const endMemory = process.memoryUsage().heapUsed;
        const memoryUsed = endMemory - startMemory;

        performanceMonitor.trackLayerProcessing(layerId, documentId, {
          latency,
          memory_usage: memoryUsed,
          error: error ? error.message : null,
          success: !error,
          ...metadata
        });
      }

      return result;
    },

    /**
     * Create layer wrapper
     */
    wrapLayer(layerId, layerFn) {
      return async (documentId, ...args) => {
        return this.trackLayer(layerId, documentId, () => layerFn(documentId, ...args));
      };
    }
  };
}

/**
 * Error tracking middleware
 */
function createErrorTracker(performanceMonitor) {
  return (err, req, res, next) => {
    // Track error
    performanceMonitor.trackApiRequest(
      req.path,
      req.method,
      err.statusCode || 500,
      Date.now() - (req.performanceTracker?.startTimestamp || Date.now()),
      {
        error: err.message,
        stack: err.stack?.substring(0, 500)
      }
    );

    next(err);
  };
}

/**
 * Create health check endpoint
 */
function createHealthEndpoint(performanceMonitor) {
  return (req, res) => {
    const snapshot = performanceMonitor.getSnapshot();

    res.json({
      status: snapshot.health.status,
      score: snapshot.health.score,
      uptime: snapshot.uptime,
      stats: snapshot.stats,
      active: snapshot.active,
      timestamp: snapshot.timestamp
    });
  };
}

/**
 * Create metrics endpoint
 */
function createMetricsEndpoint(performanceMonitor) {
  return (req, res) => {
    const format = req.query.format || 'json';
    const timeWindow = parseInt(req.query.window) || 3600000; // 1 hour default

    if (format === 'prometheus') {
      res.set('Content-Type', 'text/plain');
      res.send(performanceMonitor.exportMetrics('prometheus'));
    } else {
      const snapshot = performanceMonitor.getSnapshot();
      const insights = performanceMonitor.getInsights(timeWindow);

      res.json({
        ...snapshot,
        insights
      });
    }
  };
}

/**
 * Create real-time WebSocket handler
 */
function createWebSocketHandler(performanceMonitor, io) {
  const namespace = io.of('/monitoring');

  namespace.on('connection', (socket) => {
    console.log('Monitoring client connected:', socket.id);

    // Send initial snapshot
    socket.emit('snapshot', performanceMonitor.getSnapshot());

    // Subscribe to events
    const eventHandlers = {
      'layer:processed': (data) => socket.emit('layer:processed', data),
      'api:request': (data) => socket.emit('api:request', data),
      'database:query': (data) => socket.emit('database:query', data),
      'system:metrics': (data) => socket.emit('system:metrics', data),
      'bottleneck:detected': (data) => socket.emit('bottleneck:detected', data),
      'alert:triggered': (data) => socket.emit('alert:triggered', data),
      'aggregates:calculated': (data) => socket.emit('aggregates:calculated', data)
    };

    // Register event handlers
    Object.entries(eventHandlers).forEach(([event, handler]) => {
      performanceMonitor.on(event, handler);
    });

    // Handle client requests
    socket.on('get:snapshot', () => {
      socket.emit('snapshot', performanceMonitor.getSnapshot());
    });

    socket.on('get:insights', (timeWindow) => {
      socket.emit('insights', performanceMonitor.getInsights(timeWindow || 3600000));
    });

    // Cleanup on disconnect
    socket.on('disconnect', () => {
      console.log('Monitoring client disconnected:', socket.id);

      // Remove event handlers
      Object.entries(eventHandlers).forEach(([event, handler]) => {
        performanceMonitor.off(event, handler);
      });
    });
  });

  return namespace;
}

module.exports = {
  createMonitoringMiddleware,
  createDatabaseMonitor,
  createLayerMonitor,
  createErrorTracker,
  createHealthEndpoint,
  createMetricsEndpoint,
  createWebSocketHandler
};
