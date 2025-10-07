import { describe, it, expect, vi, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useSearchStore } from '@/stores/search.js'
import apiClient from '@/services/api.js'

// Mock API client
vi.mock('@/services/api.js', () => ({
  default: {
    searchContent: vi.fn()
  }
}))

describe('Search Store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()

    global.localStorage = {
      getItem: vi.fn(),
      setItem: vi.fn(),
      removeItem: vi.fn()
    }
  })

  it('initializes with default state', () => {
    const store = useSearchStore()

    expect(store.query).toBe('')
    expect(store.results).toEqual([])
    expect(store.loading).toBe(false)
    expect(store.error).toBe(null)
    expect(store.filters.types).toEqual([])
    expect(store.filters.sortBy).toBe('relevance')
  })

  it('performs search successfully', async () => {
    const mockResults = [
      { id: '1', filename: 'Test 1' },
      { id: '2', filename: 'Test 2' }
    ]

    apiClient.searchContent.mockResolvedValue({
      data: {
        results: mockResults,
        total: 2
      }
    })

    const store = useSearchStore()
    await store.performSearch('test query')

    expect(store.results).toEqual(mockResults)
    expect(store.pagination.totalResults).toBe(2)
    expect(store.query).toBe('test query')
    expect(apiClient.searchContent).toHaveBeenCalledWith(
      'test query',
      expect.objectContaining({ page: 1 })
    )
  })

  it('handles search errors', async () => {
    const errorMessage = 'Search failed'
    apiClient.searchContent.mockRejectedValue({
      response: { data: { message: errorMessage } }
    })

    const store = useSearchStore()

    try {
      await store.performSearch('test')
    } catch (err) {
      expect(store.error).toBe(errorMessage)
      expect(store.results).toEqual([])
    }
  })

  it('adds search to history', async () => {
    apiClient.searchContent.mockResolvedValue({
      data: { results: [], total: 0 }
    })

    const store = useSearchStore()
    await store.performSearch('test query')

    expect(store.searchHistory).toContain('test query')
    expect(global.localStorage.setItem).toHaveBeenCalledWith(
      'search_history',
      expect.stringContaining('test query')
    )
  })

  it('maintains search history with max 10 items', async () => {
    apiClient.searchContent.mockResolvedValue({
      data: { results: [], total: 0 }
    })

    const store = useSearchStore()

    // Add 12 searches
    for (let i = 0; i < 12; i++) {
      await store.performSearch(`query ${i}`)
    }

    expect(store.searchHistory).toHaveLength(10)
    expect(store.searchHistory[0]).toBe('query 11') // Most recent
  })

  it('clears search', () => {
    const store = useSearchStore()
    store.query = 'test'
    store.results = [{ id: '1' }]
    store.error = 'error'

    store.clearSearch()

    expect(store.query).toBe('')
    expect(store.results).toEqual([])
    expect(store.error).toBe(null)
    expect(store.pagination.currentPage).toBe(1)
  })

  it('updates filters', () => {
    const store = useSearchStore()

    store.updateFilters({
      types: ['txt', 'epub'],
      sortBy: 'date_desc'
    })

    expect(store.filters.types).toEqual(['txt', 'epub'])
    expect(store.filters.sortBy).toBe('date_desc')
  })

  it('clears filters', () => {
    const store = useSearchStore()
    store.filters = {
      types: ['txt'],
      tags: ['research'],
      sortBy: 'date_desc',
      hasPathways: true
    }

    store.clearFilters()

    expect(store.filters.types).toEqual([])
    expect(store.filters.tags).toEqual([])
    expect(store.filters.sortBy).toBe('relevance')
    expect(store.filters.hasPathways).toBe(false)
  })

  it('searches with filters', async () => {
    apiClient.searchContent.mockResolvedValue({
      data: { results: [], total: 0 }
    })

    const store = useSearchStore()
    store.query = 'test'

    await store.searchWithFilters({
      types: ['txt'],
      sortBy: 'date_desc'
    })

    expect(apiClient.searchContent).toHaveBeenCalledWith(
      'test',
      expect.objectContaining({
        types: ['txt'],
        sortBy: 'date_desc'
      })
    )
  })

  it('handles pagination', async () => {
    apiClient.searchContent.mockResolvedValue({
      data: { results: [], total: 100 }
    })

    const store = useSearchStore()
    store.query = 'test'

    await store.setPage(3)

    expect(store.pagination.currentPage).toBe(3)
    expect(apiClient.searchContent).toHaveBeenCalledWith(
      'test',
      expect.objectContaining({ page: 3 })
    )
  })

  it('calculates total pages correctly', () => {
    const store = useSearchStore()
    store.pagination.totalResults = 100
    store.pagination.perPage = 20

    expect(store.totalPages).toBe(5)
  })

  it('navigates to next page', async () => {
    apiClient.searchContent.mockResolvedValue({
      data: { results: [], total: 100 }
    })

    const store = useSearchStore()
    store.query = 'test'
    store.pagination.currentPage = 2
    store.pagination.totalResults = 100

    await store.nextPage()

    expect(store.pagination.currentPage).toBe(3)
  })

  it('navigates to previous page', async () => {
    apiClient.searchContent.mockResolvedValue({
      data: { results: [], total: 100 }
    })

    const store = useSearchStore()
    store.query = 'test'
    store.pagination.currentPage = 3
    store.pagination.totalResults = 100

    await store.previousPage()

    expect(store.pagination.currentPage).toBe(2)
  })

  it('does not navigate beyond page boundaries', async () => {
    const store = useSearchStore()
    store.query = 'test'
    store.pagination.currentPage = 1
    store.pagination.totalResults = 20
    store.pagination.perPage = 20

    await store.previousPage()
    expect(store.pagination.currentPage).toBe(1)

    await store.nextPage()
    expect(store.pagination.currentPage).toBe(1)
  })

  it('computes hasResults correctly', () => {
    const store = useSearchStore()

    expect(store.hasResults).toBe(false)

    store.results = [{ id: '1' }]
    expect(store.hasResults).toBe(true)
  })

  it('computes hasActiveFilters correctly', () => {
    const store = useSearchStore()

    expect(store.hasActiveFilters).toBe(false)

    store.filters.types = ['txt']
    expect(store.hasActiveFilters).toBe(true)

    store.clearFilters()
    store.filters.dateRange.from = '2025-01-01'
    expect(store.hasActiveFilters).toBe(true)
  })

  it('loads history from localStorage on init', () => {
    const mockHistory = ['search 1', 'search 2']
    global.localStorage.getItem.mockReturnValue(JSON.stringify(mockHistory))

    const store = useSearchStore()
    store.loadHistory()

    expect(store.searchHistory).toEqual(mockHistory)
  })

  it('clears history', () => {
    const store = useSearchStore()
    store.searchHistory = ['search 1', 'search 2']

    store.clearHistory()

    expect(store.searchHistory).toEqual([])
    expect(global.localStorage.removeItem).toHaveBeenCalledWith('search_history')
  })

  it('does not search with empty query', async () => {
    const store = useSearchStore()

    await store.performSearch('')

    expect(store.error).toBe('Please enter a search query')
    expect(apiClient.searchContent).not.toHaveBeenCalled()
  })
})
