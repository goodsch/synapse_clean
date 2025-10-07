# Pathway Visualization Architecture (SYNAP-56)

**Version**: 1.0.0
**Date**: 2025-09-30
**Status**: Design Phase
**Architect**: System Architect Agent

---

## Executive Summary

This document defines the complete architecture for the Neural Pathway Visualization system in NeuroGarden. The system will provide real-time, interactive visualization of neural pathways extracted from documents, enabling users to explore concept relationships, pathway strengths, and knowledge graph structures.

---

## 1. System Context

### 1.1 Integration Points

```
┌─────────────────────────────────────────────────────────────┐
│                     NeuroGarden Reader                       │
│  ┌───────────────────────────────────────────────────────┐  │
│  │         ReaderView (Main Container)                   │  │
│  │  ┌─────────────┐  ┌──────────────────────────────┐   │  │
│  │  │   Reader    │  │  Neural Metadata Sidebar     │   │  │
│  │  │   Content   │  │  ┌────────────────────────┐  │   │  │
│  │  │             │  │  │ Pathway Visualization  │  │   │  │
│  │  │             │  │  │  (NEW COMPONENT)       │  │   │  │
│  │  │             │  │  └────────────────────────┘  │   │  │
│  │  └─────────────┘  └──────────────────────────────┘   │  │
│  └───────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
                    ┌──────────────────┐
                    │  Pinia Store     │
                    │  (Vuex Pattern)  │
                    └──────────────────┘
                              │
                              ▼
                    ┌──────────────────┐
                    │   API Client     │
                    │   (Axios)        │
                    └──────────────────┘
                              │
            ┌─────────────────┼─────────────────┐
            ▼                 ▼                 ▼
    ┌──────────────┐  ┌──────────────┐  ┌──────────────┐
    │  Cortex API  │  │  Neural API  │  │  WebSocket   │
    │  (Port 8000) │  │  (Port 8001) │  │  (Port 8080) │
    └──────────────┘  └──────────────┘  └──────────────┘
            │                 │                 │
            └─────────────────┼─────────────────┘
                              ▼
            ┌─────────────────────────────────────┐
            │      Backend Data Sources           │
            │  ┌───────────┬──────────┬────────┐ │
            │  │ Neo4j     │ Qdrant   │ Redis  │ │
            │  │ (Graph)   │ (Vector) │ (Cache)│ │
            │  └───────────┴──────────┴────────┘ │
            └─────────────────────────────────────┘
```

### 1.2 Architectural Constraints

1. **Framework**: Vue 3 with Composition API (aligns with existing NeuroGarden)
2. **State Management**: Pinia (already in use)
3. **Component Library**: Custom components (no heavy graph library dependencies initially)
4. **Performance Target**: Render 100+ nodes at 60fps
5. **Accessibility**: WCAG 2.1 AA compliance
6. **Responsive**: Desktop (1920x1080) down to tablet (768x1024)

---

## 2. Component Architecture

### 2.1 Component Hierarchy

```
PathwayVisualization.vue (Container)
├── PathwayCanvas.vue (D3/Canvas Rendering)
│   ├── PathwayNode.vue (Individual concept nodes)
│   ├── PathwayEdge.vue (Relationship edges)
│   └── PathwayLabel.vue (Node labels)
├── PathwayControls.vue (Zoom, Pan, Filter)
│   ├── ZoomControls.vue
│   ├── FilterPanel.vue
│   └── LayoutSelector.vue
├── PathwayLegend.vue (Relationship types, colors)
├── PathwayDetails.vue (Selected node/edge info)
└── PathwayMinimap.vue (Navigation overview)
```

### 2.2 Component Specifications

#### 2.2.1 PathwayVisualization.vue (Container)

**Responsibilities**:
- Orchestrate child components
- Manage viewport state (zoom, pan, center)
- Handle keyboard navigation
- Coordinate data fetching
- Manage selection state

**Props**:
```typescript
interface Props {
  contentId: string;           // Current document ID
  width?: number;              // Canvas width (default: 100%)
  height?: number;             // Canvas height (default: 400px)
  initialLayout?: LayoutType;  // 'force' | 'hierarchical' | 'radial'
  autoRefresh?: boolean;       // Poll for updates (default: false)
  theme?: 'light' | 'dark';    // Match reader theme
}
```

