import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useKnowledgeGraphStore } from '../../../src/stores/knowledgeGraph'
import apiClient from '../../../src/services/api'

// Mock API client
vi.mock('../../../src/services/api', () => ({
  default: {
    getKnowledgeGraph: vi.fn(),
    getGraphNodes: vi.fn(),
    getGraphEdges: vi.fn()
  }
}))

describe('Knowledge Graph Store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  describe('State Management', () => {
    it('should initialize with default state', () => {
      const store = useKnowledgeGraphStore()

      expect(store.nodes).toEqual([])
      expect(store.edges).toEqual([])
      expect(store.selectedNode).toBe(null)
      expect(store.selectedNodes).toEqual([])
      expect(store.loading).toBe(false)
      expect(store.error).toBe(null)
      expect(store.graphLayout).toBe('force')
    })
  })

  describe('loadGraph', () => {
    it('should load graph data for content', async () => {
      const store = useKnowledgeGraphStore()
      const mockGraphData = {
        data: {
          nodes: [
            { id: 'n1', label: 'Node 1', type: 'concept' },
            { id: 'n2', label: 'Node 2', type: 'entity' }
          ],
          edges: [
            { id: 'e1', source: 'n1', target: 'n2', type: 'relates_to' }
          ]
        }
      }

      apiClient.getKnowledgeGraph.mockResolvedValue(mockGraphData)

      await store.loadGraph(1, 2)

      expect(store.nodes).toEqual(mockGraphData.data.nodes)
      expect(store.edges).toEqual(mockGraphData.data.edges)
      expect(store.loading).toBe(false)
      expect(apiClient.getKnowledgeGraph).toHaveBeenCalledWith(1, 2)
    })

    it('should handle load errors', async () => {
      const store = useKnowledgeGraphStore()
      const errorMessage = 'Graph load failed'

      apiClient.getKnowledgeGraph.mockRejectedValue({
        response: { data: { message: errorMessage } }
      })

      await expect(store.loadGraph(1)).rejects.toThrow()
      expect(store.error).toBe(errorMessage)
      expect(store.loading).toBe(false)
    })
  })

  describe('loadNodes', () => {
    it('should load nodes with filters', async () => {
      const store = useKnowledgeGraphStore()
      const mockNodes = {
        data: {
          nodes: [
            { id: 'n1', type: 'concept', label: 'Concept 1' },
            { id: 'n2', type: 'concept', label: 'Concept 2' }
          ]
        }
      }

      apiClient.getGraphNodes.mockResolvedValue(mockNodes)

      await store.loadNodes({ type: 'concept' })

      expect(store.nodes).toEqual(mockNodes.data.nodes)
      expect(apiClient.getGraphNodes).toHaveBeenCalledWith({ type: 'concept' })
    })
  })

  describe('loadEdges', () => {
    it('should load edges for node ids', async () => {
      const store = useKnowledgeGraphStore()
      const mockEdges = {
        data: {
          edges: [
            { id: 'e1', source: 'n1', target: 'n2', type: 'relates_to' }
          ]
        }
      }

      apiClient.getGraphEdges.mockResolvedValue(mockEdges)

      await store.loadEdges(['n1', 'n2'])

      expect(store.edges).toEqual(mockEdges.data.edges)
      expect(apiClient.getGraphEdges).toHaveBeenCalledWith(['n1', 'n2'])
    })
  })

  describe('Node Selection', () => {
    it('should select node', () => {
      const store = useKnowledgeGraphStore()
      const node = { id: 'n1', label: 'Node 1' }

      store.selectNode(node)

      expect(store.selectedNode).toEqual(node)
      expect(store.selectedNodes).toContainEqual(node)
    })

    it('should not duplicate selected nodes', () => {
      const store = useKnowledgeGraphStore()
      const node = { id: 'n1', label: 'Node 1' }

      store.selectNode(node)
      store.selectNode(node)

      expect(store.selectedNodes).toHaveLength(1)
    })

    it('should deselect node', () => {
      const store = useKnowledgeGraphStore()
      const node1 = { id: 'n1', label: 'Node 1' }
      const node2 = { id: 'n2', label: 'Node 2' }

      store.selectNode(node1)
      store.selectNode(node2)
      store.selectedNode = node1

      store.deselectNode('n1')

      expect(store.selectedNode).toBe(null)
      expect(store.selectedNodes).not.toContainEqual(node1)
      expect(store.selectedNodes).toContainEqual(node2)
    })

    it('should clear all selections', () => {
      const store = useKnowledgeGraphStore()
      store.selectedNode = { id: 'n1' }
      store.selectedNodes = [{ id: 'n1' }, { id: 'n2' }]

      store.clearSelection()

      expect(store.selectedNode).toBe(null)
      expect(store.selectedNodes).toEqual([])
    })
  })

  describe('Getters', () => {
    it('should get node by id', () => {
      const store = useKnowledgeGraphStore()
      store.nodes = [
        { id: 'n1', label: 'Node 1' },
        { id: 'n2', label: 'Node 2' }
      ]

      const node = store.nodeById('n2')

      expect(node).toEqual({ id: 'n2', label: 'Node 2' })
    })

    it('should get connected nodes', () => {
      const store = useKnowledgeGraphStore()
      store.nodes = [
        { id: 'n1', label: 'Node 1' },
        { id: 'n2', label: 'Node 2' },
        { id: 'n3', label: 'Node 3' }
      ]
      store.edges = [
        { source: 'n1', target: 'n2' },
        { source: 'n1', target: 'n3' }
      ]

      const connected = store.connectedNodes('n1')

      expect(connected).toHaveLength(2)
      expect(connected.map(n => n.id)).toEqual(['n2', 'n3'])
    })

    it('should group nodes by type', () => {
      const store = useKnowledgeGraphStore()
      store.nodes = [
        { id: 'n1', type: 'concept' },
        { id: 'n2', type: 'entity' },
        { id: 'n3', type: 'concept' }
      ]

      const grouped = store.nodesByType

      expect(grouped.concept).toHaveLength(2)
      expect(grouped.entity).toHaveLength(1)
    })

    it('should calculate graph statistics', () => {
      const store = useKnowledgeGraphStore()
      store.nodes = [
        { id: 'n1', type: 'concept' },
        { id: 'n2', type: 'entity' }
      ]
      store.edges = [
        { id: 'e1', type: 'relates_to' },
        { id: 'e2', type: 'part_of' }
      ]

      const stats = store.graphStats

      expect(stats.nodeCount).toBe(2)
      expect(stats.edgeCount).toBe(2)
      expect(stats.avgConnections).toBe(2)
      expect(stats.nodeTypes).toContain('concept')
      expect(stats.edgeTypes).toContain('relates_to')
    })
  })

  describe('Filters', () => {
    beforeEach(() => {
      const store = useKnowledgeGraphStore()
      store.nodes = [
        { id: 'n1', type: 'concept', label: 'Concept 1' },
        { id: 'n2', type: 'entity', label: 'Entity 1' },
        { id: 'n3', type: 'concept', label: 'Concept 2' }
      ]
      store.edges = [
        { id: 'e1', source: 'n1', target: 'n2', type: 'relates_to' },
        { id: 'e2', source: 'n1', target: 'n3', type: 'part_of' },
        { id: 'e3', source: 'n2', target: 'n3', type: 'relates_to' }
      ]
    })

    it('should filter nodes by type', () => {
      const store = useKnowledgeGraphStore()

      store.updateFilters({ nodeTypes: ['concept'] })

      expect(store.filteredNodes).toHaveLength(2)
      expect(store.filteredNodes.every(n => n.type === 'concept')).toBe(true)
    })

    it('should filter edges by type', () => {
      const store = useKnowledgeGraphStore()

      store.updateFilters({ edgeTypes: ['relates_to'] })

      expect(store.filteredEdges.every(e => e.type === 'relates_to')).toBe(true)
    })

    it('should filter nodes by minimum connections', () => {
      const store = useKnowledgeGraphStore()

      store.updateFilters({ minConnections: 2 })

      const filtered = store.filteredNodes
      expect(filtered.some(n => n.id === 'n1')).toBe(true) // Has 2 connections
      expect(filtered.some(n => n.id === 'n2')).toBe(true) // Has 2 connections
    })

    it('should filter edges to only include visible nodes', () => {
      const store = useKnowledgeGraphStore()

      store.updateFilters({ nodeTypes: ['concept'] })

      const filteredEdges = store.filteredEdges
      const filteredNodeIds = store.filteredNodes.map(n => n.id)

      filteredEdges.forEach(edge => {
        expect(filteredNodeIds).toContain(edge.source)
        expect(filteredNodeIds).toContain(edge.target)
      })
    })

    it('should clear filters', () => {
      const store = useKnowledgeGraphStore()
      store.filters.nodeTypes = ['concept']
      store.filters.minConnections = 2

      store.clearFilters()

      expect(store.filters.nodeTypes).toEqual([])
      expect(store.filters.minConnections).toBe(0)
    })
  })

  describe('Search', () => {
    it('should search nodes by label', () => {
      const store = useKnowledgeGraphStore()
      store.nodes = [
        { id: 'n1', label: 'JavaScript Basics' },
        { id: 'n2', label: 'Python Advanced' },
        { id: 'n3', label: 'JavaScript Framework' }
      ]

      store.searchNodes('JavaScript')

      expect(store.searchResults).toHaveLength(2)
      expect(store.searchResults.every(n => n.label.includes('JavaScript'))).toBe(true)
    })

    it('should search nodes by properties', () => {
      const store = useKnowledgeGraphStore()
      store.nodes = [
        { id: 'n1', properties: { name: 'React Component' } },
        { id: 'n2', properties: { description: 'React Hook' } }
      ]

      store.searchNodes('React')

      expect(store.searchResults).toHaveLength(2)
    })

    it('should clear search results for empty query', () => {
      const store = useKnowledgeGraphStore()
      store.searchResults = [{ id: 'n1' }]

      store.searchNodes('')

      expect(store.searchResults).toEqual([])
    })
  })

  describe('Graph Manipulation', () => {
    it('should add node', () => {
      const store = useKnowledgeGraphStore()
      const newNode = { id: 'n1', label: 'New Node' }

      store.addNode(newNode)

      expect(store.nodes).toContainEqual(newNode)
    })

    it('should not add duplicate node', () => {
      const store = useKnowledgeGraphStore()
      const node = { id: 'n1', label: 'Node' }

      store.addNode(node)
      store.addNode(node)

      expect(store.nodes).toHaveLength(1)
    })

    it('should remove node and its edges', () => {
      const store = useKnowledgeGraphStore()
      store.nodes = [
        { id: 'n1' },
        { id: 'n2' }
      ]
      store.edges = [
        { id: 'e1', source: 'n1', target: 'n2' },
        { id: 'e2', source: 'n2', target: 'n1' }
      ]

      store.removeNode('n1')

      expect(store.nodes).toHaveLength(1)
      expect(store.edges).toEqual([])
    })

    it('should add edge', () => {
      const store = useKnowledgeGraphStore()
      const edge = { id: 'e1', source: 'n1', target: 'n2', type: 'relates_to' }

      store.addEdge(edge)

      expect(store.edges).toContainEqual(edge)
    })

    it('should not add duplicate edge', () => {
      const store = useKnowledgeGraphStore()
      const edge = { id: 'e1', source: 'n1', target: 'n2', type: 'relates_to' }

      store.addEdge(edge)
      store.addEdge(edge)

      expect(store.edges).toHaveLength(1)
    })

    it('should remove edge', () => {
      const store = useKnowledgeGraphStore()
      store.edges = [
        { id: 'e1', source: 'n1', target: 'n2' }
      ]

      store.removeEdge('e1')

      expect(store.edges).toEqual([])
    })
  })

  describe('Graph Layout', () => {
    it('should set graph layout', () => {
      const store = useKnowledgeGraphStore()

      store.setGraphLayout('hierarchical')

      expect(store.graphLayout).toBe('hierarchical')
    })
  })
})
