# ADR-002: Cortex-NeuroGarden Integration Architecture

## Status
**Accepted** - 2025-09-11

## Context

The Synapse system requires seamless integration between two primary modules:

1. **Cortex** - Python-based processing engine for neural text analysis
2. **NeuroGarden** - JavaScript/TypeScript frontend for reading and knowledge exploration

Key integration challenges:
- Real-time processing updates and notifications
- Bidirectional data flow for annotations and insights
- Performance optimization for large knowledge graphs
- Consistent state management across modules
- Offline capabilities and synchronization

## Decision

We will implement a **hybrid integration architecture** combining RESTful APIs, WebSocket connections, and event-driven messaging:

### 1. API Gateway Pattern
```typescript
// API Gateway routes requests between frontend and backend
class APIGateway {
  private routes = {
    '/api/v1/neural/*': 'cortex-service:8000',
    '/api/v1/knowledge/*': 'cortex-service:8000',
    '/api/v1/processing/*': 'cortex-service:8000',
    '/ws/*': 'websocket-service:8001'
  };
  
  async routeRequest(request: Request): Promise<Response> {
    const service = this.findServiceForPath(request.path);
    return await this.forwardRequest(request, service);
  }
}
```

### 2. Real-time Communication Layer
```python
# Cortex WebSocket handler for real-time updates
class ProcessingWebSocket:
    async def handle_connection(self, websocket: WebSocket):
        await websocket.accept()
        
        # Subscribe to processing events
        async for message in self.processing_events:
            await websocket.send_json({
                "type": "processing_update",
                "data": message,
                "timestamp": datetime.now().isoformat()
            })
```

### 3. State Synchronization Protocol
```javascript
// NeuroGarden state synchronization
class StateSynchronizer {
  constructor(websocketUrl) {
    this.ws = new WebSocket(websocketUrl);
    this.localState = new Map();
    this.pendingUpdates = new Set();
  }
  
  async syncState(key, data) {
    // Optimistic update
    this.localState.set(key, data);
    
    // Send to server
    this.ws.send(JSON.stringify({
      type: 'state_update',
      key,
      data,
      timestamp: Date.now()
    }));
  }
}
```

## Integration Patterns

### 1. Document Processing Flow
```mermaid
sequenceDiagram
    participant NG as NeuroGarden
    participant API as API Gateway
    participant CX as Cortex
    participant DB as Database
    participant WS as WebSocket
    
    NG->>API: POST /api/v1/ingestion/upload
    API->>CX: Forward request
    CX->>DB: Store document metadata
    
    CX->>WS: processing_started event
    WS->>NG: Real-time update
    
    CX->>CX: Neural processing (15 layers)
    
    loop Processing Updates
        CX->>WS: processing_progress event
        WS->>NG: Progress notification
    end
    
    CX->>DB: Save processed results
    CX->>WS: processing_complete event
    WS->>NG: Final update with results
    
    NG->>API: GET /api/v1/knowledge/{doc_id}
    API->>CX: Forward request
    CX->>DB: Retrieve knowledge graph
    CX->>API: Return enriched data
    API->>NG: Display processed document
```

### 2. Knowledge Graph Exploration
```typescript
// NeuroGarden knowledge graph interface
interface KnowledgeGraphAPI {
  // Get concepts and relationships
  async getConcepts(filters: ConceptFilter): Promise<Concept[]>;
  
  // Get pathways between concepts
  async getPathways(query: PathwayQuery): Promise<Pathway[]>;
  
  // Real-time graph updates
  subscribeToGraphChanges(callback: (update: GraphUpdate) => void): void;
  
  // Interactive graph manipulation
  async addAnnotation(conceptId: string, annotation: Annotation): Promise<void>;
  async createConnection(sourceId: string, targetId: string, type: string): Promise<void>;
}

class KnowledgeGraphClient implements KnowledgeGraphAPI {
  constructor(private apiClient: APIClient, private websocket: WebSocket) {}
  
  async getConcepts(filters: ConceptFilter): Promise<Concept[]> {
    const response = await this.apiClient.get('/api/v1/knowledge/concepts', {
      params: filters
    });
    return response.data.concepts;
  }
  
  subscribeToGraphChanges(callback: (update: GraphUpdate) => void): void {
    this.websocket.addEventListener('message', (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'graph_update') {
        callback(data.payload);
      }
    });
  }
}
```

