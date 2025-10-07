# SYNAP-58: Knowledge Graph Explorer - Component Specifications

**Date**: 2025-09-30
**Architect**: System Architect Agent
**Status**: Design Phase
**Version**: 1.0.0
**Parent**: SYNAP-58 Research Findings

---

## 1. Architecture Overview

### 1.1 Component Hierarchy

```
KnowledgeGraphExplorer.vue (Container)
├── KnowledgeGraphHeader.vue (Header with stats and actions)
├── KnowledgeGraphControls.vue (Left sidebar - filters, search, layouts)
├── KnowledgeGraphRenderer.vue (Center - Cytoscape.js canvas)
└── KnowledgeGraphDetails.vue (Right sidebar - node/edge details)
```

### 1.2 Data Flow Architecture

```
User Interaction
    ↓
KnowledgeGraphExplorer (orchestrator)
    ↓
knowledgeGraphStore (Pinia state)
    ↓
    ├→ Neo4j API (/api/knowledge-graph) → Redis Cache → Neo4j Database
    └→ Client-side filtering (computed properties)
    ↓
Cytoscape.js Renderer
    ↓
Visual Update (60fps target)
```

### 1.3 Technology Stack

- **Framework**: Vue 3.5+ Composition API with `<script setup>`
- **State Management**: Pinia 2.x with TypeScript
- **Visualization**: Cytoscape.js 3.33.1 + extensions (fcose, dagre, cola)
- **Styling**: Tailwind CSS 3.x with custom graph styles
- **Type Safety**: TypeScript 5.x with strict mode
- **Backend**: Node.js Express API with Neo4j driver 5.28.1
- **Caching**: Redis 5.x (backend) + Pinia computed (frontend)

---

## 2. Component Specifications

### 2.1 KnowledgeGraphExplorer.vue

**Purpose**: Container component orchestrating all child components and managing high-level state.

**Template Structure**:
```vue
<template>
  <div class="knowledge-graph-explorer h-full flex flex-col bg-white">
    <!-- Header -->
    <KnowledgeGraphHeader
      :node-count="nodeCount"
      :edge-count="edgeCount"
      :selected-node="selectedNode"
      :loading="loading"
      @export="handleExport"
      @reset="handleReset"
      @fullscreen="toggleFullscreen"
    />

    <!-- Main Content -->
    <div class="explorer-content flex-1 flex overflow-hidden">
      <!-- Left Sidebar - Controls -->
      <Transition name="slide-right">
        <KnowledgeGraphControls
          v-if="showControls"
          :filters="filters"
          :layouts="availableLayouts"
          :current-layout="currentLayout"
          @filter-change="handleFilterChange"
          @layout-change="handleLayoutChange"
          @search="handleSearch"
        />
      </Transition>

      <!-- Center - Graph Renderer -->
      <KnowledgeGraphRenderer
        :graph-data="filteredGraphData"
        :layout="currentLayout"
        :selected-node="selectedNode"
        :selected-edge="selectedEdge"
        :highlight-path="highlightPath"
        @node-select="handleNodeSelect"
        @edge-select="handleEdgeSelect"
        @node-expand="handleNodeExpand"
      />

      <!-- Right Sidebar - Details -->
      <KnowledgeGraphDetails
        :selected-node="selectedNode"
        :selected-edge="selectedEdge"
        :node-metadata="nodeMetadata"
        @close="clearSelection"
        @navigate="handleNavigate"
      />
    </div>

    <!-- Screen Reader Announcements -->
    <div ref="announcer" class="sr-only" role="status" aria-live="polite" />
  </div>
</template>
```

**Script Logic**:
```typescript
<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useKnowledgeGraphStore } from '@/stores/knowledgeGraph'
import type {
  GraphData,
  GraphNode,
  GraphEdge,
  GraphFilters,
  LayoutType
} from '@/types/knowledgeGraph'

// Props
const props = defineProps<{
  contentId?: string
  initialQuery?: string
  mode?: 'full' | 'contextual' // full = entire graph, contextual = document-focused
}>()

// Store
const kgStore = useKnowledgeGraphStore()

// UI State
const showControls = ref(true)
const isFullscreen = ref(false)
const announcer = ref<HTMLElement>()

// Store Computed Properties
const loading = computed(() => kgStore.loading)
const error = computed(() => kgStore.error)
const filteredGraphData = computed(() => kgStore.filteredGraphData)
const selectedNode = computed(() => kgStore.selectedNode)
const selectedEdge = computed(() => kgStore.selectedEdge)
const nodeMetadata = computed(() => kgStore.selectedNodeMetadata)
const nodeCount = computed(() => kgStore.graphData?.nodes.length ?? 0)
const edgeCount = computed(() => kgStore.graphData?.edges.length ?? 0)
const filters = computed(() => kgStore.filters)
const currentLayout = computed(() => kgStore.layout)
const highlightPath = computed(() => kgStore.highlightedPath)

// Available Layout Options
const availableLayouts: LayoutType[] = ['fcose', 'dagre', 'cola', 'concentric', 'circle']

// Methods
async function loadGraph() {
  if (props.mode === 'contextual' && props.contentId) {
    await kgStore.loadContextualGraph(props.contentId)
  } else {
    await kgStore.loadFullGraph({ initialQuery: props.initialQuery })
  }
  announce(`Loaded ${nodeCount.value} concepts and ${edgeCount.value} relationships`)
}

function handleFilterChange(newFilters: Partial<GraphFilters>) {
  kgStore.setFilters(newFilters)
  announce(`Filters updated. Showing ${nodeCount.value} concepts`)
}

function handleLayoutChange(layout: LayoutType) {
  kgStore.setLayout(layout)
  announce(`Layout changed to ${layout}`)
}

function handleSearch(query: string) {
  kgStore.searchGraph(query)
  announce(`Search results: ${nodeCount.value} concepts found`)
}

function handleNodeSelect(node: GraphNode | null) {
  kgStore.selectNode(node)
  if (node) {
    announce(`Selected: ${node.label}`)
  }
}

function handleEdgeSelect(edge: GraphEdge | null) {
  kgStore.selectEdge(edge)
  if (edge) {
    announce(`Selected relationship: ${edge.type}`)
  }
}

async function handleNodeExpand(nodeId: string) {
  await kgStore.expandNode(nodeId)
  announce(`Expanded node. Now showing ${nodeCount.value} concepts`)
}

function handleNavigate(nodeId: string) {
  kgStore.navigateToNode(nodeId)
}

function clearSelection() {
  kgStore.selectNode(null)
  kgStore.selectEdge(null)
  announce('Selection cleared')
}

function handleReset() {
  kgStore.resetView()
  kgStore.resetFilters()
  announce('View and filters reset')
}

function handleExport(format: 'png' | 'svg' | 'json') {
  kgStore.exportGraph(format)
  announce(`Exporting graph as ${format.toUpperCase()}`)
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen()
    isFullscreen.value = true
    announce('Entered fullscreen mode')
  } else {
    document.exitFullscreen()
    isFullscreen.value = false
    announce('Exited fullscreen mode')
  }
}

function announce(message: string) {
  if (announcer.value) {
    announcer.value.textContent = ''
    void announcer.value.offsetHeight // Force reflow
    announcer.value.textContent = message
  }
}

// Lifecycle
onMounted(() => {
  loadGraph()
  document.addEventListener('fullscreenchange', () => {
    isFullscreen.value = !!document.fullscreenElement
  })
})

// Watch for prop changes
watch(() => props.contentId, () => {
  if (props.contentId) {
    loadGraph()
  }
})
</script>
```

**Props Interface**:
```typescript
interface KnowledgeGraphExplorerProps {
  contentId?: string          // For contextual mode - show graph for specific document
  initialQuery?: string        // Initial search query to apply
  mode?: 'full' | 'contextual' // Display mode
}
```

**Emits**: None (uses internal state management)

**Styling**:
```vue
<style scoped>
.knowledge-graph-explorer {
  min-height: 600px;
  max-height: 100vh;
}

.explorer-content {
  height: calc(100vh - 80px); /* Subtract header height */
}

/* Transitions */
.slide-right-enter-active,
.slide-right-leave-active {
  transition: transform 0.3s ease, opacity 0.3s ease;
}

.slide-right-enter-from {
  transform: translateX(-100%);
  opacity: 0;
}

.slide-right-leave-to {
  transform: translateX(-100%);
  opacity: 0;
}

/* Screen reader only */
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border-width: 0;
}

/* Reduced motion support */
@media (prefers-reduced-motion: reduce) {
  .slide-right-enter-active,
  .slide-right-leave-active,
  .transition-all,
  [class*="transition"] {
    transition: none !important;
  }
}
</style>
```

---

### 2.2 KnowledgeGraphControls.vue

**Purpose**: Left sidebar providing filtering, search, and layout controls.

