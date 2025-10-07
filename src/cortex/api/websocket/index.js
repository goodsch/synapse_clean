/**
 * WebSocket Event Handlers for Synapse APIs
 * Provides real-time updates for UI components
 */

const { Server } = require('socket.io');

class WebSocketManager {
  constructor(server) {
    this.io = new Server(server, {
      cors: {
        origin: "*", // Configure appropriately for production
        methods: ["GET", "POST"],
        allowedHeaders: ["Content-Type", "Authorization"],
        credentials: true
      },
      transports: ['websocket', 'polling']
    });

    this.connectedClients = new Map();
    this.rooms = new Map(); // Track room subscriptions
    this.setupEventHandlers();
  }

  setupEventHandlers() {
    this.io.on('connection', (socket) => {
      console.log(`Client connected: ${socket.id}`);
      
      this.connectedClients.set(socket.id, {
        connectedAt: new Date(),
        subscriptions: new Set(),
        lastActivity: new Date()
      });

      // Send connection confirmation
      socket.emit('connection_confirmed', {
        client_id: socket.id,
        server_time: new Date().toISOString(),
        available_channels: [
          'processing_updates',
          'document_changes',
          'entity_updates',
          'relationship_changes',
          'decay_alerts',
          'system_health',
          'pipeline_status',
          'knowledge_graph_updates'
        ]
      });

      // Handle subscription to specific channels
      socket.on('subscribe', (data) => {
        this.handleSubscription(socket, data);
      });

      // Handle unsubscribe requests
      socket.on('unsubscribe', (data) => {
        this.handleUnsubscription(socket, data);
      });

      // Handle real-time monitoring requests
      socket.on('start_monitoring', (data) => {
        this.handleMonitoringStart(socket, data);
      });

      socket.on('stop_monitoring', (data) => {
        this.handleMonitoringStop(socket, data);
      });

      // Handle document-specific subscriptions
      socket.on('watch_document', (data) => {
        this.handleDocumentWatch(socket, data);
      });

      socket.on('unwatch_document', (data) => {
        this.handleDocumentUnwatch(socket, data);
      });

      // Handle knowledge graph subscriptions
      socket.on('watch_entity', (data) => {
        this.handleEntityWatch(socket, data);
      });

      // Handle pipeline monitoring
      socket.on('watch_pipeline', (data) => {
        this.handlePipelineWatch(socket, data);
      });

      // Handle client heartbeat
      socket.on('heartbeat', () => {
        const client = this.connectedClients.get(socket.id);
        if (client) {
          client.lastActivity = new Date();
        }
        socket.emit('heartbeat_ack', { server_time: new Date().toISOString() });
      });

      // Handle disconnection
      socket.on('disconnect', (reason) => {
        console.log(`Client disconnected: ${socket.id}, reason: ${reason}`);
        this.handleDisconnection(socket);
      });

      // Error handling
      socket.on('error', (error) => {
        console.error(`Socket error for client ${socket.id}:`, error);
      });
    });
  }

  handleSubscription(socket, data) {
    const { channels, filters } = data;
    const client = this.connectedClients.get(socket.id);
    
    if (!client) return;

    channels.forEach(channel => {
      socket.join(channel);
      client.subscriptions.add(channel);
      
      // Store channel-specific filters
      if (filters && filters[channel]) {
        client[`${channel}_filters`] = filters[channel];
      }
    });

    socket.emit('subscription_confirmed', {
      subscribed_channels: Array.from(client.subscriptions),
      timestamp: new Date().toISOString()
    });

    console.log(`Client ${socket.id} subscribed to:`, channels);
  }

  handleUnsubscription(socket, data) {
    const { channels } = data;
    const client = this.connectedClients.get(socket.id);
    
    if (!client) return;

    channels.forEach(channel => {
      socket.leave(channel);
      client.subscriptions.delete(channel);
      delete client[`${channel}_filters`];
    });

    socket.emit('unsubscription_confirmed', {
      unsubscribed_channels: channels,
      remaining_channels: Array.from(client.subscriptions),
      timestamp: new Date().toISOString()
    });
  }

  handleDocumentWatch(socket, data) {
    const { document_id, events } = data;
    const roomName = `document_${document_id}`;
    
    socket.join(roomName);
    
    // Track document-specific subscriptions
    if (!this.rooms.has(roomName)) {
      this.rooms.set(roomName, new Set());
    }
    this.rooms.get(roomName).add(socket.id);

    socket.emit('document_watch_confirmed', {
      document_id,
      events: events || ['all'],
      timestamp: new Date().toISOString()
    });
  }

