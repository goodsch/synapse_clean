# Integration Guide: Knowledge Graph Explorer

Complete guide for integrating the Knowledge Graph Explorer into your application.

## Table of Contents

1. [Standalone Integration](#standalone-integration)
2. [Component Integration](#component-integration)
3. [API Integration](#api-integration)
4. [Database Integration](#database-integration)
5. [Authentication Integration](#authentication-integration)
6. [Third-Party Integrations](#third-party-integrations)

---

## Standalone Integration

### Full Page Application

#### Basic Setup

```vue
<!-- src/views/KnowledgeGraphView.vue -->
<template>
  <div class="knowledge-graph-page">
    <KnowledgeGraphExplorer
      :initial-content-id="contentId"
      :max-depth="3"
      :enable-search="true"
      :enable-filters="true"
      @node-selected="handleNodeSelected"
      @error="handleError"
    />
  </div>
</template>

<script setup>
import { ref } from 'vue';
import KnowledgeGraphExplorer from '@/components/KnowledgeGraph/KnowledgeGraphExplorer.vue';

const contentId = ref('550e8400-e29b-41d4-a716-446655440000');

function handleNodeSelected(node) {
  console.log('Selected:', node);
  // Navigate to detail view, update sidebar, etc.
}

function handleError(error) {
  console.error('Graph error:', error);
  // Show error notification
}
</script>

<style scoped>
.knowledge-graph-page {
  width: 100vw;
  height: 100vh;
  overflow: hidden;
}
</style>
```

#### Router Configuration

```javascript
// src/router/index.js
import KnowledgeGraphView from '@/views/KnowledgeGraphView.vue';

const routes = [
  {
    path: '/knowledge-graph',
    name: 'KnowledgeGraph',
    component: KnowledgeGraphView,
    meta: {
      requiresAuth: true,
      title: 'Knowledge Graph Explorer'
    }
  },
  {
    path: '/knowledge-graph/:contentId',
    name: 'KnowledgeGraphContent',
    component: KnowledgeGraphView,
    props: true
  }
];
```

---

## Component Integration

### Embedding in Existing Pages

#### Sidebar Integration

```vue
<!-- src/views/DocumentView.vue -->
<template>
  <div class="document-view">
    <div class="document-content">
      <h1>{{ document.title }}</h1>
      <div v-html="document.content"></div>
    </div>

    <aside class="knowledge-graph-sidebar">
      <KnowledgeGraphMini
        :content-id="document.id"
        :max-nodes="20"
        :height="400"
        @node-clicked="navigateToNode"
      />
    </aside>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import KnowledgeGraphMini from '@/components/KnowledgeGraph/KnowledgeGraphMini.vue';

const router = useRouter();
const document = ref({
  id: '550e8400-e29b-41d4-a716-446655440000',
  title: 'Document Title',
  content: '<p>Content here...</p>'
});

function navigateToNode(node) {
  if (node.node_type === 'document') {
    router.push(`/documents/${node.id}`);
  } else if (node.node_type === 'concept') {
    router.push(`/concepts/${node.id}`);
  }
}
</script>

<style scoped>
.document-view {
  display: flex;
  gap: 2rem;
}

.document-content {
  flex: 1;
}

.knowledge-graph-sidebar {
  width: 400px;
  position: sticky;
  top: 1rem;
  height: fit-content;
}
</style>
```

#### Modal/Dialog Integration

```vue
<!-- src/components/KnowledgeGraphModal.vue -->
<template>
  <Teleport to="body">
    <Transition name="modal">
      <div v-if="isOpen" class="modal-overlay" @click="close">
        <div class="modal-content" @click.stop>
          <header class="modal-header">
            <h2>Knowledge Graph</h2>
            <button @click="close" class="close-button">✕</button>
          </header>

          <div class="modal-body">
            <KnowledgeGraphExplorer
              :initial-content-id="contentId"
              :max-depth="2"
              :height="600"
            />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { ref, watch } from 'vue';
import KnowledgeGraphExplorer from './KnowledgeGraph/KnowledgeGraphExplorer.vue';

const props = defineProps({
  contentId: String,
  modelValue: Boolean
});

const emit = defineEmits(['update:modelValue']);

const isOpen = ref(props.modelValue);

watch(() => props.modelValue, (val) => {
  isOpen.value = val;
});

function close() {
  isOpen.value = false;
  emit('update:modelValue', false);
}
</script>

<style scoped>
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.7);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal-content {
  background: white;
  border-radius: 8px;
  width: 90%;
  max-width: 1200px;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
}

.modal-body {
  flex: 1;
  overflow: hidden;
}
</style>
```

### Custom Component Creation

#### Minimal Graph Component

```vue
<!-- src/components/SimpleKnowledgeGraph.vue -->
<template>
  <div class="simple-graph" ref="containerRef">
    <canvas
      ref="canvasRef"
      :width="width"
      :height="height"
      @click="handleClick"
    />

    <div v-if="selectedNode" class="node-tooltip" :style="tooltipStyle">
      <h4>{{ selectedNode.label }}</h4>
      <p>{{ selectedNode.node_type }}</p>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, computed } from 'vue';
import { useKnowledgeGraphStore } from '@/stores/knowledgeGraph';
import { CanvasRenderer } from './KnowledgeGraph/renderers/CanvasRenderer';

const props = defineProps({
  contentId: String,
  width: { type: Number, default: 600 },
  height: { type: Number, default: 400 }
});

const store = useKnowledgeGraphStore();
const canvasRef = ref(null);
const containerRef = ref(null);
const selectedNode = ref(null);
const mousePos = ref({ x: 0, y: 0 });

const tooltipStyle = computed(() => ({
  left: `${mousePos.value.x + 10}px`,
  top: `${mousePos.value.y + 10}px`
}));

let renderer;

onMounted(async () => {
  // Load graph data
  await store.loadGraph(props.contentId, 2);

  // Initialize renderer
  renderer = new CanvasRenderer(canvasRef.value);
  renderer.render(store.nodes, store.edges, { x: 0, y: 0, k: 1 });
});

function handleClick(event) {
  const rect = canvasRef.value.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;

  // Find clicked node
  const node = store.nodes.find(n =>
    Math.hypot(n.x - x, n.y - y) < n.size
  );

  if (node) {
    selectedNode.value = node;
    mousePos.value = { x, y };
  } else {
    selectedNode.value = null;
  }
}
</script>
```

---

## API Integration

### REST API Client

#### JavaScript/TypeScript Client

```typescript
// src/services/knowledgeGraphApi.ts
import axios, { AxiosInstance } from 'axios';

export interface GraphNode {
  id: string;
  label: string;
  node_type: string;
  size: number;
  color: string;
  properties: Record<string, any>;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  relationship: string;
  weight: number;
  color: string;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
  metadata: {
    total_nodes: number;
    total_edges: number;
    query_time_ms: number;
  };
}

export class KnowledgeGraphAPI {
  private client: AxiosInstance;

  constructor(baseURL: string = 'http://localhost:8000/api/v1/knowledge') {
    this.client = axios.create({
      baseURL,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json'
      }
    });

    // Add auth interceptor
    this.client.interceptors.request.use((config) => {
      const token = localStorage.getItem('auth_token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    });
  }

  async getGraph(params: {
    contentId?: string;
    depth?: number;
    maxNodes?: number;
    nodeTypes?: string[];
  }): Promise<GraphData> {
    const response = await this.client.get('/graph', { params });
    return response.data;
  }

  async getNodeDetails(nodeId: string): Promise<GraphNode> {
    const response = await this.client.get(`/nodes/${nodeId}`);
    return response.data;
  }

  async searchNodes(query: string, options?: {
    nodeTypes?: string[];
    limit?: number;
  }): Promise<{ results: GraphNode[]; total_found: number }> {
    const response = await this.client.get('/search', {
      params: { q: query, ...options }
    });
    return response.data;
  }

  async findPath(
    startId: string,
    endId: string,
    maxLength: number = 5
  ): Promise<any> {
    const response = await this.client.get('/path', {
      params: { start_id: startId, end_id: endId, max_length: maxLength }
    });
    return response.data;
  }

  async expandNode(
    nodeId: string,
    depth: number = 1
  ): Promise<{ new_nodes: GraphNode[]; new_edges: GraphEdge[] }> {
    const response = await this.client.get(`/nodes/${nodeId}/expand`, {
      params: { depth }
    });
    return response.data;
  }

  async exportGraph(
    format: 'json' | 'csv' | 'graphml',
    contentId?: string
  ): Promise<Blob> {
    const response = await this.client.get('/export', {
      params: { format, content_id: contentId },
      responseType: 'blob'
    });
    return response.data;
  }
}

// Export singleton instance
export const knowledgeGraphAPI = new KnowledgeGraphAPI();
```

#### Python Client

```python
# src/clients/knowledge_graph_client.py
import requests
from typing import List, Dict, Any, Optional
from dataclasses import dataclass

@dataclass
class GraphNode:
    id: str
    label: str
    node_type: str
    size: float
    color: str
    properties: Dict[str, Any]

@dataclass
class GraphEdge:
    id: str
    source: str
    target: str
    relationship: str
    weight: float
    color: str

class KnowledgeGraphClient:
    """Python client for Knowledge Graph API."""

    def __init__(
        self,
        base_url: str = "http://localhost:8000/api/v1/knowledge",
        auth_token: Optional[str] = None
    ):
        self.base_url = base_url
        self.session = requests.Session()

        if auth_token:
            self.session.headers.update({
                "Authorization": f"Bearer {auth_token}"
            })

    def get_graph(
        self,
        content_id: Optional[str] = None,
        depth: int = 2,
        max_nodes: int = 100,
        node_types: Optional[List[str]] = None
    ) -> Dict[str, Any]:
        """Retrieve graph data."""

        params = {
            "content_id": content_id,
            "depth": depth,
            "max_nodes": max_nodes
        }

        if node_types:
            params["node_types"] = ",".join(node_types)

        response = self.session.get(
            f"{self.base_url}/graph",
            params=params
        )
        response.raise_for_status()

        return response.json()

    def search_nodes(
        self,
        query: str,
        node_types: Optional[List[str]] = None,
        limit: int = 20
    ) -> List[GraphNode]:
        """Search for nodes."""

        params = {"q": query, "limit": limit}
        if node_types:
            params["node_types"] = ",".join(node_types)

        response = self.session.get(
            f"{self.base_url}/search",
            params=params
        )
        response.raise_for_status()

        data = response.json()
        return [GraphNode(**node) for node in data["results"]]

    def find_path(
        self,
        start_id: str,
        end_id: str,
        max_length: int = 5
    ) -> List[Dict[str, Any]]:
        """Find paths between two nodes."""

        response = self.session.get(
            f"{self.base_url}/path",
            params={
                "start_id": start_id,
                "end_id": end_id,
                "max_length": max_length
            }
        )
        response.raise_for_status()

        return response.json()["paths"]

    def export_graph(
        self,
        format: str = "json",
        content_id: Optional[str] = None,
        output_path: Optional[str] = None
    ) -> bytes:
        """Export graph data."""

        params = {"format": format}
        if content_id:
            params["content_id"] = content_id

        response = self.session.get(
            f"{self.base_url}/export",
            params=params,
            stream=True
        )
        response.raise_for_status()

        if output_path:
            with open(output_path, "wb") as f:
                for chunk in response.iter_content(chunk_size=8192):
                    f.write(chunk)

        return response.content
```

### WebSocket Integration

```typescript
// src/services/knowledgeGraphStream.ts
export class KnowledgeGraphStream {
  private ws: WebSocket | null = null;
  private listeners: Map<string, Set<Function>> = new Map();

  connect(url: string = 'ws://localhost:8000/api/v1/knowledge/graph/stream') {
    this.ws = new WebSocket(url);

    this.ws.onopen = () => {
      console.log('Knowledge Graph stream connected');
      this.emit('connected', {});
    };

    this.ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      this.emit(message.type, message);
    };

    this.ws.onerror = (error) => {
      console.error('WebSocket error:', error);
      this.emit('error', error);
    };

    this.ws.onclose = () => {
      console.log('Knowledge Graph stream closed');
      this.emit('disconnected', {});
    };
  }

  subscribe(contentId: string, filters?: any) {
    if (!this.ws) {
      throw new Error('WebSocket not connected');
    }

    this.send({
      type: 'subscribe',
      content_id: contentId,
      filters
    });
  }

  on(eventType: string, callback: Function) {
    if (!this.listeners.has(eventType)) {
      this.listeners.set(eventType, new Set());
    }

    this.listeners.get(eventType)!.add(callback);

    // Return unsubscribe function
    return () => {
      this.listeners.get(eventType)?.delete(callback);
    };
  }

  private emit(eventType: string, data: any) {
    this.listeners.get(eventType)?.forEach(callback => {
      callback(data);
    });
  }

  private send(message: any) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    }
  }

  disconnect() {
    this.ws?.close();
    this.ws = null;
  }
}

// Usage example
const stream = new KnowledgeGraphStream();

stream.on('node_added', (data) => {
  console.log('Node added:', data.node);
  // Add to visualization
});

stream.on('edge_added', (data) => {
  console.log('Edge added:', data.edge);
  // Add to visualization
});

stream.connect();
stream.subscribe('content-id-here');
```

---

## Database Integration

### PostgreSQL Sync

```python
# src/services/graph_postgres_sync.py
from typing import List
import asyncio
from uuid import UUID

class GraphPostgresSync:
    """Synchronize graph data with PostgreSQL."""

    def __init__(self, pg_pool, neo4j_driver):
        self.pg = pg_pool
        self.neo4j = neo4j_driver

    async def sync_document_to_graph(self, document_id: UUID):
        """Create graph nodes from PostgreSQL document."""

        # Get document from PostgreSQL
        async with self.pg.acquire() as conn:
            document = await conn.fetchrow(
                "SELECT * FROM documents WHERE id = $1",
                document_id
            )

            chunks = await conn.fetch(
                "SELECT * FROM chunks WHERE document_id = $1",
                document_id
            )

        # Create nodes in Neo4j
        async with self.neo4j.session() as session:
            # Create document node
            await session.run(
                """
                MERGE (d:Document {id: $id})
                SET d.title = $title,
                    d.created_at = datetime($created_at),
                    d.synced_at = datetime()
                """,
                id=str(document_id),
                title=document['title'],
                created_at=document['created_at'].isoformat()
            )

            # Create chunk nodes and relationships
            for chunk in chunks:
                await session.run(
                    """
                    MATCH (d:Document {id: $doc_id})
                    MERGE (c:Chunk {id: $chunk_id})
                    SET c.content = $content,
                        c.position = $position
                    MERGE (d)-[:CONTAINS]->(c)
                    """,
                    doc_id=str(document_id),
                    chunk_id=str(chunk['id']),
                    content=chunk['content'],
                    position=chunk['position']
                )

    async def sync_all_documents(self):
        """Sync all documents from PostgreSQL to Neo4j."""

        async with self.pg.acquire() as conn:
            document_ids = await conn.fetch(
                "SELECT id FROM documents WHERE processed = true"
            )

        # Sync in batches
        batch_size = 10
        for i in range(0, len(document_ids), batch_size):
            batch = document_ids[i:i + batch_size]
            await asyncio.gather(*[
                self.sync_document_to_graph(row['id'])
                for row in batch
            ])
```

### Bi-directional Sync

```python
class BiDirectionalSync:
    """Keep PostgreSQL and Neo4j in sync."""

    async def on_postgres_update(self, table: str, record_id: UUID):
        """Handle PostgreSQL update."""

        if table == 'documents':
            await self.update_document_node(record_id)
        elif table == 'chunks':
            await self.update_chunk_node(record_id)

    async def on_neo4j_update(self, node_id: str, properties: dict):
        """Handle Neo4j update."""

        # Determine node type and update PostgreSQL
        if properties.get('node_type') == 'document':
            await self.update_document_record(node_id, properties)

    async def setup_triggers(self):
        """Set up database triggers for automatic sync."""

        # PostgreSQL trigger
        async with self.pg.acquire() as conn:
            await conn.execute("""
                CREATE OR REPLACE FUNCTION notify_graph_sync()
                RETURNS trigger AS $$
                BEGIN
                    PERFORM pg_notify(
                        'graph_sync',
                        json_build_object(
                            'table', TG_TABLE_NAME,
                            'id', NEW.id,
                            'operation', TG_OP
                        )::text
                    );
                    RETURN NEW;
                END;
                $$ LANGUAGE plpgsql;

                CREATE TRIGGER documents_sync_trigger
                AFTER INSERT OR UPDATE ON documents
                FOR EACH ROW EXECUTE FUNCTION notify_graph_sync();
            """)

        # Listen for notifications
        async with self.pg.acquire() as conn:
            await conn.add_listener('graph_sync', self.handle_sync_event)
```

---

## Authentication Integration

### JWT Authentication

```typescript
// src/services/authInterceptor.ts
import axios from 'axios';

export function setupAuthInterceptor(apiClient: any) {
  // Request interceptor
  apiClient.interceptors.request.use(
    (config) => {
      const token = localStorage.getItem('access_token');

      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }

      return config;
    },
    (error) => Promise.reject(error)
  );

  // Response interceptor for token refresh
  apiClient.interceptors.response.use(
    (response) => response,
    async (error) => {
      const originalRequest = error.config;

      if (error.response?.status === 401 && !originalRequest._retry) {
        originalRequest._retry = true;

        try {
          const refreshToken = localStorage.getItem('refresh_token');
          const response = await axios.post('/api/v1/auth/refresh', {
            refresh_token: refreshToken
          });

          const { access_token } = response.data;
          localStorage.setItem('access_token', access_token);

          originalRequest.headers.Authorization = `Bearer ${access_token}`;
          return apiClient(originalRequest);
        } catch (refreshError) {
          // Refresh failed, redirect to login
          window.location.href = '/login';
          return Promise.reject(refreshError);
        }
      }

      return Promise.reject(error);
    }
  );
}
```

### Permission-Based Filtering

```python
# src/api/middleware/permissions.py
from fastapi import Depends, HTTPException
from typing import List

async def filter_nodes_by_permission(
    nodes: List[GraphNode],
    current_user: User = Depends(get_current_user)
) -> List[GraphNode]:
    """Filter graph nodes based on user permissions."""

    allowed_nodes = []

    for node in nodes:
        # Check if user can view this node
        if await can_view_node(current_user, node):
            allowed_nodes.append(node)

    return allowed_nodes

async def can_view_node(user: User, node: GraphNode) -> bool:
    """Check if user has permission to view node."""

    # Admin can see everything
    if user.is_admin:
        return True

    # Check node-level permissions
    if node.properties.get('visibility') == 'public':
        return True

    if node.properties.get('owner_id') == str(user.id):
        return True

    # Check group permissions
    node_groups = node.properties.get('groups', [])
    user_groups = [g.id for g in user.groups]

    return any(g in user_groups for g in node_groups)
```

---

## Third-Party Integrations

### Elasticsearch Integration

```python
# src/services/elastic_search_integration.py
from elasticsearch import AsyncElasticsearch

class GraphElasticSearchIntegration:
    """Index graph nodes in Elasticsearch for full-text search."""

    def __init__(self, es_client: AsyncElasticsearch):
        self.es = es_client
        self.index_name = "knowledge_graph"

    async def index_node(self, node: GraphNode):
        """Index a node for search."""

        doc = {
            "id": node.id,
            "label": node.label,
            "node_type": node.node_type,
            "properties": node.properties,
            "indexed_at": datetime.now()
        }

        await self.es.index(
            index=self.index_name,
            id=node.id,
            document=doc
        )

    async def search_nodes(
        self,
        query: str,
        node_types: List[str] = None,
        limit: int = 20
    ) -> List[Dict]:
        """Search nodes using Elasticsearch."""

        must_clauses = [
            {
                "multi_match": {
                    "query": query,
                    "fields": ["label^3", "properties.*"],
                    "fuzziness": "AUTO"
                }
            }
        ]

        if node_types:
            must_clauses.append({
                "terms": {"node_type": node_types}
            })

        search_query = {
            "query": {
                "bool": {
                    "must": must_clauses
                }
            },
            "size": limit,
            "highlight": {
                "fields": {
                    "label": {},
                    "properties.*": {}
                }
            }
        }

        response = await self.es.search(
            index=self.index_name,
            body=search_query
        )

        return response["hits"]["hits"]
```

### Slack Integration

```typescript
// src/integrations/slackNotifications.ts
import { WebClient } from '@slack/web-api';

export class GraphSlackIntegration {
  private slack: WebClient;

  constructor(token: string) {
    this.slack = new WebClient(token);
  }

  async notifyGraphUpdate(channel: string, update: {
    type: 'node_added' | 'edge_added' | 'community_detected';
    data: any;
  }) {
    const message = this.formatMessage(update);

    await this.slack.chat.postMessage({
      channel,
      blocks: [
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: message
          }
        },
        {
          type: 'actions',
          elements: [
            {
              type: 'button',
              text: {
                type: 'plain_text',
                text: 'View in Graph'
              },
              url: `https://yourapp.com/graph?node=${update.data.id}`
            }
          ]
        }
      ]
    });
  }

  private formatMessage(update: any): string {
    switch (update.type) {
      case 'node_added':
        return `🆕 *New Node Added*\n${update.data.label} (${update.data.node_type})`;
      case 'edge_added':
        return `🔗 *New Connection*\n${update.data.source} → ${update.data.target}`;
      case 'community_detected':
        return `🎯 *Community Detected*\n${update.data.size} nodes in cluster`;
      default:
        return 'Graph updated';
    }
  }
}
```

---

## Complete Integration Example

```vue
<!-- src/App.vue - Full integration example -->
<template>
  <div id="app">
    <header>
      <nav>
        <RouterLink to="/">Home</RouterLink>
        <RouterLink to="/knowledge-graph">Knowledge Graph</RouterLink>
      </nav>
    </header>

    <main>
      <RouterView />
    </main>

    <!-- Real-time notifications -->
    <GraphNotifications
      v-if="isAuthenticated"
      @node-added="handleNodeAdded"
    />
  </div>