**Template Structure**:
```vue
<template>
  <aside class="kg-controls w-80 border-r border-gray-200 flex flex-col overflow-hidden">
    <!-- Search Section -->
    <div class="search-section p-4 border-b border-gray-200">
      <label for="kg-search" class="block text-sm font-medium text-gray-700 mb-2">
        Search Concepts
      </label>
      <div class="relative">
        <input
          id="kg-search"
          v-model="searchQuery"
          type="text"
          placeholder="Search by concept name..."
          class="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          @input="handleSearchInput"
        />
        <SearchIcon class="absolute left-3 top-2.5 w-5 h-5 text-gray-400" />
      </div>

      <!-- Quick Search Results -->
      <div v-if="searchResults.length" class="mt-2 max-h-40 overflow-y-auto bg-white border border-gray-200 rounded">
        <button
          v-for="result in searchResults"
          :key="result.id"
          class="w-full text-left px-3 py-2 hover:bg-gray-50 text-sm"
          @click="selectSearchResult(result)"
        >
          {{ result.label }}
          <span class="text-xs text-gray-500">{{ result.type }}</span>
        </button>
      </div>
    </div>

    <!-- Filters Section -->
    <div class="filters-section flex-1 overflow-y-auto p-4">
      <!-- Concept Type Filter -->
      <div class="filter-group mb-6">
        <h3 class="text-sm font-semibold text-gray-900 mb-3">Concept Types</h3>
        <div class="space-y-2">
          <label
            v-for="type in conceptTypes"
            :key="type.value"
            class="flex items-center cursor-pointer"
          >
            <input
              type="checkbox"
              :checked="filters.conceptTypes.includes(type.value)"
              class="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
              @change="toggleConceptType(type.value)"
            />
            <span class="ml-2 text-sm text-gray-700">
              {{ type.label }}
              <span class="text-xs text-gray-500">({{ type.count }})</span>
            </span>
          </label>
        </div>
      </div>

      <!-- Relationship Type Filter -->
      <div class="filter-group mb-6">
        <h3 class="text-sm font-semibold text-gray-900 mb-3">Relationship Types</h3>
        <div class="space-y-2">
          <label
            v-for="relType in relationshipTypes"
            :key="relType.value"
            class="flex items-center cursor-pointer"
          >
            <input
              type="checkbox"
              :checked="filters.relationshipTypes.includes(relType.value)"
              class="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
              @change="toggleRelationshipType(relType.value)"
            />
            <span class="ml-2 text-sm text-gray-700">
              {{ relType.label }}
              <span class="text-xs text-gray-500">({{ relType.count }})</span>
            </span>
          </label>
        </div>
      </div>

      <!-- Depth Filter -->
      <div class="filter-group mb-6">
        <h3 class="text-sm font-semibold text-gray-900 mb-3">
          Graph Depth: {{ filters.maxDepth }}
        </h3>
        <input
          type="range"
          min="1"
          max="5"
          :value="filters.maxDepth"
          class="w-full"
          @input="handleDepthChange"
        />
        <div class="flex justify-between text-xs text-gray-500 mt-1">
          <span>1 level</span>
          <span>5 levels</span>
        </div>
      </div>

      <!-- Layout Selection -->
      <div class="filter-group mb-6">
        <h3 class="text-sm font-semibold text-gray-900 mb-3">Layout Algorithm</h3>
        <select
          :value="currentLayout"
          class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          @change="handleLayoutChange"
        >
          <option v-for="layout in layouts" :key="layout.value" :value="layout.value">
            {{ layout.label }}
          </option>
        </select>
        <p class="text-xs text-gray-500 mt-2">
          {{ layoutDescriptions[currentLayout] }}
        </p>
      </div>
    </div>

    <!-- Actions Footer -->
    <div class="actions-footer border-t border-gray-200 p-4 bg-gray-50">
      <button
        class="w-full px-4 py-2 text-sm bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg"
        @click="handleReset"
      >
        Reset All Filters
      </button>
    </div>
  </aside>
</template>
```

**Script Logic**:
```typescript
<script setup lang="ts">
import { ref, computed } from 'vue'
import type { GraphFilters, LayoutType, ConceptType, RelationshipType } from '@/types/knowledgeGraph'

// Props
const props = defineProps<{
  filters: GraphFilters
  layouts: LayoutType[]
  currentLayout: LayoutType
}>()

// Emits
const emit = defineEmits<{
  filterChange: [filters: Partial<GraphFilters>]
  layoutChange: [layout: LayoutType]
  search: [query: string]
}>()

// Local State
const searchQuery = ref('')
const searchResults = ref<Array<{ id: string; label: string; type: string }>>([])

// Concept Types (with counts - would come from store)
const conceptTypes = computed(() => [
  { value: 'domain', label: 'Domain', count: 12 },
  { value: 'category', label: 'Category', count: 45 },
  { value: 'topic', label: 'Topic', count: 156 },
  { value: 'entity', label: 'Entity', count: 489 }
])

// Relationship Types (from Neo4j schema)
const relationshipTypes = computed(() => [
  { value: 'causal', label: 'Causal', count: 89 },
  { value: 'definitional', label: 'Definitional', count: 234 },
  { value: 'temporal', label: 'Temporal', count: 67 },
  { value: 'comparative', label: 'Comparative', count: 43 },
  { value: 'hierarchical', label: 'Hierarchical', count: 178 },
  { value: 'associative', label: 'Associative', count: 312 },
  { value: 'contradictory', label: 'Contradictory', count: 12 },
  { value: 'exemplifies', label: 'Exemplifies', count: 98 },
  { value: 'prerequisite', label: 'Prerequisite', count: 54 },
  { value: 'elaborates', label: 'Elaborates', count: 134 },
  { value: 'references', label: 'References', count: 267 }
])

// Layout Options
const layoutDescriptions: Record<LayoutType, string> = {
  fcose: 'Force-directed layout with compound node support',
  dagre: 'Hierarchical layout for directed acyclic graphs',
  cola: 'Constraint-based layout with alignment support',
  concentric: 'Nodes arranged in concentric circles',
  circle: 'Nodes arranged in a single circle'
}

// Methods
function handleSearchInput() {
  if (searchQuery.value.length >= 2) {
    emit('search', searchQuery.value)
    // Results would be populated by parent component
  } else {
    searchResults.value = []
  }
}

function selectSearchResult(result: { id: string; label: string; type: string }) {
  // Emit navigation event to parent
  emit('filterChange', { searchQuery: result.label })
  searchQuery.value = result.label
  searchResults.value = []
}

function toggleConceptType(type: ConceptType) {
  const current = [...props.filters.conceptTypes]
  const index = current.indexOf(type)

  if (index > -1) {
    current.splice(index, 1)
  } else {
    current.push(type)
  }

  emit('filterChange', { conceptTypes: current })
}

function toggleRelationshipType(type: RelationshipType) {
  const current = [...props.filters.relationshipTypes]
  const index = current.indexOf(type)

  if (index > -1) {
    current.splice(index, 1)
  } else {
    current.push(type)
  }

  emit('filterChange', { relationshipTypes: current })
}

function handleDepthChange(event: Event) {
  const target = event.target as HTMLInputElement
  emit('filterChange', { maxDepth: parseInt(target.value) })
}

function handleLayoutChange(event: Event) {
  const target = event.target as HTMLSelectElement
  emit('layoutChange', target.value as LayoutType)
}

function handleReset() {
  searchQuery.value = ''
  searchResults.value = []
  emit('filterChange', {
    conceptTypes: ['domain', 'category', 'topic', 'entity'],
    relationshipTypes: [],
    maxDepth: 2,
    searchQuery: ''
  })
}
</script>
```

**Props Interface**:
```typescript
interface KnowledgeGraphControlsProps {
  filters: GraphFilters
  layouts: LayoutType[]
  currentLayout: LayoutType
}
```

**Emits**:
```typescript
interface KnowledgeGraphControlsEmits {
  filterChange: [filters: Partial<GraphFilters>]
  layoutChange: [layout: LayoutType]
  search: [query: string]
}
```

---

### 2.3 KnowledgeGraphRenderer.vue

**Purpose**: Center canvas component rendering the graph using Cytoscape.js.

