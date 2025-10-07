/**
 * Monitoring API Routes
 * Handles real-time processing metrics and system health
 */

const express = require('express');
const { validate, healthCheck } = require('../middleware');
const { query } = require('express-validator');
const os = require('os');

const router = express.Router();

/**
 * @route GET /api/ui/monitor/health
 * @desc Get comprehensive system health status
 */
router.get('/health', healthCheck);

/**
 * @route GET /api/ui/monitor/system
 * @desc Get detailed system metrics and health information
 */
router.get('/system', async (req, res, next) => {
  try {
    const dbService = req.app.locals.dbService;
    const systemMetrics = await dbService.getSystemMetrics();

    // Add additional system information
    const networkInterfaces = os.networkInterfaces();
    const cpuInfo = os.cpus();
    
    const enhancedMetrics = {
      ...systemMetrics,
      system: {
        hostname: os.hostname(),
        platform: os.platform(),
        arch: os.arch(),
        release: os.release(),
        load_average: os.loadavg(),
        cpu_count: cpuInfo.length,
        cpu_model: cpuInfo[0]?.model || 'Unknown',
        free_memory: os.freemem(),
        total_memory: os.totalmem(),
        memory_usage_percent: ((os.totalmem() - os.freemem()) / os.totalmem() * 100).toFixed(2)
      },
      network: Object.keys(networkInterfaces).reduce((acc, iface) => {
        const addresses = networkInterfaces[iface]
          .filter(addr => !addr.internal && addr.family === 'IPv4')
          .map(addr => addr.address);
        if (addresses.length > 0) {
          acc[iface] = addresses;
        }
        return acc;
      }, {}),
      process: {
        pid: process.pid,
        node_version: process.version,
        title: process.title,
        argv: process.argv,
        env: {
          NODE_ENV: process.env.NODE_ENV,
          PORT: process.env.PORT,
          DB_HOST: process.env.DB_HOST ? '***' : undefined
        }
      }
    };

    res.success(enhancedMetrics, 'System metrics retrieved successfully');
  } catch (error) {
    next(error);
  }
});

/**
 * @route GET /api/ui/monitor/database
 * @desc Get database-specific health and performance metrics
 */
router.get('/database', async (req, res, next) => {
  try {
    const dbService = req.app.locals.dbService;

    // Database connection status
    const isHealthy = await dbService.db.healthCheck();
    
    if (!isHealthy) {
      return res.error('DATABASE_UNHEALTHY', 'Database connection is not healthy', 503);
    }

    // Get database statistics
    const stats = await dbService.db.getStatistics();

    // Get active connections and locks
    const connectionInfo = await dbService.db.query(`
      SELECT 
        state,
        COUNT(*) as count
      FROM pg_stat_activity
      WHERE pid <> pg_backend_pid()
      GROUP BY state
    `);

    const lockInfo = await dbService.db.query(`
      SELECT 
        mode,
        COUNT(*) as count
      FROM pg_locks
      GROUP BY mode
      ORDER BY count DESC
      LIMIT 10
    `);

    // Get slow queries (if query stats are enabled)
    const slowQueries = await dbService.db.query(`
      SELECT 
        query,
        calls,
        total_time,
        mean_time,
        rows
      FROM pg_stat_statements
      WHERE mean_time > 100
      ORDER BY mean_time DESC
      LIMIT 10
    `).catch(() => ({ rows: [] })); // Ignore if pg_stat_statements not available

    const databaseMetrics = {
      connection_status: 'healthy',
      statistics: stats,
      connections: connectionInfo.rows.reduce((acc, row) => {
        acc[row.state || 'unknown'] = parseInt(row.count);
        return acc;
      }, {}),
      locks: lockInfo.rows,
      slow_queries: slowQueries.rows,
      performance: {
        avg_query_time: slowQueries.rows.length > 0 
          ? slowQueries.rows.reduce((sum, q) => sum + parseFloat(q.mean_time), 0) / slowQueries.rows.length
          : 0,
        total_queries: slowQueries.rows.reduce((sum, q) => sum + parseInt(q.calls), 0)
      }
    };

    res.success(databaseMetrics, 'Database metrics retrieved successfully');
  } catch (error) {
    next(error);
  }
});

/**
 * @route GET /api/ui/monitor/processing
 * @desc Get processing pipeline health and performance
 */
