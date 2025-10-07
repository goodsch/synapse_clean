import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useContentStore } from '../../../src/stores/content'
import apiClient from '../../../src/services/api'

// Mock API client
vi.mock('../../../src/services/api', () => ({
  default: {
    getContentList: vi.fn(),
    getContent: vi.fn(),
    uploadContent: vi.fn(),
    getProcessingStatus: vi.fn(),
    triggerProcessing: vi.fn(),
    searchContent: vi.fn(),
    getDocumentStats: vi.fn()
  }
}))

describe('Content Store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('State Management', () => {
    it('should initialize with default state', () => {
      const store = useContentStore()

      expect(store.contents).toEqual([])
      expect(store.currentContent).toBe(null)
      expect(store.loading).toBe(false)
      expect(store.error).toBe(null)
      expect(store.statistics).toEqual({
        total_documents: 0,
        total_words: 0,
        total_annotations: 0
      })
    })
  })

  describe('fetchContents', () => {
    it('should fetch contents from API', async () => {
      const store = useContentStore()
      const mockContents = {
        data: {
          contents: [
            { id: 1, title: 'Content 1' },
            { id: 2, title: 'Content 2' }
          ],
          total: 2
        }
      }

      apiClient.getContentList.mockResolvedValue(mockContents)

      const result = await store.fetchContents()

      expect(store.contents).toEqual(mockContents.data.contents)
      expect(store.loading).toBe(false)
      expect(apiClient.getContentList).toHaveBeenCalledWith(1, 20)
      expect(result).toEqual(mockContents.data)
    })

    it('should handle pagination', async () => {
      const store = useContentStore()
      const page1Contents = {
        data: {
          contents: [{ id: 1, title: 'Page 1' }]
        }
      }
      const page2Contents = {
        data: {
          contents: [{ id: 2, title: 'Page 2' }]
        }
      }

      apiClient.getContentList
        .mockResolvedValueOnce(page1Contents)
        .mockResolvedValueOnce(page2Contents)

      await store.fetchContents(1)
      await store.fetchContents(2)

      expect(store.contents).toHaveLength(2)
      expect(store.contents[0].id).toBe(1)
      expect(store.contents[1].id).toBe(2)
    })

    it('should handle fetch errors', async () => {
      const store = useContentStore()
      const errorMessage = 'Network error'

      apiClient.getContentList.mockRejectedValue({
        response: { data: { message: errorMessage } }
      })

      await expect(store.fetchContents()).rejects.toThrow()
      expect(store.error).toBe(errorMessage)
      expect(store.loading).toBe(false)
    })
  })

  describe('fetchContent', () => {
    it('should fetch single content', async () => {
      const store = useContentStore()
      const mockContent = {
        data: { id: 1, title: 'Test Content' }
      }

      apiClient.getContent.mockResolvedValue(mockContent)

      await store.fetchContent(1)

      expect(store.currentContent).toEqual(mockContent.data)
      expect(apiClient.getContent).toHaveBeenCalledWith(1)
    })

    it('should update content in contents array', async () => {
      const store = useContentStore()
      store.contents = [{ id: 1, title: 'Old Title' }]

      const updatedContent = {
        data: { id: 1, title: 'Updated Title' }
      }

      apiClient.getContent.mockResolvedValue(updatedContent)

      await store.fetchContent(1)

      expect(store.contents[0].title).toBe('Updated Title')
    })
  })

  describe('uploadContent', () => {
    it('should upload content and start polling', async () => {
      const store = useContentStore()
      const mockFile = new File(['content'], 'test.pdf')
      const mockResponse = {
        data: {
          id: 1,
          title: 'test.pdf',
          processing_complete: false
        }
      }
      const mockStats = {
        data: {
          total_documents: 1,
          total_words: 100,
          total_annotations: 0
        }
      }

      apiClient.uploadContent.mockResolvedValue(mockResponse)
      apiClient.getProcessingStatus.mockResolvedValue({
        data: { status: 'processing' }
      })
      apiClient.getDocumentStats.mockResolvedValue(mockStats)

      await store.uploadContent(mockFile, { tags: ['test'] })

      expect(store.contents[0]).toEqual(mockResponse.data)
      expect(apiClient.uploadContent).toHaveBeenCalledWith(mockFile, { tags: ['test'] })
      expect(apiClient.getDocumentStats).toHaveBeenCalled()
      expect(store.statistics).toEqual(mockStats.data)
    })

    it('should handle upload errors', async () => {
      const store = useContentStore()
      const mockFile = new File(['content'], 'test.pdf')
      const errorMessage = 'Upload failed'

      apiClient.uploadContent.mockRejectedValue({
        response: { data: { message: errorMessage } }
      })

      await expect(store.uploadContent(mockFile)).rejects.toThrow()
      expect(store.error).toBe(errorMessage)
    })
  })

  describe('Processing Status', () => {
    it('should poll processing status until complete', async () => {
      const store = useContentStore()
      const processingResponse = {
        data: { status: 'processing', progress: 50 }
      }
      const completeResponse = {
        data: { status: 'completed', progress: 100 }
      }
      const contentResponse = {
        data: { id: 1, processing_complete: true }
      }

      apiClient.getProcessingStatus
        .mockResolvedValueOnce(processingResponse)
        .mockResolvedValueOnce(completeResponse)
      apiClient.getContent.mockResolvedValue(contentResponse)

      // Start polling
      const promise = store.pollProcessingStatus(1)

      // Fast-forward first poll
      await vi.runOnlyPendingTimersAsync()
      expect(apiClient.getProcessingStatus).toHaveBeenCalledTimes(2)

      // Fast-forward second poll
      await vi.runOnlyPendingTimersAsync()

      await promise

      expect(store.processingStatus[1]).toEqual(completeResponse.data)
      expect(apiClient.getContent).toHaveBeenCalledWith(1)
    })

    it('should check if content is processing', () => {
      const store = useContentStore()
      store.processingStatus[1] = { status: 'processing' }

      expect(store.isProcessing(1)).toBe(true)
      expect(store.isProcessing(2)).toBe(false)
    })
  })

  describe('searchContent', () => {
    it('should search content with filters', async () => {
      const store = useContentStore()
      const mockResults = {
        data: {
          results: [{ id: 1, title: 'Search Result' }]
        }
      }

      apiClient.searchContent.mockResolvedValue(mockResults)

      await store.searchContent('test query', { types: ['document'] })

      expect(store.searchResults).toEqual(mockResults.data.results)
      expect(store.searchQuery).toBe('test query')
      expect(apiClient.searchContent).toHaveBeenCalledWith('test query', {
        types: ['document']
      })
    })

    it('should handle search errors', async () => {
      const store = useContentStore()

      apiClient.searchContent.mockRejectedValue({
        response: { data: { message: 'Search failed' } }
      })

      await expect(store.searchContent('test')).rejects.toThrow()
      expect(store.error).toBe('Search failed')
    })
  })

  describe('Statistics', () => {
    it('should fetch document statistics', async () => {
      const store = useContentStore()
      const mockStats = {
        data: {
          total_documents: 42,
          total_words: 15000,
          total_annotations: 128
        }
      }

      apiClient.getDocumentStats.mockResolvedValue(mockStats)

      await store.fetchStatistics()

      expect(store.statistics).toEqual(mockStats.data)
      expect(apiClient.getDocumentStats).toHaveBeenCalled()
    })

    it('should handle statistics fetch errors gracefully', async () => {
      const store = useContentStore()

      apiClient.getDocumentStats.mockRejectedValue(new Error('Network error'))

      // Should not throw
      await store.fetchStatistics()

      // Statistics should remain at default
      expect(store.statistics.total_documents).toBe(0)
    })
  })

  describe('Getters', () => {
    it('should get content by id', () => {
      const store = useContentStore()
      store.contents = [
        { id: 1, title: 'Content 1' },
        { id: 2, title: 'Content 2' }
      ]

      const content = store.contentById(2)

      expect(content).toEqual({ id: 2, title: 'Content 2' })
    })

    it('should filter processed contents', () => {
      const store = useContentStore()
      store.contents = [
        { id: 1, processing_complete: true },
        { id: 2, processing_complete: false },
        { id: 3, processing_complete: true }
      ]

      expect(store.processedContents).toHaveLength(2)
      expect(store.processedContents[0].id).toBe(1)
    })

    it('should get recent contents', () => {
      const store = useContentStore()
      const now = new Date()

      store.contents = Array.from({ length: 15 }, (_, i) => ({
        id: i + 1,
        created_at: new Date(now - i * 1000 * 60 * 60).toISOString()
      }))

      expect(store.recentContents).toHaveLength(10)
      expect(store.recentContents[0].id).toBe(1) // Most recent
    })
  })

  describe('Utility Actions', () => {
    it('should clear search', () => {
      const store = useContentStore()
      store.searchResults = [{ id: 1 }]
      store.searchQuery = 'test'
      store.filters = { types: ['document'] }

      store.clearSearch()

      expect(store.searchResults).toEqual([])
      expect(store.searchQuery).toBe('')
      expect(store.filters).toEqual({})
    })

    it('should set current content', () => {
      const store = useContentStore()
      const content = { id: 1, title: 'Test' }

      store.setCurrentContent(content)

      expect(store.currentContent).toEqual(content)
    })

    it('should clear current content', () => {
      const store = useContentStore()
      store.currentContent = { id: 1 }

      store.clearCurrentContent()

      expect(store.currentContent).toBe(null)
    })

    it('should clear error', () => {
      const store = useContentStore()
      store.error = 'Some error'

      store.clearError()

      expect(store.error).toBe(null)
    })
  })
})
