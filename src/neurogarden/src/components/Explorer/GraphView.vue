<template>
  <div class="graph-container h-full bg-white relative">
    <!-- Graph Controls -->
    <div class="absolute top-4 left-4 z-10 bg-white rounded-lg shadow-md p-3 space-y-2">
      <div class="flex items-center space-x-2">
        <button
          @click="zoomIn"
          class="p-2 bg-gray-100 hover:bg-gray-200 rounded"
          title="Zoom In"
        >
          <PlusIcon class="w-4 h-4" />
        </button>
        <button
          @click="zoomOut"
          class="p-2 bg-gray-100 hover:bg-gray-200 rounded"
          title="Zoom Out"
        >
          <MinusIcon class="w-4 h-4" />
        </button>
        <button
          @click="resetZoom"
          class="p-2 bg-gray-100 hover:bg-gray-200 rounded"
          title="Reset Zoom"
        >
          <ArrowsPointingOutIcon class="w-4 h-4" />
        </button>
      </div>
      
      <div class="flex items-center space-x-2">
        <button
          @click="centerGraph"
          class="p-2 bg-gray-100 hover:bg-gray-200 rounded"
          title="Center Graph"
        >
          <Square3Stack3DIcon class="w-4 h-4" />
        </button>
        <button
          @click="togglePhysics"
          :class="[
            'p-2 rounded',
            physicsEnabled ? 'bg-primary-100 text-primary-700' : 'bg-gray-100 hover:bg-gray-200'
          ]"
          title="Toggle Physics"
        >
          <PlayIcon v-if="!physicsEnabled" class="w-4 h-4" />
          <PauseIcon v-else class="w-4 h-4" />
        </button>
      </div>
      
      <select 
        v-model="selectedLayout" 
        @change="changeLayout"
        class="w-full text-xs border border-gray-300 rounded px-2 py-1"
      >
        <option value="force">Force Layout</option>
        <option value="hierarchical">Hierarchical</option>
        <option value="circular">Circular</option>
        <option value="grid">Grid</option>
      </select>
    </div>

    <!-- Graph Filters -->
    <div class="absolute top-4 right-4 z-10 bg-white rounded-lg shadow-md p-3 w-64">
      <h4 class="font-medium text-sm mb-2">Filters</h4>
      
      <div class="space-y-2">
        <div>
          <label class="text-xs text-gray-600">Node Types</label>
          <div class="flex flex-wrap gap-1 mt-1">
            <button
              v-for="nodeType in availableNodeTypes"
              :key="nodeType"
              @click="toggleNodeTypeFilter(nodeType)"
              :class="[
                'px-2 py-1 text-xs rounded',
                activeNodeTypes.includes(nodeType)
                  ? 'bg-primary-100 text-primary-700'
                  : 'bg-gray-100 hover:bg-gray-200'
              ]"
            >
              {{ nodeType }}
            </button>
          </div>
        </div>
        
        <div>
          <label class="text-xs text-gray-600">Min Connections</label>
          <input
            v-model.number="minConnections"
            type="range"
            min="0"
            :max="maxConnections"
            class="w-full mt-1"
            @input="updateFilters"
          />
          <span class="text-xs text-gray-500">{{ minConnections }}</span>
        </div>
        
        <div>
          <label class="text-xs text-gray-600">Search Nodes</label>
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Search..."
            class="w-full mt-1 px-2 py-1 text-xs border border-gray-300 rounded"
            @input="searchNodes"
          />
        </div>
      </div>
    </div>

    <!-- Graph SVG -->
    <svg
      ref="graphSvg"
      class="w-full h-full"
      @click="clearSelection"
    >
      <defs>
        <marker
          id="arrowhead"
          markerWidth="10"
          markerHeight="7"
          refX="9"
          refY="3.5"
          orient="auto"
        >
          <polygon
            points="0 0, 10 3.5, 0 7"
            fill="#6b7280"
          />
        </marker>
        
        <!-- Node type colors as gradients -->
        <radialGradient id="conceptGradient" cx="50%" cy="50%" r="50%">
          <stop offset="0%" style="stop-color:#dbeafe;stop-opacity:1" />
          <stop offset="100%" style="stop-color:#3b82f6;stop-opacity:1" />
        </radialGradient>
        
        <radialGradient id="entityGradient" cx="50%" cy="50%" r="50%">
          <stop offset="0%" style="stop-color:#dcfce7;stop-opacity:1" />
          <stop offset="100%" style="stop-color:#22c55e;stop-opacity:1" />
        </radialGradient>
        
        <radialGradient id="topicGradient" cx="50%" cy="50%" r="50%">
          <stop offset="0%" style="stop-color:#fef3c7;stop-opacity:1" />
          <stop offset="100%" style="stop-color:#f59e0b;stop-opacity:1" />
        </radialGradient>
      </defs>
      
      <!-- Graph content will be rendered here by D3 -->
    </svg>

    <!-- Loading Overlay -->
    <div v-if="loading" class="absolute inset-0 bg-white bg-opacity-75 flex items-center justify-center">
      <div class="text-center">
        <div class="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
        <p class="mt-2 text-gray-600">Loading knowledge graph...</p>
      </div>
    </div>

    <!-- Error State -->
    <div v-if="error" class="absolute inset-0 bg-white flex items-center justify-center">
      <div class="text-center text-red-600">
        <p class="text-lg">{{ error }}</p>
        <button 
          @click="loadGraph" 
          class="mt-4 px-4 py-2 bg-primary-600 text-white rounded hover:bg-primary-700"
        >
          Retry
        </button>
      </div>
    </div>

    <!-- Node Details Panel -->
    <Transition name="slide-up">
      <div 
        v-if="selectedNode" 
        class="absolute bottom-4 left-4 right-4 bg-white rounded-lg shadow-lg border p-4 max-h-48 overflow-y-auto"
      >
        <div class="flex justify-between items-start mb-2">
          <h4 class="font-medium text-lg">{{ selectedNode.label }}</h4>
          <button @click="clearSelection" class="p-1 hover:bg-gray-100 rounded">
            <XMarkIcon class="w-4 h-4" />
          </button>
        </div>
        
        <div class="text-sm text-gray-600 space-y-1">
          <p><strong>Type:</strong> {{ selectedNode.type }}</p>
          <p v-if="selectedNode.properties?.description">
            <strong>Description:</strong> {{ selectedNode.properties.description }}
          </p>
          <p><strong>Connections:</strong> {{ getNodeConnections(selectedNode.id) }}</p>
        </div>
        
        <div class="flex space-x-2 mt-3">
          <button
            @click="expandNode(selectedNode.id)"
            class="px-3 py-1 bg-primary-600 text-white text-sm rounded hover:bg-primary-700"
          >
            Expand
          </button>
          <button
            @click="centerOnNode(selectedNode.id)"
            class="px-3 py-1 bg-gray-600 text-white text-sm rounded hover:bg-gray-700"
          >
            Center
          </button>
          <button
            @click="openInReader(selectedNode)"
            class="px-3 py-1 bg-green-600 text-white text-sm rounded hover:bg-green-700"
          >
            Open
          </button>
        </div>
      </div>
    </Transition>

    <!-- Graph Stats -->
    <div class="absolute bottom-4 right-4 bg-white rounded-lg shadow-md p-3 text-xs">
      <div class="space-y-1">
        <div>Nodes: {{ filteredNodes.length }}</div>
        <div>Edges: {{ filteredEdges.length }}</div>
        <div>Types: {{ availableNodeTypes.length }}</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import * as d3 from 'd3'
