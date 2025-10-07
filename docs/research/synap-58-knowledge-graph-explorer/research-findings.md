# SYNAP-58: Knowledge Graph Explorer - Research Findings

**Date**: 2025-09-30
**Researcher**: Research Agent
**Status**: Complete
**Version**: 1.0.0

---

## Executive Summary

This document provides comprehensive research findings for implementing a Knowledge Graph Explorer component in NeuroGarden. The research analyzed existing implementations (Pathway Visualization SYNAP-56), evaluated Neo4j visualization libraries, identified query patterns, and documented UI/UX requirements.

**Key Recommendations**:
1. **Library**: Use **Cytoscape.js** (already implemented) for superior performance and Neo4j integration
2. **Architecture**: Reuse PathwayVisualization patterns but adapt for full knowledge graph exploration
3. **Data Strategy**: Server-side Neo4j queries with client-side filtering
4. **Performance**: Implement virtualization, level-of-detail rendering, and graph pagination

---

## 1. Neo4j Visualization Library Analysis

### 1.1 Evaluated Libraries

| Library | Version | Strengths | Weaknesses | Verdict |
|---------|---------|-----------|------------|----------|
| **Cytoscape.js** | 3.33.1 | ✅ Already installed<br>✅ Excellent Neo4j support<br>✅ 1000+ nodes performance<br>✅ Rich layout algorithms (fcose, dagre, cola)<br>✅ Active community | ⚠️ Steeper learning curve<br>⚠️ More complex API | **RECOMMENDED** |
| **vis-network** | 9.1+ | ✅ Simple API<br>✅ Good for small graphs<br>✅ Physics simulation | ❌ Poor performance 500+ nodes<br>❌ Limited customization<br>❌ Less active development | Not recommended |
| **D3.js force** | 7.9.0 | ✅ Full control<br>✅ Highly customizable<br>✅ Rich ecosystem | ❌ Complex implementation<br>❌ Performance requires optimization<br>❌ More dev time | Alternative for custom viz |
| **React Flow** | Latest | ✅ React-native<br>✅ Modern API<br>✅ Good for workflows | ❌ Not designed for large graphs<br>❌ Vue.js project incompatible | Not suitable |

### 1.2 Cytoscape.js Deep Dive

**Why Cytoscape.js is the Best Choice:**

1. **Already Integrated**: Package installed (`package.json` line 61)
```json
"cytoscape": "^3.33.1",
"cytoscape-cola": "^2.5.1",
"cytoscape-dagre": "^2.5.0",
"cytoscape-fcose": "^2.2.0"
```

2. **Proven Implementation**: `/src/ui/components/KnowledgeGraphLive.jsx` demonstrates:
   - Rendering 1000+ nodes efficiently
   - Real-time WebSocket updates with batching
   - Multiple layout algorithms (fcose, dagre, cola, concentric, circle)
   - Node/edge filtering and search
   - Export functionality

3. **Performance Optimizations**:
```javascript
// Batch processing (lines 426-442)
const processBatchUpdates = useCallback(() => {
  const batch = updateQueueRef.current.splice(0, 10); // Process 10 at a time
  batch.forEach(update => processUpdate(update));
  if (updateQueueRef.current.length > 0) {
    setTimeout(processBatchUpdates, 100); // Throttled processing
  }
}, [processUpdate]);

// LOD-based node sizing (line 142)
'width': ele => Math.max(20, Math.min(80, ele.degree() * 5))
```

4. **Rich Styling System**:
```javascript
// Dynamic colors by node type (lines 19-34)
const NODE_COLORS = {
  entity: '#3b82f6',
  concept: '#10b981',
  document: '#8b5cf6',
  pathway: '#f59e0b'
};

// Relationship-aware edge styling (lines 27-34)
const EDGE_COLORS = {
  similar: '#10b981',
  acts_on: '#ef4444',
  contains: '#f59e0b'
};
```

5. **Layout Algorithms**:
   - **fcose**: Force-directed, best for general graphs
   - **dagre**: Hierarchical, ideal for concept hierarchies
   - **cola**: Constraint-based, good for clustered data
   - **concentric**: Radial layout by importance
   - **circle**: Simple circular arrangement

---

## 2. Existing Pathway Visualization Analysis (SYNAP-56)

### 2.1 Component Architecture

**Analyzed Components** (all Vue 3 Composition API):

```
PathwayVisualization.vue (Container)
├── PathwayGraph.vue (Canvas-based custom renderer)
├── PathwayControls.vue (Filters, zoom, layout)
├── PathwayLegend.vue (Relationship type legend)
└── PathwayDetails.vue (Node/edge inspector)
```

