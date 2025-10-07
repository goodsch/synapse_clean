# Neural Decay Visualization - Architecture

## System Overview

The Neural Decay Visualization system provides real-time monitoring and visualization of memory pathway decay patterns. It implements biological-inspired decay mechanisms that strengthen with use and weaken without reinforcement, mirroring human memory consolidation.

## Core Components

### 1. Backend Services

#### Decay API (FastAPI)
**Location**: `src/cortex/api/routes/decay.py`

**Responsibilities**:
- Calculate decay metrics for pathways
- Generate decay predictions
- Manage strengthening operations
- Track decay trends and patterns
- Provide WebSocket updates

**Key Endpoints**:
```python
GET  /api/decay                 # List pathways with decay metrics
GET  /api/decay/{id}            # Detailed decay analysis
POST /api/decay/strengthen      # Batch strengthen pathways
GET  /api/decay/alerts          # Active decay alerts
GET  /api/decay/trends          # Historical decay trends
POST /api/decay/simulate        # Decay scenario simulation
```

#### Neural Decay Service
**Location**: `src/cortex/services/neuralDecayService.js`

**Responsibilities**:
- Interface between API and Neo4j
- Cache decay calculations (Redis)
- Stream real-time updates
- Aggregate pathway statistics

### 2. Frontend Components

#### DecayVisualization.vue (Main Component)
**Location**: `src/neurogarden/components/DecayVisualization.vue`

**Features**:
- Multi-view visualization (heatmap, timeline, graph)
- Real-time WebSocket updates
- Interactive filtering and search
- Decay prediction charts
- Strengthening controls

**Component Hierarchy**:
```
DecayVisualization.vue
├── DecayHeatmap.vue           # Temporal heatmap
├── DecayTimeline.vue          # Usage timeline
├── DecayGraph.vue             # D3.js network graph
├── DecayControls.vue          # Filter/time controls
├── DecayLegend.vue            # Color scale legend
└── PathwayDetails.vue         # Selected pathway details
```

#### State Management (Pinia)
**Location**: `src/neurogarden/stores/decayStore.js`

**State**:
```javascript
{
  pathways: Map<id, Pathway>,
  filter: {
    urgency: 'all' | 'high' | 'medium' | 'low',
    type: string[],
    strengthRange: [min, max],
    lastAccessedDays: number
  },
  timeRange: { start: Date, end: Date },
  selectedPathway: string | null,
  alerts: Alert[],
  isLoading: boolean,
  wsConnected: boolean
}
```

**Actions**:
- `fetchDecayData(filters)` - Load pathways with decay metrics
- `subscribeToUpdates()` - Connect WebSocket for real-time updates
- `strengthenPathway(id, boost)` - Strengthen single pathway
- `batchStrengthen(ids[], reason)` - Bulk strengthen operation
- `simulateDecay(scenarios)` - Run decay simulations
- `exportData(format)` - Export decay data

### 3. Database Layer

#### Neo4j Queries
**Pathway Decay Queries**:
```cypher
// Get pathways with decay metrics
MATCH (p:Pathway)
OPTIONAL MATCH (p)-[:CONNECTS]->(c:Concept)
WITH p,
     p.strength as currentStrength,
     p.decayRate as decayRate,
     datetime(p.lastAccessed) as lastAccessed,
     duration.between(lastAccessed, datetime()).days as daysSinceAccess
RETURN {
  id: p.id,
  name: p.name,
  currentStrength: currentStrength,
  predictedStrength: currentStrength * exp(-decayRate * daysSinceAccess),
  decayRate: decayRate,
  urgency: CASE
    WHEN currentStrength * exp(-decayRate * 7) < 0.3 THEN 'high'
    WHEN currentStrength * exp(-decayRate * 30) < 0.5 THEN 'medium'
    ELSE 'low'
  END,
  concepts: collect(c.name)
}
```

#### Redis Caching Strategy
**Cache Keys**:
- `decay:pathways:list` - Paginated pathway list (TTL: 60s)
- `decay:pathway:{id}` - Individual pathway details (TTL: 300s)
- `decay:trends:{period}` - Historical trends (TTL: 3600s)
- `decay:alerts` - Active alerts (TTL: 120s)

## Data Flow Architecture

### Request Flow

```
User Action → Vue Component → Pinia Store → API Client → FastAPI
                                    ↓
                              Update UI State
                                    ↓
                         WebSocket (real-time updates)
                                    ↓
                            Reactive UI Updates
```

### Detailed Flow:

