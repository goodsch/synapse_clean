/**
 * Database Monitor
 * Monitors database connections, pools, and performance
 */

const { EventEmitter } = require('events');

class DatabaseMonitor extends EventEmitter {
  constructor() {
    super();

    this.databases = {
      postgres: { status: 'unknown', pool: null },
      neo4j: { status: 'unknown', driver: null },
      qdrant: { status: 'unknown', client: null },
      redis: { status: 'unknown', client: null }
    };

    this.metrics = {
      postgres: { queries: 0, errors: 0, avgTime: 0 },
      neo4j: { queries: 0, errors: 0, avgTime: 0 },
      qdrant: { queries: 0, errors: 0, avgTime: 0 },
      redis: { queries: 0, errors: 0, avgTime: 0 }
    };

    this.checkInterval = null;
  }

  /**
   * Register database connection
   */
  register(name, connection, type = 'client') {
    if (this.databases[name]) {
      this.databases[name][type] = connection;
      this.databases[name].status = 'connected';
      console.log(`[DatabaseMonitor] Registered ${name} connection`);
    }
  }

  /**
   * Start monitoring
   */
  start(interval = 60000) {
    console.log('[DatabaseMonitor] Starting database monitoring...');

    this.checkInterval = setInterval(() => {
      this.checkHealth();
    }, interval);

    // Initial check
    this.checkHealth();
  }

  /**
   * Stop monitoring
   */
  stop() {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
    }
    console.log('[DatabaseMonitor] Stopped database monitoring');
  }

  /**
   * Check database health
   */
  async checkHealth() {
    const results = {};

    // Check PostgreSQL
    if (this.databases.postgres.pool) {
      try {
        const start = Date.now();
        const client = await this.databases.postgres.pool.connect();
        await client.query('SELECT 1');
        client.release();

        const time = Date.now() - start;
        results.postgres = {
          status: 'healthy',
          responseTime: time,
          poolSize: this.databases.postgres.pool.totalCount,
          idleCount: this.databases.postgres.pool.idleCount,
          waitingCount: this.databases.postgres.pool.waitingCount
        };
        this.databases.postgres.status = 'healthy';
      } catch (error) {
        results.postgres = {
          status: 'unhealthy',
          error: error.message
        };
        this.databases.postgres.status = 'unhealthy';
        this.emit('database-error', { name: 'postgres', error });
      }
    }

    // Check Redis
    if (this.databases.redis.client) {
      try {
        const start = Date.now();
        await this.databases.redis.client.ping();
        const time = Date.now() - start;

        results.redis = {
          status: 'healthy',
          responseTime: time
        };
        this.databases.redis.status = 'healthy';
      } catch (error) {
        results.redis = {
          status: 'unhealthy',
          error: error.message
        };
        this.databases.redis.status = 'unhealthy';
        this.emit('database-error', { name: 'redis', error });
      }
    }

    // Neo4j check (if driver available)
    if (this.databases.neo4j.driver) {
      try {
        const start = Date.now();
        const session = this.databases.neo4j.driver.session();
        await session.run('RETURN 1');
        await session.close();
        const time = Date.now() - start;

        results.neo4j = {
          status: 'healthy',
          responseTime: time
        };
        this.databases.neo4j.status = 'healthy';
      } catch (error) {
        results.neo4j = {
          status: 'unhealthy',
          error: error.message
        };
        this.databases.neo4j.status = 'unhealthy';
        this.emit('database-error', { name: 'neo4j', error });
      }
    }

    // Qdrant check (if client available)
    if (this.databases.qdrant.client) {
      try {
        const start = Date.now();
        await this.databases.qdrant.client.getCollections();
        const time = Date.now() - start;

        results.qdrant = {
          status: 'healthy',
          responseTime: time
        };
        this.databases.qdrant.status = 'healthy';
      } catch (error) {
        results.qdrant = {
          status: 'unhealthy',
          error: error.message
        };
        this.databases.qdrant.status = 'unhealthy';
        this.emit('database-error', { name: 'qdrant', error });
      }
    }

    this.emit('health-check-complete', results);
    return results;
  }

  /**
   * Record query
   */
  recordQuery(name, duration, success = true) {
    if (this.metrics[name]) {
      this.metrics[name].queries++;
      if (!success) {
        this.metrics[name].errors++;
      }

      // Update average time
      const prevAvg = this.metrics[name].avgTime;
      const count = this.metrics[name].queries;
      this.metrics[name].avgTime = (prevAvg * (count - 1) + duration) / count;
    }
  }

  /**
   * Get status summary
   */
  getStatus() {
    const summary = {
      overall: 'healthy',
      databases: {}
    };

    Object.keys(this.databases).forEach(name => {
      const db = this.databases[name];
      summary.databases[name] = {
        status: db.status,
        metrics: this.metrics[name]
      };

      if (db.status === 'unhealthy') {
        summary.overall = 'degraded';
      }
    });

    return summary;
  }
}

module.exports = DatabaseMonitor;
