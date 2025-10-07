/**
 * Pipeline API Routes
 * Handles processing pipeline status and stage data
 */

const express = require('express');
const { pagination, validate, validationRules } = require('../middleware');
const { query, param } = require('express-validator');

const router = express.Router();

/**
 * @route GET /api/ui/pipeline
 * @desc Get processing pipeline status overview
 */
router.get('/', 
  pagination(20, 50),
  validate([
    ...validationRules.pagination,
    query('document_id').optional().isUUID().withMessage('Invalid document ID'),
    query('status').optional().isIn(['pending', 'running', 'completed', 'failed']).withMessage('Invalid status'),
    query('stage').optional().isString().withMessage('Stage must be a string')
  ]),
  async (req, res, next) => {
    try {
      const { document_id, status, stage } = req.query;
      const filters = { document_id, status, stage };
      
      const dbService = req.app.locals.dbService;
      const pipelineData = await dbService.getPipelineStatus(filters);
      
      // Apply pagination
      const { limit, offset } = req.pagination;
      const paginatedData = pipelineData.slice(offset, offset + limit);
      
      res.paginated(paginatedData, pipelineData.length);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route GET /api/ui/pipeline/stages
 * @desc Get pipeline stage metrics and statistics
 */
router.get('/stages', async (req, res, next) => {
  try {
    const dbService = req.app.locals.dbService;
    const stageMetrics = await dbService.getPipelineStageMetrics();
    
    res.success(stageMetrics, 'Pipeline stage metrics retrieved successfully');
  } catch (error) {
    next(error);
  }
});

/**
 * @route GET /api/ui/pipeline/:id
 * @desc Get specific pipeline task details
 */
router.get('/:id',
  validate([validationRules.uuid]),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const dbService = req.app.locals.dbService;
      
      const task = await dbService.findById('documents.processing_tasks', id);
      
      if (!task) {
        return res.error('TASK_NOT_FOUND', 'Pipeline task not found', 404);
      }

      // Get related document info
      const document = await dbService.findById('documents.documents', task.document_id);
      
      const taskDetails = {
        ...task,
        document: document ? {
          id: document.id,
          title: document.title,
          content_type: document.content_type
        } : null
      };

      res.success(taskDetails, 'Pipeline task details retrieved successfully');
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route POST /api/ui/pipeline/:id/retry
 * @desc Retry a failed pipeline task
 */
router.post('/:id/retry',
  validate([validationRules.uuid]),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const dbService = req.app.locals.dbService;
      
      const task = await dbService.findById('documents.processing_tasks', id);
      
      if (!task) {
        return res.error('TASK_NOT_FOUND', 'Pipeline task not found', 404);
      }

      if (task.status !== 'failed') {
        return res.error('INVALID_STATUS', 'Only failed tasks can be retried', 400);
      }

      // Reset task for retry
      const updatedTask = await dbService.update('documents.processing_tasks', id, {
        status: 'pending',
        progress: 0,
        error_message: null,
        started_at: null,
        completed_at: null
      });

      // Emit WebSocket event for real-time updates
      if (req.app.locals.io) {
        req.app.locals.io.emit('processing_update', {
          processing_id: id,
          status: 'pending',
          progress: 0,
          stage: task.task_type,
          message: 'Task queued for retry'
        });
      }

      res.success(updatedTask, 'Pipeline task queued for retry');
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route DELETE /api/ui/pipeline/:id
 * @desc Cancel a running pipeline task
 */
router.delete('/:id',
  validate([validationRules.uuid]),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const dbService = req.app.locals.dbService;
      
      const task = await dbService.findById('documents.processing_tasks', id);
      
      if (!task) {
        return res.error('TASK_NOT_FOUND', 'Pipeline task not found', 404);
      }

      if (!['pending', 'running'].includes(task.status)) {
        return res.error('INVALID_STATUS', 'Only pending or running tasks can be cancelled', 400);
      }

      // Cancel the task
      const cancelledTask = await dbService.update('documents.processing_tasks', id, {
        status: 'cancelled',
        completed_at: new Date(),
        error_message: 'Task cancelled by user'
      });

      // Emit WebSocket event
      if (req.app.locals.io) {
        req.app.locals.io.emit('processing_update', {
          processing_id: id,
          status: 'cancelled',
          progress: task.progress || 0,
          stage: task.task_type,
          message: 'Task cancelled by user'
        });
      }

      res.success(cancelledTask, 'Pipeline task cancelled successfully');
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route GET /api/ui/pipeline/document/:documentId
 * @desc Get all pipeline tasks for a specific document
 */
router.get('/document/:documentId',
  validate([param('documentId').isUUID().withMessage('Invalid document ID')]),
  async (req, res, next) => {
    try {
      const { documentId } = req.params;
      const dbService = req.app.locals.dbService;
      
      const tasks = await dbService.getPipelineStatus({ document_id: documentId });
      
      // Group by stage and calculate overall progress
      const stageGroups = {};
      let totalProgress = 0;
      let completedStages = 0;
      
      tasks.forEach(task => {
        if (!stageGroups[task.task_type]) {
          stageGroups[task.task_type] = {
            stage: task.task_type,
            tasks: [],
            status: 'pending',
            progress: 0
          };
        }
        
        stageGroups[task.task_type].tasks.push(task);
        
        // Update stage status and progress
        if (task.status === 'running') {
          stageGroups[task.task_type].status = 'running';
          stageGroups[task.task_type].progress = task.progress || 0;
        } else if (task.status === 'completed') {
          stageGroups[task.task_type].status = 'completed';
          stageGroups[task.task_type].progress = 100;
          completedStages++;
        } else if (task.status === 'failed') {
          stageGroups[task.task_type].status = 'failed';
        }
        
        totalProgress += task.progress || 0;
      });

      const stages = Object.values(stageGroups);
      const overallProgress = stages.length > 0 ? totalProgress / stages.length : 0;

      const documentPipeline = {
        document_id: documentId,
        stages,
        overall_progress: Math.round(overallProgress),
        completed_stages: completedStages,
        total_stages: stages.length,
        status: stages.some(s => s.status === 'failed') ? 'failed' :
                stages.some(s => s.status === 'running') ? 'running' :
                completedStages === stages.length ? 'completed' : 'pending'
      };

      res.success(documentPipeline, 'Document pipeline status retrieved successfully');
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route GET /api/ui/pipeline/stats
 * @desc Get pipeline statistics and performance metrics
 */
router.get('/stats', async (req, res, next) => {
  try {
    const dbService = req.app.locals.dbService;
    
    const stats = await dbService.db.query(`
      SELECT 
        COUNT(*) as total_tasks,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_tasks,
        COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed_tasks,
        COUNT(CASE WHEN status = 'running' THEN 1 END) as running_tasks,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_tasks,
        AVG(CASE WHEN status = 'completed' AND started_at IS NOT NULL AND completed_at IS NOT NULL 
            THEN EXTRACT(EPOCH FROM (completed_at - started_at)) END) as avg_completion_time,
        COUNT(CASE WHEN created_at > NOW() - INTERVAL '24 hours' THEN 1 END) as tasks_last_24h,
        COUNT(CASE WHEN created_at > NOW() - INTERVAL '1 hour' THEN 1 END) as tasks_last_hour
      FROM documents.processing_tasks
    `);

    const tasksByType = await dbService.db.query(`
      SELECT 
        task_type,
        COUNT(*) as count,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed,
        AVG(CASE WHEN status = 'completed' THEN progress END) as avg_progress
      FROM documents.processing_tasks
      GROUP BY task_type
      ORDER BY count DESC
    `);

    const pipelineStats = {
      ...stats.rows[0],
      avg_completion_time: parseFloat(stats.rows[0].avg_completion_time) || 0,
      tasks_by_type: tasksByType.rows,
      success_rate: stats.rows[0].total_tasks > 0 
        ? (stats.rows[0].completed_tasks / stats.rows[0].total_tasks * 100).toFixed(2)
        : 0
    };

    res.success(pipelineStats, 'Pipeline statistics retrieved successfully');
  } catch (error) {
    next(error);
  }
});

module.exports = router;