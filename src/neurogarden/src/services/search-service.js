import Fuse from 'fuse.js'

/**
 * Fuse.js Search Service for NeuroGarden
 * Provides fast, fuzzy search capabilities for documents with <500ms response time
 * Optimized for 1000+ documents
 */

// Default Fuse.js configuration optimized for performance
const DEFAULT_FUSE_OPTIONS = {
  // Fuzzy matching threshold (0.0 = exact match, 1.0 = match anything)
  threshold: 0.3,

  // Keys to search within documents
  keys: [
    { name: 'title', weight: 0.5 },        // Highest weight for title matches
    { name: 'tags', weight: 0.3 },         // Medium weight for tags
    { name: 'content', weight: 0.2 }       // Content weight for comprehensive search
  ],

  // Include relevance score in results
  includeScore: true,

  // Include match details for highlighting
  includeMatches: true,

  // Minimum character match length
  minMatchCharLength: 2,

  // Sort by relevance score
  shouldSort: true,

  // Location affects score (match earlier = better)
  location: 0,

  // Distance from location threshold
  distance: 100,

  // Use extended search for better control
  useExtendedSearch: true,

  // Performance optimization: don't search beyond reasonable score threshold
  ignoreLocation: true,

  // Field normalization for better performance
  ignoreFieldNorm: false,

  // Performance: limit how far to search
  findAllMatches: false
}

/**
 * SearchService Class
 * Provides class-based interface for search operations with performance tracking
 */
class SearchService {
  constructor(options = {}) {
    this.fuseOptions = {
      threshold: 0.3,
      keys: [
        { name: 'title', weight: 0.5 },
        { name: 'tags', weight: 0.3 },
        { name: 'content', weight: 0.2 }
      ],
      includeScore: true,
      minMatchCharLength: 2,
      ignoreLocation: true,
      useExtendedSearch: true,
      ...options
    }
  }

  /**
   * Search documents and return results with relevance scores
   * @param {Array} documents - Array of document objects to search
   * @param {string} query - The search query string
   * @returns {Array} Array of results with relevanceScore (0.0-1.0)
   */
  search(documents, query) {
    if (!query || typeof query !== 'string' || query.trim().length < 2) {
      return []
    }

    if (!Array.isArray(documents) || documents.length === 0) {
      return []
    }

    const fuse = new Fuse(documents, this.fuseOptions)
    const results = fuse.search(query.trim())

    // Transform to include relevance score (0.0-1.0, higher is better)
    return results.map(result => ({
      ...result.item,
      relevanceScore: 1 - result.score,  // Invert score (Fuse score: lower is better)
      fuseScore: result.score,
      matches: result.matches || []
    }))
  }

  /**
   * Search documents with performance metrics
   * @param {Array} documents - Array of document objects to search
   * @param {string} query - The search query string
   * @returns {Object} Object containing results array and metadata
   */
  async searchWithPerformance(documents, query) {
    const startTime = Date.now()
    const results = this.search(documents, query)
    const duration = Date.now() - startTime

    // Log performance warning if target not met
    if (duration > 500) {
      console.warn(`[SearchService] Performance warning: Search took ${duration}ms (target: <500ms)`)
    } else {
      console.log(`[SearchService] Search completed in ${duration}ms`)
    }

    return {
      results,
      metadata: {
        duration,
        count: results.length,
        query,
        performanceTarget: 500,
        targetMet: duration < 500
      }
    }
  }
}

// Export SearchService class as default
export default SearchService

/**
 * Search documents using Fuse.js fuzzy search (Functional API)
 *
 * @param {string} query - The search query string
 * @param {Array} documents - Array of document objects to search
 * @param {Object} options - Optional Fuse.js configuration overrides
 * @returns {Array} Array of search results with format: { item, score, relevanceScore, matches }
 *
 * @example
 * const results = searchDocuments('neural networks', documents)
 * results.forEach(result => {
 *   console.log(result.item.title, result.relevanceScore, result.matches)
 * })
 */
export function searchDocuments(query, documents, options = {}) {
  // Input validation
  if (!query || typeof query !== 'string') {
    console.warn('[SearchService] Invalid query:', query)
    return []
  }

  if (!Array.isArray(documents)) {
    console.warn('[SearchService] Invalid documents array:', documents)
    return []
  }

  if (documents.length === 0) {
    return []
  }

  // Trim and validate query
  const trimmedQuery = query.trim()
  if (trimmedQuery.length < 2) {
    console.warn('[SearchService] Query too short:', trimmedQuery)
    return []
  }

  // Performance tracking
  const startTime = performance.now()

  try {
    // Merge custom options with defaults
    const fuseOptions = { ...DEFAULT_FUSE_OPTIONS, ...options }

    // Create Fuse instance with optimized configuration
    const fuse = new Fuse(documents, fuseOptions)

    // Perform search
    const results = fuse.search(trimmedQuery)

    // Performance logging
    const endTime = performance.now()
    const duration = endTime - startTime

    console.log(`[SearchService] Search completed in ${duration.toFixed(2)}ms`)
    console.log(`[SearchService] Query: "${trimmedQuery}" | Results: ${results.length}/${documents.length}`)

    // Warn if performance target not met
    if (duration > 500) {
      console.warn(`[SearchService] Performance warning: Search took ${duration.toFixed(2)}ms (target: <500ms)`)
    }

    // Return results in consistent format with relevanceScore (0.0-1.0, higher is better)
    return results.map(result => ({
      item: result.item,                    // The matched document
      score: result.score,                  // Fuse score (0-1, lower is better)
      relevanceScore: 1 - result.score,     // Inverted score (0-1, higher is better)
      matches: result.matches || []         // Match details for highlighting
    }))

  } catch (error) {
    console.error('[SearchService] Search error:', error)
    return []
  }
}

