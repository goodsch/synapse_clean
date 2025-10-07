<template>
  <div
    ref="container"
    class="pathway-graph w-full h-full relative"
    role="application"
    aria-label="Interactive neural pathway graph"
    tabindex="0"
    @keydown="handleKeydown"
  >
    <!-- Canvas for graph rendering -->
    <canvas
      ref="canvas"
      class="w-full h-full"
      @mousedown="handleMouseDown"
      @mousemove="handleMouseMove"
      @mouseup="handleMouseUp"
      @wheel="handleWheel"
      @click="handleClick"
      aria-label="Graph visualization canvas"
    ></canvas>

    <!-- Minimap -->
    <div
      v-if="showMinimap"
      class="minimap absolute bottom-4 right-4 w-48 h-36 bg-white border-2 border-gray-300 rounded shadow-lg"
      role="navigation"
      aria-label="Minimap for navigation"
    >
      <canvas
        ref="minimapCanvas"
        class="w-full h-full"
        @click="handleMinimapClick"
      ></canvas>
    </div>

    <!-- Zoom Controls -->
    <div
      class="zoom-controls absolute bottom-4 left-4 flex flex-col gap-2 bg-white border border-gray-300 rounded shadow-lg p-2"
      role="group"
      aria-label="Zoom controls"
    >
      <button
        @click="zoomIn"
        @keydown.enter="zoomIn"
        @keydown.space.prevent="zoomIn"
        class="p-2 hover:bg-gray-100 rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
        aria-label="Zoom in"
        title="Zoom in (+)"
        type="button"
      >
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
        </svg>
      </button>

      <button
        @click="zoomOut"
        @keydown.enter="zoomOut"
        @keydown.space.prevent="zoomOut"
        class="p-2 hover:bg-gray-100 rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
        aria-label="Zoom out"
        title="Zoom out (-)"
        type="button"
      >
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18 12H6" />
        </svg>
      </button>

      <button
        @click="resetZoom"
        @keydown.enter="resetZoom"
        @keydown.space.prevent="resetZoom"
        class="p-2 hover:bg-gray-100 rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
        aria-label="Reset zoom"
        title="Reset zoom (0)"
        type="button"
      >
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
        </svg>
      </button>
    </div>

    <!-- Loading Overlay -->
    <div
      v-if="isRendering"
      class="absolute inset-0 flex items-center justify-center bg-white bg-opacity-75"
      role="status"
      aria-live="polite"
    >
      <div class="text-center">
        <div
          class="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto"
          aria-label="Rendering graph"
        ></div>
        <p class="mt-2 text-sm text-gray-600">Rendering graph...</p>
      </div>
    </div>

    <!-- Tooltip -->
    <Teleport to="body">
      <div
        v-if="tooltip.visible"
        ref="tooltipEl"
        class="tooltip fixed z-50 bg-gray-900 text-white px-3 py-2 rounded shadow-lg text-sm max-w-xs"
        role="tooltip"
        :style="{
          left: `${tooltip.x}px`,
          top: `${tooltip.y}px`,
          transform: 'translate(-50%, -100%) translateY(-8px)'
        }"
      >
        <div class="font-semibold">{{ tooltip.label }}</div>
        <div v-if="tooltip.info" class="text-xs text-gray-300 mt-1">
          {{ tooltip.info }}
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import type { GraphData, GraphNode, GraphEdge } from '../../stores/pathway'

const props = defineProps<{
  graphData: GraphData
  selectedNode: GraphNode | null
  selectedEdge: GraphEdge | null
}>()

const emit = defineEmits<{
  (e: 'node-select', node: GraphNode | null): void
  (e: 'edge-select', edge: GraphEdge | null): void
}>()

// Refs
const container = ref<HTMLElement>()
const canvas = ref<HTMLCanvasElement>()
const minimapCanvas = ref<HTMLCanvasElement>()
const tooltipEl = ref<HTMLElement>()

// State
const isRendering = ref(false)
const showMinimap = ref(true)
const zoom = ref(1)
const pan = ref({ x: 0, y: 0 })
const isDragging = ref(false)
const dragStart = ref({ x: 0, y: 0 })
const hoveredNode = ref<GraphNode | null>(null)
const tooltip = ref({
  visible: false,
  x: 0,
  y: 0,
  label: '',
  info: ''
})