1. **Initial Load**:
```
DecayVisualization.vue
  → decayStore.fetchDecayData()
    → api.getDecayData(filters)
      → GET /api/decay
        → neuralDecayService.getPathways()
          → Neo4j: MATCH (p:Pathway) query
          → Redis: Cache results
        → Response: { pathways, summary, predictions }
      → Update store: pathways Map
    → Render: Heatmap, Timeline, Graph
```

2. **Real-time Updates**:
```
WebSocket Connection
  → ws://api/decay/stream
    → Server: pathway_updated event
      → decayStore.handlePathwayUpdate(data)
        → Update pathways Map
          → Trigger reactive UI updates
            → Animate strength changes
            → Update heatmap colors
            → Refresh predictions
```

3. **Strengthening Operation**:
```
User: Click "Strengthen"
  → PathwayDetails.vue: @strengthen-pathway
    → decayStore.strengthenPathway(id, 1.2)
      → POST /api/decay/strengthen
        → neuralDecayService.strengthen()
          → Neo4j: SET p.strength = p.strength * boost
          → Emit WebSocket: pathway_strengthened
        → Response: { newStrength, timestamp }
      → Update local state
        → Animate strength increase
        → Update predictions
        → Show success notification
```

## Decay Calculation Algorithm

### Decay Types

#### 1. Temporal Decay
```python
# Time-based exponential decay
def calculate_temporal_decay(pathway, current_time):
    days_since_access = (current_time - pathway.last_accessed).days
    decay_factor = pathway.temporal_decay_rate  # Default: 0.01/day

    predicted_strength = (
        pathway.current_strength *
        math.exp(-decay_factor * days_since_access)
    )

    return max(0.0, predicted_strength)
```

#### 2. Usage Decay
```python
# Frequency-based decay adjustment
def calculate_usage_decay(pathway):
    usage_factor = max(0.1, 1.0 - (pathway.activation_count * 0.5))
    base_decay = 0.01

    adjusted_decay = base_decay * usage_factor
    return adjusted_decay
```

#### 3. Semantic Decay
```python
# Importance-based decay resistance
def calculate_semantic_decay(pathway, semantic_importance):
    semantic_factor = 0.05
    semantic_decay = semantic_factor * (1.0 - semantic_importance)

    return semantic_decay
```

#### 4. Confidence Decay
```python
# Confidence-based decay resistance
def calculate_confidence_resistance(pathway):
    confidence_resistance = pathway.confidence * 0.5
    return confidence_resistance
```

### Composite Decay Formula

```python
def calculate_total_decay(pathway, context):
    """
    Comprehensive decay calculation combining all factors
    """
    # Individual decay components
    temporal = calculate_temporal_decay(pathway, context.current_time)
    usage = calculate_usage_decay(pathway)
    semantic = calculate_semantic_decay(pathway, context.semantic_importance)

    # Resistance factors
    confidence_resistance = calculate_confidence_resistance(pathway)

    # Composite decay
    total_decay = (temporal + usage + semantic) * (1.0 - confidence_resistance)

    # Bounded decay (0.001 to 0.9)
    bounded_decay = min(0.9, max(0.001, total_decay))

    # Apply decay
    new_strength = max(0.1, pathway.strength - bounded_decay)

    return {
        'new_strength': new_strength,
        'decay_amount': bounded_decay,
        'components': {
            'temporal': temporal,
            'usage': usage,
            'semantic': semantic,
            'resistance': confidence_resistance
        }
    }
```

## Visualization Architecture

### D3.js Implementation

#### Heatmap Visualization
```javascript
// Temporal decay heatmap using d3.js
export function renderDecayHeatmap(data, options) {
  const { width, height, timeRange } = options;

  // Create time scale
  const xScale = d3.scaleTime()
    .domain([timeRange.start, timeRange.end])
    .range([0, width]);

  // Create strength scale (color)
  const colorScale = d3.scaleSequential(d3.interpolateRdYlGn)
    .domain([0, 1]); // 0 = critical, 1 = healthy

  // Create cells
  const cells = svg.selectAll('rect')
    .data(data)
    .join('rect')
    .attr('x', d => xScale(d.date))
    .attr('y', d => yScale(d.pathway))
    .attr('width', cellWidth)
    .attr('height', cellHeight)
    .attr('fill', d => colorScale(d.strength))
    .attr('stroke', '#333')
    .on('mouseover', showTooltip)
    .on('mouseout', hideTooltip);

  return cells;
}
```

