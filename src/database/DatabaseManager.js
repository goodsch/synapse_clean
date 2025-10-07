/**
 * Database Manager
 * Handles PostgreSQL connections, migrations, and schema management
 */

const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
const EventEmitter = require('events');

class DatabaseManager extends EventEmitter {
  constructor(config) {
    super();
    this.config = config;
    this.pool = null;
    this.isConnected = false;
    this.migrationVersion = 0;
    this.schemas = config.schemas || {
      knowledge: 'knowledge',
      documents: 'documents',
      users: 'users', 
      analytics: 'analytics'
    };
  }

  /**
   * Initialize database connection and setup
   */
  async initialize() {
    try {
      // Create connection pool
      this.pool = new Pool({
        host: this.config.host,
        port: this.config.port,
        database: this.config.name,
        user: this.config.user,
        password: this.config.password,
        ssl: this.config.ssl,
        min: this.config.pool.min,
        max: this.config.pool.max,
        acquireTimeoutMillis: this.config.pool.acquire,
        idleTimeoutMillis: this.config.pool.idle
      });

      // Test connection
      const client = await this.pool.connect();
      client.release();

      this.isConnected = true;
      this.emit('connected');

      // Setup error handling
      this.pool.on('error', (err) => {
        this.emit('error', err);
      });

      // Create schemas if they don't exist
      await this.createSchemas();

      // Check migration status
      await this.initializeMigrations();

      return true;
    } catch (error) {
      this.emit('error', error);
      throw error;
    }
  }

  /**
   * Create database schemas
   */
  async createSchemas() {
    const client = await this.pool.connect();
    
    try {
      for (const [name, schema] of Object.entries(this.schemas)) {
        await client.query(`CREATE SCHEMA IF NOT EXISTS ${schema}`);
      }

      // Create extensions
      await client.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');
      await client.query('CREATE EXTENSION IF NOT EXISTS "pg_trgm"');

    } finally {
      client.release();
    }
  }

