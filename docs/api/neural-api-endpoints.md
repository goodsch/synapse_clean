# Neural API Endpoints Documentation

## Overview

The Neural API provides REST endpoints and WebSocket support for the Synapse neural UI components. It enables real-time text processing, knowledge graph querying, memory decay tracking, and system monitoring.

## Base URL

```
http://localhost:3001/api
```

## Authentication

Currently, no authentication is required. Authentication will be added in future versions.

## Endpoints

### Health & Status

#### GET /api/health
Get overall system health status.

**Response:**
```json
{
  "status": "healthy",
  "uptime": 3600.5,
  "timestamp": "2025-09-30T12:00:00.000Z",
  "databases": {
    "postgres": {
      "status": "healthy",
      "connected": true,
      "responseTime": 5
    },
    "neo4j": {
      "status": "healthy",
      "connected": true,
      "responseTime": 8
    },
    "redis": {
      "status": "healthy",
      "connected": true,
      "responseTime": 2
    },
    "qdrant": {
      "status": "healthy",
      "connected": true,
      "responseTime": 10
    }
  }
}
```

#### GET /api/health/live
Kubernetes liveness probe.

**Response:**
```json
{
  "status": "alive",
  "timestamp": "2025-09-30T12:00:00.000Z",
  "uptime": 3600.5
}
```

#### GET /api/health/ready
Kubernetes readiness probe.

**Response:**
```json
{
  "status": "ready",
  "postgres": true,
  "neo4j": true,
  "redis": true,
  "qdrant": true
}
```

### Neural Pipeline

#### POST /api/neural/pipeline/process
Process text through the neural pipeline.

**Request Body:**
```json
{
  "text": "Your text to process goes here...",
  "documentId": "optional-document-id",
  "options": {
    "extractEntities": true,
    "extractRelationships": true,
    "generateVectors": true,
    "decayEnabled": true
  }
}
```

**Response:** `202 Accepted`
```json
{
  "success": true,
  "processingId": "uuid",
  "documentId": "uuid",
  "message": "Text processing started",
  "statusUrl": "/api/neural/pipeline/status/uuid"
}
```

**WebSocket Events:**
- `processing:started` - When processing begins
- `processing:update` - Progress updates
- `processing:completed` - When processing finishes
- `processing:failed` - On error

#### GET /api/neural/pipeline/status/:id
Get processing status for a specific job.

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "documentId": "uuid",
    "status": "processing",
    "progress": 65,
    "stages": {
      "parsing": "completed",
      "entityExtraction": "completed",
      "relationshipExtraction": "processing",
      "vectorGeneration": "pending",
      "graphStorage": "pending"
    },
    "startedAt": "2025-09-30T12:00:00.000Z",
    "entities": 15,
    "relationships": 8
  }
}
```

**Possible status values:**
- `processing` - Currently processing
- `completed` - Successfully completed
- `failed` - Processing failed

#### GET /api/neural/pipeline/history
Get recent processing history.

**Query Parameters:**
- `limit` (default: 50) - Number of results
- `status` (optional) - Filter by status: `processing`, `completed`, `failed`

**Response:**
```json
{
  "success": true,
  "data": [...],
  "count": 25
}
```

### Knowledge Graph

#### GET /api/knowledge/graph/:documentId
Get knowledge graph for a document.

**Query Parameters:**
- `depth` (default: 2) - Graph traversal depth
- `limit` (default: 100) - Maximum nodes/edges

**Response:**
```json
{
  "success": true,
  "data": {
    "documentId": "uuid",
    "nodes": [
      {
        "id": "1",
        "label": "Entity Name",
        "type": "Person",
        "properties": {}
      }
    ],
    "edges": [
      {
        "id": "rel-1",
        "source": "1",
        "target": "2",
        "type": "KNOWS",
        "properties": {
          "confidence": 0.95
        }
      }
    ],
    "stats": {
      "nodeCount": 25,
      "edgeCount": 42
    }
  }
}
```

#### GET /api/knowledge/relationships
Get entity relationships with filtering.

**Query Parameters:**
- `entityId` - Filter by entity ID
- `entityText` - Filter by entity text
- `relationshipType` - Filter by relationship type
- `limit` (default: 50)
- `offset` (default: 0)

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "rel-1",
      "source": {
        "id": "1",
        "text": "Alice",
        "type": "Person"
      },
      "target": {
        "id": "2",
        "text": "Bob",
        "type": "Person"
      },
      "relationship": {
        "type": "KNOWS",
        "confidence": 0.95,
        "properties": {}
      }
    }
  ],
  "count": 15,
  "pagination": {
    "limit": 50,
    "offset": 0
  }
}
```