import {
  PlusIcon,
  MinusIcon,
  ArrowsPointingOutIcon,
  Square3Stack3DIcon,
  PlayIcon,
  PauseIcon,
  XMarkIcon
} from '@heroicons/vue/24/outline'
import { useKnowledgeGraphStore } from '../../stores/knowledgeGraph.js'

const props = defineProps({
  contentId: String,
  height: {
    type: [String, Number],
    default: '100%'
  },
  width: {
    type: [String, Number],
    default: '100%'
  }
})

const emit = defineEmits(['node-selected', 'edge-selected', 'graph-loaded'])

const graphStore = useKnowledgeGraphStore()

// Reactive state
const graphSvg = ref(null)
const loading = computed(() => graphStore.loading)
const error = computed(() => graphStore.error)
const selectedNode = computed(() => graphStore.selectedNode)
const filteredNodes = computed(() => graphStore.filteredNodes)
const filteredEdges = computed(() => graphStore.filteredEdges)

// Graph state
const selectedLayout = ref('force')
const physicsEnabled = ref(true)
const zoom = ref(null)
const simulation = ref(null)
const svg = ref(null)
const g = ref(null)

// Filter state
const activeNodeTypes = ref([])
const minConnections = ref(0)
const searchQuery = ref('')

// Computed
const availableNodeTypes = computed(() => {
  return [...new Set(graphStore.nodes.map(n => n.type))]
})