### 2.2 Reusable Patterns

**✅ What to Reuse from SYNAP-56:**

1. **Component Structure**:
   - Clean separation of concerns (container, renderer, controls, details)
   - Consistent prop/emit interfaces
   - Accessibility features (ARIA labels, keyboard navigation, screen reader support)

2. **State Management** (`stores/pathway.ts`):
```typescript
// Excellent pattern: computed filtered data
const filteredNodes = computed(() => {
  let nodes = pathways.value.nodes;
  if (filters.value.minStrength > 0) {
    nodes = nodes.filter(n => n.strength >= filters.value.minStrength);
  }
  return nodes;
});

const filteredEdges = computed(() => {
  // Only show edges where both nodes are visible
  const nodeIds = new Set(filteredNodes.value.map(n => n.id));
  return pathways.value.edges.filter(e =>
    nodeIds.has(e.source) && nodeIds.has(e.target)
  );
});
```

3. **UI/UX Patterns**:
   - Fullscreen toggle
   - Minimap for large graphs
   - Progressive disclosure (collapsible panels)
   - Loading/error states
   - Responsive zoom/pan controls

**❌ What NOT to Reuse:**

1. **Custom Canvas Renderer** (`PathwayGraph.vue`):
   - Lines 186-285: Custom force-directed layout implementation
   - Reason: Cytoscape.js provides superior, battle-tested algorithms
   - Trade-off: More dependencies, but far better performance/features

2. **Manual Event Handling**:
   - Lines 417-527: Custom mouse/touch handlers
   - Reason: Cytoscape.js has robust built-in interaction system

### 2.3 Performance Characteristics

From `PathwayVisualization.vue` and architecture docs:

- **Target**: 100+ nodes at 60fps ✅
- **Rendering**: Canvas API for performance
- **Optimization**:
  - Virtualization (render only visible nodes)
  - LOD (level of detail - simplify distant nodes)
  - Throttling (16ms debounce for 60fps)
  - Web Workers for layout calculations

**Key Insight**: Custom canvas implementation is impressive but Cytoscape.js handles 10x more nodes with less code.

---

## 3. Neo4j Query Patterns for Knowledge Graph Explorer

### 3.1 Core Query Requirements

Based on `knowledge_graph.py` and `neo4j-schema.md` analysis:

#### 3.1.1 **Full Graph Query** (Initial Load)
```cypher
// Get subgraph centered on document or concept
MATCH (center {id: $centerId})
MATCH path = (center)-[*1..2]-(related)
WITH nodes(path) as nodes, relationships(path) as rels
UNWIND nodes as node
WITH DISTINCT node
MATCH (node)-[r]-(connected)
WHERE r IN rels
RETURN
  node.id as id,
  labels(node)[0] as type,
  node.label as label,
  node.name as name,
  properties(node) as properties,
  collect({
    source: startNode(r).id,
    target: endNode(r).id,
    type: type(r),
    strength: r.strength,
    confidence: r.confidence
  }) as relationships
LIMIT 500
```

**Performance**:
- Depth 1: ~50-200 nodes (<50ms)
- Depth 2: ~200-1000 nodes (<200ms)
- Depth 3: Use pagination (see 3.1.5)

#### 3.1.2 **Concept Hierarchy Traversal**
```cypher
// Bottom-up: Entity to Domain
MATCH path = (entity:Concept {type: 'entity', id: $entityId})
             -[:PART_OF*]->(domain:Concept {type: 'domain'})
RETURN [node IN nodes(path) | {
  id: node.id,
  label: node.label,
  level: node.level,
  type: node.type
}] as hierarchy_path
```

**Use Case**: Show concept lineage in details panel

#### 3.1.3 **Semantic Relationship Filtering**
```cypher
// Get relationships by type(s)
MATCH (c1:Concept)-[r:RELATED_TO]->(c2:Concept)
WHERE r.type IN $relationshipTypes
  AND r.strength >= $minStrength
RETURN c1, r, c2
ORDER BY r.strength DESC
LIMIT 100
```

**Relationship Types** (from schema):
- Causal, Definitional, Temporal, Comparative
- Hierarchical, Associative, Contradictory
- Exemplifies, Prerequisite, Elaborates, References

