/**
 * Content Upload Routes for NeuroGarden UI
 * Handles file uploads and proxies to ingestion API
 */

const express = require('express');
const multer = require('multer');
const FormData = require('form-data');
const axios = require('axios');
const AdmZip = require('adm-zip');
const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const os = require('os');
const router = express.Router();

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024 // 50MB max
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'application/pdf',
      'application/epub+zip',
      'text/plain',
      'text/markdown',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ];

    if (allowedTypes.includes(file.mimetype) ||
        file.originalname.match(/\.(pdf|epub|txt|md|docx)$/i)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Supported: PDF, EPUB, TXT, MD, DOCX'));
    }
  }
});

/**
 * Extract text content from EPUB file
 * EPUB is essentially a ZIP file containing HTML/XHTML documents
 * @param {Buffer} buffer - EPUB file buffer
 * @returns {Promise<string>} - Extracted text content
 */
async function extractEpubText(buffer) {
  try {
    const zip = new AdmZip(buffer);
    const zipEntries = zip.getEntries();
    const textParts = [];

    // Find and extract text from all HTML/XHTML files
    for (const entry of zipEntries) {
      const fileName = entry.entryName.toLowerCase();

      // Look for HTML/XHTML content files (typically in OEBPS or OPS folder)
      if ((fileName.endsWith('.html') || fileName.endsWith('.xhtml') || fileName.endsWith('.htm'))
          && !fileName.includes('nav.') && !fileName.includes('toc.')) {

        try {
          const htmlContent = entry.getData().toString('utf8');

          // Parse HTML and extract text using jsdom
          const dom = new JSDOM(htmlContent);
          const document = dom.window.document;

          // Remove script and style elements
          const scripts = document.querySelectorAll('script, style');
          scripts.forEach(el => el.remove());

          // Get text content while preserving paragraph structure
          const text = document.body.textContent || '';

          // Clean up whitespace but preserve paragraph breaks
          const cleanText = text
            .replace(/\r\n/g, '\n')  // Normalize line endings
            .replace(/\n{3,}/g, '\n\n')  // Max 2 consecutive newlines
            .replace(/[ \t]+/g, ' ')  // Normalize spaces and tabs
            .replace(/\n /g, '\n')  // Remove leading spaces after newlines
            .replace(/ \n/g, '\n')  // Remove trailing spaces before newlines
            .trim();

          if (cleanText.length > 0) {
            textParts.push(cleanText);
          }
        } catch (parseError) {
          console.error(`Failed to parse ${entry.entryName}:`, parseError.message);
        }
      }
    }

    const fullText = textParts.join('\n\n');
    return fullText;
  } catch (error) {
    throw new Error(`EPUB extraction failed: ${error.message}`);
  }
}

/**
 * POST /content/upload
 * Upload a file for processing
 */
