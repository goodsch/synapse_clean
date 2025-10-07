# Neural API Integration Guide

## Overview

This document provides integration guidance for connecting the Neural UI components to the backend API endpoints.

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      Frontend UI                             │
│  (React Components in src/ui/components/Neural/)            │
└──────────────────┬──────────────────────────────────────────┘
                   │
                   │ HTTP + WebSocket
                   │
┌──────────────────▼──────────────────────────────────────────┐
│              Neural API Server                               │
│           (Express + Socket.io)                              │
│    - /api/neural - Processing pipeline                      │
│    - /api/knowledge - Knowledge graph                       │
│    - /api/memory - Decay tracking                           │
│    - /api/metrics - System monitoring                       │
└──────────────────┬──────────────────────────────────────────┘
                   │
     ┌─────────────┼─────────────┬────────────────┐
     │             │              │                │
┌────▼────┐  ┌────▼────┐  ┌─────▼─────┐  ┌──────▼──────┐
│ Postgres │  │  Neo4j  │  │   Redis   │  │   Qdrant    │
│  (docs)  │  │ (graph) │  │  (cache)  │  │  (vectors)  │
└─────────┘  └─────────┘  └───────────┘  └─────────────┘
```

## Quick Start

### 1. Start the API Server

```bash
# Install dependencies (if not already done)
npm install

# Start the standalone neural API server
node src/api/standalone-server.js

# Server will start on http://localhost:3001
```

### 2. Configure Frontend

```typescript
// src/ui/config/api.ts
export const API_CONFIG = {
  baseURL: process.env.VITE_API_URL || 'http://localhost:3001/api',
  wsURL: process.env.VITE_WS_URL || 'ws://localhost:3001',
  timeout: 30000,
};
```

### 3. Create API Client

```typescript
// src/ui/services/api-client.ts
import axios from 'axios';
import { API_CONFIG } from '../config/api';

export const apiClient = axios.create({
  baseURL: API_CONFIG.baseURL,
  timeout: API_CONFIG.timeout,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add request interceptor
apiClient.interceptors.request.use((config) => {
  // Add request ID for tracking
  config.headers['X-Request-ID'] = crypto.randomUUID();
  return config;
});

// Add response interceptor
apiClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    console.error('API Error:', error);
    throw error;
  }
);
```

### 4. Create WebSocket Client

```typescript
// src/ui/services/websocket-client.ts
import io, { Socket } from 'socket.io-client';
import { API_CONFIG } from '../config/api';

class WebSocketClient {
  private socket: Socket | null = null;

