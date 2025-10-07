# Synapse API Integration Guide

Complete guide for integrating NeuroGarden UI with Synapse backend APIs.

## Architecture Overview

### Service Stack

```
┌─────────────────────────────────────────────────────────┐
│                    NeuroGarden UI                        │
│                   (Vite + Vue 3)                        │
│                   Port: 5173                            │
└─────────────────────────────────────────────────────────┘
                        │
            ┌───────────┴────────────┐
            │                        │
┌───────────▼────────┐   ┌──────────▼────────────┐
│   Neural API       │   │    Cortex API         │
│   (FastAPI)        │   │    (Express.js)       │
│   Port: 8001       │   │    Port: 8080         │
│                    │   │                       │
│ • Text Processing  │   │ • Pipeline Management │
│ • Pathway Analysis │   │ • Knowledge Graph     │
│ • Concept Extract  │   │ • Document Management │
│ • Taxonomy         │   │ • Decay Monitoring    │
└────────────────────┘   └───────────────────────┘
```

## Quick Start

### 1. Start All Services

```bash
# Start complete stack (Neural API + Cortex API + NeuroGarden)
./scripts/start-ui-stack.sh

# Or start services individually
cd src/api && uvicorn main:app --host 0.0.0.0 --port 8001 --reload  # Neural API
cd src/cortex/api && node server.js                                  # Cortex API
cd src/neurogarden && npm run dev                                    # NeuroGarden
```

### 2. Verify Services

```bash
# Test all API endpoints
./scripts/test-api-integration.sh

# Manual health checks
curl http://localhost:8001/health  # Neural API
curl http://localhost:8080/health  # Cortex API
open http://localhost:5173         # NeuroGarden
```

### 3. Stop All Services

```bash
./scripts/stop-ui-stack.sh
```

## API Configuration

### Environment Variables

```env
# src/neurogarden/.env

# Neural API (Python FastAPI - port 8001)
VITE_NEURAL_API_URL=http://localhost:8001
VITE_NEURAL_WS_URL=ws://localhost:8001

# Cortex API (Node.js Express - port 8080)
VITE_API_BASE_URL=http://localhost:8080/api/ui
VITE_WS_BASE_URL=ws://localhost:8080

# Feature Flags
VITE_ENABLE_NEURAL_OVERLAY=true
VITE_ENABLE_REALTIME_UPDATES=true
VITE_ENABLE_KNOWLEDGE_GRAPH=true

# Timeouts
VITE_API_TIMEOUT=30000
VITE_WS_RECONNECT_ATTEMPTS=5
```

### Centralized Configuration

```typescript
// src/neurogarden/src/config/api.config.ts

export const apiConfig = {
  neural: {
    baseURL: 'http://localhost:8001',
    wsURL: 'ws://localhost:8001',
    timeout: 30000
  },
  cortex: {
    baseURL: 'http://localhost:8080/api/ui',
    wsURL: 'ws://localhost:8080',
    timeout: 30000
  },
  websocket: {
    reconnectAttempts: 5,
    reconnectDelay: 1000,
    heartbeatInterval: 30000
  }
}
```

## Neural API Integration

### API Client

```typescript
// src/neurogarden/src/services/api.ts

import { apiClient } from '../services/api'

// Health check
const status = await apiClient.healthCheck()

// Process text
const result = await apiClient.processText({
  text: 'Your text here',
  mode: 'analyze', // 'analyze' | 'extract' | 'synthesize' | 'transform'
  options: {}
})

// Query pathways
const pathways = await apiClient.queryPathways({
  min_strength: 0.5,
  max_results: 20
})

// Get concept
const concept = await apiClient.getConcept(conceptId)

// Get taxonomy
const taxonomy = await apiClient.getTaxonomy()

// Get statistics
const stats = await apiClient.getStatistics()
```

### Vue Composable

```vue
<script setup lang="ts">
import { useNeuralAPI } from '@/composables/useNeuralAPI'

const {
  isProcessing,
  isConnected,
  currentProgress,
  processedResults,
  processText,
  checkHealth
} = useNeuralAPI({
  autoConnect: true,
  enableWebSocket: true
})

// Check health on mount
await checkHealth()

// Process text
const result = await processText(
  'Artificial intelligence is transforming technology',
  'analyze'
)

// Access results
console.log(result.concepts)
console.log(result.pathways)
console.log(result.metrics)
</script>
```

