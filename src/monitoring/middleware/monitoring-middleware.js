/**
 * Monitoring Middleware
 * Express middleware to track requests and integrate with monitoring system
 */

const { performance } = require('perf_hooks');

/**
 * Create monitoring middleware
 */
function createMonitoringMiddleware(metricsCollector) {
  return (req, res, next) => {
    // Skip monitoring for monitoring endpoints
    if (req.path.startsWith('/monitoring') || req.path.startsWith('/api/monitoring')) {
      return next();
    }

    const startTime = performance.now();

    // Capture response
    const originalSend = res.send;
    res.send = function(data) {
      const responseTime = performance.now() - startTime;

      // Record metrics
      if (metricsCollector) {
        metricsCollector.recordRequest({
          method: req.method,
          path: req.path,
          url: req.url,
          statusCode: res.statusCode
        }, responseTime);

        // Record error if status code >= 400
        if (res.statusCode >= 400) {
          metricsCollector.recordError(new Error(`HTTP ${res.statusCode}: ${req.method} ${req.path}`), {
            method: req.method,
            path: req.path,
            statusCode: res.statusCode
          });
        }
      }

      // Log slow requests (> 1s)
      if (responseTime > 1000) {
        console.warn(`[Monitoring] Slow request: ${req.method} ${req.path} took ${responseTime.toFixed(2)}ms`);
      }

      return originalSend.call(this, data);
    };

    next();
  };
}

/**
 * Error handling middleware
 */
function errorMonitoringMiddleware(metricsCollector) {
  return (err, req, res, next) => {
    // Record error
    if (metricsCollector) {
      metricsCollector.recordError(err, {
        method: req.method,
        path: req.path,
        url: req.url,
        query: req.query,
        body: req.body
      });
    }

    // Log error
    console.error('[Monitoring] Error:', err);

    // Pass to next error handler
    next(err);
  };
}

module.exports = {
  createMonitoringMiddleware,
  errorMonitoringMiddleware
};