#### Timeline Visualization
```javascript
// Usage timeline with strengthening events
export function renderDecayTimeline(pathways, options) {
  const { width, height, days } = options;

  // Create time scale
  const xScale = d3.scaleTime()
    .domain([new Date() - days * 86400000, new Date()])
    .range([0, width]);

  // Create strength scale (y-axis)
  const yScale = d3.scaleLinear()
    .domain([0, 1])
    .range([height, 0]);

  // Draw pathway lines
  pathways.forEach(pathway => {
    const line = d3.line()
      .x(d => xScale(d.date))
      .y(d => yScale(d.strength))
      .curve(d3.curveMonotoneX);

    svg.append('path')
      .datum(pathway.history)
      .attr('d', line)
      .attr('stroke', getPathwayColor(pathway))
      .attr('stroke-width', 2)
      .attr('fill', 'none');

    // Mark strengthening events
    pathway.strengthenings.forEach(event => {
      svg.append('circle')
        .attr('cx', xScale(event.date))
        .attr('cy', yScale(event.strength))
        .attr('r', 4)
        .attr('fill', '#00ff00')
        .attr('stroke', '#006600');
    });
  });
}
```

### Performance Optimization

#### Virtual Scrolling
```javascript
// Virtualize large pathway lists
export function useVirtualizedPathways(pathways, containerHeight) {
  const itemHeight = 64; // px
  const visibleCount = Math.ceil(containerHeight / itemHeight);
  const buffer = 5; // Extra items for smooth scrolling

  const [scrollTop, setScrollTop] = useState(0);

  const visibleRange = useMemo(() => {
    const start = Math.max(0, Math.floor(scrollTop / itemHeight) - buffer);
    const end = Math.min(
      pathways.length,
      start + visibleCount + buffer * 2
    );

    return { start, end };
  }, [scrollTop, pathways.length, visibleCount]);

  const visiblePathways = pathways.slice(
    visibleRange.start,
    visibleRange.end
  );

  return {
    visiblePathways,
    totalHeight: pathways.length * itemHeight,
    offsetY: visibleRange.start * itemHeight,
    onScroll: (e) => setScrollTop(e.target.scrollTop)
  };
}
```

#### Data Aggregation
```javascript
// Aggregate pathways for heatmap performance
export function aggregatePathwaysForHeatmap(pathways, bucketSize = 100) {
  const buckets = new Map();

  pathways.forEach(pathway => {
    const bucketKey = Math.floor(pathway.strength * 10) / 10;
    if (!buckets.has(bucketKey)) {
      buckets.set(bucketKey, []);
    }
    buckets.get(bucketKey).push(pathway);
  });

  return Array.from(buckets.entries()).map(([strength, pathways]) => ({
    strength,
    count: pathways.length,
    avgDecayRate: pathways.reduce((sum, p) => sum + p.decayRate, 0) / pathways.length,
    pathways: pathways.slice(0, bucketSize) // Limit to bucket size
  }));
}
```

## Security Considerations

### Input Validation
```javascript
// Validate decay simulation parameters
export function validateSimulationParams(params) {
  const schema = {
    timePeriodDays: {
      type: 'integer',
      min: 1,
      max: 365,
      required: true
    },
    decayRateMultiplier: {
      type: 'float',
      min: 0.1,
      max: 10.0,
      required: false,
      default: 1.0
    },
    strengtheningFrequency: {
      type: 'integer',
      min: 0,
      max: 365,
      required: false,
      default: 0
    }
  };

  return validateSchema(params, schema);
}
```

### Rate Limiting
```python
# Rate limit strengthening operations
from slowapi import Limiter
from slowapi.util import get_remote_address

limiter = Limiter(key_func=get_remote_address)

@app.post("/api/decay/strengthen")
@limiter.limit("10/minute")  # Max 10 strengthening operations per minute
async def strengthen_pathways(request: Request, pathway_ids: List[str]):
    # Strengthening logic
    pass
```

### Data Sanitization
```javascript
// Sanitize pathway data before rendering
export function sanitizePathwayData(pathway) {
  return {
    id: sanitizeUUID(pathway.id),
    name: sanitizeHTML(pathway.name),
    strength: clamp(parseFloat(pathway.strength), 0, 1),
    decayRate: clamp(parseFloat(pathway.decayRate), 0.001, 1),
    lastAccessed: sanitizeDate(pathway.lastAccessed)
  };
}
```

## Scalability Architecture

### Horizontal Scaling

