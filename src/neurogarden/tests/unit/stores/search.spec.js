import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useSearchStore } from '../../../src/stores/search'
import apiClient from '../../../src/services/api'

// Mock API client
vi.mock('../../../src/services/api', () => ({
  default: {
    searchContent: vi.fn(),
    get: vi.fn()
  }
}))

// Mock localStorage
const localStorageMock = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn()
}
global.localStorage = localStorageMock

describe('Search Store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    localStorageMock.getItem.mockReturnValue(null)
  })

  describe('State Management', () => {
    it('should initialize with default state', () => {
      const store = useSearchStore()

      expect(store.query).toBe('')
      expect(store.results).toEqual([])
      expect(store.loading).toBe(false)
      expect(store.error).toBe(null)
      expect(store.suggestions).toEqual([])
      expect(store.recentSearches).toEqual([])
    })

    it('should load recent searches from localStorage on init', () => {
      const savedSearches = ['test query 1', 'test query 2']
      localStorageMock.getItem.mockReturnValue(JSON.stringify(savedSearches))

      setActivePinia(createPinia())
      const store = useSearchStore()

      expect(store.recentSearches).toEqual(savedSearches)
      expect(localStorageMock.getItem).toHaveBeenCalledWith('recent_searches')
    })
  })

  describe('performSearch', () => {
    it('should perform search with valid query', async () => {
      const store = useSearchStore()
      const mockResults = {
        data: {
          results: [
            { id: 1, title: 'Result 1' },
            { id: 2, title: 'Result 2' }
          ],
          total: 2,
          metadata: {
            performanceMetrics: { duration: 150 }
          }
        }
      }

      apiClient.searchContent.mockResolvedValue(mockResults)

      await store.performSearch('test query')

      expect(store.query).toBe('test query')
      expect(store.results).toEqual(mockResults.data.results)
      expect(store.loading).toBe(false)
      expect(store.error).toBe(null)
      expect(apiClient.searchContent).toHaveBeenCalledWith('test query', expect.any(Object))
    })

    it('should handle empty query', async () => {
      const store = useSearchStore()

      await store.performSearch('')

      expect(store.error).toBe('Please enter a search query')
      expect(apiClient.searchContent).not.toHaveBeenCalled()
    })

    it('should handle search errors', async () => {
      const store = useSearchStore()
      const errorMessage = 'Search service unavailable'

      apiClient.searchContent.mockRejectedValue({
        response: { data: { message: errorMessage } }
      })

      await expect(store.performSearch('test query')).rejects.toThrow()
      expect(store.error).toBe(errorMessage)
      expect(store.results).toEqual([])
      expect(store.loading).toBe(false)
    })

    it('should update search history after successful search', async () => {
      const store = useSearchStore()
      const mockResults = {
        data: {
          results: [{ id: 1, title: 'Result 1' }],
          total: 1
        }
      }

      apiClient.searchContent.mockResolvedValue(mockResults)

      await store.performSearch('new query')

      expect(store.searchHistory).toContain('new query')
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'search_history',
        expect.stringContaining('new query')
      )
    })

    it('should measure search performance', async () => {
      const store = useSearchStore()
      const startTime = Date.now()
      const mockResults = {
        data: {
          results: [{ id: 1, title: 'Result 1' }],
          total: 1,
          metadata: {
            performanceMetrics: { duration: 180 }
          }
        }
      }

      apiClient.searchContent.mockImplementation(() =>
        new Promise(resolve => setTimeout(() => resolve(mockResults), 100))
      )

      await store.performSearch('test query')

      expect(store.searchMetadata?.performanceMetrics?.duration).toBeDefined()
    })
  })

  describe('Suggestions', () => {
    it('should fetch suggestions for query', async () => {
      const store = useSearchStore()
      const mockSuggestions = {
        data: [
          { text: 'suggestion 1' },
          { text: 'suggestion 2' }
        ]
      }

      apiClient.get.mockResolvedValue(mockSuggestions)

      await store.fetchSuggestions('test')

      expect(store.suggestions).toEqual(['suggestion 1', 'suggestion 2'])
      expect(apiClient.get).toHaveBeenCalledWith('/api/search/suggest', {
        params: { query: 'test', limit: 5 }
      })
    })

    it('should handle suggestion fetch errors gracefully', async () => {
      const store = useSearchStore()

      apiClient.get.mockRejectedValue(new Error('Network error'))

      await store.fetchSuggestions('test')

      expect(store.suggestions).toEqual([])
    })

    it('should clear suggestions', () => {
      const store = useSearchStore()
      store.suggestions = ['suggestion 1', 'suggestion 2']

      store.clearSuggestions()

      expect(store.suggestions).toEqual([])
    })
  })

  describe('Recent Searches', () => {
    it('should add to recent searches with persistence', () => {
      const store = useSearchStore()

      store.addToRecentSearches('query 1')
      store.addToRecentSearches('query 2')

      expect(store.recentSearches).toEqual(['query 2', 'query 1'])
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'recent_searches',
        JSON.stringify(['query 2', 'query 1'])
      )
    })

    it('should not add empty strings to recent searches', () => {
      const store = useSearchStore()

      store.addToRecentSearches('')
      store.addToRecentSearches('   ')

      expect(store.recentSearches).toEqual([])
    })

    it('should limit recent searches to 10 items', () => {
      const store = useSearchStore()

      for (let i = 1; i <= 12; i++) {
        store.addToRecentSearches(`query ${i}`)
      }

      expect(store.recentSearches).toHaveLength(10)
      expect(store.recentSearches[0]).toBe('query 12')
    })

    it('should remove duplicates in recent searches', () => {
      const store = useSearchStore()

      store.addToRecentSearches('query 1')
      store.addToRecentSearches('query 2')
      store.addToRecentSearches('query 1')

      expect(store.recentSearches).toEqual(['query 1', 'query 2'])
    })

    it('should clear recent searches', () => {
      const store = useSearchStore()
      store.recentSearches = ['query 1', 'query 2']

      store.clearRecentSearches()

      expect(store.recentSearches).toEqual([])
      expect(localStorageMock.removeItem).toHaveBeenCalledWith('recent_searches')
    })
  })

  describe('Filters', () => {
    it('should update filters', () => {
      const store = useSearchStore()

      store.updateFilters({ types: ['document', 'note'] })

      expect(store.filters.types).toEqual(['document', 'note'])
    })

    it('should search with filters', async () => {
      const store = useSearchStore()
      const mockResults = {
        data: {
          results: [{ id: 1, title: 'Filtered Result' }],
          total: 1
        }
      }

      apiClient.searchContent.mockResolvedValue(mockResults)

      await store.searchWithFilters({ types: ['document'] })

      expect(apiClient.searchContent).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ types: ['document'] })
      )
    })

    it('should clear filters', () => {
      const store = useSearchStore()
      store.filters.types = ['document']
      store.filters.tags = ['important']

      store.clearFilters()

      expect(store.filters.types).toEqual([])
      expect(store.filters.tags).toEqual([])
    })

    it('should detect active filters', () => {
      const store = useSearchStore()

      expect(store.hasActiveFilters).toBe(false)

      store.filters.types = ['document']
      expect(store.hasActiveFilters).toBe(true)
    })
  })

  describe('Pagination', () => {
    it('should handle pagination', async () => {
      const store = useSearchStore()
      const mockResults = {
        data: {
          results: [{ id: 3, title: 'Page 2 Result' }],
          total: 25
        }
      }

      apiClient.searchContent.mockResolvedValue(mockResults)

      await store.performSearch('test', 2)

      expect(store.pagination.currentPage).toBe(2)
      expect(store.totalPages).toBe(2)
    })

    it('should navigate to next page', async () => {
      const store = useSearchStore()
      store.pagination.currentPage = 1
      store.pagination.totalResults = 40

      const mockResults = {
        data: {
          results: [{ id: 1, title: 'Result' }],
          total: 40
        }
      }

      apiClient.searchContent.mockResolvedValue(mockResults)

      await store.nextPage()

      expect(apiClient.searchContent).toHaveBeenCalled()
    })

    it('should not go past last page', async () => {
      const store = useSearchStore()
      store.pagination.currentPage = 2
      store.pagination.totalResults = 40
      store.pagination.perPage = 20

      await store.nextPage()

      expect(store.pagination.currentPage).toBe(2)
    })

    it('should navigate to previous page', async () => {
      const store = useSearchStore()
      store.pagination.currentPage = 2

      const mockResults = {
        data: {
          results: [{ id: 1, title: 'Result' }],
          total: 40
        }
      }

      apiClient.searchContent.mockResolvedValue(mockResults)

      await store.previousPage()

      expect(apiClient.searchContent).toHaveBeenCalled()
    })
  })

  describe('Performance Metrics', () => {
    it('should track search performance status', () => {
      const store = useSearchStore()

      store.searchMetadata = { performanceMetrics: { duration: 450 } }
      expect(store.searchPerformanceStatus).toBe('optimal')

      store.searchMetadata = { performanceMetrics: { duration: 750 } }
      expect(store.searchPerformanceStatus).toBe('degraded')

      store.searchMetadata = { performanceMetrics: { duration: 1200 } }
      expect(store.searchPerformanceStatus).toBe('slow')
    })

    it('should have idle status with no metadata', () => {
      const store = useSearchStore()

      expect(store.searchPerformanceStatus).toBe('idle')
    })
  })

  describe('clearSearch', () => {
    it('should reset search state', () => {
      const store = useSearchStore()
      store.query = 'test'
      store.results = [{ id: 1 }]
      store.error = 'Some error'
      store.pagination.currentPage = 2

      store.clearSearch()

      expect(store.query).toBe('')
      expect(store.results).toEqual([])
      expect(store.error).toBe(null)
      expect(store.pagination.currentPage).toBe(1)
    })
  })
})
