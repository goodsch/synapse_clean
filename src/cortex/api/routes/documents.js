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
 * @desc Get document content with optional format conversion and metadata
 * Supports EPUB, TXT, MD, PDF formats with proper metadata extraction
 */
router.get('/:id/content',
  validate([
    validationRules.uuid,
    query('format').optional().isIn(['raw', 'markdown', 'html', 'text', 'json']).withMessage('Invalid format'),
    query('include_overlays').optional().isBoolean().withMessage('Include overlays must be boolean'),
    query('include_metadata').optional().isBoolean().withMessage('Include metadata must be boolean')
  ]),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const {
        format = 'raw',
        include_overlays = false,
        include_metadata = true
      } = req.query;
      const dbService = req.app.locals.dbService;

      const document = await dbService.getDocumentById(id);
      if (!document) {
        return res.error('DOCUMENT_NOT_FOUND', 'Document not found', 404);
      }

      let content = document.content;

      // Handle file-based documents
      if (!content && document.file_path) {
        try {
          const fileExtension = path.extname(document.file_path).toLowerCase();

          if (document.content_type.startsWith('text/') ||
              ['.txt', '.md', '.markdown'].includes(fileExtension)) {
            content = await fs.readFile(document.file_path, 'utf-8');
          } else if (fileExtension === '.epub' || document.content_type === 'application/epub+zip') {
            // EPUB files need special handling - check if extracted content exists
            const extractedPath = document.file_path.replace(/\.epub$/i, '.txt');
            try {
              content = await fs.readFile(extractedPath, 'utf-8');
            } catch (extractError) {
              // If extracted file doesn't exist, return helpful message
              content = `EPUB file: ${document.title}\n\nContent extraction pending. Please process this document to extract readable text.\n\nFile size: ${document.file_size} bytes\nFormat: EPUB`;
            }
          } else {
            // For other binary files, return metadata
            content = `Binary file: ${document.title}\nSize: ${document.file_size} bytes\nType: ${document.content_type}\n\nTo read this content, please process the document first.`;
          }
        } catch (error) {
          console.error(`Error reading document file ${document.file_path}:`, error);
          return res.error('FILE_READ_ERROR', 'Could not read document file', 500);
        }
      }

      // If still no content, provide helpful message
      if (!content) {
        content = `Document: ${document.title}\n\nContent not yet available. Status: ${document.processing_status}\n\nPlease upload or process this document to view its content.`;
      }

      // Format conversion
      let formattedContent = content;
      if (format !== 'raw' && content) {
        switch (format) {
          case 'html':
            // Convert to HTML with proper escaping and line breaks
            formattedContent = content
              .replace(/&/g, '&amp;')
              .replace(/</g, '&lt;')
              .replace(/>/g, '&gt;')
              .replace(/\n\n/g, '</p><p>')
              .replace(/\n/g, '<br>');
            formattedContent = `<p>${formattedContent}</p>`;
            break;
          case 'markdown':
            // Enhanced text to markdown conversion
            formattedContent = content.replace(/^(.+)$/gm, (match, line) => {
              if (line.trim().length === 0) return line;
              // Convert chapter headings
              if (line.match(/^(Chapter|CHAPTER)\s+\d+/i)) return `# ${line}`;
              // Convert section headings (all caps, short lines)
              if (line.match(/^[A-Z][A-Z\s]{3,50}$/) && line.length < 60) return `## ${line}`;
              return line;
            });
            break;
          case 'text':
            // Strip any HTML tags if present
            formattedContent = content.replace(/<[^>]*>/g, '');
            break;
          case 'json':
            // Return as JSON structure
            formattedContent = JSON.stringify({
              text: content,
              length: content.length,
              lines: content.split('\n').length,
              words: content.split(/\s+/).length
            }, null, 2);
            break;
        }
      }

      // Build response with metadata
      const response = {
        document_id: id,
        title: document.title,
        content_type: document.content_type,
        format,
        content: formattedContent
      };

      // Add rich metadata if requested
      if (include_metadata) {
        const metadata = document.metadata ? JSON.parse(document.metadata) : {};
        response.metadata = {
          author: metadata.author || 'Unknown',
          created_at: document.created_at,
          updated_at: document.updated_at,
          file_size: document.file_size,
          status: document.status,
          processing_status: document.processing_status,
          ...metadata
        };

        // Add reading progress if available
        if (document.processing_summary) {
          response.progress = {
            overall: document.processing_summary.overall_progress || 0,
            status: document.processing_summary.status || 'pending',
            tasks_completed: document.processing_summary.completed_tasks || 0,
            tasks_total: document.processing_summary.total_tasks || 0
          };
        }
      }

      // Include overlays if requested
      if (include_overlays && document.overlays) {
        response.overlays = document.overlays;
      }

      // Add content statistics
      if (formattedContent) {
        response.statistics = {
          characters: formattedContent.length,
          words: formattedContent.split(/\s+/).filter(w => w.length > 0).length,
          lines: formattedContent.split('\n').length,
          reading_time_minutes: Math.ceil(formattedContent.split(/\s+/).length / 200) // Avg 200 words/min
        };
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

/**
 * @route GET /api/ui/documents/:id/pathways
 * @desc Get neural pathways for a specific document
 * Returns pathways with strength, decay rates, and activation history
 */
router.get('/:id/pathways',
  validate([
    validationRules.uuid,
    query('min_strength').optional().isFloat({ min: 0, max: 1 }).withMessage('Min strength must be between 0 and 1'),
    query('pathway_type').optional().isIn(['semantic', 'temporal', 'usage', 'confidence']).withMessage('Invalid pathway type'),
    query('include_history').optional().isBoolean().withMessage('Include history must be boolean'),
    query('limit').optional().isInt({ min: 1, max: 1000 }).withMessage('Limit must be between 1 and 1000')
  ]),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const {
        min_strength = 0.1,
        pathway_type,
        include_history = false,
        limit = 100
      } = req.query;

      const dbService = req.app.locals.dbService;

      // Check if document exists
      const document = await dbService.findById('documents.documents', id);
      if (!document) {
        return res.error('DOCUMENT_NOT_FOUND', 'Document not found', 404);
      }

      // Query neural pathways from knowledge graph
      let pathwayQuery = `
        SELECT
          np.id,
          np.pathway_type,
          np.strength,
          np.decay_rate,
          np.last_activation,
          np.activation_count,
          np.created_at,
          np.properties,
          e1.id as from_entity_id,
          e1.name as from_entity_name,
          e1.type as from_entity_type,
          e2.id as to_entity_id,
          e2.name as to_entity_name,
          e2.type as to_entity_type
        FROM neural.pathways np
        JOIN knowledge.entities e1 ON np.from_entity_id = e1.id
        JOIN knowledge.entities e2 ON np.to_entity_id = e2.id
        WHERE (e1.document_id = $1 OR e2.document_id = $1)
          AND np.strength >= $2
      `;
      const params = [id, min_strength];

      if (pathway_type) {
        pathwayQuery += ` AND np.pathway_type = $${params.length + 1}`;
        params.push(pathway_type);
      }

      pathwayQuery += ` ORDER BY np.strength DESC, np.last_activation DESC LIMIT $${params.length + 1}`;
      params.push(limit);

      const pathwaysResult = await dbService.db.query(pathwayQuery, params);

      // Format pathways with decay calculation
      const pathways = pathwaysResult.rows.map(pathway => {
        const timeSinceActivation = Date.now() - new Date(pathway.last_activation).getTime();
        const daysSinceActivation = timeSinceActivation / (1000 * 60 * 60 * 24);
        const currentStrength = Math.max(0, pathway.strength * Math.exp(-pathway.decay_rate * daysSinceActivation));

        return {
          id: pathway.id,
          type: pathway.pathway_type,
          from_entity: {
            id: pathway.from_entity_id,
            name: pathway.from_entity_name,
            type: pathway.from_entity_type
          },
          to_entity: {
            id: pathway.to_entity_id,
            name: pathway.to_entity_name,
            type: pathway.to_entity_type
          },
          strength: {
            original: parseFloat(pathway.strength),
            current: parseFloat(currentStrength.toFixed(4)),
            decay_rate: parseFloat(pathway.decay_rate)
          },
          activation: {
            last_activated: pathway.last_activation,
            count: parseInt(pathway.activation_count),
            days_since: parseFloat(daysSinceActivation.toFixed(2))
          },
          metadata: pathway.properties,
          created_at: pathway.created_at
        };
      });

      // Optionally include activation history
      if (include_history && pathways.length > 0) {
        const pathwayIds = pathways.map(p => p.id);
        const historyQuery = `
          SELECT
            pathway_id,
            activated_at,
            activation_source,
            strength_before,
            strength_after
          FROM neural.pathway_activations
          WHERE pathway_id = ANY($1)
          ORDER BY activated_at DESC
          LIMIT 1000
        `;
        const historyResult = await dbService.db.query(historyQuery, [pathwayIds]);

        // Group history by pathway
        const historyByPathway = {};
        historyResult.rows.forEach(record => {
          if (!historyByPathway[record.pathway_id]) {
            historyByPathway[record.pathway_id] = [];
          }
          historyByPathway[record.pathway_id].push({
            activated_at: record.activated_at,
            source: record.activation_source,
            strength_change: parseFloat((record.strength_after - record.strength_before).toFixed(4))
          });
        });

        pathways.forEach(pathway => {
          pathway.activation_history = historyByPathway[pathway.id] || [];
        });
      }

      // Calculate summary statistics
      const summary = {
        total_pathways: pathways.length,
        avg_strength: pathways.length > 0
          ? (pathways.reduce((sum, p) => sum + p.strength.current, 0) / pathways.length).toFixed(4)
          : 0,
        active_pathways: pathways.filter(p => p.strength.current >= 0.3).length,
        decaying_pathways: pathways.filter(p => p.strength.current < p.strength.original * 0.5).length,
        pathway_types: [...new Set(pathways.map(p => p.type))]
      };

      res.success({
        document_id: id,
        pathways,
        summary
      }, 'Neural pathways retrieved successfully');
    } catch (error) {
      console.error('Error retrieving pathways:', error);
      next(error);
    }
  }
);