**Emits**:
```typescript
interface Emits {
  'node-select': (nodeId: string) => void;
  'edge-select': (edgeId: string) => void;
  'node-hover': (nodeId: string | null) => void;
  'layout-change': (layout: LayoutType) => void;
}
```

**State**:
```typescript
interface State {
  viewport: {
    zoom: number;      // 0.1 - 2.0
    offsetX: number;   // Pan X
    offsetY: number;   // Pan Y
    center: { x: number; y: number };
  };
  selection: {
    nodeId: string | null;
    edgeId: string | null;
  };
  layout: LayoutType;
  filters: PathwayFilter;
}
```

#### 2.2.2 PathwayCanvas.vue (Rendering Engine)

**Rendering Strategy**:
- **Canvas API** for performance (100+ nodes)
- **SVG overlay** for interactivity (hover, click detection)
- **D3.js** for layout algorithms (force-directed, hierarchical)

**Performance Optimizations**:
1. **Virtualization**: Only render visible nodes/edges
2. **LOD (Level of Detail)**: Simplify distant nodes
3. **Throttling**: Debounce pan/zoom events (16ms)
4. **Web Workers**: Offload layout calculations
5. **RequestAnimationFrame**: Smooth animations

**Canvas Layers**:
```
Layer 4: Labels (text, always on top)
Layer 3: Nodes (circles, colored by type)
Layer 2: Edges (lines, styled by relationship)
Layer 1: Grid (optional, performance toggle)
Layer 0: Background
```

#### 2.2.3 PathwayControls.vue

**Features**:
- Zoom: +/- buttons, slider, mousewheel, pinch
- Pan: Drag canvas, arrow keys
- Reset: Center and fit to viewport
- Layout: Force, Hierarchical, Radial, Circular
- Filters: Relationship type, node type, strength threshold

**Keyboard Shortcuts**:
```
Space + Drag: Pan canvas
+/- or Ctrl+Wheel: Zoom
R: Reset view
F: Fit to screen
1-4: Switch layouts
Arrows: Pan (with Shift for faster)
Escape: Clear selection
```

#### 2.2.4 PathwayDetails.vue

**Purpose**: Display detailed info for selected node/edge

**Node Details**:
- Concept name and type
- Pathway strength (0.0 - 1.0)
- Connections count (in/out)
- Related documents
- Decay status
- Action: "Focus in Reader", "Explore Connections"

**Edge Details**:
- Relationship type
- Strength/confidence
- Source → Target concepts
- Supporting passages (if available)

#### 2.2.5 PathwayMinimap.vue

**Purpose**: Overview navigation for large graphs

**Design**:
- Fixed size (200x150px) in bottom-right
- Low-detail rendering (simple shapes)
- Viewport rectangle overlay (draggable)
- Toggle show/hide

---

## 3. Data Flow Architecture

### 3.1 Data Flow Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                    Component Layer                           │
│  PathwayVisualization.vue                                    │
│         │                                                     │
│         ├─ onMounted() ──────┐                               │
│         ├─ watch(contentId) ──┤                              │
│         └─ refreshPathways() ─┘                              │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                     Store Layer (Pinia)                      │
│  usePathwayStore()                                           │
│    ├─ fetchPathways(contentId)                               │
│    ├─ filterPathways(filters)                                │
│    ├─ selectNode(nodeId)                                     │
│    └─ updateLayout(layout)                                   │
└─────────────────────────────────────────────────────────────┘
                              │
                    ┌─────────┴─────────┐
                    ▼                   ▼
┌────────────────────────────┐  ┌────────────────────────────┐
│     API Layer (REST)       │  │  WebSocket Layer (Live)    │
│  GET /pathways/:contentId  │  │  ws://localhost:8080       │
│  GET /pathways/graph       │  │  event: pathway_updated    │
│  POST /pathways/filter     │  │  event: decay_changed      │
└────────────────────────────┘  └────────────────────────────┘
                    │                   │
                    └─────────┬─────────┘
                              ▼
┌─────────────────────────────────────────────────────────────┐
│              Backend Services                                │
│  Neural API (Python FastAPI)                                 │
│    ├─ Pathway extraction                                     │
│    ├─ Graph queries (Neo4j)                                  │
│    ├─ Vector search (Qdrant)                                 │
│    └─ Cache layer (Redis)                                    │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                   Data Storage                               │
│  ┌──────────────┬─────────────────┬──────────────────────┐  │
│  │ Neo4j        │ PostgreSQL      │ Qdrant               │  │
│  │ (Pathways)   │ (Metadata)      │ (Semantic Search)    │  │
│  │              │                 │                      │  │
│  │ MATCH (c)    │ SELECT * FROM   │ search(query_vector) │  │
│  │ -[r]->()     │ concepts        │                      │  │
│  └──────────────┴─────────────────┴──────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