#### Load Balancing Strategy
```nginx
# Nginx configuration for decay API load balancing
upstream decay_api {
    least_conn;  # Route to server with fewest active connections

    server decay-api-1:8000 weight=3;
    server decay-api-2:8000 weight=3;
    server decay-api-3:8000 weight=2;  # Backup server

    keepalive 32;
}

server {
    listen 80;

    location /api/decay {
        proxy_pass http://decay_api;
        proxy_http_version 1.1;
        proxy_set_header Connection "";

        # WebSocket support
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

#### Caching Strategy
```python
# Multi-tier caching for decay data
class DecayCache:
    def __init__(self):
        self.l1_cache = LRUCache(maxsize=1000)  # In-memory (fast)
        self.l2_cache = RedisCache()            # Redis (shared)
        self.l3_cache = Neo4jCache()            # Database (source)

    async def get_pathway_decay(self, pathway_id: str):
        # L1: Check in-memory cache
        if pathway_id in self.l1_cache:
            return self.l1_cache[pathway_id]

        # L2: Check Redis cache
        redis_data = await self.l2_cache.get(f"decay:pathway:{pathway_id}")
        if redis_data:
            self.l1_cache[pathway_id] = redis_data
            return redis_data

        # L3: Query Neo4j and cache
        neo4j_data = await self.l3_cache.query_pathway(pathway_id)
        await self.l2_cache.set(
            f"decay:pathway:{pathway_id}",
            neo4j_data,
            ttl=300  # 5 minutes
        )
        self.l1_cache[pathway_id] = neo4j_data

        return neo4j_data
```

### Database Optimization

#### Neo4j Indexes
```cypher
// Create indexes for decay queries
CREATE INDEX pathway_strength FOR (p:Pathway) ON (p.strength);
CREATE INDEX pathway_decay_rate FOR (p:Pathway) ON (p.decayRate);
CREATE INDEX pathway_last_accessed FOR (p:Pathway) ON (p.lastAccessed);
CREATE CONSTRAINT pathway_id_unique FOR (p:Pathway) REQUIRE p.id IS UNIQUE;
```

#### Query Optimization
```cypher
// Optimized decay query with pagination
MATCH (p:Pathway)
WHERE p.strength > 0.1  // Filter weak pathways
WITH p,
     p.strength as currentStrength,
     p.decayRate as decayRate,
     duration.between(datetime(p.lastAccessed), datetime()).days as daysSinceAccess
WHERE daysSinceAccess < 365  // Only active pathways
WITH p, currentStrength, decayRate, daysSinceAccess,
     currentStrength * exp(-decayRate * daysSinceAccess) as predictedStrength
ORDER BY predictedStrength ASC
SKIP $offset
LIMIT $limit
RETURN {
  id: p.id,
  name: p.name,
  currentStrength: currentStrength,
  predictedStrength: predictedStrength,
  urgency: CASE
    WHEN predictedStrength < 0.3 THEN 'high'
    WHEN predictedStrength < 0.5 THEN 'medium'
    ELSE 'low'
  END
}
```

## Testing Strategy

### Unit Tests
- Decay calculation accuracy
- Component rendering
- Store mutations
- API endpoint responses

### Integration Tests
- API → Database flow
- WebSocket updates
- Cache invalidation
- Strengthening operations

### Performance Tests
- Load 10,000 pathways
- Real-time update latency
- Cache hit rates
- Query response times

### Accessibility Tests
- Keyboard navigation
- Screen reader support
- Color contrast ratios
- Focus management

## Deployment Architecture

### Docker Compose
```yaml
version: '3.8'

services:
  decay-api:
    image: synapse/decay-api:latest
    environment:
      - NEO4J_URI=bolt://neo4j:7687
      - REDIS_URL=redis://redis:6379
    depends_on:
      - neo4j
      - redis
    deploy:
      replicas: 3
      resources:
        limits:
          cpus: '1.0'
          memory: 512M

  neo4j:
    image: neo4j:5.13
    environment:
      - NEO4J_AUTH=neo4j/password
    volumes:
      - neo4j_data:/data

  redis:
    image: redis:7-alpine
    volumes:
      - redis_data:/data

volumes:
  neo4j_data:
  redis_data:
```

## Monitoring & Observability

### Metrics Collection
```python
# Prometheus metrics for decay system
from prometheus_client import Counter, Histogram, Gauge

decay_queries = Counter('decay_queries_total', 'Total decay queries')
decay_strengthening = Counter('decay_strengthening_total', 'Total strengthening operations')
decay_query_duration = Histogram('decay_query_duration_seconds', 'Query duration')
active_pathways = Gauge('decay_active_pathways', 'Number of active pathways')
critical_pathways = Gauge('decay_critical_pathways', 'Number of critical pathways')
```

### Logging Strategy
```python
# Structured logging for decay operations
import structlog

logger = structlog.get_logger()

logger.info(
    "pathway_strengthened",
    pathway_id=pathway.id,
    old_strength=old_strength,
    new_strength=new_strength,
    boost_factor=boost_factor,
    reason=reason,
    user_id=user_id
)
```

---

**Document Version**: 1.0.0
**Last Updated**: 2025-10-01
**Author**: Documentation Engineer
**Status**: Production Ready
