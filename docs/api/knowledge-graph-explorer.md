# Knowledge Graph Explorer API Documentation

## Overview

The Knowledge Graph Explorer API provides powerful endpoints for exploring, querying, and visualizing the Synapse knowledge graph stored in Neo4j. All endpoints include Redis caching for optimal performance.

**Base URL**: `http://localhost:8000/api/knowledge`

## Performance Targets

- **Graph queries**: <500ms for 100 nodes
- **Node details**: <200ms
- **Neighbor queries**: <300ms
- **Path finding**: <500ms

## Authentication

Currently no authentication required for local development. Production deployments should implement JWT-based authentication.

---

## Endpoints

### 1. Get Graph Data

Retrieve knowledge graph data with filtering and pagination.

**Endpoint**: `GET /api/knowledge/graph`

**Query Parameters**:

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| concept_types | array[string] | null | Filter by concept types (term, concept, theme, topic) |
| relationship_types | array[string] | null | Filter by relationship types |
| min_confidence | float | 0.5 | Minimum confidence threshold (0.0-1.0) |
| min_strength | float | 0.3 | Minimum relationship strength (0.0-1.0) |
| max_depth | int | 2 | Maximum traversal depth (1-5) |
| start_date | string | null | Filter by creation date (ISO format) |
| end_date | string | null | Filter by creation date (ISO format) |
| offset | int | 0 | Pagination offset |
| limit | int | 100 | Maximum items (1-1000) |

**Response**:

```json
{
  "nodes": [
    {
      "id": "uuid",
      "label": "machine_learning",
      "type": "concept",
      "level": 2,
      "confidence": 0.85,
      "frequency": 42
    }
  ],
  "relationships": [
    {
      "source": "machine_learning",
      "target": "neural_networks",
      "type": "RELATED_TO",
      "strength": 0.9,
      "confidence": 0.87
    }
  ],
  "total_count": 1523,
  "has_more": true
}
```

**Example Request**:

```bash
curl "http://localhost:8000/api/knowledge/graph?concept_types=concept&min_confidence=0.8&limit=50"
```

**Caching**: Results cached for 5 minutes

---

### 2. Get Node Details

Retrieve detailed information about a specific node.

**Endpoint**: `GET /api/knowledge/node/{node_id}`

**Path Parameters**:

| Parameter | Type | Description |
|-----------|------|-------------|
| node_id | string | Node ID or label |

**Query Parameters**:

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| include_neighbors | boolean | true | Include neighbor nodes |

**Response**:

```json
{
  "id": "uuid",
  "label": "machine_learning",
  "node_type": "Concept",
  "properties": {
    "id": "uuid",
    "label": "machine_learning",
    "concept_type": "concept",
    "level": 2,
    "confidence": 0.85,
    "frequency": 42,
    "created_at": "2025-09-30T10:00:00Z",
    "updated_at": "2025-09-30T15:30:00Z"
  },
  "relationships": [
    {
      "type": "RELATED_TO",
      "source": "machine_learning",
      "target": "neural_networks",
      "strength": 0.9,
      "confidence": 0.87,
      "connected_label": "neural_networks",
      "connected_type": "concept"
    }
  ],
  "neighbor_count": 23
}
```

**Example Request**:

```bash
curl "http://localhost:8000/api/knowledge/node/machine_learning"
```

**Caching**: Results cached for 5 minutes

---

### 3. Get Node Neighbors

Retrieve nodes connected to a specific node within given depth.

**Endpoint**: `GET /api/knowledge/neighbors/{node_id}`

**Path Parameters**:

| Parameter | Type | Description |
|-----------|------|-------------|
| node_id | string | Node ID or label |

**Query Parameters**:

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| depth | int | 1 | Traversal depth (1-3) |
| min_confidence | float | 0.5 | Minimum confidence (0.0-1.0) |
| limit | int | 50 | Maximum neighbors (1-200) |

**Response**:

