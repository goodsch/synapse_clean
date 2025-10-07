# Architecture Overview

## System Architecture

The Knowledge Graph Explorer is built on a multi-tier architecture that separates concerns between visualization, business logic, data access, and storage.

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Browser (Client)                         │
│  ┌──────────────────────────────────────────────────────┐   │
│  │        Knowledge Graph Explorer UI                    │   │
│  │  ┌──────────────┐  ┌──────────────┐  ┌────────────┐ │   │
│  │  │  Graph View  │  │  Filter Panel│  │  Details   │ │   │
│  │  │  (D3.js)     │  │  (Controls)  │  │  Panel     │ │   │
│  │  └──────────────┘  └──────────────┘  └────────────┘ │   │
│  └─────────────────────┬────────────────────────────────┘   │
│                        │ REST/WebSocket                      │
└────────────────────────┼─────────────────────────────────────┘
                         │
┌────────────────────────┼─────────────────────────────────────┐
│              Backend API (FastAPI)                           │
│  ┌───────────────────────────────────────────────────────┐  │
│  │           Knowledge Graph Service                      │  │
│  │  ┌─────────────┐  ┌──────────────┐  ┌─────────────┐  │  │
│  │  │ Graph Query │  │  Traversal   │  │  Analytics  │  │  │
│  │  │  Engine     │  │  Service     │  │  Service    │  │  │
│  │  └─────────────┘  └──────────────┘  └─────────────┘  │  │
│  └───────────────────────┬──────────────────────────────┘  │
│                          │ Neo4j Driver                     │
└──────────────────────────┼──────────────────────────────────┘
                           │
┌──────────────────────────┼──────────────────────────────────┐
│                 Data Layer                                   │
│  ┌──────────────┐  ┌─────────────┐  ┌──────────────┐       │
│  │   Neo4j      │  │  PostgreSQL │  │    Redis     │       │
│  │  (Graph DB)  │  │  (Metadata) │  │   (Cache)    │       │
│  └──────────────┘  └─────────────┘  └──────────────┘       │
└──────────────────────────────────────────────────────────────┘
```

## Component Architecture

### Frontend Components

#### 1. Graph Visualization Component
**File**: `src/neurogarden/src/components/KnowledgeGraph/GraphVisualization.vue`

**Responsibilities**:
- Render graph using D3.js force simulation
- Handle user interactions (pan, zoom, drag)
- Update layout on data changes
- Emit selection events

**Key Features**:
- Canvas rendering for performance (1000+ nodes)
- SVG fallback for smaller graphs (<100 nodes)
- WebGL renderer for 10,000+ nodes
- Custom force parameters per node type

**Dependencies**:
```javascript
- d3-force: Force simulation
- d3-zoom: Zoom behavior
- d3-drag: Drag behavior
- d3-selection: DOM manipulation
- pinia: State management
```

#### 2. Filter Control Component
**File**: `src/neurogarden/src/components/KnowledgeGraph/FilterPanel.vue`

**Features**:
- Node type filtering (checkboxes)
- Relationship type filtering
- Search autocomplete
- Depth slider (1-5 hops)
- Connection threshold slider

#### 3. Node Details Component
**File**: `src/neurogarden/src/components/KnowledgeGraph/NodeDetails.vue`

**Displays**:
- Node properties
- Connected relationships
- Source document preview
- Action buttons (expand, focus, export)

#### 4. Knowledge Graph Store
**File**: `src/neurogarden/src/stores/knowledgeGraph.js`

**State**:
```javascript
{
  nodes: Array<GraphNode>,
  edges: Array<GraphEdge>,
  selectedNode: GraphNode | null,
  selectedNodes: Array<GraphNode>,
  loading: boolean,
  error: string | null,
  graphLayout: 'force' | 'hierarchical' | 'circular',
  filters: FilterState,
  searchResults: Array<GraphNode>
}
```

**Actions**:
- `loadGraph(contentId, depth)` - Load graph data
- `selectNode(node)` - Select node
- `expandNode(nodeId, depth)` - Expand connections
- `searchNodes(query)` - Search by text
- `updateFilters(filters)` - Apply filters

### Backend Services

#### 1. Knowledge Graph Service
**File**: `src/cortex/services/knowledge_graph.py`

**Class**: `KnowledgeGraphService`

**Methods**:
```python
# Node Operations
async def create_document_node(document: Document) -> Dict
async def create_chunk_node(chunk: Chunk, document_id: UUID) -> Dict
async def create_concept_node(concept: Concept) -> Dict