### Neural API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/health` | GET | Health check |
| `/neural/process` | POST | Process text through neural engine |
| `/neural/analyze` | POST | Analyze relationships between texts |
| `/neural/pathways/query` | POST | Query pathways with filters |
| `/neural/pathways/{id}` | GET | Get specific pathway |
| `/neural/concepts/{id}` | GET | Get specific concept |
| `/neural/taxonomy` | GET | Get hierarchical taxonomy |
| `/neural/stats` | GET | Get processing statistics |

## Cortex API Integration

### API Client

```typescript
// src/neurogarden/src/services/cortex-api.ts

import { cortexAPI } from '../services/cortex-api'

// Health check
const status = await cortexAPI.healthCheck()

// Get documents
const { documents, total } = await cortexAPI.getDocuments({
  content_type: 'pdf',
  limit: 20
})

// Get knowledge graph
const graph = await cortexAPI.getKnowledgeGraph({
  entity_types: ['person', 'organization'],
  limit: 100
})

// Search knowledge graph
const nodes = await cortexAPI.searchKnowledgeGraph('machine learning', 20)

// Get pipeline status
const tasks = await cortexAPI.getPipelineStatus({
  status: 'running'
})

// Get system metrics
const metrics = await cortexAPI.getSystemMetrics()
```

### Vue Composable

```vue
<script setup lang="ts">
import { useCortexAPI } from '@/composables/useCortexAPI'

const {
  isLoading,
  documents,
  knowledgeGraph,
  systemMetrics,
  loadDocuments,
  loadKnowledgeGraph,
  loadSystemMetrics
} = useCortexAPI({
  autoConnect: true
})

// Load data
await loadDocuments({ limit: 10 })
await loadKnowledgeGraph({ limit: 50 })
await loadSystemMetrics()

// Access reactive data
console.log(documents.value)
console.log(knowledgeGraph.value)
console.log(systemMetrics.value)
</script>
```

### Cortex API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/health` | GET | Health check |
| `/api/ui/pipeline` | GET | Get pipeline tasks |
| `/api/ui/pipeline/stages` | GET | Get pipeline stage metrics |
| `/api/ui/pipeline/{id}/retry` | POST | Retry failed task |
| `/api/ui/knowledge-graph` | GET | Get knowledge graph data |
| `/api/ui/knowledge-graph/search` | GET | Search knowledge graph |
| `/api/ui/documents` | GET | Get documents |
| `/api/ui/documents/search` | GET | Search documents |
| `/api/ui/decay` | GET | Get decay statistics |
| `/api/ui/decay/alerts` | GET | Get decay alerts |
| `/api/ui/monitor` | GET | Get system monitor data |
| `/api/ui/monitor/metrics` | GET | Get system metrics |

## WebSocket Integration

### Neural API WebSocket

```typescript
import { apiClient } from '../services/api'

// Connect to WebSocket
const socket = apiClient.connectWebSocket((data) => {
  if (data.type === 'processing_update') {
    console.log('Progress:', data.progress)
  } else if (data.type === 'processing_complete') {
    console.log('Completed:', data.result)
  } else if (data.type === 'processing_error') {
    console.error('Error:', data.error)
  }
})

// Subscribe to pathway updates
apiClient.subscribeToPathway(pathwayId, (data) => {
  console.log('Pathway updated:', data)
})

// Disconnect
apiClient.disconnectWebSocket()
```

### Cortex API WebSocket

Cortex API WebSocket is available at `ws://localhost:8080` and emits the following events:

- `processing_update` - Real-time processing updates
- `document_change` - Document CRUD events
- `entity_update` - Entity changes
- `relationship_change` - Relationship updates
- `decay_alert` - Memory decay warnings
- `system_health` - System health updates (every 30s)

## Error Handling

### Automatic Retry Logic

Both API clients include automatic retry with exponential backoff:

```typescript
// Retryable errors
- Network timeouts (ECONNABORTED, ETIMEDOUT)
- Temporary failures (408, 429, 500, 502, 503, 504)
- Max retries: 3
- Retry delay: 1s, 2s, 3s
```

### Error Messages

```typescript
try {
  await apiClient.processText({ text: 'Sample' })
} catch (error) {
  // User-friendly error messages
  // - "Neural API is not responding..."
  // - "Request timeout. Please try again."
  // - "Invalid request. Please check your input."
}
```

## Loading States

### Neural API

```vue
<template>
  <div v-if="isProcessing">
    <div class="progress-bar" :style="{ width: currentProgress + '%' }"></div>
    <p>{{ currentStatus }}</p>
  </div>

  <div v-else-if="processedResults">
    <h3>Results</h3>
    <p>Concepts: {{ processedResults.concepts.length }}</p>
    <p>Pathways: {{ processedResults.pathways.length }}</p>
  </div>
</template>

<script setup lang="ts">
const {
  isProcessing,
  currentProgress,
  currentStatus,
  processedResults,
  processText
} = useNeuralAPI()
</script>
```

