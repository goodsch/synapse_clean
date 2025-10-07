/**
 * Redis Connection Pool
 * Manages Redis connections with pooling for caching and session management
 */

const Redis = require('ioredis');
const EventEmitter = require('events');

class RedisPool extends EventEmitter {
  constructor(config = {}) {
    super();

    this.config = {
      host: config.host || process.env.REDIS_HOST || 'localhost',
      port: config.port || parseInt(process.env.REDIS_PORT) || 6380,
      password: config.password || process.env.REDIS_PASSWORD || undefined,
      db: config.db || parseInt(process.env.REDIS_DB) || 0,
      maxRetriesPerRequest: config.maxRetriesPerRequest || 3,
      enableReadyCheck: config.enableReadyCheck !== undefined ? config.enableReadyCheck : true,
      enableOfflineQueue: config.enableOfflineQueue !== undefined ? config.enableOfflineQueue : true,
      connectTimeout: config.connectTimeout ||
        parseInt(process.env.REDIS_SOCKET_CONNECT_TIMEOUT) * 1000 || 5000,
      lazyConnect: config.lazyConnect || false,
      maxReconnectionTime: config.maxReconnectionTime || 30000,
    };

    this.client = null;
    this.subscriber = null;
    this.isConnected = false;
    this.metrics = {
      commands: 0,
      errors: 0,
      reconnections: 0,
    };
  }

  /**
   * Initialize the Redis client
   */
  async initialize() {
    if (this.client) {
      return this.client;
    }

    try {
      // Main Redis client
      this.client = new Redis(this.config);

      // Set up event handlers
      this.client.on('connect', () => {
        console.log(`Redis client connected: ${this.config.host}:${this.config.port}`);
        this.isConnected = true;
        this.emit('connect');
      });

      this.client.on('ready', () => {
        this.emit('ready');
      });

      this.client.on('error', (error) => {
        this.metrics.errors++;
        this.emit('error', error);
        console.error('Redis client error:', error);
      });

      this.client.on('close', () => {
        this.isConnected = false;
        this.emit('close');
      });

      this.client.on('reconnecting', () => {
        this.metrics.reconnections++;
        this.emit('reconnecting');
      });

      // Wait for connection
      await this.client.ping();

      // Create subscriber client for pub/sub
      this.subscriber = this.client.duplicate();

      console.log(`Redis pool initialized: ${this.config.host}:${this.config.port}/${this.config.db}`);
      return this.client;
    } catch (error) {
      console.error('Failed to initialize Redis client:', error);
      throw error;
    }
  }

  /**
   * Get the Redis client
   */
  getClient() {
    if (!this.client) {
      throw new Error('Redis client not initialized. Call initialize() first.');
    }
    return this.client;
  }

  /**
   * Get the subscriber client for pub/sub
   */
  getSubscriber() {
    if (!this.subscriber) {
      throw new Error('Redis subscriber not initialized. Call initialize() first.');
    }
    return this.subscriber;
  }

  /**
   * Set a key-value pair
   */
  async set(key, value, ttl) {
    this.metrics.commands++;

    if (ttl) {
      return await this.client.setex(key, ttl, JSON.stringify(value));
    }
    return await this.client.set(key, JSON.stringify(value));
  }

  /**
   * Get a value by key
   */
  async get(key) {
    this.metrics.commands++;
    const value = await this.client.get(key);
    return value ? JSON.parse(value) : null;
  }

  /**
   * Delete a key
   */
  async del(key) {
    this.metrics.commands++;
    return await this.client.del(key);
  }

  /**
   * Check if key exists
   */
  async exists(key) {
    this.metrics.commands++;
    return await this.client.exists(key);
  }

  /**
   * Set expiration on a key
   */
  async expire(key, seconds) {
    this.metrics.commands++;
    return await this.client.expire(key, seconds);
  }

  /**
   * Increment a counter
   */
  async incr(key) {
    this.metrics.commands++;
    return await this.client.incr(key);
  }

  /**
   * Decrement a counter
   */
  async decr(key) {
    this.metrics.commands++;
    return await this.client.decr(key);
  }

  /**
   * Get multiple keys
   */
  async mget(...keys) {
    this.metrics.commands++;
    const values = await this.client.mget(...keys);
    return values.map(v => v ? JSON.parse(v) : null);
  }

  /**
   * Set multiple key-value pairs
   */
  async mset(keyValuePairs) {
    this.metrics.commands++;
    const args = [];
    for (const [key, value] of Object.entries(keyValuePairs)) {
      args.push(key, JSON.stringify(value));
    }
    return await this.client.mset(...args);
  }

  /**
   * Health check
   */
  async healthCheck() {
    try {
      const startTime = Date.now();
      await this.client.ping();
      const responseTime = Date.now() - startTime;

      const info = await this.client.info('stats');
      const lines = info.split('\r\n');
      const stats = {};

      lines.forEach(line => {
        const [key, value] = line.split(':');
        if (key && value) {
          stats[key] = value;
        }
      });

      return {
        status: 'healthy',
        connected: this.isConnected,
        responseTime,
        totalConnections: parseInt(stats.total_connections_received) || 0,
        totalCommands: parseInt(stats.total_commands_processed) || 0,
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        connected: false,
        error: error.message,
      };
    }
  }

  /**
   * Get pool statistics
   */
  getStats() {
    return {
      config: {
        host: this.config.host,
        port: this.config.port,
        db: this.config.db,
      },
      metrics: this.metrics,
      isConnected: this.isConnected,
    };
  }

  /**
   * Flush database (use with caution!)
   */
  async flushdb() {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Cannot flush database in production');
    }
    return await this.client.flushdb();
  }

  /**
   * Close the connection
   */
  async close() {
    if (this.client) {
      await this.client.quit();
      this.isConnected = false;
      this.client = null;
      this.emit('closed');
      console.log('Redis client closed');
    }

    if (this.subscriber) {
      await this.subscriber.quit();
      this.subscriber = null;
    }
  }
}

module.exports = RedisPool;