### 3.2 API Contract Specification

#### 3.2.1 GET /api/pathways/:contentId

**Purpose**: Fetch all pathways for a document

**Request**:
```http
GET /api/pathways/abc-123-def
```

**Response** (200 OK):
```json
{
  "contentId": "abc-123-def",
  "pathways": {
    "nodes": [
      {
        "id": "concept-1",
        "label": "Neural Networks",
        "type": "concept",
        "strength": 0.92,
        "connections": 15,
        "decayStatus": {
          "strength": 0.92,
          "lastAccess": "2025-09-29T10:30:00Z",
          "halfLife": 30
        },
        "metadata": {
          "occurrences": 47,
          "firstSeen": "2025-09-20T14:00:00Z"
        }
      }
    ],
    "edges": [
      {
        "id": "edge-1",
        "source": "concept-1",
        "target": "concept-2",
        "type": "ENABLES",
        "strength": 0.85,
        "confidence": 0.78,
        "metadata": {
          "passages": ["passage-id-1", "passage-id-2"]
        }
      }
    ]
  },
  "stats": {
    "totalNodes": 45,
    "totalEdges": 123,
    "relationshipTypes": {
      "ENABLES": 23,
      "REQUIRES": 18,
      "CONTRADICTS": 5,
      "SUPPORTS": 42,
      "IMPLIES": 15,
      "EXEMPLIFIES": 8,
      "RELATES_TO": 12
    }
  },
  "generatedAt": "2025-09-30T00:00:00Z"
}
```

**Error Responses**:
- 404: Content not found
- 422: Content not yet processed
- 500: Server error

#### 3.2.2 POST /api/pathways/filter

**Purpose**: Filter pathways by criteria

**Request**:
```json
{
  "contentId": "abc-123-def",
  "filters": {
    "relationshipTypes": ["ENABLES", "REQUIRES"],
    "minStrength": 0.5,
    "nodeTypes": ["concept"],
    "maxDepth": 3,
    "centerNode": "concept-1"
  }
}
```

**Response** (200 OK):
```json
{
  "filtered": {
    "nodes": [...],
    "edges": [...]
  },
  "appliedFilters": { ... },
  "resultCount": {
    "nodes": 15,
    "edges": 32
  }
}
```

#### 3.2.3 WebSocket Events

**Event: `pathway_updated`**
```json
{
  "event": "pathway_updated",
  "contentId": "abc-123-def",
  "changes": {
    "added": {
      "nodes": [...],
      "edges": [...]
    },
    "updated": {
      "nodes": [{"id": "concept-1", "strength": 0.95}],
      "edges": []
    },
    "removed": {
      "nodeIds": [],
      "edgeIds": []
    }
  },
  "timestamp": "2025-09-30T00:05:00Z"
}
```

**Event: `decay_updated`**
```json
{
  "event": "decay_updated",
  "affectedNodes": [
    {
      "id": "concept-1",
      "decayStatus": {
        "strength": 0.88,
        "lastAccess": "2025-09-30T00:05:00Z"
      }
    }
  ]
}
```

---

## 4. State Management (Pinia Store)

### 4.1 Store Structure

**File**: `src/neurogarden/src/stores/pathway.js`

