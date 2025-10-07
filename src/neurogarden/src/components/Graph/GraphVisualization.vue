<template>
  <div class="graph-visualization" ref="containerRef">
    <div class="graph-controls">
      <div class="control-group">
        <input
          v-model="searchQuery"
          type="text"
          placeholder="Search nodes..."
          class="search-input"
          @input="handleSearch"
          aria-label="Search graph nodes"
        />
        <button
          @click="resetView"
          class="control-btn"
          aria-label="Reset view"
          title="Reset zoom and pan"
        >
          <span>⟲</span> Reset View
        </button>
        <button
          @click="exportPNG"
          class="control-btn"
          aria-label="Export to PNG"
          title="Export graph as PNG"
        >
          <span>📷</span> Export PNG
        </button>
        <button
          @click="exportSVG"
          class="control-btn"
          aria-label="Export to SVG"
          title="Export graph as SVG"
        >
          <span>📄</span> Export SVG
        </button>
      </div>

      <div class="legend">
        <h4>Relationship Types</h4>
        <div class="legend-items">
          <div
            v-for="relType in relationshipTypes"
            :key="relType.type"
            class="legend-item"
          >
            <svg width="40" height="20">
              <line
                x1="0"
                y1="10"
                x2="40"
                y2="10"
                :stroke="relType.color"
                :stroke-width="relType.width"
                :stroke-dasharray="relType.dashArray"
              />
            </svg>
            <span class="legend-label">{{ relType.label }}</span>
          </div>
        </div>
      </div>
    </div>

    <svg
      ref="svgRef"
      :width="width"
      :height="height"
      class="graph-svg"
      role="img"
      :aria-label="`Knowledge graph with ${nodes.length} nodes and ${links.length} edges`"
    >
      <defs>
        <marker
          v-for="relType in relationshipTypes"
          :key="`arrow-${relType.type}`"
          :id="`arrow-${relType.type}`"
          viewBox="0 0 10 10"
          refX="20"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" :fill="relType.color" />
        </marker>
      </defs>
      <g class="zoom-container">
        <g class="links-group"></g>
        <g class="nodes-group"></g>
        <g class="labels-group"></g>
      </g>
    </svg>

    <div
      v-if="selectedNode"
      class="keyboard-hint"
      role="status"
      aria-live="polite"
    >
      Press <kbd>Esc</kbd> to deselect | <kbd>Tab</kbd> to navigate nodes
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, watch, computed } from 'vue'
import * as d3 from 'd3'

const props = defineProps({
  width: {
    type: Number,
    default: 1200
  },
  height: {
    type: Number,
    default: 800
  },
  data: {
    type: Object,
    required: true,
    validator: (value) => {
      return value.nodes && Array.isArray(value.nodes) &&
             value.edges && Array.isArray(value.edges)
    }
  },
  interactive: {
    type: Boolean,
    default: true
  }
})

const emit = defineEmits(['node-click', 'node-hover', 'export-complete'])

// Refs
const containerRef = ref(null)
const svgRef = ref(null)
const searchQuery = ref('')
const selectedNode = ref(null)

// D3 objects
let simulation = null
let zoom = null
let svg = null
let linksGroup = null
let nodesGroup = null
let labelsGroup = null

