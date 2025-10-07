/**
 * Production Environment Configuration
 * Security-focused configuration for production deployment
 */

module.exports = {
  // Production server settings
  host: process.env.HOST || '0.0.0.0',
  
  // Logging configuration for production
  logging: {
    level: 'info',
    format: 'json', // Structured logging for production
    // Disable console logging in production by default
    console: process.env.LOG_CONSOLE === 'true'
  },
  
  // Database settings for production
  database: {
    // Disable query logging in production
    logging: false,
    
    // Larger connection pool for production load
    pool: {
      min: 5,
      max: 30,
      acquire: 60000,
      idle: 15000
    },
    
    // SSL required in production
    ssl: {
      rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false'
    }
  },
  
  // Redis settings for production
  redis: {
    // Production timeout settings
    connectTimeout: 15000,
    maxRetriesPerRequest: 5,
    retryDelayOnFailover: 200,
    
    // Enable connection retry
    enableOfflineQueue: false,
    lazyConnect: true
  },
  
  // Security settings for production
  security: {
    // Strict CORS for production
    cors: {
      origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : false,
      credentials: true
    },
    
    // Stricter rate limiting
    rateLimit: {
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 100 // Limit requests per IP
    },
    
    // Additional security headers
    helmet: {
      enabled: true,
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'"],
          imgSrc: ["'self'", "data:", "https:"],
          connectSrc: ["'self'", "wss:", "ws:"]
        }
      }
    }
  },
  
  // Health check settings for production
  health: {
    checkInterval: 60000, // Every minute
    timeout: 10000, // 10 second timeout
    retries: 5
  },
  
  // Metrics for production
  metrics: {
    enabled: true,
    collectionInterval: 60000, // Every minute
    retention: 7 * 24 * 60 * 60 * 1000 // 7 days retention
  },
  
  // File storage for production
  storage: {
    temp: {
      maxSize: '10gb',
      cleanup: true // Clean up temp files
    },
    
    upload: {
      maxFileSize: '500mb' // Larger files in production
    },
    
    cache: {
      maxSize: '50gb',
      ttl: 24 * 60 * 60 * 1000 // 24 hours TTL
    }
  },
  
  // WebSocket settings for production
  websocket: {
    pingTimeout: 60000,
    pingInterval: 25000,
    
    // Production-specific settings
    transports: ['websocket'], // Only WebSocket transport
    upgradeTimeout: 10000,
    maxHttpBufferSize: 1e6 // 1MB
  },
  
  // Service-specific production overrides
  services: {
    cortex: {
      timeout: 120000, // 2 minutes for production processing
      maxRetries: 5
    },
    
    neurogarden: {
      timeout: 15000,
      maxRetries: 3,
      // Production build settings
      buildDir: 'dist',
      caching: true
    }
  },
  
  // Performance optimization
  performance: {
    // Enable compression
    compression: {
      enabled: true,
      level: 6,
      threshold: 1024
    },
    
    // Cache control headers
    staticCache: {
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    }
  },
  
  // Monitoring and alerting
  monitoring: {
    enabled: true,
    
    // Error tracking
    errorTracking: {
      enabled: process.env.SENTRY_DSN ? true : false,
      dsn: process.env.SENTRY_DSN
    },
    
    // APM monitoring
    apm: {
      enabled: process.env.APM_SERVER_URL ? true : false,
      serverUrl: process.env.APM_SERVER_URL,
      serviceName: 'synapse-api'
    }
  },
  
  // Backup and disaster recovery
  backup: {
    enabled: true,
    
    // Database backup
    database: {
      enabled: true,
      schedule: '0 2 * * *', // Daily at 2 AM
      retention: 30 // Keep 30 days
    },
    
    // File backup
    files: {
      enabled: true,
      schedule: '0 3 * * *', // Daily at 3 AM
      retention: 7 // Keep 7 days
    }
  }
};