#### GET /api/knowledge/entities
Search and list entities.

**Query Parameters:**
- `search` - Search term
- `type` - Entity type filter
- `documentId` - Document filter
- `limit` (default: 50)
- `offset` (default: 0)

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "1",
      "text": "Alice",
      "type": "Person",
      "properties": {},
      "documentId": "uuid"
    }
  ],
  "count": 25,
  "pagination": {
    "limit": 50,
    "offset": 0
  }
}
```

#### GET /api/knowledge/stats
Get knowledge graph statistics.

**Response:**
```json
{
  "success": true,
  "data": {
    "entities": 1250,
    "relationships": 3420,
    "documents": 45
  }
}
```

### Memory Decay

#### GET /api/memory/decay
Get decay status for entities.

**Query Parameters:**
- `documentId` - Filter by document
- `entityId` - Filter by entity
- `limit` (default: 50)

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "entityId": "1",
      "text": "Concept",
      "type": "Idea",
      "documentId": "uuid",
      "lastAccessed": "2025-09-20T12:00:00.000Z",
      "accessCount": 15,
      "daysSinceAccess": 10,
      "strength": 0.85,
      "decayStatus": "strong"
    }
  ],
  "summary": {
    "total": 50,
    "strong": 20,
    "medium": 18,
    "weak": 12,
    "averageStrength": 0.72
  }
}
```

**Decay Status Values:**
- `strong` - strength > 0.7
- `medium` - strength 0.4-0.7
- `weak` - strength < 0.4

#### POST /api/memory/access
Record entity access to update decay.

**Request Body:**
```json
{
  "entityId": "1"
}
```
or
```json
{
  "entityText": "Concept"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Entity access recorded",
  "data": {
    "entityId": "1",
    "text": "Concept",
    "lastAccessed": "2025-09-30T12:00:00.000Z",
    "accessCount": 16
  }
}
```

**WebSocket Event:**
- `decay:update` - Broadcasted to all subscribers

#### GET /api/memory/decay/timeline
Get decay timeline for visualization.

**Query Parameters:**
- `documentId` - Filter by document
- `days` (default: 90) - Timeline span

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "daysAgo": 0,
      "entityCount": 25,
      "averageStrength": 0.95
    },
    {
      "daysAgo": 7,
      "entityCount": 20,
      "averageStrength": 0.80
    }
  ]
}
```

### System Metrics

#### GET /api/metrics
Get comprehensive system metrics.

**Response:**
```json
{
  "success": true,
  "timestamp": "2025-09-30T12:00:00.000Z",
  "data": {
    "system": {
      "uptime": 3600.5,
      "memory": {
        "used": 150000000,
        "total": 500000000,
        "percentage": 30
      },
      "cpu": {
        "usage": {},
        "loadAverage": [1.2, 1.5, 1.3],
        "cores": 8
      }
    },
    "databases": {
      "postgres": {...},
      "neo4j": {...},
      "redis": {...},
      "qdrant": {...}
    },
    "knowledgeGraph": {
      "entities": 1250,
      "relationships": 3420,
      "documents": 45
    }
  }
}
```

#### GET /api/metrics/performance
Get performance metrics over time.

**Query Parameters:**
- `hours` (default: 24) - Time range

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "timestamp": "2025-09-30T11:00:00.000Z",
      "cpu": 45.2,
      "memory": 35.8,
      "requests": 125,
      "responseTime": 85.3
    }
  ],
  "period": {
    "hours": 24,
    "points": 24
  }
}
```