**Template Structure**:
```vue
<template>
  <main class="kg-renderer flex-1 relative bg-gray-50" role="main">
    <!-- Loading Overlay -->
    <div
      v-if="loading"
      class="absolute inset-0 flex items-center justify-center bg-white bg-opacity-75 z-10"
    >
      <div class="text-center">
        <div class="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto" />
        <p class="mt-4 text-gray-600">Loading knowledge graph...</p>
      </div>
    </div>

    <!-- Error State -->
    <div
      v-else-if="error"
      class="absolute inset-0 flex items-center justify-center"
      role="alert"
    >
      <div class="text-center p-8">
        <p class="text-red-600 text-lg">{{ error }}</p>
        <button
          class="mt-4 px-4 py-2 bg-primary-600 text-white rounded hover:bg-primary-700"
          @click="retryLoad"
        >
          Retry
        </button>
      </div>
    </div>

    <!-- Cytoscape Container -->
    <div ref="cytoscapeContainer" class="cytoscape-container w-full h-full" />

    <!-- Mini-Map (optional) -->
    <div
      v-if="showMinimap"
      class="minimap absolute bottom-4 right-4 w-48 h-48 border-2 border-gray-300 bg-white rounded shadow-lg"
    >
      <div ref="minimapContainer" class="w-full h-full" />
    </div>

    <!-- Zoom Controls -->
    <div class="zoom-controls absolute bottom-4 left-4 flex flex-col gap-2">
      <button
        class="w-10 h-10 bg-white border border-gray-300 rounded shadow hover:bg-gray-50"
        title="Zoom In"
        @click="zoomIn"
      >
        +
      </button>
      <button
        class="w-10 h-10 bg-white border border-gray-300 rounded shadow hover:bg-gray-50"
        title="Zoom Out"
        @click="zoomOut"
      >
        −
      </button>
      <button
        class="w-10 h-10 bg-white border border-gray-300 rounded shadow hover:bg-gray-50"
        title="Fit to Screen"
        @click="fitToScreen"
      >
        ⊡
      </button>
    </div>
  </main>
</template>
```

**Script Logic** (Key sections):
```typescript
<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import cytoscape, { type Core, type NodeSingular, type EdgeSingular } from 'cytoscape'
import fcose from 'cytoscape-fcose'
import dagre from 'cytoscape-dagre'
import cola from 'cytoscape-cola'
import type { GraphData, GraphNode, GraphEdge, LayoutType } from '@/types/knowledgeGraph'

// Register Cytoscape extensions
cytoscape.use(fcose)
cytoscape.use(dagre)
cytoscape.use(cola)

// Props
const props = defineProps<{
  graphData: GraphData
  layout: LayoutType
  selectedNode: GraphNode | null
  selectedEdge: GraphEdge | null
  highlightPath: string[] | null
  loading?: boolean
  error?: string | null
}>()

// Emits
const emit = defineEmits<{
  nodeSelect: [node: GraphNode | null]
  edgeSelect: [edge: GraphEdge | null]
  nodeExpand: [nodeId: string]
}>()

// Refs
const cytoscapeContainer = ref<HTMLElement>()
const minimapContainer = ref<HTMLElement>()
let cy: Core | null = null

const showMinimap = ref(true)

// Cytoscape Styles
const cytoscapeStyles = [
  {
    selector: 'node',
    style: {
      'label': 'data(label)',
      'text-valign': 'center',
      'text-halign': 'center',
      'font-size': '12px',
      'color': '#1f2937',
      'background-color': (ele: NodeSingular) => getNodeColor(ele.data('type')),
      'width': (ele: NodeSingular) => Math.max(20, Math.min(80, ele.degree() * 5)),
      'height': (ele: NodeSingular) => Math.max(20, Math.min(80, ele.degree() * 5)),
      'border-width': 2,
      'border-color': '#d1d5db',
      'text-wrap': 'wrap',
      'text-max-width': '100px',
      'transition-property': 'background-color, border-color, width, height',
      'transition-duration': '0.3s'
    }
  },
  {
    selector: 'node:selected',
    style: {
      'border-width': 3,
      'border-color': '#3b82f6',
      'background-color': '#dbeafe'
    }
  },
  {
    selector: 'node.highlighted',
    style: {
      'background-color': '#fef3c7',
      'border-color': '#f59e0b',
      'border-width': 3
    }
  },
  {
    selector: 'edge',
    style: {
      'width': 2,
      'line-color': (ele: EdgeSingular) => getEdgeColor(ele.data('type')),
      'target-arrow-color': (ele: EdgeSingular) => getEdgeColor(ele.data('type')),
      'target-arrow-shape': 'triangle',
      'curve-style': 'bezier',
      'label': 'data(type)',
      'font-size': '10px',
      'text-rotation': 'autorotate',
      'text-margin-y': -10,
      'color': '#6b7280',
      'transition-property': 'line-color, width',
      'transition-duration': '0.3s'
    }
  },
  {
    selector: 'edge:selected',
    style: {
      'width': 4,
      'line-color': '#3b82f6',
      'target-arrow-color': '#3b82f6'
    }
  },
  {
    selector: 'edge.highlighted',
    style: {
      'width': 4,
      'line-color': '#f59e0b',
      'target-arrow-color': '#f59e0b'
    }
  }
]

// Color mapping functions
function getNodeColor(type: string): string {
  const colorMap: Record<string, string> = {
    domain: '#ef4444',      // red-500
    category: '#f59e0b',    // amber-500
    topic: '#10b981',       // emerald-500
    entity: '#3b82f6'       // blue-500
  }
  return colorMap[type] || '#6b7280' // gray-500 fallback
}

function getEdgeColor(type: string): string {
  const colorMap: Record<string, string> = {
    causal: '#ef4444',
    definitional: '#3b82f6',
    temporal: '#8b5cf6',
    comparative: '#f59e0b',
    hierarchical: '#10b981',
    associative: '#6b7280',
    contradictory: '#dc2626',
    exemplifies: '#06b6d4',
    prerequisite: '#f97316',
    elaborates: '#84cc16',
    references: '#a855f7'
  }
  return colorMap[type] || '#9ca3af' // gray-400 fallback
}

// Initialize Cytoscape
function initCytoscape() {
  if (!cytoscapeContainer.value) return

  cy = cytoscape({
    container: cytoscapeContainer.value,
    elements: formatGraphData(props.graphData),
    style: cytoscapeStyles,
    layout: getLayoutConfig(props.layout),
    minZoom: 0.2,
    maxZoom: 3,
    wheelSensitivity: 0.2
  })

  // Event handlers
  cy.on('tap', 'node', (event) => {
    const node = event.target.data()
    emit('nodeSelect', node)
  })

  cy.on('tap', 'edge', (event) => {
    const edge = event.target.data()
    emit('edgeSelect', edge)
  })

  cy.on('tap', (event) => {
    if (event.target === cy) {
      emit('nodeSelect', null)
      emit('edgeSelect', null)
    }
  })

  cy.on('doubleTap', 'node', (event) => {
    const nodeId = event.target.id()
    emit('nodeExpand', nodeId)
  })
}

// Format graph data for Cytoscape
function formatGraphData(graphData: GraphData) {
  return {
    nodes: graphData.nodes.map(node => ({
      data: {
        id: node.id,
        label: node.label,
        type: node.type,
        ...node.properties
      }
    })),
    edges: graphData.edges.map(edge => ({
      data: {
        id: edge.id,
        source: edge.source,
        target: edge.target,
        type: edge.type,
        ...edge.properties
      }
    }))
  }
}

// Get layout configuration
function getLayoutConfig(layoutType: LayoutType) {
  const layoutConfigs = {
    fcose: {
      name: 'fcose',
      quality: 'proof',
      animate: true,
      animationDuration: 1000,
      randomize: false,
      nodeRepulsion: 4500,
      idealEdgeLength: 100,
      edgeElasticity: 0.45,
      nestingFactor: 0.1,
      numIter: 2500
    },
    dagre: {
      name: 'dagre',
      rankDir: 'TB',
      nodeSep: 50,
      edgeSep: 10,
      rankSep: 100,
      animate: true,
      animationDuration: 1000
    },
    cola: {
      name: 'cola',
      animate: true,
      animationDuration: 1000,
      maxSimulationTime: 4000,
      edgeLength: 100,
      nodeSpacing: 50
    },
    concentric: {
      name: 'concentric',
      animate: true,
      animationDuration: 1000,
      minNodeSpacing: 50,
      concentric: (node: NodeSingular) => node.degree(),
      levelWidth: () => 2
    },
    circle: {
      name: 'circle',
      animate: true,
      animationDuration: 1000,
      radius: 200,
      spacingFactor: 1.5
    }
  }
  return layoutConfigs[layoutType]
}

// Zoom controls
function zoomIn() {
  if (cy) {
    const zoom = cy.zoom()
    cy.zoom({
      level: zoom * 1.2,
      renderedPosition: {
        x: cy.width() / 2,
        y: cy.height() / 2
      }
    })
  }
}

function zoomOut() {
  if (cy) {
    const zoom = cy.zoom()
    cy.zoom({
      level: zoom * 0.8,
      renderedPosition: {
        x: cy.width() / 2,
        y: cy.height() / 2
      }
    })
  }
}

function fitToScreen() {
  if (cy) {
    cy.fit(undefined, 50) // 50px padding
  }
}

function retryLoad() {
  // Emit event to parent to retry loading
  emit('nodeSelect', null)
}

// Lifecycle
onMounted(() => {
  nextTick(() => {
    initCytoscape()
  })
})

onBeforeUnmount(() => {
  if (cy) {
    cy.destroy()
  }
})

// Watchers
watch(() => props.graphData, () => {
  if (cy) {
    cy.json({ elements: formatGraphData(props.graphData) })
    cy.layout(getLayoutConfig(props.layout)).run()
  }
})

watch(() => props.layout, (newLayout) => {
  if (cy) {
    cy.layout(getLayoutConfig(newLayout)).run()
  }
})

watch(() => props.selectedNode, (node) => {
  if (cy) {
    cy.nodes().removeClass('highlighted')
    if (node) {
      cy.getElementById(node.id).addClass('highlighted')
    }
  }
})

watch(() => props.highlightPath, (path) => {
  if (cy) {
    cy.nodes().removeClass('highlighted')
    cy.edges().removeClass('highlighted')

    if (path) {
      path.forEach(id => {
        cy.getElementById(id).addClass('highlighted')
      })
    }
  }
})
</script>
```

