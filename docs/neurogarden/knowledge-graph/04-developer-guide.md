# Developer Guide: Extending Knowledge Graph Explorer

Complete guide for developers who want to extend or customize the Knowledge Graph Explorer.

## Table of Contents

1. [Development Setup](#development-setup)
2. [Component Architecture](#component-architecture)
3. [Creating Custom Node Types](#creating-custom-node-types)
4. [Custom Relationship Types](#custom-relationship-types)
5. [Custom Layouts](#custom-layouts)
6. [Custom Visualizations](#custom-visualizations)
7. [Backend Extension](#backend-extension)
8. [Testing](#testing)

---

## Development Setup

### Prerequisites

```bash
# Node.js 16+ and npm
node --version  # v16.0.0+
npm --version   # v8.0.0+

# Python 3.10+ with pip
python --version  # v3.10.0+
pip --version     # v21.0.0+

# Neo4j 5.0+
neo4j --version  # v5.0.0+
```

### Installation

```bash
# Clone repository
git clone https://github.com/synapse/synapse.git
cd synapse

# Install frontend dependencies
cd src/neurogarden
npm install

# Install backend dependencies
cd ../cortex
python -m venv venv
source venv/bin/activate  # or `venv\Scripts\activate` on Windows
pip install -r requirements.txt

# Start Neo4j
docker-compose up -d neo4j

# Initialize graph database
python scripts/init-neo4j.py
```

### Development Server

```bash
# Terminal 1: Backend
cd src/cortex
source venv/bin/activate
uvicorn api.main:app --reload --port 8000

# Terminal 2: Frontend
cd src/neurogarden
npm run dev

# Access at http://localhost:5173
```

---

## Component Architecture

### Frontend Structure

```
src/neurogarden/src/
├── components/
│   └── KnowledgeGraph/
│       ├── GraphVisualization.vue      # Main visualization
│       ├── FilterPanel.vue             # Filter controls
│       ├── NodeDetails.vue             # Details sidebar
│       ├── SearchBar.vue               # Search interface
│       ├── layouts/                    # Layout algorithms
│       │   ├── ForceDirectedLayout.js
│       │   ├── HierarchicalLayout.js
│       │   └── CircularLayout.js
│       ├── renderers/                  # Rendering engines
│       │   ├── CanvasRenderer.js
│       │   ├── SVGRenderer.js
│       │   └── WebGLRenderer.js
│       └── utils/                      # Helper functions
│           ├── graph-utils.js
│           └── color-utils.js
├── stores/
│   └── knowledgeGraph.js               # Pinia store
└── composables/
    └── useGraphVisualization.js        # Composition API
```

### Backend Structure

```
src/cortex/
├── api/
│   └── routes/
│       └── knowledge.py                # API endpoints
├── services/
│   └── knowledge_graph.py              # Business logic
├── models/
│   └── content.py                      # Data models
└── core/
    └── database.py                     # Database connections
```

---

## Creating Custom Node Types

### Step 1: Define Node Type Model

**File**: `src/cortex/models/content.py`

```python
from enum import Enum
from pydantic import BaseModel, Field
from typing import Optional, Dict, Any
from uuid import UUID

# Add to NodeType enum
class NodeType(str, Enum):
    DOCUMENT = "document"
    CHUNK = "chunk"
    CONCEPT = "concept"
    ENTITY = "entity"
    # Add your custom type
    CUSTOM_TYPE = "custom_type"

# Create model for your node type
class CustomNode(BaseModel):
    """Custom node type with specific properties."""
    id: UUID
    label: str
    node_type: NodeType = NodeType.CUSTOM_TYPE

    # Custom properties
    custom_property: str
    custom_score: float = Field(ge=0.0, le=1.0)
    custom_metadata: Optional[Dict[str, Any]] = None

    class Config:
        json_schema_extra = {
            "example": {
                "id": "550e8400-e29b-41d4-a716-446655440000",
                "label": "Custom Node Example",
                "node_type": "custom_type",
                "custom_property": "value",
                "custom_score": 0.85
            }
        }
```

### Step 2: Add Neo4j Node Creation

**File**: `src/cortex/services/knowledge_graph.py`

```python
async def create_custom_node(
    self,
    node: CustomNode
) -> Dict[str, Any]:
    """
    Create custom node in Neo4j.

    Args:
        node: CustomNode model

    Returns:
        Created node properties
    """
    query = """
    CREATE (n:CustomType {
        id: $id,
        label: $label,
        custom_property: $custom_property,
        custom_score: $custom_score,
        created_at: datetime()
    })
    RETURN n
    """

    async with self.driver.session() as session:
        result = await session.run(
            query,
            id=str(node.id),
            label=node.label,
            custom_property=node.custom_property,
            custom_score=node.custom_score
        )

        record = await result.single()
        return dict(record["n"])
```

### Step 3: Add API Endpoint

**File**: `src/cortex/api/routes/knowledge.py`

```python
from models.content import CustomNode

@router.post("/nodes/custom", response_model=Dict[str, Any])
async def create_custom_node_endpoint(
    node: CustomNode
) -> Dict[str, Any]:
    """
    Create custom node in knowledge graph.

    **Example**:
    ```json
    {
      "label": "My Custom Node",
      "custom_property": "value",
      "custom_score": 0.85
    }
    ```
    """
    kg_service = KnowledgeGraphService()
    await kg_service.initialize()

    result = await kg_service.create_custom_node(node)

    return {
        "success": True,
        "node": result
    }
```

### Step 4: Add Frontend Support

**File**: `src/neurogarden/src/stores/knowledgeGraph.js`

```javascript
// Add to node type configuration
const NODE_TYPE_CONFIG = {
  // Existing types...

  custom_type: {
    label: 'Custom Type',
    icon: '🔷',
    color: '#FF6B9D',
    size: 2.0,
    shape: 'diamond',
    displayProperties: ['custom_property', 'custom_score']
  }
};

// Add getter for custom nodes
const customNodes = computed(() => {
  return nodes.value.filter(n => n.node_type === 'custom_type');
});
```

### Step 5: Customize Visualization

**File**: `src/neurogarden/src/components/KnowledgeGraph/renderers/CanvasRenderer.js`

```javascript
class CanvasRenderer {
  drawNode(ctx, node) {
    const config = NODE_TYPE_CONFIG[node.node_type];

    // Custom shape for custom type
    if (node.node_type === 'custom_type') {
      this.drawDiamond(ctx, node, config);
    } else {
      this.drawCircle(ctx, node, config);
    }
  }

  drawDiamond(ctx, node, config) {
    ctx.save();
    ctx.translate(node.x, node.y);
    ctx.rotate(Math.PI / 4);

    const size = node.size * config.size;
    ctx.fillStyle = config.color;
    ctx.fillRect(-size/2, -size/2, size, size);

    ctx.restore();
  }
}
```

---

## Custom Relationship Types

### Step 1: Define Relationship Type

**File**: `src/cortex/models/content.py`

```python
class RelationshipType(str, Enum):
    # Existing types...
    CONTAINS = "CONTAINS"
    MENTIONS = "MENTIONS"

    # Add custom relationship
    CUSTOM_RELATION = "CUSTOM_RELATION"

class CustomRelationship(BaseModel):
    """Custom relationship with specific properties."""
    source_id: UUID
    target_id: UUID
    rel_type: RelationshipType = RelationshipType.CUSTOM_RELATION

    # Custom properties
    strength: float = Field(ge=0.0, le=1.0)
    context: Optional[str] = None
    confidence: float = 0.5
```

### Step 2: Create Relationship in Neo4j

**File**: `src/cortex/services/knowledge_graph.py`

```python
async def create_custom_relationship(
    self,
    relationship: CustomRelationship
) -> Dict[str, Any]:
    """Create custom relationship between nodes."""

    query = """
    MATCH (source {id: $source_id})
    MATCH (target {id: $target_id})
    CREATE (source)-[r:CUSTOM_RELATION {
        strength: $strength,
        context: $context,
        confidence: $confidence,
        created_at: datetime()
    }]->(target)
    RETURN r, source, target
    """

    async with self.driver.session() as session:
        result = await session.run(
            query,
            source_id=str(relationship.source_id),
            target_id=str(relationship.target_id),
            strength=relationship.strength,
            context=relationship.context,
            confidence=relationship.confidence
        )

        record = await result.single()
        return {
            "relationship": dict(record["r"]),
            "source": dict(record["source"]),
            "target": dict(record["target"])
        }
```

### Step 3: Visualize Custom Relationship

**File**: `src/neurogarden/src/components/KnowledgeGraph/GraphVisualization.vue`

```javascript
const RELATIONSHIP_CONFIG = {
  // Existing configs...

  CUSTOM_RELATION: {
    label: 'Custom Relation',
    color: '#FF6B9D',
    width: 2,
    style: 'dashed',  // solid, dashed, dotted
    arrowSize: 8,
    curve: 0.2  // 0 = straight, 1 = very curved
  }
};

// In draw method
function drawEdge(edge) {
  const config = RELATIONSHIP_CONFIG[edge.relationship];

  // Set line style
  if (config.style === 'dashed') {
    ctx.setLineDash([5, 5]);
  } else if (config.style === 'dotted') {
    ctx.setLineDash([2, 3]);
  }

  // Draw curved line
  const curve = config.curve * 50;
  ctx.beginPath();
  ctx.moveTo(edge.source.x, edge.source.y);
  ctx.quadraticCurveTo(
    (edge.source.x + edge.target.x) / 2 + curve,
    (edge.source.y + edge.target.y) / 2,
    edge.target.x,
    edge.target.y
  );
  ctx.strokeStyle = config.color;
  ctx.lineWidth = config.width;
  ctx.stroke();

  // Reset line dash
  ctx.setLineDash([]);
}
```

---

## Custom Layouts

### Creating a Custom Layout Algorithm

**File**: `src/neurogarden/src/components/KnowledgeGraph/layouts/CustomLayout.js`

```javascript
export class CustomLayout {
  constructor(nodes, edges, options = {}) {
    this.nodes = nodes;
    this.edges = edges;
    this.options = {
      width: 800,
      height: 600,
      spacing: 100,
      iterations: 100,
      ...options
    };
  }

  /**
   * Calculate positions for all nodes.
   *
   * @returns {Map<string, {x: number, y: number}>} Node positions
   */
  calculate() {
    const positions = new Map();

    // Your custom layout algorithm here
    // Example: Grid layout
    const cols = Math.ceil(Math.sqrt(this.nodes.length));
    const spacing = this.options.spacing;

    this.nodes.forEach((node, index) => {
      const col = index % cols;
      const row = Math.floor(index / cols);

      positions.set(node.id, {
        x: col * spacing,
        y: row * spacing
      });
    });

    return positions;
  }

  /**
   * Update positions incrementally (for animation).
   *
   * @param {number} progress - Progress from 0 to 1
   * @returns {Map<string, {x: number, y: number}>}
   */
  update(progress) {
    // Incremental update logic
    // Useful for animated transitions
  }

  /**
   * Get layout metadata.
   *
   * @returns {Object} Layout info
   */
  getMetadata() {
    return {
      type: 'custom',
      iterations: this.options.iterations,
      bounds: {
        minX: 0,
        minY: 0,
        maxX: this.options.width,
        maxY: this.options.height
      }
    };
  }
}
```

### Registering Custom Layout

**File**: `src/neurogarden/src/components/KnowledgeGraph/GraphVisualization.vue`

```javascript
import { CustomLayout } from './layouts/CustomLayout.js';

const LAYOUTS = {
  force: ForceDirectedLayout,
  hierarchical: HierarchicalLayout,
  circular: CircularLayout,
  custom: CustomLayout  // Add your layout
};

function applyLayout(layoutType) {
  const LayoutClass = LAYOUTS[layoutType];
  const layout = new LayoutClass(nodes.value, edges.value, {
    width: canvasWidth.value,
    height: canvasHeight.value
  });

  const positions = layout.calculate();

  // Apply positions to nodes
  nodes.value.forEach(node => {
    const pos = positions.get(node.id);
    if (pos) {
      node.x = pos.x;
      node.y = pos.y;
    }
  });
}
```

---

## Custom Visualizations

### Creating a Custom Renderer

**File**: `src/neurogarden/src/components/KnowledgeGraph/renderers/CustomRenderer.js`

```javascript
export class CustomRenderer {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.options = {
      nodeRadius: 10,
      edgeWidth: 1,
      showLabels: true,
      ...options
    };
  }

  /**
   * Render complete graph.
   *
   * @param {Array} nodes - Graph nodes
   * @param {Array} edges - Graph edges
   * @param {Object} transform - View transform {x, y, k}
   */
  render(nodes, edges, transform) {
    const ctx = this.ctx;

    // Clear canvas
    ctx.save();
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Apply transform
    ctx.translate(transform.x, transform.y);
    ctx.scale(transform.k, transform.k);

    // Draw edges first (behind nodes)
    edges.forEach(edge => this.drawEdge(edge));

    // Draw nodes
    nodes.forEach(node => this.drawNode(node));

    // Draw labels if enabled
    if (this.options.showLabels) {
      nodes.forEach(node => this.drawLabel(node));
    }

    ctx.restore();
  }

  /**
   * Draw single node with custom style.
   */
  drawNode(node) {
    const ctx = this.ctx;

    // Custom drawing logic
    ctx.beginPath();
    ctx.arc(node.x, node.y, node.size || this.options.nodeRadius, 0, 2 * Math.PI);

    // Gradient fill
    const gradient = ctx.createRadialGradient(
      node.x, node.y, 0,
      node.x, node.y, node.size || this.options.nodeRadius
    );
    gradient.addColorStop(0, this.lightenColor(node.color, 0.3));
    gradient.addColorStop(1, node.color);

    ctx.fillStyle = gradient;
    ctx.fill();

    // Border
    ctx.strokeStyle = this.darkenColor(node.color, 0.2);
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  /**
   * Draw edge with custom style.
   */
  drawEdge(edge) {
    const ctx = this.ctx;
    const source = edge.source;
    const target = edge.target;

    // Calculate control point for curve
    const dx = target.x - source.x;
    const dy = target.y - source.y;
    const dr = Math.sqrt(dx * dx + dy * dy);

    // Draw curved line
    ctx.beginPath();
    ctx.moveTo(source.x, source.y);
    ctx.quadraticCurveTo(
      (source.x + target.x) / 2 + dy * 0.1,
      (source.y + target.y) / 2 - dx * 0.1,
      target.x,
      target.y
    );

    // Style based on edge weight
    ctx.strokeStyle = edge.color || '#999';
    ctx.lineWidth = (edge.weight || 0.5) * this.options.edgeWidth * 3;
    ctx.globalAlpha = edge.weight || 0.5;
    ctx.stroke();
    ctx.globalAlpha = 1.0;
  }

  /**
   * Draw node label.
   */
  drawLabel(node) {
    const ctx = this.ctx;

    ctx.font = '12px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Background
    const textWidth = ctx.measureText(node.label).width;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.fillRect(
      node.x - textWidth/2 - 4,
      node.y + (node.size || 10) + 2,
      textWidth + 8,
      16
    );

    // Text
    ctx.fillStyle = '#333';
    ctx.fillText(node.label, node.x, node.y + (node.size || 10) + 10);
  }

  // Helper methods
  lightenColor(color, factor) {
    // Lighten hex color by factor
    const hex = color.replace('#', '');
    const rgb = parseInt(hex, 16);
    const r = Math.min(255, ((rgb >> 16) & 0xff) + factor * 255);
    const g = Math.min(255, ((rgb >> 8) & 0xff) + factor * 255);
    const b = Math.min(255, (rgb & 0xff) + factor * 255);
    return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
  }

  darkenColor(color, factor) {
    return this.lightenColor(color, -factor);
  }
}
```

---

## Backend Extension

### Adding Custom Graph Algorithms

**File**: `src/cortex/services/graph_algorithms.py`

```python
from typing import List, Dict, Any
from uuid import UUID
import networkx as nx

class GraphAlgorithms:
    """Custom graph algorithms for knowledge graph analysis."""

    def __init__(self, neo4j_driver):
        self.driver = neo4j_driver

    async def calculate_influence_score(
        self,
        node_id: UUID,
        depth: int = 3
    ) -> float:
        """
        Calculate influence score for a node.

        Combines:
        - Degree centrality
        - Betweenness centrality
        - PageRank
        - Custom domain logic

        Args:
            node_id: Node to analyze
            depth: Analysis depth

        Returns:
            Influence score (0-1)
        """
        # Get subgraph
        subgraph = await self._get_subgraph(node_id, depth)

        # Convert to NetworkX graph
        G = self._to_networkx(subgraph)

        # Calculate centrality measures
        degree = nx.degree_centrality(G)
        betweenness = nx.betweenness_centrality(G)
        pagerank = nx.pagerank(G)

        node_str = str(node_id)

        # Weighted combination
        influence = (
            0.3 * degree.get(node_str, 0) +
            0.3 * betweenness.get(node_str, 0) +
            0.4 * pagerank.get(node_str, 0)
        )

        return influence

    async def detect_knowledge_clusters(
        self,
        min_size: int = 5
    ) -> List[Dict[str, Any]]:
        """
        Detect clusters of related knowledge.

        Uses Louvain community detection with custom modifications.
        """
        # Implementation here
        pass

    async def recommend_connections(
        self,
        node_id: UUID,
        limit: int = 10
    ) -> List[Dict[str, Any]]:
        """
        Recommend new connections for a node.

        Based on:
        - Common neighbors
        - Concept similarity
        - User behavior patterns
        """
        # Implementation here
        pass
```

---

## Testing

### Unit Tests

**File**: `tests/unit/knowledge-graph/test_graph_store.spec.js`

```javascript
import { describe, it, expect, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useKnowledgeGraphStore } from '@/stores/knowledgeGraph';

describe('Knowledge Graph Store', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('should load graph data', async () => {
    const store = useKnowledgeGraphStore();

    await store.loadGraph('test-content-id', 2);

    expect(store.nodes).toBeDefined();
    expect(store.nodes.length).toBeGreaterThan(0);
    expect(store.loading).toBe(false);
  });

  it('should filter nodes by type', () => {
    const store = useKnowledgeGraphStore();

    store.nodes = [
      { id: '1', type: 'document' },
      { id: '2', type: 'concept' },
      { id: '3', type: 'document' }
    ];

    store.updateFilters({ nodeTypes: ['document'] });

    expect(store.filteredNodes).toHaveLength(2);
    expect(store.filteredNodes.every(n => n.type === 'document')).toBe(true);
  });

  it('should calculate graph statistics', () => {
    const store = useKnowledgeGraphStore();

    store.nodes = [
      { id: '1', type: 'document' },
      { id: '2', type: 'concept' }
    ];
    store.edges = [
      { source: '1', target: '2' }
    ];

    const stats = store.graphStats;

    expect(stats.nodeCount).toBe(2);
    expect(stats.edgeCount).toBe(1);
    expect(stats.avgConnections).toBe(1);
  });
});
```

### Integration Tests

**File**: `tests/integration/knowledge-graph/test_api.py`

```python
import pytest
from fastapi.testclient import TestClient
from uuid import uuid4
from api.main import app

client = TestClient(app)

@pytest.fixture
def sample_graph_data():
    """Create sample graph for testing."""
    return {
        "nodes": [
            {"id": str(uuid4()), "label": "Test Node", "node_type": "document"}
        ],
        "edges": []
    }

def test_get_graph_data(sample_graph_data):
    """Test graph data retrieval."""
    response = client.get("/api/v1/knowledge/graph?depth=2")

    assert response.status_code == 200
    data = response.json()
    assert "nodes" in data
    assert "edges" in data
    assert isinstance(data["nodes"], list)

def test_search_nodes():
    """Test node search functionality."""
    response = client.get("/api/v1/knowledge/search?q=test")

    assert response.status_code == 200
    data = response.json()
    assert "results" in data
    assert "total_found" in data

def test_find_path():
    """Test path finding between nodes."""
    start_id = str(uuid4())
    end_id = str(uuid4())

    response = client.get(
        f"/api/v1/knowledge/path?start_id={start_id}&end_id={end_id}"
    )

    assert response.status_code == 200
    data = response.json()
    assert "paths" in data
```

### E2E Tests

**File**: `tests/e2e/knowledge-graph/graph-visualization.spec.js`

```javascript
import { test, expect } from '@playwright/test';

test.describe('Knowledge Graph Visualization', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:5173/knowledge-graph');
    await page.waitForSelector('.graph-canvas');
  });

  test('should render graph visualization', async ({ page }) => {
    const canvas = page.locator('.graph-canvas');
    await expect(canvas).toBeVisible();

    // Check if nodes are rendered
    const nodeCount = await page.locator('.graph-node').count();
    expect(nodeCount).toBeGreaterThan(0);
  });

  test('should select node on click', async ({ page }) => {
    const firstNode = page.locator('.graph-node').first();
    await firstNode.click();

    // Details panel should show
    await expect(page.locator('.node-details')).toBeVisible();

    // Selected node should be highlighted
    await expect(firstNode).toHaveClass(/selected/);
  });

  test('should filter nodes by type', async ({ page }) => {
    // Uncheck document filter
    await page.locator('input[type="checkbox"][value="document"]').uncheck();

    // Wait for update
    await page.waitForTimeout(500);

    // Document nodes should be hidden
    const documentNodes = await page.locator('.graph-node[data-type="document"]').count();
    expect(documentNodes).toBe(0);
  });

  test('should search and highlight nodes', async ({ page }) => {
    await page.locator('input[placeholder="Search nodes"]').fill('neural');
    await page.keyboard.press('Enter');

    await page.waitForTimeout(500);

    // Matching nodes should be highlighted
    const highlightedNodes = await page.locator('.graph-node.highlighted').count();
    expect(highlightedNodes).toBeGreaterThan(0);
  });
});
```

---

## Best Practices

### Performance

1. **Lazy Loading**: Load graph data on-demand
2. **Virtualization**: Render only visible nodes for large graphs
3. **Debouncing**: Debounce search and filter operations
4. **Memoization**: Cache computed properties
5. **Web Workers**: Offload layout calculations

### Code Quality

1. **TypeScript**: Use TypeScript for type safety
2. **Linting**: Run ESLint and Prettier
3. **Testing**: Maintain 80%+ coverage
4. **Documentation**: Document all public APIs
5. **Version Control**: Use semantic versioning

### Accessibility

1. **Keyboard Navigation**: Full keyboard support
2. **Screen Readers**: ARIA labels and descriptions
3. **Color Contrast**: WCAG AA compliant
4. **Focus Management**: Proper focus order
5. **Alternative Text**: Descriptive labels

---

## Next Steps

- **Performance optimization**: See [Performance Guide](./05-performance.md)
- **Component integration**: See [Integration Guide](./06-integration.md)
- **API reference**: See [API Reference](./02-api-reference.md)
