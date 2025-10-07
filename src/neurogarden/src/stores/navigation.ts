import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'

export interface Breadcrumb {
  label: string
  path?: string
  icon?: string
  current?: boolean
}

export interface NavigationContext {
  from?: {
    name: string
    path: string
    query?: Record<string, any>
    params?: Record<string, any>
  }
  data?: Record<string, any>
}

export const useNavigationStore = defineStore('navigation', () => {
  // State
  const context = ref<NavigationContext>({})
  const breadcrumbs = ref<Breadcrumb[]>([])
  const previousView = ref<string | null>(null)
  const history = ref<NavigationContext[]>([])

  // Getters
  const canGoBack = computed(() => history.value.length > 0)
  const hasContext = computed(() => Object.keys(context.value).length > 0)

  // Actions
  function setContext(newContext: NavigationContext) {
    // Save previous context to history
    if (hasContext.value) {
      history.value.push({ ...context.value })
      // Keep only last 10 entries
      if (history.value.length > 10) {
        history.value = history.value.slice(-10)
      }
    }

    context.value = newContext
  }

  function clearContext() {
    context.value = {}
  }

  function setBreadcrumbs(newBreadcrumbs: Breadcrumb[]) {
    breadcrumbs.value = newBreadcrumbs
  }

  function addBreadcrumb(breadcrumb: Breadcrumb) {
    breadcrumbs.value.push(breadcrumb)
  }

  function popBreadcrumb() {
    return breadcrumbs.value.pop()
  }

  function clearBreadcrumbs() {
    breadcrumbs.value = []
  }

  function setPreviousView(viewName: string) {
    previousView.value = viewName
  }

  function goBack(router: ReturnType<typeof useRouter>) {
    if (history.value.length > 0) {
      const previous = history.value.pop()!
      if (previous.from) {
        router.push({
          path: previous.from.path,
          query: previous.from.query,
          params: previous.from.params
        })
      }
    } else if (previousView.value) {
      router.push({ name: previousView.value })
    }
  }

  // Helper functions for cross-feature navigation
  function navigateToGraph(
    router: ReturnType<typeof useRouter>,
    options: {
      nodeId?: string
      nodeLabel?: string
      searchQuery?: string
      highlightNodes?: string[]
      fromView?: string
    }
  ) {
    setContext({
      from: {
        name: options.fromView || 'search',
        path: router.currentRoute.value.fullPath,
        query: router.currentRoute.value.query,
        params: router.currentRoute.value.params
      },
      data: {
        nodeId: options.nodeId,
        nodeLabel: options.nodeLabel,
        searchQuery: options.searchQuery,
        highlightNodes: options.highlightNodes
      }
    })

    const query: Record<string, any> = {}
    if (options.nodeId) query.node = options.nodeId
    if (options.searchQuery) query.q = options.searchQuery

    router.push({
      name: 'knowledge-graph',
      query
    })
  }

  function navigateToSearch(
    router: ReturnType<typeof useRouter>,
    options: {
      query?: string
      filters?: Record<string, any>
      highlightResult?: string
      fromView?: string
    }
  ) {
    setContext({
      from: {
        name: options.fromView || 'knowledge-graph',
        path: router.currentRoute.value.fullPath,
        query: router.currentRoute.value.query,
        params: router.currentRoute.value.params
      },
      data: {
        query: options.query,
        filters: options.filters,
        highlightResult: options.highlightResult
      }
    })

    const query: Record<string, any> = {}
    if (options.query) query.q = options.query

    router.push({
      name: 'search',
      query
    })
  }

  function navigateToReader(
    router: ReturnType<typeof useRouter>,
    options: {
      documentId: string
      highlight?: string
      position?: { page?: number; offset?: number }
      fromView?: string
    }
  ) {
    setContext({
      from: {
        name: options.fromView || 'search',
        path: router.currentRoute.value.fullPath,
        query: router.currentRoute.value.query,
        params: router.currentRoute.value.params
      },
      data: {
        highlight: options.highlight,
        position: options.position
      }
    })

    router.push({
      name: 'reader',
      params: { id: options.documentId },
      query: options.position ? { page: options.position.page } : {}
    })
  }

  return {
    // State
    context,
    breadcrumbs,
    previousView,
    history,

    // Getters
    canGoBack,
    hasContext,

    // Actions
    setContext,
    clearContext,
    setBreadcrumbs,
    addBreadcrumb,
    popBreadcrumb,
    clearBreadcrumbs,
    setPreviousView,
    goBack,
    navigateToGraph,
    navigateToSearch,
    navigateToReader
  }
})
