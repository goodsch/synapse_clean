/**
 * PostgreSQL Connection Pool
 * Manages PostgreSQL connections with pooling for optimal performance
 */

const { Pool } = require('pg');
const EventEmitter = require('events');

class PostgreSQLPool extends EventEmitter {
  constructor(config = {}) {
    super();

    this.config = {
      host: config.host || process.env.POSTGRES_HOST || 'localhost',
      port: config.port || parseInt(process.env.POSTGRES_PORT) || 5432,
      database: config.database || process.env.POSTGRES_DB || 'synapse',
      user: config.user || process.env.POSTGRES_USER || 'cortex',
      password: config.password || process.env.POSTGRES_PASSWORD || 'cortex',
      max: config.max || parseInt(process.env.POSTGRES_MAX_CONNECTIONS) || 20,
      min: config.min || parseInt(process.env.POSTGRES_MIN_CONNECTIONS) || 2,
      idleTimeoutMillis: config.idleTimeoutMillis || 30000,
      connectionTimeoutMillis: config.connectionTimeoutMillis || 5000,
      maxUses: config.maxUses || 7500,
    };

    this.pool = null;
    this.isConnected = false;
    this.metrics = {
      queries: 0,
      errors: 0,
      connections: 0,
      disconnections: 0,
    };
  }

  /**
   * Initialize the connection pool
   */
  async initialize() {
    if (this.pool) {
      return this.pool;
    }

    try {
      this.pool = new Pool(this.config);

      // Set up event handlers
      this.pool.on('connect', (client) => {
        this.metrics.connections++;
        this.emit('connect', client);
      });

      this.pool.on('remove', (client) => {
        this.metrics.disconnections++;
        this.emit('disconnect', client);
      });

      this.pool.on('error', (err, client) => {
        this.metrics.errors++;
        this.emit('error', err, client);
        console.error('Unexpected PostgreSQL pool error:', err);
      });

      // Test connection
      const client = await this.pool.connect();
      await client.query('SELECT NOW()');
      client.release();

      this.isConnected = true;
      this.emit('ready');

      console.log(`PostgreSQL pool initialized: ${this.config.host}:${this.config.port}/${this.config.database}`);
      return this.pool;
    } catch (error) {
      console.error('Failed to initialize PostgreSQL pool:', error);
      throw error;
    }
  }

  /**
   * Execute a query
   */
  async query(text, params) {
    if (!this.pool) {
      throw new Error('PostgreSQL pool not initialized. Call initialize() first.');
    }

    try {
      this.metrics.queries++;
      const result = await this.pool.query(text, params);
      return result;
    } catch (error) {
      this.metrics.errors++;
      throw error;
    }
  }

  /**
   * Get a client from the pool for transactions
   */
  async getClient() {
    if (!this.pool) {
      throw new Error('PostgreSQL pool not initialized. Call initialize() first.');
    }

    return await this.pool.connect();
  }

  /**
   * Execute a transaction
   */
  async transaction(callback) {
    const client = await this.getClient();

    try {
      await client.query('BEGIN');
      const result = await callback(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Health check
   */
  async healthCheck() {
    try {
      const result = await this.query('SELECT 1 as health');
      return {
        status: 'healthy',
        connected: this.isConnected,
        poolSize: this.pool.totalCount,
        idleConnections: this.pool.idleCount,
        waitingClients: this.pool.waitingCount,
        responseTime: result.duration || 0,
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
        database: this.config.database,
        maxConnections: this.config.max,
        minConnections: this.config.min,
      },
      pool: {
        totalCount: this.pool?.totalCount || 0,
        idleCount: this.pool?.idleCount || 0,
        waitingCount: this.pool?.waitingCount || 0,
      },
      metrics: this.metrics,
      isConnected: this.isConnected,
    };
  }

  /**
   * Close the pool
   */
  async close() {
    if (this.pool) {
      await this.pool.end();
      this.isConnected = false;
      this.pool = null;
      this.emit('closed');
      console.log('PostgreSQL pool closed');
    }
  }
}

module.exports = PostgreSQLPool;