---

### 2.4 KnowledgeGraphDetails.vue

**Purpose**: Right sidebar displaying detailed information about selected nodes and edges.

**Template Structure**:
```vue
<template>
  <aside class="kg-details w-96 border-l border-gray-200 flex flex-col overflow-hidden bg-white">
    <!-- Empty State -->
    <div v-if="!selectedNode && !selectedEdge" class="flex-1 flex items-center justify-center p-8 text-center">
      <div>
        <svg class="w-16 h-16 mx-auto text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <p class="mt-4 text-gray-500">Select a concept or relationship to view details</p>
      </div>
    </div>

    <!-- Node Details -->
    <div v-else-if="selectedNode" class="flex-1 flex flex-col overflow-hidden">
      <!-- Header -->
      <div class="details-header p-4 border-b border-gray-200 bg-gray-50">
        <div class="flex items-start justify-between">
          <div class="flex-1">
            <h3 class="text-lg font-semibold text-gray-900">
              {{ selectedNode.label }}
            </h3>
            <p class="text-sm text-gray-500 mt-1">
              {{ getTypeLabel(selectedNode.type) }}
            </p>
          </div>
          <button
            class="p-1 hover:bg-gray-200 rounded"
            title="Close"
            @click="handleClose"
          >
            <XIcon class="w-5 h-5 text-gray-500" />
          </button>
        </div>
      </div>

      <!-- Content -->
      <div class="details-content flex-1 overflow-y-auto p-4 space-y-6">
        <!-- Basic Info -->
        <section>
          <h4 class="text-sm font-semibold text-gray-900 mb-2">Basic Information</h4>
          <dl class="space-y-2">
            <div v-for="[key, value] in Object.entries(selectedNode.properties || {})" :key="key">
              <dt class="text-xs font-medium text-gray-500 uppercase">{{ key }}</dt>
              <dd class="text-sm text-gray-900">{{ value }}</dd>
            </div>
          </dl>
        </section>

        <!-- Connections -->
        <section v-if="nodeMetadata?.connections">
          <h4 class="text-sm font-semibold text-gray-900 mb-2">
            Connections ({{ nodeMetadata.connections.length }})
          </h4>
          <div class="space-y-2">
            <button
              v-for="connection in nodeMetadata.connections"
              :key="connection.id"
              class="w-full text-left p-3 bg-gray-50 hover:bg-gray-100 rounded border border-gray-200"
              @click="navigateToNode(connection.id)"
            >
              <div class="flex items-center justify-between">
                <span class="text-sm font-medium text-gray-900">
                  {{ connection.label }}
                </span>
                <span class="text-xs text-gray-500">
                  {{ connection.relationship }}
                </span>
              </div>
            </button>
          </div>
        </section>

        <!-- Related Documents -->
        <section v-if="nodeMetadata?.documents && nodeMetadata.documents.length">
          <h4 class="text-sm font-semibold text-gray-900 mb-2">
            Related Documents ({{ nodeMetadata.documents.length }})
          </h4>
          <div class="space-y-2">
            <a
              v-for="doc in nodeMetadata.documents"
              :key="doc.id"
              :href="`/reader/${doc.id}`"
              class="block p-3 bg-blue-50 hover:bg-blue-100 rounded border border-blue-200"
            >
              <p class="text-sm font-medium text-blue-900">{{ doc.title }}</p>
              <p class="text-xs text-blue-600 mt-1">{{ doc.mentionCount }} mentions</p>
            </a>
          </div>
        </section>

        <!-- Graph Metrics -->
        <section v-if="nodeMetadata?.metrics">
          <h4 class="text-sm font-semibold text-gray-900 mb-2">Graph Metrics</h4>
          <dl class="grid grid-cols-2 gap-4">
            <div class="bg-gray-50 p-3 rounded">
              <dt class="text-xs font-medium text-gray-500">Degree</dt>
              <dd class="text-2xl font-bold text-gray-900">{{ nodeMetadata.metrics.degree }}</dd>
            </div>
            <div class="bg-gray-50 p-3 rounded">
              <dt class="text-xs font-medium text-gray-500">Betweenness</dt>
              <dd class="text-2xl font-bold text-gray-900">
                {{ nodeMetadata.metrics.betweenness.toFixed(2) }}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      <!-- Actions Footer -->
      <div class="details-footer border-t border-gray-200 p-4 bg-gray-50 space-y-2">
        <button
          class="w-full px-4 py-2 bg-primary-600 text-white rounded hover:bg-primary-700"
          @click="expandNode"
        >
          Expand Connections
        </button>
        <button
          class="w-full px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded hover:bg-gray-50"
          @click="findPaths"
        >
          Find Shortest Paths
        </button>
      </div>
    </div>

    <!-- Edge Details -->
    <div v-else-if="selectedEdge" class="flex-1 flex flex-col overflow-hidden">
      <!-- Header -->
      <div class="details-header p-4 border-b border-gray-200 bg-gray-50">
        <div class="flex items-start justify-between">
          <div class="flex-1">
            <h3 class="text-lg font-semibold text-gray-900">
              {{ getRelationshipLabel(selectedEdge.type) }}
            </h3>
            <p class="text-sm text-gray-500 mt-1">Relationship</p>
          </div>
          <button
            class="p-1 hover:bg-gray-200 rounded"
            title="Close"
            @click="handleClose"
          >
            <XIcon class="w-5 h-5 text-gray-500" />
          </button>
        </div>
      </div>

      <!-- Content -->
      <div class="details-content flex-1 overflow-y-auto p-4 space-y-6">
        <!-- Connection Info -->
        <section>
          <h4 class="text-sm font-semibold text-gray-900 mb-2">Connection</h4>
          <div class="space-y-3">
            <div class="p-3 bg-blue-50 rounded">
              <p class="text-xs font-medium text-gray-500 uppercase">Source</p>
              <p class="text-sm font-medium text-gray-900 mt-1">
                {{ selectedEdge.sourceLabel }}
              </p>
            </div>
            <div class="flex justify-center">
              <svg class="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 14l-7 7m0 0l-7-7m7 7V3" />
              </svg>
            </div>
            <div class="p-3 bg-green-50 rounded">
              <p class="text-xs font-medium text-gray-500 uppercase">Target</p>
              <p class="text-sm font-medium text-gray-900 mt-1">
                {{ selectedEdge.targetLabel }}
              </p>
            </div>
          </div>
        </section>

        <!-- Properties -->
        <section v-if="selectedEdge.properties">
          <h4 class="text-sm font-semibold text-gray-900 mb-2">Properties</h4>
          <dl class="space-y-2">
            <div v-for="[key, value] in Object.entries(selectedEdge.properties)" :key="key">
              <dt class="text-xs font-medium text-gray-500 uppercase">{{ key }}</dt>
              <dd class="text-sm text-gray-900">{{ value }}</dd>
            </div>
          </dl>
        </section>

        <!-- Description -->
        <section v-if="selectedEdge.description">
          <h4 class="text-sm font-semibold text-gray-900 mb-2">Description</h4>
          <p class="text-sm text-gray-700">{{ selectedEdge.description }}</p>
        </section>
      </div>
    </div>
  </aside>
</template>
```