router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No file provided'
      });
    }

    const metadata = req.body.metadata ? JSON.parse(req.body.metadata) : {};

    console.log(`[Content Upload] Receiving file: ${req.file.originalname} (${req.file.size} bytes)`);

    // Determine file type and process accordingly
    const fileExtension = req.file.originalname.split('.').pop().toLowerCase();

    // For now, convert to text and send to neural API for processing
    let textContent = '';

    if (fileExtension === 'txt' || fileExtension === 'md') {
      textContent = req.file.buffer.toString('utf-8');
    } else if (fileExtension === 'epub') {
      // Extract text from EPUB
      try {
        console.log(`[Content Upload] Extracting text from EPUB: ${req.file.originalname}`);
        textContent = await extractEpubText(req.file.buffer);
        console.log(`[Content Upload] Extracted ${textContent.length} characters from EPUB`);
      } catch (epubError) {
        console.error(`[Content Upload] EPUB extraction failed:`, epubError.message);

        // Return error response if EPUB extraction fails
        const content = {
          success: true,
          id: `content_${Date.now()}`,
          filename: req.file.originalname,
          size: req.file.size,
          type: fileExtension,
          status: 'error',
          processing_complete: false,
          text_content: '', // Empty content for failed extraction
          error: `Failed to extract text from EPUB: ${epubError.message}`,
          created_at: new Date().toISOString()
        };

        contentStore.unshift(content);
        return res.json(content);
      }
    } else {
      // Other formats - placeholder
      textContent = `Processing not yet implemented for: ${req.file.originalname}`;
    }

    // Send to neural API for processing
    const neuralApiUrl = process.env.NEURAL_API_URL || 'http://localhost:8001';

    // Use more content for better entity extraction (100k chars instead of 10k)
    const processingLimit = 100000;
    const textToProcess = textContent.length > processingLimit
      ? textContent.substring(0, processingLimit)
      : textContent;

    console.log(`[Content Upload] Sending ${textToProcess.length} chars to neural API at ${neuralApiUrl}`);

    try {
      const processResponse = await axios.post(`${neuralApiUrl}/neural/process`, {
        text: textToProcess,
        mode: 'extract'  // Use extract mode for better entity recognition
      }, {
        timeout: 30000
      });

      const result = processResponse.data;
      console.log(`[Content Upload] Neural processing complete:`, {
        concepts: result.concepts?.length || 0,
        pathways: result.pathways?.length || 0,
        processing_time: result.processing_time_ms
      });

      const content = {
        success: true,
        id: `content_${Date.now()}`,
        filename: req.file.originalname,
        size: req.file.size,
        type: fileExtension,
        status: 'processed',
        processing_complete: true,
        text_content: textContent, // Store full text for reader
        neural_result: {
          concepts: result.concepts || [],
          pathways: result.pathways || [],
          metrics: result.metrics || {},
          request_id: result.request_id
        },
        created_at: new Date().toISOString(),
        metadata
      };

      // Save to content store
      contentStore.unshift(content);

      res.json(content);

    } catch (neuralError) {
      console.error('[Content Upload] Neural processing failed:', neuralError.message);

      // Return success but mark as not processed
      const content = {
        success: true,
        id: `content_${Date.now()}`,
        filename: req.file.originalname,
        size: req.file.size,
        type: fileExtension,
        status: 'uploaded',
        processing_complete: false,
        text_content: textContent, // Store text even if neural processing failed
        error: 'Neural processing failed - file uploaded but not processed',
        created_at: new Date().toISOString(),
        metadata
      };

      // Save to content store
      contentStore.unshift(content);

      res.json(content);
    }

  } catch (error) {
    console.error('[Content Upload] Error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Upload failed'
    });
  }
});

// In-memory storage for uploaded content (temporary - would use database in production)
const contentStore = [];

/**
 * GET /content
 * List uploaded content
 */
router.get('/', async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 20;
  const start = (page - 1) * limit;
  const end = start + limit;

  const paginatedContents = contentStore
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(start, end);

  res.json({
    success: true,
    contents: paginatedContents,
    total: contentStore.length,
    page,
    limit
  });
});

/**
 * GET /content/:id
 * Get specific content item with full text content
 */
router.get('/:id', async (req, res) => {
  const content = contentStore.find(c => c.id === req.params.id);

  if (!content) {
    return res.status(404).json({
      success: false,
      error: 'Content not found'
    });
  }

  // Log for debugging
  console.log(`[Content GET] Retrieving ${content.filename}, has text_content: ${!!content.text_content}, length: ${content.text_content?.length || 0}`);

  // Return complete content including text for reader
  res.json({
    success: true,
    ...content,
    // Add additional fields needed by reader
    title: content.filename.replace(/\.[^/.]+$/, ''), // Remove extension for title
    author: content.metadata?.author || 'Unknown',
    word_count: content.text_content ? content.text_content.split(/\s+/).length : 0,
    content: content.text_content || '',
    processed_content: content.text_content || '',
    // Debug info (remove in production)
    _debug: {
      has_text_content: !!content.text_content,
      text_length: content.text_content?.length || 0
    }
  });
});

module.exports = router;