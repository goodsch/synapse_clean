# Knowledge Graph Explorer Components

Interactive graph visualization for exploring the Synapse knowledge graph with Vue 3, TypeScript, and vis-network.

## Components

### KnowledgeGraphExplorer.vue
**Main container component with full layout management**

**Features:**
- Three-panel layout (controls, visualization, details)
- Collapsible query builder
- Fullscreen mode support
- Real-time WebSocket updates indicator
- Screen reader announcements
- Keyboard navigation

**Props:**
- None (uses store for data)

**Events:**
- Internal event coordination between child components

**Usage:**
```vue
<template>
  <KnowledgeGraphExplorer />
</template>
```

---

### GraphVisualization.vue
**Interactive graph rendering with vis-network**

**Features:**
- Force-directed and hierarchical layouts
- Node/edge selection and highlighting
- Zoom, pan, and fit controls
- Context menu for node actions
- Mini-map for navigation
- Keyboard shortcuts (+/-/0/Escape)
- Double-click to expand nodes
- Accessibility support (ARIA labels, focus management)

**Props:**
```typescript
{
  graphData: GraphData          // Nodes and edges to display
  selectedNode: GraphNode | null
  selectedEdge: GraphEdge | null
  highlightedNodes: Set<string>  // Node IDs to highlight
  layout: GraphLayout            // Layout configuration
}
```

**Events:**
```typescript
'node-select': [node: GraphNode | null]
'edge-select': [edge: GraphEdge | null]
'node-expand': [nodeId: string, depth: number]
'view-transform': [scale: number, position: { x: number; y: number }]
```

**Keyboard Shortcuts:**
- `+` / `=` - Zoom in
- `-` / `_` - Zoom out
- `0` - Fit to screen
- `Escape` - Clear selection

---

### GraphControls.vue
**Control panel for layout, filters, and actions**

**Features:**
- Layout selection (force, hierarchical, circular, spring)
- Hierarchical direction control
- Node spacing slider
- Node type filters (checkboxes)
- Edge type filters (checkboxes)
- Minimum edge strength slider
- Search nodes by name/description
- Hide isolated nodes toggle
- Export options (PNG, SVG, JSON)

**Events:**
```typescript
'filter-change': [filters: Partial<KnowledgeGraphFilters>]
'layout-change': [layout: Partial<GraphLayout>]
'reset-view': []
'export': [format: 'png' | 'svg' | 'json']
```

---

### NodeDetails.vue
**Details panel for selected nodes and edges**

**Features:**
- Node property display
- Neighbor connections list
- Edge relationship details
- Graph statistics
- Expand node actions
- Focus on node action

**Props:**
```typescript
{
  selectedNode: GraphNode | null
  selectedEdge: GraphEdge | null
  neighbors: { nodes: GraphNode[]; edges: GraphEdge[] }
  statistics: GraphStatistics
}
```

**Events:**
```typescript
'close': []
'node-select': [node: GraphNode]
'expand': [nodeId: string, depth?: number]
```

---

### QueryBuilder.vue
**Advanced query interface with quick queries**

**Features:**
- Natural language or Cypher query input
- Advanced options (start node, depth, limit)
- Quick query templates
- Query history (localStorage)
- Enter key submission

**Quick Queries:**
- All Concepts
- Most Connected
- Recent Documents
- Pathway Clusters
- Entity Network
- Topic Hierarchy

**Events:**
```typescript
'query-submit': [query: string, options: QueryOptions]
'query-clear': []
```

---

## Store (knowledgeGraph.ts)

**Pinia store for graph state management**

### State
```typescript
{
  graphData: GraphData              // Current graph nodes/edges
  loading: boolean
  error: string | null
  selectedNode: GraphNode | null
  selectedEdge: GraphEdge | null
  highlightedNodes: Set<string>
  filters: KnowledgeGraphFilters
  layout: GraphLayout
  scale: number
  position: { x: number; y: number }
  isConnected: boolean              // WebSocket status
}
```

### Actions

**Data Loading:**
- `loadGraph(options?)` - Load full graph or filtered subset
- `queryGraph(query, options?)` - Execute Cypher or natural language query
- `expandNode(nodeId, depth)` - Expand node neighbors

**Selection:**
- `selectNode(node)` - Select node and highlight neighbors
- `selectEdge(edge)` - Select edge and highlight connected nodes

**Filtering:**
- `setFilters(filters)` - Apply graph filters
- `resetFilters()` - Clear all filters

**Layout:**
- `setLayout(layout)` - Change graph layout
- `setViewTransform(scale, position)` - Update view transform
- `resetView()` - Reset zoom and position

**WebSocket:**
- `connectWebSocket()` - Connect to real-time updates
- `disconnectWebSocket()` - Disconnect WebSocket

### Computed
- `nodeCount` - Number of visible nodes
- `edgeCount` - Number of visible edges
- `filteredGraphData` - Graph data after filters
- `availableNodeTypes` - Unique node types in graph
- `availableEdgeTypes` - Unique edge types in graph
- `selectedNodeNeighbors` - Neighbors of selected node
- `statistics` - Graph statistics (density, counts)

---

## Types

### GraphNode
```typescript
interface GraphNode {
  id: string
  label: string
  type: 'concept' | 'entity' | 'topic' | 'document' | 'author' | 'tag'
  properties: {
    name: string
    description?: string
    count?: number
    weight?: number
    strength?: number
    created_at?: string
    updated_at?: string
    [key: string]: any
  }
  x?: number
  y?: number
  color?: string
  size?: number
}
```

