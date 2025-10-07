<template>
  <div
    ref="container"
    class="graph-visualization relative w-full h-full bg-gray-50"
    role="img"
    :aria-label="`Knowledge graph with ${nodes.length} nodes and ${edges.length} edges`"
    tabindex="0"
    @keydown="handleKeyDown"
  >
    <!-- Canvas/SVG will be rendered here by vis-network -->
    <div ref="networkContainer" class="w-full h-full"></div>

    <!-- Mini Map -->
    <div
      v-if="showMiniMap"
      class="absolute bottom-4 right-4 w-48 h-32 bg-white border-2 border-gray-300 rounded shadow-lg"
      role="region"
      aria-label="Graph mini-map"
    >
      <canvas ref="miniMapCanvas" class="w-full h-full"></canvas>
    </div>

    <!-- Zoom Controls -->
    <div
      class="absolute top-4 right-4 flex flex-col gap-2"
      role="toolbar"
      aria-label="Zoom controls"
    >
      <button
        @click="zoomIn"
        class="p-2 bg-white border border-gray-300 rounded shadow hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-primary-500"
        aria-label="Zoom in"
        type="button"
      >
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
        </svg>
      </button>

      <button
        @click="zoomOut"
        class="p-2 bg-white border border-gray-300 rounded shadow hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-primary-500"
        aria-label="Zoom out"
        type="button"
      >
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 12H4" />
        </svg>
      </button>

      <button
        @click="fitToScreen"
        class="p-2 bg-white border border-gray-300 rounded shadow hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-primary-500"
        aria-label="Fit to screen"
        type="button"
      >
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
        </svg>
      </button>

      <button
        @click="centerGraph"
        class="p-2 bg-white border border-gray-300 rounded shadow hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-primary-500"
        aria-label="Center graph"
        type="button"
      >
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
        </svg>
      </button>
    </div>

    <!-- Node Context Menu -->
    <Transition name="fade">
      <div
        v-if="contextMenu.visible"
        :style="{
          position: 'absolute',
          left: contextMenu.x + 'px',
          top: contextMenu.y + 'px'
        }"
        class="bg-white border border-gray-300 rounded shadow-lg py-1 z-50"
        role="menu"
        @click.stop
      >
        <button
          @click="expandContextNode"
          class="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 focus:outline-none focus:bg-gray-100"
          role="menuitem"
          type="button"
        >
          Expand Node
        </button>
        <button
          @click="focusContextNode"
          class="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 focus:outline-none focus:bg-gray-100"
          role="menuitem"
          type="button"
        >
          Focus on Node
        </button>
        <button
          @click="hideContextNode"
          class="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-gray-100 focus:outline-none focus:bg-gray-100"
          role="menuitem"
          type="button"
        >
          Hide Node
        </button>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { Network } from 'vis-network/standalone'
import type { GraphNode, GraphEdge, GraphData, GraphLayout } from '../../stores/knowledgeGraph'

const props = defineProps<{
  graphData: GraphData
  selectedNode: GraphNode | null
  selectedEdge: GraphEdge | null
  highlightedNodes: Set<string>
  layout: GraphLayout
}>()

const emit = defineEmits<{
  'node-select': [node: GraphNode | null]
  'edge-select': [edge: GraphEdge | null]
  'node-expand': [nodeId: string, depth: number]
  'view-transform': [scale: number, position: { x: number; y: number }]
}>()

const container = ref<HTMLElement>()
const networkContainer = ref<HTMLElement>()
const miniMapCanvas = ref<HTMLCanvasElement>()
const showMiniMap = ref(true)

let network: Network | null = null

// Context menu state
const contextMenu = ref({
  visible: false,
  x: 0,
  y: 0,
  nodeId: null as string | null
})

// Computed
const nodes = computed(() => props.graphData.nodes)
const edges = computed(() => props.graphData.edges)

// Node type colors
const nodeColors: Record<string, string> = {
  concept: '#3b82f6',
  entity: '#10b981',
  topic: '#f59e0b',
  document: '#8b5cf6',
  author: '#ec4899',
  tag: '#6366f1'
}

// Edge type colors
const edgeColors: Record<string, string> = {
  relates_to: '#94a3b8',
  mentions: '#64748b',
  references: '#475569',
  derived_from: '#334155',
  supports: '#10b981',
  contradicts: '#ef4444',
  extends: '#3b82f6',
  similar_to: '#8b5cf6'
}