```javascript
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import apiClient from '../services/api.js'

export const usePathwayStore = defineStore('pathway', () => {
  // ==================== State ====================
  const pathways = ref({
    nodes: [],
    edges: [],
    stats: null
  })

  const currentContentId = ref(null)
  const loading = ref(false)
  const error = ref(null)

  const filters = ref({
    relationshipTypes: [],
    minStrength: 0.3,
    nodeTypes: [],
    maxDepth: null,
    centerNode: null
  })

  const selection = ref({
    nodeId: null,
    edgeId: null
  })

  const layout = ref('force') // 'force' | 'hierarchical' | 'radial' | 'circular'

  const viewport = ref({
    zoom: 1.0,
    offsetX: 0,
    offsetY: 0,
    center: { x: 0, y: 0 }
  })

  // ==================== Getters ====================
  const filteredNodes = computed(() => {
    let nodes = pathways.value.nodes

    if (filters.value.nodeTypes.length > 0) {
      nodes = nodes.filter(n => filters.value.nodeTypes.includes(n.type))
    }

    if (filters.value.minStrength > 0) {
      nodes = nodes.filter(n => n.strength >= filters.value.minStrength)
    }

    return nodes
  })

  const filteredEdges = computed(() => {
    let edges = pathways.value.edges

    if (filters.value.relationshipTypes.length > 0) {
      edges = edges.filter(e => filters.value.relationshipTypes.includes(e.type))
    }

    if (filters.value.minStrength > 0) {
      edges = edges.filter(e => e.strength >= filters.value.minStrength)
    }

    // Only include edges where both nodes are in filtered nodes
    const nodeIds = new Set(filteredNodes.value.map(n => n.id))
    edges = edges.filter(e => nodeIds.has(e.source) && nodeIds.has(e.target))

    return edges
  })

  const selectedNode = computed(() => {
    if (!selection.value.nodeId) return null
    return pathways.value.nodes.find(n => n.id === selection.value.nodeId)
  })

  const selectedEdge = computed(() => {
    if (!selection.value.edgeId) return null
    return pathways.value.edges.find(e => e.id === selection.value.edgeId)
  })

  const nodeById = computed(() => (id) => {
    return pathways.value.nodes.find(n => n.id === id)
  })

  // ==================== Actions ====================
  async function fetchPathways(contentId) {
    loading.value = true
    error.value = null
    currentContentId.value = contentId

    try {
      const response = await apiClient.getPathways(contentId)
      pathways.value = response.data.pathways
      return response.data
    } catch (err) {
      error.value = err.response?.data?.message || 'Failed to fetch pathways'
      throw err
    } finally {
      loading.value = false
    }
  }

  async function applyFilters(newFilters) {
    filters.value = { ...filters.value, ...newFilters }

    // If backend filtering is needed
    if (newFilters.maxDepth || newFilters.centerNode) {
      loading.value = true
      try {
        const response = await apiClient.filterPathways({
          contentId: currentContentId.value,
          filters: filters.value
        })
        pathways.value = response.data.filtered
      } catch (err) {
        error.value = err.response?.data?.message || 'Failed to apply filters'
        throw err
      } finally {
        loading.value = false
      }
    }
    // Otherwise, client-side filtering via computed properties
  }

  function selectNode(nodeId) {
    selection.value.nodeId = nodeId
    selection.value.edgeId = null
  }

  function selectEdge(edgeId) {
    selection.value.edgeId = edgeId
    selection.value.nodeId = null
  }

  function clearSelection() {
    selection.value.nodeId = null
    selection.value.edgeId = null
  }

  function setLayout(layoutType) {
    layout.value = layoutType
  }

  function updateViewport(updates) {
    viewport.value = { ...viewport.value, ...updates }
  }

  function resetViewport() {
    viewport.value = {
      zoom: 1.0,
      offsetX: 0,
      offsetY: 0,
      center: { x: 0, y: 0 }
    }
  }

  function updateNodeDecay(nodeId, decayStatus) {
    const node = pathways.value.nodes.find(n => n.id === nodeId)
    if (node) {
      node.decayStatus = decayStatus
    }
  }

  function clearPathways() {
    pathways.value = { nodes: [], edges: [], stats: null }
    currentContentId.value = null
  }

  // ==================== Return ====================
  return {
    // State
    pathways,
    currentContentId,
    loading,
    error,
    filters,
    selection,
    layout,
    viewport,

    // Getters
    filteredNodes,
    filteredEdges,
    selectedNode,
    selectedEdge,
    nodeById,

    // Actions
    fetchPathways,
    applyFilters,
    selectNode,
    selectEdge,
    clearSelection,
    setLayout,
    updateViewport,
    resetViewport,
    updateNodeDecay,
    clearPathways
  }
})
```

---

## 5. Integration with Existing Components

### 5.1 ReaderView.vue Integration

**Location**: Insert PathwayVisualization into sidebar after Neural Metadata

