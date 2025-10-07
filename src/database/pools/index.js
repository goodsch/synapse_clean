/**
 * Database Connection Pools Manager
 * Unified interface for all database connections with pooling
 */

const PostgreSQLPool = require('./postgres-pool');
const Neo4jPool = require('./neo4j-pool');
const RedisPool = require('./redis-pool');
const QdrantPool = require('./qdrant-pool');
const EventEmitter = require('events');

class DatabasePools extends EventEmitter {
  constructor(config = {}) {
    super();

    this.pools = {
      postgres: null,
      neo4j: null,
      redis: null,
      qdrant: null,
    };

    this.config = config;
    this.isInitialized = false;
  }

  /**
   * Initialize all database pools
   */
  async initializeAll() {
    if (this.isInitialized) {
      return this.pools;
    }

    const initPromises = [];

    try {
      // Initialize PostgreSQL
      console.log('Initializing PostgreSQL pool...');
      this.pools.postgres = new PostgreSQLPool(this.config.postgres);
      initPromises.push(
        this.pools.postgres.initialize().catch(err => {
          console.error('PostgreSQL initialization failed:', err.message);
          return null;
        })
      );

      // Initialize Neo4j
      console.log('Initializing Neo4j pool...');
      this.pools.neo4j = new Neo4jPool(this.config.neo4j);
      initPromises.push(
        this.pools.neo4j.initialize().catch(err => {
          console.error('Neo4j initialization failed:', err.message);
          return null;
        })
      );

      // Initialize Redis
      console.log('Initializing Redis pool...');
      this.pools.redis = new RedisPool(this.config.redis);
      initPromises.push(
        this.pools.redis.initialize().catch(err => {
          console.error('Redis initialization failed:', err.message);
          return null;
        })
      );

      // Initialize Qdrant
      console.log('Initializing Qdrant client...');
      this.pools.qdrant = new QdrantPool(this.config.qdrant);
      initPromises.push(
        this.pools.qdrant.initialize().catch(err => {
          console.error('Qdrant initialization failed:', err.message);
          return null;
        })
      );

      // Wait for all to complete
      await Promise.all(initPromises);

      this.isInitialized = true;
      this.emit('ready');

      console.log('All database pools initialized');
      return this.pools;
    } catch (error) {
      console.error('Failed to initialize database pools:', error);
      throw error;
    }
  }

  /**
   * Get PostgreSQL pool
   */
  getPostgres() {
    if (!this.pools.postgres) {
      throw new Error('PostgreSQL pool not initialized');
    }
    return this.pools.postgres;
  }

  /**
   * Get Neo4j pool
   */
  getNeo4j() {
    if (!this.pools.neo4j) {
      throw new Error('Neo4j pool not initialized');
    }
    return this.pools.neo4j;
  }

  /**
   * Get Redis pool
   */
  getRedis() {
    if (!this.pools.redis) {
      throw new Error('Redis pool not initialized');
    }
    return this.pools.redis;
  }

  /**
   * Get Qdrant client
   */
  getQdrant() {
    if (!this.pools.qdrant) {
      throw new Error('Qdrant client not initialized');
    }
    return this.pools.qdrant;
  }

  /**
   * Health check for all databases
   */
  async healthCheckAll() {
    const health = {
      timestamp: new Date().toISOString(),
      overall: 'healthy',
      databases: {},
    };

    const checks = [];

    if (this.pools.postgres) {
      checks.push(
        this.pools.postgres.healthCheck()
          .then(result => { health.databases.postgres = result; })
          .catch(err => {
            health.databases.postgres = { status: 'unhealthy', error: err.message };
            health.overall = 'degraded';
          })
      );
    }

    if (this.pools.neo4j) {
      checks.push(
        this.pools.neo4j.healthCheck()
          .then(result => { health.databases.neo4j = result; })
          .catch(err => {
            health.databases.neo4j = { status: 'unhealthy', error: err.message };
            health.overall = 'degraded';
          })
      );
    }

    if (this.pools.redis) {
      checks.push(
        this.pools.redis.healthCheck()
          .then(result => { health.databases.redis = result; })
          .catch(err => {
            health.databases.redis = { status: 'unhealthy', error: err.message };
            health.overall = 'degraded';
          })
      );
    }

    if (this.pools.qdrant) {
      checks.push(
        this.pools.qdrant.healthCheck()
          .then(result => { health.databases.qdrant = result; })
          .catch(err => {
            health.databases.qdrant = { status: 'unhealthy', error: err.message };
            health.overall = 'degraded';
          })
      );
    }

    await Promise.all(checks);

    // Check if any critical services are down
    const unhealthyCount = Object.values(health.databases)
      .filter(db => db.status === 'unhealthy').length;

    if (unhealthyCount >= 3) {
      health.overall = 'unhealthy';
    } else if (unhealthyCount > 0) {
      health.overall = 'degraded';
    }

    return health;
  }

  /**
   * Get statistics for all pools
   */
  getAllStats() {
    return {
      postgres: this.pools.postgres?.getStats() || null,
      neo4j: this.pools.neo4j?.getStats() || null,
      redis: this.pools.redis?.getStats() || null,
      qdrant: this.pools.qdrant?.getStats() || null,
      initialized: this.isInitialized,
    };
  }

  /**
   * Close all database connections
   */
  async closeAll() {
    const closePromises = [];

    if (this.pools.postgres) {
      closePromises.push(this.pools.postgres.close());
    }

    if (this.pools.neo4j) {
      closePromises.push(this.pools.neo4j.close());
    }

    if (this.pools.redis) {
      closePromises.push(this.pools.redis.close());
    }

    if (this.pools.qdrant) {
      closePromises.push(this.pools.qdrant.close());
    }

    await Promise.all(closePromises);

    this.isInitialized = false;
    this.emit('closed');

    console.log('All database pools closed');
  }
}

// Export singleton instance
const databasePools = new DatabasePools();

module.exports = {
  DatabasePools,
  PostgreSQLPool,
  Neo4jPool,
  RedisPool,
  QdrantPool,
  databasePools,
};