// Graph layout state
const nodePositions = ref<Map<string, { x: number; y: number }>>(new Map())
const simulationRunning = ref(false)

// Constants
const NODE_RADIUS = 8
const EDGE_WIDTH = 2
const SELECTED_NODE_RADIUS = 12
const HOVER_NODE_RADIUS = 10

// Colors for different relationship types
const RELATIONSHIP_COLORS: Record<string, string> = {
  causal: '#ef4444',
  temporal: '#f59e0b',
  spatial: '#10b981',
  logical: '#3b82f6',
  categorical: '#8b5cf6',
  associative: '#ec4899',
  compositional: '#14b8a6',
  comparative: '#f97316',
  functional: '#06b6d4',
  dependency: '#6366f1',
  semantic: '#84cc16'
}

// Initialize force simulation
function initializeLayout() {
  if (props.graphData.nodes.length === 0) return

  isRendering.value = true
  simulationRunning.value = true

  // Simple force-directed layout algorithm
  const nodes = props.graphData.nodes
  const edges = props.graphData.edges

  // Initialize random positions if not set
  nodes.forEach((node, index) => {
    if (!nodePositions.value.has(node.id)) {
      const angle = (index / nodes.length) * Math.PI * 2
      const radius = 200
      nodePositions.value.set(node.id, {
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius
      })
    }
  })

  // Run simulation
  simulateForces()

  isRendering.value = false
}

function simulateForces() {
  const iterations = 50
  const k = 100 // Spring constant
  const repulsion = 10000

  for (let iter = 0; iter < iterations; iter++) {
    const forces = new Map<string, { x: number; y: number }>()

    // Initialize forces
    props.graphData.nodes.forEach(node => {
      forces.set(node.id, { x: 0, y: 0 })
    })

    // Repulsive forces between all nodes
    for (let i = 0; i < props.graphData.nodes.length; i++) {
      for (let j = i + 1; j < props.graphData.nodes.length; j++) {
        const node1 = props.graphData.nodes[i]
        const node2 = props.graphData.nodes[j]
        const pos1 = nodePositions.value.get(node1.id)!
        const pos2 = nodePositions.value.get(node2.id)!

        const dx = pos2.x - pos1.x
        const dy = pos2.y - pos1.y
        const dist = Math.sqrt(dx * dx + dy * dy) || 1

        const force = repulsion / (dist * dist)
        const fx = (dx / dist) * force
        const fy = (dy / dist) * force

        const f1 = forces.get(node1.id)!
        const f2 = forces.get(node2.id)!
        f1.x -= fx
        f1.y -= fy
        f2.x += fx
        f2.y += fy
      }
    }

    // Attractive forces for edges
    props.graphData.edges.forEach(edge => {
      const pos1 = nodePositions.value.get(edge.source)!
      const pos2 = nodePositions.value.get(edge.target)!

      const dx = pos2.x - pos1.x
      const dy = pos2.y - pos1.y
      const dist = Math.sqrt(dx * dx + dy * dy) || 1

      const force = (dist * dist) / k
      const fx = (dx / dist) * force
      const fy = (dy / dist) * force

      const f1 = forces.get(edge.source)!
      const f2 = forces.get(edge.target)!
      f1.x += fx
      f1.y += fy
      f2.x -= fx
      f2.y -= fy
    })

    // Apply forces
    const damping = 0.9
    props.graphData.nodes.forEach(node => {
      const pos = nodePositions.value.get(node.id)!
      const force = forces.get(node.id)!
      pos.x += force.x * damping
      pos.y += force.y * damping
    })
  }

  simulationRunning.value = false
  render()
}