### GraphEdge
```typescript
interface GraphEdge {
  id: string
  from: string
  to: string
  type: string
  label?: string
  properties: {
    strength?: number
    weight?: number
    count?: number
    direction?: string
    created_at?: string
    [key: string]: any
  }
  color?: string
  width?: number
  arrows?: string
}
```

### KnowledgeGraphFilters
```typescript
interface KnowledgeGraphFilters {
  nodeTypes: string[]
  edgeTypes: string[]
  minStrength: number
  maxDepth: number
  searchQuery: string
  dateRange: {
    from: string
    to: string
  }
  hideIsolated: boolean
}
```

### GraphLayout
```typescript
interface GraphLayout {
  type: 'hierarchical' | 'force' | 'circular' | 'spring'
  direction?: 'UD' | 'DU' | 'LR' | 'RL'
  spacing?: number
}
```

---

## API Integration

### Expected Endpoints

**GET /api/knowledge/graph**
- Query params: `start_node_id`, `depth`, `limit`, filters
- Returns: `{ nodes: GraphNode[], edges: GraphEdge[] }`

**POST /api/knowledge/query**
- Body: `{ query: string, depth: number, limit: number, ...filters }`
- Returns: `{ nodes: GraphNode[], edges: GraphEdge[] }`

**GET /api/knowledge/expand/:nodeId**
- Query params: `depth`
- Returns: `{ nodes: GraphNode[], edges: GraphEdge[] }`

**WebSocket /api/knowledge/ws**
- Real-time updates for graph changes
- Message types: `node_added`, `node_updated`, `node_deleted`, `edge_added`, `edge_updated`, `edge_deleted`, `graph_updated`

---

## Accessibility Features

### Keyboard Navigation
- Tab navigation through all interactive elements
- Enter/Space to activate buttons
- Escape to close menus and clear selections
- Arrow keys in graph (via vis-network)

### Screen Reader Support
- ARIA labels on all interactive elements
- ARIA live regions for announcements
- Semantic HTML structure
- Focus indicators on all focusable elements

### Visual Accessibility
- High contrast colors for nodes/edges
- Distinguishable node types by color
- Focus outlines on interactive elements
- Reduced motion support

---

## Styling

### Color Palette

**Node Types:**
- Concept: `#3b82f6` (blue)
- Entity: `#10b981` (green)
- Topic: `#f59e0b` (amber)
- Document: `#8b5cf6` (purple)
- Author: `#ec4899` (pink)
- Tag: `#6366f1` (indigo)

**Edge Types:**
- relates_to: `#94a3b8` (slate)
- mentions: `#64748b` (slate-600)
- references: `#475569` (slate-700)
- derived_from: `#334155` (slate-800)
- supports: `#10b981` (green)
- contradicts: `#ef4444` (red)
- extends: `#3b82f6` (blue)
- similar_to: `#8b5cf6` (purple)

---

## Performance Considerations

### Large Graphs
- Use filters to reduce visible nodes/edges
- Enable "Hide Isolated Nodes" for cleaner visualization
- Set reasonable depth limits (1-3) for queries
- Use result limits (50-200) for initial loads

### Real-time Updates
- WebSocket automatically reconnects on disconnect
- Updates merged incrementally (no full reload)
- Efficient state management with Pinia

### Rendering
- vis-network handles layout computation
- Canvas-based rendering for performance
- Physics simulation can be disabled for static layouts

---

## Usage Examples

### Basic Usage
```vue
<template>
  <KnowledgeGraphExplorer />
</template>
```

### With Route
```typescript
// router/index.ts
{
  path: '/knowledge-graph',
  name: 'knowledge-graph',
  component: () => import('../views/KnowledgeGraphView.vue')
}
```

### Programmatic Control
```vue
<script setup lang="ts">
import { useKnowledgeGraphStore } from '@/stores/knowledgeGraph'

const graphStore = useKnowledgeGraphStore()

// Load specific subgraph
await graphStore.queryGraph('MATCH (n:Concept) RETURN n LIMIT 50')

// Expand specific node
await graphStore.expandNode('node-123', 2)

// Filter by type
graphStore.setFilters({
  nodeTypes: ['concept', 'entity'],
  minStrength: 0.5
})

// Change layout
graphStore.setLayout({
  type: 'hierarchical',
  direction: 'LR'
})
</script>
```

---

## Testing

### Unit Tests
```bash
npm run test:unit
```

### Component Tests
```bash
npm run test:component
```

### E2E Tests
```bash
npm run test:e2e
```

---

## Future Enhancements

### Planned Features
- [ ] Export to PNG/SVG/JSON
- [ ] Graph clustering/communities
- [ ] Time-based filtering
- [ ] Path finding between nodes
- [ ] Graph comparison mode
- [ ] Annotations and notes
- [ ] Saved queries/views
- [ ] Collaborative features
- [ ] Graph statistics dashboard
- [ ] Custom node/edge styling

### Performance
- [ ] Virtual rendering for 10k+ nodes
- [ ] Worker-based layout computation
- [ ] Graph simplification algorithms
- [ ] Progressive loading

---

## Dependencies

- **vue**: ^3.5.18 - Framework
- **pinia**: ^3.0.3 - State management
- **vis-network**: ^9.1.9 - Graph visualization
- **tailwindcss**: ^4.1.13 - Styling
- **typescript**: ~5.8.0 - Type safety

---

## Support

For issues or questions, see:
- Main project: `/docs/README.md`
- API docs: `/docs/api/knowledge-graph.md`
- Testing guide: `/tests/integration/knowledge-graph/`