```vue
<!-- src/neurogarden/src/components/Reader/ReaderView.vue -->
<template>
  <div class="reader-container">
    <!-- ... existing reader content ... -->

    <aside v-if="showSidebar" class="sidebar">
      <!-- Existing Neural Metadata -->
      <section aria-labelledby="pathways-heading">
        <h3 id="pathways-heading">Neural Pathways</h3>
        <div class="text-2xl">{{ currentContent.neural_result.pathways || 0 }}</div>
      </section>

      <!-- NEW: Pathway Visualization -->
      <section aria-labelledby="pathway-viz-heading" class="mt-6">
        <h3 id="pathway-viz-heading">Pathway Graph</h3>
        <PathwayVisualization
          v-if="currentContent"
          :content-id="currentContent.id"
          :height="400"
          :theme="theme"
          @node-select="handleNodeSelect"
        />
      </section>

      <!-- Existing sections ... -->
    </aside>
  </div>
</template>

<script setup>
import PathwayVisualization from './PathwayVisualization.vue'

function handleNodeSelect(nodeId) {
  // Future: Highlight concept in reader text
  console.log('Selected node:', nodeId)
}
</script>
```

### 5.2 API Client Extensions

**File**: `src/neurogarden/src/services/api.js`

```javascript
// Add new methods to existing ApiClient class

async getPathways(contentId) {
  return this.client.get(`/pathways/${contentId}`)
}

async filterPathways(filters) {
  return this.client.post('/pathways/filter', filters)
}

async getPathwayNode(nodeId) {
  return this.client.get(`/pathways/nodes/${nodeId}`)
}

async getPathwayEdge(edgeId) {
  return this.client.get(`/pathways/edges/${edgeId}`)
}

async getConceptPassages(conceptId, contentId) {
  return this.client.get(`/pathways/concepts/${conceptId}/passages`, {
    params: { contentId }
  })
}
```

### 5.3 WebSocket Integration

**File**: `src/neurogarden/src/composables/usePathwayWebSocket.js`

```javascript
import { ref, onMounted, onUnmounted } from 'vue'
import { usePathwayStore } from '../stores/pathway.js'
import io from 'socket.io-client'

export function usePathwayWebSocket() {
  const pathwayStore = usePathwayStore()
  const socket = ref(null)
  const connected = ref(false)

  function connect() {
    const baseURL = import.meta.env.VITE_WEBSOCKET_URL || 'ws://localhost:8080'
    socket.value = io(baseURL, {
      transports: ['websocket'],
      autoConnect: true
    })

    socket.value.on('connect', () => {
      connected.value = true
      console.log('[PathwayWebSocket] Connected')
    })

    socket.value.on('disconnect', () => {
      connected.value = false
      console.log('[PathwayWebSocket] Disconnected')
    })

    socket.value.on('pathway_updated', (data) => {
      console.log('[PathwayWebSocket] Pathway updated:', data)
      // Refresh pathways
      if (data.contentId === pathwayStore.currentContentId) {
        pathwayStore.fetchPathways(data.contentId)
      }
    })

    socket.value.on('decay_updated', (data) => {
      console.log('[PathwayWebSocket] Decay updated:', data)
      // Update node decay status
      data.affectedNodes.forEach(node => {
        pathwayStore.updateNodeDecay(node.id, node.decayStatus)
      })
    })
  }

  function disconnect() {
    if (socket.value) {
      socket.value.disconnect()
      socket.value = null
    }
  }

  onMounted(() => {
    connect()
  })

  onUnmounted(() => {
    disconnect()
  })

  return {
    socket,
    connected,
    connect,
    disconnect
  }
}
```

---

## 6. Performance Optimization Strategy

### 6.1 Rendering Performance

| Optimization | Technique | Impact |
|--------------|-----------|--------|
| **Virtualization** | Only render nodes in viewport + margin | 70% reduction in render time for large graphs |
| **LOD (Level of Detail)** | Simplify distant nodes (no labels, smaller) | 40% FPS improvement when zoomed out |
| **Canvas Pooling** | Reuse canvas layers, avoid recreation | 30% memory reduction |
| **Throttling** | Debounce pan/zoom (16ms = 60fps) | Smooth interactions |
| **Web Workers** | Offload layout calculations | Prevent UI blocking |
| **RAF (RequestAnimationFrame)** | Batch canvas updates | 60fps target |

### 6.2 Data Fetching Performance

```javascript
// Implement caching in Pinia store
const pathwayCache = ref(new Map())

async function fetchPathways(contentId) {
  // Check cache first (5 minute TTL)
  const cached = pathwayCache.value.get(contentId)
  if (cached && Date.now() - cached.timestamp < 300000) {
    pathways.value = cached.data
    return cached.data
  }

  // Fetch from API
  const response = await apiClient.getPathways(contentId)

  // Cache result
  pathwayCache.value.set(contentId, {
    data: response.data.pathways,
    timestamp: Date.now()
  })

  pathways.value = response.data.pathways
  return response.data
}
```