**Script Logic**:
```typescript
<script setup lang="ts">
import type { GraphNode, GraphEdge, NodeMetadata } from '@/types/knowledgeGraph'

// Props
const props = defineProps<{
  selectedNode: GraphNode | null
  selectedEdge: GraphEdge | null
  nodeMetadata: NodeMetadata | null
}>()

// Emits
const emit = defineEmits<{
  close: []
  navigate: [nodeId: string]
}>()

// Helper Functions
function getTypeLabel(type: string): string {
  const labels: Record<string, string> = {
    domain: 'Domain Concept',
    category: 'Category Concept',
    topic: 'Topic Concept',
    entity: 'Entity Concept'
  }
  return labels[type] || type
}

function getRelationshipLabel(type: string): string {
  const labels: Record<string, string> = {
    causal: 'Causal Relationship',
    definitional: 'Definitional',
    temporal: 'Temporal',
    comparative: 'Comparative',
    hierarchical: 'Hierarchical',
    associative: 'Associative',
    contradictory: 'Contradictory',
    exemplifies: 'Exemplifies',
    prerequisite: 'Prerequisite',
    elaborates: 'Elaborates',
    references: 'References'
  }
  return labels[type] || type
}

function handleClose() {
  emit('close')
}

function navigateToNode(nodeId: string) {
  emit('navigate', nodeId)
}

function expandNode() {
  if (props.selectedNode) {
    // Emit event to parent to expand node
    emit('navigate', props.selectedNode.id)
  }
}

function findPaths() {
  // Implementation would trigger path finding algorithm
  console.log('Find shortest paths for:', props.selectedNode?.id)
}
</script>
```

---

## 3. TypeScript Type Definitions

Create `/src/neurogarden/src/types/knowledgeGraph.ts`:

```typescript
/**
 * Knowledge Graph Type Definitions
 *
 * Complete type system for the Knowledge Graph Explorer component
 */

// ============================================================================
// Core Graph Types
// ============================================================================

export type ConceptType = 'domain' | 'category' | 'topic' | 'entity'

export type RelationshipType =
  | 'causal'
  | 'definitional'
  | 'temporal'
  | 'comparative'
  | 'hierarchical'
  | 'associative'
  | 'contradictory'
  | 'exemplifies'
  | 'prerequisite'
  | 'elaborates'
  | 'references'

export type LayoutType = 'fcose' | 'dagre' | 'cola' | 'concentric' | 'circle'

// ============================================================================
// Graph Data Structures
// ============================================================================

export interface GraphNode {
  id: string
  label: string
  type: ConceptType
  properties?: Record<string, any>
  level?: number // Hierarchy level (0-3: domain → entity)
  decay?: number // Neural decay value (0-1)
}

export interface GraphEdge {
  id: string
  source: string
  target: string
  type: RelationshipType
  sourceLabel?: string
  targetLabel?: string
  properties?: Record<string, any>
  weight?: number // Relationship strength
  description?: string
}

export interface GraphData {
  nodes: GraphNode[]
  edges: GraphEdge[]
}

// ============================================================================
// Filtering and Search
// ============================================================================

export interface GraphFilters {
  conceptTypes: ConceptType[]
  relationshipTypes: RelationshipType[]
  maxDepth: number // Max traversal depth (1-5)
  minDecay?: number // Min neural decay threshold
  searchQuery?: string
}

export interface SearchResult {
  id: string
  label: string
  type: ConceptType
  score: number // Relevance score
  highlightedLabel?: string // HTML with <mark> tags
}

// ============================================================================
// Node Metadata and Details
// ============================================================================

export interface NodeConnection {
  id: string
  label: string
  type: ConceptType
  relationship: RelationshipType
  direction: 'incoming' | 'outgoing'
}

export interface RelatedDocument {
  id: string
  title: string
  mentionCount: number
  lastMentionDate?: string
}

export interface GraphMetrics {
  degree: number // Total connections
  inDegree: number // Incoming connections
  outDegree: number // Outgoing connections
  betweenness: number // Betweenness centrality
  closeness: number // Closeness centrality
  clustering: number // Clustering coefficient
}

export interface NodeMetadata {
  connections: NodeConnection[]
  documents: RelatedDocument[]
  metrics: GraphMetrics
  hierarchy?: {
    domain?: string
    category?: string
    topic?: string
    entity?: string
  }
}

// ============================================================================
// API Request/Response Types
// ============================================================================

export interface KnowledgeGraphQueryParams {
  contentId?: string // For contextual mode
  conceptIds?: string[] // Specific concepts to include
  maxDepth?: number
  filters?: Partial<GraphFilters>
  limit?: number
}

export interface KnowledgeGraphResponse {
  graphData: GraphData
  statistics: {
    totalNodes: number
    totalEdges: number
    conceptTypeCounts: Record<ConceptType, number>
    relationshipTypeCounts: Record<RelationshipType, number>
  }
  cached: boolean
  queryTime: number // milliseconds
}

export interface ExpandNodeParams {
  nodeId: string
  maxDepth?: number
  filters?: Partial<GraphFilters>
}

export interface ExpandNodeResponse {
  newNodes: GraphNode[]
  newEdges: GraphEdge[]
}

export interface SearchGraphParams {
  query: string
  limit?: number
  fuzzy?: boolean
}

export interface SearchGraphResponse {
  results: SearchResult[]
  totalMatches: number
}

// ============================================================================
// Pinia Store State
// ============================================================================

export interface KnowledgeGraphState {
  // Core data
  graphData: GraphData | null
  filteredGraphData: GraphData | null

  // UI state
  loading: boolean
  error: string | null
  layout: LayoutType
  filters: GraphFilters

  // Selection
  selectedNode: GraphNode | null
  selectedEdge: GraphEdge | null
  selectedNodeMetadata: NodeMetadata | null

  // Highlighting
  highlightedPath: string[] | null

  // Cache
  cachedQueries: Map<string, GraphData>
  cacheTimestamps: Map<string, number>
}

// ============================================================================
// Component Props
// ============================================================================

export interface KnowledgeGraphExplorerProps {
  contentId?: string
  initialQuery?: string
  mode?: 'full' | 'contextual'
}

export interface KnowledgeGraphControlsProps {
  filters: GraphFilters
  layouts: LayoutType[]
  currentLayout: LayoutType
}

export interface KnowledgeGraphRendererProps {
  graphData: GraphData
  layout: LayoutType
  selectedNode: GraphNode | null
  selectedEdge: GraphEdge | null
  highlightPath: string[] | null
  loading?: boolean
  error?: string | null
}

export interface KnowledgeGraphDetailsProps {
  selectedNode: GraphNode | null
  selectedEdge: GraphEdge | null
  nodeMetadata: NodeMetadata | null
}

// ============================================================================
// Export Configuration
// ============================================================================

export interface ExportConfig {
  format: 'png' | 'svg' | 'json'
  includeMetadata?: boolean
  imageQuality?: number // 0-1 for PNG
}

// ============================================================================
// Utility Types
// ============================================================================

export type CacheKey = string // Format: "query:{filters}:{depth}"
export type NodeId = string
export type EdgeId = string
```

---

## 4. Pinia Store Specification

Create `/src/neurogarden/src/stores/knowledgeGraph.ts`:

