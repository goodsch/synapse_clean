import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import apiClient from '../services/api'

export interface GraphNode {
  id: string
  label: string
  type: 'concept' | 'entity' | 'topic' | 'document' | 'author' | 'tag'
  properties: {
    name: string
    description?: string
    count?: number
    weight?: number
    strength?: number
    created_at?: string
    updated_at?: string
    [key: string]: any
  }
  x?: number
  y?: number
  color?: string
  size?: number
}

export interface GraphEdge {
  id: string
  from: string
  to: string
  type: string
  label?: string
  properties: {
    strength?: number
    weight?: number
    count?: number
    direction?: string
    created_at?: string
    [key: string]: any
  }
  color?: string
  width?: number
  arrows?: string
}

export interface GraphData {
  nodes: GraphNode[]
  edges: GraphEdge[]
}

export interface KnowledgeGraphFilters {
  nodeTypes: string[]
  edgeTypes: string[]
  minStrength: number
  maxDepth: number
  searchQuery: string
  dateRange: {
    from: string
    to: string
  }
  hideIsolated: boolean
}

export interface GraphLayout {
  type: 'hierarchical' | 'force' | 'circular' | 'spring'
  direction?: 'UD' | 'DU' | 'LR' | 'RL'
  spacing?: number
}

export interface QueryOptions {
  startNodeId?: string
  depth?: number
  limit?: number
  filters?: Partial<KnowledgeGraphFilters>
}