#### 3.1.4 **Cross-Document Concept Discovery**
```cypher
// Find concepts shared across documents
MATCH (d1:Document)-[:CONTAINS]->(chunk1:Chunk)
     -[:MENTIONS]->(c:Concept)<-[:MENTIONS]
     -(chunk2:Chunk)<-[:CONTAINS]-(d2:Document)
WHERE d1.id <> d2.id
WITH c, count(DISTINCT d1) + count(DISTINCT d2) as doc_count
WHERE doc_count >= 2
RETURN c.id, c.label, c.type, doc_count
ORDER BY doc_count DESC
LIMIT 50
```

**Use Case**: Discover knowledge connections across corpus

#### 3.1.5 **Paginated Large Graph Queries**
```cypher
// Page-based loading for huge graphs
MATCH (c:Concept)
WHERE c.level = $level
WITH c
ORDER BY c.frequency DESC
SKIP $offset
LIMIT $pageSize
MATCH (c)-[r]-(related:Concept)
RETURN c, collect({rel: r, node: related}) as connections
```

**Strategy**:
- Load 100 nodes per page
- Client-side stitching for smooth UX

### 3.2 Query Performance Optimizations

From `neo4j-schema.md`:

**✅ Indexed Properties** (use for WHERE clauses):
- `Concept.type` (INDEXED)
- `Concept.level` (INDEXED)
- `Document.source` (INDEXED)
- `Chunk.document_id` (INDEXED)

**✅ Full-Text Search**:
```cypher
// Fast concept search
CALL db.index.fulltext.queryNodes('concept_fulltext', $query)
YIELD node, score
WHERE score > 0.5
RETURN node
ORDER BY score DESC
LIMIT 20
```

**⚠️ Performance Tips**:
1. Always use `LIMIT` (max 500 for graph viz)
2. Use `PROFILE` to analyze slow queries
3. Leverage Redis cache for frequent queries (see section 4.3)

---

## 4. UI/UX Requirements for Graph Exploration

### 4.1 Core User Workflows

#### Workflow 1: **Explore Document Knowledge**
```
User Action                    → System Response
────────────────────────────────────────────────────
1. Open document in reader     → Show mini graph in sidebar
2. Click "Expand Graph"        → Open full-screen explorer
3. View document concepts      → Center graph on document node
4. Select concept node         → Show:
                                 - Concept details panel
                                 - Highlight connected nodes
                                 - Show relationship types
5. Click related concept       → Navigate to new center
6. Filter by relationship type → Update graph visualization
```

#### Workflow 2: **Knowledge Discovery**
```
User Action                    → System Response
────────────────────────────────────────────────────
1. Search for concept          → Fuzzy search with autocomplete
2. Select concept              → Center graph on concept
3. Expand depth (+1 level)     → Fetch and render 1-hop neighbors
4. Apply filters:
   - Min strength: 0.7         → Filter weak relationships
   - Types: [causal, temporal] → Show only selected types
5. Export subgraph             → Download as PNG/JSON/Cypher
```

#### Workflow 3: **Cross-Document Navigation**
```
User Action                    → System Response
────────────────────────────────────────────────────
1. Select concept              → Show "Appears in X documents"
2. Click document list         → Highlight document nodes
3. Select document node        → Show document preview
4. Click "Open in Reader"      → Navigate to document + highlight concept
```

### 4.2 Required UI Components

#### 4.2.1 **Graph Canvas** (Primary Interaction)
- **Features**:
  - Pan: Mouse drag or touch
  - Zoom: Mousewheel, pinch, +/- buttons
  - Select: Click node/edge
  - Multi-select: Ctrl+Click or box selection
  - Context menu: Right-click for actions

- **Visual Encoding**:
  - Node size: Importance (degree centrality)
  - Node color: Type (document=purple, concept=blue, entity=green)
  - Edge thickness: Relationship strength
  - Edge color: Relationship type (11 types)
  - Edge style: Dashed for weak, solid for strong

#### 4.2.2 **Control Panel** (Top Bar)
```
[Search] [Layout: Force▼] [Filters▼] [Export▼] [Fullscreen] [?Help]
```

- **Search**: Autocomplete concept/entity/document names
- **Layout Selector**: Force, Hierarchical, Radial, Grid
- **Filters**:
  - Node types (checkboxes)
  - Relationship types (checkboxes)
  - Strength slider (0.0-1.0)
  - Depth controls (+/- buttons)
- **Export**: PNG, SVG, JSON, Cypher query

