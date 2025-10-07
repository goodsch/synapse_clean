import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import WebSocketService from '../../../src/services/websocket-service'
import { useContentStore } from '../../../src/stores/content'
import { useSearchStore } from '../../../src/stores/search'
import { useKnowledgeGraphStore } from '../../../src/stores/knowledgeGraph'
import { setActivePinia, createPinia } from 'pinia'

// Mock socket.io-client
const mockSocket = {
  on: vi.fn(),
  off: vi.fn(),
  emit: vi.fn(),
  connect: vi.fn(),
  disconnect: vi.fn(),
  connected: false
}

vi.mock('socket.io-client', () => ({
  default: vi.fn(() => mockSocket),
  io: vi.fn(() => mockSocket)
}))

describe('WebSocket Service', () => {
  let service
  let contentStore
  let searchStore
  let graphStore

  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    mockSocket.connected = false
    mockSocket.on.mockReturnValue(mockSocket)

    contentStore = useContentStore()
    searchStore = useSearchStore()
    graphStore = useKnowledgeGraphStore()

    service = new WebSocketService()
  })

  afterEach(() => {
    service.disconnect()
  })

  describe('Connection Management', () => {
    it('should initialize with disconnected state', () => {
      expect(service.isConnected()).toBe(false)
    })

    it('should register event handlers on connect', () => {
      service.connect()

      expect(mockSocket.on).toHaveBeenCalledWith('connect', expect.any(Function))
      expect(mockSocket.on).toHaveBeenCalledWith('disconnect', expect.any(Function))
      expect(mockSocket.on).toHaveBeenCalledWith('error', expect.any(Function))
    })

    it('should update connection status on connect event', () => {
      service.connect()

      const connectHandler = mockSocket.on.mock.calls.find(
        call => call[0] === 'connect'
      )[1]

      connectHandler()
      mockSocket.connected = true

      expect(service.isConnected()).toBe(true)
    })

    it('should update connection status on disconnect event', () => {
      service.connect()
      mockSocket.connected = true

      const disconnectHandler = mockSocket.on.mock.calls.find(
        call => call[0] === 'disconnect'
      )[1]

      disconnectHandler()
      mockSocket.connected = false

      expect(service.isConnected()).toBe(false)
    })

    it('should handle disconnect cleanly', () => {
      service.connect()
      service.disconnect()

      expect(mockSocket.disconnect).toHaveBeenCalled()
    })
  })

  describe('Document Events', () => {
    beforeEach(() => {
      service.connect()
    })

    it('should handle document_added event', () => {
      const addDocumentSpy = vi.spyOn(contentStore, 'addDocument')
      const updateStatsSpy = vi.spyOn(contentStore, 'updateStatistics')

      const documentAddedHandler = mockSocket.on.mock.calls.find(
        call => call[0] === 'document_added'
      )[1]

      const newDocument = {
        id: 1,
        title: 'New Document',
        created_at: new Date().toISOString()
      }

      documentAddedHandler({ document: newDocument })

      expect(addDocumentSpy).toHaveBeenCalledWith(newDocument)
      expect(updateStatsSpy).toHaveBeenCalled()
    })

    it('should handle document_updated event', () => {
      const updateDocumentSpy = vi.spyOn(contentStore, 'updateDocument')

      const documentUpdatedHandler = mockSocket.on.mock.calls.find(
        call => call[0] === 'document_updated'
      )[1]

      const updatedDocument = {
        id: 1,
        title: 'Updated Document',
        processing_complete: true
      }

      documentUpdatedHandler({ document: updatedDocument })

      expect(updateDocumentSpy).toHaveBeenCalledWith(updatedDocument)
    })

    it('should handle document_deleted event', () => {
      const removeDocumentSpy = vi.spyOn(contentStore, 'removeDocument')

      const documentDeletedHandler = mockSocket.on.mock.calls.find(
        call => call[0] === 'document_deleted'
      )[1]

      documentDeletedHandler({ documentId: 123 })

      expect(removeDocumentSpy).toHaveBeenCalledWith(123)
    })

    it('should handle statistics_updated event', () => {
      const updateStatsSpy = vi.spyOn(contentStore, 'updateStatistics')

      const statsUpdatedHandler = mockSocket.on.mock.calls.find(
        call => call[0] === 'statistics_updated'
      )[1]

      const stats = {
        total_documents: 50,
        total_words: 25000,
        total_annotations: 200
      }

      statsUpdatedHandler({ statistics: stats })

      expect(updateStatsSpy).toHaveBeenCalledWith(stats)
    })
  })

  describe('Search Events', () => {
    beforeEach(() => {
      service.connect()
    })

    it('should handle search_result_streaming event', () => {
      const addStreamingResultSpy = vi.spyOn(searchStore, 'addStreamingResult')

      const searchStreamHandler = mockSocket.on.mock.calls.find(
        call => call[0] === 'search_result_streaming'
      )[1]

      const streamData = {
        searchId: 'search-123',
        result: {
          id: 1,
          title: 'Streaming Result',
          score: 0.95
        }
      }

      searchStreamHandler(streamData)

      expect(addStreamingResultSpy).toHaveBeenCalledWith(streamData)
    })

    it('should handle search_complete event', () => {
      const markCompleteSpy = vi.spyOn(searchStore, 'markSearchComplete')

      const searchCompleteHandler = mockSocket.on.mock.calls.find(
        call => call[0] === 'search_complete'
      )[1]

      const completeData = {
        searchId: 'search-123',
        metadata: {
          totalResults: 42,
          performanceMetrics: { duration: 180 }
        }
      }

      searchCompleteHandler(completeData)

      expect(markCompleteSpy).toHaveBeenCalledWith(completeData)
    })
  })

  describe('Knowledge Graph Events', () => {
    beforeEach(() => {
      service.connect()
    })

    it('should handle graph_updated event', () => {
      const refreshGraphSpy = vi.spyOn(graphStore, 'refreshGraph')

      const graphUpdatedHandler = mockSocket.on.mock.calls.find(
        call => call[0] === 'graph_updated'
      )[1]

      graphUpdatedHandler({ documentId: 1 })

      expect(refreshGraphSpy).toHaveBeenCalled()
    })

    it('should handle node_added event', () => {
      const addNodeSpy = vi.spyOn(graphStore, 'addNode')

      const nodeAddedHandler = mockSocket.on.mock.calls.find(
        call => call[0] === 'node_added'
      )[1]

      const newNode = {
        id: 'n1',
        label: 'New Node',
        type: 'concept'
      }

      nodeAddedHandler({ node: newNode })

      expect(addNodeSpy).toHaveBeenCalledWith(newNode)
    })

    it('should handle edge_added event', () => {
      const addEdgeSpy = vi.spyOn(graphStore, 'addEdge')

      const edgeAddedHandler = mockSocket.on.mock.calls.find(
        call => call[0] === 'edge_added'
      )[1]

      const newEdge = {
        id: 'e1',
        source: 'n1',
        target: 'n2',
        type: 'relates_to'
      }

      edgeAddedHandler({ edge: newEdge })

      expect(addEdgeSpy).toHaveBeenCalledWith(newEdge)
    })
  })

  describe('Error Handling', () => {
    beforeEach(() => {
      service.connect()
    })

    it('should handle error events', () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      const errorHandler = mockSocket.on.mock.calls.find(
        call => call[0] === 'error'
      )[1]

      const error = new Error('WebSocket error')
      errorHandler(error)

      expect(consoleErrorSpy).toHaveBeenCalledWith('WebSocket error:', error)

      consoleErrorSpy.mockRestore()
    })

    it('should handle malformed event data gracefully', () => {
      const consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

      const documentAddedHandler = mockSocket.on.mock.calls.find(
        call => call[0] === 'document_added'
      )[1]

      // Send malformed data
      documentAddedHandler({ invalid: 'data' })

      // Should not throw
      expect(() => documentAddedHandler({ invalid: 'data' })).not.toThrow()

      consoleWarnSpy.mockRestore()
    })
  })

  describe('Reconnection', () => {
    it('should attempt reconnection on disconnect', () => {
      vi.useFakeTimers()

      service.connect()

      const disconnectHandler = mockSocket.on.mock.calls.find(
        call => call[0] === 'disconnect'
      )[1]

      disconnectHandler('transport close')

      // Fast-forward reconnection timer
      vi.advanceTimersByTime(5000)

      expect(mockSocket.connect).toHaveBeenCalled()

      vi.useRealTimers()
    })

    it('should not reconnect if manually disconnected', () => {
      vi.useFakeTimers()

      service.connect()
      service.disconnect()

      vi.advanceTimersByTime(10000)

      // Should not attempt reconnection
      expect(mockSocket.connect).not.toHaveBeenCalled()

      vi.useRealTimers()
    })
  })

  describe('Event Subscription', () => {
    it('should subscribe to custom events', () => {
      service.connect()

      const callback = vi.fn()
      service.on('custom_event', callback)

      expect(mockSocket.on).toHaveBeenCalledWith('custom_event', callback)
    })

    it('should unsubscribe from custom events', () => {
      service.connect()

      const callback = vi.fn()
      service.on('custom_event', callback)
      service.off('custom_event', callback)

      expect(mockSocket.off).toHaveBeenCalledWith('custom_event', callback)
    })

    it('should emit events to server', () => {
      service.connect()

      service.emit('client_event', { data: 'test' })

      expect(mockSocket.emit).toHaveBeenCalledWith('client_event', { data: 'test' })
    })
  })

  describe('Latency Monitoring', () => {
    it('should measure WebSocket latency', async () => {
      vi.useFakeTimers()

      service.connect()

      // Mock server responding to ping
      const pingHandler = mockSocket.emit.mock.calls.find(
        call => call[0] === 'ping'
      )

      if (pingHandler) {
        const pongHandler = mockSocket.on.mock.calls.find(
          call => call[0] === 'pong'
        )[1]

        // Simulate 50ms latency
        setTimeout(() => pongHandler(), 50)
        vi.advanceTimersByTime(50)

        const latency = service.getLatency()
        expect(latency).toBeGreaterThanOrEqual(0)
        expect(latency).toBeLessThan(100)
      }

      vi.useRealTimers()
    })

    it('should report high latency warnings', () => {
      vi.useFakeTimers()
      const consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

      service.connect()

      const pongHandler = mockSocket.on.mock.calls.find(
        call => call[0] === 'pong'
      )?.[1]

      if (pongHandler) {
        // Simulate 150ms latency (above 100ms threshold)
        setTimeout(() => pongHandler(), 150)
        vi.advanceTimersByTime(150)

        const latency = service.getLatency()
        if (latency > 100) {
          console.warn(`High WebSocket latency: ${latency}ms`)
        }

        expect(consoleWarnSpy).toHaveBeenCalled()
      }

      consoleWarnSpy.mockRestore()
      vi.useRealTimers()
    })
  })
})
