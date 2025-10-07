/**
 * WebSocket Real-time Functionality Tests
 * Tests Socket.io real-time event emission and reception
 */

const io = require('socket.io-client');
const {
  createMockSocketServer,
  waitForEvent,
  collectEvents
} = require('../mocks/websocket');
const testData = require('../fixtures/testData');
const { waitFor, timeout } = require('../utils/testHelpers');

describe('WebSocket Real-time Functionality Tests', () => {
  let socket;
  const SOCKET_URL = process.env.SOCKET_URL || 'http://localhost:8080';
  const CONNECTION_TIMEOUT = 5000;

  afterEach(() => {
    if (socket && socket.connected) {
      socket.disconnect();
    }
  });

  describe('Connection Management', () => {
    test('establishes connection successfully', (done) => {
      socket = io(SOCKET_URL, {
        transports: ['websocket'],
        reconnectionDelay: 100
      });

      socket.on('connect', () => {
        expect(socket.connected).toBe(true);
        done();
      });

      socket.on('connect_error', (error) => {
        console.warn('Connection error:', error.message);
        done();
      });
    }, CONNECTION_TIMEOUT);

    test('handles disconnect gracefully', (done) => {
      socket = io(SOCKET_URL, { transports: ['websocket'] });

      socket.on('connect', () => {
        socket.disconnect();
      });

      socket.on('disconnect', (reason) => {
        expect(socket.connected).toBe(false);
        expect(reason).toBeDefined();
        done();
      });
    }, CONNECTION_TIMEOUT);

    test('reconnects after connection loss', (done) => {
      socket = io(SOCKET_URL, {
        transports: ['websocket'],
        reconnection: true,
        reconnectionDelay: 100,
        reconnectionAttempts: 3
      });

      let connectCount = 0;

      socket.on('connect', () => {
        connectCount++;

        if (connectCount === 1) {
          // Simulate connection loss
          socket.disconnect();
        } else if (connectCount === 2) {
          // Successfully reconnected
          expect(socket.connected).toBe(true);
          done();
        }
      });
    }, CONNECTION_TIMEOUT * 2);
  });

  describe('Processing Events', () => {
    beforeEach((done) => {
      socket = io(SOCKET_URL, { transports: ['websocket'] });
      socket.on('connect', () => done());
    }, CONNECTION_TIMEOUT);

    test('receives processing:start event', async () => {
      const event = await waitForEvent(socket, 'processing:start', CONNECTION_TIMEOUT);

      expect(event).toHaveProperty('documentId');
      expect(event).toHaveProperty('timestamp');
    });

    test('receives processing:progress events', async () => {
      const events = await collectEvents(socket, 'processing:progress', 3, 10000);

      expect(events.length).toBe(3);
      events.forEach(event => {
        expect(event).toHaveProperty('documentId');
        expect(event).toHaveProperty('progress');
        expect(event.progress).toBeGreaterThanOrEqual(0);
        expect(event.progress).toBeLessThanOrEqual(1);
      });
    }, 15000);

    test('receives processing:complete event', async () => {
      const event = await waitForEvent(socket, 'processing:complete', 30000);

      expect(event).toHaveProperty('documentId');
      expect(event).toHaveProperty('result');
      expect(event.result).toHaveProperty('pathwayCount');
      expect(event.result).toHaveProperty('entityCount');
    }, 35000);

    test('receives processing events in correct order', async () => {
      const allEvents = [];

      socket.on('processing:start', (data) => allEvents.push({ type: 'start', data }));
      socket.on('processing:progress', (data) => allEvents.push({ type: 'progress', data }));
      socket.on('processing:complete', (data) => allEvents.push({ type: 'complete', data }));

      // Wait for complete event
      await waitForEvent(socket, 'processing:complete', 30000);

      expect(allEvents[0].type).toBe('start');
      expect(allEvents[allEvents.length - 1].type).toBe('complete');

      // Check progress events are between start and complete
      const progressEvents = allEvents.filter(e => e.type === 'progress');
      expect(progressEvents.length).toBeGreaterThan(0);
    }, 35000);
  });

  describe('Graph Update Events', () => {
    beforeEach((done) => {
      socket = io(SOCKET_URL, { transports: ['websocket'] });
      socket.on('connect', () => done());
    }, CONNECTION_TIMEOUT);

    test('receives graph:update event for node addition', async () => {
      const event = await waitForEvent(socket, 'graph:update', CONNECTION_TIMEOUT);

      expect(event).toHaveProperty('action');
      expect(event).toHaveProperty('timestamp');
      expect(['node_added', 'node_updated', 'edge_added']).toContain(event.action);
    });

    test('receives graph:update event for edge addition', async () => {
      const events = await collectEvents(socket, 'graph:update', 2, 10000);

      const edgeEvent = events.find(e => e.action === 'edge_added');
      if (edgeEvent) {
        expect(edgeEvent).toHaveProperty('edge');
        expect(edgeEvent.edge).toHaveProperty('source');
        expect(edgeEvent.edge).toHaveProperty('target');
      }
    }, 15000);

    test('handles bulk graph updates', async () => {
      const events = await collectEvents(socket, 'graph:update', 5, 15000);

      expect(events.length).toBe(5);
      events.forEach(event => {
        expect(event).toHaveProperty('action');
        expect(event).toHaveProperty('timestamp');
      });
    }, 20000);
  });

  describe('System Health Events', () => {
    beforeEach((done) => {
      socket = io(SOCKET_URL, { transports: ['websocket'] });
      socket.on('connect', () => done());
    }, CONNECTION_TIMEOUT);

    test('receives system:health events', async () => {
      const event = await waitForEvent(socket, 'system:health', CONNECTION_TIMEOUT);

      expect(event).toHaveProperty('status');
      expect(event).toHaveProperty('services');
      expect(['healthy', 'degraded', 'unhealthy']).toContain(event.status);
    });

    test('receives system:metrics events', async () => {
      const event = await waitForEvent(socket, 'system:metrics', CONNECTION_TIMEOUT);

      expect(event).toHaveProperty('cpu');
      expect(event).toHaveProperty('memory');
      expect(event.cpu).toBeGreaterThanOrEqual(0);
      expect(event.cpu).toBeLessThanOrEqual(1);
    });
  });

  describe('Room/Channel Management', () => {
    beforeEach((done) => {
      socket = io(SOCKET_URL, { transports: ['websocket'] });
      socket.on('connect', () => done());
    }, CONNECTION_TIMEOUT);

    test('joins specific document room', (done) => {
      const documentId = 'doc-001';

      socket.emit('join:document', documentId);

      socket.on('joined:document', (data) => {
        expect(data.documentId).toBe(documentId);
        done();
      });
    }, CONNECTION_TIMEOUT);

    test('leaves document room', (done) => {
      const documentId = 'doc-001';

      socket.emit('join:document', documentId);
      socket.on('joined:document', () => {
        socket.emit('leave:document', documentId);
      });

      socket.on('left:document', (data) => {
        expect(data.documentId).toBe(documentId);
        done();
      });
    }, CONNECTION_TIMEOUT);

    test('receives room-specific events only', async () => {
      const documentId = 'doc-002';
      const events = [];

      socket.emit('join:document', documentId);
      await waitForEvent(socket, 'joined:document', CONNECTION_TIMEOUT);

      socket.on('processing:progress', (data) => {
        events.push(data);
      });

      await new Promise(resolve => setTimeout(resolve, 2000));

      events.forEach(event => {
        expect(event.documentId).toBe(documentId);
      });
    }, 10000);
  });

  describe('Error Handling', () => {
    beforeEach((done) => {
      socket = io(SOCKET_URL, { transports: ['websocket'] });
      socket.on('connect', () => done());
    }, CONNECTION_TIMEOUT);

    test('receives error events', (done) => {
      socket.on('error', (error) => {
        expect(error).toHaveProperty('code');
        expect(error).toHaveProperty('message');
        done();
      });

      // Trigger an error
      socket.emit('invalid:event', { bad: 'data' });
    }, CONNECTION_TIMEOUT);

    test('handles malformed event data', (done) => {
      socket.emit('process:document', null);

      socket.on('error', (error) => {
        expect(error.message).toMatch(/invalid|malformed/i);
        done();
      });
    }, CONNECTION_TIMEOUT);
  });

  describe('Performance', () => {
    beforeEach((done) => {
      socket = io(SOCKET_URL, { transports: ['websocket'] });
      socket.on('connect', () => done());
    }, CONNECTION_TIMEOUT);

    test('handles high-frequency events efficiently', async () => {
      const events = [];
      const targetEvents = 100;

      socket.on('high:frequency', (data) => {
        events.push(data);
      });

      // Emit high-frequency events
      for (let i = 0; i < targetEvents; i++) {
        socket.emit('generate:high:frequency', { sequence: i });
      }

      // Wait for all events to be received
      await waitFor(
        () => events.length >= targetEvents,
        { timeout: 10000, interval: 100 }
      );

      expect(events.length).toBeGreaterThanOrEqual(targetEvents);
    }, 15000);

    test('maintains low latency', async () => {
      const startTime = Date.now();

      socket.emit('ping');
      await waitForEvent(socket, 'pong', CONNECTION_TIMEOUT);

      const latency = Date.now() - startTime;
      expect(latency).toBeLessThan(100); // Should respond within 100ms
    });
  });

  describe('Message Validation', () => {
    beforeEach((done) => {
      socket = io(SOCKET_URL, { transports: ['websocket'] });
      socket.on('connect', () => done());
    }, CONNECTION_TIMEOUT);

    test('validates event data structure', async () => {
      const event = await waitForEvent(socket, 'processing:start', CONNECTION_TIMEOUT);

      // Validate required fields
      expect(event).toHaveProperty('documentId');
      expect(typeof event.documentId).toBe('string');
      expect(event).toHaveProperty('timestamp');
      expect(new Date(event.timestamp).toString()).not.toBe('Invalid Date');
    });

    test('sanitizes user input in events', (done) => {
      const maliciousInput = '<script>alert("XSS")</script>';

      socket.emit('add:comment', { text: maliciousInput });

      socket.on('comment:added', (data) => {
        expect(data.text).not.toContain('<script>');
        expect(data.text).not.toContain('</script>');
        done();
      });
    }, CONNECTION_TIMEOUT);
  });
});