const maxConnections = computed(() => {
  return Math.max(...graphStore.nodes.map(n => getNodeConnections(n.id)))
})

// D3 setup
function initializeGraph() {
  if (!graphSvg.value) return

  const container = graphSvg.value.parentElement
  const width = container.clientWidth
  const height = container.clientHeight

  // Clear previous graph
  d3.select(graphSvg.value).selectAll("*").remove()

  svg.value = d3.select(graphSvg.value)
    .attr("width", width)
    .attr("height", height)

  zoom.value = d3.zoom()
    .scaleExtent([0.1, 4])
    .on("zoom", handleZoom)

  svg.value.call(zoom.value)

  g.value = svg.value.append("g")

  setupSimulation(width, height)
}

function setupSimulation(width, height) {
  simulation.value = d3.forceSimulation()
    .force("link", d3.forceLink().id(d => d.id).distance(100))
    .force("charge", d3.forceManyBody().strength(-300))
    .force("center", d3.forceCenter(width / 2, height / 2))
    .force("collision", d3.forceCollide().radius(30))
}

function renderGraph() {
  if (!g.value || !filteredNodes.value.length) return

  const nodes = [...filteredNodes.value]
  const edges = [...filteredEdges.value]

  // Create links
  const link = g.value.selectAll(".link")
    .data(edges, d => `${d.source}-${d.target}`)

  link.exit().remove()

  const linkEnter = link.enter().append("line")
    .attr("class", "link")
    .attr("stroke", "#6b7280")
    .attr("stroke-opacity", 0.6)
    .attr("stroke-width", d => Math.sqrt(d.weight || 1))
    .attr("marker-end", "url(#arrowhead)")

  linkEnter.append("title")
    .text(d => d.type || "Related")

  const linkUpdate = linkEnter.merge(link)

  // Create nodes
  const node = g.value.selectAll(".node")
    .data(nodes, d => d.id)

  node.exit().remove()

  const nodeEnter = node.enter().append("g")
    .attr("class", "node")
    .call(d3.drag()
      .on("start", handleDragStart)
      .on("drag", handleDrag)
      .on("end", handleDragEnd))

  // Add circles
  nodeEnter.append("circle")
    .attr("r", d => Math.sqrt((d.size || 1) * 100))
    .attr("fill", d => getNodeColor(d.type))
    .attr("stroke", "#fff")
    .attr("stroke-width", 2)

  // Add labels
  nodeEnter.append("text")
    .attr("dy", "0.31em")
    .attr("text-anchor", "middle")
    .attr("font-size", "12px")
    .attr("font-family", "system-ui")
    .attr("fill", "#374151")
    .text(d => truncateLabel(d.label))

  nodeEnter.append("title")
    .text(d => `${d.label} (${d.type})`)

  const nodeUpdate = nodeEnter.merge(node)

  // Add click handlers
  nodeUpdate.on("click", (event, d) => {
    event.stopPropagation()
    selectNode(d)
  })

  // Update simulation
  if (physicsEnabled.value) {
    simulation.value
      .nodes(nodes)
      .force("link").links(edges)

    simulation.value.on("tick", () => {
      linkUpdate
        .attr("x1", d => d.source.x)
        .attr("y1", d => d.source.y)
        .attr("x2", d => d.target.x)
        .attr("y2", d => d.target.y)

      nodeUpdate
        .attr("transform", d => `translate(${d.x},${d.y})`)
    })

    simulation.value.alpha(1).restart()
  } else {
    applyStaticLayout(nodes, edges)
  }
}