```typescript
/**
 * Knowledge Graph Pinia Store
 *
 * Manages state, caching, and API communication for the Knowledge Graph Explorer
 */

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type {
  GraphData,
  GraphNode,
  GraphEdge,
  GraphFilters,
  LayoutType,
  NodeMetadata,
  KnowledgeGraphQueryParams,
  KnowledgeGraphResponse,
  ExpandNodeResponse,
  SearchGraphResponse,
  ConceptType,
  RelationshipType
} from '@/types/knowledgeGraph'
import { cortexAPI } from '@/services/cortex-api'

const CACHE_TTL = 5 * 60 * 1000 // 5 minutes

export const useKnowledgeGraphStore = defineStore('knowledgeGraph', () => {
  // ============================================================================
  // State
  // ============================================================================

  const graphData = ref<GraphData | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)
  const layout = ref<LayoutType>('fcose')

  const filters = ref<GraphFilters>({
    conceptTypes: ['domain', 'category', 'topic', 'entity'],
    relationshipTypes: [],
    maxDepth: 2,
    searchQuery: ''
  })

  const selectedNode = ref<GraphNode | null>(null)
  const selectedEdge = ref<GraphEdge | null>(null)
  const selectedNodeMetadata = ref<NodeMetadata | null>(null)
  const highlightedPath = ref<string[] | null>(null)

  // Cache
  const cachedQueries = ref(new Map<string, GraphData>())
  const cacheTimestamps = ref(new Map<string, number>())

  // ============================================================================
  // Computed Properties
  // ============================================================================

  const filteredGraphData = computed(() => {
    if (!graphData.value) return null

    const { conceptTypes, relationshipTypes, minDecay, searchQuery } = filters.value

    // Filter nodes
    let filteredNodes = graphData.value.nodes.filter(node => {
      // Concept type filter
      if (!conceptTypes.includes(node.type)) return false

      // Decay filter
      if (minDecay !== undefined && node.decay !== undefined) {
        if (node.decay < minDecay) return false
      }

      // Search filter
      if (searchQuery && searchQuery.length >= 2) {
        const query = searchQuery.toLowerCase()
        if (!node.label.toLowerCase().includes(query)) return false
      }

      return true
    })

    // Get filtered node IDs
    const nodeIds = new Set(filteredNodes.map(n => n.id))

    // Filter edges
    let filteredEdges = graphData.value.edges.filter(edge => {
      // Must connect to visible nodes
      if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) return false

      // Relationship type filter
      if (relationshipTypes.length > 0) {
        if (!relationshipTypes.includes(edge.type)) return false
      }

      return true
    })

    return {
      nodes: filteredNodes,
      edges: filteredEdges
    }
  })

  const nodeCount = computed(() => graphData.value?.nodes.length ?? 0)
  const edgeCount = computed(() => graphData.value?.edges.length ?? 0)

  // ============================================================================
  // Actions
  // ============================================================================

  /**
   * Load full knowledge graph
   */
  async function loadFullGraph(params?: KnowledgeGraphQueryParams) {
    const cacheKey = generateCacheKey('full', params)

    // Check cache
    const cached = getFromCache(cacheKey)
    if (cached) {
      graphData.value = cached
      return
    }

    loading.value = true
    error.value = null

    try {
      const response = await cortexAPI.get<KnowledgeGraphResponse>('/api/knowledge-graph', {
        params: {
          maxDepth: filters.value.maxDepth,
          ...params
        }
      })

      graphData.value = response.data.graphData
      setCache(cacheKey, response.data.graphData)
    } catch (err) {
      console.error('Failed to load knowledge graph:', err)
      error.value = 'Failed to load knowledge graph. Please try again.'
    } finally {
      loading.value = false
    }
  }

  /**
   * Load contextual graph for a specific document
   */
  async function loadContextualGraph(contentId: string) {
    const cacheKey = generateCacheKey('contextual', { contentId })

    // Check cache
    const cached = getFromCache(cacheKey)
    if (cached) {
      graphData.value = cached
      return
    }

    loading.value = true
    error.value = null

    try {
      const response = await cortexAPI.get<KnowledgeGraphResponse>('/api/knowledge-graph', {
        params: {
          contentId,
          maxDepth: filters.value.maxDepth
        }
      })

      graphData.value = response.data.graphData
      setCache(cacheKey, response.data.graphData)
    } catch (err) {
      console.error('Failed to load contextual graph:', err)
      error.value = 'Failed to load contextual graph. Please try again.'
    } finally {
      loading.value = false
    }
  }

  /**
   * Expand a node to show more connections
   */
  async function expandNode(nodeId: string) {
    if (!graphData.value) return

    loading.value = true

    try {
      const response = await cortexAPI.post<ExpandNodeResponse>('/api/knowledge-graph/expand', {
        nodeId,
        maxDepth: 1,
        filters: filters.value
      })

      // Merge new data with existing
      const existingNodeIds = new Set(graphData.value.nodes.map(n => n.id))
      const existingEdgeIds = new Set(graphData.value.edges.map(e => e.id))

      const newNodes = response.data.newNodes.filter(n => !existingNodeIds.has(n.id))
      const newEdges = response.data.newEdges.filter(e => !existingEdgeIds.has(e.id))

      graphData.value = {
        nodes: [...graphData.value.nodes, ...newNodes],
        edges: [...graphData.value.edges, ...newEdges]
      }

      // Clear cache since data changed
      clearCache()
    } catch (err) {
      console.error('Failed to expand node:', err)
      error.value = 'Failed to expand node. Please try again.'
    } finally {
      loading.value = false
    }
  }

  /**
   * Search the graph
   */
  async function searchGraph(query: string) {
    if (query.length < 2) {
      filters.value.searchQuery = ''
      return
    }

    try {
      const response = await cortexAPI.get<SearchGraphResponse>('/api/knowledge-graph/search', {
        params: {
          query,
          limit: 20
        }
      })

      // Update search query filter
      filters.value.searchQuery = query

      // If there are results, highlight them
      if (response.data.results.length > 0) {
        const resultIds = response.data.results.map(r => r.id)
        highlightedPath.value = resultIds
      }
    } catch (err) {
      console.error('Search failed:', err)
    }
  }

  /**
   * Select a node and load its metadata
   */
  async function selectNode(node: GraphNode | null) {
    selectedNode.value = node
    selectedEdge.value = null
    highlightedPath.value = null

    if (node) {
      // Load detailed metadata
      try {
        const response = await cortexAPI.get<NodeMetadata>(`/api/knowledge-graph/nodes/${node.id}/metadata`)
        selectedNodeMetadata.value = response.data
      } catch (err) {
        console.error('Failed to load node metadata:', err)
        selectedNodeMetadata.value = null
      }
    } else {
      selectedNodeMetadata.value = null
    }
  }

  /**
   * Select an edge
   */
  function selectEdge(edge: GraphEdge | null) {
    selectedEdge.value = edge
    selectedNode.value = null
    selectedNodeMetadata.value = null
    highlightedPath.value = null
  }

  /**
   * Navigate to a node (select and center)
   */
  function navigateToNode(nodeId: string) {
    const node = graphData.value?.nodes.find(n => n.id === nodeId)
    if (node) {
      selectNode(node)
      // Cytoscape centering would be handled by the renderer component
    }
  }

  /**
   * Set filters
   */
  function setFilters(newFilters: Partial<GraphFilters>) {
    filters.value = { ...filters.value, ...newFilters }
  }

  /**
   * Reset filters to default
   */
  function resetFilters() {
    filters.value = {
      conceptTypes: ['domain', 'category', 'topic', 'entity'],
      relationshipTypes: [],
      maxDepth: 2,
      searchQuery: ''
    }
    highlightedPath.value = null
  }

  /**
   * Set layout
   */
  function setLayout(newLayout: LayoutType) {
    layout.value = newLayout
  }

  /**
   * Reset view (clear selections, reset zoom)
   */
  function resetView() {
    selectedNode.value = null
    selectedEdge.value = null
    selectedNodeMetadata.value = null
    highlightedPath.value = null
  }

  /**
   * Export graph
   */
  async function exportGraph(format: 'png' | 'svg' | 'json') {
    if (!graphData.value) return

    if (format === 'json') {
      const dataStr = JSON.stringify(graphData.value, null, 2)
      const blob = new Blob([dataStr], { type: 'application/json' })
      downloadBlob(blob, 'knowledge-graph.json')
    } else {
      // PNG/SVG export would be handled by the renderer component (Cytoscape.js)
      console.log('Image export requires renderer component implementation')
    }
  }

  /**
   * Clear error
   */
  function clearError() {
    error.value = null
  }

  // ============================================================================
  // Cache Helpers
  // ============================================================================

  function generateCacheKey(type: string, params?: any): string {
    const paramsStr = params ? JSON.stringify(params) : ''
    return `${type}:${paramsStr}:${filters.value.maxDepth}`
  }

  function getFromCache(key: string): GraphData | null {
    const timestamp = cacheTimestamps.value.get(key)
    if (!timestamp || Date.now() - timestamp > CACHE_TTL) {
      return null
    }
    return cachedQueries.value.get(key) || null
  }

  function setCache(key: string, data: GraphData) {
    cachedQueries.value.set(key, data)
    cacheTimestamps.value.set(key, Date.now())
  }

  function clearCache() {
    cachedQueries.value.clear()
    cacheTimestamps.value.clear()
  }

  // ============================================================================
  // Utility Helpers
  // ============================================================================

  function downloadBlob(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  // ============================================================================
  // Return Public API
  // ============================================================================

  return {
    // State
    graphData,
    loading,
    error,
    layout,
    filters,
    selectedNode,
    selectedEdge,
    selectedNodeMetadata,
    highlightedPath,

    // Computed
    filteredGraphData,
    nodeCount,
    edgeCount,

    // Actions
    loadFullGraph,
    loadContextualGraph,
    expandNode,
    searchGraph,
    selectNode,
    selectEdge,
    navigateToNode,
    setFilters,
    resetFilters,
    setLayout,
    resetView,
    exportGraph,
    clearError
  }
})
```

---

## 5. API Endpoint Specifications

### 5.1 GET /api/knowledge-graph

**Purpose**: Query the knowledge graph with filters

**Request**:
```typescript
GET /api/knowledge-graph?contentId=uuid&maxDepth=2&conceptTypes=entity,topic

Query Parameters:
- contentId?: string        // For contextual mode
- conceptIds?: string[]     // Comma-separated list
- maxDepth?: number         // 1-5 (default: 2)
- filters?: {
    conceptTypes?: ConceptType[]
    relationshipTypes?: RelationshipType[]
    minDecay?: number
  }
- limit?: number            // Max nodes to return (default: 1000)
```