# Relationship Operations
async def create_relationship(
    source_id: UUID,
    target_id: UUID,
    rel_type: RelationshipType
) -> Dict

# Query Operations
async def get_graph_data(
    center_node_id: Optional[UUID] = None,
    max_depth: int = 2,
    node_types: List[str] = None
) -> Dict[str, Any]

async def find_path(
    start_id: UUID,
    end_id: UUID,
    max_length: int = 5
) -> List[Dict]

# Analytics Operations
async def detect_communities() -> List[List[UUID]]
async def calculate_centrality() -> Dict[UUID, float]
```

#### 2. Graph Query Engine
**Responsibilities**:
- Cypher query construction
- Query optimization
- Result transformation
- Connection pooling

**Query Patterns**:
```cypher
// Get neighbors
MATCH (n)-[r]-(m)
WHERE n.id = $node_id
RETURN n, r, m
LIMIT $limit

// Multi-hop traversal
MATCH path = (start)-[*1..{depth}]-(end)
WHERE start.id = $start_id
AND end.type IN $node_types
RETURN path
LIMIT $max_paths

// Community detection
CALL gds.louvain.stream('myGraph')
YIELD nodeId, communityId
RETURN nodeId, communityId

// Shortest path
MATCH (start), (end),
  path = shortestPath((start)-[*]-(end))
WHERE start.id = $start_id AND end.id = $end_id
RETURN path
```

### Data Models

#### Graph Node Model
```typescript
interface GraphNode {
  id: string;              // UUID
  label: string;           // Display name
  node_type: NodeType;     // Document, Chunk, Concept, Entity
  size: number;            // Visual size (1-5)
  color: string;           // Hex color
  x?: number;              // Position X (calculated)
  y?: number;              // Position Y (calculated)
  properties: {            // Additional properties
    [key: string]: any;
  };
}

enum NodeType {
  DOCUMENT = 'document',
  CHUNK = 'chunk',
  CONCEPT = 'concept',
  ENTITY = 'entity'
}
```

#### Graph Edge Model
```typescript
interface GraphEdge {
  id: string;              // Unique ID
  source: string;          // Source node ID
  target: string;          // Target node ID
  relationship: RelationshipType;
  weight: number;          // Connection strength (0-1)
  color: string;           // Hex color
  properties: {
    [key: string]: any;
  };
}

enum RelationshipType {
  CONTAINS = 'CONTAINS',
  MENTIONS = 'MENTIONS',
  RELATED_TO = 'RELATED_TO',
  DERIVED_FROM = 'DERIVED_FROM',
  CO_OCCURS = 'CO_OCCURS',
  PRECEDES = 'PRECEDES',
  FOLLOWS = 'FOLLOWS',
  SUMMARIZES = 'SUMMARIZES',
  EXPANDS = 'EXPANDS',
  CONTRADICTS = 'CONTRADICTS',
  SUPPORTS = 'SUPPORTS'
}
```

## Data Flow

### Loading Graph Data

```
1. User Request
   ├─> Component: GraphVisualization.vue
   ├─> Store Action: loadGraph(contentId, depth)
   └─> API Call: GET /api/v1/knowledge/graph?content_id=...&depth=2

2. Backend Processing
   ├─> Route Handler: routes/knowledge.py
   ├─> Service: KnowledgeGraphService.get_graph_data()
   ├─> Neo4j Query: MATCH (n)-[r*1..2]-(m) WHERE...
   └─> Transform: Neo4j records → GraphNode/GraphEdge objects

3. Response Processing
   ├─> Cache: Store in Redis (key: graph:{content_id}:{depth})
   ├─> Transform: Python dict → JSON
   └─> Send: HTTP 200 with graph data

4. Frontend Update
   ├─> Store: Update nodes, edges state
   ├─> Component: Watch state changes
   ├─> D3.js: Update force simulation
   └─> Render: Draw nodes and edges
```

### Real-Time Updates (WebSocket)

```
1. WebSocket Connection
   ├─> Client: ws://localhost:8000/api/v1/knowledge/graph/stream
   ├─> Auth: Validate connection
   └─> Subscribe: Register for graph updates

2. Graph Change Event
   ├─> Database: Neo4j node/relationship created
   ├─> Trigger: Post-commit hook
   ├─> Event: Broadcast to subscribed clients
   └─> Payload: { type: 'node_added', node: {...} }

