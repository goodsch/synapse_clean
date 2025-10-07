/**
 * Development Environment Configuration
 * Overrides for local development
 */

module.exports = {
  // Development-specific server settings
  host: '0.0.0.0', // Allow external connections for testing
  
  // Logging configuration for development
  logging: {
    level: 'debug',
    format: 'simple' // More readable console output
  },
  
  // Database settings for development
  database: {
    // Enable query logging
    logging: console.log,
    
    // Smaller connection pool for development
    pool: {
      min: 1,
      max: 5,
      acquire: 15000,
      idle: 5000
    },
    
    // Development SSL settings
    ssl: false
  },
  
  // Redis settings for development
  redis: {
    // Faster timeouts for development
    connectTimeout: 5000,
    maxRetriesPerRequest: 2,
    retryDelayOnFailover: 50
  },
  
  // Security settings for development
  security: {
    // Less restrictive CORS for development
    cors: {
      origin: true, // Allow all origins
      credentials: true
    },
    
    // More lenient rate limiting
    rateLimit: {
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 1000 // More requests allowed
    }
  },
  
  // Health check settings for development
  health: {
    checkInterval: 10000, // Check every 10 seconds
    timeout: 3000, // 3 second timeout
    retries: 2
  },
  
  // Metrics for development
  metrics: {
    enabled: true,
    collectionInterval: 30000, // Every 30 seconds
    retention: 60 * 60 * 1000 // 1 hour retention
  },
  
  // File storage for development
  storage: {
    temp: {
      maxSize: '100mb',
      cleanup: false // Don't cleanup temp files for debugging
    },
    
    upload: {
      maxFileSize: '50mb'
    },
    
    cache: {
      maxSize: '1gb',
      ttl: 60 * 60 * 1000 // 1 hour TTL
    }
  },
  
  // WebSocket settings for development
  websocket: {
    pingTimeout: 30000,
    pingInterval: 10000
  },
  
  // Service-specific development overrides
  services: {
    cortex: {
      timeout: 60000, // Longer timeout for debugging
      maxRetries: 2
    },
    
    neurogarden: {
      timeout: 10000,
      maxRetries: 2
    }
  }
};