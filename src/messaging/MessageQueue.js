/**
 * Message Queue Manager
 * Handles Redis-based messaging for inter-service communication
 */

const Redis = require('ioredis');
const EventEmitter = require('events');

class MessageQueue extends EventEmitter {
  constructor(config) {
    super();
    this.config = config;
    this.publisher = null;
    this.subscriber = null;
    this.isConnected = false;
    this.subscriptions = new Map();
    this.messageHandlers = new Map();
    this.metrics = {
      published: 0,
      received: 0,
      failed: 0
    };
  }

  /**
   * Initialize Redis connections
   */
  async initialize() {
    try {
      // Create publisher connection
      this.publisher = new Redis({
        host: this.config.host,
        port: this.config.port,
        password: this.config.password,
        db: this.config.db,
        keyPrefix: this.config.keyPrefix + this.config.queuePrefix,
        connectTimeout: this.config.connectTimeout,
        lazyConnect: this.config.lazyConnect,
        maxRetriesPerRequest: this.config.maxRetriesPerRequest,
        retryDelayOnFailover: this.config.retryDelayOnFailover
      });

      // Create subscriber connection  
      this.subscriber = new Redis({
        host: this.config.host,
        port: this.config.port,
        password: this.config.password,
        db: this.config.db,
        keyPrefix: this.config.keyPrefix + this.config.queuePrefix,
        connectTimeout: this.config.connectTimeout,
        lazyConnect: this.config.lazyConnect,
        maxRetriesPerRequest: this.config.maxRetriesPerRequest,
        retryDelayOnFailover: this.config.retryDelayOnFailover
      });

      // Wait for connections
      await Promise.all([
        this.publisher.connect(),
        this.subscriber.connect()
      ]);

      this.isConnected = true;

      // Setup error handling
      this.publisher.on('error', (error) => {
        this.emit('error', { type: 'publisher', error });
      });

      this.subscriber.on('error', (error) => {
        this.emit('error', { type: 'subscriber', error });
      });

      // Setup message handling
      this.subscriber.on('message', (channel, message) => {
        this.handleMessage(channel, message);
      });

      this.subscriber.on('pmessage', (pattern, channel, message) => {
        this.handlePatternMessage(pattern, channel, message);
      });

      this.emit('connected');
      return true;

    } catch (error) {
      this.emit('error', { type: 'initialization', error });
      throw error;
    }
  }

  /**
   * Publish message to channel
   */
  async publish(channel, data, options = {}) {
    if (!this.isConnected) {
      throw new Error('Message queue not connected');
    }

    try {
      const message = {
        id: this.generateMessageId(),
        timestamp: new Date().toISOString(),
        data,
        metadata: options.metadata || {},
        ...options
      };

      const serialized = JSON.stringify(message);
      const result = await this.publisher.publish(channel, serialized);
      
      this.metrics.published++;
      this.emit('message:published', { channel, message, subscribers: result });
      
      return message.id;

    } catch (error) {
      this.metrics.failed++;
      this.emit('error', { type: 'publish', channel, error });
      throw error;
    }
  }

  /**
   * Subscribe to channel
   */
  async subscribe(channel, handler) {
    if (!this.isConnected) {
      throw new Error('Message queue not connected');
    }

    try {
      await this.subscriber.subscribe(channel);
      
      this.subscriptions.set(channel, {
        type: 'channel',
        handler,
        subscribedAt: new Date()
      });

      this.messageHandlers.set(channel, handler);
      this.emit('subscribed', { channel, type: 'channel' });

    } catch (error) {
      this.emit('error', { type: 'subscribe', channel, error });
      throw error;
    }
  }

  /**
   * Subscribe to pattern
   */
  async psubscribe(pattern, handler) {
    if (!this.isConnected) {
      throw new Error('Message queue not connected');
    }

    try {
      await this.subscriber.psubscribe(pattern);
      
      this.subscriptions.set(pattern, {
        type: 'pattern',
        handler,
        subscribedAt: new Date()
      });

      this.messageHandlers.set(pattern, handler);
      this.emit('subscribed', { pattern, type: 'pattern' });

    } catch (error) {
      this.emit('error', { type: 'psubscribe', pattern, error });
      throw error;
    }
  }

  /**
   * Unsubscribe from channel
   */
  async unsubscribe(channel) {
    if (!this.isConnected) {
      throw new Error('Message queue not connected');
    }

    try {
      await this.subscriber.unsubscribe(channel);
      
      this.subscriptions.delete(channel);
      this.messageHandlers.delete(channel);
      this.emit('unsubscribed', { channel });

    } catch (error) {
      this.emit('error', { type: 'unsubscribe', channel, error });
      throw error;
    }
  }

  /**
   * Unsubscribe from pattern
   */
  async punsubscribe(pattern) {
    if (!this.isConnected) {
      throw new Error('Message queue not connected');
    }

    try {
      await this.subscriber.punsubscribe(pattern);
      
      this.subscriptions.delete(pattern);
      this.messageHandlers.delete(pattern);
      this.emit('unsubscribed', { pattern });

    } catch (error) {
      this.emit('error', { type: 'punsubscribe', pattern, error });
      throw error;
    }
  }

  /**
   * Handle incoming messages
   */
  async handleMessage(channel, message) {
    try {
      const handler = this.messageHandlers.get(channel);
      if (!handler) {
        return;
      }

      const parsedMessage = JSON.parse(message);
      this.metrics.received++;

      this.emit('message:received', { channel, message: parsedMessage });
      
      // Execute handler with error handling
      try {
        await handler(parsedMessage, channel);
      } catch (handlerError) {
        this.emit('message:handler-error', { channel, message: parsedMessage, error: handlerError });
      }

    } catch (error) {
      this.metrics.failed++;
      this.emit('message:parse-error', { channel, message, error });
    }
  }