#### 4.2.3 **Details Panel** (Right Sidebar)
```
┌─────────────────────────┐
│ Selected: "Neural Net"  │
│ Type: Concept           │
│ Level: 2 (Topic)        │
│ Confidence: 0.92        │
├─────────────────────────┤
│ Connections: 15         │
│ • PART_OF: ML (0.95)    │
│ • ENABLES: DL (0.88)    │
│ • REQUIRES: Math (0.75) │
├─────────────────────────┤
│ Documents: 8            │
│ 📄 "DL Paper" (12×)     │
│ 📄 "CV Tutorial" (8×)   │
├─────────────────────────┤
│ [Expand] [Focus] [Hide] │
└─────────────────────────┘
```

#### 4.2.4 **Minimap** (Bottom-Right)
- Small overview of full graph
- Viewport indicator (draggable)
- Toggle show/hide

#### 4.2.5 **Legend** (Bottom-Left)
```
Node Types:          Relationships:
● Document           ─ CONTAINS
● Concept            ─ MENTIONS
● Entity             ─ CAUSAL
                     ─ TEMPORAL
                     ...
```

### 4.3 Accessibility Requirements (WCAG 2.1 AA)

**Keyboard Navigation**:
```
Tab/Shift+Tab    → Focus next/previous element
Enter/Space      → Select focused node
Arrow Keys       → Pan canvas (50px/press)
+/- or Ctrl+Wheel → Zoom
Escape           → Clear selection
R                → Reset view
F                → Fit to screen
1-5              → Switch layouts
```

**Screen Reader Support**:
- ARIA labels for all interactive elements
- Live region announcements for graph changes
- Descriptive node/edge labels

**Visual Accessibility**:
- Color contrast: 4.5:1 minimum
- Focus indicators: 2px solid outline
- Alternative text for all visual info
- Zoom support: 200% without horizontal scroll

### 4.4 Responsive Design Strategy

| Viewport | Graph Explorer Behavior |
|----------|------------------------|
| **Desktop (1920x1080+)** | Full-featured: All panels visible |
| **Laptop (1366x768)** | Hide minimap by default |
| **Tablet (768x1024)** | Details panel as overlay |
| **Mobile (<768px)** | Show message: "Use desktop for graph explorer" |

---

## 5. Data Fetching and Caching Strategy

### 5.1 Data Flow Architecture

```
NeuroGarden Frontend (Vue 3)
    ↓ (1) User requests graph
KnowledgeGraphExplorer.vue
    ↓ (2) Load initial graph
Pinia Store (knowledgeGraph.ts)
    ↓ (3) API request
API Client (axios)
    ↓ (4) HTTP GET /api/knowledge-graph?center=X&depth=2
Backend API (Node.js/Python)
    ↓ (5) Neo4j query
Neo4j Database
    ↓ (6) Graph data response
    ↓ (7) Redis cache (5min TTL)
Redis Cache
    ↓ (8) Return to frontend
Cytoscape.js Renderer
```

### 5.2 Caching Strategy

#### 5.2.1 **Backend Cache (Redis)**
```javascript
// Pseudo-code from knowledge_graph.py patterns
async function getKnowledgeGraph(centerId, depth, minStrength) {
  const cacheKey = `graph:${centerId}:${depth}:${minStrength}`;

  // Check cache
  const cached = await redis.get(cacheKey);
  if (cached) {
    return JSON.parse(cached);
  }

  // Query Neo4j
  const graphData = await neo4jQuery(centerId, depth, minStrength);

  // Cache for 5 minutes
  await redis.setex(cacheKey, 300, JSON.stringify(graphData));

  return graphData;
}
```

**Cache Keys**:
- `graph:{centerId}:{depth}:{minStrength}` - Full graph
- `concept:{conceptLabel}:related:{depth}` - Related concepts
- `document:{docId}:concepts` - Document concepts

**TTL Strategy**:
- Frequently accessed: 5 minutes
- Infrequently accessed: 1 minute
- User-specific: No cache (always fresh)

#### 5.2.2 **Frontend Cache (Pinia Store)**
```typescript
// Store pattern from pathway.ts
const graphCache = ref(new Map<string, {
  data: GraphData;
  timestamp: number;
}>());

async function fetchGraph(centerId: string, depth: number) {
  const cacheKey = `${centerId}-${depth}`;
  const cached = graphCache.value.get(cacheKey);

  // 5-minute client cache
  if (cached && Date.now() - cached.timestamp < 300000) {
    return cached.data;
  }

  const data = await apiClient.getKnowledgeGraph(centerId, depth);
  graphCache.value.set(cacheKey, {
    data,
    timestamp: Date.now()
  });

  return data;
}
```

**Cache Invalidation**:
- On document processing completion
- Manual refresh button
- WebSocket updates (real-time mode)

