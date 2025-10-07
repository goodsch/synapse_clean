import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import apiClient from '../services/api.js'

export const useKnowledgeGraphStore = defineStore('knowledgeGraph', () => {
  // State
  const nodes = ref([])
  const edges = ref([])
  const selectedNode = ref(null)
  const selectedNodes = ref([])
  const loading = ref(false)
  const error = ref(null)
  const graphLayout = ref('force')
  const filters = ref({
    nodeTypes: [],
    edgeTypes: [],
    minConnections: 0,
    maxDepth: 3
  })
  const searchResults = ref([])

  // Getters
  const nodeById = computed(() => (id) => {
    return nodes.value.find(node => node.id === id)
  })

  const connectedNodes = computed(() => (nodeId) => {
    const connectedEdges = edges.value.filter(
      edge => edge.source === nodeId || edge.target === nodeId
    )
    const connectedNodeIds = new Set()
    
    connectedEdges.forEach(edge => {
      connectedNodeIds.add(edge.source === nodeId ? edge.target : edge.source)
    })
    
    return nodes.value.filter(node => connectedNodeIds.has(node.id))
  })

  const nodesByType = computed(() => {
    const grouped = {}
    nodes.value.forEach(node => {
      if (!grouped[node.type]) {
        grouped[node.type] = []
      }
      grouped[node.type].push(node)
    })
    return grouped
  })

  const filteredNodes = computed(() => {
    let filtered = nodes.value
    
    if (filters.value.nodeTypes.length > 0) {
      filtered = filtered.filter(node => 
        filters.value.nodeTypes.includes(node.type)
      )
    }
    
    if (filters.value.minConnections > 0) {
      filtered = filtered.filter(node => {
        const connections = edges.value.filter(
          edge => edge.source === node.id || edge.target === node.id
        ).length
        return connections >= filters.value.minConnections
      })
    }
    
    return filtered
  })

  const filteredEdges = computed(() => {
    let filtered = edges.value
    
    if (filters.value.edgeTypes.length > 0) {
      filtered = filtered.filter(edge => 
        filters.value.edgeTypes.includes(edge.type)
      )
    }
    
    // Only include edges where both nodes are in filtered nodes
    const filteredNodeIds = new Set(filteredNodes.value.map(n => n.id))
    filtered = filtered.filter(edge => 
      filteredNodeIds.has(edge.source) && filteredNodeIds.has(edge.target)
    )
    
    return filtered
  })

  const graphStats = computed(() => {
    return {
      nodeCount: nodes.value.length,
      edgeCount: edges.value.length,
      avgConnections: nodes.value.length > 0 
        ? (edges.value.length * 2) / nodes.value.length 
        : 0,
      nodeTypes: [...new Set(nodes.value.map(n => n.type))],
      edgeTypes: [...new Set(edges.value.map(e => e.type))]
    }
  })

  // Actions
  async function loadGraph(contentId, depth = 2) {
    loading.value = true
    error.value = null
    
    try {
      const response = await apiClient.getKnowledgeGraph(contentId, depth)
      const graphData = response.data
      
      nodes.value = graphData.nodes || []
      edges.value = graphData.edges || []
      
      return graphData
    } catch (err) {
      error.value = err.response?.data?.message || 'Failed to load knowledge graph'
      throw err
    } finally {
      loading.value = false
    }
  }

  async function loadNodes(nodeFilters = {}) {
    loading.value = true
    error.value = null
    
    try {
      const response = await apiClient.getGraphNodes(nodeFilters)
      nodes.value = response.data.nodes || []
      return response.data
    } catch (err) {
      error.value = err.response?.data?.message || 'Failed to load nodes'
      throw err
    } finally {
      loading.value = false
    }
  }

  async function loadEdges(nodeIds = []) {
    loading.value = true
    error.value = null
    
    try {
      const response = await apiClient.getGraphEdges(nodeIds)
      edges.value = response.data.edges || []
      return response.data
    } catch (err) {
      error.value = err.response?.data?.message || 'Failed to load edges'
      throw err
    } finally {
      loading.value = false
    }
  }

  function selectNode(node) {
    selectedNode.value = node
    if (!selectedNodes.value.find(n => n.id === node.id)) {
      selectedNodes.value.push(node)
    }
  }

  function deselectNode(nodeId) {
    selectedNode.value = selectedNode.value?.id === nodeId ? null : selectedNode.value
    selectedNodes.value = selectedNodes.value.filter(n => n.id !== nodeId)
  }

  function clearSelection() {
    selectedNode.value = null
    selectedNodes.value = []
  }

  function setGraphLayout(layout) {
    graphLayout.value = layout
  }

  function updateFilters(newFilters) {
    filters.value = { ...filters.value, ...newFilters }
  }

  function clearFilters() {
    filters.value = {
      nodeTypes: [],
      edgeTypes: [],
      minConnections: 0,
      maxDepth: 3
    }
  }

  function searchNodes(query) {
    if (!query.trim()) {
      searchResults.value = []
      return
    }
    
    const lowerQuery = query.toLowerCase()
    searchResults.value = nodes.value.filter(node => 
      node.label?.toLowerCase().includes(lowerQuery) ||
      node.properties?.name?.toLowerCase().includes(lowerQuery) ||
      node.properties?.description?.toLowerCase().includes(lowerQuery)
    )
  }

  function expandNode(nodeId, depth = 1) {
    // This would typically make an API call to get more connected nodes
    const connectedNodeIds = connectedNodes.value(nodeId).map(n => n.id)
    return loadEdges([nodeId, ...connectedNodeIds])
  }

  function centerOnNode(nodeId) {
    // This would trigger the graph visualization to center on a specific node
    selectNode(nodeById.value(nodeId))
  }

  function clearError() {
    error.value = null
  }

  function addNode(node) {
    if (!nodes.value.find(n => n.id === node.id)) {
      nodes.value.push(node)
    }
  }

  function removeNode(nodeId) {
    nodes.value = nodes.value.filter(n => n.id !== nodeId)
    edges.value = edges.value.filter(e => e.source !== nodeId && e.target !== nodeId)
  }

  function addEdge(edge) {
    if (!edges.value.find(e => 
      e.source === edge.source && e.target === edge.target && e.type === edge.type
    )) {
      edges.value.push(edge)
    }
  }

  function removeEdge(edgeId) {
    edges.value = edges.value.filter(e => e.id !== edgeId)
  }

  // WebSocket handler for graph refresh
  async function refreshGraph() {
    // Reload current graph if we have a selected node
    if (selectedNode.value) {
      await loadGraph(selectedNode.value.id, filters.value.maxDepth)
    }
  }

  return {
    // State
    nodes,
    edges,
    selectedNode,
    selectedNodes,
    loading,
    error,
    graphLayout,
    filters,
    searchResults,
    
    // Getters
    nodeById,
    connectedNodes,
    nodesByType,
    filteredNodes,
    filteredEdges,
    graphStats,
    
    // Actions
    loadGraph,
    loadNodes,
    loadEdges,
    selectNode,
    deselectNode,
    clearSelection,
    setGraphLayout,
    updateFilters,
    clearFilters,
    searchNodes,
    expandNode,
    centerOnNode,
    clearError,
    addNode,
    removeNode,
    addEdge,
    removeEdge,
    refreshGraph // WebSocket
  }
})