  handleDocumentUnwatch(socket, data) {
    const { document_id } = data;
    const roomName = `document_${document_id}`;
    
    socket.leave(roomName);
    
    if (this.rooms.has(roomName)) {
      this.rooms.get(roomName).delete(socket.id);
      if (this.rooms.get(roomName).size === 0) {
        this.rooms.delete(roomName);
      }
    }

    socket.emit('document_unwatch_confirmed', {
      document_id,
      timestamp: new Date().toISOString()
    });
  }

  handleEntityWatch(socket, data) {
    const { entity_id, include_relationships } = data;
    const roomName = `entity_${entity_id}`;
    
    socket.join(roomName);
    
    if (include_relationships) {
      socket.join(`entity_relationships_${entity_id}`);
    }

    socket.emit('entity_watch_confirmed', {
      entity_id,
      include_relationships: !!include_relationships,
      timestamp: new Date().toISOString()
    });
  }

  handlePipelineWatch(socket, data) {
    const { document_id, stages } = data;
    const roomName = `pipeline_${document_id}`;
    
    socket.join(roomName);

    socket.emit('pipeline_watch_confirmed', {
      document_id,
      watched_stages: stages || ['all'],
      timestamp: new Date().toISOString()
    });
  }

  handleMonitoringStart(socket, data) {
    const { metrics, interval = 5000 } = data; // Default 5 second interval
    const client = this.connectedClients.get(socket.id);
    
    if (!client) return;

    // Start monitoring intervals for requested metrics
    const monitoringId = `monitoring_${socket.id}_${Date.now()}`;
    
    if (metrics.includes('system')) {
      client.systemMonitoring = setInterval(() => {
        this.sendSystemMetrics(socket);
      }, interval);
    }

    if (metrics.includes('processing')) {
      client.processingMonitoring = setInterval(() => {
        this.sendProcessingMetrics(socket);
      }, interval);
    }

    if (metrics.includes('database')) {
      client.databaseMonitoring = setInterval(() => {
        this.sendDatabaseMetrics(socket);
      }, interval * 2); // Less frequent for database metrics
    }

    socket.emit('monitoring_started', {
      monitoring_id: monitoringId,
      metrics,
      interval,
      timestamp: new Date().toISOString()
    });
  }

  handleMonitoringStop(socket, data) {
    const client = this.connectedClients.get(socket.id);
    
    if (!client) return;

    // Clear monitoring intervals
    if (client.systemMonitoring) {
      clearInterval(client.systemMonitoring);
      delete client.systemMonitoring;
    }
    if (client.processingMonitoring) {
      clearInterval(client.processingMonitoring);
      delete client.processingMonitoring;
    }
    if (client.databaseMonitoring) {
      clearInterval(client.databaseMonitoring);
      delete client.databaseMonitoring;
    }

    socket.emit('monitoring_stopped', {
      timestamp: new Date().toISOString()
    });
  }

  handleDisconnection(socket) {
    const client = this.connectedClients.get(socket.id);
    
    if (client) {
      // Clear any monitoring intervals
      if (client.systemMonitoring) clearInterval(client.systemMonitoring);
      if (client.processingMonitoring) clearInterval(client.processingMonitoring);
      if (client.databaseMonitoring) clearInterval(client.databaseMonitoring);
    }

    // Remove from rooms
    this.rooms.forEach((clients, roomName) => {
      clients.delete(socket.id);
      if (clients.size === 0) {
        this.rooms.delete(roomName);
      }
    });

    this.connectedClients.delete(socket.id);
  }

  // Event emission methods for different types of updates

  emitProcessingUpdate(data) {
    this.io.to('processing_updates').emit('processing_update', {
      ...data,
      timestamp: new Date().toISOString()
    });

    // Also emit to document-specific room if document_id is provided
    if (data.document_id) {
      this.io.to(`document_${data.document_id}`).emit('document_processing_update', {
        ...data,
        timestamp: new Date().toISOString()
      });
      
      this.io.to(`pipeline_${data.document_id}`).emit('pipeline_stage_update', {
        ...data,
        timestamp: new Date().toISOString()
      });
    }
  }

  emitDocumentChange(data) {
    this.io.to('document_changes').emit('document_change', {
      ...data,
      timestamp: new Date().toISOString()
    });

    // Emit to document-specific room
    if (data.document_id) {
      this.io.to(`document_${data.document_id}`).emit('document_update', {
        ...data,
        timestamp: new Date().toISOString()
      });
    }
  }

  emitEntityUpdate(data) {
    this.io.to('entity_updates').emit('entity_update', {
      ...data,
      timestamp: new Date().toISOString()
    });

    // Emit to entity-specific room
    if (data.entity?.id) {
      this.io.to(`entity_${data.entity.id}`).emit('entity_change', {
        ...data,
        timestamp: new Date().toISOString()
      });
    }

    // Also emit to knowledge graph updates
    this.io.to('knowledge_graph_updates').emit('knowledge_graph_change', {
      type: 'entity',
      ...data,
      timestamp: new Date().toISOString()
    });
  }