  /**
   * Initialize migration tracking
   */
  async initializeMigrations() {
    const client = await this.pool.connect();
    
    try {
      // Create migrations table
      await client.query(`
        CREATE TABLE IF NOT EXISTS public.migrations (
          id SERIAL PRIMARY KEY,
          version INTEGER NOT NULL UNIQUE,
          name VARCHAR(255) NOT NULL,
          applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);

      // Get current migration version
      const result = await client.query(
        'SELECT MAX(version) as version FROM public.migrations'
      );
      
      this.migrationVersion = result.rows[0].version || 0;
      
    } finally {
      client.release();
    }
  }

  /**
   * Run pending migrations
   */
  async runMigrations() {
    const migrationsDir = path.join(__dirname, 'migrations');
    
    if (!fs.existsSync(migrationsDir)) {
      fs.mkdirSync(migrationsDir, { recursive: true });
      await this.createInitialMigrations();
    }

    const migrationFiles = fs.readdirSync(migrationsDir)
      .filter(file => file.endsWith('.sql'))
      .sort();

    const client = await this.pool.connect();
    
    try {
      await client.query('BEGIN');

      for (const file of migrationFiles) {
        const version = parseInt(file.split('_')[0]);
        
        if (version <= this.migrationVersion) continue;

        const migrationSql = fs.readFileSync(
          path.join(migrationsDir, file), 
          'utf8'
        );

        await client.query(migrationSql);
        
        await client.query(
          'INSERT INTO public.migrations (version, name) VALUES ($1, $2)',
          [version, file]
        );

        this.migrationVersion = version;
        this.emit('migration-applied', { version, name: file });
      }

      await client.query('COMMIT');
      
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Create initial database schema migrations
   */
  async createInitialMigrations() {
    const migrationsDir = path.join(__dirname, 'migrations');
    
    // Migration 001: Core knowledge graph schema
    const migration001 = `
-- Migration 001: Core Knowledge Graph Schema
-- Created: ${new Date().toISOString()}

-- Knowledge graph entities
CREATE TABLE IF NOT EXISTS knowledge.entities (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(500) NOT NULL,
  type VARCHAR(100) NOT NULL,
  description TEXT,
  properties JSONB DEFAULT '{}',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Knowledge graph relationships
CREATE TABLE IF NOT EXISTS knowledge.relationships (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  from_entity_id UUID REFERENCES knowledge.entities(id) ON DELETE CASCADE,
  to_entity_id UUID REFERENCES knowledge.entities(id) ON DELETE CASCADE,
  relationship_type VARCHAR(100) NOT NULL,
  weight DECIMAL(5,4) DEFAULT 1.0,
  properties JSONB DEFAULT '{}',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Concepts and topics
CREATE TABLE IF NOT EXISTS knowledge.concepts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(500) NOT NULL,
  definition TEXT,
  domain VARCHAR(200),
  confidence DECIMAL(3,2) DEFAULT 0.0,
  vector VECTOR(768), -- For embeddings
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_entities_type ON knowledge.entities(type);
CREATE INDEX IF NOT EXISTS idx_entities_name ON knowledge.entities USING gin(name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_relationships_from ON knowledge.relationships(from_entity_id);
CREATE INDEX IF NOT EXISTS idx_relationships_to ON knowledge.relationships(to_entity_id);
CREATE INDEX IF NOT EXISTS idx_concepts_domain ON knowledge.concepts(domain);
CREATE INDEX IF NOT EXISTS idx_concepts_name ON knowledge.concepts USING gin(name gin_trgm_ops);
`;

    // Migration 002: Documents and processing schema
    const migration002 = `
-- Migration 002: Documents and Processing Schema
-- Created: ${new Date().toISOString()}

-- Document storage
CREATE TABLE IF NOT EXISTS documents.documents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title VARCHAR(1000) NOT NULL,
  content TEXT,
  content_type VARCHAR(100) NOT NULL,
  file_path VARCHAR(2000),
  file_size BIGINT,
  checksum VARCHAR(64),
  status VARCHAR(50) DEFAULT 'uploaded',
  processing_status VARCHAR(50) DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  processed_at TIMESTAMP
);

-- Document overlays (metadata and annotations)
CREATE TABLE IF NOT EXISTS documents.overlays (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  document_id UUID REFERENCES documents.documents(id) ON DELETE CASCADE,
  overlay_type VARCHAR(100) NOT NULL,
  span_start INTEGER,
  span_end INTEGER,
  properties JSONB DEFAULT '{}',
  confidence DECIMAL(3,2) DEFAULT 1.0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Processing tasks
CREATE TABLE IF NOT EXISTS documents.processing_tasks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  document_id UUID REFERENCES documents.documents(id) ON DELETE CASCADE,
  task_type VARCHAR(100) NOT NULL,
  status VARCHAR(50) DEFAULT 'pending',
  progress DECIMAL(5,2) DEFAULT 0.0,
  result JSONB,
  error_message TEXT,
  started_at TIMESTAMP,
  completed_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_documents_status ON documents.documents(status);
CREATE INDEX IF NOT EXISTS idx_documents_processing_status ON documents.documents(processing_status);
CREATE INDEX IF NOT EXISTS idx_overlays_document_id ON documents.overlays(document_id);
CREATE INDEX IF NOT EXISTS idx_overlays_type ON documents.overlays(overlay_type);
CREATE INDEX IF NOT EXISTS idx_tasks_document_id ON documents.processing_tasks(document_id);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON documents.processing_tasks(status);
`;

    // Migration 003: Users and sessions schema
    const migration003 = `
-- Migration 003: Users and Sessions Schema
-- Created: ${new Date().toISOString()}

-- User accounts
CREATE TABLE IF NOT EXISTS users.users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  name VARCHAR(255),
  role VARCHAR(50) DEFAULT 'user',
  preferences JSONB DEFAULT '{}',
  email_verified BOOLEAN DEFAULT FALSE,
  last_login TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- User sessions
CREATE TABLE IF NOT EXISTS users.sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users.users(id) ON DELETE CASCADE,
  token_hash VARCHAR(255) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  last_activity TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- User annotations
CREATE TABLE IF NOT EXISTS users.annotations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users.users(id) ON DELETE CASCADE,
  document_id UUID REFERENCES documents.documents(id) ON DELETE CASCADE,
  annotation_type VARCHAR(100) NOT NULL,
  content TEXT,
  span_start INTEGER,
  span_end INTEGER,
  properties JSONB DEFAULT '{}',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_users_email ON users.users(email);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON users.sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_token ON users.sessions(token_hash);
CREATE INDEX IF NOT EXISTS idx_annotations_user_id ON users.annotations(user_id);
CREATE INDEX IF NOT EXISTS idx_annotations_document_id ON users.annotations(document_id);
`;

    // Migration 004: Analytics and metrics schema
    const migration004 = `
-- Migration 004: Analytics and Metrics Schema
-- Created: ${new Date().toISOString()}

-- System metrics
CREATE TABLE IF NOT EXISTS analytics.system_metrics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  metric_name VARCHAR(200) NOT NULL,
  metric_value DECIMAL(15,4),
  tags JSONB DEFAULT '{}',
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- User activity tracking
CREATE TABLE IF NOT EXISTS analytics.user_activity (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users.users(id) ON DELETE CASCADE,
  activity_type VARCHAR(100) NOT NULL,
  resource_type VARCHAR(100),
  resource_id UUID,
  properties JSONB DEFAULT '{}',
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Document processing analytics
CREATE TABLE IF NOT EXISTS analytics.processing_metrics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  document_id UUID REFERENCES documents.documents(id) ON DELETE CASCADE,
  processing_type VARCHAR(100) NOT NULL,
  duration_ms INTEGER,
  tokens_processed INTEGER,
  success BOOLEAN DEFAULT TRUE,
  error_message TEXT,
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_system_metrics_name ON analytics.system_metrics(metric_name);
CREATE INDEX IF NOT EXISTS idx_system_metrics_timestamp ON analytics.system_metrics(timestamp);
CREATE INDEX IF NOT EXISTS idx_user_activity_user_id ON analytics.user_activity(user_id);
CREATE INDEX IF NOT EXISTS idx_user_activity_type ON analytics.user_activity(activity_type);
CREATE INDEX IF NOT EXISTS idx_user_activity_timestamp ON analytics.user_activity(timestamp);
CREATE INDEX IF NOT EXISTS idx_processing_metrics_document_id ON analytics.processing_metrics(document_id);
CREATE INDEX IF NOT EXISTS idx_processing_metrics_type ON analytics.processing_metrics(processing_type);
`;

    // Write migration files
    fs.writeFileSync(path.join(migrationsDir, '001_knowledge_schema.sql'), migration001);
    fs.writeFileSync(path.join(migrationsDir, '002_documents_schema.sql'), migration002);
    fs.writeFileSync(path.join(migrationsDir, '003_users_schema.sql'), migration003);
    fs.writeFileSync(path.join(migrationsDir, '004_analytics_schema.sql'), migration004);
  }

  /**
   * Execute a query
   */
  async query(text, params) {
    if (!this.isConnected) {
      throw new Error('Database not connected');
    }

    const client = await this.pool.connect();
    try {
      const result = await client.query(text, params);
      return result;
    } finally {
      client.release();
    }
  }

  /**
   * Execute a transaction
   */
  async transaction(callback) {
    if (!this.isConnected) {
      throw new Error('Database not connected');
    }

    const client = await this.pool.connect();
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
   * Store system metrics
   */
  async storeMetrics(metrics) {
    await this.query(
      'INSERT INTO analytics.system_metrics (metric_name, metric_value, tags) VALUES ($1, $2, $3)',
      ['system_health', 1, JSON.stringify(metrics)]
    );
  }

  /**
   * Health check
   */
  async healthCheck() {
    try {
      const result = await this.query('SELECT 1 as health');
      return result.rows.length > 0;
    } catch (error) {
      return false;
    }
  }

  /**
   * Get database statistics
   */
  async getStatistics() {
    const stats = {};

    try {
      // Connection pool stats
      stats.pool = {
        totalCount: this.pool.totalCount,
        idleCount: this.pool.idleCount,
        waitingCount: this.pool.waitingCount
      };

      // Database size
      const sizeResult = await this.query(`
        SELECT 
          pg_size_pretty(pg_database_size(current_database())) as size,
          pg_database_size(current_database()) as size_bytes
      `);
      stats.database = sizeResult.rows[0];

      // Schema statistics
      for (const schema of Object.values(this.schemas)) {
        const tableResult = await this.query(`
          SELECT 
            schemaname,
            COUNT(*) as table_count,
            SUM(n_tup_ins) as total_inserts,
            SUM(n_tup_upd) as total_updates,
            SUM(n_tup_del) as total_deletes
          FROM pg_stat_user_tables 
          WHERE schemaname = $1
          GROUP BY schemaname
        `, [schema]);

        if (tableResult.rows.length > 0) {
          stats[schema] = tableResult.rows[0];
        }
      }

      return stats;
    } catch (error) {
      throw error;
    }
  }

  /**
   * Close database connection
   */
  async close() {
    if (this.pool) {
      await this.pool.end();
      this.isConnected = false;
      this.emit('disconnected');
    }
  }

  /**
   * Get connection status
   */
  getStatus() {
    return {
      connected: this.isConnected,
      migrationVersion: this.migrationVersion,
      poolStatus: this.pool ? {
        totalCount: this.pool.totalCount,
        idleCount: this.pool.idleCount,
        waitingCount: this.pool.waitingCount
      } : null
    };
  }
}

module.exports = DatabaseManager;