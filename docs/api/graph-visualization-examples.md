# Graph Visualization API - Usage Examples

## Overview

The Graph Visualization API (`/api/v1/graph/visualization`) provides D3.js/Cytoscape.js compatible JSON for visualizing the Neo4j knowledge graph with all 11 relationship types.

**Endpoint:** `GET /api/v1/graph/visualization`

**Performance Target:** <500ms for 200 nodes

---

## 11 Relationship Types

### Hierarchical Relationships
- **KIND_OF**: Taxonomy/is-a (e.g., "Python" kind_of "Programming Language")
  - Decay rate: 0.005 (slow)
  - Initial strength: 0.9

- **PART_OF**: Compositional/has-a (e.g., "Chapter" part_of "Book")
  - Decay rate: 0.005 (slow)
  - Initial strength: 0.9

### Sequential Relationships
- **PRECEDES**: Temporal/order (e.g., "Planning" precedes "Implementation")
  - Decay rate: 0.01 (medium)
  - Initial strength: 0.8

### Dependency Relationships
- **DEPENDS_ON**: Prerequisite/requirement (e.g., "Advanced Math" depends_on "Basic Math")
  - Decay rate: 0.01 (medium)
  - Initial strength: 0.8

### Evidential Relationships
- **SUPPORTS**: Positive evidence (e.g., "Study Results" supports "Hypothesis")
  - Decay rate: 0.01 (medium)
  - Initial strength: 0.7

- **CONTRADICTS**: Negative/conflicting (e.g., "New Evidence" contradicts "Old Theory")
  - Decay rate: 0.01 (medium)
  - Initial strength: 0.7

### Analogical Relationships
- **ANALOG_TO**: Metaphor/similarity (e.g., "Brain" analog_to "Computer")
  - Decay rate: 0.02 (fast)
  - Initial strength: 0.6

- **EXEMPLIFIES**: Example/instance (e.g., "Tesla Model 3" exemplifies "Electric Vehicle")
  - Decay rate: 0.02 (fast)
  - Initial strength: 0.6

### Implementation Relationships
- **IMPLEMENTED_BY**: Code/pattern implementation (e.g., "Sorting Algorithm" implemented_by "QuickSort")
  - Decay rate: 0.005 (slow)
  - Initial strength: 0.8

- **MAPS_TO**: Synonym/alias (e.g., "ML" maps_to "Machine Learning")
  - Decay rate: 0.005 (slow)
  - Initial strength: 0.8

### Statistical Relationships
- **CO_OCCURS_WITH**: Frequent proximity (e.g., "Machine" co_occurs_with "Learning")
  - Decay rate: 0.03 (very fast)
  - Initial strength: 0.5

---

## Example Requests

### 1. Basic Visualization (All Types)

```bash
curl "http://localhost:8000/api/v1/graph/visualization?depth=2&min_strength=0.3&limit=100"
```

**Response:**
```json
{
  "nodes": [
    {
      "id": "concept-123",
      "label": "Machine Learning",
      "type": "Concept",
      "properties": {
        "pathway_strength": 0.85,
        "decay_score": 0.12,
        "confidence": 0.9,
        "frequency": 45,
        "concept_type": "topic",
        "activation_count": 23
      }
    }
  ],
  "edges": [
    {
      "id": "rel-456",
      "source": "concept-123",
      "target": "concept-789",
      "type": "KIND_OF",
      "strength": 0.85,
      "created_at": "2025-10-03T12:00:00",
      "metadata": {
        "decay_rate": 0.005,
        "category": "hierarchical",
        "activation_count": 12,
        "confidence": 0.9
      }
    }
  ],
  "total_nodes": 50,
  "total_edges": 87,
  "query_time_ms": 245.67
}
```

---

### 2. Filter by Hierarchical Relationships Only

```bash
curl "http://localhost:8000/api/v1/graph/visualization?relationship_types=KIND_OF,PART_OF&depth=3&min_strength=0.5"
```

**Use case:** Visualize taxonomy and composition structure only.

---

### 3. Filter by Document

```bash
curl "http://localhost:8000/api/v1/graph/visualization?document_id=doc-abc-123&depth=2&min_strength=0.4"
```

**Use case:** Show knowledge graph for a specific document.

---

### 4. High-Confidence Relationships Only

```bash
curl "http://localhost:8000/api/v1/graph/visualization?min_strength=0.8&depth=2&limit=50"
```

**Use case:** Focus on strongest, most reliable relationships.

---

### 5. Deep Traversal for Complex Networks

```bash
curl "http://localhost:8000/api/v1/graph/visualization?depth=5&min_strength=0.3&limit=500"
```

**Use case:** Explore distant connections (may be slower).

---

## Additional Endpoints

### Get All Relationship Types Info

```bash
curl "http://localhost:8000/api/v1/graph/visualization/types"
```

**Response:**
```json
{
  "relationship_types": [
    {
      "type": "KIND_OF",
      "category": "hierarchical",
      "description": "Taxonomy/is-a relationship (e.g., Python kind_of Programming Language)",
      "decay_rate": 0.005,
      "initial_strength": 0.9
    },
    // ... 10 more types
  ],
  "total": 11
}
```

---

### Health Check

```bash
curl "http://localhost:8000/api/v1/graph/visualization/health"
```

**Response:**
```json
{
  "status": "healthy",
  "neo4j": "connected",
  "redis": "connected",
  "sample_node_count": 1234,
  "supported_relationship_types": 11
}
```

