/**
 * Mock API Server for Synapse UI Demo
 * Provides simulated endpoints and WebSocket functionality
 */

const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const cors = require('cors');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

const PORT = process.env.PORT || 8082;

// Middleware
app.use(cors());
app.use(express.json());

// Simulated data stores
let documents = [];
let entities = [];
let relationships = [];
let pipelineStatus = {};
let systemMetrics = {
  documentsProcessed: 0,
  entitiesExtracted: 0,
  relationshipsFound: 0,
  avgConfidence: 0.85
};

// Health check endpoint
app.get('/api/monitor/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    services: {
      api: 'running',
      websocket: 'running',
      database: 'simulated',
      cache: 'simulated'
    },
    metrics: systemMetrics
  });
});

// Pipeline endpoints
app.post('/api/pipeline/start', (req, res) => {
  const pipelineId = `pipeline-${Date.now()}`;
  const { documentId, options = {} } = req.body;
  
  pipelineStatus[pipelineId] = {
    id: pipelineId,
    documentId,
    status: 'running',
    currentStage: 1,
    totalStages: 15,
    startTime: new Date().toISOString(),
    stages: [
      'Tokenization', 'Morphology', 'Syntax', 'Semantics', 'Discourse',
      'Knowledge', 'Patterns', 'Sentiment', 'Embeddings', 'Topics',
      'Summary', 'Neural', 'Hierarchy', 'Relations', 'Quality'
    ]
  };
  
  // Simulate pipeline progression
  simulatePipeline(pipelineId);
  
  res.json({
    pipelineId,
    status: 'started',
    message: 'Pipeline processing started'
  });
});

app.get('/api/pipeline/status/:id', (req, res) => {
  const { id } = req.params;
  const status = pipelineStatus[id];
  
  if (!status) {
    return res.status(404).json({ error: 'Pipeline not found' });
  }
  
  res.json(status);
});

// Document endpoints
app.get('/api/documents', (req, res) => {
  res.json({
    documents,
    total: documents.length
  });
});

app.post('/api/documents', (req, res) => {
  const doc = {
    id: `doc-${Date.now()}`,
    ...req.body,
    createdAt: new Date().toISOString()
  };
  documents.push(doc);
  
  // Broadcast to WebSocket clients
  broadcast({
    event: 'document:created',
    payload: doc
  });
  
  res.json(doc);
});

// Knowledge Graph endpoints
app.get('/api/graph/entities', (req, res) => {
  res.json({
    entities,
    total: entities.length
  });
});

app.post('/api/graph/entities', (req, res) => {
  const entity = {
    id: `entity-${Date.now()}`,
    ...req.body,
    createdAt: new Date().toISOString()
  };
  entities.push(entity);
  
  broadcast({
    event: 'entity:created',
    payload: entity
  });
  
  res.json(entity);
});

app.get('/api/graph/relationships', (req, res) => {
  res.json({
    relationships,
    total: relationships.length
  });
});

app.post('/api/graph/query', (req, res) => {
  // Simulate graph query results
  const mockResults = {
    nodes: generateMockNodes(10),
    edges: generateMockEdges(15),
    clusters: 3,
    confidence: 0.87
  };
  
  res.json(mockResults);
});

// Decay endpoints
app.get('/api/decay/status', (req, res) => {
  res.json({
    pathways: [
      { id: 'pw-1', strength: 0.95, lastAccessed: new Date().toISOString() },
      { id: 'pw-2', strength: 0.72, lastAccessed: new Date(Date.now() - 3600000).toISOString() },
      { id: 'pw-3', strength: 0.41, lastAccessed: new Date(Date.now() - 86400000).toISOString() }
    ],
    decayRate: 0.05,
    threshold: 0.3
  });
});

app.post('/api/decay/pathways/:id/strengthen', (req, res) => {
  const { id } = req.params;
  const { boostFactor = 0.2 } = req.body;
  
  broadcast({
    event: 'pathway:strengthened',
    payload: { id, boostFactor }
  });
  
  res.json({
    id,
    newStrength: Math.min(1, 0.7 + boostFactor),
    message: 'Pathway strengthened'
  });
});

