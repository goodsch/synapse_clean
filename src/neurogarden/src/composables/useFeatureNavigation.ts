import { computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useNavigationStore } from '../stores/navigation'
import { useSearchStore } from '../stores/search'
import { useKnowledgeGraphStore } from '../stores/knowledgeGraph'

/**
 * Composable for unified navigation between Search, Knowledge Graph, and Reader features
 * Provides consistent navigation patterns with context preservation
 */
export function useFeatureNavigation() {
  const router = useRouter()
  const route = useRoute()
  const navigationStore = useNavigationStore()
  const searchStore = useSearchStore()
  const graphStore = useKnowledgeGraphStore()

  // Current feature detection
  const currentFeature = computed(() => {
    const name = route.name as string
    if (name?.includes('search')) return 'search'
    if (name?.includes('knowledge-graph') || name?.includes('graph')) return 'knowledge-graph'
    if (name?.includes('reader')) return 'reader'
    return null
  })

  const isSearchView = computed(() => currentFeature.value === 'search')
  const isGraphView = computed(() => currentFeature.value === 'knowledge-graph')
  const isReaderView = computed(() => currentFeature.value === 'reader')

  // Navigation helper functions

  /**
   * Navigate to Knowledge Graph from Search result
   * Preserves search context and highlights the related node
   */
  function viewInGraph(options: {
    nodeId?: string
    nodeLabel?: string
    searchQuery?: string
    documentId?: string
  }) {
    navigationStore.navigateToGraph(router, {
      nodeId: options.nodeId,
      nodeLabel: options.nodeLabel,
      searchQuery: options.searchQuery || searchStore.query,
      highlightNodes: options.nodeId ? [options.nodeId] : undefined,
      fromView: currentFeature.value || 'search'
    })

    // If nodeId provided, select it in the graph
    if (options.nodeId && graphStore.graphData.nodes.length > 0) {
      const node = graphStore.graphData.nodes.find(n => n.id === options.nodeId)
      if (node) {
        setTimeout(() => {
          graphStore.selectNode(node)
        }, 100)
      }
    }
  }

  /**
   * Navigate to Search from Knowledge Graph node
   * Pre-fills search with node label or related terms
   */
  function searchForNode(options: {
    nodeLabel: string
    nodeId?: string
    nodeType?: string
  }) {
    navigationStore.navigateToSearch(router, {
      query: options.nodeLabel,
      filters: options.nodeType ? { types: [options.nodeType] } : undefined,
      fromView: currentFeature.value || 'knowledge-graph'
    })

    // Trigger search with the node label
    setTimeout(() => {
      searchStore.performSearch(options.nodeLabel)
    }, 100)
  }

  /**
   * Navigate to document reader
   * Preserves context and position information
   */
  function openDocument(options: {
    documentId: string
    highlight?: string
    page?: number
    offset?: number
  }) {
    navigationStore.navigateToReader(router, {
      documentId: options.documentId,
      highlight: options.highlight,
      position: options.page ? { page: options.page, offset: options.offset } : undefined,
      fromView: currentFeature.value || 'search'
    })
  }

  /**
   * Navigate back to previous view with context restoration
   */
  function goBack() {
    const ctx = navigationStore.context
    if (ctx.from) {
      router.push({
        path: ctx.from.path,
        query: ctx.from.query,
        params: ctx.from.params
      })

      // Restore search query if coming from search
      if (ctx.from.name === 'search' && ctx.data?.query) {
        setTimeout(() => {
          searchStore.query = ctx.data.query
        }, 100)
      }

      // Restore graph selection if coming from graph
      if (ctx.from.name === 'knowledge-graph' && ctx.data?.nodeId) {
        setTimeout(() => {
          const node = graphStore.graphData.nodes.find(n => n.id === ctx.data.nodeId)
          if (node) {
            graphStore.selectNode(node)
          }
        }, 100)
      }
    } else {
      navigationStore.goBack(router)
    }
  }

  /**
   * Get breadcrumb trail for current view
   */
  function getCurrentBreadcrumbs() {
    const breadcrumbs = [
      { label: 'Home', path: '/', icon: 'home' }
    ]

    if (isSearchView.value) {
      breadcrumbs.push({ label: 'Search', current: true, icon: 'search' })
      if (searchStore.query) {
        breadcrumbs.push({
          label: `"${searchStore.query}"`,
          current: true
        })
      }
    } else if (isGraphView.value) {
      breadcrumbs.push({ label: 'Knowledge Graph', current: true, icon: 'graph' })
      if (graphStore.selectedNode) {
        breadcrumbs.push({
          label: graphStore.selectedNode.label,
          current: true
        })
      }
    } else if (isReaderView.value) {
      breadcrumbs.push({ label: 'Reader', current: true, icon: 'book' })
    }

    // Add context from previous view
    if (navigationStore.context.from) {
      const fromName = navigationStore.context.from.name
      if (fromName === 'search' && !isSearchView.value) {
        breadcrumbs.splice(1, 0, {
          label: 'Search',
          path: navigationStore.context.from.path,
          icon: 'search'
        })
      } else if (fromName === 'knowledge-graph' && !isGraphView.value) {
        breadcrumbs.splice(1, 0, {
          label: 'Knowledge Graph',
          path: navigationStore.context.from.path,
          icon: 'graph'
        })
      }
    }

    return breadcrumbs
  }

  /**
   * Check if can navigate back
   */
  const canGoBack = computed(() => {
    return navigationStore.canGoBack || navigationStore.hasContext
  })

  return {
    // State
    currentFeature,
    isSearchView,
    isGraphView,
    isReaderView,
    canGoBack,

    // Navigation functions
    viewInGraph,
    searchForNode,
    openDocument,
    goBack,
    getCurrentBreadcrumbs
  }
}