### 3. Annotation Synchronization
```python
# Cortex annotation handler
class AnnotationSync:
    def __init__(self, db_manager: DatabaseManager):
        self.db = db_manager
    
    async def handle_annotation_update(self, annotation: AnnotationUpdate):
        """Handle real-time annotation updates from NeuroGarden"""
        
        # Store in PostgreSQL
        await self.db.postgresql.execute("""
            INSERT INTO annotations (id, concept_id, user_id, content, position)
            VALUES ($1, $2, $3, $4, $5)
            ON CONFLICT (id) DO UPDATE SET
                content = $4, position = $5, updated_at = NOW()
        """, annotation.id, annotation.concept_id, annotation.user_id, 
             annotation.content, annotation.position)
        
        # Update knowledge graph relationships
        if annotation.creates_relationship:
            await self.db.neo4j.run("""
                MATCH (c:Concept {id: $concept_id})
                CREATE (c)-[:ANNOTATED_WITH {
                    annotation_id: $annotation_id,
                    created_at: datetime()
                }]->(a:Annotation {
                    id: $annotation_id,
                    content: $content
                })
            """, concept_id=annotation.concept_id, 
                 annotation_id=annotation.id, 
                 content=annotation.content)
        
        # Broadcast update to connected clients
        await self.broadcast_annotation_update(annotation)
```

## API Contract Specifications

### 1. Processing APIs
```yaml
# OpenAPI specification for Cortex processing APIs
paths:
  /api/v1/neural/process:
    post:
      summary: Process text through neural pipeline
      requestBody:
        content:
          application/json:
            schema:
              type: object
              properties:
                text:
                  type: string
                  description: Text content to process
                mode:
                  type: string
                  enum: [analyze, extract, synthesize, transform]
                options:
                  type: object
                  properties:
                    include_embeddings: 
                      type: boolean
                    taxonomy_depth:
                      type: integer
                      minimum: 1
                      maximum: 15
      responses:
        '200':
          description: Processing completed successfully
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ProcessingResult'
        '202':
          description: Processing started (async)
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ProcessingStatus'

components:
  schemas:
    ProcessingResult:
      type: object
      properties:
        request_id:
          type: string
          format: uuid
        concepts:
          type: array
          items:
            $ref: '#/components/schemas/Concept'
        pathways:
          type: array
          items:
            $ref: '#/components/schemas/Pathway'
        metrics:
          $ref: '#/components/schemas/ProcessingMetrics'
```

### 2. Knowledge Graph APIs
```yaml
paths:
  /api/v1/knowledge/graph:
    get:
      summary: Get knowledge graph data
      parameters:
        - name: center_concept
          in: query
          schema:
            type: string
          description: Center concept for graph visualization
        - name: depth
          in: query
          schema:
            type: integer
            default: 2
          description: Graph traversal depth
        - name: relationship_types
          in: query
          schema:
            type: array
            items:
              type: string
          description: Filter by relationship types
      responses:
        '200':
          description: Graph data retrieved successfully
          content:
            application/json:
              schema:
                type: object
                properties:
                  nodes:
                    type: array
                    items:
                      $ref: '#/components/schemas/GraphNode'
                  edges:
                    type: array
                    items:
                      $ref: '#/components/schemas/GraphEdge'
                  metadata:
                    $ref: '#/components/schemas/GraphMetadata'
```

### 3. WebSocket Event Schema
```typescript
// WebSocket message types
interface WebSocketMessage {
  type: string;
  data: any;
  timestamp: string;
  correlation_id?: string;
}

interface ProcessingProgressEvent extends WebSocketMessage {
  type: 'processing_progress';
  data: {
    document_id: string;
    stage: string;
    progress: number; // 0-100
    current_step: string;
    estimated_completion: string;
  };
}

interface GraphUpdateEvent extends WebSocketMessage {
  type: 'graph_update';
  data: {
    operation: 'create' | 'update' | 'delete';
    entity_type: 'concept' | 'pathway' | 'annotation';
    entity_id: string;
    changes: Record<string, any>;
  };
}

interface AnnotationSyncEvent extends WebSocketMessage {
  type: 'annotation_sync';
  data: {
    document_id: string;
    annotations: Annotation[];
    user_id: string;
    session_id: string;
  };
}
```

## Performance Optimizations

