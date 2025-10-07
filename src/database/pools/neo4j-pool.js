/**
 * Neo4j Connection Pool
 * Manages Neo4j graph database connections with pooling
 */

const neo4j = require('neo4j-driver');
const EventEmitter = require('events');

class Neo4jPool extends EventEmitter {
  constructor(config = {}) {
    super();

    this.config = {
      uri: config.uri || process.env.NEO4J_URI || 'bolt://localhost:7687',
      user: config.user || process.env.NEO4J_USER || 'neo4j',
      password: config.password || process.env.NEO4J_PASSWORD || 'cortexpassword',
      database: config.database || process.env.NEO4J_DATABASE || 'neo4j',
      maxConnectionLifetime: config.maxConnectionLifetime ||
        parseInt(process.env.NEO4J_MAX_CONNECTION_LIFETIME) || 3600,
      maxConnectionPoolSize: config.maxConnectionPoolSize ||
        parseInt(process.env.NEO4J_MAX_CONNECTION_POOL_SIZE) || 50,
      connectionAcquisitionTimeout: config.connectionAcquisitionTimeout ||
        parseInt(process.env.NEO4J_CONNECTION_ACQUISITION_TIMEOUT) || 60000,
      encrypted: config.encrypted !== undefined ? config.encrypted : false,
    };

    this.driver = null;
    this.isConnected = false;
    this.metrics = {
      queries: 0,
      errors: 0,
      sessions: 0,
    };
  }

  /**
   * Initialize the Neo4j driver
   */
  async initialize() {
    if (this.driver) {
      return this.driver;
    }

    try {
      const auth = neo4j.auth.basic(this.config.user, this.config.password);

      this.driver = neo4j.driver(this.config.uri, auth, {
        maxConnectionLifetime: this.config.maxConnectionLifetime * 1000,
        maxConnectionPoolSize: this.config.maxConnectionPoolSize,
        connectionAcquisitionTimeout: this.config.connectionAcquisitionTimeout,
        encrypted: this.config.encrypted ? 'ENCRYPTION_ON' : 'ENCRYPTION_OFF',
        trust: 'TRUST_ALL_CERTIFICATES',
        disableLosslessIntegers: true,
      });

      // Verify connectivity
      await this.driver.verifyConnectivity();

      this.isConnected = true;
      this.emit('ready');

      console.log(`Neo4j driver initialized: ${this.config.uri}`);
      return this.driver;
    } catch (error) {
      console.error('Failed to initialize Neo4j driver:', error);
      throw error;
    }
  }

  /**
   * Get a new session
   */
  getSession(options = {}) {
    if (!this.driver) {
      throw new Error('Neo4j driver not initialized. Call initialize() first.');
    }

    this.metrics.sessions++;

    return this.driver.session({
      database: options.database || this.config.database,
      defaultAccessMode: options.accessMode || neo4j.session.WRITE,
    });
  }

  /**
   * Execute a read query
   */
  async read(cypher, params = {}) {
    const session = this.getSession({ accessMode: neo4j.session.READ });

    try {
      this.metrics.queries++;
      const result = await session.run(cypher, params);
      return result.records.map(record => record.toObject());
    } catch (error) {
      this.metrics.errors++;
      throw error;
    } finally {
      await session.close();
    }
  }

  /**
   * Execute a write query
   */
  async write(cypher, params = {}) {
    const session = this.getSession({ accessMode: neo4j.session.WRITE });

    try {
      this.metrics.queries++;
      const result = await session.run(cypher, params);
      return result.records.map(record => record.toObject());
    } catch (error) {
      this.metrics.errors++;
      throw error;
    } finally {
      await session.close();
    }
  }

  /**
   * Execute a transaction
   */
  async transaction(callback, accessMode = neo4j.session.WRITE) {
    const session = this.getSession({ accessMode });

    try {
      return await session.executeWrite(async (tx) => {
        return await callback(tx);
      });
    } catch (error) {
      this.metrics.errors++;
      throw error;
    } finally {
      await session.close();
    }
  }

  /**
   * Health check
   */
  async healthCheck() {
    try {
      const session = this.getSession({ accessMode: neo4j.session.READ });
      const startTime = Date.now();

      await session.run('RETURN 1 as health');
      await session.close();

      const responseTime = Date.now() - startTime;

      return {
        status: 'healthy',
        connected: this.isConnected,
        responseTime,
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
        uri: this.config.uri,
        database: this.config.database,
        maxConnectionPoolSize: this.config.maxConnectionPoolSize,
        maxConnectionLifetime: this.config.maxConnectionLifetime,
      },
      metrics: this.metrics,
      isConnected: this.isConnected,
    };
  }

  /**
   * Close the driver
   */
  async close() {
    if (this.driver) {
      await this.driver.close();
      this.isConnected = false;
      this.driver = null;
      this.emit('closed');
      console.log('Neo4j driver closed');
    }
  }
}

module.exports = Neo4jPool;