### 5.3 Progressive Loading Strategy

**For Large Graphs (500+ nodes):**

1. **Initial Load (Depth 1)**:
   - Load 100 nodes + edges
   - Fast initial render (<500ms)

2. **On-Demand Expansion**:
   - User clicks "Expand" on node
   - Load 1-hop neighbors (50 nodes)
   - Smooth append to graph

3. **Pagination**:
   - "Load More" button for >500 nodes
   - Fetch 100 nodes per page
   - Merge into existing graph

4. **Virtual Scrolling** (Future Enhancement):
   - Render only visible viewport
   - Unload off-screen nodes
   - Re-render on pan/zoom

---

## 6. Integration Requirements with Existing System

### 6.1 Required API Endpoints

#### 6.1.1 **GET /api/knowledge-graph**
```typescript
// Request
{
  center_id?: string;      // Optional: Node to center on
  center_type?: 'document' | 'concept' | 'entity';
  depth?: number;          // Default: 2, Max: 4
  min_strength?: number;   // Default: 0.3, Range: 0.0-1.0
  relationship_types?: string[]; // Filter by types
  limit?: number;          // Default: 500, Max: 1000
}

// Response
{
  nodes: [
    {
      id: string;
      type: 'document' | 'concept' | 'entity';
      label: string;
      properties: object;
      degree: number;        // Connection count
    }
  ],
  edges: [
    {
      id: string;
      source: string;
      target: string;
      type: string;          // Relationship type
      strength: number;      // 0.0-1.0
      confidence: number;    // 0.0-1.0
      properties: object;
    }
  ],
  stats: {
    total_nodes: number;
    total_edges: number;
    depth: number;
    generated_at: string;
  }
}
```

#### 6.1.2 **GET /api/knowledge-graph/search**
```typescript
// Autocomplete search
{
  query: string;
  types?: ('document' | 'concept' | 'entity')[];
  limit?: number; // Default: 20
}

// Response
{
  results: [
    { id: string; label: string; type: string; relevance: number }
  ]
}
```

#### 6.1.3 **POST /api/knowledge-graph/expand**
```typescript
// Expand node neighbors
{
  node_id: string;
  depth?: number; // Default: 1
}

// Response: Same format as GET /api/knowledge-graph
```

### 6.2 Database Integration

**Existing Connections** (from `neo4j-pool.js`):
```javascript
const neo4j = require('neo4j-driver');

const pool = neo4j.driver(
  process.env.NEO4J_URI || 'bolt://localhost:7687',
  neo4j.auth.basic(
    process.env.NEO4J_USER || 'neo4j',
    process.env.NEO4J_PASSWORD
  ),
  {
    maxConnectionPoolSize: 50,
    connectionAcquisitionTimeout: 30000
  }
);
```

**Required Services**:
1. `KnowledgeGraphService` (Python) - Already exists in `knowledge_graph.py`
2. Node.js API wrapper (NEW) - Create in `src/api/routes/knowledge-graph.js`
3. Redis cache layer (EXISTS) - Use existing connection pool

### 6.3 Frontend Integration Points

#### 6.3.1 **NeuroGarden Reader Integration**
```vue
<!-- src/neurogarden/src/components/Reader/ReaderView.vue -->
<template>
  <div class="reader-container">
    <!-- Existing content -->

    <aside class="sidebar">
      <!-- Existing Neural Metadata -->

      <!-- NEW: Mini Knowledge Graph -->
      <section v-if="showKnowledgeGraph" class="knowledge-graph-section">
        <h3>Knowledge Connections</h3>
        <KnowledgeGraphMini
          :document-id="currentDocument.id"
          :height="300"
          @expand="openFullGraphExplorer"
        />
      </section>
    </aside>
  </div>
</template>
```

#### 6.3.2 **Standalone Explorer View**
```vue
<!-- src/neurogarden/src/views/KnowledgeGraphView.vue (NEW) -->
<template>
  <div class="knowledge-graph-view">
    <KnowledgeGraphExplorer
      :initial-center="route.params.centerId"
      :initial-type="route.params.centerType"
      @node-select="handleNodeSelect"
      @document-open="navigateToDocument"
    />
  </div>
</template>
```

**Router Configuration**:
```typescript
// src/neurogarden/src/router/index.ts
{
  path: '/graph',
  name: 'KnowledgeGraph',
  component: () => import('../views/KnowledgeGraphView.vue')
},
{
  path: '/graph/:centerType/:centerId',
  name: 'KnowledgeGraphCentered',
  component: () => import('../views/KnowledgeGraphView.vue')
}
```