```json
{
  "neighbors": [
    {
      "id": "uuid",
      "label": "neural_networks",
      "type": "concept",
      "confidence": 0.88,
      "frequency": 38,
      "distance": 1,
      "relationship_types": ["RELATED_TO"],
      "strengths": [0.9]
    },
    {
      "id": "uuid",
      "label": "deep_learning",
      "type": "concept",
      "confidence": 0.82,
      "frequency": 31,
      "distance": 2,
      "relationship_types": ["RELATED_TO", "DERIVES_FROM"],
      "strengths": [0.85, 0.78]
    }
  ],
  "total": 15
}
```

**Example Request**:

```bash
curl "http://localhost:8000/api/knowledge/neighbors/machine_learning?depth=2&min_confidence=0.7"
```

**Caching**: Results cached for 5 minutes

---

### 4. Execute Custom Query

Execute custom Cypher queries (read-only operations).

**Endpoint**: `POST /api/knowledge/query`

**Request Body**:

```json
{
  "query": "MATCH (c:Concept) WHERE c.confidence >= $min_conf RETURN c.label as label, c.confidence as confidence",
  "parameters": {
    "min_conf": 0.8
  },
  "limit": 100
}
```

**Query Validation**:
- Only read operations (MATCH, RETURN, WITH) allowed
- Destructive operations (DELETE, CREATE, MERGE, SET, REMOVE, DROP) are blocked
- Result limit enforced

**Response**:

```json
{
  "results": [
    {
      "label": "machine_learning",
      "confidence": 0.85
    },
    {
      "label": "neural_networks",
      "confidence": 0.88
    }
  ],
  "count": 2,
  "query": "MATCH (c:Concept) WHERE c.confidence >= $min_conf RETURN c.label as label, c.confidence as confidence"
}
```

**Example Request**:

```bash
curl -X POST "http://localhost:8000/api/knowledge/query" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "MATCH (c:Concept) WHERE c.frequency > 10 RETURN c.label, c.frequency ORDER BY c.frequency DESC",
    "limit": 20
  }'
```

**Security**: All queries validated to prevent destructive operations

---

### 5. Find Shortest Paths

Find shortest paths between two nodes in the graph.

**Endpoint**: `GET /api/knowledge/paths`

**Query Parameters**:

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| start | string | Yes | Start node ID or label |
| end | string | Yes | End node ID or label |
| max_depth | int | No (default: 4) | Maximum path length (1-6) |
| limit | int | No (default: 5) | Maximum paths (1-20) |

**Response**:

```json
{
  "paths": [
    {
      "nodes": [
        {
          "id": "uuid-1",
          "label": "machine_learning",
          "type": "concept"
        },
        {
          "id": "uuid-2",
          "label": "neural_networks",
          "type": "concept"
        },
        {
          "id": "uuid-3",
          "label": "deep_learning",
          "type": "concept"
        }
      ],
      "relationships": [
        {
          "type": "RELATED_TO",
          "strength": 0.9,
          "confidence": 0.87
        },
        {
          "type": "DERIVES_FROM",
          "strength": 0.85,
          "confidence": 0.82
        }
      ],
      "length": 2
    }
  ],
  "total_paths": 1
}
```

**Example Request**:

```bash
curl "http://localhost:8000/api/knowledge/paths?start=machine_learning&end=deep_learning&max_depth=4&limit=5"
```

**Caching**: Results cached for 10 minutes

---

### 6. Get Graph Statistics

Retrieve statistics about the knowledge graph structure.

**Endpoint**: `GET /api/knowledge/statistics`

**Response**:

```json
{
  "documents": 125,
  "chunks": 1842,
  "concepts": 3456,
  "relationships": 8912,
  "concept_types": {
    "term": 1523,
    "concept": 987,
    "theme": 654,
    "topic": 292
  },
  "density": 0.00074
}
```

**Example Request**:

```bash
curl "http://localhost:8000/api/knowledge/statistics"
```

**Caching**: Results cached for 15 minutes

---

### 7. Cache Management

