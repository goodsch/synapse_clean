<template>
  <div
    class="pathway-visualization h-full flex flex-col bg-white"
    role="region"
    aria-label="Neural pathway visualization"
  >
    <!-- Header -->
    <header class="pathway-header border-b border-gray-200 p-4">
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-xl font-semibold text-gray-900">Neural Pathways</h2>
          <p class="text-sm text-gray-600 mt-1">
            {{ nodeCount }} concepts · {{ edgeCount }} pathways
          </p>
        </div>

        <div class="flex items-center gap-2">
          <button
            @click="showControls = !showControls"
            @keydown.enter="showControls = !showControls"
            @keydown.space.prevent="showControls = !showControls"
            class="px-3 py-2 text-sm bg-gray-100 hover:bg-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
            :aria-label="showControls ? 'Hide controls' : 'Show controls'"
            :aria-expanded="showControls"
            type="button"
          >
            {{ showControls ? 'Hide' : 'Show' }} Controls
          </button>

          <button
            @click="showLegend = !showLegend"
            @keydown.enter="showLegend = !showLegend"
            @keydown.space.prevent="showLegend = !showLegend"
            class="px-3 py-2 text-sm bg-gray-100 hover:bg-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
            :aria-label="showLegend ? 'Hide legend' : 'Show legend'"
            :aria-expanded="showLegend"
            type="button"
          >
            {{ showLegend ? 'Hide' : 'Show' }} Legend
          </button>

          <button
            @click="toggleFullscreen"
            @keydown.enter="toggleFullscreen"
            @keydown.space.prevent="toggleFullscreen"
            class="px-3 py-2 text-sm bg-primary-600 text-white hover:bg-primary-700 rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
            :aria-label="isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'"
            type="button"
          >
            <svg
              v-if="!isFullscreen"
              class="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4"
              />
            </svg>
            <svg
              v-else
              class="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>
      </div>
    </header>

    <!-- Main Content Area -->
    <div class="pathway-content flex-1 flex overflow-hidden">
      <!-- Left Sidebar - Controls -->
      <Transition name="slide-right">
        <aside
          v-if="showControls"
          class="controls-panel w-80 border-r border-gray-200 overflow-y-auto"
          role="complementary"
          aria-label="Visualization controls"
        >
          <PathwayControls
            @filter-change="handleFilterChange"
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
            <div
              class="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"
              aria-label="Loading pathways"
            ></div>
            <p class="mt-4 text-gray-600">Loading neural pathways...</p>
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
              @keydown.enter="retryLoad"
              @keydown.space.prevent="retryLoad"
              class="mt-4 px-4 py-2 bg-primary-600 text-white rounded hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500"
              type="button"
            >
              Retry
            </button>
          </div>
        </div>

        <!-- Graph Component -->
        <PathwayGraph
          v-else
          :graph-data="filteredGraphData"
          :selected-node="selectedNode"
          :selected-edge="selectedEdge"
          @node-select="handleNodeSelect"
          @edge-select="handleEdgeSelect"
        />
      </main>

      <!-- Right Sidebar - Details & Legend -->
      <aside
        class="details-panel w-96 border-l border-gray-200 flex flex-col overflow-hidden"
        role="complementary"
        aria-label="Details and legend"
      >
        <!-- Legend -->
        <Transition name="slide-down">
          <div v-if="showLegend" class="legend-section border-b border-gray-200">
            <PathwayLegend />
          </div>
        </Transition>

        <!-- Details Panel -->
        <div class="details-section flex-1 overflow-y-auto">
          <PathwayDetails
            :selected-node="selectedNode"
            :selected-edge="selectedEdge"
            @close="clearSelection"
          />
        </div>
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
import { ref, computed, onMounted, watch } from 'vue'
import { usePathwayStore } from '../../stores/pathway'
import PathwayGraph from './PathwayGraph.vue'
import PathwayControls from './PathwayControls.vue'
import PathwayLegend from './PathwayLegend.vue'
import PathwayDetails from './PathwayDetails.vue'
import type { GraphNode, GraphEdge, PathwayFilters } from '../../stores/pathway'

const props = defineProps<{
  contentId?: string
}>()

const pathwayStore = usePathwayStore()
const announcer = ref<HTMLElement>()

// UI State
const showControls = ref(true)
const showLegend = ref(true)
const isFullscreen = ref(false)

// Store Computed
const loading = computed(() => pathwayStore.loading)
const error = computed(() => pathwayStore.error)
const filteredGraphData = computed(() => pathwayStore.filteredGraphData)
const selectedNode = computed(() => pathwayStore.selectedNode)
const selectedEdge = computed(() => pathwayStore.selectedEdge)
const nodeCount = computed(() => pathwayStore.nodeCount)
const edgeCount = computed(() => pathwayStore.edgeCount)

// Methods
async function loadPathways() {
  try {
    if (props.contentId) {
      await pathwayStore.loadPathwaysForContent(props.contentId)
      announce(`Loaded ${nodeCount.value} concepts and ${edgeCount.value} pathways`)
    } else {
      await pathwayStore.queryPathways()
      announce(`Loaded ${nodeCount.value} concepts and ${edgeCount.value} pathways`)
    }
  } catch (err) {
    console.error('Failed to load pathways:', err)
    announce('Failed to load pathways. Please try again.')
  }
}

function retryLoad() {
  pathwayStore.clearError()
  loadPathways()
}

function handleFilterChange(filters: Partial<PathwayFilters>) {
  pathwayStore.setFilters(filters)
  announce(`Filters updated. Showing ${nodeCount.value} concepts and ${edgeCount.value} pathways`)
}

function handleResetView() {
  pathwayStore.resetView()
  pathwayStore.resetFilters()
  announce('View and filters reset')
}

function handleNodeSelect(node: GraphNode | null) {
  pathwayStore.selectNode(node)
  if (node) {
    announce(`Selected concept: ${node.label}`)
  }
}

function handleEdgeSelect(edge: GraphEdge | null) {
  pathwayStore.selectEdge(edge)
  if (edge) {
    announce(`Selected pathway: ${edge.type} relationship`)
  }
}

function clearSelection() {
  pathwayStore.selectNode(null)
  pathwayStore.selectEdge(null)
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
  // TODO: Implement export functionality
  announce(`Exporting as ${format.toUpperCase()}`)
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
  loadPathways()

  // Listen for fullscreen changes
  document.addEventListener('fullscreenchange', () => {
    isFullscreen.value = !!document.fullscreenElement
  })
})

// Watch for content changes
watch(() => props.contentId, () => {
  if (props.contentId) {
    loadPathways()
  }
})
</script>

<style scoped>
.pathway-visualization {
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
  max-height: 300px;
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
  .transition-all,
  [class*="transition"] {
    transition: none !important;
  }

  .animate-spin {
    animation: none !important;
  }
}
</style>
