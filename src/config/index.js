/**
 * Synapse Configuration Management
 * Centralized configuration with environment-based overrides
 */

const path = require('path');
const fs = require('fs');

// Base configuration
const defaultConfig = {
  // Application settings
  name: 'Synapse',
  version: '1.0.0',
  environment: process.env.NODE_ENV || 'development',
  
  // Server configuration
  host: process.env.HOST || 'localhost',
  port: parseInt(process.env.PORT) || 3000,
  
  // Service configuration
  services: {
    cortex: {
      enabled: process.env.CORTEX_ENABLED !== 'false',
      host: process.env.CORTEX_HOST || 'localhost', 
      port: parseInt(process.env.CORTEX_PORT) || 8000,
      url: process.env.CORTEX_URL || `http://localhost:${parseInt(process.env.CORTEX_PORT) || 8000}`,
      healthEndpoint: '/health',
      apiPrefix: '/api/v1',
      timeout: parseInt(process.env.CORTEX_TIMEOUT) || 30000,
      maxRetries: parseInt(process.env.CORTEX_MAX_RETRIES) || 3
    },
    neurogarden: {
      enabled: process.env.NEUROGARDEN_ENABLED !== 'false',
      host: process.env.NEUROGARDEN_HOST || 'localhost',
      port: parseInt(process.env.NEUROGARDEN_PORT) || 5173,
      url: process.env.NEUROGARDEN_URL || `http://localhost:${parseInt(process.env.NEUROGARDEN_PORT) || 5173}`,
      healthEndpoint: '/',
      buildDir: 'dist',
      timeout: parseInt(process.env.NEUROGARDEN_TIMEOUT) || 5000,
      maxRetries: parseInt(process.env.NEUROGARDEN_MAX_RETRIES) || 3
    }
  },

  // Database configuration
  database: {
    // Primary PostgreSQL database
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT) || 5432,
    name: process.env.DB_NAME || 'synapse',
    user: process.env.DB_USER || 'cortex',
    password: process.env.DB_PASSWORD || 'cortex',
    url: process.env.DATABASE_URL || 'postgresql://cortex:cortex@localhost:5432/synapse',
    
    // Connection pool settings
    pool: {
      min: parseInt(process.env.DB_POOL_MIN) || 2,
      max: parseInt(process.env.DB_POOL_MAX) || 20,
      acquire: parseInt(process.env.DB_POOL_ACQUIRE) || 30000,
      idle: parseInt(process.env.DB_POOL_IDLE) || 10000
    },
    
    // SSL configuration
    ssl: process.env.DB_SSL === 'true' ? {
      rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false'
    } : false,
    
    // Migration settings
    migrations: {
      directory: path.join(__dirname, '../database/migrations'),
      tableName: 'knex_migrations'
    },
    
    // Schema configuration
    schemas: {
      knowledge: 'knowledge',
      documents: 'documents', 
      users: 'users',
      analytics: 'analytics'
    }
  },

  // Redis configuration (for caching and message queue)
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT) || 6379,
    password: process.env.REDIS_PASSWORD || null,
    url: process.env.REDIS_URL || 'redis://localhost:6379',
    db: parseInt(process.env.REDIS_DB) || 0,
    
    // Connection settings
    connectTimeout: parseInt(process.env.REDIS_CONNECT_TIMEOUT) || 10000,
    lazyConnect: true,
    maxRetriesPerRequest: parseInt(process.env.REDIS_MAX_RETRIES) || 3,
    retryDelayOnFailover: parseInt(process.env.REDIS_RETRY_DELAY) || 100,
    
    // Key prefixes
    keyPrefix: process.env.REDIS_KEY_PREFIX || 'synapse:',
    cachePrefix: 'cache:',
    sessionPrefix: 'session:',
    queuePrefix: 'queue:'
  },

  // Logging configuration
  logging: {
    level: process.env.LOG_LEVEL || (process.env.NODE_ENV === 'production' ? 'info' : 'debug'),
    directory: process.env.LOG_DIR || path.join(__dirname, '../../logs'),
    maxSize: process.env.LOG_MAX_SIZE || '100m',
    maxFiles: parseInt(process.env.LOG_MAX_FILES) || 5,
    format: process.env.LOG_FORMAT || 'json'
  },

  // Security configuration
  security: {
    // JWT settings
    jwt: {
      secret: process.env.JWT_SECRET || 'synapse-jwt-secret-change-in-production',
      expiresIn: process.env.JWT_EXPIRES_IN || '24h',
      algorithm: 'HS256'
    },
    
    // CORS settings
    cors: {
      origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : ['http://localhost:3000', 'http://localhost:5173'],
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Origin', 'X-Requested-With', 'Content-Type', 'Accept', 'Authorization']
    },
    
    // Rate limiting
    rateLimit: {
      windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
      max: parseInt(process.env.RATE_LIMIT_MAX) || 100, // requests per window
      standardHeaders: true,
      legacyHeaders: false
    }
  },

  // Health monitoring configuration
  health: {
    checkInterval: parseInt(process.env.HEALTH_CHECK_INTERVAL) || 30000, // 30 seconds
    timeout: parseInt(process.env.HEALTH_CHECK_TIMEOUT) || 5000, // 5 seconds
    retries: parseInt(process.env.HEALTH_CHECK_RETRIES) || 3
  },

  // Metrics collection configuration
  metrics: {
    enabled: process.env.METRICS_ENABLED !== 'false',
    collectionInterval: parseInt(process.env.METRICS_COLLECTION_INTERVAL) || 60000, // 1 minute
    retention: parseInt(process.env.METRICS_RETENTION) || 24 * 60 * 60 * 1000, // 24 hours
    endpoint: process.env.METRICS_ENDPOINT || '/metrics'
  },

  // File storage configuration
  storage: {
    // Temporary files
    temp: {
      directory: process.env.TEMP_DIR || path.join(__dirname, '../../temp'),
      maxSize: process.env.TEMP_MAX_SIZE || '1gb',
      cleanup: process.env.TEMP_CLEANUP !== 'false'
    },
    
    // Upload configuration
    upload: {
      directory: process.env.UPLOAD_DIR || path.join(__dirname, '../../uploads'),
      maxFileSize: process.env.UPLOAD_MAX_FILE_SIZE || '100mb',
      allowedTypes: process.env.UPLOAD_ALLOWED_TYPES ? 
        process.env.UPLOAD_ALLOWED_TYPES.split(',') : 
        ['application/pdf', 'text/plain', 'application/epub+zip', 'text/markdown']
    },
    
    // Cache directory
    cache: {
      directory: process.env.CACHE_DIR || path.join(__dirname, '../../cache'),
      maxSize: process.env.CACHE_MAX_SIZE || '10gb',
      ttl: parseInt(process.env.CACHE_TTL) || 24 * 60 * 60 * 1000 // 24 hours
    },
    
    // Data directory
    data: {
      directory: process.env.DATA_DIR || path.join(__dirname, '../../data'),
      backup: process.env.DATA_BACKUP_DIR || path.join(__dirname, '../../backups')
    }
  },

  // WebSocket configuration
  websocket: {
    enabled: process.env.WEBSOCKET_ENABLED !== 'false',
    path: '/socket.io',
    cors: {
      origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : ['http://localhost:3000', 'http://localhost:5173'],
      methods: ['GET', 'POST']
    },
    pingTimeout: parseInt(process.env.WS_PING_TIMEOUT) || 60000,
    pingInterval: parseInt(process.env.WS_PING_INTERVAL) || 25000
  }
};

