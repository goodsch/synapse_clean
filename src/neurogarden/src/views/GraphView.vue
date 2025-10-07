<template>
  <div class="graph-view">
    <div class="graph-header">
      <h1>Knowledge Graph</h1>
      <div class="header-controls">
        <select v-model="selectedDataset" class="dataset-selector">
          <option value="full">Full Graph</option>
          <option value="concepts">Concepts Only</option>
          <option value="documents">Documents Only</option>
          <option value="relationships">Relationships Only</option>
        </select>
        <button @click="refreshData" class="refresh-btn">
          Refresh Data
        </button>
      </div>
    </div>

    <div class="graph-container">
      <GraphVisualization
        :width="graphDimensions.width"
        :height="graphDimensions.height"
        :data="graphData"
        :interactive="true"
        @node-click="handleNodeClick"
        @node-hover="handleNodeHover"
        @export-complete="handleExportComplete"
      />

      <NodeDetailsPanel
        v-if="selectedNode"
        :node="selectedNode"
        :edges="graphData.edges"
        :nodes="graphData.nodes"
        :relationship-types="relationshipTypes"
        @close="selectedNode = null"
        @navigate-to-node="navigateToNode"
        @edit-node="editNode"
        @delete-node="deleteNode"
        @export-node="exportNode"
      />
    </div>

    <div v-if="loading" class="loading-overlay">
      <div class="spinner"></div>
      <p>Loading graph data...</p>
    </div>

    <div v-if="error" class="error-message">
      <p>{{ error }}</p>
      <button @click="refreshData">Retry</button>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import GraphVisualization from '../components/Graph/GraphVisualization.vue'
import NodeDetailsPanel from '../components/Graph/NodeDetailsPanel.vue'
import { useContentStore } from '../stores/content'

const contentStore = useContentStore()

// State
const selectedNode = ref(null)
const selectedDataset = ref('full')
const loading = ref(false)
const error = ref(null)
const graphDimensions = ref({
  width: 1200,
  height: 800
})

// Relationship types configuration (same as GraphVisualization)
const relationshipTypes = [
  { type: 'kind_of', label: 'Kind Of', color: '#4A90E2', width: 2, dashArray: 'none' },
  { type: 'part_of', label: 'Part Of', color: '#5CA3E2', width: 2, dashArray: 'none' },
  { type: 'precedes', label: 'Precedes', color: '#50C878', width: 2, dashArray: '5,5' },
  { type: 'depends_on', label: 'Depends On', color: '#FF8C42', width: 2, dashArray: 'none' },
  { type: 'supports', label: 'Supports', color: '#9B59B6', width: 2, dashArray: '2,2' },
  { type: 'contradicts', label: 'Contradicts', color: '#E74C3C', width: 2, dashArray: '2,2' },
  { type: 'analog_to', label: 'Analog To', color: '#00CED1', width: 2, dashArray: '5,5' },
  { type: 'exemplifies', label: 'Exemplifies', color: '#48D1CC', width: 2, dashArray: '5,5' },
  { type: 'implemented_by', label: 'Implemented By', color: '#F4D03F', width: 2, dashArray: 'none' },
  { type: 'maps_to', label: 'Maps To', color: '#F7DC6F', width: 2, dashArray: 'none' },
  { type: 'co_occurs_with', label: 'Co-occurs With', color: '#95A5A6', width: 1, dashArray: 'none' }
]

// Mock graph data (replace with actual API call)
const graphData = computed(() => {
  // In production, this would come from contentStore or API
  return {
    nodes: generateMockNodes(50),
    edges: generateMockEdges(80)
  }
})

// Generate mock data for demonstration
function generateMockNodes(count) {
  const nodeTypes = ['concept', 'document', 'entity', 'category']
  const nodes = []

  for (let i = 0; i < count; i++) {
    const type = nodeTypes[Math.floor(Math.random() * nodeTypes.length)]
    nodes.push({
      id: `node-${i}`,
      label: `${type.charAt(0).toUpperCase() + type.slice(1)} ${i}`,
      type: type,
      color: getNodeColor(type),
      size: 8 + Math.random() * 6,
      properties: {
        description: `Sample ${type} node`,
        importance: Math.random()
      },
      metadata: {
        created: Date.now() - Math.random() * 86400000 * 30,
        updated: Date.now() - Math.random() * 86400000 * 7,
        confidence: 0.7 + Math.random() * 0.3
      }
    })
  }

  return nodes
}