**Response**:
```typescript
{
  "graphData": {
    "nodes": [
      {
        "id": "concept-uuid-1",
        "label": "Machine Learning",
        "type": "topic",
        "properties": {
          "description": "...",
          "createdAt": "2025-09-15T10:00:00Z"
        },
        "level": 2,
        "decay": 0.85
      }
    ],
    "edges": [
      {
        "id": "edge-uuid-1",
        "source": "concept-uuid-1",
        "target": "concept-uuid-2",
        "type": "hierarchical",
        "sourceLabel": "Machine Learning",
        "targetLabel": "Neural Networks",
        "properties": {
          "weight": 0.9
        },
        "weight": 0.9
      }
    ]
  },
  "statistics": {
    "totalNodes": 247,
    "totalEdges": 489,
    "conceptTypeCounts": {
      "domain": 3,
      "category": 12,
      "topic": 45,
      "entity": 187
    },
    "relationshipTypeCounts": {
      "hierarchical": 89,
      "associative": 156,
      ...
    }
  },
  "cached": true,
  "queryTime": 45 // milliseconds
}
```

**Backend Implementation** (`/src/cortex/api/routes/knowledge_graph.py`):
```python
@router.get('/knowledge-graph')
async def get_knowledge_graph(
    content_id: Optional[str] = None,
    concept_ids: Optional[str] = None,
    max_depth: int = 2,
    filters: Optional[dict] = None,
    limit: int = 1000
):
    """
    Query knowledge graph with filters

    Uses Redis caching (5min TTL) and Neo4j for graph traversal
    """
    # Generate cache key
    cache_key = f"kg:{content_id}:{concept_ids}:{max_depth}:{json.dumps(filters)}"

    # Check Redis cache
    cached = await redis_client.get(cache_key)
    if cached:
        return {
            **json.loads(cached),
            "cached": True
        }

    # Build Neo4j query
    if content_id:
        # Contextual query - concepts from specific document
        cypher = """
        MATCH (d:Document {id: $content_id})-[:CONTAINS]->(c:Chunk)-[:MENTIONS]->(concept:Concept)
        WITH concept, count(c) as mention_count
        MATCH path = (concept)-[r:RELATED_TO*1..$max_depth]-(related:Concept)
        WHERE all(node in nodes(path) WHERE node.type IN $concept_types)
        RETURN concept, related, r, mention_count
        LIMIT $limit
        """
    else:
        # Full graph query
        cypher = """
        MATCH (concept:Concept)
        WHERE concept.type IN $concept_types
        OPTIONAL MATCH path = (concept)-[r:RELATED_TO*1..$max_depth]-(related:Concept)
        WHERE all(node in nodes(path) WHERE node.type IN $concept_types)
        RETURN concept, related, r
        LIMIT $limit
        """

    # Execute query
    result = await neo4j_session.run(cypher, {
        "content_id": content_id,
        "max_depth": max_depth,
        "concept_types": filters.get("conceptTypes", ["domain", "category", "topic", "entity"]),
        "limit": limit
    })

    # Process results
    nodes = []
    edges = []
    node_ids = set()

    async for record in result:
        # Extract nodes and edges
        # ... (processing logic)

    graph_data = {
        "graphData": {
            "nodes": nodes,
            "edges": edges
        },
        "statistics": calculate_statistics(nodes, edges),
        "cached": False,
        "queryTime": query_time_ms
    }

    # Cache result
    await redis_client.setex(cache_key, 300, json.dumps(graph_data))  # 5min TTL

    return graph_data
```

---

### 5.2 POST /api/knowledge-graph/expand

**Purpose**: Expand a node to show additional connections

**Request**:
```typescript
POST /api/knowledge-graph/expand

Body:
{
  "nodeId": "concept-uuid",
  "maxDepth": 1,
  "filters": {
    "conceptTypes": ["entity", "topic"],
    "relationshipTypes": ["associative", "hierarchical"]
  }
}
```

**Response**:
```typescript
{
  "newNodes": [
    // Array of GraphNode objects not in current view
  ],
  "newEdges": [
    // Array of GraphEdge objects connecting to existing nodes
  ]
}
```

**Backend Implementation**:
```python
@router.post('/knowledge-graph/expand')
async def expand_node(request: ExpandNodeRequest):
    """
    Expand a node to show additional connections
    """
    cypher = """
    MATCH (source:Concept {id: $node_id})
    MATCH path = (source)-[r:RELATED_TO*1..$max_depth]-(target:Concept)
    WHERE target.type IN $concept_types
      AND type(r) IN $relationship_types
    RETURN target, relationships(path) as rels
    """

    result = await neo4j_session.run(cypher, {
        "node_id": request.node_id,
        "max_depth": request.max_depth,
        "concept_types": request.filters.get("conceptTypes", []),
        "relationship_types": request.filters.get("relationshipTypes", [])
    })

    # Process and return new nodes/edges
    # ... (implementation)

    return {
        "newNodes": new_nodes,
        "newEdges": new_edges
    }
```

---

### 5.3 GET /api/knowledge-graph/search

**Purpose**: Search concepts by name (autocomplete)

**Request**:
```typescript
GET /api/knowledge-graph/search?query=machine&limit=20&fuzzy=true
```

**Response**:
```typescript
{
  "results": [
    {
      "id": "concept-uuid-1",
      "label": "Machine Learning",
      "type": "topic",
      "score": 0.95,
      "highlightedLabel": "<mark>Machine</mark> Learning"
    }
  ],
  "totalMatches": 47
}
```

**Backend Implementation**:
```python
@router.get('/knowledge-graph/search')
async def search_graph(
    query: str,
    limit: int = 20,
    fuzzy: bool = False
):
    """
    Search concepts by name

    Uses Neo4j full-text index for fast searching
    """
    if fuzzy:
        cypher = """
        CALL db.index.fulltext.queryNodes('conceptSearch', $query + '~')
        YIELD node, score
        RETURN node, score
        ORDER BY score DESC
        LIMIT $limit
        """
    else:
        cypher = """
        MATCH (concept:Concept)
        WHERE concept.label CONTAINS $query
        RETURN concept, 1.0 as score
        ORDER BY length(concept.label)
        LIMIT $limit
        """

    result = await neo4j_session.run(cypher, {
        "query": query,
        "limit": limit
    })

    results = []
    async for record in result:
        node = record["node"]
        score = record["score"]

        # Highlight matched text
        highlighted = highlight_text(node["label"], query)

        results.append({
            "id": node["id"],
            "label": node["label"],
            "type": node["type"],
            "score": score,
            "highlightedLabel": highlighted
        })

    return {
        "results": results,
        "totalMatches": len(results)
    }
```

---

### 5.4 GET /api/knowledge-graph/nodes/:nodeId/metadata

**Purpose**: Get detailed metadata for a specific node

**Request**:
```typescript
GET /api/knowledge-graph/nodes/concept-uuid/metadata
```

**Response**:
```typescript
{
  "connections": [
    {
      "id": "concept-uuid-2",
      "label": "Neural Networks",
      "type": "topic",
      "relationship": "hierarchical",
      "direction": "outgoing"
    }
  ],
  "documents": [
    {
      "id": "doc-uuid",
      "title": "Introduction to Machine Learning",
      "mentionCount": 12,
      "lastMentionDate": "2025-09-15T10:00:00Z"
    }
  ],
  "metrics": {
    "degree": 15,
    "inDegree": 8,
    "outDegree": 7,
    "betweenness": 0.034,
    "closeness": 0.456,
    "clustering": 0.678
  },
  "hierarchy": {
    "domain": "Computer Science",
    "category": "Artificial Intelligence",
    "topic": "Machine Learning",
    "entity": null
  }
}
```

**Backend Implementation**:
```python
@router.get('/knowledge-graph/nodes/{node_id}/metadata')
async def get_node_metadata(node_id: str):
    """
    Get detailed metadata for a node
    """
    # Query connections
    connections_query = """
    MATCH (source:Concept {id: $node_id})-[r:RELATED_TO]-(target:Concept)
    RETURN target, type(r) as rel_type,
           CASE WHEN startNode(r) = source THEN 'outgoing' ELSE 'incoming' END as direction
    """

    # Query related documents
    documents_query = """
    MATCH (concept:Concept {id: $node_id})<-[:MENTIONS]-(chunk:Chunk)<-[:CONTAINS]-(doc:Document)
    WITH doc, count(chunk) as mention_count, max(chunk.created_at) as last_mention
    RETURN doc, mention_count, last_mention
    ORDER BY mention_count DESC
    LIMIT 10
    """

    # Query hierarchy
    hierarchy_query = """
    MATCH path = (entity:Concept {id: $node_id})-[:PART_OF*0..3]->(ancestor:Concept)
    RETURN [node in nodes(path) | {type: node.type, label: node.label}] as hierarchy
    """

    # Calculate graph metrics using Neo4j GDS
    metrics_query = """
    MATCH (n:Concept {id: $node_id})
    CALL gds.betweenness.stream('conceptGraph')
    YIELD nodeId, score as betweenness
    WHERE gds.util.asNode(nodeId) = n
    RETURN
      n.degree as degree,
      n.inDegree as inDegree,
      n.outDegree as outDegree,
      betweenness,
      n.closeness as closeness,
      n.clustering as clustering
    """

    # Execute queries in parallel
    connections_result, documents_result, hierarchy_result, metrics_result = await asyncio.gather(
        neo4j_session.run(connections_query, {"node_id": node_id}),
        neo4j_session.run(documents_query, {"node_id": node_id}),
        neo4j_session.run(hierarchy_query, {"node_id": node_id}),
        neo4j_session.run(metrics_query, {"node_id": node_id})
    )

    # Process results
    # ... (implementation)

    return metadata
```

