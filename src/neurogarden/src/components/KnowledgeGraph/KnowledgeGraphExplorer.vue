<template>
  <div
    class="knowledge-graph-explorer h-full flex flex-col bg-white"
    role="region"
    aria-label="Knowledge graph explorer"
  >
    <!-- Header -->
    <header class="graph-header border-b border-gray-200 p-4">
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-xl font-semibold text-gray-900">Knowledge Graph</h2>
          <p class="text-sm text-gray-600 mt-1">
            {{ nodeCount }} nodes · {{ edgeCount }} edges
            <span v-if="isConnected" class="ml-2 text-green-600" aria-label="Real-time updates active">
              ● Live
            </span>
          </p>
        </div>

        <div class="flex items-center gap-2">
          <button
            @click="showQueryBuilder = !showQueryBuilder"
            class="px-3 py-2 text-sm bg-gray-100 hover:bg-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
            :aria-label="showQueryBuilder ? 'Hide query builder' : 'Show query builder'"
            :aria-expanded="showQueryBuilder"
            type="button"
          >
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </button>

          <button
            @click="showControls = !showControls"
            class="px-3 py-2 text-sm bg-gray-100 hover:bg-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
            :aria-label="showControls ? 'Hide controls' : 'Show controls'"
            :aria-expanded="showControls"
            type="button"
          >
            {{ showControls ? 'Hide' : 'Show' }} Controls
          </button>

          <button
            @click="toggleFullscreen"
            class="px-3 py-2 text-sm bg-primary-600 text-white hover:bg-primary-700 rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
            :aria-label="isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'"
            type="button"
          >
            <svg v-if="!isFullscreen" class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
            </svg>
            <svg v-else class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>

      <!-- Query Builder -->
      <Transition name="slide-down">
        <div v-if="showQueryBuilder" class="mt-4">
          <QueryBuilder @query-submit="handleQuery" @query-clear="handleClearQuery" />
        </div>
      </Transition>
    </header>

    <!-- Main Content -->
    <div class="graph-content flex-1 flex overflow-hidden">
      <!-- Left Sidebar - Controls -->
      <Transition name="slide-right">
        <aside
          v-if="showControls"
          class="controls-panel w-80 border-r border-gray-200 overflow-y-auto"
          role="complementary"
          aria-label="Graph controls"
        >
          <GraphControls
            @filter-change="handleFilterChange"
            @layout-change="handleLayoutChange"
            @reset-view="handleResetView"
            @export="handleExport"
          />
        </aside>
      </Transition>

      <!-- Center - Graph Visualization -->
      <main class="graph-container flex-1 relative" role="main">
        <!-- Loading State -->
        <div
          v-if="loading"
          class="absolute inset-0 flex items-center justify-center bg-white bg-opacity-75 z-10"
          role="status"
          aria-live="polite"
        >
          <div class="text-center">
            <div class="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto" aria-label="Loading graph"></div>
            <p class="mt-4 text-gray-600">Loading knowledge graph...</p>
          </div>
        </div>

        <!-- Error State -->
        <div
          v-else-if="error"
          class="absolute inset-0 flex items-center justify-center"
          role="alert"
          aria-live="assertive"
        >
          <div class="text-center p-8">
            <p class="text-red-600 text-lg">{{ error }}</p>
            <button
              @click="retryLoad"
              class="mt-4 px-4 py-2 bg-primary-600 text-white rounded hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500"
              type="button"
            >
              Retry
            </button>
          </div>
        </div>

        <!-- Graph Visualization -->
        <GraphVisualization
          v-else
          :graph-data="filteredGraphData"
          :selected-node="selectedNode"
          :selected-edge="selectedEdge"
          :highlighted-nodes="highlightedNodes"
          :layout="layout"
          @node-select="handleNodeSelect"
          @edge-select="handleEdgeSelect"
          @node-expand="handleNodeExpand"
          @view-transform="handleViewTransform"
        />
      </main>

      <!-- Right Sidebar - Details -->
      <aside
        class="details-panel w-96 border-l border-gray-200 flex flex-col overflow-hidden"
        role="complementary"
        aria-label="Node and edge details"
      >
        <NodeDetails
          :selected-node="selectedNode"
          :selected-edge="selectedEdge"
          :neighbors="selectedNodeNeighbors"
          :statistics="statistics"
          @close="clearSelection"
          @node-select="handleNodeSelect"
          @expand="handleNodeExpand"
        />
      </aside>
    </div>

    <!-- Screen Reader Announcements -->
    <div
      ref="announcer"
      class="sr-only"
      role="status"
      aria-live="polite"
      aria-atomic="true"
    ></div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useKnowledgeGraphStore } from '../../stores/knowledgeGraph'
import type { KnowledgeGraphFilters, GraphLayout } from '../../stores/knowledgeGraph'
import GraphVisualization from './GraphVisualization.vue'
import GraphControls from './GraphControls.vue'
import NodeDetails from './NodeDetails.vue'
import QueryBuilder from './QueryBuilder.vue'