function applyStaticLayout(nodes, edges) {
  const width = graphSvg.value.clientWidth
  const height = graphSvg.value.clientHeight

  switch (selectedLayout.value) {
    case 'hierarchical':
      applyHierarchicalLayout(nodes, edges, width, height)
      break
    case 'circular':
      applyCircularLayout(nodes, width, height)
      break
    case 'grid':
      applyGridLayout(nodes, width, height)
      break
    default:
      applyForceLayout(nodes, edges, width, height)
  }

  // Update positions
  g.value.selectAll(".node")
    .attr("transform", d => `translate(${d.x},${d.y})`)

  g.value.selectAll(".link")
    .attr("x1", d => d.source.x)
    .attr("y1", d => d.source.y)
    .attr("x2", d => d.target.x)
    .attr("y2", d => d.target.y)
}

function applyHierarchicalLayout(nodes, edges, width, height) {
  // Simple hierarchical layout by node type
  const levels = {}
  const nodeTypes = [...new Set(nodes.map(n => n.type))]
  
  nodeTypes.forEach((type, i) => {
    levels[type] = i
  })

  const levelHeight = height / nodeTypes.length
  const levelCounts = {}

  nodes.forEach(node => {
    const level = levels[node.type]
    levelCounts[level] = (levelCounts[level] || 0) + 1
  })

  const levelIndices = {}
  nodes.forEach(node => {
    const level = levels[node.type]
    levelIndices[level] = (levelIndices[level] || 0) + 1
    
    const nodesInLevel = levelCounts[level]
    const nodeWidth = width / (nodesInLevel + 1)
    
    node.x = nodeWidth * levelIndices[level]
    node.y = levelHeight * (level + 0.5)
  })
}

function applyCircularLayout(nodes, width, height) {
  const radius = Math.min(width, height) * 0.3
  const centerX = width / 2
  const centerY = height / 2

  nodes.forEach((node, i) => {
    const angle = (2 * Math.PI * i) / nodes.length
    node.x = centerX + radius * Math.cos(angle)
    node.y = centerY + radius * Math.sin(angle)
  })
}

function applyGridLayout(nodes, width, height) {
  const cols = Math.ceil(Math.sqrt(nodes.length))
  const rows = Math.ceil(nodes.length / cols)
  const cellWidth = width / cols
  const cellHeight = height / rows

  nodes.forEach((node, i) => {
    const col = i % cols
    const row = Math.floor(i / cols)
    node.x = (col + 0.5) * cellWidth
    node.y = (row + 0.5) * cellHeight
  })
}

function applyForceLayout(nodes, edges, width, height) {
  // Use D3 force simulation for positioning
  const sim = d3.forceSimulation(nodes)
    .force("link", d3.forceLink(edges).id(d => d.id).distance(100))
    .force("charge", d3.forceManyBody().strength(-300))
    .force("center", d3.forceCenter(width / 2, height / 2))
    .stop()

  // Run simulation
  for (let i = 0; i < 300; i++) {
    sim.tick()
  }
}

// Event handlers
function handleZoom(event) {
  g.value.attr("transform", event.transform)
}

function handleDragStart(event, d) {
  if (!event.active && physicsEnabled.value) {
    simulation.value.alphaTarget(0.3).restart()
  }
  d.fx = d.x
  d.fy = d.y
}

function handleDrag(event, d) {
  d.fx = event.x
  d.fy = event.y
}

function handleDragEnd(event, d) {
  if (!event.active && physicsEnabled.value) {
    simulation.value.alphaTarget(0)
  }
  d.fx = null
  d.fy = null
}

// Graph controls
function zoomIn() {
  svg.value.transition().duration(300).call(
    zoom.value.scaleBy, 1.5
  )
}

function zoomOut() {
  svg.value.transition().duration(300).call(
    zoom.value.scaleBy, 1 / 1.5
  )
}

function resetZoom() {
  svg.value.transition().duration(500).call(
    zoom.value.transform,
    d3.zoomIdentity
  )
}