---

## 6. Component Interaction Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                     KnowledgeGraphExplorer.vue                      │
│  (Container - Orchestrates all child components)                    │
└──────────┬──────────────────────────────┬───────────────────────────┘
           │                              │
           ├──────────────┐               │
           │              │               │
           ▼              ▼               ▼
┌────────────────┐  ┌──────────────┐  ┌─────────────────┐
│ KnowledgeGraph │  │ KnowledgeGraph│  │ KnowledgeGraph  │
│ Controls.vue   │  │ Renderer.vue │  │ Details.vue     │
│ (Left Sidebar) │  │ (Center)     │  │ (Right Sidebar) │
└────────┬───────┘  └──────┬───────┘  └─────────┬───────┘
         │                 │                     │
         │ Emit:           │ Emit:              │ Emit:
         │ filterChange    │ nodeSelect         │ navigate
         │ layoutChange    │ edgeSelect         │ close
         │ search          │ nodeExpand         │
         │                 │                     │
         └─────────────────┴─────────────────────┘
                           │
                           ▼
                 ┌─────────────────┐
                 │ knowledgeGraph  │
                 │ Store (Pinia)   │
                 └────────┬────────┘
                          │
      ┌──────────────────┬┴────────────────┬──────────────────┐
      │                  │                 │                  │
      ▼                  ▼                 ▼                  ▼
┌──────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐
│ State    │  │ Computed     │  │ Actions      │  │ Cache        │
│          │  │              │  │              │  │              │
│ graphData│  │ filteredGraph│  │ loadFullGraph│  │ cachedQueries│
│ loading  │  │ Data         │  │ expandNode   │  │ timestamps   │
│ filters  │  │ nodeCount    │  │ searchGraph  │  │ (5min TTL)   │
│ selected │  │ edgeCount    │  │ selectNode   │  │              │
└──────────┘  └──────────────┘  └──────────────┘  └──────────────┘
                          │
                          ▼
              ┌────────────────────┐
              │ Cortex API         │
              │ (cortex-api.ts)    │
              └────────┬───────────┘
                       │
       ┌───────────────┼───────────────┐
       │               │               │
       ▼               ▼               ▼
┌─────────────┐ ┌─────────────┐ ┌──────────────┐
│ GET         │ │ POST        │ │ GET          │
│ /knowledge- │ │ /knowledge- │ │ /knowledge-  │
│ graph       │ │ graph/expand│ │ graph/search │
└──────┬──────┘ └──────┬──────┘ └──────┬───────┘
       │               │               │
       ▼               ▼               ▼
┌───────────────────────────────────────────┐
│        Backend API Server                 │
│        (Node.js + Express)                │
└────────────────┬──────────────────────────┘
                 │
    ┌────────────┼────────────┐
    │            │            │
    ▼            ▼            ▼
┌─────────┐ ┌────────┐ ┌──────────┐
│ Neo4j   │ │ Redis  │ │ PostgreSQL│
│ (Graph) │ │(Cache) │ │(Metadata) │
└─────────┘ └────────┘ └──────────┘
```

---

## 7. Key Implementation Notes

### 7.1 Performance Optimizations

1. **Two-tier Caching**:
   - Backend Redis cache (5min TTL) for Neo4j queries
   - Frontend Pinia computed properties for client-side filtering

2. **Virtualization** (for 500+ nodes):
   - Use Cytoscape.js Level-of-Detail (LOD) plugin
   - Progressive rendering: show high-priority nodes first

3. **Batch Updates**:
   - Queue graph updates (10 updates per 100ms)
   - Throttle layout recalculations

4. **Lazy Loading**:
   - Initial load: Show 100-200 most important nodes
   - Expand on-demand via double-click or "Expand" button

### 7.2 Accessibility Requirements

1. **Keyboard Navigation**:
   - Tab through controls, nodes, edges
   - Enter/Space to select
   - Arrow keys to navigate graph

2. **Screen Reader Support**:
   - ARIA labels for all interactive elements
   - Live region announcements for state changes
   - Semantic HTML structure

3. **Focus Management**:
   - Visible focus indicators (2px blue outline)
   - Restore focus after modal/dialog close
   - Focus trap in sidebars

### 7.3 Responsive Design

- **Desktop (1024px+)**: Full 3-column layout
- **Tablet (768-1024px)**: Controls and Details as overlays
- **Mobile (<768px)**: Not supported (show "Use desktop" message)

---

## 8. Testing Strategy

### 8.1 Unit Tests

```typescript
// Test Pinia store
describe('useKnowledgeGraphStore', () => {
  it('should filter nodes by concept type', () => {
    const store = useKnowledgeGraphStore()
    store.graphData = mockGraphData
    store.setFilters({ conceptTypes: ['entity'] })

    expect(store.filteredGraphData.nodes).toHaveLength(489)
    expect(store.filteredGraphData.nodes.every(n => n.type === 'entity')).toBe(true)
  })

  it('should cache queries for 5 minutes', async () => {
    const store = useKnowledgeGraphStore()
    await store.loadFullGraph()

    const firstLoad = Date.now()
    await store.loadFullGraph() // Should use cache
    const secondLoad = Date.now()

    expect(secondLoad - firstLoad).toBeLessThan(100) // Cache hit is fast
  })
})
```

### 8.2 Integration Tests

```typescript
// Test API integration
describe('Knowledge Graph API', () => {
  it('should return graph data with statistics', async () => {
    const response = await request(app)
      .get('/api/knowledge-graph')
      .query({ maxDepth: 2, limit: 100 })
      .expect(200)

    expect(response.body.graphData.nodes).toBeDefined()
    expect(response.body.statistics.totalNodes).toBeGreaterThan(0)
    expect(response.body.cached).toBe(false)
  })
})
```

### 8.3 E2E Tests

```typescript
// Test user workflow
test('User can explore knowledge graph', async ({ page }) => {
  await page.goto('/knowledge-graph')

  // Wait for graph to load
  await page.waitForSelector('.cytoscape-container')

  // Click a node
  await page.click('[data-node-id="concept-uuid-1"]')

  // Check details panel opens
  await expect(page.locator('.kg-details')).toContainText('Machine Learning')

  // Expand node
  await page.click('button:has-text("Expand Connections")')

  // Verify more nodes appear
  const initialNodeCount = await page.locator('[data-node]').count()
  await page.waitForTimeout(1000)
  const finalNodeCount = await page.locator('[data-node]').count()
  expect(finalNodeCount).toBeGreaterThan(initialNodeCount)
})
```

---

## 9. Next Steps

1. **Frontend Implementation** (Week 1):
   - Create component files in `/src/neurogarden/src/components/KnowledgeGraph/`
   - Implement TypeScript types
   - Build Pinia store with caching

2. **Backend API** (Week 1-2):
   - Implement 4 API endpoints in `/src/cortex/api/routes/knowledge_graph.py`
   - Add Redis caching layer
   - Create Neo4j full-text index for search

3. **Integration** (Week 2):
   - Wire up components to store
   - Connect store to API
   - Test data flow

4. **Polish & Testing** (Week 3):
   - E2E tests with Playwright
   - Performance optimization
   - Accessibility audit
   - Documentation

---

## 10. Conclusion

This component specification provides a complete blueprint for implementing the Knowledge Graph Explorer. Key design decisions:

1. **Cytoscape.js over custom canvas** - Better performance and features
2. **Two-tier caching** - Fast client-side filtering with server caching
3. **Reuse SYNAP-56 patterns** - Proven component architecture
4. **Progressive enhancement** - Start with core features, add advanced later
5. **Accessibility-first** - WCAG 2.1 AA compliance built-in

**Estimated Timeline**: 3-4 weeks for MVP with core features.

**Dependencies**: None (all libraries already installed).

**Risk Level**: Low (proven technology stack, clear requirements).

---

**Document Status**: Ready for Implementation
**Next Phase**: Frontend Developer → Implement Components
**Review Date**: 2025-10-03
