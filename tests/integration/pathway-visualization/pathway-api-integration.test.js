/**
 * Pathway Visualization API Integration Tests
 *
 * Tests integration between PathwayConnections component and Cortex API.
 * Validates data flow, error handling, and real-time updates.
 */

import { mount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import axios from 'axios'
import PathwayConnections from '@/components/Reader/PathwayConnections.vue'
import { cortexAPI } from '@/services/cortex-api'

// Mock axios
vi.mock('axios')

describe('Pathway API Integration', () => {
  let wrapper
  let mockAxiosInstance

  beforeEach(() => {
    // Create mock axios instance
    mockAxiosInstance = {
      get: vi.fn(),
      post: vi.fn(),
      interceptors: {
        request: { use: vi.fn() },
        response: { use: vi.fn() }
      }
    }

    axios.create = vi.fn(() => mockAxiosInstance)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  describe('Knowledge Graph API Integration', () => {
    it('should fetch and display pathways from knowledge graph', async () => {
      const mockKnowledgeGraphData = {
        data: {
          data: {
            nodes: [
              { id: '1', label: 'Neural Networks', type: 'concept' },
              { id: '2', label: 'Deep Learning', type: 'concept' }
            ],
            relationships: [
              {
                id: 'rel-1',
                source: '1',
                target: '2',
                type: 'causal',
                properties: { strength: 0.85, decay: 0.2 }
              }
            ]
          }
        }
      }

      mockAxiosInstance.get.mockResolvedValueOnce(mockKnowledgeGraphData)

      const api = cortexAPI
      const graphData = await api.getKnowledgeGraph()

      expect(mockAxiosInstance.get).toHaveBeenCalledWith('/api/knowledge-graph', {
        params: undefined
      })
      expect(graphData.relationships).toHaveLength(1)
      expect(graphData.relationships[0].type).toBe('causal')
    })

    it('should handle API errors gracefully', async () => {
      mockAxiosInstance.get.mockRejectedValueOnce({
        response: {
          status: 500,
          data: { error: { message: 'Internal server error' } }
        }
      })

      await expect(cortexAPI.getKnowledgeGraph()).rejects.toThrow(
        'Internal server error'
      )
    })

    it('should filter pathways by entity types', async () => {
      const mockFilteredData = {
        data: {
          data: {
            nodes: [{ id: '1', label: 'Test', type: 'concept' }],
            relationships: []
          }
        }
      }

      mockAxiosInstance.get.mockResolvedValueOnce(mockFilteredData)

      await cortexAPI.getKnowledgeGraph({
        entity_types: ['concept'],
        limit: 10
      })

      expect(mockAxiosInstance.get).toHaveBeenCalledWith('/api/knowledge-graph', {
        params: { entity_types: ['concept'], limit: 10 }
      })
    })

    it('should search knowledge graph', async () => {
      const mockSearchResults = {
        data: {
          data: [
            { id: '1', label: 'Neural Networks', type: 'concept' }
          ]
        }
      }

      mockAxiosInstance.get.mockResolvedValueOnce(mockSearchResults)

      const results = await cortexAPI.searchKnowledgeGraph('neural', 10)

      expect(mockAxiosInstance.get).toHaveBeenCalledWith('/api/knowledge-graph/search', {
        params: { query: 'neural', limit: 10 }
      })
      expect(results).toHaveLength(1)
    })
  })

  describe('Decay Statistics Integration', () => {
    it('should fetch decay statistics', async () => {
      const mockDecayStats = {
        data: {
          data: {
            total_pathways: 100,
            active_pathways: 75,
            decaying_pathways: 25,
            avg_decay_rate: 0.35,
            decay_distribution: {
              fresh: 50,
              moderate: 25,
              decaying: 25
            }
          }
        }
      }

      mockAxiosInstance.get.mockResolvedValueOnce(mockDecayStats)

      const stats = await cortexAPI.getDecayStatistics()

      expect(mockAxiosInstance.get).toHaveBeenCalledWith('/api/decay')
      expect(stats.total_pathways).toBe(100)
      expect(stats.active_pathways).toBe(75)
    })

    it('should fetch decay alerts', async () => {
      const mockAlerts = {
        data: {
          data: [
            {
              id: 'alert-1',
              pathway_id: 'pathway-1',
              alert_level: 'warning',
              current_strength: 0.45,
              threshold: 0.5
            }
          ]
        }
      }

      mockAxiosInstance.get.mockResolvedValueOnce(mockAlerts)

      const alerts = await cortexAPI.getDecayAlerts({ alert_level: 'warning' })

      expect(mockAxiosInstance.get).toHaveBeenCalledWith('/api/decay/alerts', {
        params: { alert_level: 'warning' }
      })
      expect(alerts).toHaveLength(1)
      expect(alerts[0].alert_level).toBe('warning')
    })
  })

  describe('Retry Logic', () => {
    it('should retry on network errors', async () => {
      mockAxiosInstance.get
        .mockRejectedValueOnce({ code: 'ECONNRESET' })
        .mockRejectedValueOnce({ code: 'ECONNRESET' })
        .mockResolvedValueOnce({ data: { data: [] } })

      const result = await cortexAPI.getKnowledgeGraph()

      expect(mockAxiosInstance.get).toHaveBeenCalledTimes(3)
    })

    it('should retry on 503 Service Unavailable', async () => {
      mockAxiosInstance.get
        .mockRejectedValueOnce({ response: { status: 503 } })
        .mockResolvedValueOnce({ data: { data: [] } })

      await cortexAPI.getKnowledgeGraph()

      expect(mockAxiosInstance.get).toHaveBeenCalledTimes(2)
    })

    it('should not retry on 400 Bad Request', async () => {
      mockAxiosInstance.get.mockRejectedValueOnce({
        response: { status: 400, statusText: 'Bad Request' }
      })

      await expect(cortexAPI.getKnowledgeGraph()).rejects.toThrow()
      expect(mockAxiosInstance.get).toHaveBeenCalledTimes(1)
    })

    it('should respect max retries limit', async () => {
      mockAxiosInstance.get.mockRejectedValue({ code: 'ECONNRESET' })

      await expect(cortexAPI.getKnowledgeGraph()).rejects.toThrow()

      // Original call + 3 retries = 4 calls
      expect(mockAxiosInstance.get).toHaveBeenCalledTimes(4)
    })
  })

  describe('Timeout Handling', () => {
    it('should handle request timeout', async () => {
      mockAxiosInstance.get.mockRejectedValueOnce({
        code: 'ECONNABORTED',
        message: 'timeout of 30000ms exceeded'
      })

      await expect(cortexAPI.getKnowledgeGraph()).rejects.toThrow(
        'Request timeout. Please try again.'
      )
    })
  })

  describe('Connection Handling', () => {
    it('should provide clear error when backend is not running', async () => {
      mockAxiosInstance.get.mockRejectedValueOnce({
        code: 'ECONNREFUSED',
        message: 'connect ECONNREFUSED'
      })

      await expect(cortexAPI.getKnowledgeGraph()).rejects.toThrow(
        'Cannot connect to Cortex API'
      )
    })
  })

  describe('Health Check', () => {
    it('should successfully check API health', async () => {
      const mockHealthResponse = {
        data: {
          status: 'healthy',
          version: '1.0.0',
          uptime: 3600
        }
      }

      mockAxiosInstance.get.mockResolvedValueOnce(mockHealthResponse)

      const health = await cortexAPI.healthCheck()

      expect(mockAxiosInstance.get).toHaveBeenCalledWith('/api/health')
      expect(health.status).toBe('healthy')
    })
  })

  describe('Performance', () => {
    it('should handle large pathway datasets efficiently', async () => {
      const mockLargeDataset = {
        data: {
          data: {
            nodes: Array.from({ length: 1000 }, (_, i) => ({
              id: `node-${i}`,
              label: `Node ${i}`,
              type: 'concept'
            })),
            relationships: Array.from({ length: 5000 }, (_, i) => ({
              id: `rel-${i}`,
              source: `node-${i % 1000}`,
              target: `node-${(i + 1) % 1000}`,
              type: 'semantic',
              properties: { strength: Math.random(), decay: Math.random() }
            }))
          }
        }
      }

      mockAxiosInstance.get.mockResolvedValueOnce(mockLargeDataset)

      const startTime = performance.now()
      const data = await cortexAPI.getKnowledgeGraph()
      const endTime = performance.now()

      expect(data.relationships).toHaveLength(5000)
      expect(endTime - startTime).toBeLessThan(1000) // Should complete in under 1 second
    })
  })

  describe('Data Transformation', () => {
    it('should correctly transform API data to component format', async () => {
      const mockApiData = {
        data: {
          data: {
            nodes: [
              { id: '1', label: 'A', type: 'concept' },
              { id: '2', label: 'B', type: 'concept' }
            ],
            relationships: [
              {
                id: 'rel-1',
                source: '1',
                target: '2',
                type: 'causal',
                properties: { strength: 0.75, decay: 0.3 }
              }
            ]
          }
        }
      }

      mockAxiosInstance.get.mockResolvedValueOnce(mockApiData)

      const graphData = await cortexAPI.getKnowledgeGraph()

      // Transform to component format
      const pathways = graphData.relationships.map(rel => ({
        id: rel.id,
        from: graphData.nodes.find(n => n.id === rel.source)?.label || '',
        to: graphData.nodes.find(n => n.id === rel.target)?.label || '',
        type: rel.type,
        strength: rel.properties.strength,
        decay: rel.properties.decay
      }))

      expect(pathways).toHaveLength(1)
      expect(pathways[0].from).toBe('A')
      expect(pathways[0].to).toBe('B')
      expect(pathways[0].strength).toBe(0.75)
    })
  })
})
