# Performance Optimization Guide

Comprehensive guide to optimizing Knowledge Graph Explorer performance for graphs of any size.

## Table of Contents

1. [Performance Targets](#performance-targets)
2. [Frontend Optimization](#frontend-optimization)
3. [Backend Optimization](#backend-optimization)
4. [Database Optimization](#database-optimization)
5. [Network Optimization](#network-optimization)
6. [Monitoring and Profiling](#monitoring-and-profiling)

---

## Performance Targets

### Response Time Goals

| Operation | Small (<100 nodes) | Medium (100-1000) | Large (1000-10000) |
|-----------|-------------------|-------------------|---------------------|
| **Initial Load** | <500ms | <2s | <5s |
| **Node Selection** | <50ms | <100ms | <200ms |
| **Search Query** | <100ms | <200ms | <500ms |
| **Filter Update** | <50ms | <150ms | <300ms |
| **Pan/Zoom** | 60 FPS | 60 FPS | 45 FPS |
| **Expand Node** | <200ms | <500ms | <1s |

### Memory Targets

| Graph Size | Initial Memory | Peak Memory | Acceptable |
|-----------|----------------|-------------|------------|
| **Small** | <20MB | <50MB | ✅ |
| **Medium** | <50MB | <200MB | ✅ |
| **Large** | <200MB | <500MB | ⚠️ |
| **Very Large** | <500MB | <1GB | 🔴 Pagination required |

---

## Frontend Optimization

### 1. Rendering Strategy

#### Choose Optimal Renderer

```javascript
function selectRenderer(nodeCount) {
  if (nodeCount < 100) {
    return new SVGRenderer();  // Best for small, interactive graphs
  } else if (nodeCount < 1000) {
    return new CanvasRenderer();  // Balanced performance
  } else {
    return new WebGLRenderer();  // Best for large graphs
  }
}
```

**Performance Comparison**:
```
SVG Renderer:
✅ Sharp rendering at any zoom level
✅ Easy DOM manipulation
✅ Built-in browser events
❌ Slow with 100+ nodes

Canvas Renderer:
✅ Fast for 100-1000 nodes
✅ Low memory footprint
✅ Good for animation
❌ Manual event detection
❌ Pixelated at high zoom

WebGL Renderer:
✅ Fast for 1000+ nodes
✅ GPU acceleration
✅ Complex effects possible
❌ More complex code
❌ Limited browser support
```

#### Implement Level of Detail (LOD)

```javascript
class LODRenderer extends CanvasRenderer {
  render(nodes, edges, transform) {
    const zoom = transform.k;

    nodes.forEach(node => {
      // Adjust detail level based on zoom
      if (zoom < 0.5) {
        this.drawSimplified(node);  // Just a dot
      } else if (zoom < 1.0) {
        this.drawBasic(node);  // Circle with color
      } else {
        this.drawDetailed(node);  // Full details + label
      }
    });

    edges.forEach(edge => {
      // Hide edges at low zoom
      if (zoom > 0.3) {
        this.drawEdge(edge);
      }
    });
  }

  drawSimplified(node) {
    this.ctx.fillStyle = node.color;
    this.ctx.fillRect(node.x - 2, node.y - 2, 4, 4);
  }
}
```

### 2. Data Management

#### Virtual Scrolling for Large Graphs

```javascript
class VirtualGraphRenderer {
  constructor(viewport, nodes, edges) {
    this.viewport = viewport;
    this.allNodes = nodes;
    this.allEdges = edges;
    this.visibleNodes = [];
    this.visibleEdges = [];
  }

  updateVisibleNodes(transform) {
    const { x, y, k } = transform;

    // Calculate viewport bounds in graph coordinates
    const left = -x / k;
    const right = (this.viewport.width - x) / k;
    const top = -y / k;
    const bottom = (this.viewport.height - y) / k;

    // Add margin for smooth panning
    const margin = 100;

    // Filter nodes within viewport
    this.visibleNodes = this.allNodes.filter(node =>
      node.x >= left - margin &&
      node.x <= right + margin &&
      node.y >= top - margin &&
      node.y <= bottom + margin
    );

    // Filter edges with both endpoints visible
    const visibleIds = new Set(this.visibleNodes.map(n => n.id));
    this.visibleEdges = this.allEdges.filter(edge =>
      visibleIds.has(edge.source.id) && visibleIds.has(edge.target.id)
    );
  }

  render(transform) {
    this.updateVisibleNodes(transform);

    // Only render visible elements
    this.renderEdges(this.visibleEdges);
    this.renderNodes(this.visibleNodes);
  }
}
```

#### Progressive Data Loading

```javascript
const useGraphVisualization = () => {
  const store = useKnowledgeGraphStore();

  // Load data in chunks
  async function loadGraphProgressive(contentId, maxDepth) {
    // Start with depth 1
    await store.loadGraph(contentId, 1);

    // Progressively load deeper levels
    for (let depth = 2; depth <= maxDepth; depth++) {
      await new Promise(resolve => setTimeout(resolve, 100));
      await store.expandGraph(contentId, depth);
    }
  }

  return { loadGraphProgressive };
};
```

### 3. Interaction Optimization

#### Throttle and Debounce

```javascript
import { throttle, debounce } from 'lodash-es';

// Throttle pan/zoom (execute at most once per 16ms = 60fps)
const handlePan = throttle((event) => {
  updateTransform(event.transform);
}, 16);

// Debounce search (wait 300ms after typing stops)
const handleSearch = debounce((query) => {
  performSearch(query);
}, 300);

// Debounce filter updates
const handleFilterChange = debounce((filters) => {
  applyFilters(filters);
}, 200);
```

#### Batch DOM Updates

```javascript
function updateMultipleNodes(nodeUpdates) {
  // Bad: Update nodes one by one
  // nodeUpdates.forEach(update => updateNode(update));

  // Good: Batch updates
  requestAnimationFrame(() => {
    nodeUpdates.forEach(update => {
      const node = nodesMap.get(update.id);
      Object.assign(node, update);
    });

    // Single re-render after all updates
    renderer.render(nodes, edges, transform);
  });
}
```

### 4. Force Simulation Optimization

#### Adaptive Simulation

```javascript
import * as d3 from 'd3-force';

function createForceSimulation(nodes, edges) {
  const nodeCount = nodes.length;

  // Adjust iterations based on graph size
  const iterations = Math.max(100, Math.min(300, 10000 / nodeCount));

  const simulation = d3.forceSimulation(nodes)
    .force('link', d3.forceLink(edges)
      .id(d => d.id)
      .distance(50)
    )
    .force('charge', d3.forceManyBody()
      .strength(-30)
      .distanceMax(200)  // Limit calculation distance
    )
    .force('center', d3.forceCenter(width / 2, height / 2))
    .alphaDecay(0.02);  // Faster convergence

  // Pre-calculate positions
  simulation.tick(iterations);
  simulation.stop();

  return simulation;
}
```

#### Web Worker for Layout

```javascript
// layout-worker.js
self.addEventListener('message', (event) => {
  const { nodes, edges, iterations } = event.data;

  // Run simulation in worker thread
  const simulation = createForceSimulation(nodes, edges);

  for (let i = 0; i < iterations; i++) {
    simulation.tick();

    // Send progress updates
    if (i % 10 === 0) {
      self.postMessage({
        type: 'progress',
        progress: i / iterations,
        nodes: nodes.map(n => ({ id: n.id, x: n.x, y: n.y }))
      });
    }
  }

  // Send final positions
  self.postMessage({
    type: 'complete',
    nodes: nodes.map(n => ({ id: n.id, x: n.x, y: n.y }))
  });
});

// Main thread
const layoutWorker = new Worker('layout-worker.js');

layoutWorker.onmessage = (event) => {
  if (event.data.type === 'progress') {
    updateNodePositions(event.data.nodes);
  } else if (event.data.type === 'complete') {
    finalizeLayout(event.data.nodes);
  }
};

layoutWorker.postMessage({ nodes, edges, iterations: 300 });
```

### 5. Memory Management

#### Object Pooling

```javascript
class NodePool {
  constructor(size = 1000) {
    this.pool = [];
    this.active = new Set();

    // Pre-allocate objects
    for (let i = 0; i < size; i++) {
      this.pool.push(this.createNode());
    }
  }

  createNode() {
    return {
      id: null,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      label: '',
      type: '',
      size: 5,
      color: '#000'
    };
  }

  acquire(data) {
    let node = this.pool.pop();

    if (!node) {
      node = this.createNode();
    }

    Object.assign(node, data);
    this.active.add(node);
    return node;
  }

  release(node) {
    this.active.delete(node);
    this.pool.push(node);
  }

  clear() {
    this.active.forEach(node => this.release(node));
  }
}

// Usage
const nodePool = new NodePool();
const node = nodePool.acquire({ id: '123', label: 'Test' });
// ... use node ...
nodePool.release(node);
```

#### Cleanup on Unmount

```javascript
onUnmounted(() => {
  // Stop simulation
  if (simulation) {
    simulation.stop();
  }

  // Clear WebGL resources
  if (glRenderer) {
    glRenderer.dispose();
  }

  // Remove event listeners
  canvas.removeEventListener('click', handleClick);
  canvas.removeEventListener('mousemove', handleMouseMove);

  // Clear large data structures
  nodes.value = [];
  edges.value = [];
  nodesMap.clear();
});
```

---

## Backend Optimization

### 1. Query Optimization

#### Use Indexes

```cypher
-- Create indexes for frequent queries
CREATE INDEX node_id_index FOR (n:Node) ON (n.id);
CREATE INDEX node_type_index FOR (n:Node) ON (n.type);
CREATE INDEX relationship_type_index FOR ()-[r:RELATIONSHIP]-() ON (r.type);

-- Composite index for common filters
CREATE INDEX node_type_created_index FOR (n:Node) ON (n.type, n.created_at);
```

#### Optimize Cypher Queries

```cypher
-- Bad: Unbounded traversal
MATCH path = (start)-[*]-(end)
WHERE start.id = $id
RETURN path;

-- Good: Limited depth, indexed lookup
MATCH path = (start)-[*1..3]-(end)
WHERE start.id = $id
  AND end.type IN $types
WITH path
LIMIT 100
RETURN path;

-- Better: Early filtering
MATCH (start {id: $id})
MATCH path = (start)-[r*1..3]-(end)
WHERE end.type IN $types
  AND all(rel IN r WHERE rel.weight >= 0.3)
WITH path
LIMIT 100
RETURN path;
```

#### Use Query Planner

```python
async def get_optimized_graph(
    self,
    center_id: UUID,
    depth: int = 2
) -> Dict[str, Any]:
    """Use EXPLAIN and PROFILE to optimize query."""

    query = """
    PROFILE  // Or EXPLAIN for analysis only
    MATCH (center {id: $center_id})
    CALL apoc.path.subgraphAll(center, {
        maxLevel: $depth,
        relationshipFilter: '>',
        minLevel: 1,
        limit: 100
    })
    YIELD nodes, relationships
    RETURN nodes, relationships
    """

    async with self.driver.session() as session:
        result = await session.run(
            query,
            center_id=str(center_id),
            depth=depth
        )

        # Analyze query plan
        summary = await result.consume()
        logger.info(f"Query plan: {summary.plan}")
        logger.info(f"DB hits: {summary.counters.db_hits}")

        return await result.data()
```

### 2. Caching Strategy

#### Multi-Level Cache

```python
from functools import lru_cache
import redis
import json

class GraphCache:
    def __init__(self, redis_client):
        self.redis = redis_client
        self.ttl = 300  # 5 minutes

    @lru_cache(maxsize=100)
    def get_node_local(self, node_id: str) -> Optional[Dict]:
        """In-memory LRU cache for hot data."""
        return None  # Will be cached by decorator

    async def get_node(self, node_id: str) -> Optional[Dict]:
        """
        Three-level cache:
        1. In-memory (LRU)
        2. Redis
        3. Neo4j
        """
        # Level 1: Check in-memory cache
        cached = self.get_node_local(node_id)
        if cached:
            return cached

        # Level 2: Check Redis
        key = f"node:{node_id}"
        cached_json = await self.redis.get(key)
        if cached_json:
            return json.loads(cached_json)

        # Level 3: Query Neo4j
        node = await self.query_neo4j(node_id)
        if node:
            # Cache in Redis
            await self.redis.setex(
                key,
                self.ttl,
                json.dumps(node)
            )

        return node

    async def invalidate(self, node_id: str):
        """Invalidate cache on update."""
        # Clear in-memory
        self.get_node_local.cache_clear()

        # Clear Redis
        await self.redis.delete(f"node:{node_id}")
```

#### Smart Cache Invalidation

```python
class CacheInvalidator:
    """Intelligent cache invalidation on graph changes."""

    def __init__(self, cache, graph_service):
        self.cache = cache
        self.graph_service = graph_service

    async def on_node_updated(self, node_id: UUID):
        """Invalidate affected caches when node updates."""

        # Invalidate node cache
        await self.cache.invalidate(f"node:{node_id}")

        # Invalidate graph caches containing this node
        affected_graphs = await self.find_affected_graphs(node_id)

        for graph_id in affected_graphs:
            await self.cache.invalidate(f"graph:{graph_id}")

        # Invalidate search cache (prefix scan)
        await self.cache.invalidate_prefix("search:")

    async def on_relationship_created(
        self,
        source_id: UUID,
        target_id: UUID
    ):
        """Invalidate caches when relationship is created."""

        # Invalidate both nodes
        await self.cache.invalidate(f"node:{source_id}")
        await self.cache.invalidate(f"node:{target_id}")

        # Invalidate paths cache
        await self.cache.invalidate(f"path:{source_id}:{target_id}")
        await self.cache.invalidate(f"path:{target_id}:{source_id}")

        # Invalidate community detection cache
        await self.cache.invalidate("communities:*")
```

### 3. Batch Operations

#### Batch Node Creation

```python
async def create_nodes_batch(
    self,
    nodes: List[NodeCreate],
    batch_size: int = 100
) -> List[UUID]:
    """Create multiple nodes efficiently."""

    created_ids = []

    # Process in batches
    for i in range(0, len(nodes), batch_size):
        batch = nodes[i:i + batch_size]

        query = """
        UNWIND $nodes AS nodeData
        CREATE (n:Node)
        SET n = nodeData
        RETURN n.id AS id
        """

        async with self.driver.session() as session:
            result = await session.run(
                query,
                nodes=[node.dict() for node in batch]
            )

            batch_ids = [record["id"] for record in await result.data()]
            created_ids.extend(batch_ids)

    return created_ids
```

#### Batch Relationship Creation

```python
async def create_relationships_batch(
    self,
    relationships: List[RelationshipCreate],
    batch_size: int = 500
) -> int:
    """Create multiple relationships efficiently."""

    total_created = 0

    for i in range(0, len(relationships), batch_size):
        batch = relationships[i:i + batch_size]

        query = """
        UNWIND $rels AS relData
        MATCH (source {id: relData.source_id})
        MATCH (target {id: relData.target_id})
        CREATE (source)-[r:RELATES {
            type: relData.type,
            weight: relData.weight,
            created_at: datetime()
        }]->(target)
        RETURN count(r) AS created
        """

        async with self.driver.session() as session:
            result = await session.run(
                query,
                rels=[r.dict() for r in batch]
            )

            record = await result.single()
            total_created += record["created"]

    return total_created
```

---

## Database Optimization

### 1. Neo4j Configuration

**File**: `neo4j.conf`

```properties
# Memory Settings (adjust based on available RAM)
dbms.memory.heap.initial_size=2G
dbms.memory.heap.max_size=4G
dbms.memory.pagecache.size=4G

# Query Optimization
dbms.query.cache_size=1000
cypher.statistics.replan_interval=1h

# Connection Pooling
dbms.connector.bolt.thread_pool_max_size=400
dbms.connector.bolt.thread_pool_keep_alive=5m

# Transaction Settings
db.transaction.timeout=30s
db.lock.acquisition.timeout=10s

# Logging (reduce for performance)
dbms.logs.query.enabled=false
dbms.track_query_cpu_time=false
dbms.track_query_allocation=false
```

### 2. Query Profiling

```python
async def profile_query(self, query: str, params: Dict) -> Dict:
    """Profile query performance."""

    profiled_query = f"PROFILE {query}"

    async with self.driver.session() as session:
        result = await session.run(profiled_query, **params)

        summary = await result.consume()

        return {
            "db_hits": summary.counters.db_hits,
            "rows": summary.counters.rows_created,
            "time_ms": summary.result_available_after,
            "plan": summary.plan
        }
```

### 3. Index Strategy

```cypher
-- Essential indexes
CREATE INDEX IF NOT EXISTS FOR (n:Document) ON (n.id);
CREATE INDEX IF NOT EXISTS FOR (n:Chunk) ON (n.id);
CREATE INDEX IF NOT EXISTS FOR (n:Concept) ON (n.id);
CREATE INDEX IF NOT EXISTS FOR (n:Entity) ON (n.id);

-- Composite indexes for common queries
CREATE INDEX IF NOT EXISTS FOR (n:Concept) ON (n.type, n.confidence);
CREATE INDEX IF NOT EXISTS FOR (n:Document) ON (n.created_at, n.processed);

-- Full-text search indexes
CALL db.index.fulltext.createNodeIndex(
    'documentSearch',
    ['Document', 'Chunk'],
    ['title', 'content']
);

CALL db.index.fulltext.createNodeIndex(
    'conceptSearch',
    ['Concept'],
    ['name', 'description']
);

-- Show all indexes
SHOW INDEXES;

-- Drop unused indexes
DROP INDEX index_name;
```

---

## Network Optimization

### 1. Response Compression

```python
from fastapi.middleware.gzip import GZIPMiddleware

app.add_middleware(GZIPMiddleware, minimum_size=1000)
```

### 2. Pagination

```python
@router.get("/graph")
async def get_graph_paginated(
    page: int = 1,
    page_size: int = 100,
    content_id: Optional[UUID] = None
):
    """Paginate large graph results."""

    skip = (page - 1) * page_size

    query = """
    MATCH (n)
    WHERE $content_id IS NULL OR n.content_id = $content_id
    RETURN n
    SKIP $skip
    LIMIT $limit
    """

    # ... query execution ...

    return {
        "nodes": nodes,
        "page": page,
        "page_size": page_size,
        "total": total_count,
        "has_more": (page * page_size) < total_count
    }
```

### 3. GraphQL Data Loader

```python
from aiodataloader import DataLoader

class NodeLoader(DataLoader):
    async def batch_load_fn(self, keys):
        """Batch load nodes to reduce queries."""

        query = """
        MATCH (n)
        WHERE n.id IN $ids
        RETURN n
        """

        async with self.driver.session() as session:
            result = await session.run(query, ids=keys)
            nodes_dict = {n["id"]: n for n in await result.data()}

            # Return in same order as keys
            return [nodes_dict.get(key) for key in keys]

# Usage
loader = NodeLoader()
nodes = await loader.load_many(['id1', 'id2', 'id3'])
```

---

## Monitoring and Profiling

### 1. Frontend Performance Monitoring

```javascript
import { onMounted, onUnmounted } from 'vue';

export function usePerformanceMonitoring() {
  const metrics = {
    renderTime: [],
    frameRate: [],
    memoryUsage: []
  };

  let lastTime = performance.now();
  let frameCount = 0;

  function measureRender() {
    const start = performance.now();

    // Your render logic
    renderer.render(nodes, edges, transform);

    const end = performance.now();
    metrics.renderTime.push(end - start);

    // Keep last 100 measurements
    if (metrics.renderTime.length > 100) {
      metrics.renderTime.shift();
    }
  }

  function measureFPS() {
    frameCount++;
    const currentTime = performance.now();

    if (currentTime >= lastTime + 1000) {
      metrics.frameRate.push(frameCount);
      frameCount = 0;
      lastTime = currentTime;
    }

    requestAnimationFrame(measureFPS);
  }

  function measureMemory() {
    if (performance.memory) {
      metrics.memoryUsage.push({
        used: performance.memory.usedJSHeapSize / 1048576, // MB
        total: performance.memory.totalJSHeapSize / 1048576
      });
    }
  }

  onMounted(() => {
    measureFPS();
    setInterval(measureMemory, 5000);
  });

  return { metrics, measureRender };
}
```

### 2. Backend Performance Monitoring

```python
import time
from contextlib import asynccontextmanager

@asynccontextmanager
async def measure_query_time(query_name: str):
    """Measure and log query execution time."""

    start = time.perf_counter()
    try:
        yield
    finally:
        elapsed = time.perf_counter() - start
        logger.info(f"{query_name}: {elapsed * 1000:.2f}ms")

        # Send to monitoring system
        await send_metric("query_time", elapsed, tags={
            "query": query_name
        })

# Usage
async with measure_query_time("get_graph_data"):
    result = await kg_service.get_graph_data(content_id, depth)
```

### 3. Performance Dashboard

```javascript
// src/neurogarden/src/components/PerformanceDashboard.vue
<template>
  <div class="performance-dashboard">
    <h3>Performance Metrics</h3>

    <div class="metric">
      <label>Avg Render Time:</label>
      <span>{{ avgRenderTime.toFixed(2) }}ms</span>
    </div>

    <div class="metric">
      <label>Frame Rate:</label>
      <span>{{ currentFPS }} FPS</span>
    </div>

    <div class="metric">
      <label>Memory Usage:</label>
      <span>{{ memoryUsed.toFixed(1) }} MB</span>
    </div>

    <div class="metric">
      <label>Node Count:</label>
      <span>{{ nodeCount }}</span>
    </div>

    <canvas ref="chartCanvas" width="400" height="200"></canvas>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { usePerformanceMonitoring } from '@/composables/usePerformanceMonitoring';

const { metrics } = usePerformanceMonitoring();

const avgRenderTime = computed(() =>
  metrics.renderTime.reduce((a, b) => a + b, 0) / metrics.renderTime.length || 0
);

const currentFPS = computed(() =>
  metrics.frameRate[metrics.frameRate.length - 1] || 0
);

const memoryUsed = computed(() => {
  const latest = metrics.memoryUsage[metrics.memoryUsage.length - 1];
  return latest?.used || 0;
});
</script>
```

---

## Next Steps

- **Integration patterns**: See [Integration Guide](./06-integration.md)
- **API optimization**: See [API Reference](./02-api-reference.md)
- **Development best practices**: See [Developer Guide](./04-developer-guide.md)