// Methods
function initializeNetwork() {
  if (!networkContainer.value) return

  const visNodes = nodes.value.map(node => ({
    id: node.id,
    label: node.label,
    title: node.properties.description || node.properties.name,
    color: {
      background: nodeColors[node.type] || '#94a3b8',
      border: props.selectedNode?.id === node.id ? '#000000' : '#ffffff',
      highlight: {
        background: nodeColors[node.type] || '#94a3b8',
        border: '#000000'
      }
    },
    size: calculateNodeSize(node),
    font: {
      size: 14,
      color: '#1f2937'
    },
    borderWidth: props.highlightedNodes.has(node.id) ? 3 : 1,
    opacity: props.highlightedNodes.size > 0 && !props.highlightedNodes.has(node.id) ? 0.3 : 1
  }))

  const visEdges = edges.value.map(edge => ({
    id: edge.id,
    from: edge.from,
    to: edge.to,
    label: edge.label || edge.type,
    title: `${edge.type} (strength: ${edge.properties.strength || 0})`,
    color: {
      color: edgeColors[edge.type] || '#94a3b8',
      highlight: '#000000',
      opacity: props.highlightedNodes.size > 0 &&
        (!props.highlightedNodes.has(edge.from) || !props.highlightedNodes.has(edge.to))
        ? 0.2
        : 0.8
    },
    width: calculateEdgeWidth(edge),
    arrows: {
      to: {
        enabled: true,
        scaleFactor: 0.5
      }
    },
    smooth: {
      type: 'cubicBezier',
      roundness: 0.5
    }
  }))

  const data = {
    nodes: visNodes,
    edges: visEdges
  }

  const options = getNetworkOptions()

  network = new Network(networkContainer.value, data, options)

  // Event listeners
  network.on('click', handleNetworkClick)
  network.on('doubleClick', handleNetworkDoubleClick)
  network.on('oncontext', handleNetworkContext)
  network.on('zoom', handleZoom)
  network.on('dragEnd', handleDragEnd)
}

function getNetworkOptions() {
  const layoutOptions =
    props.layout.type === 'hierarchical'
      ? {
          hierarchical: {
            enabled: true,
            direction: props.layout.direction || 'UD',
            sortMethod: 'directed',
            nodeSpacing: props.layout.spacing || 100,
            levelSeparation: props.layout.spacing || 150
          }
        }
      : props.layout.type === 'circular'
      ? {
          hierarchical: false
        }
      : {
          hierarchical: false
        }

  return {
    layout: layoutOptions,
    physics: {
      enabled: props.layout.type === 'force' || props.layout.type === 'spring',
      solver: props.layout.type === 'spring' ? 'barnesHut' : 'forceAtlas2Based',
      stabilization: {
        enabled: true,
        iterations: 1000,
        updateInterval: 25
      },
      barnesHut: {
        gravitationalConstant: -2000,
        centralGravity: 0.3,
        springLength: 150,
        springConstant: 0.04,
        damping: 0.09,
        avoidOverlap: 0.1
      }
    },
    interaction: {
      hover: true,
      navigationButtons: false,
      keyboard: {
        enabled: true,
        bindToWindow: false
      },
      multiselect: true,
      tooltipDelay: 200
    },
    nodes: {
      shape: 'dot',
      scaling: {
        min: 10,
        max: 30
      }
    },
    edges: {
      scaling: {
        min: 1,
        max: 5
      }
    }
  }
}

function calculateNodeSize(node: GraphNode): number {
  const baseSize = 15
  const weight = node.properties.weight || 1
  const count = node.properties.count || 1
  return baseSize + Math.log(count * weight) * 3
}

function calculateEdgeWidth(edge: GraphEdge): number {
  const baseWidth = 1
  const strength = edge.properties.strength || 0.5
  return baseWidth + strength * 3
}

function handleNetworkClick(params: any) {
  if (params.nodes.length > 0) {
    const nodeId = params.nodes[0]
    const node = nodes.value.find(n => n.id === nodeId)
    emit('node-select', node || null)
  } else if (params.edges.length > 0) {
    const edgeId = params.edges[0]
    const edge = edges.value.find(e => e.id === edgeId)
    emit('edge-select', edge || null)
  } else {
    emit('node-select', null)
    emit('edge-select', null)
  }

  contextMenu.value.visible = false
}

function handleNetworkDoubleClick(params: any) {
  if (params.nodes.length > 0) {
    const nodeId = params.nodes[0]
    emit('node-expand', nodeId, 1)
  }
}

function handleNetworkContext(params: any) {
  params.event.preventDefault()

  if (params.nodes.length > 0) {
    contextMenu.value = {
      visible: true,
      x: params.pointer.DOM.x,
      y: params.pointer.DOM.y,
      nodeId: params.nodes[0]
    }
  } else {
    contextMenu.value.visible = false
  }
}

