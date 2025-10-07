/**
 * Documents API Routes
 * Handles document management with processing status
 */

const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const { pagination, validate, validationRules } = require('../middleware');
const { query, body, param } = require('express-validator');

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadDir = path.join(__dirname, '..', '..', '..', 'uploads', 'documents');
    try {
      await fs.mkdir(uploadDir, { recursive: true });
      cb(null, uploadDir);
    } catch (error) {
      cb(error);
    }
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 50 * 1024 * 1024 // 50MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'text/plain',
      'text/markdown',
      'text/html',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/json'
    ];
    
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file type'), false);
    }
  }
});

/**
 * @route GET /api/ui/documents
 * @desc Get documents with filtering and pagination
 */
router.get('/',
  pagination(20, 100),
  validate([
    ...validationRules.pagination,
    query('status').optional().isIn(['uploaded', 'processing', 'completed', 'failed']).withMessage('Invalid status'),
    query('processing_status').optional().isIn(['pending', 'running', 'completed', 'failed']).withMessage('Invalid processing status'),
    query('content_type').optional().isString(),
    query('search').optional().isLength({ min: 2 }).withMessage('Search query must be at least 2 characters'),
    query('sort').optional().isIn(['created_at', 'title', 'file_size', 'processed_at']).withMessage('Invalid sort field'),
    query('order').optional().isIn(['asc', 'desc']).withMessage('Order must be asc or desc'),
    ...validationRules.dateRange
  ]),
  async (req, res, next) => {
    try {
      const {
        status,
        processing_status,
        content_type,
        search,
        sort = 'created_at',
        order = 'desc',
        start_date,
        end_date
      } = req.query;

      const filters = {
        status,
        processing_status,
        content_type,
        search,
        start_date,
        end_date
      };

      const dbService = req.app.locals.dbService;
      const result = await dbService.getDocuments(filters, req.pagination);

      // Add sorting
      if (sort && result.documents) {
        result.documents.sort((a, b) => {
          let aVal = a[sort];
          let bVal = b[sort];
          
          if (sort === 'file_size') {
            aVal = parseInt(aVal) || 0;
            bVal = parseInt(bVal) || 0;
          } else if (sort.includes('_at')) {
            aVal = new Date(aVal);
            bVal = new Date(bVal);
          } else {
            aVal = String(aVal).toLowerCase();
            bVal = String(bVal).toLowerCase();
          }

          const comparison = aVal < bVal ? -1 : aVal > bVal ? 1 : 0;
          return order === 'desc' ? -comparison : comparison;
        });
      }

      res.paginated(result.documents, result.total);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route GET /api/ui/documents/:id
 * @desc Get a specific document with full details
 */
router.get('/:id',
  validate([validationRules.uuid]),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const dbService = req.app.locals.dbService;

      const document = await dbService.getDocumentById(id);
      
      if (!document) {
        return res.error('DOCUMENT_NOT_FOUND', 'Document not found', 404);
      }

      // Add processing progress calculation
      if (document.processing_tasks && document.processing_tasks.length > 0) {
        const tasks = document.processing_tasks;
        const completedTasks = tasks.filter(t => t.status === 'completed').length;
        const failedTasks = tasks.filter(t => t.status === 'failed').length;
        const runningTasks = tasks.filter(t => t.status === 'running').length;
        
        document.processing_summary = {
          total_tasks: tasks.length,
          completed_tasks: completedTasks,
          failed_tasks: failedTasks,
          running_tasks: runningTasks,
          overall_progress: Math.round((completedTasks / tasks.length) * 100),
          status: failedTasks > 0 ? 'failed' :
                 runningTasks > 0 ? 'running' :
                 completedTasks === tasks.length ? 'completed' : 'pending'
        };
      }

      res.success(document, 'Document retrieved successfully');
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route POST /api/ui/documents
 * @desc Create a new document (text-based)
 */
router.post('/',
  validate([
    body('title').notEmpty().isLength({ max: 1000 }).withMessage('Title is required and must be less than 1000 characters'),
    body('content').notEmpty().withMessage('Content is required'),
    body('content_type').optional().isString().withMessage('Content type must be a string'),
    body('metadata').optional().isObject().withMessage('Metadata must be an object'),
    body('auto_process').optional().isBoolean().withMessage('Auto process must be boolean')
  ]),
  async (req, res, next) => {
    try {
      const {
        title,
        content,
        content_type = 'text/plain',
        metadata = {},
        auto_process = true
      } = req.body;

      const dbService = req.app.locals.dbService;

      // Create document
      const newDocument = await dbService.create('documents.documents', {
        title,
        content,
        content_type,
        file_size: content.length,
        checksum: require('crypto').createHash('md5').update(content).digest('hex'),
        status: 'uploaded',
        processing_status: auto_process ? 'pending' : 'manual',
        metadata: JSON.stringify(metadata)
      });

      // If auto-process is enabled, create initial processing tasks
      if (auto_process) {
        const processingTasks = [
          'text_extraction',
          'entity_extraction',
          'relationship_extraction',
          'semantic_analysis',
          'knowledge_integration'
        ];

        for (const taskType of processingTasks) {
          await dbService.create('documents.processing_tasks', {
            document_id: newDocument.id,
            task_type: taskType,
            status: 'pending'
          });
        }

        // Emit WebSocket event for processing queue
        if (req.app.locals.io) {
          req.app.locals.io.emit('processing_update', {
            document_id: newDocument.id,
            status: 'queued',
            message: 'Document queued for processing'
          });
        }
      }

      // Emit document creation event
      if (req.app.locals.io) {
        req.app.locals.io.emit('document_change', {
          action: 'created',
          document_id: newDocument.id,
          document: newDocument
        });
      }

      res.success(newDocument, 'Document created successfully');
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route POST /api/ui/documents/upload
 * @desc Upload a document file
 */
router.post('/upload',
  upload.single('document'),
  validate([
    body('title').optional().isLength({ max: 1000 }).withMessage('Title must be less than 1000 characters'),
    body('metadata').optional().isJSON().withMessage('Metadata must be valid JSON'),
    body('auto_process').optional().isBoolean().withMessage('Auto process must be boolean')
  ]),
  async (req, res, next) => {
    try {
      if (!req.file) {
        return res.error('NO_FILE', 'No file uploaded', 400);
      }

      const {
        title = req.file.originalname,
        metadata = '{}',
        auto_process = true
      } = req.body;

      const parsedMetadata = JSON.parse(metadata);
      const dbService = req.app.locals.dbService;

      // Read file content for text files
      let content = null;
      if (req.file.mimetype.startsWith('text/')) {
        content = await fs.readFile(req.file.path, 'utf-8');
      }

      // Create document
      const newDocument = await dbService.create('documents.documents', {
        title,
        content,
        content_type: req.file.mimetype,
        file_path: req.file.path,
        file_size: req.file.size,
        checksum: require('crypto').createHash('md5').update(await fs.readFile(req.file.path)).digest('hex'),
        status: 'uploaded',
        processing_status: auto_process ? 'pending' : 'manual',
        metadata: JSON.stringify({
          ...parsedMetadata,
          original_filename: req.file.originalname,
          upload_timestamp: new Date().toISOString()
        })
      });

      // Create processing tasks if auto-process enabled
      if (auto_process) {
        const processingTasks = [
          'file_analysis',
          'content_extraction',
          'text_extraction',
          'entity_extraction',
          'relationship_extraction',
          'semantic_analysis',
          'knowledge_integration'
        ];

        for (const taskType of processingTasks) {
          await dbService.create('documents.processing_tasks', {
            document_id: newDocument.id,
            task_type: taskType,
            status: 'pending'
          });
        }
      }

      // Emit events
      if (req.app.locals.io) {
        req.app.locals.io.emit('document_change', {
          action: 'uploaded',
          document_id: newDocument.id,
          document: newDocument
        });

        if (auto_process) {
          req.app.locals.io.emit('processing_update', {
            document_id: newDocument.id,
            status: 'queued',
            message: 'Document queued for processing'
          });
        }
      }

      res.success(newDocument, 'Document uploaded successfully');
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route PUT /api/ui/documents/:id
 * @desc Update document metadata
 */
router.put('/:id',
  validate([
    validationRules.uuid,
    body('title').optional().isLength({ max: 1000 }).withMessage('Title must be less than 1000 characters'),
    body('content').optional().isString(),
    body('metadata').optional().isObject().withMessage('Metadata must be an object')
  ]),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const updates = req.body;
      const dbService = req.app.locals.dbService;

      if (updates.metadata) {
        updates.metadata = JSON.stringify(updates.metadata);
      }

      const updatedDocument = await dbService.update('documents.documents', id, updates);

      if (!updatedDocument) {
        return res.error('DOCUMENT_NOT_FOUND', 'Document not found', 404);
      }

      // Emit WebSocket event
      if (req.app.locals.io) {
        req.app.locals.io.emit('document_change', {
          action: 'updated',
          document_id: id,
          changes: updates,
          document: updatedDocument
        });
      }

      res.success(updatedDocument, 'Document updated successfully');
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route DELETE /api/ui/documents/:id
 * @desc Delete a document and its associated files
 */
router.delete('/:id',
  validate([validationRules.uuid]),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const dbService = req.app.locals.dbService;

      const document = await dbService.findById('documents.documents', id);
      if (!document) {
        return res.error('DOCUMENT_NOT_FOUND', 'Document not found', 404);
      }

      // Delete physical file if exists
      if (document.file_path) {
        try {
          await fs.unlink(document.file_path);
        } catch (error) {
          console.warn('Could not delete file:', document.file_path, error.message);
        }
      }

      // Delete from database (CASCADE will handle related records)
      const deletedDocument = await dbService.delete('documents.documents', id);

      // Emit WebSocket event
      if (req.app.locals.io) {
        req.app.locals.io.emit('document_change', {
          action: 'deleted',
          document_id: id,
          document: deletedDocument
        });
      }

      res.success({ id }, 'Document deleted successfully');
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route POST /api/ui/documents/:id/process
 * @desc Manually trigger document processing
 */
router.post('/:id/process',
  validate([
    validationRules.uuid,
    body('tasks').optional().isArray().withMessage('Tasks must be an array'),
    body('priority').optional().isIn(['low', 'normal', 'high']).withMessage('Invalid priority level')
  ]),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const { tasks, priority = 'normal' } = req.body;
      const dbService = req.app.locals.dbService;

      const document = await dbService.findById('documents.documents', id);
      if (!document) {
        return res.error('DOCUMENT_NOT_FOUND', 'Document not found', 404);
      }

      // Default processing tasks
      const defaultTasks = [
        'content_extraction',
        'entity_extraction',
        'relationship_extraction',
        'semantic_analysis',
        'knowledge_integration'
      ];

      const processingTasks = tasks || defaultTasks;
      const createdTasks = [];

      for (const taskType of processingTasks) {
        const task = await dbService.create('documents.processing_tasks', {
          document_id: id,
          task_type: taskType,
          status: 'pending',
          priority
        });
        createdTasks.push(task);
      }

      // Update document processing status
      await dbService.update('documents.documents', id, {
        processing_status: 'pending'
      });

      // Emit WebSocket events
      if (req.app.locals.io) {
        req.app.locals.io.emit('processing_update', {
          document_id: id,
          status: 'queued',
          tasks: createdTasks.length,
          message: 'Document processing initiated'
        });
      }

      res.success({
        document_id: id,
        tasks_created: createdTasks.length,
        tasks: createdTasks
      }, 'Document processing initiated');
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route GET /api/ui/documents/:id/content
 * @desc Get document content with optional format conversion
 */
router.get('/:id/content',
  validate([
    validationRules.uuid,
    query('format').optional().isIn(['raw', 'markdown', 'html', 'text']).withMessage('Invalid format'),
    query('include_overlays').optional().isBoolean().withMessage('Include overlays must be boolean')
  ]),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const { format = 'raw', include_overlays = false } = req.query;
      const dbService = req.app.locals.dbService;

      const document = await dbService.getDocumentById(id);
      if (!document) {
        return res.error('DOCUMENT_NOT_FOUND', 'Document not found', 404);
      }

      let content = document.content;

      // Handle file-based documents
      if (!content && document.file_path) {
        try {
          if (document.content_type.startsWith('text/')) {
            content = await fs.readFile(document.file_path, 'utf-8');
          } else {
            // For binary files, return metadata about the file
            content = `Binary file: ${document.title}\nSize: ${document.file_size} bytes\nType: ${document.content_type}`;
          }
        } catch (error) {
          return res.error('FILE_READ_ERROR', 'Could not read document file', 500);
        }
      }

      // Format conversion (basic implementation)
      if (format !== 'raw' && content) {
        switch (format) {
          case 'html':
            content = content.replace(/\n/g, '<br>');
            break;
          case 'markdown':
            // Basic text to markdown conversion
            content = content.replace(/^(.+)$/gm, (match, line) => {
              if (line.trim().length === 0) return line;
              if (line.match(/^[A-Z][^.]*$/)) return `# ${line}`;
              return line;
            });
            break;
          case 'text':
            // Strip any HTML tags if present
            content = content.replace(/<[^>]*>/g, '');
            break;
        }
      }

      const response = {
        document_id: id,
        title: document.title,
        content_type: document.content_type,
        format,
        content
      };

      // Include overlays if requested
      if (include_overlays && document.overlays) {
        response.overlays = document.overlays;
      }

      res.success(response, 'Document content retrieved successfully');
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route GET /api/ui/documents/stats
 * @desc Get document statistics
 */
router.get('/stats', async (req, res, next) => {
  try {
    const dbService = req.app.locals.dbService;

    const stats = await dbService.db.query(`
      SELECT 
        COUNT(*) as total_documents,
        COUNT(CASE WHEN status = 'uploaded' THEN 1 END) as uploaded_count,
        COUNT(CASE WHEN processing_status = 'completed' THEN 1 END) as processed_count,
        COUNT(CASE WHEN processing_status = 'failed' THEN 1 END) as failed_count,
        SUM(file_size) as total_size,
        AVG(file_size) as avg_size,
        COUNT(CASE WHEN created_at > NOW() - INTERVAL '24 hours' THEN 1 END) as uploaded_last_24h,
        COUNT(CASE WHEN processed_at > NOW() - INTERVAL '24 hours' THEN 1 END) as processed_last_24h
      FROM documents.documents
    `);

    const typeStats = await dbService.db.query(`
      SELECT 
        content_type,
        COUNT(*) as count,
        SUM(file_size) as total_size,
        AVG(file_size) as avg_size
      FROM documents.documents
      GROUP BY content_type
      ORDER BY count DESC
    `);

    const processingStats = await dbService.db.query(`
      SELECT 
        processing_status,
        COUNT(*) as count
      FROM documents.documents
      GROUP BY processing_status
      ORDER BY count DESC
    `);

    const documentStats = {
      ...stats.rows[0],
      total_size: parseInt(stats.rows[0].total_size) || 0,
      avg_size: parseInt(stats.rows[0].avg_size) || 0,
      by_type: typeStats.rows,
      by_processing_status: processingStats.rows,
      success_rate: stats.rows[0].total_documents > 0 
        ? ((stats.rows[0].processed_count / stats.rows[0].total_documents) * 100).toFixed(2)
        : 0
    };

    res.success(documentStats, 'Document statistics retrieved successfully');
  } catch (error) {
    next(error);
  }
});

module.exports = router;