  connect() {
    if (this.socket?.connected) return;

    this.socket = io(API_CONFIG.wsURL, {
      transports: ['websocket'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 5,
    });

    this.socket.on('connect', () => {
      console.log('WebSocket connected:', this.socket?.id);
    });

    this.socket.on('disconnect', (reason) => {
      console.log('WebSocket disconnected:', reason);
    });

    this.socket.on('error', (error) => {
      console.error('WebSocket error:', error);
    });
  }

  disconnect() {
    this.socket?.disconnect();
  }

  subscribe(event: string, handler: (data: any) => void) {
    this.socket?.on(event, handler);
  }

  unsubscribe(event: string, handler?: (data: any) => void) {
    if (handler) {
      this.socket?.off(event, handler);
    } else {
      this.socket?.off(event);
    }
  }

  emit(event: string, data: any) {
    this.socket?.emit(event, data);
  }
}

export const wsClient = new WebSocketClient();
```

## Component Integration Examples

### Neural Pipeline Status

```typescript
// src/ui/components/Neural/NeuralPipelineStatus.tsx
import { useEffect, useState } from 'react';
import { apiClient } from '../../services/api-client';
import { wsClient } from '../../services/websocket-client';

interface ProcessingStatus {
  id: string;
  status: 'processing' | 'completed' | 'failed';
  progress: number;
  stages: Record<string, string>;
}

export function NeuralPipelineStatus({ processingId }: { processingId: string }) {
  const [status, setStatus] = useState<ProcessingStatus | null>(null);

  useEffect(() => {
    // Initial fetch
    apiClient.get(`/neural/pipeline/status/${processingId}`)
      .then((response) => setStatus(response.data))
      .catch((error) => console.error('Failed to fetch status:', error));

    // Subscribe to real-time updates
    wsClient.emit('subscribe:processing', { processingId });

    const handleUpdate = (data: any) => {
      if (data.processingId === processingId) {
        setStatus((prev) => ({ ...prev, ...data.updates }));
      }
    };

    wsClient.subscribe('processing:update', handleUpdate);

    return () => {
      wsClient.unsubscribe('processing:update', handleUpdate);
      wsClient.emit('unsubscribe', { topic: 'processing', id: processingId });
    };
  }, [processingId]);

  if (!status) return <div>Loading...</div>;

  return (
    <div className="pipeline-status">
      <h3>Processing Status: {status.status}</h3>
      <div className="progress-bar">
        <div style={{ width: `${status.progress}%` }} />
      </div>
      <ul>
        {Object.entries(status.stages).map(([stage, state]) => (
          <li key={stage}>
            {stage}: {state}
          </li>
        ))}
      </ul>
    </div>
  );
}
```

### Knowledge Graph Visualization

```typescript
// src/ui/components/Neural/KnowledgeGraphLive.tsx
import { useEffect, useState } from 'react';
import { apiClient } from '../../services/api-client';
import { wsClient } from '../../services/websocket-client';

interface GraphData {
  nodes: Array<{ id: string; label: string; type: string }>;
  edges: Array<{ id: string; source: string; target: string }>;
}

export function KnowledgeGraphLive({ documentId }: { documentId: string }) {
  const [graphData, setGraphData] = useState<GraphData | null>(null);

  useEffect(() => {
    // Initial fetch
    apiClient.get(`/knowledge/graph/${documentId}`)
      .then((response) => setGraphData(response.data))
      .catch((error) => console.error('Failed to fetch graph:', error));

    // Subscribe to graph updates
    wsClient.emit('subscribe:graph', { documentId });

    const handleUpdate = (data: any) => {
      if (data.documentId === documentId) {
        setGraphData((prev) => ({
          nodes: [...(prev?.nodes || []), ...data.newNodes],
          edges: [...(prev?.edges || []), ...data.newEdges],
        }));
      }
    };

    wsClient.subscribe('graph:update', handleUpdate);

    return () => {
      wsClient.unsubscribe('graph:update', handleUpdate);
    };
  }, [documentId]);

  const handleNodeClick = (nodeId: string) => {
    // Explore graph node
    wsClient.emit('graph:explore', { nodeId, depth: 1 });

    wsClient.subscribe('graph:expanded', (data) => {
      if (data.nodeId === nodeId) {
        // Update graph with expanded data
        setGraphData((prev) => ({
          nodes: [...(prev?.nodes || []), ...data.data.nodes],
          edges: [...(prev?.edges || []), ...data.data.edges],
        }));
      }
    });
  };

  if (!graphData) return <div>Loading graph...</div>;

  return (
    <div className="knowledge-graph">
      {/* Render graph visualization here */}
      {/* Use library like cytoscape.js, d3, or react-force-graph */}
    </div>
  );
}
```

### Decay Monitor

```typescript
// src/ui/components/Neural/DecayMonitor.tsx
import { useEffect, useState } from 'react';
import { apiClient } from '../../services/api-client';
import { wsClient } from '../../services/websocket-client';

interface DecayData {
  entityId: string;
  text: string;
  strength: number;
  decayStatus: 'strong' | 'medium' | 'weak';
  lastAccessed: string;
}

export function DecayMonitor({ documentId }: { documentId?: string }) {
  const [decayData, setDecayData] = useState<DecayData[]>([]);

  useEffect(() => {
    // Fetch decay status
    const params = documentId ? `?documentId=${documentId}` : '';
    apiClient.get(`/memory/decay${params}`)
      .then((response) => setDecayData(response.data))
      .catch((error) => console.error('Failed to fetch decay data:', error));

    // Subscribe to decay updates
    wsClient.emit('subscribe:decay');

    const handleDecayUpdate = (data: any) => {
      setDecayData((prev) => {
        const index = prev.findIndex((item) => item.entityId === data.entityId);
        if (index >= 0) {
          const updated = [...prev];
          updated[index] = { ...updated[index], ...data };
          return updated;
        }
        return prev;
      });
    };

    wsClient.subscribe('decay:update', handleDecayUpdate);

    return () => {
      wsClient.unsubscribe('decay:update', handleDecayUpdate);
    };
  }, [documentId]);

  const handleEntityClick = (entityId: string) => {
    // Record entity access
    wsClient.emit('entity:access', { entityId });

    // Update locally
    setDecayData((prev) =>
      prev.map((item) =>
        item.entityId === entityId
          ? { ...item, lastAccessed: new Date().toISOString(), strength: Math.min(1, item.strength + 0.1) }
          : item
      )
    );
  };

  return (
    <div className="decay-monitor">
      <h3>Memory Decay Status</h3>
      <ul>
        {decayData.map((item) => (
          <li
            key={item.entityId}
            onClick={() => handleEntityClick(item.entityId)}
            className={`decay-${item.decayStatus}`}
          >
            <span>{item.text}</span>
            <span className="strength-bar">
              <div style={{ width: `${item.strength * 100}%` }} />
            </span>
            <span className="status">{item.decayStatus}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
```

### System Metrics Dashboard

```typescript
// src/ui/components/Neural/NeuralMonitoringDashboard.tsx
import { useEffect, useState } from 'react';
import { apiClient } from '../../services/api-client';
import { wsClient } from '../../services/websocket-client';

interface SystemMetrics {
  system: {
    uptime: number;
    memory: { used: number; total: number; percentage: number };
  };
  databases: Record<string, any>;
  knowledgeGraph: {
    entities: number;
    relationships: number;
    documents: number;
  };
}

export function NeuralMonitoringDashboard() {
  const [metrics, setMetrics] = useState<SystemMetrics | null>(null);

  useEffect(() => {
    // Initial fetch
    apiClient.get('/metrics')
      .then((response) => setMetrics(response.data))
      .catch((error) => console.error('Failed to fetch metrics:', error));

    // Subscribe to real-time metrics updates
    wsClient.emit('subscribe:metrics');

    const handleMetricsUpdate = (data: SystemMetrics) => {
      setMetrics(data);
    };

    wsClient.subscribe('metrics:update', handleMetricsUpdate);

    return () => {
      wsClient.unsubscribe('metrics:update', handleMetricsUpdate);
    };
  }, []);

  if (!metrics) return <div>Loading metrics...</div>;

  return (
    <div className="monitoring-dashboard">
      <div className="metric-card">
        <h4>System Uptime</h4>
        <p>{Math.floor(metrics.system.uptime / 3600)} hours</p>
      </div>

      <div className="metric-card">
        <h4>Memory Usage</h4>
        <div className="progress-bar">
          <div style={{ width: `${metrics.system.memory.percentage}%` }} />
        </div>
        <p>{metrics.system.memory.percentage.toFixed(1)}%</p>
      </div>

      <div className="metric-card">
        <h4>Knowledge Graph</h4>
        <ul>
          <li>Entities: {metrics.knowledgeGraph.entities}</li>
          <li>Relationships: {metrics.knowledgeGraph.relationships}</li>
          <li>Documents: {metrics.knowledgeGraph.documents}</li>
        </ul>
      </div>
    </div>
  );
}
```

## Error Handling

```typescript
// src/ui/services/error-handler.ts
import { AxiosError } from 'axios';

export function handleAPIError(error: unknown): string {
  if (error instanceof AxiosError) {
    if (error.response) {
      // Server responded with error
      return error.response.data?.message || error.message;
    } else if (error.request) {
      // No response received
      return 'No response from server. Please check your connection.';
    }
  }

  return error instanceof Error ? error.message : 'Unknown error occurred';
}
```

## Environment Variables

```bash
# .env.development
VITE_API_URL=http://localhost:3001/api
VITE_WS_URL=ws://localhost:3001

# .env.production
VITE_API_URL=https://api.synapse.example.com/api
VITE_WS_URL=wss://api.synapse.example.com
```

## Testing

```typescript
// src/ui/services/__tests__/api-client.test.ts
import { apiClient } from '../api-client';
import { vi } from 'vitest';

describe('API Client', () => {
  it('should add request ID to headers', async () => {
    const mockGet = vi.spyOn(apiClient, 'get');

    await apiClient.get('/test');

    expect(mockGet).toHaveBeenCalled();
    const config = mockGet.mock.calls[0][1];
    expect(config?.headers?.['X-Request-ID']).toBeDefined();
  });
});
```

## Best Practices

1. **Error Handling**: Always wrap API calls in try-catch blocks
2. **Loading States**: Show loading indicators during API calls
3. **Retry Logic**: Implement exponential backoff for failed requests
4. **Caching**: Cache frequently accessed data (e.g., with React Query)
5. **WebSocket Cleanup**: Always unsubscribe in useEffect cleanup
6. **Type Safety**: Use TypeScript interfaces for API responses
7. **Request Cancellation**: Cancel requests on component unmount
8. **Optimistic Updates**: Update UI immediately, rollback on error

## Deployment Checklist

- [ ] Configure CORS origins for production domain
- [ ] Set up SSL/TLS for WebSocket connections (wss://)
- [ ] Enable request rate limiting
- [ ] Add authentication/authorization
- [ ] Set up monitoring and alerting
- [ ] Configure database connection pooling
- [ ] Enable compression for API responses
- [ ] Set up API documentation (Swagger/OpenAPI)
- [ ] Configure logging and error tracking
- [ ] Test WebSocket reconnection logic