### 1. Efficient Data Transfer
```python
# Cortex optimization for large dataset transfers
class OptimizedDataTransfer:
    async def stream_large_dataset(self, query: str) -> AsyncGenerator:
        """Stream large datasets to prevent memory issues"""
        
        cursor = await self.db.postgresql.cursor()
        await cursor.execute(query)
        
        batch_size = 1000
        while True:
            batch = await cursor.fetchmany(batch_size)
            if not batch:
                break
                
            yield {
                "batch_data": batch,
                "has_more": True,
                "batch_size": len(batch)
            }
        
        yield {
            "batch_data": [],
            "has_more": False,
            "batch_size": 0
        }

# NeuroGarden infinite scrolling implementation
class InfiniteScrollManager {
  private currentPage = 0;
  private isLoading = false;
  
  async loadNextBatch(): Promise<void> {
    if (this.isLoading) return;
    
    this.isLoading = true;
    try {
      const response = await this.api.get(`/api/v1/knowledge/concepts`, {
        params: {
          page: this.currentPage,
          limit: 50
        }
      });
      
      this.appendToView(response.data.concepts);
      this.currentPage++;
    } finally {
      this.isLoading = false;
    }
  }
}
```

### 2. Caching Strategy
```typescript
// Multi-level caching in NeuroGarden
class CacheManager {
  private memoryCache = new Map<string, any>();
  private persistentCache = new IndexedDB('synapse-cache');
  
  async get(key: string): Promise<any> {
    // Level 1: Memory cache
    if (this.memoryCache.has(key)) {
      return this.memoryCache.get(key);
    }
    
    // Level 2: IndexedDB cache
    const cached = await this.persistentCache.get(key);
    if (cached && !this.isExpired(cached)) {
      this.memoryCache.set(key, cached.data);
      return cached.data;
    }
    
    // Level 3: Network request
    return null;
  }
  
  async set(key: string, data: any, ttl: number = 3600): Promise<void> {
    const expiry = Date.now() + (ttl * 1000);
    
    // Store in both caches
    this.memoryCache.set(key, data);
    await this.persistentCache.set(key, { data, expiry });
  }
}
```

### 3. Graph Visualization Optimization
```typescript
// Efficient graph rendering for large knowledge graphs
class GraphRenderer {
  private canvas: HTMLCanvasElement;
  private webglRenderer: THREE.WebGLRenderer;
  private nodeInstances: THREE.InstancedMesh;
  
  optimizeForLargeGraphs(nodeCount: number): void {
    if (nodeCount > 1000) {
      // Use instanced rendering for performance
      this.enableInstancedRendering();
      
      // Level-of-detail based on zoom
      this.enableLOD();
      
      // Frustum culling
      this.enableFrustumCulling();
      
      // Limit edge rendering
      this.maxVisibleEdges = 2000;
    }
  }
  
  private enableInstancedRendering(): void {
    const geometry = new THREE.SphereGeometry(1, 8, 8);
    const material = new THREE.MeshBasicMaterial();
    
    this.nodeInstances = new THREE.InstancedMesh(
      geometry, 
      material, 
      this.maxNodes
    );
  }
}
```

## Error Handling & Resilience

### 1. Circuit Breaker Pattern
```python
# Circuit breaker for Cortex-NeuroGarden communication
class CircuitBreaker:
    def __init__(self, failure_threshold: int = 5, reset_timeout: int = 60):
        self.failure_threshold = failure_threshold
        self.reset_timeout = reset_timeout
        self.failure_count = 0
        self.last_failure_time = None
        self.state = "closed"  # closed, open, half-open
    
    async def call(self, func, *args, **kwargs):
        if self.state == "open":
            if self.should_attempt_reset():
                self.state = "half-open"
            else:
                raise CircuitBreakerOpenError()
        
        try:
            result = await func(*args, **kwargs)
            self.reset()
            return result
        except Exception as e:
            self.record_failure()
            raise

    def record_failure(self):
        self.failure_count += 1
        self.last_failure_time = time.time()
        
        if self.failure_count >= self.failure_threshold:
            self.state = "open"
```

### 2. Graceful Degradation
```typescript
// NeuroGarden fallback strategies
class GracefulDegradation {
  async loadKnowledgeGraph(conceptId: string): Promise<GraphData> {
    try {
      // Primary: Real-time API
      return await this.api.getKnowledgeGraph(conceptId);
    } catch (error) {
      console.warn('Real-time API failed, falling back to cache');
      
      try {
        // Fallback 1: Local cache
        const cached = await this.cache.get(`graph:${conceptId}`);
        if (cached) return cached;
        
        // Fallback 2: Static snapshot
        return await this.loadStaticSnapshot(conceptId);
      } catch (fallbackError) {
        // Fallback 3: Minimal view
        return this.createMinimalView(conceptId);
      }
    }
  }
  
  private createMinimalView(conceptId: string): GraphData {
    return {
      nodes: [{ id: conceptId, label: 'Concept', type: 'concept' }],
      edges: [],
      metadata: { 
        mode: 'offline',
        message: 'Limited functionality - some features unavailable'
      }
    };
  }
}
```