function render() {
  if (!canvas.value) return

  const ctx = canvas.value.getContext('2d')
  if (!ctx) return

  const width = canvas.value.width
  const height = canvas.value.height

  // Clear canvas
  ctx.clearRect(0, 0, width, height)

  ctx.save()

  // Apply transformations
  ctx.translate(width / 2 + pan.value.x, height / 2 + pan.value.y)
  ctx.scale(zoom.value, zoom.value)

  // Draw edges
  props.graphData.edges.forEach(edge => {
    const sourcePos = nodePositions.value.get(edge.source)
    const targetPos = nodePositions.value.get(edge.target)

    if (!sourcePos || !targetPos) return

    ctx.beginPath()
    ctx.moveTo(sourcePos.x, sourcePos.y)
    ctx.lineTo(targetPos.x, targetPos.y)

    const isSelected = props.selectedEdge?.id === edge.id
    ctx.strokeStyle = RELATIONSHIP_COLORS[edge.type] || '#9ca3af'
    ctx.lineWidth = isSelected ? EDGE_WIDTH * 2 : EDGE_WIDTH
    ctx.globalAlpha = isSelected ? 1 : edge.strength
    ctx.stroke()
    ctx.globalAlpha = 1
  })

  // Draw nodes
  props.graphData.nodes.forEach(node => {
    const pos = nodePositions.value.get(node.id)
    if (!pos) return

    const isSelected = props.selectedNode?.id === node.id
    const isHovered = hoveredNode.value?.id === node.id

    let radius = NODE_RADIUS
    if (isSelected) radius = SELECTED_NODE_RADIUS
    else if (isHovered) radius = HOVER_NODE_RADIUS

    // Draw node circle
    ctx.beginPath()
    ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2)
    ctx.fillStyle = isSelected ? '#3b82f6' : isHovered ? '#60a5fa' : '#e5e7eb'
    ctx.fill()
    ctx.strokeStyle = isSelected ? '#1d4ed8' : '#9ca3af'
    ctx.lineWidth = isSelected ? 3 : 1
    ctx.stroke()

    // Draw label for selected/hovered nodes
    if (isSelected || isHovered) {
      ctx.font = '12px system-ui'
      ctx.fillStyle = '#111827'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'top'
      ctx.fillText(node.label, pos.x, pos.y + radius + 4)
    }
  })

  ctx.restore()

  // Render minimap
  renderMinimap()
}

function renderMinimap() {
  if (!minimapCanvas.value) return

  const ctx = minimapCanvas.value.getContext('2d')
  if (!ctx) return

  const width = minimapCanvas.value.width
  const height = minimapCanvas.value.height

  ctx.clearRect(0, 0, width, height)

  // Calculate bounds
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  nodePositions.value.forEach(pos => {
    minX = Math.min(minX, pos.x)
    minY = Math.min(minY, pos.y)
    maxX = Math.max(maxX, pos.x)
    maxY = Math.max(maxY, pos.y)
  })

  const graphWidth = maxX - minX || 1
  const graphHeight = maxY - minY || 1
  const scale = Math.min(width / graphWidth, height / graphHeight) * 0.8

  ctx.save()
  ctx.translate(width / 2, height / 2)
  ctx.scale(scale, scale)
  ctx.translate(-(minX + maxX) / 2, -(minY + maxY) / 2)

  // Draw simplified graph
  props.graphData.edges.forEach(edge => {
    const sourcePos = nodePositions.value.get(edge.source)
    const targetPos = nodePositions.value.get(edge.target)
    if (!sourcePos || !targetPos) return

    ctx.beginPath()
    ctx.moveTo(sourcePos.x, sourcePos.y)
    ctx.lineTo(targetPos.x, targetPos.y)
    ctx.strokeStyle = '#d1d5db'
    ctx.lineWidth = 1
    ctx.stroke()
  })

  props.graphData.nodes.forEach(node => {
    const pos = nodePositions.value.get(node.id)
    if (!pos) return

    ctx.beginPath()
    ctx.arc(pos.x, pos.y, 2, 0, Math.PI * 2)
    ctx.fillStyle = props.selectedNode?.id === node.id ? '#3b82f6' : '#9ca3af'
    ctx.fill()
  })

  ctx.restore()
}

// Interaction handlers
function handleMouseDown(e: MouseEvent) {
  isDragging.value = true
  dragStart.value = { x: e.clientX - pan.value.x, y: e.clientY - pan.value.y }
}