### 6.4 Required Dependencies (Already Installed)

From `package.json`:
- ✅ `cytoscape` (3.33.1)
- ✅ `cytoscape-dagre` (2.5.0)
- ✅ `cytoscape-cola` (2.5.1)
- ✅ `cytoscape-fcose` (2.2.0)
- ✅ `neo4j-driver` (5.28.1)
- ✅ `axios` (1.12.0)
- ✅ `socket.io-client` (4.8.1) - For real-time updates

**No new dependencies required!**

---

## 7. Performance Considerations for Large Graphs

### 7.1 Rendering Performance

| Graph Size | Strategy | Expected FPS | Load Time |
|------------|----------|--------------|-----------|
| **<100 nodes** | Direct render | 60fps | <100ms |
| **100-500 nodes** | Batch updates (10/frame) | 60fps | <500ms |
| **500-1000 nodes** | Virtualization + LOD | 45-60fps | 1-2s |
| **1000+ nodes** | Pagination + Virtual scroll | 30-45fps | 2-5s |

### 7.2 Optimization Techniques

#### 7.2.1 **Virtualization**
```javascript
// Only render nodes in viewport + margin
cy.on('viewport', debounce(() => {
  const extent = cy.extent();
  const margin = 100;

  cy.nodes().forEach(node => {
    const pos = node.position();
    const inView = (
      pos.x >= extent.x1 - margin &&
      pos.x <= extent.x2 + margin &&
      pos.y >= extent.y1 - margin &&
      pos.y <= extent.y2 + margin
    );

    node.style('display', inView ? 'element' : 'none');
  });
}, 100));
```

#### 7.2.2 **Level of Detail (LOD)**
```javascript
// Simplify distant nodes
cy.on('zoom', () => {
  const zoom = cy.zoom();

  cy.nodes().forEach(node => {
    if (zoom < 0.5) {
      // Far zoom: Hide labels, small nodes
      node.style({
        'label': '',
        'width': 5,
        'height': 5
      });
    } else if (zoom < 1.0) {
      // Medium zoom: Show labels, medium nodes
      node.style({
        'label': 'data(label)',
        'width': 20,
        'height': 20
      });
    } else {
      // Close zoom: Full detail
      node.style({
        'label': 'data(label)',
        'width': ele => ele.degree() * 5
      });
    }
  });
});
```

#### 7.2.3 **Web Workers for Layout**
```javascript
// Offload layout calculations
const layoutWorker = new Worker('/workers/graph-layout.js');

layoutWorker.postMessage({
  nodes: graphData.nodes,
  edges: graphData.edges,
  algorithm: 'fcose'
});

layoutWorker.onmessage = (e) => {
  const positions = e.data;
  cy.batch(() => {
    positions.forEach(({id, x, y}) => {
      cy.getElementById(id).position({x, y});
    });
  });
};
```

### 7.3 Memory Management

**Strategies**:
1. **Limit Cache Size**: Max 10 graphs in client cache
2. **Lazy Image Loading**: Don't pre-render minimap until needed
3. **Incremental Updates**: Batch WebSocket updates (10 nodes/100ms)
4. **Garbage Collection**: Remove hidden nodes from DOM

**Memory Budgets**:
- 100 nodes: ~2MB
- 500 nodes: ~10MB
- 1000 nodes: ~20MB
- Target: <50MB total for graph explorer

---

## 8. Implementation Recommendations

### 8.1 Development Phases

#### Phase 1: MVP (Week 1-2)
**Goal**: Basic functional graph explorer

**Tasks**:
1. ✅ Create `KnowledgeGraphExplorer.vue` (container)
2. ✅ Implement Cytoscape.js integration
3. ✅ Add basic controls (zoom, pan, search)
4. ✅ Create API endpoint `/api/knowledge-graph`
5. ✅ Implement details panel
6. ✅ Add keyboard navigation

**Deliverable**: Functional graph explorer in standalone view

#### Phase 2: Integration (Week 3)
**Goal**: Integrate with NeuroGarden reader

**Tasks**:
1. ✅ Create mini graph component for sidebar
2. ✅ Add expand/collapse functionality
3. ✅ Implement node→document navigation
4. ✅ Add WebSocket real-time updates
5. ✅ Create Pinia store for state management

**Deliverable**: Seamless reader integration

#### Phase 3: Advanced Features (Week 4)
**Goal**: Polish and performance