// Relationship type configurations (11 types)
const relationshipTypes = [
  // Hierarchical
  { type: 'kind_of', label: 'Kind Of', color: '#4A90E2', width: 2, dashArray: 'none', category: 'hierarchical' },
  { type: 'part_of', label: 'Part Of', color: '#5CA3E2', width: 2, dashArray: 'none', category: 'hierarchical' },

  // Sequential
  { type: 'precedes', label: 'Precedes', color: '#50C878', width: 2, dashArray: '5,5', category: 'sequential' },

  // Dependency
  { type: 'depends_on', label: 'Depends On', color: '#FF8C42', width: 2, dashArray: 'none', category: 'dependency' },

  // Evidential
  { type: 'supports', label: 'Supports', color: '#9B59B6', width: 2, dashArray: '2,2', category: 'evidential' },
  { type: 'contradicts', label: 'Contradicts', color: '#E74C3C', width: 2, dashArray: '2,2', category: 'evidential' },

  // Analogical
  { type: 'analog_to', label: 'Analog To', color: '#00CED1', width: 2, dashArray: '5,5', category: 'analogical' },
  { type: 'exemplifies', label: 'Exemplifies', color: '#48D1CC', width: 2, dashArray: '5,5', category: 'analogical' },

  // Implementation
  { type: 'implemented_by', label: 'Implemented By', color: '#F4D03F', width: 2, dashArray: 'none', category: 'implementation' },
  { type: 'maps_to', label: 'Maps To', color: '#F7DC6F', width: 2, dashArray: 'none', category: 'implementation' },

  // Statistical
  { type: 'co_occurs_with', label: 'Co-occurs With', color: '#95A5A6', width: 1, dashArray: 'none', category: 'statistical' }
]

// Create lookup map for relationship types
const relationshipTypeMap = computed(() => {
  return relationshipTypes.reduce((acc, rel) => {
    acc[rel.type] = rel
    return acc
  }, {})
})

// Process graph data
const nodes = computed(() => props.data.nodes || [])
const links = computed(() => props.data.edges || [])

// Filter nodes based on search
const filteredNodes = computed(() => {
  if (!searchQuery.value) return nodes.value
  const query = searchQuery.value.toLowerCase()
  return nodes.value.filter(node =>
    node.label?.toLowerCase().includes(query) ||
    node.id?.toLowerCase().includes(query) ||
    node.type?.toLowerCase().includes(query)
  )
})

// Initialize D3 graph
const initializeGraph = () => {
  if (!svgRef.value) return

  svg = d3.select(svgRef.value)
  const zoomContainer = svg.select('.zoom-container')
  linksGroup = zoomContainer.select('.links-group')
  nodesGroup = zoomContainer.select('.nodes-group')
  labelsGroup = zoomContainer.select('.labels-group')

  // Setup zoom behavior
  if (props.interactive) {
    zoom = d3.zoom()
      .scaleExtent([0.1, 4])
      .on('zoom', (event) => {
        zoomContainer.attr('transform', event.transform)
      })

    svg.call(zoom)
  }

  // Initialize force simulation
  simulation = d3.forceSimulation(nodes.value)
    .force('link', d3.forceLink(links.value)
      .id(d => d.id)
      .distance(100)
    )
    .force('charge', d3.forceManyBody().strength(-300))
    .force('center', d3.forceCenter(props.width / 2, props.height / 2))
    .force('collision', d3.forceCollide().radius(30))

  renderGraph()
  simulation.on('tick', updatePositions)
}

// Render graph elements
const renderGraph = () => {
  // Render links
  const linkElements = linksGroup
    .selectAll('line')
    .data(links.value, d => `${d.source.id || d.source}-${d.target.id || d.target}`)
    .join('line')
    .attr('class', 'link')
    .attr('stroke', d => {
      const relType = relationshipTypeMap.value[d.type] || relationshipTypeMap.value['co_occurs_with']
      return relType.color
    })
    .attr('stroke-width', d => {
      const relType = relationshipTypeMap.value[d.type] || relationshipTypeMap.value['co_occurs_with']
      return relType.width
    })
    .attr('stroke-dasharray', d => {
      const relType = relationshipTypeMap.value[d.type] || relationshipTypeMap.value['co_occurs_with']
      return relType.dashArray
    })
    .attr('marker-end', d => `url(#arrow-${d.type})`)
    .style('opacity', 0.6)

  // Render nodes
  const nodeElements = nodesGroup
    .selectAll('circle')
    .data(nodes.value, d => d.id)
    .join('circle')
    .attr('class', 'node')
    .attr('r', d => d.size || 8)
    .attr('fill', d => d.color || '#69b3a2')
    .attr('stroke', '#fff')
    .attr('stroke-width', 2)
    .attr('tabindex', 0)
    .attr('role', 'button')
    .attr('aria-label', d => `Node ${d.label || d.id}`)
    .style('cursor', props.interactive ? 'pointer' : 'default')

  if (props.interactive) {
    nodeElements
      .call(d3.drag()
        .on('start', dragStarted)
        .on('drag', dragged)
        .on('end', dragEnded)
      )
      .on('click', (event, d) => {
        event.stopPropagation()
        handleNodeClick(d)
      })
      .on('mouseenter', (event, d) => {
        handleNodeHover(d)
        highlightConnections(d, true)
      })
      .on('mouseleave', (event, d) => {
        highlightConnections(d, false)
      })
      .on('keydown', (event, d) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          handleNodeClick(d)
        }
      })
  }

  // Render labels
  const labelElements = labelsGroup
    .selectAll('text')
    .data(nodes.value, d => d.id)
    .join('text')
    .attr('class', 'node-label')
    .attr('text-anchor', 'middle')
    .attr('dy', -12)
    .attr('font-size', '10px')
    .attr('fill', '#333')
    .attr('pointer-events', 'none')
    .text(d => d.label || d.id)
}