const graphStore = useKnowledgeGraphStore()
const announcer = ref<HTMLElement>()

// UI State
const showControls = ref(true)
const showQueryBuilder = ref(false)
const isFullscreen = ref(false)

// Store Computed
const loading = computed(() => graphStore.loading)
const error = computed(() => graphStore.error)
const filteredGraphData = computed(() => graphStore.filteredGraphData)
const selectedNode = computed(() => graphStore.selectedNode)
const selectedEdge = computed(() => graphStore.selectedEdge)
const highlightedNodes = computed(() => graphStore.highlightedNodes)
const selectedNodeNeighbors = computed(() => graphStore.selectedNodeNeighbors)
const nodeCount = computed(() => graphStore.nodeCount)
const edgeCount = computed(() => graphStore.edgeCount)
const layout = computed(() => graphStore.layout)
const statistics = computed(() => graphStore.statistics)
const isConnected = computed(() => graphStore.isConnected)

// Methods
async function loadGraph() {
  try {
    await graphStore.loadGraph()
    announce(`Loaded ${nodeCount.value} nodes and ${edgeCount.value} edges`)
  } catch (err) {
    console.error('Failed to load graph:', err)
    announce('Failed to load knowledge graph. Please try again.')
  }
}

function retryLoad() {
  graphStore.clearError()
  loadGraph()
}

async function handleQuery(query: string, options?: any) {
  try {
    await graphStore.queryGraph(query, options)
    announce(`Query executed. Showing ${nodeCount.value} nodes and ${edgeCount.value} edges`)
  } catch (err) {
    console.error('Query failed:', err)
    announce('Query failed. Please try again.')
  }
}

function handleClearQuery() {
  loadGraph()
}

function handleFilterChange(filters: Partial<KnowledgeGraphFilters>) {
  graphStore.setFilters(filters)
  announce(`Filters updated. Showing ${nodeCount.value} nodes and ${edgeCount.value} edges`)
}

function handleLayoutChange(newLayout: Partial<GraphLayout>) {
  graphStore.setLayout(newLayout)
  announce(`Layout changed to ${newLayout.type}`)
}

function handleResetView() {
  graphStore.resetView()
  graphStore.resetFilters()
  announce('View and filters reset')
}

function handleNodeSelect(node: any) {
  graphStore.selectNode(node)
  if (node) {
    announce(`Selected node: ${node.label}`)
  }
}

function handleEdgeSelect(edge: any) {
  graphStore.selectEdge(edge)
  if (edge) {
    announce(`Selected edge: ${edge.type} relationship`)
  }
}

async function handleNodeExpand(nodeId: string, depth = 1) {
  try {
    await graphStore.expandNode(nodeId, depth)
    announce(`Expanded node. Now showing ${nodeCount.value} nodes`)
  } catch (err) {
    console.error('Failed to expand node:', err)
    announce('Failed to expand node. Please try again.')
  }
}

function handleViewTransform(scale: number, position: { x: number; y: number }) {
  graphStore.setViewTransform(scale, position)
}

function clearSelection() {
  graphStore.selectNode(null)
  graphStore.selectEdge(null)
  announce('Selection cleared')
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

function handleExport(format: 'png' | 'svg' | 'json') {
  announce(`Exporting as ${format.toUpperCase()}`)
  // TODO: Implement export functionality
}

function announce(message: string) {
  if (announcer.value) {
    announcer.value.textContent = ''
    void announcer.value.offsetHeight
    announcer.value.textContent = message
  }
}

// Lifecycle
onMounted(() => {
  loadGraph()
  graphStore.connectWebSocket()

  document.addEventListener('fullscreenchange', () => {
    isFullscreen.value = !!document.fullscreenElement
  })
})

onUnmounted(() => {
  graphStore.disconnectWebSocket()
})
</script>

<style scoped>
.knowledge-graph-explorer {
  min-height: 600px;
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

.slide-down-enter-active,
.slide-down-leave-active {
  transition: max-height 0.3s ease, opacity 0.3s ease;
  overflow: hidden;
}

.slide-down-enter-from,
.slide-down-leave-to {
  max-height: 0;
  opacity: 0;
}

.slide-down-enter-to,
.slide-down-leave-from {
  max-height: 200px;
  opacity: 1;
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

/* Focus indicators */
button:focus-visible {
  outline: 2px solid #3b82f6;
  outline-offset: 2px;
}

/* Reduced motion support */
@media (prefers-reduced-motion: reduce) {
  .slide-right-enter-active,
  .slide-right-leave-active,
  .slide-down-enter-active,
  .slide-down-leave-active,
  [class*="transition"] {
    transition: none !important;
  }

  .animate-spin {
    animation: none !important;
  }
}
</style>
