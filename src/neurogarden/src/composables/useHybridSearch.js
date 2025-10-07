/**
 * Hybrid Search Composable - M2 Pipeline Integration
 * Combines Fuse.js (local) + Qdrant (semantic) + Neural Pipeline (layers 1-5)
 * Implements Second Brain 2.0 M2 pipeline pattern
 * Performance target: <500ms
 */

import { ref, computed } from 'vue'
import SearchService from '../services/search-service.js'
import apiClient from '../services/api.js'

/**
 * Hybrid search composable with neural pipeline integration
 * @param {Object} options - Configuration options
 * @returns {Object} Search state and methods
 */
export function useHybridSearch(options = {}) {
  // ==================== State ====================

  const loading = ref(false)
  const error = ref(null)
  const results = ref([])
  const metadata = ref({
    duration: 0,
    count: 0,
    query: '',
    searchType: 'hybrid',
    performanceTarget: 500,
    targetMet: true,
    neuralLayers: []
  })

  // Search service for local Fuse.js search
  const searchService = new SearchService(options.fuseOptions)

  // ==================== Computed ====================

  const hasResults = computed(() => results.value.length > 0)
  const isLoading = computed(() => loading.value)
  const hasError = computed(() => error.value !== null)
  const performanceTargetMet = computed(() => metadata.value.targetMet)

  // ==================== Methods ====================

  /**
   * Execute hybrid search combining local and backend results
   * M2 Pipeline Pattern:
   * 1. Local Fuse.js search (fast, fuzzy)
   * 2. Backend API search (neural layers 1-5, PostgreSQL full-text)
   * 3. Result fusion using reciprocal rank fusion
   * 4. Neural ranking enhancement
   *
   * @param {string} query - Search query
   * @param {Array} localDocuments - Local documents for Fuse.js
   * @param {Object} searchOptions - Additional search options
   * @returns {Promise<Array>} Ranked search results
   */
  async function search(query, localDocuments = [], searchOptions = {}) {
    if (!query || query.trim().length < 2) {
      error.value = 'Query must be at least 2 characters'
      return []
    }

    loading.value = true
    error.value = null
    const startTime = performance.now()

    try {
      // ==================== M2 Pipeline Stage 1: Local Search ====================
      // Fast fuzzy search using Fuse.js (client-side)
      const localStartTime = performance.now()
      const localResults = await searchService.search(localDocuments, query.trim())
      const localDuration = performance.now() - localStartTime

      console.log(`[HybridSearch] Local search: ${localResults.length} results in ${localDuration.toFixed(2)}ms`)

      // ==================== M2 Pipeline Stage 2: Backend Neural Search ====================
      // Neural pipeline layers 1-5 + PostgreSQL full-text
      const backendStartTime = performance.now()
      let backendResults = []
      let neuralLayers = []

      try {
        const response = await apiClient.searchContent(query.trim(), {
          ...searchOptions,
          searchType: 'hybrid',
          includeNeuralMetadata: true
        })

        backendResults = response.data.results || []
        neuralLayers = response.data.neuralLayers || []

        const backendDuration = performance.now() - backendStartTime
        console.log(`[HybridSearch] Backend search: ${backendResults.length} results in ${backendDuration.toFixed(2)}ms`)
      } catch (err) {
        console.warn('[HybridSearch] Backend search failed, using local results only:', err)
        // Continue with local results only
      }

      // ==================== M2 Pipeline Stage 3: Result Fusion ====================
      // Reciprocal Rank Fusion (RRF) algorithm
      const fusedResults = fuseResults(
        localResults,
        backendResults,
        {
          localWeight: searchOptions.localWeight || 0.3,
          backendWeight: searchOptions.backendWeight || 0.7,
          k: 60 // RRF constant
        }
      )

      // ==================== M2 Pipeline Stage 4: Neural Ranking ====================
      // Apply neural pathway strength as ranking signal
      const rankedResults = applyNeuralRanking(fusedResults, {
        usePathwayStrength: searchOptions.useNeuralRanking !== false,
        boostFactor: searchOptions.neuralBoostFactor || 0.2
      })

      // ==================== Performance Tracking ====================
      const totalDuration = performance.now() - startTime
      const targetMet = totalDuration < 500

      if (!targetMet) {
        console.warn(`[HybridSearch] Performance warning: ${totalDuration.toFixed(2)}ms (target: <500ms)`)
      }

      // Update state
      results.value = rankedResults
      metadata.value = {
        duration: totalDuration,
        count: rankedResults.length,
        query: query.trim(),
        searchType: 'hybrid',
        performanceTarget: 500,
        targetMet,
        neuralLayers,
        localCount: localResults.length,
        backendCount: backendResults.length,
        fusionMethod: 'reciprocal_rank_fusion'
      }

      console.log(`[HybridSearch] Total: ${rankedResults.length} results in ${totalDuration.toFixed(2)}ms`)

      return rankedResults

    } catch (err) {
      console.error('[HybridSearch] Search failed:', err)
      error.value = err.message || 'Search failed'
      results.value = []

      metadata.value = {
        duration: performance.now() - startTime,
        count: 0,
        query: query.trim(),
        searchType: 'hybrid',
        performanceTarget: 500,
        targetMet: false,
        error: err.message
      }

      throw err

    } finally {
      loading.value = false
    }
  }

  /**
   * Fuse search results using Reciprocal Rank Fusion
   * RRF formula: score = sum(1 / (k + rank)) for each result list
   *
   * @param {Array} localResults - Local Fuse.js results
   * @param {Array} backendResults - Backend API results
   * @param {Object} options - Fusion options (weights, k constant)
   * @returns {Array} Fused and re-ranked results
   */
  function fuseResults(localResults, backendResults, options = {}) {
    const { localWeight = 0.3, backendWeight = 0.7, k = 60 } = options
    const scores = new Map()

    // Process local results
    localResults.forEach((result, rank) => {
      const id = result.id || result.document_id || rank
      const rrfScore = 1.0 / (k + rank + 1)

      scores.set(id, {
        ...result,
        score: localWeight * rrfScore,
        sources: ['local']
      })
    })

    // Process backend results and merge
    backendResults.forEach((result, rank) => {
      const id = result.id || result.document_id
      const rrfScore = 1.0 / (k + rank + 1)

      if (scores.has(id)) {
        // Result exists in both - combine scores
        const existing = scores.get(id)
        existing.score += backendWeight * rrfScore
        existing.sources.push('backend')
        existing.neuralMetadata = result.neuralMetadata || {}
      } else {
        // New result from backend
        scores.set(id, {
          ...result,
          score: backendWeight * rrfScore,
          sources: ['backend'],
          neuralMetadata: result.neuralMetadata || {}
        })
      }
    })

    // Convert to array and sort by combined score
    return Array.from(scores.values())
      .sort((a, b) => b.score - a.score)
  }

  /**
   * Apply neural pathway strength as ranking signal
   * Boosts results with strong neural connections
   *
   * @param {Array} results - Fused search results
   * @param {Object} options - Ranking options
   * @returns {Array} Results with neural ranking applied
   */
  function applyNeuralRanking(results, options = {}) {
    if (!options.usePathwayStrength) {
      return results
    }

    const boostFactor = options.boostFactor || 0.2

    return results.map(result => {
      // Extract neural pathway strength from metadata
      const pathwayStrength = result.neuralMetadata?.pathwayStrength || 0
      const activationCount = result.neuralMetadata?.activationCount || 0

      // Calculate neural boost (0.0 - 1.0)
      const neuralBoost = Math.min(
        (pathwayStrength * 0.7) + (Math.log(activationCount + 1) * 0.3),
        1.0
      )

      // Apply boost to score
      const boostedScore = result.score * (1 + (neuralBoost * boostFactor))

      return {
        ...result,
        score: boostedScore,
        originalScore: result.score,
        neuralBoost,
        rankedByNeural: neuralBoost > 0
      }
    }).sort((a, b) => b.score - a.score)
  }

  /**
   * Clear search results and reset state
   */
  function clearResults() {
    results.value = []
    error.value = null
    metadata.value = {
      duration: 0,
      count: 0,
      query: '',
      searchType: 'hybrid',
      performanceTarget: 500,
      targetMet: true,
      neuralLayers: []
    }
  }

  /**
   * Get performance metrics
   * @returns {Object} Performance metrics
   */
  function getPerformanceMetrics() {
    return {
      duration: metadata.value.duration,
      targetMet: metadata.value.targetMet,
      target: metadata.value.performanceTarget,
      efficiency: metadata.value.targetMet ? 100 : (metadata.value.performanceTarget / metadata.value.duration) * 100,
      searchType: metadata.value.searchType,
      neuralLayers: metadata.value.neuralLayers
    }
  }

  // ==================== Return API ====================

  return {
    // State
    loading: computed(() => loading.value),
    error: computed(() => error.value),
    results: computed(() => results.value),
    metadata: computed(() => metadata.value),

    // Computed
    hasResults,
    isLoading,
    hasError,
    performanceTargetMet,

    // Methods
    search,
    clearResults,
    getPerformanceMetrics
  }
}

export default useHybridSearch