### 6.3 Memory Management

1. **Cleanup on unmount**: Clear large data structures
2. **Limit cache size**: Max 10 cached pathway graphs
3. **Debounce expensive operations**: Layout recalculation
4. **Use Object.freeze()**: Immutable data for better GC

---

## 7. Accessibility Strategy

### 7.1 WCAG 2.1 AA Compliance

| Requirement | Implementation |
|-------------|----------------|
| **Keyboard Navigation** | Arrow keys, Tab, Space, Escape, +/- |
| **Focus Indicators** | 2px solid outline on focused elements |
| **Screen Reader Support** | ARIA labels, roles, live regions |
| **Color Contrast** | 4.5:1 minimum (text), 3:1 (UI elements) |
| **Text Alternatives** | Alt text for all visual elements |
| **Zoom Support** | 200% zoom without horizontal scroll |

### 7.2 Keyboard Navigation Map

```
Tab: Focus next interactive element
Shift+Tab: Focus previous element
Enter/Space: Select focused node/edge
Escape: Clear selection, close details
Arrow Keys: Pan canvas (50px per press)
Shift+Arrows: Pan faster (200px per press)
+/-: Zoom in/out (10% per press)
Ctrl/Cmd+Wheel: Zoom
R: Reset viewport
F: Fit to screen
1-4: Switch layouts (1=force, 2=hierarchical, 3=radial, 4=circular)
```

### 7.3 Screen Reader Announcements

```vue
<div
  ref="announcer"
  class="sr-only"
  role="status"
  aria-live="polite"
  aria-atomic="true"
></div>

<script>
function announce(message) {
  if (announcer.value) {
    announcer.value.textContent = ''
    void announcer.value.offsetHeight // Force reflow
    announcer.value.textContent = message
  }
}

// Usage examples:
announce('Graph loaded with 45 nodes and 123 connections')
announce('Selected node: Neural Networks, 15 connections')
announce('Zoomed to 150%')
</script>
```

---

## 8. Responsive Design Strategy

### 8.1 Breakpoints

```css
/* Desktop: 1920x1080 (full featured) */
@media (min-width: 1280px) {
  .pathway-visualization {
    height: 600px;
  }
  .pathway-controls {
    display: flex; /* All controls visible */
  }
}

/* Laptop: 1366x768 (compact) */
@media (min-width: 1024px) and (max-width: 1279px) {
  .pathway-visualization {
    height: 400px;
  }
  .pathway-minimap {
    display: none; /* Hide minimap to save space */
  }
}

/* Tablet: 768x1024 (simplified) */
@media (min-width: 768px) and (max-width: 1023px) {
  .pathway-visualization {
    height: 300px;
  }
  .pathway-controls {
    display: grid;
    grid-template-columns: 1fr 1fr; /* 2 column layout */
  }
  .pathway-details {
    position: absolute; /* Overlay on canvas */
    bottom: 0;
    left: 0;
    right: 0;
  }
}

/* Mobile: <768px (not supported initially) */
@media (max-width: 767px) {
  .pathway-visualization {
    display: none; /* Hide or show message: "View on larger screen" */
  }
}
```

---

## 9. Testing Strategy

### 9.1 Unit Tests (Vitest)

```javascript
// tests/unit/stores/pathway.spec.js
import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { usePathwayStore } from '@/stores/pathway'

describe('Pathway Store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('filters nodes by strength', () => {
    const store = usePathwayStore()
    store.pathways = {
      nodes: [
        { id: '1', strength: 0.8 },
        { id: '2', strength: 0.5 },
        { id: '3', strength: 0.2 }
      ],
      edges: []
    }
    store.filters.minStrength = 0.6

    expect(store.filteredNodes).toHaveLength(1)
    expect(store.filteredNodes[0].id).toBe('1')
  })

  it('filters edges by relationship type', () => {
    const store = usePathwayStore()
    store.pathways = {
      nodes: [{ id: '1' }, { id: '2' }],
      edges: [
        { id: 'e1', type: 'ENABLES', source: '1', target: '2' },
        { id: 'e2', type: 'REQUIRES', source: '2', target: '1' }
      ]
    }
    store.filters.relationshipTypes = ['ENABLES']

    expect(store.filteredEdges).toHaveLength(1)
    expect(store.filteredEdges[0].type).toBe('ENABLES')
  })
})
```

