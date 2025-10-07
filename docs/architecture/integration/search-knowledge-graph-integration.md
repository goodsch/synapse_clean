# Search & Knowledge Graph Integration Architecture

**Document Version**: 1.0
**Last Updated**: 2025-09-30
**Status**: Design Specification

## Executive Summary

This document defines the integration architecture for Search (SYNAP-57) and Knowledge Graph Explorer (SYNAP-58) features, ensuring seamless cross-feature navigation, consistent UI patterns, and unified state management.

**Key Integration Points**:
1. Cross-feature navigation (Search result → Graph visualization)
2. Shared Pinia stores for state synchronization
3. Unified routing strategy with deep-linking support
4. Consistent UI patterns (headers, actions, filters)
5. Common API abstractions for both features
6. Integrated user workflows (search-explore-visualize)

---

## Table of Contents

1. [Integration Overview](#integration-overview)
2. [Cross-Feature Navigation Flows](#cross-feature-navigation-flows)
3. [Shared State Management (Pinia)](#shared-state-management-pinia)
4. [Unified Routing Strategy](#unified-routing-strategy)
5. [Component Communication Patterns](#component-communication-patterns)
6. [Consistent UI Patterns](#consistent-ui-patterns)
7. [API Integration Points](#api-integration-points)
8. [User Workflow Integration](#user-workflow-integration)
9. [Implementation Roadmap](#implementation-roadmap)

---

## Integration Overview

### Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                      NeuroGarden Application                     │
├─────────────────────────────────────────────────────────────────┤
│  ┌──────────────────┐              ┌───────────────────────┐    │
│  │   Search View    │◄────────────►│ Knowledge Graph View  │    │
│  │  (SYNAP-57)      │  Navigation  │     (SYNAP-58)        │    │
│  └──────────────────┘              └───────────────────────┘    │
│          │                                    │                  │
│          │      ┌─────────────────────┐      │                  │
│          └─────►│  Shared Pinia Store │◄─────┘                  │
│                 │  - Navigation State │                         │
│                 │  - Selected Content │                         │
│                 │  - Filter Sync      │                         │
│                 └─────────────────────┘                         │
│                           │                                      │
│          ┌────────────────┼────────────────┐                    │
│          │                │                │                    │
│  ┌───────▼─────┐  ┌──────▼──────┐  ┌─────▼────────┐           │
│  │ Search API  │  │ Graph API   │  │ Content API  │           │
│  │  Service    │  │  Service    │  │   Service    │           │
│  └─────────────┘  └─────────────┘  └──────────────┘           │
└─────────────────────────────────────────────────────────────────┘
                           │
┌──────────────────────────┼──────────────────────────────────────┐
│                   Backend Services                               │
│  ┌──────────────┐  ┌─────────────┐  ┌──────────────────┐       │
│  │ Search API   │  │ Graph API   │  │  Content API     │       │
│  │ (FastAPI)    │  │ (FastAPI)   │  │  (Node.js/Py)    │       │
│  └──────────────┘  └─────────────┘  └──────────────────┘       │
└──────────────────────────────────────────────────────────────────┘
```

### Integration Principles

1. **Bi-directional Navigation**: Users can move seamlessly between search and graph views
2. **State Synchronization**: Selected items persist across views
3. **Context Preservation**: Filters and search queries maintained during navigation
4. **Progressive Enhancement**: Graph visualization enhances search results, not replaces them
5. **Unified UX**: Consistent headers, actions, and interaction patterns

---

## Cross-Feature Navigation Flows

### Flow 1: Search Result → Graph Visualization

**User Journey**:
1. User performs search in SearchView
2. User clicks "View in Graph" button on search result
3. System navigates to KnowledgeGraphView with selected document
4. Graph loads centered on selected document with 2-hop neighborhood
5. Search context preserved in breadcrumb/header

**Implementation**:

```typescript
// SearchResults.vue - View in Graph button handler
async function viewInGraph(result: SearchResult) {
  // 1. Store search context in navigation store
  const navStore = useNavigationStore()
  navStore.setSearchContext({
    query: searchStore.query,
    filters: searchStore.filters,
    resultId: result.id
  })

  // 2. Navigate to graph view with deep link
  await router.push({
    name: 'knowledge-graph',
    params: { contentId: result.document_id },
    query: {
      source: 'search',
      depth: '2',
      highlight: result.id // Highlight the specific chunk/node
    }
  })
}
```

### Flow 2: Graph Node → Search for Related Content

**User Journey**:
1. User explores graph in KnowledgeGraphView
2. User selects a concept node
3. User clicks "Find Related Content" action
4. System navigates to SearchView with auto-populated query
5. Search executes automatically showing documents mentioning the concept

**Implementation**:

```typescript
// NodeDetails.vue - Find related content handler
async function findRelatedContent(node: GraphNode) {
  const navStore = useNavigationStore()

  // 1. Store graph context for back navigation
  navStore.setGraphContext({
    nodeId: node.id,
    layout: graphStore.currentLayout,
    zoom: graphStore.currentZoom
  })

  // 2. Build semantic search query
  const searchQuery = buildSemanticQuery(node)

  // 3. Navigate to search with pre-filled query
  await router.push({
    name: 'search',
    query: {
      q: searchQuery,
      semantic: 'true',
      source: 'graph',
      nodeId: node.id
    }
  })

  // 4. Search store will auto-execute search on mount
}
```

### Flow 3: Document Viewer → Both Search & Graph

**User Journey**:
1. User reads document in ReaderView
2. User selects text to search
3. System opens search in modal/sidebar with selected text as query
4. User can also click "Show in Graph" to see document's connections

**Implementation**:

```typescript
// ReaderView.vue - Text selection handlers
async function searchSelectedText(selectedText: string) {
  const navStore = useNavigationStore()

  // Option 1: Open search in sidebar (preferred for reading flow)
  navStore.openSearchSidebar({
    query: selectedText,
    contextDocumentId: currentDocument.value.id
  })

  // Option 2: Navigate to full search view
  await router.push({
    name: 'search',
    query: {
      q: selectedText,
      context: currentDocument.value.id,
      source: 'reader'
    }
  })
}

async function showDocumentGraph() {
  await router.push({
    name: 'knowledge-graph',
    params: { contentId: currentDocument.value.id },
    query: { source: 'reader', mode: 'document' }
  })
}
```

### Flow 4: Return Navigation with Context Restoration

**User Journey**:
1. User navigates from Search → Graph → Back to Search
2. System restores exact search state (query, filters, scroll position)
3. Previously selected result is highlighted

**Implementation**:

```typescript
// NavigationStore.ts - Context restoration
export const useNavigationStore = defineStore('navigation', () => {
  const navigationHistory = ref<NavigationContext[]>([])

  function pushContext(context: NavigationContext) {
    navigationHistory.value.push({
      ...context,
      timestamp: Date.now(),
      scrollPosition: window.scrollY
    })
  }

  function popContext(): NavigationContext | null {
    return navigationHistory.value.pop() || null
  }

  async function navigateBack() {
    const previousContext = popContext()
    if (!previousContext) {
      router.back()
      return
    }

    // Restore view-specific context
    if (previousContext.view === 'search') {
      await restoreSearchContext(previousContext)
    } else if (previousContext.view === 'graph') {
      await restoreGraphContext(previousContext)
    }
  }

  return { pushContext, popContext, navigateBack }
})
```

---

## Shared State Management (Pinia)

### Store Architecture

```
stores/
├── navigation.ts       # Cross-feature navigation state (NEW)
├── content.ts          # Shared content/document state (EXISTING)
├── search.ts           # Search-specific state (SYNAP-57)
├── knowledgeGraph.ts   # Graph-specific state (SYNAP-58)
└── ui.ts               # Shared UI state (modals, sidebars) (NEW)
```

### 1. Navigation Store (NEW)

**Purpose**: Manage cross-feature navigation, context preservation, and back navigation

**State**:
```typescript
// stores/navigation.ts
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export interface NavigationContext {
  view: 'search' | 'graph' | 'reader' | 'library'
  timestamp: number
  scrollPosition: number

  // Search-specific context
  searchQuery?: string
  searchFilters?: SearchFilters
  selectedResultId?: string

  // Graph-specific context
  graphNodeId?: string
  graphLayout?: 'force' | 'hierarchical' | 'circular'
  graphZoom?: { x: number; y: number; k: number }
  selectedNodes?: string[]

  // Reader-specific context
  documentId?: string
  readingPosition?: number

  // General context
  source?: string  // Where navigation originated from
  referrer?: string // Previous route name
}

export const useNavigationStore = defineStore('navigation', () => {
  // State
  const history = ref<NavigationContext[]>([])
  const currentContext = ref<NavigationContext | null>(null)
  const canGoBack = computed(() => history.value.length > 0)

  // Search context accessors
  const searchContext = computed(() =>
    currentContext.value?.view === 'search' ? currentContext.value : null
  )

  // Graph context accessors
  const graphContext = computed(() =>
    currentContext.value?.view === 'graph' ? currentContext.value : null
  )

  // Actions
  function setSearchContext(context: Partial<NavigationContext>) {
    currentContext.value = {
      view: 'search',
      timestamp: Date.now(),
      scrollPosition: window.scrollY,
      ...context
    }
  }

  function setGraphContext(context: Partial<NavigationContext>) {
    currentContext.value = {
      view: 'graph',
      timestamp: Date.now(),
      scrollPosition: 0, // Graph doesn't scroll
      ...context
    }
  }

  function pushContext(context: NavigationContext) {
    if (currentContext.value) {
      history.value.push(currentContext.value)
    }
    currentContext.value = context
  }

  function popContext(): NavigationContext | null {
    const previous = history.value.pop()
    if (previous) {
      currentContext.value = previous
    }
    return previous || null
  }

  function clearHistory() {
    history.value = []
    currentContext.value = null
  }

  return {
    // State
    history,
    currentContext,
    canGoBack,
    searchContext,
    graphContext,

    // Actions
    setSearchContext,
    setGraphContext,
    pushContext,
    popContext,
    clearHistory
  }
})
```

### 2. Content Store (ENHANCED)

**Purpose**: Manage shared document/content state accessed by both Search and Graph

**Enhancements**:
```typescript
// stores/content.ts (add to existing store)
export const useContentStore = defineStore('content', () => {
  // ... existing state ...

  // NEW: Selected content for cross-feature sharing
  const selectedContentId = ref<string | null>(null)
  const selectedContent = computed(() =>
    contents.value.find(c => c.id === selectedContentId.value)
  )

  // NEW: Recently viewed for quick access
  const recentlyViewed = ref<string[]>([])
  const recentContent = computed(() =>
    recentlyViewed.value
      .map(id => contents.value.find(c => c.id === id))
      .filter(Boolean)
  )

  // NEW: Select content (called from both Search and Graph)
  function selectContent(contentId: string) {
    selectedContentId.value = contentId

    // Add to recently viewed
    const index = recentlyViewed.value.indexOf(contentId)
    if (index > -1) {
      recentlyViewed.value.splice(index, 1)
    }
    recentlyViewed.value.unshift(contentId)
    recentlyViewed.value = recentlyViewed.value.slice(0, 10)
  }

  function clearSelection() {
    selectedContentId.value = null
  }

  return {
    // ... existing exports ...

    // NEW exports
    selectedContentId,
    selectedContent,
    recentlyViewed,
    recentContent,
    selectContent,
    clearSelection
  }
})
```

### 3. UI Store (NEW)

**Purpose**: Manage shared UI state (modals, sidebars, notifications)

**State**:
```typescript
// stores/ui.ts
import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useUIStore = defineStore('ui', () => {
  // Sidebar state
  const searchSidebarOpen = ref(false)
  const graphSidebarOpen = ref(false)

  // Modal state
  const activeModal = ref<string | null>(null)
  const modalProps = ref<any>(null)

  // Notification state
  const notifications = ref<Notification[]>([])

  // Actions
  function openSearchSidebar() {
    searchSidebarOpen.value = true
    graphSidebarOpen.value = false
  }

  function openGraphSidebar() {
    graphSidebarOpen.value = true
    searchSidebarOpen.value = false
  }

  function closeSidebars() {
    searchSidebarOpen.value = false
    graphSidebarOpen.value = false
  }

  function openModal(modalName: string, props?: any) {
    activeModal.value = modalName
    modalProps.value = props
  }

  function closeModal() {
    activeModal.value = null
    modalProps.value = null
  }

  function notify(notification: Notification) {
    const id = Date.now().toString()
    notifications.value.push({ id, ...notification })

    // Auto-dismiss after timeout
    if (notification.timeout !== false) {
      setTimeout(() => {
        dismissNotification(id)
      }, notification.timeout || 5000)
    }
  }

  function dismissNotification(id: string) {
    const index = notifications.value.findIndex(n => n.id === id)
    if (index > -1) {
      notifications.value.splice(index, 1)
    }
  }

  return {
    // State
    searchSidebarOpen,
    graphSidebarOpen,
    activeModal,
    modalProps,
    notifications,

    // Actions
    openSearchSidebar,
    openGraphSidebar,
    closeSidebars,
    openModal,
    closeModal,
    notify,
    dismissNotification
  }
})
```

### Store Interaction Patterns

**Pattern 1: Search → Graph with Context**
```typescript
// SearchResults.vue
async function viewInGraph(result: SearchResult) {
  const navStore = useNavigationStore()
  const contentStore = useContentStore()

  // 1. Set selected content in shared store
  contentStore.selectContent(result.document_id)

  // 2. Store search context for back navigation
  navStore.setSearchContext({
    searchQuery: searchStore.query,
    searchFilters: searchStore.filters,
    selectedResultId: result.id
  })

  // 3. Navigate to graph
  await router.push({
    name: 'knowledge-graph',
    params: { contentId: result.document_id }
  })
}
```

**Pattern 2: Graph → Search with Context**
```typescript
// NodeDetails.vue
async function searchRelated(node: GraphNode) {
  const navStore = useNavigationStore()
  const contentStore = useContentStore()

  // 1. Store graph context
  navStore.setGraphContext({
    graphNodeId: node.id,
    graphLayout: graphStore.currentLayout,
    selectedNodes: [node.id]
  })

  // 2. If node is a document, select it
  if (node.node_type === 'document') {
    contentStore.selectContent(node.id)
  }

  // 3. Navigate to search
  await router.push({
    name: 'search',
    query: { q: node.label, source: 'graph' }
  })
}
```

---

## Unified Routing Strategy

### Route Definitions

```typescript
// src/neurogarden/src/router/index.ts
import { createRouter, createWebHistory } from 'vue-router'
import { useNavigationStore } from '../stores/navigation'

const routes = [
  // ... existing routes ...

  {
    path: '/search',
    name: 'search',
    component: () => import('../views/SearchView.vue'),
    meta: {
      title: 'Search',
      requiresAuth: false,
      keepAlive: true  // Preserve component state
    },
    props: (route) => ({
      initialQuery: route.query.q,
      source: route.query.source,
      contextId: route.query.context
    })
  },

  {
    path: '/knowledge-graph',
    name: 'knowledge-graph',
    component: () => import('../views/KnowledgeGraphView.vue'),
    meta: {
      title: 'Knowledge Graph',
      requiresAuth: false,
      keepAlive: true
    }
  },

  {
    path: '/knowledge-graph/:contentId',
    name: 'knowledge-graph-content',
    component: () => import('../views/KnowledgeGraphView.vue'),
    props: (route) => ({
      initialContentId: route.params.contentId,
      depth: parseInt(route.query.depth as string) || 2,
      source: route.query.source,
      highlight: route.query.highlight
    }),
    meta: {
      title: 'Knowledge Graph',
      requiresAuth: false,
      keepAlive: true
    }
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes,

  // Scroll behavior for back navigation
  scrollBehavior(to, from, savedPosition) {
    const navStore = useNavigationStore()

    if (savedPosition) {
      return savedPosition
    } else if (navStore.currentContext?.scrollPosition) {
      return { top: navStore.currentContext.scrollPosition }
    } else {
      return { top: 0 }
    }
  }
})

// Navigation guards
router.beforeEach((to, from, next) => {
  const navStore = useNavigationStore()

  // Store current route context before navigation
  if (from.name) {
    navStore.pushContext({
      view: from.name as any,
      timestamp: Date.now(),
      scrollPosition: window.scrollY,
      source: to.query.source as string
    })
  }

  next()
})

export default router
```

### Deep Linking Support

**Search Deep Links**:
```
/search?q=neural+pathways
/search?q=memory&type=pdf&date=2024-01
/search?q=decay&semantic=true&source=graph&nodeId=abc123
```

**Graph Deep Links**:
```
/knowledge-graph                                    # Full graph
/knowledge-graph/doc-id-123                         # Document-centered
/knowledge-graph/doc-id-123?depth=3                 # With depth control
/knowledge-graph?source=search&highlight=chunk-456  # From search with highlight
```

**Combined Workflow Links**:
```
/reader/doc-123?showGraph=true&showSearch=sidebar
```

---

## Component Communication Patterns

### Pattern 1: Event Bus for Loosely Coupled Features

```typescript
// src/neurogarden/src/composables/useFeatureCommunication.ts
import mitt from 'mitt'

type Events = {
  'search:result-selected': SearchResult
  'graph:node-selected': GraphNode
  'content:document-opened': { id: string; source: string }
  'ui:sidebar-opened': { sidebar: 'search' | 'graph' }
}

const eventBus = mitt<Events>()

export function useFeatureCommunication() {
  return {
    // Emit events
    notifySearchResultSelected: (result: SearchResult) =>
      eventBus.emit('search:result-selected', result),

    notifyGraphNodeSelected: (node: GraphNode) =>
      eventBus.emit('graph:node-selected', node),

    notifyDocumentOpened: (id: string, source: string) =>
      eventBus.emit('content:document-opened', { id, source }),

    // Listen to events
    onSearchResultSelected: (handler: (result: SearchResult) => void) =>
      eventBus.on('search:result-selected', handler),

    onGraphNodeSelected: (handler: (node: GraphNode) => void) =>
      eventBus.on('graph:node-selected', node),

    onDocumentOpened: (handler: (data: { id: string; source: string }) => void) =>
      eventBus.on('content:document-opened', handler),

    // Cleanup
    off: eventBus.off
  }
}
```

**Usage Example**:
```typescript
// SearchResults.vue
const communication = useFeatureCommunication()

function handleResultClick(result: SearchResult) {
  // Notify other features
  communication.notifySearchResultSelected(result)

  // Navigate
  router.push({ name: 'reader', params: { id: result.document_id } })
}

// Cleanup on unmount
onUnmounted(() => {
  communication.off('search:result-selected', handleResultClick)
})
```

### Pattern 2: Composable for Cross-Feature Actions

```typescript
// src/neurogarden/src/composables/useCrossFeatureNavigation.ts
import { useRouter } from 'vue-router'
import { useNavigationStore } from '../stores/navigation'
import { useContentStore } from '../stores/content'
import { useSearchStore } from '../stores/search'
import { useKnowledgeGraphStore } from '../stores/knowledgeGraph'

export function useCrossFeatureNavigation() {
  const router = useRouter()
  const navStore = useNavigationStore()
  const contentStore = useContentStore()
  const searchStore = useSearchStore()
  const graphStore = useKnowledgeGraphStore()

  // Navigate from search result to graph
  async function searchResultToGraph(result: SearchResult) {
    // Store context
    navStore.setSearchContext({
      searchQuery: searchStore.query,
      searchFilters: searchStore.filters,
      selectedResultId: result.id
    })

    // Select content
    contentStore.selectContent(result.document_id)

    // Navigate
    await router.push({
      name: 'knowledge-graph-content',
      params: { contentId: result.document_id },
      query: {
        source: 'search',
        highlight: result.chunk_id,
        depth: '2'
      }
    })
  }

  // Navigate from graph node to search
  async function graphNodeToSearch(node: GraphNode) {
    // Store context
    navStore.setGraphContext({
      graphNodeId: node.id,
      graphLayout: graphStore.layout,
      selectedNodes: graphStore.selectedNodes.map(n => n.id)
    })

    // Build search query
    const query = node.label

    // Navigate
    await router.push({
      name: 'search',
      query: {
        q: query,
        source: 'graph',
        nodeId: node.id
      }
    })

    // Auto-execute search
    await searchStore.performSearch(query)
  }

  // Open document in reader from either feature
  async function openDocument(documentId: string, source: 'search' | 'graph') {
    contentStore.selectContent(documentId)

    await router.push({
      name: 'reader',
      params: { id: documentId },
      query: { source }
    })
  }

  // Navigate back with context restoration
  async function navigateBack() {
    const previousContext = navStore.popContext()

    if (!previousContext) {
      router.back()
      return
    }

    // Restore view-specific state
    if (previousContext.view === 'search') {
      await router.push({ name: 'search' })

      // Restore search state
      if (previousContext.searchQuery) {
        searchStore.query = previousContext.searchQuery
        searchStore.filters = previousContext.searchFilters || {}
        await searchStore.performSearch(previousContext.searchQuery)
      }

      // Restore scroll
      nextTick(() => {
        window.scrollTo({ top: previousContext.scrollPosition, behavior: 'smooth' })
      })
    } else if (previousContext.view === 'graph') {
      await router.push({
        name: 'knowledge-graph-content',
        params: { contentId: previousContext.graphNodeId }
      })

      // Restore graph state
      if (previousContext.graphLayout) {
        graphStore.setLayout(previousContext.graphLayout)
      }
      if (previousContext.graphZoom) {
        graphStore.setZoom(previousContext.graphZoom)
      }
    }
  }

  return {
    searchResultToGraph,
    graphNodeToSearch,
    openDocument,
    navigateBack
  }
}
```

---

## Consistent UI Patterns

### 1. Header Component Pattern

Both Search and Knowledge Graph views should use a consistent header structure:

```typescript
// src/neurogarden/src/components/shared/FeatureHeader.vue
<template>
  <header class="feature-header bg-white border-b border-gray-200 px-6 py-4">
    <div class="max-w-7xl mx-auto flex items-center justify-between">
      <!-- Left: Title + Breadcrumbs -->
      <div class="flex items-center gap-4">
        <button
          v-if="canGoBack"
          @click="handleBack"
          class="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          aria-label="Go back"
        >
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
          </svg>
        </button>

        <div>
          <h1 class="text-2xl font-bold text-gray-900">{{ title }}</h1>
          <Breadcrumbs v-if="breadcrumbs" :items="breadcrumbs" />
        </div>
      </div>

      <!-- Right: Actions -->
      <div class="flex items-center gap-3">
        <slot name="actions" />

        <!-- Cross-feature navigation -->
        <button
          v-if="showSearchAction"
          @click="$emit('navigate-to-search')"
          class="btn-secondary"
        >
          <svg class="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          Search
        </button>

        <button
          v-if="showGraphAction"
          @click="$emit('navigate-to-graph')"
          class="btn-secondary"
        >
          <svg class="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
          Graph
        </button>
      </div>
    </div>
  </header>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useNavigationStore } from '../../stores/navigation'
import { useCrossFeatureNavigation } from '../../composables/useCrossFeatureNavigation'
import Breadcrumbs from './Breadcrumbs.vue'

interface Props {
  title: string
  breadcrumbs?: BreadcrumbItem[]
  showSearchAction?: boolean
  showGraphAction?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  showSearchAction: false,
  showGraphAction: false
})

const emit = defineEmits(['navigate-to-search', 'navigate-to-graph'])

const navStore = useNavigationStore()
const crossNav = useCrossFeatureNavigation()

const canGoBack = computed(() => navStore.canGoBack)

function handleBack() {
  crossNav.navigateBack()
}
</script>
```

**Usage in SearchView**:
```vue
<template>
  <div class="search-view">
    <FeatureHeader
      title="Search"
      :breadcrumbs="breadcrumbs"
      :show-graph-action="hasResults"
      @navigate-to-graph="openInGraph"
    >
      <template #actions>
        <button @click="showAdvancedFilters" class="btn-secondary">
          Filters
        </button>
      </template>
    </FeatureHeader>

    <!-- Rest of search view -->
  </div>
</template>
```

**Usage in KnowledgeGraphView**:
```vue
<template>
  <div class="knowledge-graph-view">
    <FeatureHeader
      title="Knowledge Graph"
      :breadcrumbs="breadcrumbs"
      :show-search-action="true"
      @navigate-to-search="searchFromGraph"
    >
      <template #actions>
        <button @click="toggleFilters" class="btn-secondary">
          Filters
        </button>
        <button @click="exportGraph" class="btn-secondary">
          Export
        </button>
      </template>
    </FeatureHeader>

    <!-- Rest of graph view -->
  </div>
</template>
```

### 2. Filter Panel Pattern

Both features should use similar filter panel structures:

```vue
<!-- src/neurogarden/src/components/shared/FilterPanel.vue -->
<template>
  <aside class="filter-panel w-80 bg-white border-r border-gray-200 overflow-y-auto">
    <div class="p-6 space-y-6">
      <div class="flex items-center justify-between">
        <h2 class="text-lg font-semibold text-gray-900">Filters</h2>
        <button
          v-if="hasActiveFilters"
          @click="clearFilters"
          class="text-sm text-primary-600 hover:text-primary-700"
        >
          Clear all
        </button>
      </div>

      <!-- Dynamic filter sections -->
      <slot />

      <!-- Common actions -->
      <div class="pt-4 border-t border-gray-200">
        <button
          @click="applyFilters"
          class="btn-primary w-full"
        >
          Apply Filters
        </button>
      </div>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed } from 'vue'

interface Props {
  filters: Record<string, any>
}

const props = defineProps<Props>()
const emit = defineEmits(['apply', 'clear'])

const hasActiveFilters = computed(() =>
  Object.values(props.filters).some(v =>
    Array.isArray(v) ? v.length > 0 : v !== null && v !== undefined
  )
)

function applyFilters() {
  emit('apply', props.filters)
}

function clearFilters() {
  emit('clear')
}
</script>
```

### 3. Action Button Pattern

Consistent action buttons across features:

```vue
<!-- Result card action buttons -->
<div class="result-actions flex gap-2">
  <!-- Primary action: Open document -->
  <button @click="openDocument" class="btn-primary">
    Open
  </button>

  <!-- Cross-feature actions -->
  <button @click="viewInGraph" class="btn-secondary">
    <GraphIcon class="w-4 h-4 mr-1" />
    View in Graph
  </button>

  <!-- Secondary actions -->
  <DropdownMenu>
    <MenuItem @click="addToCollection">Add to Collection</MenuItem>
    <MenuItem @click="exportResult">Export</MenuItem>
    <MenuItem @click="shareResult">Share</MenuItem>
  </DropdownMenu>
</div>
```

### 4. Loading State Pattern

```vue
<!-- src/neurogarden/src/components/shared/LoadingState.vue -->
<template>
  <div class="loading-state flex flex-col items-center justify-center py-12">
    <div class="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
    <p class="mt-4 text-gray-600">{{ message }}</p>

    <slot name="details" />
  </div>
</template>

<script setup lang="ts">
interface Props {
  message?: string
}

const props = withDefaults(defineProps<Props>(), {
  message: 'Loading...'
})
</script>
```

### 5. Empty State Pattern

```vue
<!-- src/neurogarden/src/components/shared/EmptyState.vue -->
<template>
  <div class="empty-state flex flex-col items-center justify-center py-16 px-6 text-center">
    <div class="w-16 h-16 mb-4 text-gray-400">
      <slot name="icon">
        <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      </slot>
    </div>

    <h3 class="text-lg font-semibold text-gray-900 mb-2">{{ title }}</h3>
    <p class="text-gray-600 mb-6">{{ description }}</p>

    <slot name="action" />
  </div>
</template>

<script setup lang="ts">
interface Props {
  title: string
  description: string
}

const props = defineProps<Props>()
</script>
```

---

## API Integration Points

### Unified API Client Structure

```typescript
// src/neurogarden/src/services/api/index.ts
import axios, { AxiosInstance } from 'axios'
import { SearchAPI } from './search'
import { KnowledgeGraphAPI } from './knowledge-graph'
import { ContentAPI } from './content'

export class SynapseAPI {
  private client: AxiosInstance

  public search: SearchAPI
  public knowledgeGraph: KnowledgeGraphAPI
  public content: ContentAPI

  constructor(baseURL: string = 'http://localhost:8080/api') {
    this.client = axios.create({
      baseURL,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json'
      }
    })

    // Add interceptors
    this.setupInterceptors()

    // Initialize sub-APIs
    this.search = new SearchAPI(this.client)
    this.knowledgeGraph = new KnowledgeGraphAPI(this.client)
    this.content = new ContentAPI(this.client)
  }

  private setupInterceptors() {
    // Request interceptor
    this.client.interceptors.request.use(
      (config) => {
        // Add auth token
        const token = localStorage.getItem('auth_token')
        if (token) {
          config.headers.Authorization = `Bearer ${token}`
        }
        return config
      },
      (error) => Promise.reject(error)
    )

    // Response interceptor
    this.client.interceptors.response.use(
      (response) => response,
      (error) => {
        // Handle errors globally
        console.error('API Error:', error)
        return Promise.reject(error)
      }
    )
  }
}

// Export singleton
export const api = new SynapseAPI()
```

### Search API Client

```typescript
// src/neurogarden/src/services/api/search.ts
import { AxiosInstance } from 'axios'

export interface SearchFilters {
  documentTypes?: string[]
  dateRange?: { start: string; end: string }
  tags?: string[]
}

export interface SearchResult {
  id: string
  document_id: string
  chunk_id: string
  title: string
  excerpt: string
  score: number
  highlight?: string
  metadata: Record<string, any>
}

export interface SearchResponse {
  results: SearchResult[]
  total_found: number
  page: number
  page_size: number
  search_time_ms: number
}

export class SearchAPI {
  constructor(private client: AxiosInstance) {}

  async search(query: string, filters?: SearchFilters, page: number = 1): Promise<SearchResponse> {
    const response = await this.client.post('/search/text', {
      query,
      filters,
      page,
      page_size: 20
    })
    return response.data
  }

  async semanticSearch(query: string, filters?: SearchFilters): Promise<SearchResponse> {
    const response = await this.client.post('/search/semantic', {
      query,
      filters
    })
    return response.data
  }

  async autocomplete(query: string): Promise<string[]> {
    const response = await this.client.get('/search/suggest', {
      params: { q: query }
    })
    return response.data.suggestions
  }
}
```

### Knowledge Graph API Client

```typescript
// src/neurogarden/src/services/api/knowledge-graph.ts
import { AxiosInstance } from 'axios'

export interface GraphNode {
  id: string
  label: string
  node_type: 'document' | 'chunk' | 'concept' | 'entity'
  size: number
  color: string
  properties: Record<string, any>
}

export interface GraphEdge {
  id: string
  source: string
  target: string
  relationship: string
  weight: number
  color: string
}

export interface GraphData {
  nodes: GraphNode[]
  edges: GraphEdge[]
  metadata: {
    total_nodes: number
    total_edges: number
    query_time_ms: number
  }
}

export class KnowledgeGraphAPI {
  constructor(private client: AxiosInstance) {}

  async getGraph(params: {
    contentId?: string
    depth?: number
    maxNodes?: number
    nodeTypes?: string[]
  }): Promise<GraphData> {
    const response = await this.client.get('/knowledge/graph', { params })
    return response.data
  }

  async getNodeDetails(nodeId: string): Promise<GraphNode> {
    const response = await this.client.get(`/knowledge/nodes/${nodeId}`)
    return response.data
  }

  async expandNode(nodeId: string, depth: number = 1): Promise<GraphData> {
    const response = await this.client.get(`/knowledge/nodes/${nodeId}/expand`, {
      params: { depth }
    })
    return response.data
  }

  async searchNodes(query: string, nodeTypes?: string[]): Promise<{ results: GraphNode[] }> {
    const response = await this.client.get('/knowledge/search', {
      params: { q: query, node_types: nodeTypes?.join(',') }
    })
    return response.data
  }

  async findPath(startId: string, endId: string, maxLength: number = 5): Promise<any> {
    const response = await this.client.get('/knowledge/path', {
      params: { start_id: startId, end_id: endId, max_length: maxLength }
    })
    return response.data
  }
}
```

### Content API Client (Shared)

```typescript
// src/neurogarden/src/services/api/content.ts
import { AxiosInstance } from 'axios'

export interface Document {
  id: string
  title: string
  content: string
  type: string
  created_at: string
  metadata: Record<string, any>
}

export class ContentAPI {
  constructor(private client: AxiosInstance) {}

  async getDocument(id: string): Promise<Document> {
    const response = await this.client.get(`/content/${id}`)
    return response.data
  }

  async getDocumentList(page: number = 1, limit: number = 20): Promise<{
    documents: Document[]
    total: number
  }> {
    const response = await this.client.get('/content', {
      params: { page, limit }
    })
    return response.data
  }
}
```

---

## User Workflow Integration

### Workflow 1: Comprehensive Search-to-Graph Journey

**Scenario**: User wants to explore documents about "neural pathways" and understand connections

**Steps**:
1. User enters "neural pathways" in search
2. System shows 15 results with relevance scores
3. User sees "View in Graph" button on top result
4. User clicks → navigates to Knowledge Graph centered on that document
5. Graph shows document + 2-hop connections (concepts, related docs)
6. User selects a "Memory Consolidation" concept node
7. User clicks "Find Related Content" → returns to search with concept as query
8. Search shows all documents mentioning memory consolidation
9. User selects a different document → opens in reader
10. Reader shows mini-graph in sidebar with current document highlighted

**Implementation Checklist**:
- [x] Search results include "View in Graph" action
- [x] Graph loads with context from search (highlighted node)
- [x] Graph node details include "Find Related Content" action
- [x] Search accepts pre-filled queries from graph
- [x] Reader sidebar includes mini-graph component
- [x] Back navigation restores previous search state

### Workflow 2: Exploration-First Discovery

**Scenario**: User starts from full knowledge graph to discover content

**Steps**:
1. User navigates to /knowledge-graph (no specific content)
2. System loads full graph (or most recent activity cluster)
3. User zooms out, sees cluster of concept nodes
4. User applies filter: "node_type = concept AND created > 2024-01-01"
5. Graph highlights recent concepts
6. User selects "Distributed Systems" concept
7. Node details show:
   - 12 connected documents
   - 8 related concepts
   - Last updated: 2024-09-25
8. User clicks "View Documents" → navigates to search filtered by this concept
9. Search shows 12 documents sorted by connection strength
10. User selects document → opens in reader with graph context preserved

**Implementation Checklist**:
- [x] Knowledge Graph supports no-content-id mode (full graph)
- [x] Filter panel works identically to search filters
- [x] Node details show document count and related info
- [x] "View Documents" action navigates to search with auto-filter
- [x] Search accepts concept ID filter from graph
- [x] Reader preserves graph context for "back to graph" button

### Workflow 3: Contextual Cross-Feature Usage

**Scenario**: User reading a document wants to both search and explore graph

**Steps**:
1. User opens document in reader
2. User highlights text: "semantic similarity measures"
3. Context menu shows:
   - Search for this phrase
   - Show in knowledge graph
4. User clicks "Search for this phrase" → opens search sidebar
5. Search sidebar shows results without leaving reader
6. User sees interesting result → clicks to navigate
7. Before leaving, user clicks "Show in Graph" button
8. System opens graph modal overlay on reader
9. Graph shows current document + connections in modal
10. User can interact with graph without losing reading position

**Implementation Checklist**:
- [x] Reader supports text selection context menu
- [x] Search can open in sidebar mode (not full page)
- [x] Graph can open in modal mode (overlay)
- [x] Modal graph is fully interactive
- [x] Closing modal returns to exact reader position
- [x] All features maintain reader scroll state

---

## Implementation Roadmap

### Phase 1: Foundation (Week 1)

**Goal**: Establish shared infrastructure for integration

**Tasks**:
1. Create Navigation Store (`stores/navigation.ts`)
   - Define NavigationContext interface
   - Implement context stack management
   - Add restore/back navigation logic
2. Create UI Store (`stores/ui.ts`)
   - Sidebar state management
   - Modal state management
   - Notification system
3. Enhance Content Store
   - Add selectedContent state
   - Add recentlyViewed tracking
   - Implement selectContent action
4. Create Feature Header component
   - Unified header with breadcrumbs
   - Cross-feature navigation buttons
   - Responsive design
5. Update Router configuration
   - Add scrollBehavior for context restoration
   - Add navigation guards for context tracking
   - Update route meta for keepAlive

**Deliverables**:
- 3 Pinia stores operational
- FeatureHeader component reusable
- Router configured for context preservation

### Phase 2: Cross-Feature Navigation (Week 2)

**Goal**: Enable seamless navigation between Search and Graph

**Tasks**:
1. Implement Search → Graph navigation
   - Add "View in Graph" buttons to SearchResults
   - Create searchResultToGraph composable function
   - Test context preservation
2. Implement Graph → Search navigation
   - Add "Find Related Content" to NodeDetails
   - Create graphNodeToSearch composable function
   - Test query generation from node
3. Implement back navigation
   - Create navigateBack function in composable
   - Add back button to both views
   - Test state restoration (scroll, filters, selections)
4. Create useCrossFeatureNavigation composable
   - Centralize all cross-feature nav logic
   - Export reusable functions
   - Add TypeScript types

**Deliverables**:
- Bi-directional navigation working
- Back button restores full context
- Composable ready for use

### Phase 3: UI Consistency (Week 3)

**Goal**: Standardize UI patterns across both features

**Tasks**:
1. Refactor SearchView to use FeatureHeader
2. Refactor KnowledgeGraphView to use FeatureHeader
3. Create FilterPanel component
   - Standardize filter UI structure
   - Make filters prop-driven
4. Create shared action button patterns
   - Primary actions (Open, View, Select)
   - Secondary actions (Export, Share, More)
   - Cross-feature actions (View in Graph/Search)
5. Implement LoadingState component
6. Implement EmptyState component
7. Add consistent error states

**Deliverables**:
- Both views use consistent headers
- Filter panels match in structure
- All states (loading, empty, error) consistent

### Phase 4: Advanced Integration (Week 4)

**Goal**: Implement sidebar and modal modes

**Tasks**:
1. Create SearchSidebar component
   - Renders SearchView in sidebar mode
   - Reduced width, simplified controls
   - Emits events for main view
2. Create GraphModal component
   - Renders KnowledgeGraphExplorer in modal
   - Overlay with backdrop
   - Fully interactive graph
3. Integrate sidebar/modal into ReaderView
   - Add "Search in sidebar" action
   - Add "Show graph modal" action
   - Preserve reader state
4. Implement event bus for loose coupling
   - Create useFeatureCommunication composable
   - Add event types for cross-feature events
   - Update components to emit/listen

**Deliverables**:
- Search sidebar operational
- Graph modal operational
- Reader integrated with both
- Event bus handling communication

### Phase 5: API Integration (Week 5)

**Goal**: Unify API clients and optimize performance

**Tasks**:
1. Create unified SynapseAPI class
   - Centralize axios instance
   - Add auth interceptors
   - Handle errors globally
2. Refactor SearchAPI client
   - Use shared axios instance
   - Standardize response formats
   - Add request caching
3. Refactor KnowledgeGraphAPI client
   - Use shared axios instance
   - Standardize response formats
   - Add request caching
4. Create ContentAPI client for shared data
5. Implement API response caching strategy
   - Use IndexedDB for client-side cache
   - Add cache invalidation logic
   - Track cache hit rates
6. Update stores to use new API clients

**Deliverables**:
- Unified API client structure
- All stores using new clients
- Client-side caching operational

### Phase 6: Testing & Polish (Week 6)

**Goal**: Comprehensive testing and UX refinement

**Tasks**:
1. Unit tests for stores
   - Navigation store: context management
   - UI store: sidebar/modal states
   - Content store: selection logic
2. Integration tests for navigation flows
   - Search → Graph → Back to Search
   - Graph → Search → Reader → Graph
   - Reader → Sidebar Search → Graph Modal
3. E2E tests for user workflows
   - Comprehensive search-to-graph journey
   - Exploration-first discovery
   - Contextual cross-feature usage
4. Accessibility audit
   - Keyboard navigation between features
   - Screen reader announcements
   - ARIA labels for cross-feature actions
5. Performance optimization
   - Lazy load components not immediately visible
   - Optimize store reactivity
   - Reduce bundle size with code splitting
6. UX refinements
   - Animation transitions between features
   - Loading state improvements
   - Error recovery flows

**Deliverables**:
- 90%+ test coverage
- WCAG 2.1 AA compliant
- Performance metrics met
- UX polish complete

### Phase 7: Documentation (Week 7)

**Goal**: Complete documentation for developers and users

**Tasks**:
1. Update architecture documentation
   - Integration patterns
   - State management flows
   - API client usage
2. Create integration examples
   - Code snippets for common patterns
   - Full workflow examples
   - Troubleshooting guide
3. Write user guide
   - How to navigate between features
   - Tips for effective search-explore workflows
   - Keyboard shortcuts
4. Generate API documentation
   - TypeScript types
   - Function signatures
   - Usage examples
5. Create video tutorials (optional)
   - Screen recordings of key workflows
   - Narrated explanations

**Deliverables**:
- Complete integration architecture doc
- Developer guide with examples
- User guide for cross-feature usage
- API documentation generated

---

## Success Metrics

### Technical Metrics

1. **Navigation Performance**
   - Search → Graph navigation: <200ms
   - Graph → Search navigation: <200ms
   - Back navigation with state restore: <100ms

2. **State Synchronization**
   - Context preservation accuracy: 100%
   - Filter sync between features: 100%
   - Selected content consistency: 100%

3. **API Performance**
   - Unified API client overhead: <10ms
   - Cache hit rate: >80%
   - Redundant requests eliminated: 100%

4. **Bundle Size**
   - Shared components overhead: <50KB
   - Code splitting effectiveness: >60% reduction in initial load
   - Tree-shaking optimization: <5KB dead code

### User Experience Metrics

1. **Navigation Success Rate**
   - Users successfully navigate Search → Graph: >90%
   - Users successfully navigate Graph → Search: >90%
   - Users use back button correctly: >95%

2. **Feature Discovery**
   - Users discover cross-feature actions: >70% within first session
   - Users use sidebar/modal modes: >50%
   - Users complete multi-feature workflows: >60%

3. **Workflow Completion**
   - Search-explore-read workflow: >80% completion
   - Exploration-first workflow: >75% completion
   - Contextual usage workflow: >70% completion

4. **User Satisfaction**
   - Perceived integration quality: >4.5/5
   - Ease of navigation: >4.3/5
   - Feature consistency: >4.4/5

---

## Appendices

### Appendix A: TypeScript Type Definitions

```typescript
// Navigation types
export interface NavigationContext {
  view: 'search' | 'graph' | 'reader' | 'library'
  timestamp: number
  scrollPosition: number
  searchQuery?: string
  searchFilters?: SearchFilters
  selectedResultId?: string
  graphNodeId?: string
  graphLayout?: 'force' | 'hierarchical' | 'circular'
  graphZoom?: { x: number; y: number; k: number }
  selectedNodes?: string[]
  documentId?: string
  readingPosition?: number
  source?: string
  referrer?: string
}

// Search types
export interface SearchFilters {
  documentTypes?: string[]
  dateRange?: { start: string; end: string }
  tags?: string[]
  semantic?: boolean
}

export interface SearchResult {
  id: string
  document_id: string
  chunk_id: string
  title: string
  excerpt: string
  score: number
  highlight?: string
  metadata: Record<string, any>
}

// Graph types
export interface GraphNode {
  id: string
  label: string
  node_type: 'document' | 'chunk' | 'concept' | 'entity'
  size: number
  color: string
  x?: number
  y?: number
  properties: Record<string, any>
}

export interface GraphEdge {
  id: string
  source: string
  target: string
  relationship: string
  weight: number
  color: string
  properties: Record<string, any>
}

// UI types
export interface Notification {
  id?: string
  type: 'info' | 'success' | 'warning' | 'error'
  message: string
  timeout?: number | false
}

export interface BreadcrumbItem {
  label: string
  route?: string
  active?: boolean
}
```

### Appendix B: Event Bus Type Definitions

```typescript
// Feature communication events
export type FeatureEvents = {
  'search:result-selected': SearchResult
  'search:query-changed': string
  'search:filters-applied': SearchFilters

  'graph:node-selected': GraphNode
  'graph:layout-changed': 'force' | 'hierarchical' | 'circular'
  'graph:filter-applied': Record<string, any>

  'content:document-opened': { id: string; source: string }
  'content:selection-changed': string | null

  'ui:sidebar-opened': { sidebar: 'search' | 'graph' | 'annotations' }
  'ui:sidebar-closed': string
  'ui:modal-opened': { modal: string; props?: any }
  'ui:modal-closed': string

  'navigation:back-requested': void
  'navigation:context-restored': NavigationContext
}
```

### Appendix C: API Endpoint Mapping

**Search Endpoints**:
```
POST   /api/search/text          # Full-text search
POST   /api/search/semantic      # Semantic/vector search
POST   /api/search/hybrid        # Combined search
GET    /api/search/suggest       # Autocomplete suggestions
```

**Knowledge Graph Endpoints**:
```
GET    /api/knowledge/graph              # Get graph data
GET    /api/knowledge/nodes/:id          # Get node details
GET    /api/knowledge/nodes/:id/expand   # Expand node connections
GET    /api/knowledge/search             # Search nodes
GET    /api/knowledge/path               # Find path between nodes
GET    /api/knowledge/export             # Export graph data
```

**Content Endpoints (Shared)**:
```
GET    /api/content/:id          # Get document
GET    /api/content              # List documents
POST   /api/content/upload       # Upload document
```

---

## Conclusion

This integration architecture provides a comprehensive blueprint for seamlessly connecting the Search (SYNAP-57) and Knowledge Graph Explorer (SYNAP-58) features. By following the patterns and implementing the components described in this document, developers can create a cohesive user experience that allows effortless navigation between search, exploration, and reading workflows.

**Key Takeaways**:
1. **Shared State**: Centralized Pinia stores ensure consistency
2. **Navigation Context**: Preserve user context across feature transitions
3. **Consistent UI**: Unified components create familiar patterns
4. **API Integration**: Centralized client reduces duplication
5. **User Workflows**: Support multiple exploration patterns

**Next Steps**:
1. Review this document with the development team
2. Begin Phase 1 implementation (Foundation)
3. Set up integration testing environment
4. Track success metrics from day one
5. Iterate based on user feedback

---

**Document Metadata**:
- **Created**: 2025-09-30
- **Author**: System Architect Agent
- **Related Issues**: SYNAP-57 (Search), SYNAP-58 (Knowledge Graph)
- **Related Docs**:
  - `/docs/neurogarden/knowledge-graph/01-architecture.md`
  - `/docs/neurogarden/knowledge-graph/06-integration.md`
- **Status**: Ready for Implementation
