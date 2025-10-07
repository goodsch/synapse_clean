/**
 * Simple Content Upload Server
 * Lightweight server for handling file uploads without full database requirements
 */

const express = require('express');
const cors = require('cors');
const contentRoutes = require('./routes/content');

const app = express();
const PORT = process.env.PORT || 8080;

// Middleware
app.use(cors({
  origin: '*',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  exposedHeaders: ['Content-Range', 'X-Content-Range'],
  maxAge: 600
}));

app.use(express.json({ limit: '10mb' }));

// Explicit OPTIONS handler for preflight
app.options('*', cors());

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'content-upload'
  });
});

// Mount content routes at /api/ui to match other Cortex endpoints
app.use('/api/ui/content', contentRoutes);

// Start server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`
🚀 Content Upload Server running on http://localhost:${PORT}

Available endpoints:
  GET  /health              - Health check
  POST /content/upload      - Upload files for processing
  GET  /content             - List uploaded content
  GET  /content/:id         - Get specific content

Press Ctrl+C to stop
  `);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully');
  process.exit(0);
});