### 9.2 Integration Tests (Playwright)

```javascript
// tests/e2e/pathway-visualization.spec.js
import { test, expect } from '@playwright/test'

test.describe('Pathway Visualization', () => {
  test('loads pathways for document', async ({ page }) => {
    await page.goto('/reader/abc-123-def')

    // Wait for pathways to load
    await page.waitForSelector('.pathway-visualization')

    // Check canvas is rendered
    const canvas = await page.locator('canvas.pathway-canvas')
    expect(await canvas.isVisible()).toBe(true)

    // Check stats are displayed
    const stats = await page.textContent('.pathway-stats')
    expect(stats).toContain('45 nodes')
  })

  test('selects node on click', async ({ page }) => {
    await page.goto('/reader/abc-123-def')
    await page.waitForSelector('.pathway-visualization')

    // Click on a node (simulate via canvas coordinates)
    await page.click('canvas.pathway-canvas', { position: { x: 400, y: 300 } })

    // Check details panel appears
    const details = await page.locator('.pathway-details')
    expect(await details.isVisible()).toBe(true)
    expect(await details.textContent()).toContain('Neural Networks')
  })

  test('zooms with mouse wheel', async ({ page }) => {
    await page.goto('/reader/abc-123-def')
    await page.waitForSelector('.pathway-visualization')

    // Get initial zoom
    const initialZoom = await page.evaluate(() => {
      return document.querySelector('.pathway-canvas').__zoom
    })

    // Wheel zoom in
    await page.mouse.wheel(0, -100)

    // Check zoom increased
    const newZoom = await page.evaluate(() => {
      return document.querySelector('.pathway-canvas').__zoom
    })
    expect(newZoom).toBeGreaterThan(initialZoom)
  })
})
```

### 9.3 Performance Tests

```javascript
// tests/performance/pathway-rendering.bench.js
import { bench, describe } from 'vitest'
import { layoutForceDirected } from '@/utils/pathwayLayouts'

describe('Pathway Layout Performance', () => {
  const smallGraph = {
    nodes: Array.from({ length: 20 }, (_, i) => ({ id: `node-${i}` })),
    edges: Array.from({ length: 40 }, (_, i) => ({
      id: `edge-${i}`,
      source: `node-${i % 20}`,
      target: `node-${(i + 5) % 20}`
    }))
  }

  const largeGraph = {
    nodes: Array.from({ length: 200 }, (_, i) => ({ id: `node-${i}` })),
    edges: Array.from({ length: 400 }, (_, i) => ({
      id: `edge-${i}`,
      source: `node-${i % 200}`,
      target: `node-${(i + 25) % 200}`
    }))
  }

  bench('Layout 20 nodes (force-directed)', () => {
    layoutForceDirected(smallGraph)
  })

  bench('Layout 200 nodes (force-directed)', () => {
    layoutForceDirected(largeGraph)
  })
})
```

---

## 10. Deployment Considerations

### 10.1 Build Configuration

```javascript
// vite.config.ts
export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          // Split pathway visualization into separate chunk
          'pathway-viz': [
            './src/components/PathwayVisualization.vue',
            './src/components/PathwayCanvas.vue',
            './src/stores/pathway.js'
          ],
          'd3': ['d3-force', 'd3-hierarchy', 'd3-scale']
        }
      }
    }
  },
  optimizeDeps: {
    include: ['d3-force', 'd3-hierarchy']
  }
})
```

### 10.2 Environment Variables

```bash
# .env.production
VITE_API_BASE_URL=https://api.synapse.example.com
VITE_WEBSOCKET_URL=wss://api.synapse.example.com
VITE_PATHWAY_CACHE_TTL=300000  # 5 minutes
VITE_PATHWAY_MAX_NODES=500     # Max nodes to render
```

---

## 11. Future Enhancements

### Phase 2 (Post-MVP)
1. **3D Visualization**: Use Three.js for 3D graph rendering
2. **Time-based Replay**: Animate pathway evolution over time
3. **Collaborative Annotations**: Multi-user pathway comments
4. **Export Options**: PNG, SVG, JSON export
5. **Advanced Filters**: Boolean logic, saved filter presets
6. **Minimap Navigation**: Click to focus on graph areas
7. **Node Grouping**: Cluster related concepts
8. **Path Highlighting**: Show shortest paths between concepts