  emitRelationshipChange(data) {
    this.io.to('relationship_changes').emit('relationship_change', {
      ...data,
      timestamp: new Date().toISOString()
    });

    // Emit to related entity rooms
    if (data.relationship) {
      if (data.relationship.source) {
        this.io.to(`entity_relationships_${data.relationship.source}`).emit('related_entity_update', data);
      }
      if (data.relationship.target) {
        this.io.to(`entity_relationships_${data.relationship.target}`).emit('related_entity_update', data);
      }
    }

    // Also emit to knowledge graph updates
    this.io.to('knowledge_graph_updates').emit('knowledge_graph_change', {
      type: 'relationship',
      ...data,
      timestamp: new Date().toISOString()
    });
  }

  emitDecayAlert(data) {
    this.io.to('decay_alerts').emit('decay_alert', {
      ...data,
      timestamp: new Date().toISOString()
    });

    // Emit high urgency alerts to all connected clients
    if (data.urgency === 'high') {
      this.io.emit('critical_decay_alert', {
        ...data,
        timestamp: new Date().toISOString()
      });
    }
  }

  emitSystemHealth(data) {
    this.io.to('system_health').emit('system_health_update', {
      ...data,
      timestamp: new Date().toISOString()
    });

    // Emit critical system alerts to all clients
    if (data.status === 'critical' || data.alerts?.some(a => a.severity === 'critical')) {
      this.io.emit('critical_system_alert', {
        ...data,
        timestamp: new Date().toISOString()
      });
    }
  }

  // Real-time monitoring methods

  async sendSystemMetrics(socket) {
    try {
      const os = require('os');
      const metrics = {
        type: 'system_metrics',
        data: {
          cpu_load: os.loadavg()[0] / os.cpus().length,
          memory_usage: (os.totalmem() - os.freemem()) / os.totalmem(),
          uptime: process.uptime(),
          timestamp: new Date().toISOString()
        }
      };
      
      socket.emit('realtime_metrics', metrics);
    } catch (error) {
      console.error('Error sending system metrics:', error);
    }
  }

  async sendProcessingMetrics(socket) {
    try {
      // This would need access to the database service
      // For now, sending a placeholder structure
      const metrics = {
        type: 'processing_metrics',
        data: {
          queue_depth: 0, // Would be calculated from database
          active_tasks: 0,
          throughput_per_minute: 0,
          error_rate: 0,
          timestamp: new Date().toISOString()
        }
      };
      
      socket.emit('realtime_metrics', metrics);
    } catch (error) {
      console.error('Error sending processing metrics:', error);
    }
  }

  async sendDatabaseMetrics(socket) {
    try {
      const metrics = {
        type: 'database_metrics',
        data: {
          connections_active: 0, // Would be fetched from database
          connections_idle: 0,
          query_avg_duration: 0,
          timestamp: new Date().toISOString()
        }
      };
      
      socket.emit('realtime_metrics', metrics);
    } catch (error) {
      console.error('Error sending database metrics:', error);
    }
  }

  // Utility methods

  getConnectedClientsCount() {
    return this.connectedClients.size;
  }

  getClientSubscriptions(socketId) {
    const client = this.connectedClients.get(socketId);
    return client ? Array.from(client.subscriptions) : [];
  }

  getRoomSubscribers(roomName) {
    return this.rooms.get(roomName) ? Array.from(this.rooms.get(roomName)) : [];
  }

  broadcastToRoom(roomName, event, data) {
    this.io.to(roomName).emit(event, {
      ...data,
      timestamp: new Date().toISOString()
    });
  }

  // Cleanup inactive connections
  cleanupInactiveConnections() {
    const now = new Date();
    const INACTIVE_THRESHOLD = 5 * 60 * 1000; // 5 minutes

    this.connectedClients.forEach((client, socketId) => {
      if (now - client.lastActivity > INACTIVE_THRESHOLD) {
        console.log(`Cleaning up inactive connection: ${socketId}`);
        const socket = this.io.sockets.sockets.get(socketId);
        if (socket) {
          socket.disconnect(true);
        }
      }
    });
  }

  // Start cleanup interval
  startCleanupTask() {
    setInterval(() => {
      this.cleanupInactiveConnections();
    }, 60000); // Check every minute
  }

  getStatus() {
    return {
      connected_clients: this.connectedClients.size,
      active_rooms: this.rooms.size,
      total_subscriptions: Array.from(this.connectedClients.values())
        .reduce((sum, client) => sum + client.subscriptions.size, 0),
      room_details: Array.from(this.rooms.entries()).map(([room, clients]) => ({
        room,
        subscriber_count: clients.size
      }))
    };
  }
}

module.exports = WebSocketManager;