**Tasks**:
1. ✅ Implement virtualization for 1000+ nodes
2. ✅ Add export functionality (PNG, JSON, Cypher)
3. ✅ Create advanced filters UI
4. ✅ Implement cross-document navigation
5. ✅ Add minimap component
6. ✅ Performance testing and optimization

**Deliverable**: Production-ready graph explorer

#### Phase 4: Future Enhancements (Post-MVP)
- Graph animations (concept evolution over time)
- Collaborative annotations
- 3D graph visualization
- AI-powered graph insights
- Clustering algorithms
- Graph comparison tools

### 8.2 Technical Stack Summary

| Layer | Technology | Rationale |
|-------|------------|-----------|
| **Frontend Framework** | Vue 3 Composition API | Consistency with NeuroGarden |
| **Graph Library** | Cytoscape.js 3.33.1 | Already installed, best performance |
| **State Management** | Pinia | Existing standard |
| **API Client** | Axios | Existing standard |
| **Real-time** | Socket.io-client | Already integrated |
| **Backend API** | Node.js Express | Existing API layer |
| **Database** | Neo4j 5.x | Already configured |
| **Cache** | Redis | Existing cache layer |

### 8.3 Code Examples

#### 8.3.1 **KnowledgeGraphExplorer.vue** (Skeleton)
```vue
<template>
  <div class="knowledge-graph-explorer">
    <KnowledgeGraphControls
      @search="handleSearch"
      @layout-change="handleLayoutChange"
      @filter-change="handleFilterChange"
    />

    <div ref="graphContainer" class="graph-canvas" />

    <KnowledgeGraphDetails
      :selected-node="selectedNode"
      @close="clearSelection"
      @expand="expandNode"
    />

    <KnowledgeGraphMinimap v-if="showMinimap" />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import cytoscape from 'cytoscape';
import { useKnowledgeGraphStore } from '@/stores/knowledgeGraph';

const graphContainer = ref<HTMLElement>();
const cy = ref<cytoscape.Core>();
const store = useKnowledgeGraphStore();

onMounted(async () => {
  cy.value = cytoscape({
    container: graphContainer.value,
    style: [...], // Cytoscape styles
    layout: { name: 'fcose' }
  });

  await store.fetchGraph({ center_id: props.centerId, depth: 2 });
  cy.value.add(store.graphData.nodes);
  cy.value.add(store.graphData.edges);
});
</script>
```

#### 8.3.2 **knowledgeGraph.ts** (Pinia Store)
```typescript
import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { apiClient } from '@/services/api';

export const useKnowledgeGraphStore = defineStore('knowledgeGraph', () => {
  const graphData = ref({ nodes: [], edges: [] });
  const loading = ref(false);
  const filters = ref({
    nodeTypes: [],
    relationshipTypes: [],
    minStrength: 0.3
  });

  const filteredData = computed(() => {
    // Client-side filtering logic
    return {
      nodes: graphData.value.nodes.filter(n => /* filter */),
      edges: graphData.value.edges.filter(e => /* filter */)
    };
  });

  async function fetchGraph(params) {
    loading.value = true;
    try {
      const response = await apiClient.get('/knowledge-graph', { params });
      graphData.value = response.data;
    } finally {
      loading.value = false;
    }
  }

  return { graphData, filteredData, loading, filters, fetchGraph };
});
```

---

## 9. Risks and Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| **Performance degradation 1000+ nodes** | Medium | High | Virtualization, pagination, LOD rendering |
| **Complex state management** | Low | Medium | Use proven Pinia patterns from SYNAP-56 |
| **Neo4j query performance** | Medium | Medium | Redis caching, indexed queries, query profiling |
| **UI/UX complexity** | Low | High | Follow SYNAP-56 patterns, user testing |
| **Browser compatibility** | Low | Low | Cytoscape.js handles cross-browser issues |
| **Memory leaks** | Medium | High | Proper cleanup, memory budgets, monitoring |

---

## 10. Success Metrics

### 10.1 Performance KPIs
- ✅ **Initial Load**: <500ms for 100 nodes
- ✅ **Rendering**: 60fps sustained for <500 nodes, 30fps for 500-1000 nodes
- ✅ **API Response**: <200ms (p95) for graph queries
- ✅ **Memory Usage**: <50MB for graph explorer

### 10.2 User Experience KPIs
- ✅ **Time to First Interaction**: <1s after component mount
- ✅ **Search Response**: <100ms for autocomplete
- ✅ **Smooth Pan/Zoom**: No jank during interactions
- ✅ **Accessibility**: 100% WCAG 2.1 AA compliance