Invalidate cached graph data.

**Endpoint**: `POST /api/knowledge/cache/invalidate`

**Query Parameters**:

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| pattern | string | kg:* | Redis key pattern to invalidate |

**Response**:

```json
{
  "message": "Cache invalidated for pattern: kg:*"
}
```

**Example Request**:

```bash
curl -X POST "http://localhost:8000/api/knowledge/cache/invalidate?pattern=kg:graph:*"
```

---

### 8. Health Check

Check health status of knowledge graph services.

**Endpoint**: `GET /api/knowledge/health`

**Response**:

```json
{
  "status": "healthy",
  "neo4j": "connected",
  "redis": "connected"
}
```

**Example Request**:

```bash
curl "http://localhost:8000/api/knowledge/health"
```

---

## Error Responses

All endpoints return standard HTTP status codes:

### 400 Bad Request
```json
{
  "detail": "Query contains forbidden keyword: DELETE"
}
```

### 404 Not Found
```json
{
  "detail": "Node not found: nonexistent-node-12345"
}
```

### 422 Validation Error
```json
{
  "detail": [
    {
      "loc": ["query", "min_confidence"],
      "msg": "ensure this value is less than or equal to 1.0",
      "type": "value_error.number.not_le"
    }
  ]
}
```

### 500 Internal Server Error
```json
{
  "detail": "Graph query failed: Connection timeout"
}
```

### 503 Service Unavailable
```json
{
  "status": "unhealthy",
  "error": "Neo4j connection failed"
}
```

---

## Redis Caching Strategy

All endpoints use Redis caching with the following TTLs:

| Endpoint | Cache TTL | Cache Key Pattern |
|----------|-----------|-------------------|
| /graph | 5 minutes | kg:graph:{hash}:{offset}:{limit} |
| /node/:id | 5 minutes | kg:node:{id}:{include_neighbors} |
| /neighbors/:id | 5 minutes | kg:neighbors:{id}:{depth}:{confidence}:{limit} |
| /paths | 10 minutes | kg:paths:{start}:{end}:{depth}:{limit} |
| /statistics | 15 minutes | kg:statistics |

**Cache invalidation**:
- Manual via `/cache/invalidate` endpoint
- Automatic on graph updates (future enhancement)

---

## Performance Optimization

### Best Practices

1. **Use pagination** for large result sets
   ```bash
   # Good: Paginated query
   curl "http://localhost:8000/api/knowledge/graph?limit=100&offset=0"

   # Bad: Requesting too much data
   curl "http://localhost:8000/api/knowledge/graph?limit=10000"
   ```

2. **Filter early** to reduce result set size
   ```bash
   # Good: Filtered query
   curl "http://localhost:8000/api/knowledge/graph?concept_types=concept&min_confidence=0.8"

   # Bad: Unfiltered query, filter client-side
   curl "http://localhost:8000/api/knowledge/graph"
   ```

3. **Leverage caching** by reusing identical queries
   ```bash
   # First request: Cache miss (~400ms)
   curl "http://localhost:8000/api/knowledge/graph?limit=50"

   # Second request: Cache hit (~20ms)
   curl "http://localhost:8000/api/knowledge/graph?limit=50"
   ```

4. **Use appropriate depth** for neighbor queries
   ```bash
   # Good: Shallow depth for quick response
   curl "http://localhost:8000/api/knowledge/neighbors/node123?depth=1"

   # Bad: Deep traversal can be slow
   curl "http://localhost:8000/api/knowledge/neighbors/node123?depth=5"
   ```

---

## Integration Examples

### JavaScript/TypeScript