// Update positions on simulation tick
const updatePositions = () => {
  linksGroup.selectAll('line')
    .attr('x1', d => d.source.x)
    .attr('y1', d => d.source.y)
    .attr('x2', d => d.target.x)
    .attr('y2', d => d.target.y)

  nodesGroup.selectAll('circle')
    .attr('cx', d => d.x)
    .attr('cy', d => d.y)

  labelsGroup.selectAll('text')
    .attr('x', d => d.x)
    .attr('y', d => d.y)
}

// Drag handlers
const dragStarted = (event, d) => {
  if (!event.active) simulation.alphaTarget(0.3).restart()
  d.fx = d.x
  d.fy = d.y
}

const dragged = (event, d) => {
  d.fx = event.x
  d.fy = event.y
}

const dragEnded = (event, d) => {
  if (!event.active) simulation.alphaTarget(0)
  d.fx = null
  d.fy = null
}

// Event handlers
const handleNodeClick = (node) => {
  selectedNode.value = node
  emit('node-click', node)

  // Visual feedback
  nodesGroup.selectAll('circle')
    .attr('stroke-width', d => d.id === node.id ? 4 : 2)
}

const handleNodeHover = (node) => {
  emit('node-hover', node)
}

const highlightConnections = (node, highlight) => {
  const connectedNodeIds = new Set()

  // Find connected nodes
  links.value.forEach(link => {
    if (link.source.id === node.id || link.source === node.id) {
      connectedNodeIds.add(link.target.id || link.target)
    }
    if (link.target.id === node.id || link.target === node.id) {
      connectedNodeIds.add(link.source.id || link.source)
    }
  })
  connectedNodeIds.add(node.id)

  // Update opacity
  nodesGroup.selectAll('circle')
    .style('opacity', d => {
      if (!highlight) return 1
      return connectedNodeIds.has(d.id) ? 1 : 0.2
    })

  linksGroup.selectAll('line')
    .style('opacity', d => {
      if (!highlight) return 0.6
      const sourceId = d.source.id || d.source
      const targetId = d.target.id || d.target
      return (sourceId === node.id || targetId === node.id) ? 1 : 0.1
    })

  labelsGroup.selectAll('text')
    .style('opacity', d => {
      if (!highlight) return 1
      return connectedNodeIds.has(d.id) ? 1 : 0.2
    })
}

// Controls
const resetView = () => {
  if (zoom && svg) {
    svg.transition()
      .duration(750)
      .call(zoom.transform, d3.zoomIdentity)
  }
  selectedNode.value = null
  nodesGroup.selectAll('circle').attr('stroke-width', 2)
}

const handleSearch = () => {
  // Highlight matching nodes
  nodesGroup.selectAll('circle')
    .style('opacity', d => {
      if (!searchQuery.value) return 1
      return filteredNodes.value.find(n => n.id === d.id) ? 1 : 0.2
    })

  labelsGroup.selectAll('text')
    .style('opacity', d => {
      if (!searchQuery.value) return 1
      return filteredNodes.value.find(n => n.id === d.id) ? 1 : 0.2
    })
}

