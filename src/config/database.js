/**
 * Database Configuration and Connection Management
 * Handles database connections for Synapse neural coordination system
 */

const path = require('path');
const fs = require('fs');

// Database configuration based on environment
const config = {
  development: {
    type: 'sqlite',
    database: path.join(__dirname, '..', '..', 'data', 'synapse-dev.db'),
    synchronize: true,
    logging: true,
    entities: [path.join(__dirname, '..', 'models', '*.js')],
    migrations: [path.join(__dirname, '..', 'migrations', '*.js')]
  },
  
  test: {
    type: 'sqlite',
    database: ':memory:',
    synchronize: true,
    logging: false,
    entities: [path.join(__dirname, '..', 'models', '*.js')]
  },
  
  production: {
    type: process.env.DB_TYPE || 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT) || 5432,
    username: process.env.DB_USER || 'synapse',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'synapse_prod',
    synchronize: false,
    logging: false,
    entities: [path.join(__dirname, '..', 'models', '*.js')],
    migrations: [path.join(__dirname, '..', 'migrations', '*.js')],
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false
  }
};

class DatabaseManager {
  constructor() {
    this.connection = null;
    this.isConnected = false;
    this.environment = process.env.NODE_ENV || 'development';
    this.config = config[this.environment];
    
    // Ensure data directory exists for SQLite
    if (this.config.type === 'sqlite' && this.config.database !== ':memory:') {
      const dataDir = path.dirname(this.config.database);
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }
    }
  }

  async connect() {
    try {
      if (this.isConnected) {
        return this.connection;
      }

      // For now, create a simple in-memory storage until full ORM is implemented
      this.connection = new SimpleStorage(this.config);
      await this.connection.initialize();
      
      this.isConnected = true;
      console.log(`Database connected successfully (${this.environment})`);
      
      return this.connection;
    } catch (error) {
      console.error('Database connection failed:', error);
      throw error;
    }
  }

  async disconnect() {
    try {
      if (this.connection && this.isConnected) {
        await this.connection.close();
        this.isConnected = false;
        console.log('Database disconnected');
      }
    } catch (error) {
      console.error('Database disconnection failed:', error);
      throw error;
    }
  }

  getConnection() {
    if (!this.isConnected) {
      throw new Error('Database not connected. Call connect() first.');
    }
    return this.connection;
  }

  isReady() {
    return this.isConnected && this.connection;
  }
}

/**
 * Simple storage implementation for initial setup
 * Will be replaced with proper ORM during implementation phase
 */
class SimpleStorage {
  constructor(config) {
    this.config = config;
    this.data = new Map();
    this.initialized = false;
  }

  async initialize() {
    // Create basic collections/tables
    const collections = [
      'agents',
      'neural_networks', 
      'coordination_sessions',
      'performance_metrics',
      'memory_snapshots',
      'task_executions'
    ];

    collections.forEach(collection => {
      this.data.set(collection, new Map());
    });

    this.initialized = true;
    console.log('Simple storage initialized with collections:', collections);
  }

  async close() {
    this.initialized = false;
    this.data.clear();
  }

  // Basic CRUD operations
  async create(collection, id, data) {
    if (!this.initialized) throw new Error('Storage not initialized');
    
    const store = this.data.get(collection);
    if (!store) throw new Error(`Collection ${collection} not found`);
    
    const record = {
      id,
      ...data,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    
    store.set(id, record);
    return record;
  }

  async findById(collection, id) {
    if (!this.initialized) throw new Error('Storage not initialized');
    
    const store = this.data.get(collection);
    if (!store) throw new Error(`Collection ${collection} not found`);
    
    return store.get(id) || null;
  }

  async findAll(collection, filter = {}) {
    if (!this.initialized) throw new Error('Storage not initialized');
    
    const store = this.data.get(collection);
    if (!store) throw new Error(`Collection ${collection} not found`);
    
    let results = Array.from(store.values());
    
    // Simple filtering
    Object.entries(filter).forEach(([key, value]) => {
      results = results.filter(record => record[key] === value);
    });
    
    return results;
  }

  async update(collection, id, data) {
    if (!this.initialized) throw new Error('Storage not initialized');
    
    const store = this.data.get(collection);
    if (!store) throw new Error(`Collection ${collection} not found`);
    
    const existing = store.get(id);
    if (!existing) throw new Error(`Record ${id} not found in ${collection}`);
    
    const updated = {
      ...existing,
      ...data,
      updatedAt: new Date().toISOString()
    };
    
    store.set(id, updated);
    return updated;
  }

  async delete(collection, id) {
    if (!this.initialized) throw new Error('Storage not initialized');
    
    const store = this.data.get(collection);
    if (!store) throw new Error(`Collection ${collection} not found`);
    
    const deleted = store.get(id);
    if (deleted) {
      store.delete(id);
    }
    
    return deleted;
  }

  async count(collection, filter = {}) {
    const results = await this.findAll(collection, filter);
    return results.length;
  }

  // Health check
  async ping() {
    return this.initialized;
  }
}

// Export singleton instance
const databaseManager = new DatabaseManager();

module.exports = {
  DatabaseManager,
  SimpleStorage,
  databaseManager,
  config
};