```typescript
import axios from 'axios';

const BASE_URL = 'http://localhost:8000/api/knowledge';

// Get graph data
async function getGraph(filters = {}) {
  const response = await axios.get(`${BASE_URL}/graph`, { params: filters });
  return response.data;
}

// Get node details
async function getNodeDetails(nodeId: string) {
  const response = await axios.get(`${BASE_URL}/node/${nodeId}`);
  return response.data;
}

// Find shortest paths
async function findPaths(start: string, end: string, maxDepth = 4) {
  const response = await axios.get(`${BASE_URL}/paths`, {
    params: { start, end, max_depth: maxDepth }
  });
  return response.data;
}

// Execute custom query
async function customQuery(query: string, parameters = {}, limit = 100) {
  const response = await axios.post(`${BASE_URL}/query`, {
    query,
    parameters,
    limit
  });
  return response.data;
}
```

### Python

```python
import requests

BASE_URL = "http://localhost:8000/api/knowledge"

def get_graph(filters=None):
    """Get graph data with optional filters"""
    response = requests.get(f"{BASE_URL}/graph", params=filters or {})
    response.raise_for_status()
    return response.json()

def get_node_details(node_id):
    """Get detailed information about a node"""
    response = requests.get(f"{BASE_URL}/node/{node_id}")
    response.raise_for_status()
    return response.json()

def find_paths(start, end, max_depth=4, limit=5):
    """Find shortest paths between nodes"""
    response = requests.get(
        f"{BASE_URL}/paths",
        params={"start": start, "end": end, "max_depth": max_depth, "limit": limit}
    )
    response.raise_for_status()
    return response.json()

def custom_query(query, parameters=None, limit=100):
    """Execute custom Cypher query"""
    response = requests.post(
        f"{BASE_URL}/query",
        json={"query": query, "parameters": parameters or {}, "limit": limit}
    )
    response.raise_for_status()
    return response.json()
```

---

## Monitoring & Debugging

### Performance Monitoring

Monitor response times in application logs:

```
[INFO] Graph query completed in 234ms (cache miss)
[INFO] Node details query completed in 45ms (cache hit)
[DEBUG] Cache hit: kg:graph:1234567:0:100
[DEBUG] Cache set: kg:neighbors:node123:2:0.5:50
```

### Redis Cache Statistics

Check cache effectiveness:

```bash
# Get Redis info
redis-cli INFO stats

# Check cache hit rate
redis-cli INFO stats | grep keyspace_hits
```

### Neo4j Query Profiling

Profile slow queries in Neo4j:

```cypher
PROFILE MATCH (c:Concept)-[r]-(related:Concept)
WHERE c.confidence >= 0.8
RETURN c, r, related
LIMIT 100
```

---

## Troubleshooting

### Common Issues

**1. Slow queries (>500ms)**
- Check Neo4j indexes: `SHOW INDEXES`
- Reduce result limit or add more filters
- Verify Neo4j has adequate memory

**2. Cache misses**
- Check Redis connection: `redis-cli PING`
- Verify TTL settings
- Monitor memory usage

**3. Connection errors**
- Verify Neo4j is running: `docker ps | grep neo4j`
- Check Redis status: `redis-cli PING`
- Review connection pool settings

**4. Invalid queries**
- Validate Cypher syntax
- Check for forbidden keywords (DELETE, CREATE, etc.)
- Ensure parameters are properly formatted

---

## Future Enhancements

1. **Real-time updates**: WebSocket support for live graph changes
2. **Advanced filtering**: GraphQL-style query language
3. **Batch operations**: Process multiple queries in single request
4. **Export formats**: JSON, GraphML, CSV export options
5. **Authentication**: JWT-based auth with role-based access control
6. **Query templates**: Pre-built query templates for common patterns
7. **Graph algorithms**: PageRank, community detection, centrality metrics

---

## Additional Resources

- **Neo4j Cypher Manual**: https://neo4j.com/docs/cypher-manual/current/
- **FastAPI Documentation**: https://fastapi.tiangolo.com/
- **Redis Caching Guide**: https://redis.io/docs/manual/patterns/cache/
- **Graph Theory Basics**: https://en.wikipedia.org/wiki/Graph_theory

---

**API Version**: 1.0.0
**Last Updated**: 2025-09-30
**Maintainer**: Synapse Development Team