function handleZoom() {
  if (!network) return

  const scale = network.getScale()
  const position = network.getViewPosition()
  emit('view-transform', scale, position)
}

function handleDragEnd() {
  if (!network) return

  const scale = network.getScale()
  const position = network.getViewPosition()
  emit('view-transform', scale, position)
}

function handleKeyDown(event: KeyboardEvent) {
  if (!network) return

  switch (event.key) {
    case '+':
    case '=':
      event.preventDefault()
      zoomIn()
      break
    case '-':
    case '_':
      event.preventDefault()
      zoomOut()
      break
    case '0':
      event.preventDefault()
      fitToScreen()
      break
    case 'Escape':
      event.preventDefault()
      contextMenu.value.visible = false
      emit('node-select', null)
      emit('edge-select', null)
      break
  }
}

function zoomIn() {
  if (!network) return
  const scale = network.getScale()
  network.moveTo({ scale: scale * 1.2 })
}

function zoomOut() {
  if (!network) return
  const scale = network.getScale()
  network.moveTo({ scale: scale * 0.8 })
}

function fitToScreen() {
  if (!network) return
  network.fit({
    animation: {
      duration: 500,
      easingFunction: 'easeInOutQuad'
    }
  })
}

function centerGraph() {
  if (!network) return
  network.moveTo({
    position: { x: 0, y: 0 },
    scale: 1,
    animation: {
      duration: 500,
      easingFunction: 'easeInOutQuad'
    }
  })
}

function expandContextNode() {
  if (contextMenu.value.nodeId) {
    emit('node-expand', contextMenu.value.nodeId, 1)
  }
  contextMenu.value.visible = false
}

function focusContextNode() {
  if (!network || !contextMenu.value.nodeId) return

  network.focus(contextMenu.value.nodeId, {
    scale: 1.5,
    animation: {
      duration: 500,
      easingFunction: 'easeInOutQuad'
    }
  })

  contextMenu.value.visible = false
}

function hideContextNode() {
  // TODO: Implement node hiding
  contextMenu.value.visible = false
}

function updateNetwork() {
  if (!network) return

  const visNodes = nodes.value.map(node => ({
    id: node.id,
    label: node.label,
    title: node.properties.description || node.properties.name,
    color: {
      background: nodeColors[node.type] || '#94a3b8',
      border: props.selectedNode?.id === node.id ? '#000000' : '#ffffff',
      highlight: {
        background: nodeColors[node.type] || '#94a3b8',
        border: '#000000'
      }
    },
    size: calculateNodeSize(node),
    borderWidth: props.highlightedNodes.has(node.id) ? 3 : 1,
    opacity: props.highlightedNodes.size > 0 && !props.highlightedNodes.has(node.id) ? 0.3 : 1
  }))

  const visEdges = edges.value.map(edge => ({
    id: edge.id,
    from: edge.from,
    to: edge.to,
    label: edge.label || edge.type,
    title: `${edge.type} (strength: ${edge.properties.strength || 0})`,
    color: {
      color: edgeColors[edge.type] || '#94a3b8',
      highlight: '#000000',
      opacity: props.highlightedNodes.size > 0 &&
        (!props.highlightedNodes.has(edge.from) || !props.highlightedNodes.has(edge.to))
        ? 0.2
        : 0.8
    },
    width: calculateEdgeWidth(edge),
    arrows: {
      to: {
        enabled: true,
        scaleFactor: 0.5
      }
    }
  }))

  network.setData({
    nodes: visNodes,
    edges: visEdges
  })
}

// Watchers
watch(
  () => props.graphData,
  () => {
    if (network) {
      updateNetwork()
    } else {
      initializeNetwork()
    }
  },
  { deep: true }
)

watch(
  () => props.layout,
  () => {
    if (network) {
      const options = getNetworkOptions()
      network.setOptions(options)
    }
  },
  { deep: true }
)

watch([() => props.selectedNode, () => props.highlightedNodes], () => {
  if (network) {
    updateNetwork()
  }
})

// Lifecycle
onMounted(() => {
  initializeNetwork()

  // Close context menu on outside click
  document.addEventListener('click', () => {
    contextMenu.value.visible = false
  })
})

onUnmounted(() => {
  if (network) {
    network.destroy()
    network = null
  }
})
</script>

<style scoped>
.graph-visualization {
  min-height: 400px;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

/* Focus indicators */
button:focus-visible {
  outline: 2px solid #3b82f6;
  outline-offset: 2px;
}

/* Reduced motion support */
@media (prefers-reduced-motion: reduce) {
  .fade-enter-active,
  .fade-leave-active,
  [class*="transition"] {
    transition: none !important;
  }
}
</style>