/**
 * Search documents with additional filtering and sorting
 *
 * @param {string} query - The search query string
 * @param {Array} documents - Array of document objects to search
 * @param {Object} filters - Additional filter criteria
 * @param {Object} options - Optional Fuse.js configuration overrides
 * @returns {Array} Filtered and sorted search results
 */
export function searchDocumentsWithFilters(query, documents, filters = {}, options = {}) {
  // Perform base search
  let results = searchDocuments(query, documents, options)

  // Apply additional filters if provided
  if (filters.types && filters.types.length > 0) {
    results = results.filter(r => filters.types.includes(r.item.type))
  }

  if (filters.tags && filters.tags.length > 0) {
    results = results.filter(r => {
      const itemTags = r.item.tags || []
      return filters.tags.some(tag => itemTags.includes(tag))
    })
  }

  if (filters.dateRange) {
    const { from, to } = filters.dateRange
    results = results.filter(r => {
      const itemDate = new Date(r.item.created_at || r.item.date)
      return (!from || itemDate >= new Date(from)) && (!to || itemDate <= new Date(to))
    })
  }

  if (filters.hasPathways) {
    results = results.filter(r => {
      const pathwayCount = r.item.pathways?.length || 0
      return pathwayCount >= (filters.minPathways || 1)
    })
  }

  if (filters.statuses && filters.statuses.length > 0) {
    results = results.filter(r => filters.statuses.includes(r.item.status))
  }

  // Apply custom sorting if specified
  if (filters.sortBy && filters.sortBy !== 'relevance') {
    results = sortResults(results, filters.sortBy)
  }

  return results
}

/**
 * Sort search results by different criteria
 *
 * @param {Array} results - Search results to sort
 * @param {string} sortBy - Sort criteria ('date', 'title', 'relevance')
 * @returns {Array} Sorted results
 */
function sortResults(results, sortBy) {
  const sorted = [...results]

  switch (sortBy) {
    case 'date':
      sorted.sort((a, b) => {
        const dateA = new Date(a.item.created_at || a.item.date || 0)
        const dateB = new Date(b.item.created_at || b.item.date || 0)
        return dateB - dateA // Newest first
      })
      break

    case 'title':
      sorted.sort((a, b) => {
        const titleA = (a.item.title || '').toLowerCase()
        const titleB = (b.item.title || '').toLowerCase()
        return titleA.localeCompare(titleB)
      })
      break

    case 'relevance':
    default:
      // Already sorted by relevance from Fuse.js
      break
  }

  return sorted
}

/**
 * Create a Fuse instance for reuse (performance optimization)
 * Useful when performing multiple searches on the same dataset
 *
 * @param {Array} documents - Array of document objects
 * @param {Object} options - Optional Fuse.js configuration overrides
 * @returns {Fuse} Fuse instance
 */
export function createSearchIndex(documents, options = {}) {
  const fuseOptions = { ...DEFAULT_FUSE_OPTIONS, ...options }
  return new Fuse(documents, fuseOptions)
}

/**
 * Highlight search matches in text
 *
 * @param {string} text - Original text
 * @param {Array} matches - Match details from Fuse.js
 * @returns {string} HTML string with highlighted matches
 */
export function highlightMatches(text, matches = []) {
  if (!text || !matches.length) {
    return text
  }

  // Sort matches by position (descending) to avoid index shifting
  const sortedMatches = [...matches].sort((a, b) => b.indices[0][0] - a.indices[0][0])

  let highlightedText = text

  sortedMatches.forEach(match => {
    match.indices.forEach(([start, end]) => {
      const before = highlightedText.slice(0, start)
      const matchedText = highlightedText.slice(start, end + 1)
      const after = highlightedText.slice(end + 1)

      highlightedText = `${before}<mark class="bg-yellow-200 dark:bg-yellow-800 rounded px-1">${matchedText}</mark>${after}`
    })
  })

  return highlightedText
}

// Export default configuration for reference
export { DEFAULT_FUSE_OPTIONS }

// Export Fuse for advanced usage
export { Fuse }