function handleMouseMove(e: MouseEvent) {
  if (isDragging.value) {
    pan.value = {
      x: e.clientX - dragStart.value.x,
      y: e.clientY - dragStart.value.y
    }
    render()
  } else {
    // Check for hover
    const rect = canvas.value?.getBoundingClientRect()
    if (!rect) return

    const x = (e.clientX - rect.left - rect.width / 2 - pan.value.x) / zoom.value
    const y = (e.clientY - rect.top - rect.height / 2 - pan.value.y) / zoom.value

    let foundNode: GraphNode | null = null
    for (const node of props.graphData.nodes) {
      const pos = nodePositions.value.get(node.id)
      if (!pos) continue

      const dist = Math.sqrt((x - pos.x) ** 2 + (y - pos.y) ** 2)
      if (dist <= NODE_RADIUS) {
        foundNode = node
        break
      }
    }

    if (foundNode !== hoveredNode.value) {
      hoveredNode.value = foundNode
      render()

      if (foundNode) {
        tooltip.value = {
          visible: true,
          x: e.clientX,
          y: e.clientY,
          label: foundNode.label,
          info: foundNode.category || ''
        }
      } else {
        tooltip.value.visible = false
      }
    }
  }
}

function handleMouseUp() {
  isDragging.value = false
}

function handleWheel(e: WheelEvent) {
  e.preventDefault()
  const delta = e.deltaY > 0 ? 0.9 : 1.1
  zoom.value = Math.max(0.1, Math.min(5, zoom.value * delta))
  render()
}

function handleClick(e: MouseEvent) {
  const rect = canvas.value?.getBoundingClientRect()
  if (!rect) return

  const x = (e.clientX - rect.left - rect.width / 2 - pan.value.x) / zoom.value
  const y = (e.clientY - rect.top - rect.height / 2 - pan.value.y) / zoom.value

  let clickedNode: GraphNode | null = null
  for (const node of props.graphData.nodes) {
    const pos = nodePositions.value.get(node.id)
    if (!pos) continue

    const dist = Math.sqrt((x - pos.x) ** 2 + (y - pos.y) ** 2)
    if (dist <= NODE_RADIUS) {
      clickedNode = node
      break
    }
  }

  emit('node-select', clickedNode)
}

function handleMinimapClick(e: MouseEvent) {
  // TODO: Pan to clicked location
}

function handleKeydown(e: KeyboardEvent) {
  switch (e.key) {
    case '+':
    case '=':
      e.preventDefault()
      zoomIn()
      break
    case '-':
      e.preventDefault()
      zoomOut()
      break
    case '0':
      e.preventDefault()
      resetZoom()
      break
    case 'Escape':
      e.preventDefault()
      emit('node-select', null)
      emit('edge-select', null)
      break
  }
}

// Zoom controls
function zoomIn() {
  zoom.value = Math.min(5, zoom.value * 1.2)
  render()
}

function zoomOut() {
  zoom.value = Math.max(0.1, zoom.value / 1.2)
  render()
}

function resetZoom() {
  zoom.value = 1
  pan.value = { x: 0, y: 0 }
  render()
}

// Resize handler
function handleResize() {
  if (!canvas.value || !container.value) return

  const rect = container.value.getBoundingClientRect()
  canvas.value.width = rect.width * window.devicePixelRatio
  canvas.value.height = rect.height * window.devicePixelRatio
  canvas.value.style.width = `${rect.width}px`
  canvas.value.style.height = `${rect.height}px`

  const ctx = canvas.value.getContext('2d')
  if (ctx) {
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio)
  }

  if (minimapCanvas.value) {
    minimapCanvas.value.width = 192 * window.devicePixelRatio
    minimapCanvas.value.height = 144 * window.devicePixelRatio
    const minimapCtx = minimapCanvas.value.getContext('2d')
    if (minimapCtx) {
      minimapCtx.scale(window.devicePixelRatio, window.devicePixelRatio)
    }
  }

  render()
}

// Lifecycle
onMounted(() => {
  handleResize()
  window.addEventListener('resize', handleResize)
  initializeLayout()
})

onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
})

// Watch for data changes
watch(() => props.graphData, () => {
  initializeLayout()
}, { deep: true })

watch(() => [props.selectedNode, props.selectedEdge], () => {
  render()
})
</script>

<style scoped>
.pathway-graph {
  cursor: grab;
}

.pathway-graph:active {
  cursor: grabbing;
}

.tooltip {
  pointer-events: none;
}

/* Reduced motion support */
@media (prefers-reduced-motion: reduce) {
  .animate-spin {
    animation: none !important;
  }
}
</style>