#### GET /api/metrics/database
Get detailed database metrics.

**Response:**
```json
{
  "success": true,
  "data": {
    "postgres": {
      "config": {...},
      "pool": {...},
      "metrics": {...},
      "health": {...}
    },
    "neo4j": {...},
    "redis": {...},
    "qdrant": {...}
  }
}
```

## WebSocket API

### Connection

```javascript
import io from 'socket.io-client';

const socket = io('http://localhost:3001', {
  transports: ['websocket'],
  reconnection: true,
});

socket.on('connect', () => {
  console.log('Connected:', socket.id);
});
```

### Events

#### Subscribe to Processing Updates

```javascript
socket.emit('subscribe:processing', { processingId: 'uuid' });

socket.on('processing:update', (data) => {
  console.log('Processing update:', data);
});
```

#### Subscribe to Document Updates

```javascript
socket.emit('subscribe:document', { documentId: 'uuid' });

socket.on('document:update', (data) => {
  console.log('Document changed:', data);
});
```

#### Subscribe to Knowledge Graph Updates

```javascript
socket.emit('subscribe:graph', { documentId: 'uuid' });

socket.on('graph:update', (data) => {
  console.log('Graph updated:', data);
});
```

#### Subscribe to Memory Decay Updates

```javascript
socket.emit('subscribe:decay');

socket.on('decay:update', (data) => {
  console.log('Decay state changed:', data);
});
```

#### Subscribe to System Metrics

```javascript
socket.emit('subscribe:metrics');

socket.on('metrics:update', (data) => {
  console.log('System metrics:', data);
});
```

#### Record Entity Access

```javascript
socket.emit('entity:access', {
  entityId: '1',
  entityText: 'Concept'
});
```

#### Explore Graph Node

```javascript
socket.emit('graph:explore', {
  nodeId: '1',
  depth: 2
});

socket.on('graph:expanded', (data) => {
  console.log('Expanded graph:', data);
});
```

#### Ping-Pong

```javascript
socket.emit('ping');

socket.on('pong', (data) => {
  console.log('Latency:', Date.now() - data.timestamp);
});
```

#### Unsubscribe

```javascript
socket.emit('unsubscribe', {
  topic: 'processing',
  id: 'uuid'
});
```

## Error Handling

All errors follow this format:

```json
{
  "error": "Error Name",
  "message": "Human-readable error message",
  "errors": [...],
  "timestamp": "2025-09-30T12:00:00.000Z"
}
```

**Common HTTP Status Codes:**
- `200` - Success
- `202` - Accepted (async processing)
- `400` - Bad Request (validation error)
- `404` - Not Found
- `500` - Internal Server Error
- `503` - Service Unavailable

## Rate Limiting

No rate limiting currently implemented. Will be added in future versions.

## CORS

CORS is enabled for:
- `http://localhost:5173` (Vite dev server)
- `http://localhost:3000` (React dev server)

Configure additional origins via `CORS_ORIGINS` environment variable.

## Environment Variables

```bash
# Server Configuration
NEURAL_API_PORT=3001
NEURAL_API_HOST=0.0.0.0
CORS_ORIGINS=http://localhost:5173,http://localhost:3000

# Database Configuration
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DB=synapse
POSTGRES_USER=cortex
POSTGRES_PASSWORD=cortex

NEO4J_URI=bolt://localhost:7687
NEO4J_USER=neo4j
NEO4J_PASSWORD=cortexpassword

REDIS_HOST=localhost
REDIS_PORT=6379

QDRANT_URL=http://localhost:6333
```

## Starting the Server

```bash
# Start standalone neural API server
node src/api/standalone-server.js

# Or with npm script (add to package.json)
npm run api:start
```