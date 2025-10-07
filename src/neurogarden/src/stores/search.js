import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import apiClient from '../services/api.js'

export const useSearchStore = defineStore('search', () => {
  // State
  const query = ref('')
  const results = ref([])
  const loading = ref(false)
  const error = ref(null)
  const suggestions = ref([]) // Task 3: Autocomplete suggestions
  const recentSearches = ref([]) // Task 3: Recent searches (persisted)
  const searchMetadata = ref(null) // Task 3: Search metadata (performance, layer info)
  const filters = ref({
    types: [],
    dateRange: { from: '', to: '' },
    tags: [],
    sortBy: 'relevance',
    hasPathways: false,
    minPathways: 0,
    statuses: []
  })
  const pagination = ref({
    currentPage: 1,
    perPage: 20,
    totalResults: 0
  })
  const searchHistory = ref([])

  // Getters
  const hasResults = computed(() => results.value.length > 0)
  const hasSuggestions = computed(() => suggestions.value.length > 0) // Task 3
  const hasRecentSearches = computed(() => recentSearches.value.length > 0) // Task 3
  const totalPages = computed(() => Math.ceil(pagination.value.totalResults / pagination.value.perPage))
  const hasActiveFilters = computed(() => {
    return filters.value.types.length > 0 ||
           filters.value.tags.length > 0 ||
           filters.value.statuses.length > 0 ||
           filters.value.hasPathways ||
           filters.value.dateRange.from ||
           filters.value.dateRange.to
  })
  const lastSearchDuration = computed(() => searchMetadata.value?.performanceMetrics?.duration || 0) // Task 3
  const searchPerformanceStatus = computed(() => { // Task 3
    const duration = lastSearchDuration.value
    if (duration === 0) return 'idle'
    if (duration < 500) return 'optimal'
    if (duration < 1000) return 'degraded'
    return 'slow'
  })

  // Actions
  async function performSearch(searchQuery = query.value, page = 1) {
    if (!searchQuery.trim()) {
      error.value = 'Please enter a search query'
      return
    }

    loading.value = true
    error.value = null
    query.value = searchQuery

    try {
      const response = await apiClient.searchContent(searchQuery, {
        ...filters.value,
        page,
        limit: pagination.value.perPage
      })

      results.value = response.data.results || []
      pagination.value.totalResults = response.data.total || 0
      pagination.value.currentPage = page

      // Add to search history
      addToHistory(searchQuery)

      return response.data
    } catch (err) {
      error.value = err.response?.data?.message || 'Search failed'
      results.value = []
      console.error('Search error:', err)
      throw err
    } finally {
      loading.value = false
    }
  }

  async function searchWithFilters(searchFilters = filters.value) {
    filters.value = { ...filters.value, ...searchFilters }
    return performSearch(query.value, 1)
  }

  function clearSearch() {
    query.value = ''
    results.value = []
    error.value = null
    pagination.value.currentPage = 1
    pagination.value.totalResults = 0
  }

  function clearFilters() {
    filters.value = {
      types: [],
      dateRange: { from: '', to: '' },
      tags: [],
      sortBy: 'relevance',
      hasPathways: false,
      minPathways: 0,
      statuses: []
    }
  }

  function updateFilters(newFilters) {
    filters.value = { ...filters.value, ...newFilters }
  }

  function setPage(page) {
    if (page >= 1 && page <= totalPages.value) {
      performSearch(query.value, page)
    }
  }

  function nextPage() {
    if (pagination.value.currentPage < totalPages.value) {
      setPage(pagination.value.currentPage + 1)
    }
  }

  function previousPage() {
    if (pagination.value.currentPage > 1) {
      setPage(pagination.value.currentPage - 1)
    }
  }

  function addToHistory(searchQuery) {
    const trimmed = searchQuery.trim()
    if (!trimmed) return

    // Remove if already exists
    const filtered = searchHistory.value.filter(item => item !== trimmed)

    // Add to beginning
    filtered.unshift(trimmed)

    // Keep only last 10
    searchHistory.value = filtered.slice(0, 10)

    // Save to localStorage
    try {
      localStorage.setItem('search_history', JSON.stringify(searchHistory.value))
    } catch (err) {
      console.error('Failed to save search history:', err)
    }
  }

  function loadHistory() {
    try {
      const saved = localStorage.getItem('search_history')
      if (saved) {
        searchHistory.value = JSON.parse(saved)
      }
    } catch (err) {
      console.error('Failed to load search history:', err)
      searchHistory.value = []
    }
  }

  function clearHistory() {
    searchHistory.value = []
    try {
      localStorage.removeItem('search_history')
    } catch (err) {
      console.error('Failed to clear search history:', err)
    }
  }

  function clearError() {
    error.value = null
  }

  // Task 3: Update search results and metadata
  function updateSearchResults(searchResults) {
    if (searchResults.results) {
      results.value = searchResults.results
    }
    if (searchResults.metadata) {
      searchMetadata.value = searchResults.metadata
    }
  }

  // Task 3: Update suggestions from autocomplete
  function updateSuggestions(newSuggestions) {
    suggestions.value = Array.isArray(newSuggestions) ? newSuggestions : []
  }

  // Task 3: Clear suggestions
  function clearSuggestions() {
    suggestions.value = []
  }

  // Task 3: Add to recent searches with persistence
  function addToRecentSearches(searchQuery) {
    const trimmed = searchQuery.trim()
    if (!trimmed) return

    // Remove if already exists
    const filtered = recentSearches.value.filter(item => item !== trimmed)

    // Add to beginning
    filtered.unshift(trimmed)

    // Keep only last 10
    recentSearches.value = filtered.slice(0, 10)

    // Persist to localStorage
    try {
      localStorage.setItem('recent_searches', JSON.stringify(recentSearches.value))
    } catch (err) {
      console.error('Failed to save recent searches:', err)
    }
  }

  // Task 3: Load recent searches from localStorage
  function loadRecentSearches() {
    try {
      const saved = localStorage.getItem('recent_searches')
      if (saved) {
        recentSearches.value = JSON.parse(saved)
      }
    } catch (err) {
      console.error('Failed to load recent searches:', err)
      recentSearches.value = []
    }
  }

  // Task 3: Clear recent searches
  function clearRecentSearches() {
    recentSearches.value = []
    try {
      localStorage.removeItem('recent_searches')
    } catch (err) {
      console.error('Failed to clear recent searches:', err)
    }
  }

  // Task 5.2: Multi-source suggestion fetching
  // Combines recent searches (localStorage), popular terms (analytics API), and autocomplete (Fuse.js)
  async function fetchSuggestions(queryText) {
    if (!queryText || queryText.trim().length < 2) {
      updateSuggestions([])
      return []
    }

    try {
      const trimmed = queryText.trim()
      const allSuggestions = new Set()

      // Source 1: Recent searches from localStorage (highest priority)
      const recentMatches = recentSearches.value
        .filter(term => term.toLowerCase().includes(trimmed.toLowerCase()))
        .slice(0, 2) // Top 2 from history

      recentMatches.forEach(term => allSuggestions.add(term))

      // Source 2: Popular terms from analytics API (medium priority)
      try {
        const popularResponse = await apiClient.getPopularSearchTerms(7, 5)
        const popularTerms = popularResponse.data.top_queries || []

        const popularMatches = popularTerms
          .filter(item => item.query.toLowerCase().includes(trimmed.toLowerCase()))
          .map(item => item.query)
          .slice(0, 2) // Top 2 from popular

        popularMatches.forEach(term => allSuggestions.add(term))
      } catch (err) {
        console.warn('[SearchStore] Failed to fetch popular terms:', err.message)
      }

      // Source 3: Autocomplete suggestions from backend (lowest priority)
      try {
        const autocompleteResponse = await apiClient.getSearchSuggestions(trimmed, 3)
        const autocompleteTerms = autocompleteResponse.data || []

        autocompleteTerms
          .map(item => item.text || item)
          .slice(0, 2) // Top 2 from autocomplete
          .forEach(term => allSuggestions.add(term))
      } catch (err) {
        console.warn('[SearchStore] Failed to fetch autocomplete:', err.message)
      }

      // Merge and limit to top 5 suggestions
      const mergedSuggestions = Array.from(allSuggestions).slice(0, 5)

      updateSuggestions(mergedSuggestions)
      console.log(`[SearchStore] Fetched ${mergedSuggestions.length} suggestions from ${allSuggestions.size} sources`)

      return mergedSuggestions

    } catch (err) {
      console.error('[SearchStore] Suggestion fetch failed:', err)
      updateSuggestions([])
      return []
    }
  }

  // WebSocket handlers for real-time search updates
  function addStreamingResult(data) {
    if (data.searchId && data.result) {
      // Add result to existing results
      results.value.push(data.result)
      pagination.value.totalResults += 1
    }
  }

  function markSearchComplete(data) {
    if (data.searchId && data.metadata) {
      searchMetadata.value = data.metadata
    }
  }

  // Initialize
  loadHistory()
  loadRecentSearches() // Task 3

  return {
    // State
    query,
    results,
    loading,
    error,
    suggestions, // Task 3
    recentSearches, // Task 3
    searchMetadata, // Task 3
    filters,
    pagination,
    searchHistory,

    // Getters
    hasResults,
    hasSuggestions, // Task 3
    hasRecentSearches, // Task 3
    totalPages,
    hasActiveFilters,
    lastSearchDuration, // Task 3
    searchPerformanceStatus, // Task 3

    // Actions
    performSearch,
    searchWithFilters,
    clearSearch,
    clearFilters,
    updateFilters,
    setPage,
    nextPage,
    previousPage,
    addToHistory,
    loadHistory,
    clearHistory,
    clearError,
    updateSearchResults, // Task 3
    updateSuggestions, // Task 3
    clearSuggestions, // Task 3
    addToRecentSearches, // Task 3
    loadRecentSearches, // Task 3
    clearRecentSearches, // Task 3
    fetchSuggestions, // Task 3
    addStreamingResult, // WebSocket
    markSearchComplete // WebSocket
  }
})
