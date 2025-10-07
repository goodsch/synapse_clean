/**
 * Mock WebSocket (Socket.io) implementation for testing
 * Provides mock Socket.io client and server for testing real-time features
 */

const { EventEmitter } = require('events');
const testData = require('../fixtures/testData');

/**
 * Mock Socket.io client
 */
class MockSocketClient extends EventEmitter {
  constructor() {
    super();
    this.connected = false;
    this.id = 'mock-socket-' + Date.now();
    this.rooms = new Set();
  }

  connect() {
    this.connected = true;
    setImmediate(() => this.emit('connect'));
    return this;
  }

  disconnect() {
    this.connected = false;
    setImmediate(() => this.emit('disconnect'));
    return this;
  }

  join(room) {
    this.rooms.add(room);
    return this;
  }

  leave(room) {
    this.rooms.delete(room);
    return this;
  }

  // Simulate receiving an event
  simulateEvent(event, data) {
    setImmediate(() => this.emit(event, data));
  }

  // Simulate processing events
  simulateProcessing(documentId) {
    const stages = [
      { stage: 'ingestion', progress: 0.1 },
      { stage: 'normalization', progress: 0.25 },
      { stage: 'parsing', progress: 0.4 },
      { stage: 'entity_extraction', progress: 0.6 },
      { stage: 'relationship_extraction', progress: 0.8 },
      { stage: 'completion', progress: 1.0 }
    ];

    this.simulateEvent('processing:start', {
      documentId,
      timestamp: new Date().toISOString()
    });

    stages.forEach((stage, index) => {
      setTimeout(() => {
        this.simulateEvent('processing:progress', {
          documentId,
          ...stage,
          timestamp: new Date().toISOString()
        });
      }, index * 100);
    });

    setTimeout(() => {
      this.simulateEvent('processing:complete', {
        documentId,
        result: testData.processingResults.success,
        timestamp: new Date().toISOString()
      });
    }, stages.length * 100 + 50);
  }

  // Simulate graph updates
  simulateGraphUpdate(action, data) {
    this.simulateEvent('graph:update', {
      action,
      ...data,
      timestamp: new Date().toISOString()
    });
  }

  // Simulate system health updates
  simulateHealthUpdate(status) {
    this.simulateEvent('system:health', {
      status,
      services: testData.apiResponses.health.services,
      timestamp: new Date().toISOString()
    });
  }
}

/**
 * Mock Socket.io server
 */
class MockSocketServer extends EventEmitter {
  constructor() {
    super();
    this.sockets = new Map();
    this.rooms = new Map();
  }

  addSocket(socket) {
    this.sockets.set(socket.id, socket);
    return this;
  }

  removeSocket(socketId) {
    this.sockets.delete(socketId);
    return this;
  }

  to(room) {
    return {
      emit: (event, data) => {
        this.sockets.forEach(socket => {
          if (socket.rooms.has(room)) {
            socket.simulateEvent(event, data);
          }
        });
      }
    };
  }

  emit(event, data) {
    this.sockets.forEach(socket => {
      socket.simulateEvent(event, data);
    });
  }
}

/**
 * Create mock Socket.io client
 */
function createMockSocketClient() {
  return new MockSocketClient();
}

/**
 * Create mock Socket.io server
 */
function createMockSocketServer() {
  return new MockSocketServer();
}

/**
 * Wait for socket event
 */
function waitForEvent(socket, event, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timeout waiting for event: ${event}`));
    }, timeout);

    socket.once(event, (data) => {
      clearTimeout(timer);
      resolve(data);
    });
  });
}

/**
 * Collect multiple events
 */
function collectEvents(socket, event, count, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const events = [];
    const timer = setTimeout(() => {
      reject(new Error(`Timeout collecting ${count} ${event} events. Received: ${events.length}`));
    }, timeout);

    const handler = (data) => {
      events.push(data);
      if (events.length >= count) {
        clearTimeout(timer);
        socket.off(event, handler);
        resolve(events);
      }
    };

    socket.on(event, handler);
  });
}

module.exports = {
  MockSocketClient,
  MockSocketServer,
  createMockSocketClient,
  createMockSocketServer,
  waitForEvent,
  collectEvents
};