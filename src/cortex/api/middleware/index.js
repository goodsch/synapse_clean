/**
 * API Middleware for Synapse REST APIs
 * Provides error handling, pagination, validation, and rate limiting
 */

const rateLimit = require('express-rate-limit');
const { body, param, query, validationResult } = require('express-validator');
const winston = require('winston');

// Logger configuration
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: 'logs/api-error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/api-combined.log' }),
    new winston.transports.Console({
      format: winston.format.simple()
    })
  ]
});

/**
 * Error handling middleware
 */
const errorHandler = (err, req, res, next) => {
  logger.error({
    message: err.message,
    stack: err.stack,
    url: req.url,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent')
  });

  // Default error response
  let status = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'An internal server error occurred';
  let details = {};

  // Handle different error types
  if (err.name === 'ValidationError') {
    status = 400;
    code = 'VALIDATION_ERROR';
    message = err.message;
    details = err.details || {};
  } else if (err.name === 'NotFoundError') {
    status = 404;
    code = 'NOT_FOUND';
    message = err.message || 'Resource not found';
  } else if (err.name === 'UnauthorizedError') {
    status = 401;
    code = 'UNAUTHORIZED';
    message = 'Authentication required';
  } else if (err.name === 'ForbiddenError') {
    status = 403;
    code = 'FORBIDDEN';
    message = 'Access denied';
  } else if (err.code === 'LIMIT_FILE_SIZE') {
    status = 413;
    code = 'FILE_TOO_LARGE';
    message = 'File size exceeds limit';
  } else if (err.code === '23505') { // PostgreSQL unique violation
    status = 409;
    code = 'DUPLICATE_RESOURCE';
    message = 'Resource already exists';
  }

  res.status(status).json({
    success: false,
    error: {
      code,
      message,
      details
    },
    meta: {
      timestamp: new Date().toISOString(),
      request_id: req.id || 'unknown',
      version: process.env.API_VERSION || '1.0.0'
    }
  });
};

/**
 * Request logging middleware
 */
const requestLogger = (req, res, next) => {
  req.startTime = Date.now();
  
  // Generate request ID
  req.id = req.get('X-Request-ID') || 
    `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

  // Log incoming request
  logger.info({
    type: 'request',
    method: req.method,
    url: req.url,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    requestId: req.id
  });

  // Log response on finish
  res.on('finish', () => {
    const duration = Date.now() - req.startTime;
    logger.info({
      type: 'response',
      method: req.method,
      url: req.url,
      status: res.statusCode,
      duration,
      requestId: req.id
    });
  });

  next();
};

/**
 * Pagination middleware
 */
const pagination = (defaultLimit = 20, maxLimit = 100) => {
  return (req, res, next) => {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(maxLimit, Math.max(1, parseInt(req.query.limit) || defaultLimit));
    const offset = (page - 1) * limit;

    req.pagination = { page, limit, offset };
    
    // Helper function to format paginated response
    res.paginated = (data, total) => {
      const hasMore = offset + limit < total;
      const totalPages = Math.ceil(total / limit);

      res.json({
        success: true,
        data,
        pagination: {
          page,
          limit,
          total,
          has_more: hasMore,
          total_pages: totalPages
        },
        meta: {
          timestamp: new Date().toISOString(),
          request_id: req.id,
          version: process.env.API_VERSION || '1.0.0'
        }
      });
    };

    next();
  };
};

/**
 * Rate limiting middleware
 */
const rateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // limit each IP to 1000 requests per windowMs
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests, please try again later'
    }
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => {
    // Skip rate limiting for health checks and internal services
    return req.url === '/health' || req.get('X-Internal-Service') === 'true';
  }
});

/**
 * Request validation middleware
 */
const validate = (validations) => {
  return async (req, res, next) => {
    await Promise.all(validations.map(validation => validation.run(req)));

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      const validationError = new Error('Validation failed');
      validationError.name = 'ValidationError';
      validationError.details = errors.array().reduce((acc, error) => {
        acc[error.param] = error.msg;
        return acc;
      }, {});
      return next(validationError);
    }

    next();
  };
};

/**
 * Standard response formatter
 */
const responseFormatter = (req, res, next) => {
  // Success response helper
  res.success = (data, message = 'Success') => {
    res.json({
      success: true,
      data,
      message,
      meta: {
        timestamp: new Date().toISOString(),
        request_id: req.id,
        version: process.env.API_VERSION || '1.0.0'
      }
    });
  };

  // Error response helper
  res.error = (code, message, status = 400, details = {}) => {
    res.status(status).json({
      success: false,
      error: {
        code,
        message,
        details
      },
      meta: {
        timestamp: new Date().toISOString(),
        request_id: req.id,
        version: process.env.API_VERSION || '1.0.0'
      }
    });
  };

  next();
};

/**
 * CORS middleware for specific routes
 */
const corsHandler = (req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, X-Request-ID');
  res.header('Access-Control-Allow-Credentials', 'true');
  
  if (req.method === 'OPTIONS') {
    res.sendStatus(200);
  } else {
    next();
  }
};

/**
 * Database transaction middleware
 */
const transaction = (dbManager) => {
  return async (req, res, next) => {
    if (req.method === 'GET' || req.method === 'HEAD') {
      return next();
    }

    try {
      req.transaction = await dbManager.beginTransaction();
      
      res.on('finish', async () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          await req.transaction.commit();
        } else {
          await req.transaction.rollback();
        }
      });

      res.on('error', async () => {
        await req.transaction.rollback();
      });

      next();
    } catch (error) {
      next(error);
    }
  };
};

/**
 * Common validation rules
 */
const validationRules = {
  uuid: param('id').isUUID().withMessage('Invalid ID format'),
  
  pagination: [
    query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100')
  ],

  dateRange: [
    query('start_date').optional().isISO8601().withMessage('Invalid start date format'),
    query('end_date').optional().isISO8601().withMessage('Invalid end date format')
  ],

  document: [
    body('title').notEmpty().isLength({ max: 1000 }).withMessage('Title is required and must be less than 1000 characters'),
    body('content').notEmpty().withMessage('Content is required'),
    body('type').optional().isIn(['note', 'article', 'research', 'reference']).withMessage('Invalid document type'),
    body('tags').optional().isArray().withMessage('Tags must be an array')
  ],

  entity: [
    body('name').notEmpty().isLength({ max: 500 }).withMessage('Name is required and must be less than 500 characters'),
    body('type').notEmpty().isLength({ max: 100 }).withMessage('Type is required and must be less than 100 characters'),
    body('confidence').optional().isFloat({ min: 0, max: 1 }).withMessage('Confidence must be between 0 and 1')
  ],

  relationship: [
    body('source_entity_id').isUUID().withMessage('Invalid source entity ID'),
    body('target_entity_id').isUUID().withMessage('Invalid target entity ID'),
    body('type').notEmpty().isLength({ max: 100 }).withMessage('Relationship type is required'),
    body('strength').optional().isFloat({ min: 0, max: 1 }).withMessage('Strength must be between 0 and 1')
  ]
};

/**
 * Health check middleware
 */
const healthCheck = async (req, res, next) => {
  try {
    // Basic health indicators
    const health = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      version: process.env.API_VERSION || '1.0.0'
    };

    res.json(health);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  errorHandler,
  requestLogger,
  pagination,
  rateLimiter,
  validate,
  responseFormatter,
  corsHandler,
  transaction,
  validationRules,
  healthCheck,
  logger
};