export const useKnowledgeGraphStore = defineStore('knowledgeGraph', () => {
  // State
  const graphData = ref<GraphData>({ nodes: [], edges: [] })
  const loading = ref(false)
  const error = ref<string | null>(null)
  const selectedNode = ref<GraphNode | null>(null)
  const selectedEdge = ref<GraphEdge | null>(null)
  const highlightedNodes = ref<Set<string>>(new Set())
  const filters = ref<KnowledgeGraphFilters>({
    nodeTypes: [],
    edgeTypes: [],
    minStrength: 0,
    maxDepth: 3,
    searchQuery: '',
    dateRange: { from: '', to: '' },
    hideIsolated: false
  })
  const layout = ref<GraphLayout>({
    type: 'force',
    direction: 'UD',
    spacing: 100
  })
  const scale = ref(1)
  const position = ref({ x: 0, y: 0 })

  // WebSocket connection for real-time updates
  const ws = ref<WebSocket | null>(null)
  const isConnected = ref(false)

  // Getters
  const nodeCount = computed(() => filteredGraphData.value.nodes.length)
  const edgeCount = computed(() => filteredGraphData.value.edges.length)

  const filteredGraphData = computed((): GraphData => {
    let nodes = [...graphData.value.nodes]
    let edges = [...graphData.value.edges]

    // Filter by node types
    if (filters.value.nodeTypes.length > 0) {
      nodes = nodes.filter(node => filters.value.nodeTypes.includes(node.type))
    }

    // Filter by edge types
    if (filters.value.edgeTypes.length > 0) {
      edges = edges.filter(edge => filters.value.edgeTypes.includes(edge.type))
    }

    // Filter by minimum strength
    if (filters.value.minStrength > 0) {
      edges = edges.filter(
        edge => (edge.properties.strength || 0) >= filters.value.minStrength
      )
    }

    // Filter by search query
    if (filters.value.searchQuery) {
      const query = filters.value.searchQuery.toLowerCase()
      nodes = nodes.filter(
        node =>
          node.label.toLowerCase().includes(query) ||
          node.properties.name.toLowerCase().includes(query) ||
          (node.properties.description?.toLowerCase().includes(query) ?? false)
      )
    }

    // Filter isolated nodes
    if (filters.value.hideIsolated) {
      const nodeIds = new Set(nodes.map(n => n.id))
      const connectedNodes = new Set<string>()
      edges.forEach(edge => {
        if (nodeIds.has(edge.from) && nodeIds.has(edge.to)) {
          connectedNodes.add(edge.from)
          connectedNodes.add(edge.to)
        }
      })
      nodes = nodes.filter(node => connectedNodes.has(node.id))
    }

    // Filter edges to only include those with both nodes present
    const nodeIds = new Set(nodes.map(n => n.id))
    edges = edges.filter(edge => nodeIds.has(edge.from) && nodeIds.has(edge.to))

    return { nodes, edges }
  })

  const availableNodeTypes = computed(() => {
    const types = new Set<string>()
    graphData.value.nodes.forEach(node => types.add(node.type))
    return Array.from(types).sort()
  })

  const availableEdgeTypes = computed(() => {
    const types = new Set<string>()
    graphData.value.edges.forEach(edge => types.add(edge.type))
    return Array.from(types).sort()
  })

  const selectedNodeNeighbors = computed(() => {
    if (!selectedNode.value) return { nodes: [], edges: [] }

    const nodeId = selectedNode.value.id
    const neighborEdges = graphData.value.edges.filter(
      edge => edge.from === nodeId || edge.to === nodeId
    )

    const neighborNodeIds = new Set<string>()
    neighborEdges.forEach(edge => {
      if (edge.from === nodeId) neighborNodeIds.add(edge.to)
      if (edge.to === nodeId) neighborNodeIds.add(edge.from)
    })

    const neighborNodes = graphData.value.nodes.filter(node =>
      neighborNodeIds.has(node.id)
    )

    return { nodes: neighborNodes, edges: neighborEdges }
  })

  const statistics = computed(() => {
    const nodeCounts: Record<string, number> = {}
    const edgeCounts: Record<string, number> = {}

    graphData.value.nodes.forEach(node => {
      nodeCounts[node.type] = (nodeCounts[node.type] || 0) + 1
    })

    graphData.value.edges.forEach(edge => {
      edgeCounts[edge.type] = (edgeCounts[edge.type] || 0) + 1
    })

    // Calculate density
    const n = graphData.value.nodes.length
    const e = graphData.value.edges.length
    const maxEdges = n * (n - 1)
    const density = maxEdges > 0 ? e / maxEdges : 0

    return {
      totalNodes: n,
      totalEdges: e,
      density: density.toFixed(4),
      nodeCounts,
      edgeCounts
    }
  })

  // Actions
  async function loadGraph(options?: QueryOptions) {
    loading.value = true
    error.value = null

    try {
      const response = await apiClient.get('/api/knowledge/graph', {
        params: {
          start_node_id: options?.startNodeId,
          depth: options?.depth || filters.value.maxDepth,
          limit: options?.limit,
          ...options?.filters
        }
      })

      graphData.value = {
        nodes: response.data.nodes || [],
        edges: response.data.edges || []
      }

      return response.data
    } catch (err: any) {
      error.value = err.response?.data?.message || 'Failed to load knowledge graph'
      console.error('Knowledge graph load error:', err)
      throw err
    } finally {
      loading.value = false
    }
  }

  async function queryGraph(query: string, options?: QueryOptions) {
    loading.value = true
    error.value = null

    try {
      const response = await apiClient.post('/api/knowledge/query', {
        query,
        depth: options?.depth || filters.value.maxDepth,
        limit: options?.limit,
        ...options?.filters
      })

      graphData.value = {
        nodes: response.data.nodes || [],
        edges: response.data.edges || []
      }

      return response.data
    } catch (err: any) {
      error.value = err.response?.data?.message || 'Query failed'
      console.error('Knowledge graph query error:', err)
      throw err
    } finally {
      loading.value = false
    }
  }

  async function expandNode(nodeId: string, depth = 1) {
    loading.value = true
    error.value = null

    try {
      const response = await apiClient.get(`/api/knowledge/expand/${nodeId}`, {
        params: { depth }
      })

      // Merge new nodes and edges with existing ones
      const existingNodeIds = new Set(graphData.value.nodes.map(n => n.id))
      const existingEdgeIds = new Set(graphData.value.edges.map(e => e.id))

      const newNodes = (response.data.nodes || []).filter(
        (n: GraphNode) => !existingNodeIds.has(n.id)
      )
      const newEdges = (response.data.edges || []).filter(
        (e: GraphEdge) => !existingEdgeIds.has(e.id)
      )

      graphData.value = {
        nodes: [...graphData.value.nodes, ...newNodes],
        edges: [...graphData.value.edges, ...newEdges]
      }

      return response.data
    } catch (err: any) {
      error.value = err.response?.data?.message || 'Failed to expand node'
      console.error('Node expansion error:', err)
      throw err
    } finally {
      loading.value = false
    }
  }

  function selectNode(node: GraphNode | null) {
    selectedNode.value = node
    selectedEdge.value = null

    // Update highlighted nodes
    if (node) {
      const neighbors = selectedNodeNeighbors.value
      highlightedNodes.value = new Set([
        node.id,
        ...neighbors.nodes.map(n => n.id)
      ])
    } else {
      highlightedNodes.value.clear()
    }
  }

  function selectEdge(edge: GraphEdge | null) {
    selectedEdge.value = edge
    selectedNode.value = null

    // Highlight connected nodes
    if (edge) {
      highlightedNodes.value = new Set([edge.from, edge.to])
    } else {
      highlightedNodes.value.clear()
    }
  }

  function setFilters(newFilters: Partial<KnowledgeGraphFilters>) {
    filters.value = { ...filters.value, ...newFilters }
  }

  function resetFilters() {
    filters.value = {
      nodeTypes: [],
      edgeTypes: [],
      minStrength: 0,
      maxDepth: 3,
      searchQuery: '',
      dateRange: { from: '', to: '' },
      hideIsolated: false
    }
  }

  function setLayout(newLayout: Partial<GraphLayout>) {
    layout.value = { ...layout.value, ...newLayout }
  }

  function setViewTransform(newScale: number, newPosition: { x: number; y: number }) {
    scale.value = newScale
    position.value = newPosition
  }

  function resetView() {
    scale.value = 1
    position.value = { x: 0, y: 0 }
  }

  function clearGraph() {
    graphData.value = { nodes: [], edges: [] }
    selectedNode.value = null
    selectedEdge.value = null
    highlightedNodes.value.clear()
  }

  function clearError() {
    error.value = null
  }

  // WebSocket real-time updates
  function connectWebSocket() {
    if (ws.value?.readyState === WebSocket.OPEN) {
      return
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const wsUrl = `${protocol}//${window.location.host}/api/knowledge/ws`

    ws.value = new WebSocket(wsUrl)

    ws.value.onopen = () => {
      isConnected.value = true
      console.log('Knowledge graph WebSocket connected')
    }

    ws.value.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data)
        handleWebSocketMessage(message)
      } catch (err) {
        console.error('Failed to parse WebSocket message:', err)
      }
    }

    ws.value.onerror = (err) => {
      console.error('Knowledge graph WebSocket error:', err)
    }

    ws.value.onclose = () => {
      isConnected.value = false
      console.log('Knowledge graph WebSocket disconnected')

      // Attempt reconnection after 5 seconds
      setTimeout(() => {
        if (!isConnected.value) {
          connectWebSocket()
        }
      }, 5000)
    }
  }

  function disconnectWebSocket() {
    if (ws.value) {
      ws.value.close()
      ws.value = null
      isConnected.value = false
    }
  }

  function handleWebSocketMessage(message: any) {
    switch (message.type) {
      case 'node_added':
        if (!graphData.value.nodes.find(n => n.id === message.data.id)) {
          graphData.value.nodes.push(message.data)
        }
        break

      case 'node_updated':
        {
          const index = graphData.value.nodes.findIndex(
            n => n.id === message.data.id
          )
          if (index !== -1) {
            graphData.value.nodes[index] = message.data
          }
        }
        break

      case 'node_deleted':
        graphData.value.nodes = graphData.value.nodes.filter(
          n => n.id !== message.data.id
        )
        graphData.value.edges = graphData.value.edges.filter(
          e => e.from !== message.data.id && e.to !== message.data.id
        )
        if (selectedNode.value?.id === message.data.id) {
          selectNode(null)
        }
        break

      case 'edge_added':
        if (!graphData.value.edges.find(e => e.id === message.data.id)) {
          graphData.value.edges.push(message.data)
        }
        break

      case 'edge_updated':
        {
          const index = graphData.value.edges.findIndex(
            e => e.id === message.data.id
          )
          if (index !== -1) {
            graphData.value.edges[index] = message.data
          }
        }
        break

      case 'edge_deleted':
        graphData.value.edges = graphData.value.edges.filter(
          e => e.id !== message.data.id
        )
        if (selectedEdge.value?.id === message.data.id) {
          selectEdge(null)
        }
        break

      case 'graph_updated':
        // Full graph refresh
        loadGraph()
        break
    }
  }

  return {
    // State
    graphData,
    loading,
    error,
    selectedNode,
    selectedEdge,
    highlightedNodes,
    filters,
    layout,
    scale,
    position,
    isConnected,

    // Getters
    nodeCount,
    edgeCount,
    filteredGraphData,
    availableNodeTypes,
    availableEdgeTypes,
    selectedNodeNeighbors,
    statistics,

    // Actions
    loadGraph,
    queryGraph,
    expandNode,
    selectNode,
    selectEdge,
    setFilters,
    resetFilters,
    setLayout,
    setViewTransform,
    resetView,
    clearGraph,
    clearError,
    connectWebSocket,
    disconnectWebSocket
  }
})