### Cortex API

```vue
<template>
  <div v-if="isLoading">
    <LoadingSpinner />
  </div>

  <div v-else-if="documents.length > 0">
    <DocumentList :documents="documents" />
  </div>
</template>

<script setup lang="ts">
const {
  isLoading,
  documents,
  loadDocuments
} = useCortexAPI()
</script>
```

## Type Safety

### TypeScript Interfaces

```typescript
// Neural API Types
interface ProcessRequest {
  text: string
  mode?: 'analyze' | 'extract' | 'synthesize' | 'transform'
  options?: Record<string, any>
}

interface ProcessResponse {
  request_id: string
  processed_at: string
  concepts: NeuralConcept[]
  pathways: NeuralPathway[]
  summary?: string
  metrics: {
    concept_count: number
    pathway_count: number
    text_length: number
    processing_complexity: number
  }
  processing_time_ms: number
}

// Cortex API Types
interface Document {
  id: string
  title: string
  content_type: string
  metadata: Record<string, any>
  created_at: string
}

interface KnowledgeGraphData {
  nodes: KnowledgeNode[]
  relationships: KnowledgeRelationship[]
  metadata: {
    node_count: number
    relationship_count: number
  }
}
```

## Testing

### Manual Testing

```bash
# Health checks
curl http://localhost:8001/health
curl http://localhost:8080/health

# Neural API - Process text
curl -X POST http://localhost:8001/neural/process \
  -H "Content-Type: application/json" \
  -d '{"text": "Test text", "mode": "analyze"}'

# Cortex API - Get documents
curl http://localhost:8080/api/ui/documents
```

### Automated Testing

```bash
# Run integration tests
./scripts/test-api-integration.sh

# Expected output:
# ✓ Neural API Health Check
# ✓ Neural API - Process Text
# ✓ Cortex API - Pipeline Status
# ✓ NeuroGarden frontend is accessible
```

## Performance Considerations

### Request Timeouts

- Default: 30 seconds
- Configurable via `VITE_API_TIMEOUT`
- Automatic retry for timeout errors

### Connection Pooling

Both backends use connection pooling:
- Neural API: FastAPI with async connections
- Cortex API: PostgreSQL/Neo4j/Qdrant pools

### Caching

- Neural API: In-memory caching for concepts/pathways
- Cortex API: Redis caching for frequent queries

### Rate Limiting

Cortex API includes rate limiting:
- 1000 requests per 15 minutes per IP
- Returns 429 with Retry-After header

## Troubleshooting

### Backend Not Running

```bash
# Check if services are running
lsof -i :8001  # Neural API
lsof -i :8080  # Cortex API
lsof -i :5173  # NeuroGarden

# Check logs
tail -f /tmp/synapse-neural-api.log
tail -f /tmp/synapse-cortex-api.log
```

### Connection Refused

```bash
# Verify services are listening
netstat -tuln | grep -E '8001|8080|5173'

# Check firewall
sudo ufw status
```

### CORS Errors

Update CORS settings in backend:
- Neural API: `main.py` - CORS middleware
- Cortex API: `server.js` - CORS origin configuration

### WebSocket Connection Issues

- Ensure WebSocket transports are enabled
- Check for proxies blocking WebSocket upgrades
- Verify WebSocket URL uses correct protocol (ws:// not http://)

## Production Deployment

### Environment Variables

```env
# Production configuration
VITE_NEURAL_API_URL=https://neural.synapse.example.com
VITE_API_BASE_URL=https://cortex.synapse.example.com/api/ui
VITE_NEURAL_WS_URL=wss://neural.synapse.example.com
VITE_WS_BASE_URL=wss://cortex.synapse.example.com
```

### Build Process

```bash
# Build NeuroGarden for production
cd src/neurogarden
npm run build

# Output: dist/ directory with optimized assets
```

### Nginx Configuration

```nginx
# Neural API proxy
location /api/neural {
    proxy_pass http://localhost:8001;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
}

# Cortex API proxy
location /api/cortex {
    proxy_pass http://localhost:8080;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
}
```

## References

- [Neural API Documentation](./neural-api.md)
- [Cortex API Documentation](./cortex-api.md)
- [NeuroGarden Component Library](./components.md)
- [WebSocket Integration Guide](./websocket-guide.md)