function centerGraph() {
  const bounds = g.value.node().getBBox()
  const parent = graphSvg.value.parentElement
  const fullWidth = parent.clientWidth
  const fullHeight = parent.clientHeight
  const width = bounds.width
  const height = bounds.height
  const midX = bounds.x + width / 2
  const midY = bounds.y + height / 2

  if (width == 0 || height == 0) return

  const scale = 0.85 / Math.max(width / fullWidth, height / fullHeight)
  const translate = [fullWidth / 2 - scale * midX, fullHeight / 2 - scale * midY]

  svg.value.transition().duration(750).call(
    zoom.value.transform,
    d3.zoomIdentity.translate(translate[0], translate[1]).scale(scale)
  )
}

function togglePhysics() {
  physicsEnabled.value = !physicsEnabled.value
  if (physicsEnabled.value) {
    simulation.value.alpha(1).restart()
  } else {
    simulation.value.stop()
  }
}

function changeLayout() {
  if (!physicsEnabled.value) {
    renderGraph()
  }
}

// Node and filter functions
function getNodeColor(type) {
  const colors = {
    concept: 'url(#conceptGradient)',
    entity: 'url(#entityGradient)',
    topic: 'url(#topicGradient)',
    person: '#f59e0b',
    place: '#10b981',
    organization: '#8b5cf6',
    default: '#6b7280'
  }
  return colors[type] || colors.default
}

function getNodeConnections(nodeId) {
  return filteredEdges.value.filter(
    edge => edge.source === nodeId || edge.target === nodeId
  ).length
}

function truncateLabel(label, maxLength = 15) {
  return label.length > maxLength ? label.substring(0, maxLength) + '...' : label
}

function selectNode(node) {
  graphStore.selectNode(node)
  emit('node-selected', node)
}

function clearSelection() {
  graphStore.clearSelection()
}

function toggleNodeTypeFilter(nodeType) {
  if (activeNodeTypes.value.includes(nodeType)) {
    activeNodeTypes.value = activeNodeTypes.value.filter(t => t !== nodeType)
  } else {
    activeNodeTypes.value.push(nodeType)
  }
  updateFilters()
}

function updateFilters() {
  graphStore.updateFilters({
    nodeTypes: activeNodeTypes.value,
    minConnections: minConnections.value
  })
  
  nextTick(() => {
    renderGraph()
  })
}

function searchNodes() {
  graphStore.searchNodes(searchQuery.value)
}

function expandNode(nodeId) {
  graphStore.expandNode(nodeId)
}

function centerOnNode(nodeId) {
  const node = filteredNodes.value.find(n => n.id === nodeId)
  if (node && node.x && node.y) {
    const transform = d3.zoomIdentity
      .translate(graphSvg.value.clientWidth / 2 - node.x, graphSvg.value.clientHeight / 2 - node.y)
      .scale(1.5)
    
    svg.value.transition().duration(750).call(
      zoom.value.transform,
      transform
    )
  }
}

function openInReader(node) {
  // Navigate to reader or open node details
  emit('open-node', node)
}

async function loadGraph() {
  if (!props.contentId) return
  
  try {
    await graphStore.loadGraph(props.contentId)
    emit('graph-loaded', graphStore.nodes)
    
    nextTick(() => {
      renderGraph()
      setTimeout(centerGraph, 100)
    })
  } catch (err) {
    console.error('Failed to load graph:', err)
  }
}

// Lifecycle
onMounted(() => {
  initializeGraph()
  loadGraph()
  
  // Handle window resize
  const handleResize = () => {
    initializeGraph()
    renderGraph()
  }
  
  window.addEventListener('resize', handleResize)
  
  onUnmounted(() => {
    window.removeEventListener('resize', handleResize)
    if (simulation.value) {
      simulation.value.stop()
    }
  })
})

// Watch for data changes
watch([filteredNodes, filteredEdges], () => {
  renderGraph()
}, { deep: true })

watch(() => props.contentId, () => {
  if (props.contentId) {
    loadGraph()
  }
})
</script>

<style scoped>
.slide-up-enter-active,
.slide-up-leave-active {
  transition: transform 0.3s ease;
}

.slide-up-enter-from,
.slide-up-leave-to {
  transform: translateY(100%);
}

/* Node styles */
:deep(.node) {
  cursor: pointer;
}

:deep(.node:hover circle) {
  stroke-width: 3;
  filter: brightness(1.1);
}

:deep(.link) {
  cursor: pointer;
}

:deep(.link:hover) {
  stroke-opacity: 1;
  stroke-width: 3;
}
</style>