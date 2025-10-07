import { setActivePinia, createPinia } from 'pinia'
import { useSearchStore } from '../../src/stores/search'

// Jest environment setup
beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  jest.clearAllMocks()
})

describe('Search Store - Task 3', () => {

  describe('State Management', () => {
    it('should initialize with empty state', () => {
      const store = useSearchStore()

      expect(store.query).toBe('')
      expect(store.results).toEqual([])
      expect(store.suggestions).toEqual([])
      expect(store.recentSearches).toEqual([])
      expect(store.searchMetadata).toBeNull()
      expect(store.loading).toBe(false)
      expect(store.error).toBeNull()
    })

    it('should update query state', () => {
      const store = useSearchStore()

      store.query = 'neural pathways'
      expect(store.query).toBe('neural pathways')
    })

    it('should update results state', () => {
      const store = useSearchStore()
      const mockResults = [
        { id: 1, title: 'Document 1' },
        { id: 2, title: 'Document 2' }
      ]

      store.results = mockResults
      expect(store.results).toEqual(mockResults)
      expect(store.hasResults).toBe(true)
    })
  })

  describe('Suggestions Management', () => {
    it('should update suggestions', () => {
      const store = useSearchStore()
      const mockSuggestions = ['neural pathways', 'knowledge graph', 'semantic connections']

      store.updateSuggestions(mockSuggestions)

      expect(store.suggestions).toEqual(mockSuggestions)
      expect(store.hasSuggestions).toBe(true)
    })

    it('should clear suggestions', () => {
      const store = useSearchStore()
      store.updateSuggestions(['suggestion 1', 'suggestion 2'])

      store.clearSuggestions()

      expect(store.suggestions).toEqual([])
      expect(store.hasSuggestions).toBe(false)
    })

    it('should handle invalid suggestions gracefully', () => {
      const store = useSearchStore()

      store.updateSuggestions(null)
      expect(store.suggestions).toEqual([])

      store.updateSuggestions('not an array')
      expect(store.suggestions).toEqual([])
    })
  })

  describe('Recent Searches Persistence', () => {
    it('should add to recent searches', () => {
      const store = useSearchStore()

      store.addToRecentSearches('neural pathways')
      store.addToRecentSearches('knowledge graph')

      expect(store.recentSearches).toEqual(['knowledge graph', 'neural pathways'])
      expect(store.hasRecentSearches).toBe(true)
    })

    it('should persist recent searches to localStorage', () => {
      const store = useSearchStore()

      store.addToRecentSearches('test search')

      const saved = localStorage.getItem('recent_searches')
      expect(JSON.parse(saved)).toEqual(['test search'])
    })

    it('should load recent searches from localStorage', () => {
      localStorage.setItem('recent_searches', JSON.stringify(['saved search 1', 'saved search 2']))

      const store = useSearchStore()

      expect(store.recentSearches).toEqual(['saved search 1', 'saved search 2'])
    })

    it('should prevent duplicate recent searches', () => {
      const store = useSearchStore()

      store.addToRecentSearches('duplicate search')
      store.addToRecentSearches('another search')
      store.addToRecentSearches('duplicate search') // Add again

      expect(store.recentSearches).toEqual(['duplicate search', 'another search'])
    })

    it('should limit recent searches to 10 items', () => {
      const store = useSearchStore()

      for (let i = 1; i <= 12; i++) {
        store.addToRecentSearches(`search ${i}`)
      }

      expect(store.recentSearches.length).toBe(10)
      expect(store.recentSearches[0]).toBe('search 12') // Most recent first
      expect(store.recentSearches[9]).toBe('search 3')
    })

    it('should clear recent searches', () => {
      const store = useSearchStore()
      store.addToRecentSearches('search 1')
      store.addToRecentSearches('search 2')

      store.clearRecentSearches()

      expect(store.recentSearches).toEqual([])
      expect(store.hasRecentSearches).toBe(false)
      expect(localStorage.getItem('recent_searches')).toBeNull()
    })

    it('should handle localStorage errors gracefully', () => {
      const store = useSearchStore()

      // Mock localStorage.setItem to throw error
      const originalSetItem = Storage.prototype.setItem
      Storage.prototype.setItem = jest.fn(() => {
        throw new Error('Storage quota exceeded')
      })

      // Should not throw error
      expect(() => {
        store.addToRecentSearches('test')
      }).not.toThrow()

      // Restore original
      Storage.prototype.setItem = originalSetItem
    })
  })

  describe('Search Metadata', () => {
    it('should update search metadata', () => {
      const store = useSearchStore()
      const mockMetadata = {
        performanceMetrics: {
          duration: 350,
          targetMet: true
        },
        layers: [1, 2, 3, 4, 5]
      }

      store.updateSearchResults({
        results: [],
        metadata: mockMetadata
      })

      expect(store.searchMetadata).toEqual(mockMetadata)
      expect(store.lastSearchDuration).toBe(350)
      expect(store.searchPerformanceStatus).toBe('optimal')
    })

    it('should compute performance status correctly', () => {
      const store = useSearchStore()

      // Optimal: < 500ms
      store.searchMetadata = { performanceMetrics: { duration: 400 } }
      expect(store.searchPerformanceStatus).toBe('optimal')

      // Degraded: 500-1000ms
      store.searchMetadata = { performanceMetrics: { duration: 750 } }
      expect(store.searchPerformanceStatus).toBe('degraded')

      // Slow: > 1000ms
      store.searchMetadata = { performanceMetrics: { duration: 1200 } }
      expect(store.searchPerformanceStatus).toBe('slow')

      // Idle: no metadata
      store.searchMetadata = null
      expect(store.searchPerformanceStatus).toBe('idle')
    })
  })

  describe('Integration Actions', () => {
    it('should update both results and metadata', () => {
      const store = useSearchStore()
      const mockData = {
        results: [{ id: 1, title: 'Doc 1' }],
        metadata: {
          performanceMetrics: { duration: 250 },
          layers: [1, 2, 3, 4, 5]
        }
      }

      store.updateSearchResults(mockData)

      expect(store.results).toEqual(mockData.results)
      expect(store.searchMetadata).toEqual(mockData.metadata)
      expect(store.hasResults).toBe(true)
      expect(store.lastSearchDuration).toBe(250)
    })

    it('should handle partial updates', () => {
      const store = useSearchStore()

      // Update only results
      store.updateSearchResults({ results: [{ id: 1 }] })
      expect(store.results).toEqual([{ id: 1 }])
      expect(store.searchMetadata).toBeNull()

      // Update only metadata
      store.updateSearchResults({ metadata: { performanceMetrics: { duration: 100 } } })
      expect(store.searchMetadata).toEqual({ performanceMetrics: { duration: 100 } })
    })
  })

  describe('Computed Properties', () => {
    it('should compute hasResults correctly', () => {
      const store = useSearchStore()

      expect(store.hasResults).toBe(false)

      store.results = [{ id: 1 }]
      expect(store.hasResults).toBe(true)
    })

    it('should compute hasSuggestions correctly', () => {
      const store = useSearchStore()

      expect(store.hasSuggestions).toBe(false)

      store.updateSuggestions(['suggestion'])
      expect(store.hasSuggestions).toBe(true)
    })

    it('should compute hasRecentSearches correctly', () => {
      const store = useSearchStore()

      expect(store.hasRecentSearches).toBe(false)

      store.addToRecentSearches('search')
      expect(store.hasRecentSearches).toBe(true)
    })
  })
})