---

## Visualization Libraries Integration

### D3.js Force-Directed Graph

```javascript
// Fetch graph data
const response = await fetch('/api/v1/graph/visualization?depth=2&min_strength=0.5');
const data = await response.json();

// Create D3 force simulation
const simulation = d3.forceSimulation(data.nodes)
  .force("link", d3.forceLink(data.edges).id(d => d.id).strength(d => d.strength))
  .force("charge", d3.forceManyBody().strength(-100))
  .force("center", d3.forceCenter(width / 2, height / 2));

// Color edges by relationship type
const colorScale = {
  'KIND_OF': '#3498db',      // Blue - Hierarchical
  'PART_OF': '#2980b9',      // Dark blue - Hierarchical
  'PRECEDES': '#9b59b6',     // Purple - Sequential
  'DEPENDS_ON': '#e74c3c',   // Red - Dependency
  'SUPPORTS': '#2ecc71',     // Green - Evidential
  'CONTRADICTS': '#e67e22',  // Orange - Evidential
  'ANALOG_TO': '#f39c12',    // Yellow - Analogical
  'EXEMPLIFIES': '#f1c40f',  // Light yellow - Analogical
  'IMPLEMENTED_BY': '#1abc9c', // Teal - Implementation
  'MAPS_TO': '#16a085',      // Dark teal - Implementation
  'CO_OCCURS_WITH': '#95a5a6' // Gray - Statistical
};

// Render edges with colors and strength-based width
const link = svg.selectAll(".link")
  .data(data.edges)
  .enter().append("line")
  .attr("class", "link")
  .style("stroke", d => colorScale[d.type])
  .style("stroke-width", d => d.strength * 5);

// Render nodes sized by pathway strength
const node = svg.selectAll(".node")
  .data(data.nodes)
  .enter().append("circle")
  .attr("class", "node")
  .attr("r", d => 5 + (d.properties.pathway_strength * 10));
```

---

### Cytoscape.js Network Visualization

```javascript
// Fetch graph data
const response = await fetch('/api/v1/graph/visualization?depth=3&min_strength=0.4');
const graphData = await response.json();

// Convert to Cytoscape format
const cytoscapeElements = [
  ...graphData.nodes.map(node => ({
    data: {
      id: node.id,
      label: node.label,
      type: node.type,
      ...node.properties
    }
  })),
  ...graphData.edges.map(edge => ({
    data: {
      id: edge.id,
      source: edge.source,
      target: edge.target,
      label: edge.type,
      strength: edge.strength,
      ...edge.metadata
    }
  }))
];

// Initialize Cytoscape
const cy = cytoscape({
  container: document.getElementById('cy'),
  elements: cytoscapeElements,
  style: [
    {
      selector: 'node',
      style: {
        'label': 'data(label)',
        'width': 'mapData(pathway_strength, 0, 1, 10, 50)',
        'height': 'mapData(pathway_strength, 0, 1, 10, 50)',
        'background-color': '#3498db'
      }
    },
    {
      selector: 'edge',
      style: {
        'label': 'data(label)',
        'width': 'mapData(strength, 0, 1, 1, 8)',
        'line-color': '#95a5a6',
        'curve-style': 'bezier',
        'target-arrow-shape': 'triangle'
      }
    },
    // Color by relationship category
    {
      selector: 'edge[category = "hierarchical"]',
      style: { 'line-color': '#3498db' }
    },
    {
      selector: 'edge[category = "evidential"]',
      style: { 'line-color': '#2ecc71' }
    }
  ],
  layout: {
    name: 'cose',
    nodeRepulsion: 8000,
    idealEdgeLength: 100,
    edgeElasticity: 100
  }
});
```

---

## Performance Considerations

### Caching
- Results are cached in Redis for 10 minutes
- Cache key includes all query parameters
- Invalidated on graph updates

### Query Optimization
- Use appropriate `depth` (1-3 recommended for interactive visualizations)
- Set reasonable `min_strength` threshold (0.3-0.5 is good balance)
- Limit nodes for large graphs (100-200 for good performance)

### Expected Performance
- Depth 1: ~50-100ms
- Depth 2: ~150-300ms
- Depth 3: ~300-500ms
- Depth 4+: May exceed 500ms for large graphs

---

## Error Handling

### Invalid Relationship Type
```bash
curl "http://localhost:8000/api/v1/graph/visualization?relationship_types=INVALID_TYPE"
```

**Response (400):**
```json
{
  "detail": "Invalid relationship types: INVALID_TYPE. Valid types: KIND_OF, PART_OF, ..."
}
```

### Document Not Found
```bash
curl "http://localhost:8000/api/v1/graph/visualization?document_id=nonexistent"
```

**Response (200):**
```json
{
  "nodes": [],
  "edges": [],
  "total_nodes": 0,
  "total_edges": 0,
  "query_time_ms": 12.34
}
```

---

## Testing

Run integration tests:
```bash
pytest tests/integration/test_graph_visualization.py -v
```

Run specific test:
```bash
pytest tests/integration/test_graph_visualization.py::test_graph_visualization_all_relationship_types -v
```

---

## Related Documentation

- **Neo4j Relationship Handler**: `src/cortex/services/neo4j_handlers/relationship_handler.py`
- **15-Layer Pipeline**: `docs/integration/cognee/README.md`
- **Neural Decay Mechanisms**: `CLAUDE.md` (11 Relationship Types section)
