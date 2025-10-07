/**
 * Pathway Store - Manages neural pathway visualization state
 */
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { apiClient, type PathwayInfo, type PathwayQuery, type PathwayResponse, type NeuralConcept } from '../services/api'

export interface GraphNode {
  id: string
  label: string
  type: 'concept' | 'cluster'
  category?: string
  confidence?: number
  attributes?: Record<string, any>
  x?: number
  y?: number
}

export interface GraphEdge {
  id: string
  source: string
  target: string
  type: string
  strength: number
  pathway_type: string
  metadata?: Record<string, any>
}

export interface GraphData {
  nodes: GraphNode[]
  edges: GraphEdge[]
}

export interface PathwayFilters {
  relationshipTypes: string[]
  pathwayTypes: string[]
  minStrength: number
  categories: string[]
}

export const usePathwayStore = defineStore('pathway', () => {
  // State
  const pathways = ref<PathwayInfo[]>([])
  const concepts = ref<Map<string, NeuralConcept>>(new Map())
  const graphData = ref<GraphData>({ nodes: [], edges: [] })
  const selectedNode = ref<GraphNode | null>(null)
  const selectedEdge = ref<GraphEdge | null>(null)
  const filters = ref<PathwayFilters>({
    relationshipTypes: [],
    pathwayTypes: [],
    minStrength: 0,
    categories: []
  })
  const loading = ref(false)
  const error = ref<string | null>(null)
  const zoom = ref(1)
  const center = ref({ x: 0, y: 0 })

  // Available options
  const availableRelationshipTypes = ref<string[]>([
    'causal',
    'temporal',
    'spatial',
    'logical',
    'categorical',
    'associative',
    'compositional',
    'comparative',
    'functional',
    'dependency',
    'semantic'
  ])

  const availablePathwayTypes = ref<string[]>([
    'direct',
    'indirect',
    'bidirectional',
    'hierarchical'
  ])

  const availableCategories = ref<string[]>([])

  // Getters
  const filteredGraphData = computed(() => {
    const { relationshipTypes, pathwayTypes, minStrength, categories } = filters.value

    // Filter edges
    const filteredEdges = graphData.value.edges.filter(edge => {
      if (relationshipTypes.length > 0 && !relationshipTypes.includes(edge.type)) return false
      if (pathwayTypes.length > 0 && !pathwayTypes.includes(edge.pathway_type)) return false
      if (edge.strength < minStrength) return false
      return true
    })

    // Get node IDs from filtered edges
    const nodeIds = new Set<string>()
    filteredEdges.forEach(edge => {
      nodeIds.add(edge.source)
      nodeIds.add(edge.target)
    })

    // Filter nodes
    let filteredNodes = graphData.value.nodes.filter(node => nodeIds.has(node.id))

    if (categories.length > 0) {
      filteredNodes = filteredNodes.filter(node =>
        node.category && categories.includes(node.category)
      )
    }

    return {
      nodes: filteredNodes,
      edges: filteredEdges
    }
  })

  const nodeCount = computed(() => filteredGraphData.value.nodes.length)
  const edgeCount = computed(() => filteredGraphData.value.edges.length)

  const statistics = computed(() => ({
    totalPathways: pathways.value.length,
    totalConcepts: concepts.value.size,
    visibleNodes: nodeCount.value,
    visibleEdges: edgeCount.value,
    averageStrength: pathways.value.length > 0
      ? pathways.value.reduce((sum, p) => sum + p.strength, 0) / pathways.value.length
      : 0,
    relationshipTypeDistribution: getRelationshipTypeDistribution(),
    pathwayTypeDistribution: getPathwayTypeDistribution()
  }))

  // Actions
  async function queryPathways(query: PathwayQuery = {}) {
    loading.value = true
    error.value = null

    try {
      const response: PathwayResponse = await apiClient.queryPathways(query)
      pathways.value = response.pathways

      // Build graph data from pathways
      buildGraphData()

      return response
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Failed to query pathways'
      throw err
    } finally {
      loading.value = false
    }
  }

  async function loadPathwaysForContent(contentId: string) {
    return queryPathways({
      concept_id: contentId,
      max_results: 500
    })
  }

  async function getPathway(pathwayId: string) {
    loading.value = true
    error.value = null

    try {
      const pathway = await apiClient.getPathway(pathwayId)

      // Update in pathways array
      const index = pathways.value.findIndex(p => p.id === pathwayId)
      if (index !== -1) {
        pathways.value[index] = pathway
      } else {
        pathways.value.push(pathway)
      }

      buildGraphData()
      return pathway
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Failed to fetch pathway'
      throw err
    } finally {
      loading.value = false
    }
  }

  async function getConcept(conceptId: string) {
    loading.value = true
    error.value = null

    try {
      const concept = await apiClient.getConcept(conceptId)
      concepts.value.set(conceptId, concept)
      buildGraphData()
      return concept
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Failed to fetch concept'
      throw err
    } finally {
      loading.value = false
    }
  }

  function buildGraphData() {
    const nodes: GraphNode[] = []
    const edges: GraphEdge[] = []
    const nodeMap = new Map<string, GraphNode>()

    // Build nodes from concepts
    concepts.value.forEach((concept, id) => {
      if (!nodeMap.has(id)) {
        const node: GraphNode = {
          id,
          label: concept.label,
          type: 'concept',
          category: concept.category,
          confidence: concept.confidence,
          attributes: concept.attributes
        }
        nodeMap.set(id, node)
        nodes.push(node)

        // Update available categories
        if (concept.category && !availableCategories.value.includes(concept.category)) {
          availableCategories.value.push(concept.category)
        }
      }
    })

    // Build nodes and edges from pathways
    pathways.value.forEach(pathway => {
      // Ensure source node exists
      if (!nodeMap.has(pathway.source_concept)) {
        const node: GraphNode = {
          id: pathway.source_concept,
          label: pathway.source_concept,
          type: 'concept'
        }
        nodeMap.set(pathway.source_concept, node)
        nodes.push(node)
      }

      // Ensure target node exists
      if (!nodeMap.has(pathway.target_concept)) {
        const node: GraphNode = {
          id: pathway.target_concept,
          label: pathway.target_concept,
          type: 'concept'
        }
        nodeMap.set(pathway.target_concept, node)
        nodes.push(node)
      }

      // Add edge
      edges.push({
        id: pathway.id,
        source: pathway.source_concept,
        target: pathway.target_concept,
        type: pathway.relationship_type,
        strength: pathway.strength,
        pathway_type: pathway.pathway_type,
        metadata: pathway.metadata
      })
    })

    graphData.value = { nodes, edges }
  }

  function setFilters(newFilters: Partial<PathwayFilters>) {
    filters.value = { ...filters.value, ...newFilters }
  }

  function resetFilters() {
    filters.value = {
      relationshipTypes: [],
      pathwayTypes: [],
      minStrength: 0,
      categories: []
    }
  }

  function selectNode(node: GraphNode | null) {
    selectedNode.value = node
    selectedEdge.value = null
  }

  function selectEdge(edge: GraphEdge | null) {
    selectedEdge.value = edge
    selectedNode.value = null
  }

  function setZoom(newZoom: number) {
    zoom.value = Math.max(0.1, Math.min(5, newZoom))
  }

  function setCenter(x: number, y: number) {
    center.value = { x, y }
  }

  function resetView() {
    zoom.value = 1
    center.value = { x: 0, y: 0 }
  }

  function clearError() {
    error.value = null
  }

  // Helper functions
  function getRelationshipTypeDistribution() {
    const distribution: Record<string, number> = {}
    pathways.value.forEach(p => {
      distribution[p.relationship_type] = (distribution[p.relationship_type] || 0) + 1
    })
    return distribution
  }

  function getPathwayTypeDistribution() {
    const distribution: Record<string, number> = {}
    pathways.value.forEach(p => {
      distribution[p.pathway_type] = (distribution[p.pathway_type] || 0) + 1
    })
    return distribution
  }

  return {
    // State
    pathways,
    concepts,
    graphData,
    selectedNode,
    selectedEdge,
    filters,
    loading,
    error,
    zoom,
    center,
    availableRelationshipTypes,
    availablePathwayTypes,
    availableCategories,

    // Getters
    filteredGraphData,
    nodeCount,
    edgeCount,
    statistics,

    // Actions
    queryPathways,
    loadPathwaysForContent,
    getPathway,
    getConcept,
    buildGraphData,
    setFilters,
    resetFilters,
    selectNode,
    selectEdge,
    setZoom,
    setCenter,
    resetView,
    clearError
  }
})
