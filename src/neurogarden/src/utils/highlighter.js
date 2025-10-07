import Mark from 'mark.js'
import DOMPurify from 'dompurify'

/**
 * Text highlighting utility using mark.js
 * Provides safe HTML highlighting with context extraction for search results
 */

/**
 * Highlight text matches in a given element
 * @param {HTMLElement} element - DOM element to highlight within
 * @param {string} query - Search query to highlight
 * @param {Object} options - Highlighting options
 * @returns {void}
 */
export function highlightInElement(element, query, options = {}) {
  if (!element || !query) return

  const instance = new Mark(element)

  const defaultOptions = {
    element: 'mark',
    className: 'bg-yellow-200 text-gray-900 font-medium rounded px-0.5',
    separateWordSearch: true,
    accuracy: 'partially',
    ignoreJoiners: true,
    ...options
  }

  // Clear previous highlights
  instance.unmark({
    done: () => {
      // Highlight new matches
      instance.mark(query, defaultOptions)
    }
  })
}

/**
 * Extract context around matches with highlighting
 * @param {string} text - Full text to search
 * @param {string} query - Search query
 * @param {number} contextChars - Characters of context on each side (default: 50)
 * @returns {string} HTML string with highlighted matches and context
 */
export function extractContextWithHighlights(text, query, contextChars = 50) {
  if (!text || !query) return text

  // Sanitize input first
  const cleanText = DOMPurify.sanitize(text, { ALLOWED_TAGS: [] })
  const terms = query.trim().split(/\s+/).filter(Boolean)

  if (terms.length === 0) return cleanText

  // Find all match positions
  const matches = []
  terms.forEach(term => {
    const regex = new RegExp(escapeRegExp(term), 'gi')
    let match
    while ((match = regex.exec(cleanText)) !== null) {
      matches.push({
        start: match.index,
        end: match.index + match[0].length,
        term: match[0]
      })
    }
  })

  if (matches.length === 0) {
    // No matches, return truncated text
    return cleanText.length > contextChars * 2
      ? cleanText.substring(0, contextChars * 2) + '...'
      : cleanText
  }

  // Sort matches by position
  matches.sort((a, b) => a.start - b.start)

  // Merge overlapping contexts
  const contexts = []
  let currentContext = null

  matches.forEach(match => {
    const contextStart = Math.max(0, match.start - contextChars)
    const contextEnd = Math.min(cleanText.length, match.end + contextChars)

    if (!currentContext) {
      currentContext = { start: contextStart, end: contextEnd, matches: [match] }
    } else if (contextStart <= currentContext.end) {
      // Overlapping or adjacent - extend current context
      currentContext.end = Math.max(currentContext.end, contextEnd)
      currentContext.matches.push(match)
    } else {
      // New context - save current and start new
      contexts.push(currentContext)
      currentContext = { start: contextStart, end: contextEnd, matches: [match] }
    }
  })

  if (currentContext) {
    contexts.push(currentContext)
  }

  // Build highlighted contexts
  const highlightedContexts = contexts.map((context, index) => {
    let segment = cleanText.substring(context.start, context.end)

    // Add ellipsis if not at start/end
    const prefix = context.start > 0 ? '...' : ''
    const suffix = context.end < cleanText.length ? '...' : ''

    // Highlight matches within this context
    context.matches.forEach(match => {
      const relativeStart = match.start - context.start
      const relativeEnd = match.end - context.start

      if (relativeStart >= 0 && relativeEnd <= segment.length) {
        const before = segment.substring(0, relativeStart)
        const highlighted = segment.substring(relativeStart, relativeEnd)
        const after = segment.substring(relativeEnd)

        segment = before +
          `<mark class="bg-yellow-200 text-gray-900 font-medium rounded px-0.5">${highlighted}</mark>` +
          after
      }
    })

    return prefix + segment + suffix
  })

  // Join contexts with separator
  const result = highlightedContexts.join(' ... ')

  // Final sanitization to prevent XSS (allow only mark tags)
  return DOMPurify.sanitize(result, {
    ALLOWED_TAGS: ['mark'],
    ALLOWED_ATTR: ['class']
  })
}

/**
 * Simple inline highlighting for titles and short text
 * @param {string} text - Text to highlight
 * @param {string} query - Search query
 * @returns {string} HTML string with highlighted matches
 */
export function highlightText(text, query) {
  if (!text || !query) return text

  const cleanText = DOMPurify.sanitize(text, { ALLOWED_TAGS: [] })
  const terms = query.trim().split(/\s+/).filter(Boolean)

  let highlighted = cleanText

  terms.forEach(term => {
    const regex = new RegExp(`(${escapeRegExp(term)})`, 'gi')
    highlighted = highlighted.replace(
      regex,
      '<mark class="bg-yellow-200 text-gray-900 font-medium rounded px-0.5">$1</mark>'
    )
  })

  return DOMPurify.sanitize(highlighted, {
    ALLOWED_TAGS: ['mark'],
    ALLOWED_ATTR: ['class']
  })
}

/**
 * Escape special regex characters
 * @param {string} string - String to escape
 * @returns {string} Escaped string
 */
function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Clear all highlights in an element
 * @param {HTMLElement} element - Element to clear highlights from
 * @returns {void}
 */
export function clearHighlights(element) {
  if (!element) return

  const instance = new Mark(element)
  instance.unmark()
}

/**
 * Advanced highlighting with fuzzy matching
 * @param {HTMLElement} element - Element to highlight in
 * @param {string} query - Search query
 * @param {Object} options - Advanced options
 * @returns {void}
 */
export function highlightFuzzy(element, query, options = {}) {
  if (!element || !query) return

  const instance = new Mark(element)

  const fuzzyOptions = {
    element: 'mark',
    className: 'bg-yellow-200 text-gray-900 font-medium rounded px-0.5',
    separateWordSearch: true,
    accuracy: {
      value: 'partially',
      limiters: [',', '.', '!', '?', ';', ':', '-']
    },
    ignorePunctuation: [',', '.', '!', '?', ';', ':', '-', '(', ')', '[', ']', '{', '}'],
    diacritics: true,
    synonyms: options.synonyms || {},
    ...options
  }

  instance.unmark({
    done: () => {
      instance.mark(query, fuzzyOptions)
    }
  })
}