/**
 * @route GET /api/ui/documents/:id/relationships
 * @desc Get knowledge graph relationships for a specific document
 * Returns entities and their connections extracted from the document
 */
router.get('/:id/relationships',
  validate([
    validationRules.uuid,
    query('min_confidence').optional().isFloat({ min: 0, max: 1 }).withMessage('Min confidence must be between 0 and 1'),
    query('relationship_types').optional().isString().withMessage('Relationship types must be comma-separated string'),
    query('entity_types').optional().isString().withMessage('Entity types must be comma-separated string'),
    query('include_properties').optional().isBoolean().withMessage('Include properties must be boolean'),
    query('limit').optional().isInt({ min: 1, max: 1000 }).withMessage('Limit must be between 1 and 1000')
  ]),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const {
        min_confidence = 0.3,
        relationship_types,
        entity_types,
        include_properties = true,
        limit = 200
      } = req.query;

      const dbService = req.app.locals.dbService;

      // Check if document exists
      const document = await dbService.findById('documents.documents', id);
      if (!document) {
        return res.error('DOCUMENT_NOT_FOUND', 'Document not found', 404);
      }

      // Parse filter arrays
      const relationshipTypeArray = relationship_types ? relationship_types.split(',').map(t => t.trim()) : null;
      const entityTypeArray = entity_types ? entity_types.split(',').map(t => t.trim()) : null;

      // Query entities from this document
      let entityQuery = `
        SELECT
          id,
          name,
          type,
          confidence,
          properties,
          created_at,
          updated_at
        FROM knowledge.entities
        WHERE document_id = $1
          AND confidence >= $2
      `;
      const entityParams = [id, min_confidence];

      if (entityTypeArray) {
        entityQuery += ` AND type = ANY($${entityParams.length + 1})`;
        entityParams.push(entityTypeArray);
      }

      entityQuery += ` ORDER BY confidence DESC`;

      const entitiesResult = await dbService.db.query(entityQuery, entityParams);

      if (entitiesResult.rows.length === 0) {
        return res.success({
          document_id: id,
          entities: [],
          relationships: [],
          summary: {
            total_entities: 0,
            total_relationships: 0,
            entity_types: [],
            relationship_types: []
          }
        }, 'No knowledge graph data found for document');
      }

      // Query relationships between these entities
      const entityIds = entitiesResult.rows.map(e => e.id);
      let relationshipQuery = `
        SELECT
          r.id,
          r.from_entity_id,
          r.to_entity_id,
          r.relationship_type,
          r.weight,
          r.properties,
          r.created_at,
          e1.name as from_name,
          e1.type as from_type,
          e1.confidence as from_confidence,
          e2.name as to_name,
          e2.type as to_type,
          e2.confidence as to_confidence
        FROM knowledge.relationships r
        JOIN knowledge.entities e1 ON r.from_entity_id = e1.id
        JOIN knowledge.entities e2 ON r.to_entity_id = e2.id
        WHERE (r.from_entity_id = ANY($1) OR r.to_entity_id = ANY($1))
          AND r.weight >= $2
      `;
      const relationshipParams = [entityIds, min_confidence];

      if (relationshipTypeArray) {
        relationshipQuery += ` AND r.relationship_type = ANY($${relationshipParams.length + 1})`;
        relationshipParams.push(relationshipTypeArray);
      }

      relationshipQuery += ` ORDER BY r.weight DESC LIMIT $${relationshipParams.length + 1}`;
      relationshipParams.push(limit);

      const relationshipsResult = await dbService.db.query(relationshipQuery, relationshipParams);

      // Format entities
      const entities = entitiesResult.rows.map(entity => ({
        id: entity.id,
        name: entity.name,
        type: entity.type,
        confidence: parseFloat(entity.confidence),
        ...(include_properties && entity.properties ? { properties: entity.properties } : {}),
        created_at: entity.created_at,
        updated_at: entity.updated_at
      }));

      // Format relationships
      const relationships = relationshipsResult.rows.map(rel => ({
        id: rel.id,
        type: rel.relationship_type,
        from: {
          id: rel.from_entity_id,
          name: rel.from_name,
          type: rel.from_type,
          confidence: parseFloat(rel.from_confidence)
        },
        to: {
          id: rel.to_entity_id,
          name: rel.to_name,
          type: rel.to_type,
          confidence: parseFloat(rel.to_confidence)
        },
        weight: parseFloat(rel.weight),
        ...(include_properties && rel.properties ? { properties: rel.properties } : {}),
        created_at: rel.created_at
      }));

      // Calculate summary statistics
      const entityTypeCount = {};
      entities.forEach(e => {
        entityTypeCount[e.type] = (entityTypeCount[e.type] || 0) + 1;
      });

      const relationshipTypeCount = {};
      relationships.forEach(r => {
        relationshipTypeCount[r.type] = (relationshipTypeCount[r.type] || 0) + 1;
      });

      const summary = {
        total_entities: entities.length,
        total_relationships: relationships.length,
        entity_types: Object.keys(entityTypeCount).map(type => ({
          type,
          count: entityTypeCount[type]
        })),
        relationship_types: Object.keys(relationshipTypeCount).map(type => ({
          type,
          count: relationshipTypeCount[type]
        })),
        avg_confidence: entities.length > 0
          ? (entities.reduce((sum, e) => sum + e.confidence, 0) / entities.length).toFixed(4)
          : 0,
        avg_relationship_weight: relationships.length > 0
          ? (relationships.reduce((sum, r) => sum + r.weight, 0) / relationships.length).toFixed(4)
          : 0
      };

      res.success({
        document_id: id,
        document_title: document.title,
        entities,
        relationships,
        summary
      }, 'Knowledge graph relationships retrieved successfully');
    } catch (error) {
      console.error('Error retrieving relationships:', error);
      next(error);
    }
  }
);

module.exports = router;