## Testing Strategy

### 1. Integration Testing
```python
# Comprehensive integration tests
class IntegrationTestSuite:
    async def test_end_to_end_document_processing(self):
        """Test complete document processing flow"""
        
        # 1. Upload document via NeuroGarden API
        upload_response = await self.client.post(
            "/api/v1/ingestion/upload",
            files={"file": self.test_document}
        )
        doc_id = upload_response.json()["document_id"]
        
        # 2. Monitor processing via WebSocket
        processing_updates = []
        async with websockets.connect("ws://localhost:8001/ws") as ws:
            await ws.send(json.dumps({
                "action": "subscribe",
                "document_id": doc_id
            }))
            
            # Collect updates
            async for message in ws:
                data = json.loads(message)
                processing_updates.append(data)
                
                if data["type"] == "processing_complete":
                    break
        
        # 3. Verify processed data
        knowledge_graph = await self.client.get(
            f"/api/v1/knowledge/graph?center_concept={doc_id}"
        )
        
        assert knowledge_graph.status_code == 200
        assert len(knowledge_graph.json()["nodes"]) > 0
        assert len(processing_updates) > 0

    async def test_real_time_collaboration(self):
        """Test real-time annotation synchronization"""
        
        # Create two WebSocket connections (simulating two users)
        async with websockets.connect("ws://localhost:8001/ws") as ws1, \
                   websockets.connect("ws://localhost:8001/ws") as ws2:
            
            # Subscribe both to same document
            await ws1.send(json.dumps({
                "action": "subscribe",
                "document_id": self.test_doc_id
            }))
            await ws2.send(json.dumps({
                "action": "subscribe", 
                "document_id": self.test_doc_id
            }))
            
            # Send annotation from first client
            await ws1.send(json.dumps({
                "action": "add_annotation",
                "concept_id": self.test_concept_id,
                "content": "Test annotation"
            }))
            
            # Verify second client receives update
            message = await ws2.recv()
            data = json.loads(message)
            
            assert data["type"] == "annotation_added"
            assert data["content"] == "Test annotation"
```

### 2. Performance Testing
```python
class PerformanceTestSuite:
    async def test_large_graph_rendering_performance(self):
        """Test performance with large knowledge graphs"""
        
        # Create large test dataset
        concepts = await self.create_test_concepts(count=5000)
        pathways = await self.create_test_pathways(count=10000)
        
        # Measure API response time
        start_time = time.time()
        response = await self.client.get(
            f"/api/v1/knowledge/graph?depth=3"
        )
        api_time = time.time() - start_time
        
        assert api_time < 2.0  # Should respond in under 2 seconds
        assert response.status_code == 200
        
        # Verify data pagination
        data = response.json()
        assert len(data["nodes"]) <= 1000  # Should paginate large results
        assert "pagination" in data
```

## Migration & Deployment

### 1. Phased Rollout Strategy
```yaml
# Deployment phases for integration updates
phases:
  phase1_api_gateway:
    description: "Deploy API Gateway with routing"
    components:
      - api-gateway
      - load-balancer-config
    rollback_strategy: "dns_switch"
    
  phase2_websocket_integration:
    description: "Enable real-time features"
    components:
      - websocket-service
      - client-websocket-library
    feature_flags:
      - realtime_updates: 10%  # Start with 10% of users
      - collaborative_annotations: 5%
    
  phase3_full_integration:
    description: "Complete integration rollout"
    components:
      - all_features_enabled
    feature_flags:
      - realtime_updates: 100%
      - collaborative_annotations: 100%
```

### 2. Monitoring & Observability
```python
# Integration monitoring metrics
class IntegrationMetrics:
    def __init__(self):
        self.api_latency = prometheus_client.Histogram(
            'api_request_duration_seconds',
            'API request latency',
            ['endpoint', 'method', 'status']
        )
        
        self.websocket_connections = prometheus_client.Gauge(
            'websocket_active_connections',
            'Number of active WebSocket connections'
        )
        
        self.processing_pipeline_duration = prometheus_client.Histogram(
            'document_processing_duration_seconds',
            'Document processing pipeline duration',
            ['stage', 'document_type']
        )
```

## Related Decisions
- [ADR-001: Multi-Database Architecture Pattern](./001-multi-database-architecture.md)
- [ADR-003: Real-time Synchronization Strategy](./003-realtime-sync.md)
- [ADR-004: Neural Processing Pipeline](./004-neural-processing.md)