// Export functions
const exportPNG = () => {
  const svgElement = svgRef.value
  const canvas = document.createElement('canvas')
  canvas.width = props.width
  canvas.height = props.height
  const ctx = canvas.getContext('2d')

  const svgString = new XMLSerializer().serializeToString(svgElement)
  const img = new Image()
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)

  img.onload = () => {
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0)
    URL.revokeObjectURL(url)

    canvas.toBlob(blob => {
      const link = document.createElement('a')
      link.download = `graph-${Date.now()}.png`
      link.href = URL.createObjectURL(blob)
      link.click()
      emit('export-complete', 'png')
    })
  }

  img.src = url
}

const exportSVG = () => {
  const svgElement = svgRef.value
  const svgString = new XMLSerializer().serializeToString(svgElement)
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)

  const link = document.createElement('a')
  link.download = `graph-${Date.now()}.svg`
  link.href = url
  link.click()
  URL.revokeObjectURL(url)
  emit('export-complete', 'svg')
}

// Keyboard navigation
const handleKeydown = (event) => {
  if (event.key === 'Escape') {
    selectedNode.value = null
    nodesGroup.selectAll('circle').attr('stroke-width', 2)
  }
}

// Lifecycle
onMounted(() => {
  initializeGraph()
  window.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  if (simulation) {
    simulation.stop()
  }
  window.removeEventListener('keydown', handleKeydown)
})

// Watch for data changes
watch(() => props.data, () => {
  if (simulation) {
    simulation.nodes(nodes.value)
    simulation.force('link').links(links.value)
    renderGraph()
    simulation.alpha(0.3).restart()
  }
}, { deep: true })
</script>

<style scoped>
.graph-visualization {
  position: relative;
  width: 100%;
  height: 100%;
  background: #fafafa;
  border-radius: 8px;
  overflow: hidden;
}

.graph-controls {
  position: absolute;
  top: 16px;
  left: 16px;
  z-index: 10;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.control-group {
  display: flex;
  gap: 8px;
  align-items: center;
  background: white;
  padding: 12px;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.search-input {
  padding: 8px 12px;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 14px;
  min-width: 200px;
}

.search-input:focus {
  outline: none;
  border-color: #4A90E2;
  box-shadow: 0 0 0 3px rgba(74, 144, 226, 0.1);
}

.control-btn {
  padding: 8px 16px;
  background: #4A90E2;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
  display: flex;
  align-items: center;
  gap: 6px;
  transition: background 0.2s;
}

.control-btn:hover {
  background: #357ABD;
}

.control-btn:focus {
  outline: none;
  box-shadow: 0 0 0 3px rgba(74, 144, 226, 0.3);
}

.legend {
  background: white;
  padding: 12px;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  max-width: 300px;
}

.legend h4 {
  margin: 0 0 12px 0;
  font-size: 14px;
  font-weight: 600;
  color: #333;
}

.legend-items {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.legend-label {
  font-size: 12px;
  color: #666;
}

.graph-svg {
  display: block;
  background: white;
}

.link {
  transition: opacity 0.2s;
}

.node {
  transition: all 0.2s;
}

.node:hover {
  r: 12;
}

.node:focus {
  outline: none;
  stroke: #4A90E2;
  stroke-width: 3px;
}

.node-label {
  font-family: system-ui, -apple-system, sans-serif;
  user-select: none;
  transition: opacity 0.2s;
}

.keyboard-hint {
  position: absolute;
  bottom: 16px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(0, 0, 0, 0.8);
  color: white;
  padding: 8px 16px;
  border-radius: 4px;
  font-size: 12px;
  pointer-events: none;
}

kbd {
  background: rgba(255, 255, 255, 0.2);
  padding: 2px 6px;
  border-radius: 3px;
  font-family: monospace;
}

/* Responsive design */
@media (max-width: 768px) {
  .graph-controls {
    top: 8px;
    left: 8px;
  }

  .control-group {
    flex-wrap: wrap;
    padding: 8px;
  }

  .search-input {
    min-width: 150px;
  }

  .legend {
    max-width: 250px;
  }
}
</style>