/**
 * Load environment-specific configuration
 */
function loadEnvironmentConfig() {
  const envConfigPath = path.join(__dirname, `${defaultConfig.environment}.js`);
  
  if (fs.existsSync(envConfigPath)) {
    try {
      const envConfig = require(envConfigPath);
      return mergeConfig(defaultConfig, envConfig);
    } catch (error) {
      console.warn(`Failed to load environment config from ${envConfigPath}:`, error.message);
    }
  }
  
  return defaultConfig;
}

/**
 * Deep merge configuration objects
 */
function mergeConfig(target, source) {
  const result = { ...target };
  
  for (const key in source) {
    if (source.hasOwnProperty(key)) {
      if (typeof source[key] === 'object' && source[key] !== null && !Array.isArray(source[key])) {
        result[key] = mergeConfig(target[key] || {}, source[key]);
      } else {
        result[key] = source[key];
      }
    }
  }
  
  return result;
}

/**
 * Validate configuration
 */
function validateConfig(config) {
  const required = [
    'database.url',
    'redis.url',
    'security.jwt.secret'
  ];
  
  for (const path of required) {
    const value = getNestedValue(config, path);
    if (!value) {
      throw new Error(`Missing required configuration: ${path}`);
    }
  }
  
  // Validate JWT secret in production
  if (config.environment === 'production' && 
      config.security.jwt.secret === 'synapse-jwt-secret-change-in-production') {
    throw new Error('JWT secret must be changed in production environment');
  }
  
  return true;
}

/**
 * Get nested configuration value by path
 */
function getNestedValue(obj, path) {
  return path.split('.').reduce((current, key) => current && current[key], obj);
}

/**
 * Create necessary directories
 */
function createDirectories(config) {
  const directories = [
    config.logging.directory,
    config.storage.temp.directory,
    config.storage.upload.directory,
    config.storage.cache.directory,
    config.storage.data.directory,
    config.storage.data.backup
  ];
  
  for (const dir of directories) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

// Load and validate configuration
const config = loadEnvironmentConfig();
validateConfig(config);

// Create necessary directories
try {
  createDirectories(config);
} catch (error) {
  console.warn('Failed to create directories:', error.message);
}

module.exports = config;