// Search endpoints
app.post('/api/search/semantic', (req, res) => {
  const { query } = req.body;
  
  res.json({
    results: [
      { id: 'result-1', title: 'Neural Processing', relevance: 0.92 },
      { id: 'result-2', title: 'Synaptic Transmission', relevance: 0.87 },
      { id: 'result-3', title: 'Memory Consolidation', relevance: 0.81 }
    ],
    query,
    totalResults: 3
  });
});

// Monitor endpoints
app.get('/api/monitor/metrics', (req, res) => {
  res.json({
    ...systemMetrics,
    timestamp: new Date().toISOString(),
    performance: {
      avgProcessingTime: 2.3,
      throughput: 45,
      errorRate: 0.02
    }
  });
});

// WebSocket handling
wss.on('connection', (ws) => {
  console.log('WebSocket client connected');
  
  // Send initial connection message
  ws.send(JSON.stringify({
    event: 'connect',
    payload: {
      message: 'Connected to Synapse Mock API',
      timestamp: new Date().toISOString()
    }
  }));
  
  // Handle incoming messages
  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      console.log('WebSocket message received:', data);
      
      // Echo back for testing
      ws.send(JSON.stringify({
        event: 'echo',
        payload: data
      }));
    } catch (error) {
      console.error('Failed to parse WebSocket message:', error);
    }
  });
  
  ws.on('close', () => {
    console.log('WebSocket client disconnected');
  });
  
  // Send periodic updates
  const interval = setInterval(() => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        event: 'metrics:update',
        payload: {
          entities: entities.length,
          documents: documents.length,
          timestamp: new Date().toISOString()
        }
      }));
    }
  }, 5000);
  
  ws.on('close', () => {
    clearInterval(interval);
  });
});

// Helper functions
function broadcast(data) {
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(data));
    }
  });
}

function simulatePipeline(pipelineId) {
  let stage = 1;
  
  const interval = setInterval(() => {
    if (stage <= 15) {
      pipelineStatus[pipelineId].currentStage = stage;
      
      broadcast({
        event: 'pipeline:stage',
        payload: {
          pipelineId,
          stage,
          stageName: pipelineStatus[pipelineId].stages[stage - 1]
        }
      });
      
      stage++;
    } else {
      pipelineStatus[pipelineId].status = 'completed';
      pipelineStatus[pipelineId].endTime = new Date().toISOString();
      
      // Update metrics
      systemMetrics.documentsProcessed++;
      systemMetrics.entitiesExtracted += Math.floor(Math.random() * 50) + 10;
      systemMetrics.relationshipsFound += Math.floor(Math.random() * 100) + 20;
      
      broadcast({
        event: 'pipeline:complete',
        payload: {
          pipelineId,
          results: {
            entities: Math.floor(Math.random() * 50) + 10,
            relationships: Math.floor(Math.random() * 100) + 20,
            confidence: Math.random() * 0.3 + 0.7
          }
        }
      });
      
      clearInterval(interval);
    }
  }, 1000);
}

function generateMockNodes(count) {
  const nodes = [];
  for (let i = 0; i < count; i++) {
    nodes.push({
      id: `node-${i}`,
      label: `Entity ${i}`,
      type: ['Person', 'Organization', 'Location', 'Concept'][Math.floor(Math.random() * 4)],
      confidence: Math.random() * 0.3 + 0.7
    });
  }
  return nodes;
}

function generateMockEdges(count) {
  const edges = [];
  for (let i = 0; i < count; i++) {
    edges.push({
      id: `edge-${i}`,
      source: `node-${Math.floor(Math.random() * 10)}`,
      target: `node-${Math.floor(Math.random() * 10)}`,
      type: ['related_to', 'part_of', 'causes', 'influences'][Math.floor(Math.random() * 4)],
      weight: Math.random()
    });
  }
  return edges;
}

// Start server
server.listen(PORT, '0.0.0.0', () => {
  console.log(`
🧠 Synapse Mock API Server
==========================
📡 REST API: http://0.0.0.0:${PORT}
🔌 WebSocket: ws://0.0.0.0:${PORT}
✅ CORS enabled for all origins
📊 Simulated database responses
🎯 Ready for UI testing!
  `);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n👋 Shutting down mock server...');
  server.close(() => {
    process.exit(0);
  });
});