### Phase 3 (Advanced)
1. **AR/VR Mode**: Immersive pathway exploration
2. **AI-Powered Suggestions**: Recommend unexplored pathways
3. **Cross-Document Pathways**: Link pathways across multiple documents
4. **Decay Visualization**: Animate concept decay over time
5. **Heatmap Overlay**: Show usage patterns and hot zones

---

## 12. Risk Assessment

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| **Performance degradation (200+ nodes)** | Medium | High | Implement virtualization, LOD, Web Workers |
| **Browser compatibility (Canvas API)** | Low | Medium | Provide SVG fallback for older browsers |
| **API latency (slow pathway fetch)** | Medium | Medium | Implement loading states, caching, WebSocket updates |
| **Complex state management** | Medium | High | Comprehensive Pinia store tests, state debugging tools |
| **Accessibility compliance** | Low | High | Follow WCAG 2.1 AA, keyboard navigation, ARIA labels |
| **Responsive design challenges** | Medium | Medium | Mobile-first approach, progressive enhancement |

---

## 13. Success Metrics

### Performance KPIs
- **Initial render**: <500ms for 100 nodes
- **Zoom/pan responsiveness**: 60fps sustained
- **API response time**: <200ms (p95)
- **Memory usage**: <150MB for 200 nodes

### User Experience KPIs
- **Time to first interaction**: <1s after component mount
- **Accessibility score**: 100% WCAG 2.1 AA compliance
- **Error rate**: <1% for API calls
- **User satisfaction**: >4.5/5 (post-MVP feedback)

---

## Appendix A: Technology Stack

| Layer | Technology | Version | Purpose |
|-------|------------|---------|---------|
| **Framework** | Vue 3 | 3.3+ | Component framework |
| **State Management** | Pinia | 2.1+ | Global state |
| **HTTP Client** | Axios | 1.4+ | API requests |
| **WebSocket** | Socket.io-client | 4.5+ | Real-time updates |
| **Graph Rendering** | D3.js (force, hierarchy) | 7.8+ | Layout algorithms |
| **Canvas Rendering** | Native Canvas API | - | High-performance rendering |
| **Build Tool** | Vite | 4.4+ | Fast builds |
| **Testing** | Vitest + Playwright | Latest | Unit + E2E tests |
| **TypeScript** | TypeScript | 5.0+ | Type safety (optional) |

---

## Appendix B: File Structure

```
src/neurogarden/
├── src/
│   ├── components/
│   │   └── Reader/
│   │       ├── PathwayVisualization.vue       (NEW)
│   │       ├── PathwayCanvas.vue              (NEW)
│   │       ├── PathwayControls.vue            (NEW)
│   │       ├── PathwayLegend.vue              (NEW)
│   │       ├── PathwayDetails.vue             (NEW)
│   │       ├── PathwayMinimap.vue             (NEW)
│   │       ├── PathwayNode.vue                (NEW)
│   │       ├── PathwayEdge.vue                (NEW)
│   │       ├── ReaderView.vue                 (MODIFIED)
│   │       └── ReaderHeader.vue               (EXISTING)
│   ├── stores/
│   │   ├── pathway.js                         (NEW)
│   │   └── content.js                         (EXISTING)
│   ├── services/
│   │   └── api.js                             (MODIFIED - add pathway endpoints)
│   ├── composables/
│   │   ├── usePathwayWebSocket.js             (NEW)
│   │   └── usePathwayLayout.js                (NEW)
│   └── utils/
│       ├── pathwayLayouts.js                  (NEW - D3 layouts)
│       ├── pathwayFilters.js                  (NEW)
│       └── pathwayCanvas.js                   (NEW - Canvas helpers)
├── tests/
│   ├── unit/
│   │   └── stores/
│   │       └── pathway.spec.js                (NEW)
│   ├── e2e/
│   │   └── pathway-visualization.spec.js      (NEW)
│   └── performance/
│       └── pathway-rendering.bench.js         (NEW)
└── docs/
    └── architecture/
        └── pathway-visualization-architecture.md  (THIS FILE)
```

---

## Document Control

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0.0 | 2025-09-30 | System Architect | Initial architecture design |

---

**Next Steps**:
1. Research Specialist: Evaluate D3.js alternatives (vis.js, cytoscape.js)
2. Frontend Developer: Implement PathwayVisualization.vue MVP
3. Backend Developer: Implement `/api/pathways` endpoints
4. QA Engineer: Create test plan and E2E scenarios
