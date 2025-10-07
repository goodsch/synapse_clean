# Synapse Neural API

Backend API server providing REST endpoints and WebSocket support for Synapse neural UI components.

## Features

- 🚀 **Neural Pipeline Processing** - Process text through neural pipeline with real-time updates
- 🕸️ **Knowledge Graph API** - Query and explore entity relationships
- 🧠 **Memory Decay Tracking** - Monitor and update memory decay status
- 📊 **System Metrics** - Comprehensive monitoring and health checks
- 🔌 **WebSocket Support** - Real-time event streaming for UI updates
- 💾 **Database Pooling** - Optimized connections to PostgreSQL, Neo4j, Redis, and Qdrant
- ✅ **Kubernetes Ready** - Health probes for liveness and readiness

## Quick Start

```bash
# Install dependencies
npm install

# Start the server
npm run api:start

# Or in development mode
npm run api:dev
```

Server starts on `http://localhost:3001`

## Core Endpoints

### Health & Status
- `GET /api/health` - System health
- `GET /api/health/live` - Liveness probe
- `GET /api/health/ready` - Readiness probe

### Neural Pipeline
- `POST /api/neural/pipeline/process` - Process text
- `GET /api/neural/pipeline/status/:id` - Get status
- `GET /api/neural/pipeline/history` - History

### Knowledge Graph
- `GET /api/knowledge/graph/:documentId` - Get graph
- `GET /api/knowledge/relationships` - Query relationships
- `GET /api/knowledge/entities` - Search entities

### Memory Decay
- `GET /api/memory/decay` - Decay status
- `POST /api/memory/access` - Record access
- `GET /api/memory/decay/timeline` - Timeline

### Metrics
- `GET /api/metrics` - System metrics
- `GET /api/metrics/performance` - Performance
- `GET /api/metrics/database` - Database stats

## WebSocket Events

```javascript
const socket = io('http://localhost:3001');

// Subscribe
socket.emit('subscribe:processing', { processingId });
socket.emit('subscribe:metrics');

// Listen
socket.on('processing:update', (data) => { });
socket.on('metrics:update', (data) => { });
```

## Documentation

- [Complete API Reference](../../docs/api/neural-api-endpoints.md)
- [Frontend Integration Guide](../../docs/api/neural-api-integration.md)
- [Implementation Summary](../../docs/api/implementation-summary.md)

## Testing

```bash
npm test -- tests/api/
```

## License

MIT
