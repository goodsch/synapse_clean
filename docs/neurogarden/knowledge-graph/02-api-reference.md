# API Reference

Complete reference for the Knowledge Graph Explorer API.

## Base URL

```
Development: http://localhost:8000/api/v1/knowledge
Production:  https://api.synapse.example.com/api/v1/knowledge
```

## Authentication

All endpoints require authentication via JWT bearer token:

```http
Authorization: Bearer <jwt_token>
```

## Endpoints

### 1. Get Graph Data

Retrieve graph data for visualization.

**Endpoint**: `GET /graph`

**Query Parameters**:
| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `content_id` | UUID | No | null | Center graph on this content |
| `depth` | integer | No | 2 | Traversal depth (1-5) |
| `max_nodes` | integer | No | 100 | Maximum nodes to return |
| `node_types` | string[] | No | all | Filter by node types |
| `rel_types` | string[] | No | all | Filter by relationship types |
| `min_weight` | float | No | 0.1 | Minimum edge weight |

**Response**: `200 OK`
```json
{
  "nodes": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "label": "Neural Networks in AI",
      "node_type": "document",
      "size": 3.0,
      "color": "#ff6b6b",
      "properties": {
        "title": "Neural Networks in AI",
        "created_at": "2025-09-30T10:00:00Z",
        "chunk_count": 42,
        "concept_count": 15
      }
    },
    {
      "id": "660e8400-e29b-41d4-a716-446655440111",
      "label": "Machine Learning",
      "node_type": "concept",
      "size": 2.5,
      "color": "#4ecdc4",
      "properties": {
        "confidence": 0.95,
        "frequency": 12
      }
    }
  ],
  "edges": [
    {
      "id": "edge_1",
      "source": "550e8400-e29b-41d4-a716-446655440000",
      "target": "660e8400-e29b-41d4-a716-446655440111",
      "relationship": "MENTIONS",
      "weight": 0.85,
      "color": "#ddd",
      "properties": {
        "occurrences": 8,
        "context": "primary topic"
      }
    }
  ],
  "metadata": {
    "total_nodes": 156,
    "returned_nodes": 100,
    "total_edges": 342,
    "returned_edges": 150,
    "query_time_ms": 45.2
  }
}
```

**Examples**:

```bash
# Get graph for specific document
curl "http://localhost:8000/api/v1/knowledge/graph?content_id=550e8400-e29b-41d4-a716-446655440000&depth=3"

# Filter by node types
curl "http://localhost:8000/api/v1/knowledge/graph?node_types=concept,entity&max_nodes=50"

# Get highly connected nodes only
curl "http://localhost:8000/api/v1/knowledge/graph?min_weight=0.5&depth=2"
```

---

### 2. Get Node Details

Get detailed information about a specific node.

**Endpoint**: `GET /nodes/{node_id}`

**Path Parameters**:
| Parameter | Type | Description |
|-----------|------|-------------|
| `node_id` | UUID | Node identifier |

**Query Parameters**:
| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `include_neighbors` | boolean | false | Include connected nodes |
| `neighbor_depth` | integer | 1 | Depth for neighbors |

**Response**: `200 OK`
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "label": "Neural Networks in AI",
  "node_type": "document",
  "properties": {
    "title": "Neural Networks in AI",
    "source_type": "pdf",
    "source_uri": "/uploads/neural-networks.pdf",
    "created_at": "2025-09-30T10:00:00Z",
    "updated_at": "2025-09-30T10:30:00Z",
    "chunk_count": 42,
    "concept_count": 15,
    "processed": true
  },
  "relationships": {
    "outgoing": [
      {
        "type": "CONTAINS",
        "target_id": "660e8400-e29b-41d4-a716-446655440111",
        "target_label": "Introduction chunk",
        "weight": 1.0
      }
    ],
    "incoming": [
      {
        "type": "DERIVED_FROM",
        "source_id": "770e8400-e29b-41d4-a716-446655440222",
        "source_label": "Deep Learning",
        "weight": 0.75
      }
    ]
  },
  "neighbors": [
    {
      "id": "660e8400-e29b-41d4-a716-446655440111",
      "label": "Introduction chunk",
      "node_type": "chunk",
      "distance": 1
    }
  ],
  "statistics": {
    "degree": 18,
    "betweenness_centrality": 0.045,
    "clustering_coefficient": 0.67
  }
}
```

**Example**:
```bash
curl "http://localhost:8000/api/v1/knowledge/nodes/550e8400-e29b-41d4-a716-446655440000?include_neighbors=true"
```

---

### 3. Search Nodes

Search for nodes by text query.

**Endpoint**: `GET /search`

**Query Parameters**:
| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `q` | string | Yes | - | Search query |
| `node_types` | string[] | No | all | Filter by node types |
| `limit` | integer | No | 20 | Maximum results |
| `fuzzy` | boolean | No | true | Enable fuzzy matching |

**Response**: `200 OK`
```json
{
  "query": "neural networks",
  "results": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "label": "Neural Networks in AI",
      "node_type": "document",
      "score": 0.95,
      "highlight": "<mark>Neural Networks</mark> in AI",
      "excerpt": "This document explores neural networks and their applications..."
    },
    {
      "id": "660e8400-e29b-41d4-a716-446655440111",
      "label": "Neural Network Architecture",
      "node_type": "concept",
      "score": 0.87,
      "highlight": "<mark>Neural Network</mark> Architecture"
    }
  ],
  "total_found": 15,
  "search_time_ms": 12.3
}
```

**Examples**:
```bash
# Basic search
curl "http://localhost:8000/api/v1/knowledge/search?q=neural+networks"

