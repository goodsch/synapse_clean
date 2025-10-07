# User Guide: Knowledge Graph Explorer

A comprehensive guide to exploring and navigating the Synapse knowledge graph.

## Table of Contents

1. [Getting Started](#getting-started)
2. [Interface Overview](#interface-overview)
3. [Basic Operations](#basic-operations)
4. [Advanced Features](#advanced-features)
5. [Search and Filtering](#search-and-filtering)
6. [Tips and Tricks](#tips-and-tricks)

---

## Getting Started

### Accessing the Explorer

1. **Navigate to**: http://localhost:5173/knowledge-graph
2. **Wait for loading**: Initial graph load takes 1-3 seconds
3. **Explore**: Start interacting with the visualization

### First-Time Setup

The explorer automatically:
- Loads the most recent document graph
- Centers view on the main document node
- Shows 2 hops of connections
- Applies default filters (all node types visible)

---

## Interface Overview

```
┌─────────────────────────────────────────────────────────────┐
│  Knowledge Graph Explorer              [ Search ] [?] [⚙]   │
├───────────────┬─────────────────────────────────┬───────────┤
│               │                                 │           │
│   Filter      │      Graph Visualization        │  Details  │
│   Panel       │                                 │  Panel    │
│               │                                 │           │
│ □ Documents   │         ●────●                  │ Selected: │
│ □ Chunks      │        /      \                 │ Node Name │
│ □ Concepts    │       ●        ●                │           │
│ □ Entities    │        \      /                 │ Type:     │
│               │         ●────●                  │ Document  │
│ Depth: [■■□□] │                                 │           │
│ [2 hops]      │                                 │ Props:    │
│               │                                 │ - Title   │
│ Connections:  │                                 │ - Created │
│ [■■■□□]       │                                 │           │
│ [0.3 min]     │                                 │ [Expand]  │
│               │                                 │ [Export]  │
└───────────────┴─────────────────────────────────┴───────────┘
│ Status: 156 nodes, 342 edges | Query: 45ms               │
└──────────────────────────────────────────────────────────────┘
```

### Main Areas

#### 1. Filter Panel (Left)
- **Node Type Checkboxes**: Show/hide node types
- **Depth Slider**: Control traversal depth (1-5 hops)
- **Connection Slider**: Filter by edge weight
- **Search Box**: Find nodes by text

#### 2. Graph Visualization (Center)
- **Interactive Canvas**: Main visualization area
- **Zoom Controls**: Bottom-right corner
- **Layout Toggle**: Force/hierarchical/circular
- **Minimap**: Bottom-left corner (for large graphs)

#### 3. Details Panel (Right)
- **Selected Node Info**: Properties and metadata
- **Connected Nodes**: List of relationships
- **Actions**: Expand, focus, export, share
- **Quick Stats**: Degree, centrality, community

---

## Basic Operations

### Navigation

#### Pan (Move Around)
- **Mouse**: Click and drag background
- **Trackpad**: Two-finger drag
- **Keyboard**: Arrow keys

#### Zoom
- **Mouse Wheel**: Scroll to zoom in/out
- **Trackpad**: Pinch to zoom
- **Keyboard**: `+` / `-` keys
- **Buttons**: Click zoom controls (bottom-right)

#### Reset View
- **Button**: Click "Reset View" (top-right)
- **Keyboard**: Press `R` key
- **Double-click**: Background (zooms to fit)

### Selecting Nodes

#### Single Selection
- **Click**: Click on any node
- **Result**: Details panel updates
- **Visual**: Node highlights in yellow

#### Multiple Selection
- **Ctrl/Cmd + Click**: Add to selection
- **Shift + Drag**: Box selection
- **Result**: Shows common connections

#### Deselection
- **Click Background**: Clear all selections
- **Keyboard**: Press `Esc` key

### Interacting with Nodes

#### View Details
1. **Click** on a node
2. **Details panel** shows:
   - Node properties
   - Connected relationships
   - Statistics
   - Actions

#### Expand Connections
1. **Select** a node
2. **Click** "Expand" button in details panel
3. **Choose** depth (1-3 hops)
4. **New nodes** animate into view

#### Focus on Node
1. **Select** a node
2. **Click** "Focus" button
3. **Graph** re-centers and highlights connections

#### Pin/Unpin Node
- **Double-click** node to pin position
- **Click pin icon** in details panel
- **Pinned nodes** don't move during force simulation

---

## Advanced Features

### Multi-Hop Traversal

**Purpose**: Discover indirect connections

**Usage**:
1. Select starting node
2. Adjust depth slider (2-5 hops)
3. Graph expands to show paths
4. Connections fade by distance

**Example**:
```
1 hop:  Document → Concept
2 hops: Document → Concept → Related Concept
3 hops: Document → Concept → Related → Entity
```

### Path Finding

**Purpose**: Find shortest path between two nodes

**Usage**:
1. Select first node (becomes source)
2. Hold `Shift` and click second node (target)
3. Path highlights in blue
4. Alternative paths shown in lighter blue

**Keyboard Shortcut**: `Shift + Click`

### Community Detection

**Purpose**: Discover clusters of related content

**Usage**:
1. Click "Detect Communities" button
2. Wait for computation (2-5 seconds)
3. Nodes color-code by community
4. Legend shows community names

**Algorithms Available**:
- **Louvain**: Fast, hierarchical
- **Label Propagation**: Simple, quick
- **Connected Components**: Strict isolation

### Time-Based Animation

**Purpose**: See knowledge evolution over time

**Usage**:
1. Click "Timeline" button
2. Use timeline slider at bottom
3. Watch nodes/edges appear chronologically
4. Click "Play" for automatic animation

**Speed Control**: Adjust playback speed (1x, 2x, 5x)

---

## Search and Filtering

### Text Search

#### Quick Search
1. Type in search box (top-right)
2. Autocomplete suggestions appear
3. Press `Enter` or click suggestion
4. Matching nodes highlight

**Search Operators**:
- `term` - Contains term
- `"exact phrase"` - Exact match
- `term1 OR term2` - Either term
- `term1 AND term2` - Both terms
- `-term` - Exclude term

**Keyboard Shortcut**: `Ctrl/Cmd + K`

#### Advanced Search
1. Click search icon dropdown
2. Select "Advanced Search"
3. Fill filters:
   - Node type
   - Property filters
   - Date range
   - Metadata search

### Filtering

#### By Node Type
**Purpose**: Focus on specific content types

**Usage**:
- Check/uncheck node type checkboxes
- Unchecked types hide from view
- Relationships auto-hide if both nodes hidden

**Types**:
- 📄 **Documents**: Uploaded files
- 📝 **Chunks**: Text segments
- 💡 **Concepts**: Extracted ideas
- 🏷️ **Entities**: Named entities

#### By Relationship Type
**Purpose**: Show specific connection types

**Usage**:
1. Click "Relationships" dropdown
2. Check desired relationship types
3. Graph updates to show only selected

**Common Types**:
- **CONTAINS**: Document ↔ Chunk
- **MENTIONS**: Chunk ↔ Concept
- **RELATED_TO**: Concept ↔ Concept
- **DERIVED_FROM**: Concept ↔ Document

#### By Connection Strength
**Purpose**: Filter weak connections

**Usage**:
1. Adjust "Min Connection" slider
2. Values: 0.0 (weak) to 1.0 (strong)
3. Edges below threshold fade out

**Recommended Settings**:
- **Overview**: 0.1 (show all)
- **Focused**: 0.3 (moderate connections)
- **Core**: 0.5+ (strong connections only)

### Saved Filters

**Purpose**: Quick access to common filter sets

**Usage**:
1. Configure desired filters
2. Click "Save Filter" button
3. Name filter set
4. Access via "Filters" dropdown

**Default Saved Filters**:
- **Overview**: All nodes, depth 2
- **Concepts Only**: Concepts + strong edges
- **Document Focus**: Documents + chunks
- **Recent Activity**: Last 7 days

---

## Tips and Tricks

### Performance Optimization

#### Large Graphs
- **Use Canvas Rendering**: Settings → Renderer → Canvas
- **Limit Depth**: Start with 2 hops, expand as needed
- **Filter Aggressively**: Hide unnecessary node types
- **Progressive Loading**: Use expand on-demand

#### Smooth Interactions
- **Disable Animations**: Settings → Animations → Off (for 1000+ nodes)
- **Lower Quality**: Settings → Quality → Low (faster rendering)
- **Pause Simulation**: Click "Pause" when exploring static view

### Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Space` | Pause/resume simulation |
| `R` | Reset view to default |
| `F` | Focus on selected node |
| `E` | Expand selected node |
| `Ctrl/Cmd + K` | Open search |
| `Ctrl/Cmd + F` | Quick filter |
| `Esc` | Clear selection |
| `Shift + Click` | Path finding mode |
| `+` / `-` | Zoom in/out |
| `Arrow keys` | Pan view |
| `1-4` | Toggle node type visibility |
| `Ctrl/Cmd + Z` | Undo last action |

### Visual Customization

#### Node Appearance
1. Settings → Nodes
2. Customize:
   - Size scaling
   - Color scheme
   - Label visibility
   - Icon display

#### Edge Appearance
1. Settings → Edges
2. Customize:
   - Thickness
   - Curve style
   - Arrow size
   - Color gradient

#### Layout Algorithm
1. Settings → Layout
2. Choose:
   - **Force-Directed**: Organic, natural
   - **Hierarchical**: Tree-like, top-down
   - **Circular**: Ring layout
   - **Grid**: Organized rows/columns

### Export Options

#### Visual Export
- **PNG**: Settings → Export → PNG (current view)
- **SVG**: Settings → Export → SVG (vector, scalable)
- **PDF**: Settings → Export → PDF (print-ready)

#### Data Export
- **JSON**: Full graph data structure
- **CSV**: Nodes and edges as spreadsheets
- **GraphML**: Standard graph format
- **Cypher**: Neo4j import statements

### Sharing Views

#### Share Current View
1. Configure desired view
2. Click "Share" button
3. Choose:
   - **Link**: URL with view state
   - **Embed**: iframe code for websites
   - **Screenshot**: Auto-captures current view

#### Collaborative Features
- **Annotations**: Add notes to nodes
- **Highlights**: Mark important nodes
- **Collections**: Save node sets
- **Comments**: Discuss with team

---

## Common Use Cases

### 1. Exploring Document Connections

**Goal**: Understand how documents relate

**Steps**:
1. Start with document node
2. Expand 2 hops
3. Filter to show documents + concepts
4. Look for concept bridges
5. Follow strong connections

### 2. Finding Related Content

**Goal**: Discover similar documents

**Steps**:
1. Select source document
2. Click "Find Similar"
3. Algorithm finds shared concepts
4. Results ranked by similarity score

### 3. Concept Analysis

**Goal**: Deep-dive into specific concept

**Steps**:
1. Search for concept
2. Focus on concept node
3. Expand all connections
4. Group by relationship type
5. Analyze occurrence patterns

### 4. Knowledge Gaps

**Goal**: Identify missing connections

**Steps**:
1. Load full graph (depth 3-4)
2. Run community detection
3. Look for isolated clusters
4. Check low-connectivity nodes
5. Identify bridging opportunities

### 5. Content Quality Review

**Goal**: Assess content coverage

**Steps**:
1. Load document graph
2. Check chunk distribution
3. Verify concept extraction
4. Look for orphaned nodes
5. Validate relationships

---

## Troubleshooting

### Graph Not Loading
- **Check**: Backend API is running (port 8000)
- **Check**: Neo4j is running (port 7687)
- **Check**: Browser console for errors
- **Try**: Refresh page or clear cache

### Slow Performance
- **Reduce**: Depth to 1-2 hops
- **Filter**: Hide unused node types
- **Limit**: Max nodes to 100-200
- **Switch**: To canvas renderer
- **Disable**: Animations

### Nodes Overlapping
- **Adjust**: Force simulation strength
- **Increase**: Node spacing
- **Try**: Different layout algorithm
- **Pin**: Key nodes manually

### Missing Connections
- **Check**: Connection weight filter
- **Verify**: Relationship type filters
- **Confirm**: Depth setting is adequate
- **Check**: Neo4j data completeness

---

## Next Steps

- **API details**: See [API Reference](./02-api-reference.md)
- **Customization**: See [Developer Guide](./04-developer-guide.md)
- **Performance**: See [Performance Guide](./05-performance.md)
- **Integration**: See [Integration Guide](./06-integration.md)