function generateMockEdges(count) {
  const edges = []
  const nodeCount = 50

  for (let i = 0; i < count; i++) {
    const relType = relationshipTypes[Math.floor(Math.random() * relationshipTypes.length)]
    const source = Math.floor(Math.random() * nodeCount)
    let target = Math.floor(Math.random() * nodeCount)

    // Avoid self-loops
    while (target === source) {
      target = Math.floor(Math.random() * nodeCount)
    }

    edges.push({
      source: `node-${source}`,
      target: `node-${target}`,
      type: relType.type,
      weight: Math.random()
    })
  }

  return edges
}

function getNodeColor(type) {
  const colorMap = {
    concept: '#69b3a2',
    document: '#4A90E2',
    entity: '#FF8C42',
    category: '#9B59B6'
  }
  return colorMap[type] || '#95A5A6'
}

// Event handlers
const handleNodeClick = (node) => {
  selectedNode.value = node
}

const handleNodeHover = (node) => {
  // Optional: Show tooltip or update status
  console.log('Hovering over:', node.label)
}

const handleExportComplete = (format) => {
  console.log(`Graph exported as ${format}`)
  // Optional: Show success notification
}

const navigateToNode = (node) => {
  selectedNode.value = node
  // Optional: Zoom to node in graph
}

const editNode = (node) => {
  console.log('Edit node:', node)
  // Implement edit functionality
}

const deleteNode = (node) => {
  if (confirm(`Delete node "${node.label}"?`)) {
    console.log('Delete node:', node)
    // Implement delete functionality
  }
}

const exportNode = (node) => {
  const data = JSON.stringify(node, null, 2)
  const blob = new Blob([data], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.download = `node-${node.id}.json`
  link.href = url
  link.click()
  URL.revokeObjectURL(url)
}

const refreshData = async () => {
  loading.value = true
  error.value = null

  try {
    // In production, fetch from API:
    // await contentStore.fetchGraphData(selectedDataset.value)
    await new Promise(resolve => setTimeout(resolve, 1000)) // Simulate API call
  } catch (err) {
    error.value = err.message || 'Failed to load graph data'
  } finally {
    loading.value = false
  }
}

// Handle window resize
const updateDimensions = () => {
  const container = document.querySelector('.graph-container')
  if (container) {
    graphDimensions.value = {
      width: container.clientWidth,
      height: container.clientHeight
    }
  }
}

// Lifecycle
onMounted(() => {
  updateDimensions()
  window.addEventListener('resize', updateDimensions)
  refreshData()
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', updateDimensions)
})
</script>

<style scoped>
.graph-view {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: #f5f5f5;
}

.graph-header {
  padding: 20px 24px;
  background: white;
  border-bottom: 1px solid #e0e0e0;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.graph-header h1 {
  margin: 0;
  font-size: 24px;
  font-weight: 600;
  color: #333;
}

.header-controls {
  display: flex;
  gap: 12px;
  align-items: center;
}

.dataset-selector {
  padding: 8px 12px;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 14px;
  background: white;
  cursor: pointer;
}

.dataset-selector:focus {
  outline: none;
  border-color: #4A90E2;
}

.refresh-btn {
  padding: 8px 16px;
  background: #4A90E2;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
  transition: background 0.2s;
}

.refresh-btn:hover {
  background: #357ABD;
}

.graph-container {
  flex: 1;
  position: relative;
  overflow: hidden;
}

.loading-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(255, 255, 255, 0.9);
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  z-index: 1000;
}

.spinner {
  width: 50px;
  height: 50px;
  border: 4px solid #e0e0e0;
  border-top-color: #4A90E2;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.loading-overlay p {
  margin-top: 16px;
  font-size: 16px;
  color: #666;
}

.error-message {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background: white;
  padding: 24px;
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  text-align: center;
  z-index: 1000;
}

.error-message p {
  margin: 0 0 16px 0;
  color: #E74C3C;
  font-size: 16px;
}

.error-message button {
  padding: 8px 16px;
  background: #4A90E2;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
}

.error-message button:hover {
  background: #357ABD;
}
</style>