# Filter by concepts only
curl "http://localhost:8000/api/v1/knowledge/search?q=machine+learning&node_types=concept"

# Exact matching
curl "http://localhost:8000/api/v1/knowledge/search?q=deep+learning&fuzzy=false"
```

---

### 4. Find Path Between Nodes

Find shortest path between two nodes.

**Endpoint**: `GET /path`

**Query Parameters**:
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `start_id` | UUID | Yes | Starting node ID |
| `end_id` | UUID | Yes | Ending node ID |
| `max_length` | integer | No | Maximum path length (default: 5) |
| `rel_types` | string[] | No | Allowed relationship types |

**Response**: `200 OK`
```json
{
  "start_id": "550e8400-e29b-41d4-a716-446655440000",
  "end_id": "770e8400-e29b-41d4-a716-446655440222",
  "paths": [
    {
      "length": 2,
      "nodes": [
        {
          "id": "550e8400-e29b-41d4-a716-446655440000",
          "label": "Neural Networks"
        },
        {
          "id": "660e8400-e29b-41d4-a716-446655440111",
          "label": "Machine Learning"
        },
        {
          "id": "770e8400-e29b-41d4-a716-446655440222",
          "label": "Deep Learning"
        }
      ],
      "relationships": [
        {
          "type": "RELATED_TO",
          "weight": 0.85
        },
        {
          "type": "MENTIONS",
          "weight": 0.92
        }
      ],
      "total_weight": 0.885
    }
  ],
  "search_time_ms": 23.4
}
```

**Example**:
```bash
curl "http://localhost:8000/api/v1/knowledge/path?start_id=550e8400-e29b-41d4-a716-446655440000&end_id=770e8400-e29b-41d4-a716-446655440222&max_length=3"
```

---

### 5. Get Communities

Detect communities (clusters) in the graph.

**Endpoint**: `GET /communities`

**Query Parameters**:
| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `algorithm` | string | louvain | Algorithm: louvain, label_propagation, connected_components |
| `min_size` | integer | 3 | Minimum community size |

**Response**: `200 OK`
```json
{
  "algorithm": "louvain",
  "communities": [
    {
      "id": "community_1",
      "size": 24,
      "modularity": 0.67,
      "nodes": [
        "550e8400-e29b-41d4-a716-446655440000",
        "660e8400-e29b-41d4-a716-446655440111",
        "..."
      ],
      "label": "Machine Learning Concepts"
    },
    {
      "id": "community_2",
      "size": 18,
      "modularity": 0.58,
      "nodes": ["..."],
      "label": "Natural Language Processing"
    }
  ],
  "total_communities": 12,
  "computation_time_ms": 156.7
}
```

**Example**:
```bash
curl "http://localhost:8000/api/v1/knowledge/communities?algorithm=louvain&min_size=5"
```

---

### 6. Get Node Centrality

Calculate centrality metrics for nodes.

**Endpoint**: `GET /centrality`

**Query Parameters**:
| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `metric` | string | betweenness | Metric: degree, betweenness, closeness, pagerank |
| `limit` | integer | 20 | Top N nodes to return |

**Response**: `200 OK`
```json
{
  "metric": "betweenness",
  "nodes": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "label": "Neural Networks",
      "score": 0.156,
      "rank": 1
    },
    {
      "id": "660e8400-e29b-41d4-a716-446655440111",
      "label": "Machine Learning",
      "score": 0.142,
      "rank": 2
    }
  ],
  "computation_time_ms": 87.3
}
```

**Example**:
```bash
curl "http://localhost:8000/api/v1/knowledge/centrality?metric=pagerank&limit=10"
```

---

### 7. Expand Node Connections

Get additional connections for a node (progressive loading).

**Endpoint**: `GET /nodes/{node_id}/expand`

**Path Parameters**:
| Parameter | Type | Description |
|-----------|------|-------------|
| `node_id` | UUID | Node to expand |

**Query Parameters**:
| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `depth` | integer | 1 | Expansion depth |
| `max_nodes` | integer | 20 | Max new nodes |
| `rel_types` | string[] | all | Relationship types |

**Response**: `200 OK`
```json
{
  "node_id": "550e8400-e29b-41d4-a716-446655440000",
  "new_nodes": [
    {
      "id": "880e8400-e29b-41d4-a716-446655440333",
      "label": "Backpropagation",
      "node_type": "concept",
      "distance": 1
    }
  ],
  "new_edges": [
    {
      "source": "550e8400-e29b-41d4-a716-446655440000",
      "target": "880e8400-e29b-41d4-a716-446655440333",
      "relationship": "MENTIONS",
      "weight": 0.78
    }
  ]
}
```

---

### 8. Export Graph

Export graph data in various formats.

**Endpoint**: `GET /export`

**Query Parameters**:
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `format` | string | Yes | Format: json, csv, graphml, cypher |
| `content_id` | UUID | No | Specific graph to export |
| `depth` | integer | No | Traversal depth |

**Response**: File download with appropriate content type

**Formats**:
- **json**: JSON graph format
- **csv**: Nodes and edges as CSV files (zip)
- **graphml**: GraphML XML format
- **cypher**: Cypher CREATE statements

**Example**:
```bash
# Export as JSON
curl "http://localhost:8000/api/v1/knowledge/export?format=json&content_id=550e8400-e29b-41d4-a716-446655440000" -o graph.json

