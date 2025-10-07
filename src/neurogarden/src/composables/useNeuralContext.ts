/**
 * useNeuralContext - Shared neural context across components
 *
 * Provides reactive state and methods for managing neural data context
 * across Search, Knowledge Graph, Pathway Visualizer, and Reader views
 */
import { ref, computed, readonly } from 'vue'
import { useRouter } from 'vue-router'
import { useNavigationStore } from '../stores/navigation'
import { usePathwayStore } from '../stores/pathway'

export interface NeuralDocument {
  id: string
  filename: string
  type: string
  size: number
  created_at?: string
  content?: string
  pathways?: any[]
}

export interface NeuralPathway {
  id: string
  source_concept: string
  target_concept: string
  relationship_type: string
  strength: number
  pathway_type: string
}

export interface NeuralConcept {
  id: string
  label: string
  category?: string
  confidence?: number
  attributes?: Record<string, any>
}

// Shared state
const currentDocument = ref<NeuralDocument | null>(null)
const currentPathway = ref<NeuralPathway | null>(null)
const currentConcept = ref<NeuralConcept | null>(null)
const documentCache = ref<Map<string, NeuralDocument>>(new Map())
const pathwayCache = ref<Map<string, NeuralPathway[]>>(new Map())
const conceptCache = ref<Map<string, NeuralConcept>>(new Map())

// Search context
const lastSearchQuery = ref<string>('')
const lastSearchResults = ref<any[]>([])

// Navigation context
const navigationHistory = ref<string[]>([])

export function useNeuralContext() {
  const router = useRouter()
  const navigationStore = useNavigationStore()
  const pathwayStore = usePathwayStore()

  // Computed
  const hasDocument = computed(() => currentDocument.value !== null)
  const hasPathway = computed(() => currentPathway.value !== null)
  const hasConcept = computed(() => currentConcept.value !== null)
  const hasNavigationHistory = computed(() => navigationHistory.value.length > 0)

  // Document methods
  function setCurrentDocument(doc: NeuralDocument) {
    currentDocument.value = doc

    // Cache the document
    if (doc.id) {
      documentCache.value.set(doc.id, doc)
    }

    // Load pathways for this document
    if (doc.id) {
      loadDocumentPathways(doc.id)
    }

    // Add to navigation history
    addToHistory('document', doc.id)
  }

  function getCachedDocument(id: string): NeuralDocument | undefined {
    return documentCache.value.get(id)
  }

  function clearCurrentDocument() {
    currentDocument.value = null
    currentPathway.value = null
    currentConcept.value = null
  }

  // Pathway methods
  function setCurrentPathway(pathway: NeuralPathway) {
    currentPathway.value = pathway
    addToHistory('pathway', pathway.id)
  }

  function getCachedPathways(documentId: string): NeuralPathway[] | undefined {
    return pathwayCache.value.get(documentId)
  }

  async function loadDocumentPathways(documentId: string) {
    try {
      // Check cache first
      if (pathwayCache.value.has(documentId)) {
        return pathwayCache.value.get(documentId)
      }

      // Load from store
      const response = await pathwayStore.loadPathwaysForContent(documentId)
      const pathways = response.pathways || []

      // Cache the pathways
      pathwayCache.value.set(documentId, pathways)

      return pathways
    } catch (error) {
      console.error('Failed to load document pathways:', error)
      return []
    }
  }

  function clearCurrentPathway() {
    currentPathway.value = null
  }

  // Concept methods
  function setCurrentConcept(concept: NeuralConcept) {
    currentConcept.value = concept
    conceptCache.value.set(concept.id, concept)
    addToHistory('concept', concept.id)
  }

  function getCachedConcept(id: string): NeuralConcept | undefined {
    return conceptCache.value.get(id)
  }

  function clearCurrentConcept() {
    currentConcept.value = null
  }

  // Search methods
  function setSearchContext(query: string, results: any[]) {
    lastSearchQuery.value = query
    lastSearchResults.value = results
  }

  function clearSearchContext() {
    lastSearchQuery.value = ''
    lastSearchResults.value = []
  }

  // Navigation methods
  function addToHistory(type: 'document' | 'pathway' | 'concept', id: string) {
    const historyItem = `${type}:${id}`

    // Remove if already exists
    const index = navigationHistory.value.indexOf(historyItem)
    if (index > -1) {
      navigationHistory.value.splice(index, 1)
    }

    // Add to beginning
    navigationHistory.value.unshift(historyItem)

    // Keep only last 20 items
    if (navigationHistory.value.length > 20) {
      navigationHistory.value = navigationHistory.value.slice(0, 20)
    }
  }

  function clearHistory() {
    navigationHistory.value = []
  }

  // Cross-component navigation with context preservation
  function navigateToDocument(documentId: string, options?: {
    highlight?: string
    position?: { page?: number; offset?: number }
    fromView?: string
  }) {
    navigationStore.navigateToReader(router, {
      documentId,
      highlight: options?.highlight,
      position: options?.position,
      fromView: options?.fromView || 'neural-context'
    })
  }

  function navigateToGraph(options?: {
    nodeId?: string
    nodeLabel?: string
    searchQuery?: string
    highlightNodes?: string[]
    fromView?: string
  }) {
    navigationStore.navigateToGraph(router, {
      nodeId: options?.nodeId,
      nodeLabel: options?.nodeLabel,
      searchQuery: options?.searchQuery || lastSearchQuery.value,
      highlightNodes: options?.highlightNodes,
      fromView: options?.fromView || 'neural-context'
    })
  }

  function navigateToSearch(options?: {
    query?: string
    filters?: Record<string, any>
    highlightResult?: string
    fromView?: string
  }) {
    navigationStore.navigateToSearch(router, {
      query: options?.query || lastSearchQuery.value,
      filters: options?.filters,
      highlightResult: options?.highlightResult,
      fromView: options?.fromView || 'neural-context'
    })
  }

  function navigateToPathways(documentId?: string) {
    const id = documentId || currentDocument.value?.id
    if (id) {
      router.push({
        name: 'pathways',
        query: { document: id }
      })
    } else {
      router.push({ name: 'pathways' })
    }
  }

  // Utility methods
  function clearAllContext() {
    clearCurrentDocument()
    clearCurrentPathway()
    clearCurrentConcept()
    clearSearchContext()
  }

  function clearAllCaches() {
    documentCache.value.clear()
    pathwayCache.value.clear()
    conceptCache.value.clear()
  }

  return {
    // State (readonly to prevent direct mutation)
    currentDocument: readonly(currentDocument),
    currentPathway: readonly(currentPathway),
    currentConcept: readonly(currentConcept),
    lastSearchQuery: readonly(lastSearchQuery),
    lastSearchResults: readonly(lastSearchResults),
    navigationHistory: readonly(navigationHistory),

    // Computed
    hasDocument,
    hasPathway,
    hasConcept,
    hasNavigationHistory,

    // Document methods
    setCurrentDocument,
    getCachedDocument,
    clearCurrentDocument,

    // Pathway methods
    setCurrentPathway,
    getCachedPathways,
    loadDocumentPathways,
    clearCurrentPathway,

    // Concept methods
    setCurrentConcept,
    getCachedConcept,
    clearCurrentConcept,

    // Search methods
    setSearchContext,
    clearSearchContext,

    // Navigation methods
    addToHistory,
    clearHistory,
    navigateToDocument,
    navigateToGraph,
    navigateToSearch,
    navigateToPathways,

    // Utility
    clearAllContext,
    clearAllCaches
  }
}