</template>

<script setup>
import { onMounted, computed } from 'vue';
import { useAuthStore } from '@/stores/auth';
import { useKnowledgeGraphStore } from '@/stores/knowledgeGraph';
import { KnowledgeGraphStream } from '@/services/knowledgeGraphStream';
import GraphNotifications from '@/components/GraphNotifications.vue';

const authStore = useAuthStore();
const graphStore = useKnowledgeGraphStore();

const isAuthenticated = computed(() => authStore.isAuthenticated);

let stream: KnowledgeGraphStream | null = null;

onMounted(async () => {
  // Initialize authentication
  await authStore.initialize();

  // Connect to graph stream if authenticated
  if (isAuthenticated.value) {
    stream = new KnowledgeGraphStream();
    stream.connect();

    // Listen for updates
    stream.on('node_added', (data) => {
      graphStore.addNode(data.node);
    });

    stream.on('edge_added', (data) => {
      graphStore.addEdge(data.edge);
    });
  }
});

function handleNodeAdded(node) {
  // Show toast notification
  console.log('New node added:', node);
}
</script>
```

---

## Next Steps

- **Architecture details**: See [Architecture Overview](./01-architecture.md)
- **API usage**: See [API Reference](./02-api-reference.md)
- **Customization**: See [Developer Guide](./04-developer-guide.md)
- **Optimization**: See [Performance Guide](./05-performance.md)