  /**
   * Handle incoming pattern messages
   */
  async handlePatternMessage(pattern, channel, message) {
    try {
      const handler = this.messageHandlers.get(pattern);
      if (!handler) {
        return;
      }

      const parsedMessage = JSON.parse(message);
      this.metrics.received++;

      this.emit('message:pattern-received', { pattern, channel, message: parsedMessage });
      
      // Execute handler with error handling
      try {
        await handler(parsedMessage, channel, pattern);
      } catch (handlerError) {
        this.emit('message:handler-error', { pattern, channel, message: parsedMessage, error: handlerError });
      }

    } catch (error) {
      this.metrics.failed++;
      this.emit('message:parse-error', { pattern, channel, message, error });
    }
  }

  /**
   * Push message to list (queue)
   */
  async pushToQueue(queueName, data, options = {}) {
    if (!this.isConnected) {
      throw new Error('Message queue not connected');
    }

    try {
      const message = {
        id: this.generateMessageId(),
        timestamp: new Date().toISOString(),
        data,
        metadata: options.metadata || {},
        priority: options.priority || 0,
        ...options
      };

      const serialized = JSON.stringify(message);
      const direction = options.priority && options.priority > 0 ? 'lpush' : 'rpush';
      
      await this.publisher[direction](queueName, serialized);
      this.emit('message:queued', { queue: queueName, message });
      
      return message.id;

    } catch (error) {
      this.emit('error', { type: 'queue-push', queue: queueName, error });
      throw error;
    }
  }

  /**
   * Pop message from queue
   */
  async popFromQueue(queueName, timeout = 0) {
    if (!this.isConnected) {
      throw new Error('Message queue not connected');
    }

    try {
      const result = timeout > 0 
        ? await this.subscriber.blpop(queueName, timeout)
        : await this.subscriber.lpop(queueName);

      if (!result) {
        return null;
      }

      const messageData = Array.isArray(result) ? result[1] : result;
      const message = JSON.parse(messageData);
      
      this.emit('message:dequeued', { queue: queueName, message });
      return message;

    } catch (error) {
      this.emit('error', { type: 'queue-pop', queue: queueName, error });
      throw error;
    }
  }

  /**
   * Get queue length
   */
  async getQueueLength(queueName) {
    if (!this.isConnected) {
      throw new Error('Message queue not connected');
    }

    return await this.publisher.llen(queueName);
  }

  /**
   * Clear queue
   */
  async clearQueue(queueName) {
    if (!this.isConnected) {
      throw new Error('Message queue not connected');
    }

    return await this.publisher.del(queueName);
  }

  /**
   * Set key-value pair with expiration
   */
  async set(key, value, ttl = null) {
    if (!this.isConnected) {
      throw new Error('Message queue not connected');
    }

    const serialized = typeof value === 'string' ? value : JSON.stringify(value);
    
    if (ttl) {
      return await this.publisher.setex(key, ttl, serialized);
    } else {
      return await this.publisher.set(key, serialized);
    }
  }

  /**
   * Get value by key
   */
  async get(key) {
    if (!this.isConnected) {
      throw new Error('Message queue not connected');
    }

    const value = await this.publisher.get(key);
    
    if (!value) {
      return null;
    }

    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }

  /**
   * Delete key
   */
  async del(key) {
    if (!this.isConnected) {
      throw new Error('Message queue not connected');
    }

    return await this.publisher.del(key);
  }

  /**
   * Check if key exists
   */
  async exists(key) {
    if (!this.isConnected) {
      throw new Error('Message queue not connected');
    }

    return (await this.publisher.exists(key)) === 1;
  }

  /**
   * Set expiration for key
   */
  async expire(key, ttl) {
    if (!this.isConnected) {
      throw new Error('Message queue not connected');
    }

    return await this.publisher.expire(key, ttl);
  }

  /**
   * Health check
   */
  async healthCheck() {
    if (!this.isConnected) {
      return false;
    }

    try {
      await this.publisher.ping();
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Get metrics
   */
  getMetrics() {
    return {
      ...this.metrics,
      subscriptions: this.subscriptions.size,
      connected: this.isConnected,
      redis: {
        publisher: this.publisher ? {
          status: this.publisher.status,
          commandQueue: this.publisher.commandQueue?.length || 0
        } : null,
        subscriber: this.subscriber ? {
          status: this.subscriber.status,
          commandQueue: this.subscriber.commandQueue?.length || 0
        } : null
      }
    };
  }

  /**
   * Get subscription info
   */
  getSubscriptions() {
    return Array.from(this.subscriptions.entries()).map(([key, subscription]) => ({
      key,
      type: subscription.type,
      subscribedAt: subscription.subscribedAt
    }));
  }

  /**
   * Generate unique message ID
   */
  generateMessageId() {
    return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Close connections
   */
  async close() {
    try {
      if (this.publisher) {
        await this.publisher.quit();
      }
      
      if (this.subscriber) {
        await this.subscriber.quit();
      }

      this.isConnected = false;
      this.subscriptions.clear();
      this.messageHandlers.clear();
      
      this.emit('disconnected');

    } catch (error) {
      this.emit('error', { type: 'close', error });
    }
  }

  /**
   * Get connection status
   */
  getStatus() {
    return {
      connected: this.isConnected,
      subscriptions: this.subscriptions.size,
      metrics: this.metrics,
      publisher: this.publisher ? this.publisher.status : 'disconnected',
      subscriber: this.subscriber ? this.subscriber.status : 'disconnected'
    };
  }
}

module.exports = MessageQueue;