3. Client Update
   ├─> Receive: WebSocket message
   ├─> Store: Add node to state (reactive)
   ├─> Component: Auto-update via Vue reactivity
   └─> Animation: Smoothly add node to visualization
```

## Performance Architecture

### Caching Strategy

```
┌─────────────────────────────────────────────────────────┐
│                    Cache Layers                          │
├─────────────────────────────────────────────────────────┤
│  Browser Cache (IndexedDB)                              │
│  ├─> Recently viewed graphs (10 most recent)            │
│  ├─> Node details (100 nodes)                           │
│  └─> TTL: 1 hour                                        │
├─────────────────────────────────────────────────────────┤
│  Redis Cache (Backend)                                  │
│  ├─> Graph queries (key: graph:{id}:{params})          │
│  ├─> Path searches (key: path:{start}:{end})           │
│  ├─> Community detection (key: communities:{graph_id}) │
│  └─> TTL: 5 minutes                                    │
├─────────────────────────────────────────────────────────┤
│  Neo4j Query Cache                                      │
│  ├─> Cypher query plans                                │
│  ├─> Index lookups                                     │
│  └─> Automatic (built-in)                              │
└─────────────────────────────────────────────────────────┘
```

### Rendering Strategy

**Small Graphs (<100 nodes)**:
- Renderer: SVG
- Layout: Force-directed (live)
- Interactions: All enabled
- Labels: All visible

**Medium Graphs (100-1000 nodes)**:
- Renderer: Canvas
- Layout: Force-directed (pre-calculated)
- Interactions: Throttled (60fps)
- Labels: On hover/selection

**Large Graphs (1000-10000 nodes)**:
- Renderer: WebGL
- Layout: Pre-calculated (server-side)
- Interactions: Debounced
- Labels: Selected nodes only
- Clustering: Visual aggregation

**Very Large Graphs (>10000 nodes)**:
- Strategy: Pagination + Virtual scrolling
- Approach: Load subgraphs on-demand
- Visualization: Hierarchical collapse
- Alternative: 3D visualization

## Security Architecture

### Authentication
- JWT tokens for API access
- WebSocket connection validation
- Per-request authorization checks

### Authorization
- Role-based access control (RBAC)
- Graph-level permissions
- Node-level visibility rules

### Data Protection
- Sensitive node filtering
- Relationship masking
- Query result limiting
- Audit logging

## Scalability Considerations

### Horizontal Scaling
- **Frontend**: CDN distribution
- **API**: Load balancer + multiple instances
- **Neo4j**: Causal cluster (read replicas)
- **Redis**: Sentinel + cluster mode

### Vertical Scaling
- **Neo4j**: Memory tuning (heap size, page cache)
- **API**: Worker count optimization
- **Frontend**: Code splitting, lazy loading

### Graph Partitioning
- By document collection
- By date range
- By concept domain
- By organization unit

## Deployment Architecture

```
┌─────────────────────────────────────────────────────────┐
│                 Production Setup                         │
├─────────────────────────────────────────────────────────┤
│  Load Balancer (Nginx)                                  │
│    ├─> /api/* → Backend Pool (3 instances)             │
│    └─> /* → Frontend (Static CDN)                      │
├─────────────────────────────────────────────────────────┤
│  Backend Pool                                           │
│    ├─> FastAPI Instance 1 (Primary)                    │
│    ├─> FastAPI Instance 2 (Secondary)                  │
│    └─> FastAPI Instance 3 (Failover)                   │
├─────────────────────────────────────────────────────────┤
│  Database Cluster                                       │
│    ├─> Neo4j Core 1 (Leader)                           │
│    ├─> Neo4j Core 2 (Follower)                         │
│    ├─> Neo4j Core 3 (Follower)                         │
│    ├─> Neo4j Read Replica 1                            │
│    └─> Neo4j Read Replica 2                            │
├─────────────────────────────────────────────────────────┤
│  Cache Layer                                            │
│    ├─> Redis Sentinel 1 (Master)                       │
│    ├─> Redis Sentinel 2 (Replica)                      │
│    └─> Redis Sentinel 3 (Replica)                      │
└─────────────────────────────────────────────────────────┘
```

## Next Steps

- **For API details**: See [API Reference](./02-api-reference.md)
- **For usage patterns**: See [User Guide](./03-user-guide.md)
- **For development**: See [Developer Guide](./04-developer-guide.md)
- **For optimization**: See [Performance Guide](./05-performance.md)
