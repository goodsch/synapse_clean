/**
 * WebSocket Handlers
 * Real-time event handlers for neural UI updates
 */

/**
 * Setup WebSocket event handlers
 */
function setupWebSocketHandlers(io, db) {
  io.on('connection', (socket) => {
    console.log(`WebSocket client connected: ${socket.id}`);

    // Subscribe to processing updates
    socket.on('subscribe:processing', (data) => {
      const { processingId } = data;
      socket.join(`processing:${processingId}`);
      console.log(`Client ${socket.id} subscribed to processing:${processingId}`);
    });

    // Subscribe to document updates
    socket.on('subscribe:document', (data) => {
      const { documentId } = data;
      socket.join(`document:${documentId}`);
      console.log(`Client ${socket.id} subscribed to document:${documentId}`);
    });

    // Subscribe to knowledge graph updates
    socket.on('subscribe:graph', (data) => {
      const { documentId } = data;
      socket.join(`graph:${documentId}`);
      console.log(`Client ${socket.id} subscribed to graph:${documentId}`);
    });

    // Subscribe to memory decay updates
    socket.on('subscribe:decay', () => {
      socket.join('decay:updates');
      console.log(`Client ${socket.id} subscribed to decay updates`);
    });

    // Subscribe to system metrics
    socket.on('subscribe:metrics', () => {
      socket.join('metrics:updates');
      console.log(`Client ${socket.id} subscribed to metrics updates`);

      // Send metrics every 5 seconds
      const metricsInterval = setInterval(async () => {
        try {
          const metrics = await getSystemMetrics(db);
          socket.emit('metrics:update', metrics);
        } catch (error) {
          console.error('Failed to send metrics:', error);
        }
      }, 5000);

      // Clear interval on disconnect
      socket.on('disconnect', () => {
        clearInterval(metricsInterval);
      });
    });

    // Unsubscribe from specific topics
    socket.on('unsubscribe', (data) => {
      const { topic, id } = data;
      const room = id ? `${topic}:${id}` : `${topic}:updates`;
      socket.leave(room);
      console.log(`Client ${socket.id} unsubscribed from ${room}`);
    });

    // Handle entity access events (for decay tracking)
    socket.on('entity:access', async (data) => {
      try {
        const { entityId, entityText } = data;

        // Update access timestamp in Neo4j
        let cypher = '';
        let params = {};

        if (entityId) {
          cypher = `
            MATCH (e:Entity)
            WHERE id(e) = $entityId
            SET e.lastAccessed = datetime(),
                e.accessCount = coalesce(e.accessCount, 0) + 1
            RETURN e
          `;
          params.entityId = parseInt(entityId);
        } else if (entityText) {
          cypher = `
            MATCH (e:Entity {text: $entityText})
            SET e.lastAccessed = datetime(),
                e.accessCount = coalesce(e.accessCount, 0) + 1
            RETURN e
          `;
          params.entityText = entityText;
        }

        if (cypher) {
          await db.neo4j.write(cypher, params);

          // Broadcast decay update
          io.to('decay:updates').emit('decay:update', {
            entityId,
            entityText,
            timestamp: new Date().toISOString(),
          });
        }
      } catch (error) {
        console.error('Failed to handle entity access:', error);
        socket.emit('error', {
          message: 'Failed to record entity access',
          error: error.message,
        });
      }
    });

    // Handle graph exploration events
    socket.on('graph:explore', async (data) => {
      try {
        const { nodeId, depth = 1 } = data;

        // Query expanded graph
        const results = await db.neo4j.read(
          `MATCH (e:Entity)
           WHERE id(e) = $nodeId
           CALL apoc.path.subgraphAll(e, {
             maxLevel: $depth
           })
           YIELD nodes, relationships
           RETURN nodes, relationships`,
          { nodeId: parseInt(nodeId), depth: parseInt(depth) }
        );

        socket.emit('graph:expanded', {
          nodeId,
          data: results,
        });
      } catch (error) {
        console.error('Failed to explore graph:', error);
        socket.emit('error', {
          message: 'Failed to explore graph',
          error: error.message,
        });
      }
    });

    // Ping-pong for connection health
    socket.on('ping', () => {
      socket.emit('pong', { timestamp: Date.now() });
    });

    socket.on('disconnect', (reason) => {
      console.log(`WebSocket client disconnected: ${socket.id}, reason: ${reason}`);
    });
  });
}

/**
 * Get current system metrics
 */
async function getSystemMetrics(db) {
  const metrics = {
    timestamp: new Date().toISOString(),
    system: {
      uptime: process.uptime(),
      memory: {
        used: process.memoryUsage().heapUsed,
        total: process.memoryUsage().heapTotal,
        percentage: (process.memoryUsage().heapUsed / process.memoryUsage().heapTotal) * 100,
      },
    },
    databases: {
      postgres: db.postgres.getStats(),
      neo4j: db.neo4j.getStats(),
      redis: db.redis.getStats(),
      qdrant: db.qdrant.getStats(),
    },
  };

  return metrics;
}

/**
 * Emit processing update to subscribed clients
 */
function emitProcessingUpdate(io, processingId, update) {
  io.to(`processing:${processingId}`).emit('processing:update', {
    processingId,
    ...update,
    timestamp: new Date().toISOString(),
  });
}

/**
 * Emit graph update to subscribed clients
 */
function emitGraphUpdate(io, documentId, update) {
  io.to(`graph:${documentId}`).emit('graph:update', {
    documentId,
    ...update,
    timestamp: new Date().toISOString(),
  });
}

/**
 * Emit decay update to subscribed clients
 */
function emitDecayUpdate(io, update) {
  io.to('decay:updates').emit('decay:update', {
    ...update,
    timestamp: new Date().toISOString(),
  });
}

module.exports = {
  setupWebSocketHandlers,
  emitProcessingUpdate,
  emitGraphUpdate,
  emitDecayUpdate,
};