# Export as GraphML
curl "http://localhost:8000/api/v1/knowledge/export?format=graphml" -o graph.graphml
```

---

## WebSocket API

### Real-Time Graph Updates

**Endpoint**: `ws://localhost:8000/api/v1/knowledge/graph/stream`

**Message Types**:

#### Subscribe
```json
{
  "type": "subscribe",
  "content_id": "550e8400-e29b-41d4-a716-446655440000",
  "filters": {
    "node_types": ["concept", "entity"],
    "depth": 2
  }
}
```

#### Node Added
```json
{
  "type": "node_added",
  "node": {
    "id": "990e8400-e29b-41d4-a716-446655440444",
    "label": "New Concept",
    "node_type": "concept",
    "properties": {...}
  }
}
```

#### Edge Added
```json
{
  "type": "edge_added",
  "edge": {
    "source": "550e8400-e29b-41d4-a716-446655440000",
    "target": "990e8400-e29b-41d4-a716-446655440444",
    "relationship": "MENTIONS",
    "weight": 0.65
  }
}
```

#### Node Updated
```json
{
  "type": "node_updated",
  "node_id": "550e8400-e29b-41d4-a716-446655440000",
  "updates": {
    "label": "Updated Label",
    "properties": {...}
  }
}
```

**JavaScript Example**:
```javascript
const ws = new WebSocket('ws://localhost:8000/api/v1/knowledge/graph/stream');

ws.onopen = () => {
  ws.send(JSON.stringify({
    type: 'subscribe',
    content_id: '550e8400-e29b-41d4-a716-446655440000'
  }));
};

ws.onmessage = (event) => {
  const message = JSON.parse(event.data);

  switch (message.type) {
    case 'node_added':
      console.log('New node:', message.node);
      break;
    case 'edge_added':
      console.log('New edge:', message.edge);
      break;
  }
};
```

---

## Error Responses

All endpoints may return these error codes:

### 400 Bad Request
```json
{
  "error": "bad_request",
  "message": "Invalid query parameters",
  "details": {
    "depth": "Must be between 1 and 5"
  }
}
```

### 404 Not Found
```json
{
  "error": "not_found",
  "message": "Node not found",
  "node_id": "550e8400-e29b-41d4-a716-446655440000"
}
```

### 500 Internal Server Error
```json
{
  "error": "internal_server_error",
  "message": "Neo4j connection failed",
  "request_id": "req_abc123"
}
```

---

## Rate Limiting

- **Limit**: 100 requests per minute per API key
- **Headers**:
  - `X-RateLimit-Limit`: Total requests allowed
  - `X-RateLimit-Remaining`: Requests remaining
  - `X-RateLimit-Reset`: Time when limit resets (Unix timestamp)

**Example**:
```http
HTTP/1.1 200 OK
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 87
X-RateLimit-Reset: 1696089600
```

---

## Next Steps

- **Usage examples**: See [User Guide](./03-user-guide.md)
- **Integration patterns**: See [Integration Guide](./06-integration.md)
- **Performance tuning**: See [Performance Guide](./05-performance.md)