router.get('/processing',
  validate([
    query('timeframe').optional().isIn(['1h', '4h', '24h', '7d']).withMessage('Invalid timeframe'),
    query('include_details').optional().isBoolean().withMessage('Include details must be boolean')
  ]),
  async (req, res, next) => {
    try {
      const { timeframe = '24h', include_details = false } = req.query;
      const dbService = req.app.locals.dbService;

      // Convert timeframe to PostgreSQL interval
      const intervalMap = {
        '1h': '1 hour',
        '4h': '4 hours',
        '24h': '24 hours',
        '7d': '7 days'
      };
      const interval = intervalMap[timeframe];

      // Get processing statistics for the specified timeframe
      const processingStats = await dbService.db.query(`
        SELECT 
          task_type,
          status,
          COUNT(*) as count,
          AVG(progress) as avg_progress,
          AVG(EXTRACT(EPOCH FROM (completed_at - started_at))) as avg_duration_seconds,
          MIN(created_at) as first_task,
          MAX(completed_at) as last_completed
        FROM documents.processing_tasks
        WHERE created_at > NOW() - INTERVAL '${interval}'
        GROUP BY task_type, status
        ORDER BY task_type, status
      `);

      // Get throughput metrics
      const throughputStats = await dbService.db.query(`
        SELECT 
          DATE_TRUNC('hour', created_at) as hour,
          COUNT(*) as tasks_created,
          COUNT(CASE WHEN status = 'completed' THEN 1 END) as tasks_completed,
          COUNT(CASE WHEN status = 'failed' THEN 1 END) as tasks_failed
        FROM documents.processing_tasks
        WHERE created_at > NOW() - INTERVAL '${interval}'
        GROUP BY DATE_TRUNC('hour', created_at)
        ORDER BY hour DESC
      `);

      // Get current queue status
      const queueStats = await dbService.db.query(`
        SELECT 
          task_type,
          COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending,
          COUNT(CASE WHEN status = 'running' THEN 1 END) as running,
          MIN(CASE WHEN status = 'pending' THEN created_at END) as oldest_pending
        FROM documents.processing_tasks
        WHERE status IN ('pending', 'running')
        GROUP BY task_type
        ORDER BY pending DESC
      `);

      // Calculate performance metrics
      const totalTasks = processingStats.rows.reduce((sum, row) => sum + parseInt(row.count), 0);
      const completedTasks = processingStats.rows
        .filter(row => row.status === 'completed')
        .reduce((sum, row) => sum + parseInt(row.count), 0);
      const failedTasks = processingStats.rows
        .filter(row => row.status === 'failed')
        .reduce((sum, row) => sum + parseInt(row.count), 0);

      const avgProcessingTime = processingStats.rows
        .filter(row => row.status === 'completed' && row.avg_duration_seconds)
        .reduce((sum, row, _, arr) => sum + parseFloat(row.avg_duration_seconds) / arr.length, 0);

      const processingMetrics = {
        timeframe,
        overview: {
          total_tasks: totalTasks,
          completed_tasks: completedTasks,
          failed_tasks: failedTasks,
          running_tasks: processingStats.rows
            .filter(row => row.status === 'running')
            .reduce((sum, row) => sum + parseInt(row.count), 0),
          success_rate: totalTasks > 0 ? ((completedTasks / totalTasks) * 100).toFixed(2) : 0,
          avg_processing_time_seconds: avgProcessingTime.toFixed(2)
        },
        queue_status: queueStats.rows.map(row => ({
          task_type: row.task_type,
          pending: parseInt(row.pending),
          running: parseInt(row.running),
          oldest_pending: row.oldest_pending
        })),
        throughput: throughputStats.rows.map(row => ({
          hour: row.hour,
          created: parseInt(row.tasks_created),
          completed: parseInt(row.tasks_completed),
          failed: parseInt(row.tasks_failed),
          completion_rate: parseInt(row.tasks_created) > 0 
            ? ((parseInt(row.tasks_completed) / parseInt(row.tasks_created)) * 100).toFixed(2)
            : 0
        }))
      };

      // Include detailed breakdown if requested
      if (include_details) {
        processingMetrics.by_task_type = processingStats.rows.reduce((acc, row) => {
          if (!acc[row.task_type]) {
            acc[row.task_type] = {
              task_type: row.task_type,
              total: 0,
              completed: 0,
              failed: 0,
              running: 0,
              pending: 0,
              avg_duration: 0
            };
          }
          
          acc[row.task_type][row.status] = parseInt(row.count);
          acc[row.task_type].total += parseInt(row.count);
          
          if (row.status === 'completed' && row.avg_duration_seconds) {
            acc[row.task_type].avg_duration = parseFloat(row.avg_duration_seconds);
          }
          
          return acc;
        }, {});
        
        processingMetrics.by_task_type = Object.values(processingMetrics.by_task_type);
      }

      res.success(processingMetrics, 'Processing metrics retrieved successfully');
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route GET /api/ui/monitor/alerts
 * @desc Get active system alerts and warnings
 */
router.get('/alerts',
  validate([
    query('severity').optional().isIn(['info', 'warning', 'error', 'critical']).withMessage('Invalid severity level'),
    query('category').optional().isIn(['system', 'database', 'processing', 'security']).withMessage('Invalid category'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100')
  ]),
  async (req, res, next) => {
    try {
      const { severity, category, limit = 20 } = req.query;
      const dbService = req.app.locals.dbService;

      const alerts = [];

      // System alerts
      if (!category || category === 'system') {
        const memoryUsage = (os.totalmem() - os.freemem()) / os.totalmem();
        const loadAvg = os.loadavg()[0] / os.cpus().length;

        if (memoryUsage > 0.9) {
          alerts.push({
            id: 'system-memory-high',
            category: 'system',
            severity: 'critical',
            title: 'High Memory Usage',
            message: `Memory usage is at ${(memoryUsage * 100).toFixed(1)}%`,
            timestamp: new Date().toISOString(),
            details: { memory_usage_percent: (memoryUsage * 100).toFixed(2) }
          });
        }

        if (loadAvg > 2.0) {
          alerts.push({
            id: 'system-load-high',
            category: 'system',
            severity: 'warning',
            title: 'High System Load',
            message: `System load average is ${loadAvg.toFixed(2)}`,
            timestamp: new Date().toISOString(),
            details: { load_average: loadAvg }
          });
        }

        if (process.uptime() > 7 * 24 * 60 * 60) { // 7 days
          alerts.push({
            id: 'system-uptime-long',
            category: 'system',
            severity: 'info',
            title: 'Long Uptime',
            message: `System has been running for ${Math.floor(process.uptime() / (24 * 60 * 60))} days`,
            timestamp: new Date().toISOString(),
            details: { uptime_days: Math.floor(process.uptime() / (24 * 60 * 60)) }
          });
        }
      }

      // Processing alerts
      if (!category || category === 'processing') {
        const failedTasks = await dbService.db.query(`
          SELECT COUNT(*) as failed_count
          FROM documents.processing_tasks
          WHERE status = 'failed' AND created_at > NOW() - INTERVAL '1 hour'
        `);

        const pendingTasks = await dbService.db.query(`
          SELECT COUNT(*) as pending_count
          FROM documents.processing_tasks
          WHERE status = 'pending' AND created_at < NOW() - INTERVAL '30 minutes'
        `);

        if (parseInt(failedTasks.rows[0].failed_count) > 10) {
          alerts.push({
            id: 'processing-high-failure-rate',
            category: 'processing',
            severity: 'error',
            title: 'High Processing Failure Rate',
            message: `${failedTasks.rows[0].failed_count} tasks failed in the last hour`,
            timestamp: new Date().toISOString(),
            details: { failed_tasks: failedTasks.rows[0].failed_count }
          });
        }

        if (parseInt(pendingTasks.rows[0].pending_count) > 100) {
          alerts.push({
            id: 'processing-queue-backup',
            category: 'processing',
            severity: 'warning',
            title: 'Processing Queue Backup',
            message: `${pendingTasks.rows[0].pending_count} tasks have been pending for over 30 minutes`,
            timestamp: new Date().toISOString(),
            details: { pending_tasks: pendingTasks.rows[0].pending_count }
          });
        }
      }

      // Database alerts
      if (!category || category === 'database') {
        try {
          const dbStats = await dbService.db.getStatistics();
          const poolStats = dbStats.pool;

          if (poolStats && poolStats.idleCount < 2) {
            alerts.push({
              id: 'database-low-connections',
              category: 'database',
              severity: 'warning',
              title: 'Low Available Database Connections',
              message: `Only ${poolStats.idleCount} idle connections available`,
              timestamp: new Date().toISOString(),
              details: poolStats
            });
          }

          if (poolStats && poolStats.waitingCount > 5) {
            alerts.push({
              id: 'database-connection-waiting',
              category: 'database',
              severity: 'error',
              title: 'Database Connection Bottleneck',
              message: `${poolStats.waitingCount} connections waiting for available pool connections`,
              timestamp: new Date().toISOString(),
              details: poolStats
            });
          }
        } catch (error) {
          alerts.push({
            id: 'database-stats-error',
            category: 'database',
            severity: 'error',
            title: 'Database Statistics Error',
            message: 'Unable to retrieve database statistics',
            timestamp: new Date().toISOString(),
            details: { error: error.message }
          });
        }
      }

      // Filter by severity if specified
      const filteredAlerts = severity 
        ? alerts.filter(alert => alert.severity === severity)
        : alerts;

      // Sort by severity (critical -> error -> warning -> info) and timestamp
      const severityOrder = { critical: 4, error: 3, warning: 2, info: 1 };
      const sortedAlerts = filteredAlerts.sort((a, b) => {
        const severityDiff = severityOrder[b.severity] - severityOrder[a.severity];
        if (severityDiff !== 0) return severityDiff;
        return new Date(b.timestamp) - new Date(a.timestamp);
      });

      // Apply limit
      const limitedAlerts = sortedAlerts.slice(0, limit);

      const alertSummary = {
        total_alerts: filteredAlerts.length,
        critical: filteredAlerts.filter(a => a.severity === 'critical').length,
        error: filteredAlerts.filter(a => a.severity === 'error').length,
        warning: filteredAlerts.filter(a => a.severity === 'warning').length,
        info: filteredAlerts.filter(a => a.severity === 'info').length,
        by_category: filteredAlerts.reduce((acc, alert) => {
          acc[alert.category] = (acc[alert.category] || 0) + 1;
          return acc;
        }, {})
      };

      const response = {
        alerts: limitedAlerts,
        summary: alertSummary,
        filters: { severity, category },
        generated_at: new Date().toISOString()
      };

      res.success(response, 'System alerts retrieved successfully');
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route GET /api/ui/monitor/metrics/realtime
 * @desc Get real-time system metrics for dashboards
 */
router.get('/metrics/realtime', async (req, res, next) => {
  try {
    const dbService = req.app.locals.dbService;

    // Get real-time metrics (last 5 minutes)
    const realtimeMetrics = {
      timestamp: new Date().toISOString(),
      system: {
        cpu_load: os.loadavg()[0] / os.cpus().length,
        memory_usage: (os.totalmem() - os.freemem()) / os.totalmem(),
        uptime: process.uptime(),
        active_handles: process._getActiveHandles().length,
        active_requests: process._getActiveRequests().length
      },
      database: {
        connected: await dbService.db.healthCheck(),
        pool_stats: dbService.db.getStatus().poolStatus || {}
      }
    };

    // Get recent processing activity
    const recentActivity = await dbService.db.query(`
      SELECT 
        status,
        COUNT(*) as count
      FROM documents.processing_tasks
      WHERE created_at > NOW() - INTERVAL '5 minutes'
        OR (status = 'running' AND started_at > NOW() - INTERVAL '5 minutes')
      GROUP BY status
    `);

    realtimeMetrics.processing = recentActivity.rows.reduce((acc, row) => {
      acc[row.status] = parseInt(row.count);
      return acc;
    }, { pending: 0, running: 0, completed: 0, failed: 0 });

    // Get queue depths
    const queueDepths = await dbService.db.query(`
      SELECT 
        task_type,
        COUNT(*) as depth
      FROM documents.processing_tasks
      WHERE status = 'pending'
      GROUP BY task_type
      ORDER BY depth DESC
      LIMIT 10
    `);

    realtimeMetrics.queues = queueDepths.rows;

    res.success(realtimeMetrics, 'Real-time metrics retrieved successfully');
  } catch (error) {
    next(error);
  }
});

/**
 * @route POST /api/ui/monitor/alerts/:id/acknowledge
 * @desc Acknowledge a system alert
 */
router.post('/alerts/:id/acknowledge',
  validate([
    query('user_id').optional().isUUID().withMessage('User ID must be a valid UUID')
  ]),
  async (req, res, next) => {
    try {
      const { id: alertId } = req.params;
      const { user_id } = req.query;
      const dbService = req.app.locals.dbService;

      // Store alert acknowledgment (create a simple alerts table if needed)
      try {
        await dbService.db.query(`
          CREATE TABLE IF NOT EXISTS analytics.alert_acknowledgments (
            id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
            alert_id VARCHAR(255) NOT NULL,
            user_id UUID,
            acknowledged_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            notes TEXT
          )
        `);

        await dbService.create('analytics.alert_acknowledgments', {
          alert_id: alertId,
          user_id: user_id || null,
          notes: req.body.notes || null
        });
      } catch (dbError) {
        console.error('Could not store alert acknowledgment:', dbError);
      }

      // Emit WebSocket event
      if (req.app.locals.io) {
        req.app.locals.io.emit('alert_acknowledged', {
          alert_id: alertId,
          user_id,
          timestamp: new Date().toISOString()
        });
      }

      res.success({
        alert_id: alertId,
        acknowledged: true,
        acknowledged_at: new Date().toISOString()
      }, 'Alert acknowledged successfully');
    } catch (error) {
      next(error);
    }
  }
);

module.exports = router;