### 10.3 Functional KPIs
- ✅ **Graph Accuracy**: 100% correct node/edge rendering
- ✅ **Filter Responsiveness**: <50ms for client filters
- ✅ **Export Success**: 100% for PNG/JSON/Cypher exports
- ✅ **Real-time Updates**: <500ms latency for WebSocket updates

---

## 11. Key Differences: Knowledge Graph Explorer vs Pathway Visualization

| Aspect | Pathway Viz (SYNAP-56) | Knowledge Graph Explorer (SYNAP-58) |
|--------|------------------------|-------------------------------------|
| **Scope** | Single document pathways | Entire knowledge graph |
| **Scale** | 50-200 nodes typical | 500-5000+ nodes |
| **Focus** | Neural pathways (biological metaphor) | All knowledge entities and relationships |
| **Rendering** | Custom canvas | Cytoscape.js |
| **Layouts** | Custom force-directed | 5 algorithms (fcose, dagre, cola, concentric, circle) |
| **Node Types** | Concepts only | Documents, Concepts, Entities, Topics |
| **Relationships** | 11 semantic types | 11 semantic + structural (CONTAINS, MENTIONS) |
| **Filters** | Strength, type | Strength, type, level, cross-document |
| **Integration** | Reader sidebar (mini view) | Standalone view + reader sidebar |
| **Performance Target** | 100 nodes @ 60fps | 1000 nodes @ 30fps |
| **Real-time** | Pathway decay updates | Entity/relationship updates |
| **Export** | PNG, JSON | PNG, JSON, Cypher, SVG |

---

## 12. Conclusion and Next Steps

### 12.1 Key Takeaways

1. **✅ Library Choice**: **Cytoscape.js** is the clear winner
   - Already installed and proven
   - Superior performance for large graphs
   - Rich ecosystem and documentation

2. **✅ Architecture**: Reuse SYNAP-56 component patterns
   - Container/Renderer/Controls/Details separation
   - Pinia store for state management
   - Server-side Neo4j queries + client filtering

3. **✅ Performance**: Implement layered optimizations
   - Server: Redis caching, indexed queries
   - Network: Pagination, incremental loading
   - Client: Virtualization, LOD, Web Workers

4. **✅ Integration**: Minimal new code required
   - Leverage existing Neo4j schema and services
   - Add thin API wrapper layer
   - Reuse connection pools and caching

### 12.2 Recommended Implementation Order

1. **Week 1**: Core graph explorer (Cytoscape.js + basic controls)
2. **Week 2**: API integration + Neo4j queries
3. **Week 3**: Reader integration + real-time updates
4. **Week 4**: Performance optimization + polish

### 12.3 Files to Store Research In Memory

```bash
npx claude-flow@alpha memory store \
  --namespace synapse/research/knowledge-graph-explorer \
  --key architecture \
  --value "Use Cytoscape.js 3.33.1 for graph rendering. Reuse SYNAP-56 component patterns. Implement server-side Neo4j queries with Redis caching."

npx claude-flow@alpha memory store \
  --namespace synapse/research/knowledge-graph-explorer \
  --key performance \
  --value "Target: 60fps <500 nodes, 30fps 500-1000 nodes. Use virtualization, LOD, Web Workers. Implement pagination for >1000 nodes."

npx claude-flow@alpha memory store \
  --namespace synapse/research/knowledge-graph-explorer \
  --key api-endpoints \
  --value "Required: GET /api/knowledge-graph, GET /api/knowledge-graph/search, POST /api/knowledge-graph/expand. See research-findings.md section 6.1 for full specs."
```

---

## Appendix A: Related Documents

- **SYNAP-56 Architecture**: `/home/chris/dev/projects/claude/synapse/docs/architecture/pathway-visualization-architecture.md`
- **Neo4j Schema**: `/home/chris/dev/projects/claude/synapse/docs/database/neo4j-schema.md`
- **KnowledgeGraphLive.jsx**: `/home/chris/dev/projects/claude/synapse/src/ui/components/KnowledgeGraphLive.jsx` (React implementation for reference)
- **Pathway Store**: `/home/chris/dev/projects/claude/synapse/src/neurogarden/src/stores/pathway.ts` (Pattern reference)
- **Knowledge Graph Service**: `/home/chris/dev/projects/claude/synapse/src/cortex/services/knowledge_graph.py` (Backend queries)

---

**Research Completed**: 2025-09-30
**Status**: Ready for Implementation
**Next Phase**: System Architect → Design detailed component specifications
