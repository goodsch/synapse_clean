# NeuroGarden Neural UI Integration Architecture

**Version**: 1.0.0
**Date**: 2025-10-01
**Status**: Production Ready

## Table of Contents

1. [Overview](#overview)
2. [Navigation Flow Architecture](#navigation-flow-architecture)
3. [State Management Architecture](#state-management-architecture)
4. [Data Flow Patterns](#data-flow-patterns)
5. [Component Communication Contracts](#component-communication-contracts)
6. [Integration Testing Strategy](#integration-testing-strategy)
7. [Performance Considerations](#performance-considerations)
8. [Implementation Diagrams](#implementation-diagrams)

---

## Overview

### Purpose

NeuroGarden's Neural UI Integration Architecture provides seamless interaction between the reader interface, neural pathway visualization, knowledge graph exploration, and search functionality. This architecture ensures:

- **Unified User Experience**: Consistent navigation and state management across all features
- **Performance**: Optimized data flow with intelligent caching and real-time updates
- **Maintainability**: Clear separation of concerns with well-defined contracts
- **Scalability**: Composable architecture that supports future feature additions

### Core Principles

1. **Single Source of Truth**: Pinia stores maintain authoritative state
2. **Unidirectional Data Flow**: Props down, events up, stores for shared state
3. **Progressive Enhancement**: Features work independently but integrate seamlessly
4. **Real-time Synchronization**: WebSocket integration for live updates
5. **Offline-First**: Local state with optimistic updates and sync

---

## Navigation Flow Architecture

### Unified Navigation Model

```
┌─────────────────────────────────────────────────────────────────┐
│                         Home (/)                                 │
│  - Dashboard overview                                            │
│  - Recent documents                                              │
│  - Quick actions                                                 │
└─────────────────┬───────────────────────────────────────────────┘
                  │
                  ├─────────────────────────────────────────────────┐
                  │                                                 │
        ┌─────────▼──────────┐                          ┌──────────▼─────────┐
        │   Library (/library) │                         │  Search (/search)   │
        │  - Browse documents  │                         │  - Full-text search │
        │  - Grid/List view    │                         │  - Filter results   │
        │  - Upload content    │                         │  - Recent searches  │
        └─────────┬────────────┘                         └──────────┬──────────┘
                  │                                                 │
                  │                                                 │
        ┌─────────▼────────────────────────────────────────────────▼──────────┐
        │              Reader (/reader/:id)                                   │
        │  - Document content view                                            │
        │  - Neural metadata sidebar                                          │
        │  - Pathway connections panel                                        │
        │  - Chat interface                                                   │
        └─────────┬────────────────────────────────────┬────────────┬─────────┘
                  │                                    │            │
         ┌────────▼─────────┐            ┌─────────────▼──────────┐ │
         │ Pathways (sidebar)│            │ Knowledge Graph        │ │
         │  - Neural pathways│            │  (/knowledge-graph)    │ │
         │  - Connections    │            │  - Interactive graph   │ │
         │  - Strength view  │            │  - Node exploration    │ │
         └───────────────────┘            │  - Query builder       │ │
                                          └────────────────────────┘ │
                                                                     │
                                          ┌──────────────────────────▼─────┐
                                          │  Search Results (contextual)    │
                                          │  - In-reader search             │
                                          │  - Related documents            │
                                          └─────────────────────────────────┘
```

### Navigation State Management

**Store**: `src/neurogarden/src/stores/navigation.ts`

```typescript
interface NavigationState {
  currentRoute: RouteLocation
  navigationHistory: RouteLocation[]
  breadcrumbs: BreadcrumbItem[]
  backStack: string[]
  forwardStack: string[]
  featureContext: {
    reader: { documentId: string | null; position: number }
    search: { query: string; filters: SearchFilters }
    knowledgeGraph: { focusNodeId: string | null; depth: number }
    pathways: { selectedPathwayId: string | null }
  }
}
```

### Route Configuration

```typescript
const routes = [
  {
    path: '/',
    name: 'home',
    component: HomeView,
    meta: { title: 'NeuroGarden' }
  },
  {
    path: '/library',
    name: 'library',
    component: LibraryView,
    meta: { title: 'Library', requiresAuth: false }
  },
  {
    path: '/reader/:id',
    name: 'reader',
    component: ReaderView,
    meta: { title: 'Reader', showInHistory: true },
    props: true,
    children: [
      {
        path: 'pathways',
        name: 'reader-pathways',
        component: PathwayPanel,
        meta: { sidebar: true }
      }
    ]
  },
  {
    path: '/search',
    name: 'search',
    component: SearchView,
    meta: { title: 'Search', keepAlive: true },
    props: route => ({ query: route.query.q })
  },
  {
    path: '/knowledge-graph',
    name: 'knowledge-graph',
    component: KnowledgeGraphView,
    meta: { title: 'Knowledge Graph', fullscreen: true }
  }
]
```

### Navigation Composable

**File**: `src/neurogarden/src/composables/useFeatureNavigation.ts`

```typescript
export interface UseFeatureNavigationReturn {
  // Navigation methods
  navigateToDocument: (documentId: string, options?: NavigationOptions) => void
  navigateToSearch: (query?: string, filters?: SearchFilters) => void
  navigateToKnowledgeGraph: (nodeId?: string, options?: GraphOptions) => void
  navigateToPathways: (pathwayId?: string) => void
  navigateBack: () => void
  navigateForward: () => void

  // Context preservation
  saveContext: () => void
  restoreContext: (routeName: string) => void

  // History management
  canGoBack: ComputedRef<boolean>
  canGoForward: ComputedRef<boolean>
  navigationHistory: ComputedRef<RouteLocation[]>
}
```

---

## State Management Architecture

### Global State Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│                    Pinia Root Store                              │
│  - App configuration                                             │
│  - User preferences                                              │
│  - Authentication state                                          │
└────────────┬──────────────────────────┬──────────────────────────┘
             │                          │
             │                          │
   ┌─────────▼──────────┐     ┌─────────▼──────────┐
   │  Neural Context    │     │  Document Context  │
   │  Store             │     │  Store             │
   │                    │     │                    │
   │  - Pathways        │     │  - Current doc     │
   │  - Concepts        │     │  - Reading position│
   │  - Knowledge graph │     │  - Annotations     │
   └─────────┬──────────┘     └─────────┬──────────┘
             │                          │
   ┌─────────▼──────────────────────────▼──────────┐
   │        User Preferences Store                 │
   │  - Theme settings                             │
   │  - Reading preferences                        │
   │  - Feature flags                              │
   └─────────┬─────────────────────────────────────┘
             │
   ┌─────────▼─────────────────────────────────────┐
   │      Navigation History Store                 │
   │  - Route stack                                │
   │  - Feature context                            │
   │  - Breadcrumbs                                │
   └───────────────────────────────────────────────┘
```

### 1. Neural Context Store

**File**: `src/neurogarden/src/stores/neuralContext.ts`

```typescript
interface NeuralContextState {
  // Pathway data
  pathways: Map<string, PathwayInfo>
  pathwaysByDocument: Map<string, string[]>

  // Concept data
  concepts: Map<string, NeuralConcept>
  conceptsByDocument: Map<string, string[]>

  // Knowledge graph cache
  graphCache: Map<string, GraphData>

  // Active selections
  selectedPathway: PathwayInfo | null
  selectedConcept: NeuralConcept | null

  // Loading states
  loadingPathways: boolean
  loadingConcepts: boolean
  loadingGraph: boolean

  // Errors
  errors: Map<string, Error>
}

interface NeuralContextActions {
  // Data loading
  loadPathwaysForDocument(documentId: string): Promise<PathwayInfo[]>
  loadConceptsForDocument(documentId: string): Promise<NeuralConcept[]>
  loadGraphForNode(nodeId: string, depth?: number): Promise<GraphData>

  // Selection management
  selectPathway(pathwayId: string): void
  selectConcept(conceptId: string): void
  clearSelection(): void

  // Cache management
  invalidateCache(type: 'pathways' | 'concepts' | 'graph', key?: string): void
  clearAllCaches(): void

  // Real-time updates
  handlePathwayUpdate(pathway: PathwayInfo): void
  handleConceptUpdate(concept: NeuralConcept): void
}
```

### 2. Document Context Store

**File**: `src/neurogarden/src/stores/documentContext.ts`

```typescript
interface DocumentContextState {
  // Current document
  currentDocument: Document | null
  documentId: string | null

  // Reading state
  currentPosition: {
    chunkIndex: number
    scrollPercent: number
    timestamp: Date
  }

  // Annotations
  annotations: Map<string, Annotation>
  highlights: Map<string, Highlight>

  // Metadata
  tableOfContents: TOCItem[]
  metadata: DocumentMetadata

  // Related content
  relatedDocuments: Document[]
  similarConcepts: NeuralConcept[]
}

interface DocumentContextActions {
  // Document loading
  loadDocument(documentId: string): Promise<Document>
  setCurrentPosition(position: ReadingPosition): void

  // Annotations
  addAnnotation(annotation: Annotation): Promise<void>
  updateAnnotation(id: string, updates: Partial<Annotation>): Promise<void>
  deleteAnnotation(id: string): Promise<void>

  // Related content
  loadRelatedDocuments(documentId: string, limit?: number): Promise<Document[]>
  loadSimilarConcepts(conceptIds: string[]): Promise<NeuralConcept[]>

  // Persistence
  saveReadingProgress(): Promise<void>
  restoreReadingProgress(documentId: string): Promise<void>
}
```

### 3. User Preferences Store

**File**: `src/neurogarden/src/stores/preferences.ts`

```typescript
interface UserPreferencesState {
  // Theme
  theme: 'light' | 'dark' | 'auto'
  accentColor: string

  // Reading preferences
  fontSize: number
  lineHeight: number
  fontFamily: string
  textWidth: 'narrow' | 'medium' | 'wide'

  // Feature preferences
  showPathways: boolean
  showKnowledgeGraph: boolean
  showChatInterface: boolean
  autoLoadRelatedContent: boolean

  // Privacy
  trackReadingProgress: boolean
  shareAnonymousUsage: boolean

  // Layout
  sidebarPosition: 'left' | 'right'
  sidebarCollapsed: boolean
  sidebarWidth: number
}

interface UserPreferencesActions {
  updatePreference<K extends keyof UserPreferencesState>(
    key: K,
    value: UserPreferencesState[K]
  ): void

  resetToDefaults(): void
  exportPreferences(): string
  importPreferences(json: string): void
}
```

### 4. Navigation History Store

**File**: `src/neurogarden/src/stores/navigation.ts`

```typescript
interface NavigationHistoryState {
  // Route history
  routeStack: RouteLocation[]
  currentIndex: number

  // Feature-specific context
  featureContext: Map<string, FeatureContext>

  // Breadcrumbs
  breadcrumbs: BreadcrumbItem[]

  // Search history
  searchHistory: SearchHistoryItem[]
  recentSearches: string[]
}

interface NavigationHistoryActions {
  push(route: RouteLocation): void
  back(): void
  forward(): void
  go(delta: number): void

  saveFeatureContext(featureName: string, context: any): void
  restoreFeatureContext(featureName: string): any

  addSearchToHistory(query: string, results: number): void
  clearSearchHistory(): void
}
```

---

## Data Flow Patterns

### 1. Cortex API Data Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                    NeuroGarden UI Layer                          │
│  Components → Composables → Pinia Stores                        │
└─────────────────────────┬───────────────────────────────────────┘
                          │
                          │ HTTP/REST + WebSocket
                          │
┌─────────────────────────▼───────────────────────────────────────┐
│                    Cortex API Layer                              │
│  - REST endpoints (http://localhost:8000)                        │
│  - WebSocket server (ws://localhost:8000/ws)                     │
│  - Redis cache layer                                             │
└─────────────────────────┬───────────────────────────────────────┘
                          │
         ┌────────────────┼────────────────┐
         │                │                │
┌────────▼────────┐ ┌─────▼──────┐ ┌──────▼───────┐
│   PostgreSQL    │ │   Neo4j    │ │   Qdrant     │
│  - Documents    │ │  - Graph   │ │  - Vectors   │
│  - Metadata     │ │  - Paths   │ │  - Semantic  │
└─────────────────┘ └────────────┘ └──────────────┘
```

### 2. Neural Data Caching Strategy

**Three-Tier Cache Architecture**:

```typescript
interface CachingStrategy {
  // Layer 1: Component-level cache (Vue ref/reactive)
  componentCache: {
    ttl: 30_000, // 30 seconds
    maxSize: 50,
    eviction: 'LRU'
  },

  // Layer 2: Store-level cache (Pinia state)
  storeCache: {
    ttl: 300_000, // 5 minutes
    maxSize: 500,
    eviction: 'LRU',
    persistence: 'sessionStorage'
  },

  // Layer 3: API-level cache (Redis)
  apiCache: {
    ttl: 3600_000, // 1 hour
    maxSize: 10_000,
    eviction: 'LRU',
    persistence: 'redis'
  }
}
```

**Cache Invalidation Rules**:

```typescript
const cacheInvalidation = {
  // Immediate invalidation
  onDocumentUpdate: ['document', 'pathways', 'concepts'],
  onPathwayUpdate: ['pathways', 'graph'],
  onConceptUpdate: ['concepts', 'graph'],

  // Time-based invalidation
  pathways: { ttl: 300_000, strategy: 'stale-while-revalidate' },
  concepts: { ttl: 300_000, strategy: 'stale-while-revalidate' },
  graph: { ttl: 600_000, strategy: 'cache-first' },

  // Event-based invalidation
  onWebSocketUpdate: (event) => {
    switch (event.type) {
      case 'pathway_updated':
        invalidate(['pathways', event.documentId])
        break
      case 'graph_updated':
        invalidate(['graph'])
        break
    }
  }
}
```

### 3. Real-time Updates via WebSocket

**WebSocket Integration Pattern**:

```typescript
// Composable for WebSocket management
export function useRealtimeUpdates(options: RealtimeOptions) {
  const ws = ref<WebSocket | null>(null)
  const isConnected = ref(false)
  const subscriptions = new Map<string, Set<UpdateHandler>>()

  function connect() {
    ws.value = new WebSocket('ws://localhost:8000/ws')

    ws.value.onopen = () => {
      isConnected.value = true
      // Resubscribe to all active subscriptions
      subscriptions.forEach((handlers, channel) => {
        send({ type: 'subscribe', channel })
      })
    }

    ws.value.onmessage = (event) => {
      const message = JSON.parse(event.data)
      handleUpdate(message)
    }

    ws.value.onclose = () => {
      isConnected.value = false
      // Attempt reconnection with exponential backoff
      setTimeout(connect, reconnectDelay)
    }
  }

  function subscribe(channel: string, handler: UpdateHandler) {
    if (!subscriptions.has(channel)) {
      subscriptions.set(channel, new Set())
      send({ type: 'subscribe', channel })
    }
    subscriptions.get(channel)!.add(handler)

    // Return unsubscribe function
    return () => {
      subscriptions.get(channel)?.delete(handler)
      if (subscriptions.get(channel)?.size === 0) {
        send({ type: 'unsubscribe', channel })
        subscriptions.delete(channel)
      }
    }
  }

  function handleUpdate(message: WebSocketMessage) {
    const handlers = subscriptions.get(message.channel)
    if (handlers) {
      handlers.forEach(handler => handler(message.data))
    }
  }

  return { connect, subscribe, isConnected }
}
```

**Store Integration**:

```typescript
// In neural context store
export const useNeuralContextStore = defineStore('neuralContext', () => {
  const { subscribe } = useRealtimeUpdates()

  // Subscribe to pathway updates
  subscribe('pathways', (data) => {
    handlePathwayUpdate(data)
  })

  // Subscribe to concept updates
  subscribe('concepts', (data) => {
    handleConceptUpdate(data)
  })

  // Subscribe to graph updates
  subscribe('graph', (data) => {
    invalidateCache('graph')
    if (data.nodeId === selectedNode.value?.id) {
      // Refresh selected node data
      loadGraphForNode(data.nodeId)
    }
  })
})
```

### 4. Data Prefetching Strategy

**Predictive Prefetching**:

```typescript
interface PrefetchStrategy {
  // Prefetch on route navigation
  onRouteChange: (to: RouteLocation, from: RouteLocation) => {
    if (to.name === 'reader') {
      // Prefetch pathways and concepts for document
      prefetchPathways(to.params.id)
      prefetchConcepts(to.params.id)

      // Prefetch related documents
      prefetchRelatedDocuments(to.params.id, 5)
    }

    if (to.name === 'knowledge-graph') {
      // Prefetch initial graph data
      prefetchGraph({ depth: 2, limit: 100 })
    }
  },

  // Prefetch on user interaction
  onHover: (elementType: string, id: string) => {
    switch (elementType) {
      case 'pathway':
        prefetchPathwayDetails(id)
        break
      case 'concept':
        prefetchConceptRelationships(id)
        break
      case 'document':
        prefetchDocumentContent(id)
        break
    }
  },

  // Background prefetching
  idle: () => {
    // Prefetch frequently accessed data during idle time
    if (navigator.connection?.effectiveType === '4g') {
      prefetchPopularDocuments(10)
      prefetchRecentSearches()
    }
  }
}
```

---

## Component Communication Contracts

### 1. Reader ↔ Pathway Visualization

**Interface Contract**:

```typescript
// Reader emits document context
interface ReaderEvents {
  'document-loaded': (document: Document) => void
  'selection-changed': (selection: TextSelection) => void
  'concept-clicked': (conceptId: string) => void
  'position-changed': (position: ReadingPosition) => void
}

// Pathway visualization emits pathway events
interface PathwayEvents {
  'pathway-selected': (pathway: PathwayInfo) => void
  'concept-focused': (conceptId: string) => void
  'relationship-clicked': (relationship: Relationship) => void
  'expand-requested': (conceptId: string, depth: number) => void
}

// Shared state via store
interface SharedPathwayState {
  currentDocument: Document | null
  selectedConcepts: Set<string>
  highlightedPathways: Set<string>
  focusedConcept: string | null
}
```

**Communication Flow**:

```typescript
// In ReaderView.vue
const pathwayStore = usePathwayStore()
const documentStore = useDocumentStore()

// When document loads
watch(() => documentStore.currentDocument, async (doc) => {
  if (doc) {
    // Load pathways for document
    await pathwayStore.loadPathwaysForDocument(doc.id)

    // Emit event for other components
    emit('document-loaded', doc)
  }
})

// When user selects text containing concepts
function handleTextSelection(selection: TextSelection) {
  const concepts = extractConceptsFromSelection(selection)

  // Update store
  pathwayStore.highlightConceptsInText(concepts.map(c => c.id))

  // Emit event
  emit('selection-changed', selection)
}

// In PathwayVisualization.vue
const pathwayStore = usePathwayStore()

// When pathway is selected
function handlePathwayClick(pathway: PathwayInfo) {
  // Update store
  pathwayStore.selectPathway(pathway.id)

  // Emit event for reader to highlight concepts
  emit('pathway-selected', pathway)

  // Scroll reader to relevant section
  scrollToConceptInReader(pathway.source_concept)
}
```

### 2. Search ↔ Knowledge Graph

**Interface Contract**:

```typescript
// Search emits query results
interface SearchEvents {
  'search-executed': (query: string, results: SearchResult[]) => void
  'result-selected': (result: SearchResult) => void
  'filter-changed': (filters: SearchFilters) => void
}

// Knowledge Graph emits exploration events
interface KnowledgeGraphEvents {
  'node-selected': (node: GraphNode) => void
  'path-found': (path: GraphPath) => void
  'cluster-focused': (cluster: NodeCluster) => void
}

// Shared state
interface SharedSearchGraphState {
  searchQuery: string
  selectedNodes: Set<string>
  highlightedPaths: GraphPath[]
  filters: CombinedFilters
}
```

**Communication Flow**:

```typescript
// In SearchView.vue
const searchStore = useSearchStore()
const graphStore = useKnowledgeGraphStore()

// When search is executed
async function executeSearch(query: string) {
  const results = await searchStore.search(query)

  // Extract relevant nodes for graph
  const nodeIds = results
    .flatMap(r => r.concepts)
    .map(c => c.id)

  // Update graph to show search-relevant nodes
  await graphStore.loadGraphForNodes(nodeIds, { depth: 1 })

  emit('search-executed', query, results)
}

// In KnowledgeGraphExplorer.vue
const graphStore = useKnowledgeGraphStore()
const searchStore = useSearchStore()

// When node is selected in graph
function handleNodeSelection(node: GraphNode) {
  graphStore.selectNode(node)

  // Trigger search for related documents
  searchStore.searchByNode(node.id)

  emit('node-selected', node)
}
```

### 3. Library ↔ Reader

**Interface Contract**:

```typescript
// Library emits navigation events
interface LibraryEvents {
  'document-selected': (document: Document) => void
  'document-uploaded': (document: Document) => void
  'bulk-action': (action: string, documentIds: string[]) => void
}

// Reader emits reading events
interface ReaderEvents {
  'reading-complete': (documentId: string, duration: number) => void
  'bookmark-added': (documentId: string, position: ReadingPosition) => void
  'annotation-created': (annotation: Annotation) => void
}

// Shared state
interface SharedLibraryReaderState {
  recentDocuments: Document[]
  readingProgress: Map<string, ReadingProgress>
  bookmarks: Map<string, Bookmark[]>
}
```

### 4. Composables for Cross-Component Communication

**File**: `src/neurogarden/src/composables/useComponentBridge.ts`

```typescript
export function useComponentBridge() {
  const eventBus = inject<EventBus>('eventBus')

  // Cross-component event emitter
  function emit<T>(event: string, data: T): void {
    eventBus?.emit(event, data)
  }

  // Cross-component event listener
  function on<T>(event: string, handler: (data: T) => void): () => void {
    eventBus?.on(event, handler)

    // Return cleanup function
    return () => {
      eventBus?.off(event, handler)
    }
  }

  // Request-response pattern
  async function request<Req, Res>(
    channel: string,
    request: Req
  ): Promise<Res> {
    return new Promise((resolve, reject) => {
      const responseChannel = `${channel}:response:${Date.now()}`

      // Listen for response
      const cleanup = on<Res>(responseChannel, (response) => {
        cleanup()
        resolve(response)
      })

      // Send request
      emit(`${channel}:request`, {
        data: request,
        responseChannel
      })

      // Timeout after 5 seconds
      setTimeout(() => {
        cleanup()
        reject(new Error('Request timeout'))
      }, 5000)
    })
  }

  return { emit, on, request }
}
```

---

## Integration Testing Strategy

### 1. Cross-Component Navigation Tests

**File**: `tests/integration/navigation-flow.test.ts`

```typescript
describe('Unified Navigation Flow', () => {
  it('should navigate from Library to Reader with context preservation', async () => {
    // 1. Start in library
    await router.push('/library')
    const libraryView = wrapper.findComponent(LibraryView)

    // 2. Select document
    const document = mockDocuments[0]
    await libraryView.vm.selectDocument(document.id)

    // 3. Verify navigation to reader
    expect(router.currentRoute.value.name).toBe('reader')
    expect(router.currentRoute.value.params.id).toBe(document.id)

    // 4. Verify document loaded in reader
    const readerView = wrapper.findComponent(ReaderView)
    await flushPromises()
    expect(readerView.vm.currentDocument?.id).toBe(document.id)

    // 5. Verify pathways loaded
    const pathwayStore = usePathwayStore()
    expect(pathwayStore.pathways.length).toBeGreaterThan(0)
  })

  it('should navigate from Reader to Knowledge Graph with selected concept', async () => {
    // 1. Load reader with document
    const documentId = 'doc-123'
    await router.push(`/reader/${documentId}`)
    await flushPromises()

    // 2. Select concept in reader
    const readerView = wrapper.findComponent(ReaderView)
    const conceptId = 'concept-456'
    await readerView.vm.selectConcept(conceptId)

    // 3. Navigate to knowledge graph
    await readerView.vm.viewInKnowledgeGraph(conceptId)

    // 4. Verify navigation
    expect(router.currentRoute.value.name).toBe('knowledge-graph')

    // 5. Verify concept is focused in graph
    const graphStore = useKnowledgeGraphStore()
    expect(graphStore.selectedNode?.id).toBe(conceptId)
  })

  it('should preserve context when navigating back and forward', async () => {
    // 1. Navigate through flow
    await router.push('/library')
    await router.push('/reader/doc-1')
    await router.push('/knowledge-graph')
    await router.push('/search?q=test')

    // 2. Go back to knowledge graph
    await router.back()
    expect(router.currentRoute.value.name).toBe('knowledge-graph')

    // 3. Verify graph state preserved
    const graphStore = useKnowledgeGraphStore()
    expect(graphStore.graphData.nodes.length).toBeGreaterThan(0)

    // 4. Go forward to search
    await router.forward()
    expect(router.currentRoute.value.name).toBe('search')

    // 5. Verify search state preserved
    const searchStore = useSearchStore()
    expect(searchStore.currentQuery).toBe('test')
  })
})
```

### 2. Data Flow Validation Tests

**File**: `tests/integration/data-flow.test.ts`

```typescript
describe('Neural Data Flow Integration', () => {
  it('should load pathways when document is opened in reader', async () => {
    const documentId = 'doc-123'
    const mockPathways = createMockPathways(10)

    // Mock API response
    vi.spyOn(apiClient, 'queryPathways').mockResolvedValue({
      pathways: mockPathways,
      total: 10
    })

    // Navigate to reader
    await router.push(`/reader/${documentId}`)
    await flushPromises()

    // Verify pathways loaded
    const pathwayStore = usePathwayStore()
    expect(pathwayStore.pathways).toEqual(mockPathways)
    expect(apiClient.queryPathways).toHaveBeenCalledWith({
      concept_id: documentId,
      max_results: 500
    })
  })

  it('should update graph when pathway is selected', async () => {
    const pathway = createMockPathway()
    const graphData = createMockGraphData()

    // Mock API
    vi.spyOn(apiClient, 'getGraphForNode').mockResolvedValue(graphData)

    // Select pathway
    const pathwayStore = usePathwayStore()
    await pathwayStore.selectPathway(pathway.id)

    // Verify graph updated
    const graphStore = useKnowledgeGraphStore()
    await flushPromises()
    expect(graphStore.graphData).toEqual(graphData)
  })

  it('should sync state across stores when concept is updated', async () => {
    const conceptId = 'concept-123'
    const updatedConcept = createMockConcept({ id: conceptId })

    // Update concept in neural store
    const neuralStore = useNeuralContextStore()
    await neuralStore.updateConcept(updatedConcept)

    // Verify pathway store reflects update
    const pathwayStore = usePathwayStore()
    expect(pathwayStore.concepts.get(conceptId)).toEqual(updatedConcept)

    // Verify graph store reflects update
    const graphStore = useKnowledgeGraphStore()
    const node = graphStore.graphData.nodes.find(n => n.id === conceptId)
    expect(node?.label).toBe(updatedConcept.label)
  })
})
```

### 3. Real-time Updates Tests

**File**: `tests/integration/realtime-updates.test.ts`

```typescript
describe('WebSocket Real-time Updates', () => {
  let mockWs: MockWebSocket

  beforeEach(() => {
    mockWs = new MockWebSocket('ws://localhost:8000/ws')
  })

  it('should update pathway visualization when WebSocket receives pathway update', async () => {
    const pathwayStore = usePathwayStore()
    const updatedPathway = createMockPathway()

    // Send WebSocket message
    mockWs.simulateMessage({
      type: 'pathway_updated',
      data: updatedPathway
    })

    await flushPromises()

    // Verify store updated
    const pathway = pathwayStore.pathways.find(p => p.id === updatedPathway.id)
    expect(pathway).toEqual(updatedPathway)
  })

  it('should update knowledge graph when WebSocket receives graph update', async () => {
    const graphStore = useKnowledgeGraphStore()
    const newNode = createMockGraphNode()

    // Send WebSocket message
    mockWs.simulateMessage({
      type: 'node_added',
      data: newNode
    })

    await flushPromises()

    // Verify node added to graph
    const node = graphStore.graphData.nodes.find(n => n.id === newNode.id)
    expect(node).toEqual(newNode)
  })

  it('should invalidate cache and reload when WebSocket receives invalidation', async () => {
    const neuralStore = useNeuralContextStore()
    const documentId = 'doc-123'

    // Load data into cache
    await neuralStore.loadPathwaysForDocument(documentId)
    const initialPathways = neuralStore.pathways

    // Send invalidation message
    mockWs.simulateMessage({
      type: 'cache_invalidate',
      data: { type: 'pathways', documentId }
    })

    await flushPromises()

    // Verify cache invalidated and data reloaded
    expect(neuralStore.pathways).not.toBe(initialPathways)
  })
})
```

### 4. Performance Tests

**File**: `tests/integration/performance.test.ts`

```typescript
describe('UI Integration Performance', () => {
  it('should load reader with pathways in under 2 seconds', async () => {
    const startTime = performance.now()

    // Navigate to reader
    await router.push('/reader/doc-123')

    // Wait for all data to load
    await waitFor(() => {
      const pathwayStore = usePathwayStore()
      return !pathwayStore.loading && pathwayStore.pathways.length > 0
    })

    const loadTime = performance.now() - startTime
    expect(loadTime).toBeLessThan(2000)
  })

  it('should handle 1000+ pathways without performance degradation', async () => {
    const pathways = createMockPathways(1000)
    const pathwayStore = usePathwayStore()

    const startTime = performance.now()

    // Load pathways
    await pathwayStore.loadPathways(pathways)

    // Render visualization
    const wrapper = mount(PathwayVisualization, {
      global: { plugins: [createPinia()] }
    })

    await nextTick()

    const renderTime = performance.now() - startTime
    expect(renderTime).toBeLessThan(1000) // < 1 second
  })

  it('should maintain 60 FPS during graph interaction', async () => {
    const graphView = mount(KnowledgeGraphExplorer, {
      global: { plugins: [createPinia()] }
    })

    // Load large graph
    const graphStore = useKnowledgeGraphStore()
    await graphStore.loadGraph({ depth: 3, limit: 500 })

    // Measure frame rate during pan/zoom
    const frameRates: number[] = []
    const measureFrameRate = () => {
      let lastTime = performance.now()
      let frameCount = 0

      const measure = () => {
        const currentTime = performance.now()
        const delta = currentTime - lastTime

        if (delta >= 1000) {
          frameRates.push((frameCount / delta) * 1000)
          frameCount = 0
          lastTime = currentTime
        }

        frameCount++

        if (frameRates.length < 10) {
          requestAnimationFrame(measure)
        }
      }

      requestAnimationFrame(measure)
    }

    measureFrameRate()

    // Simulate user interaction
    for (let i = 0; i < 100; i++) {
      await graphView.vm.pan(Math.random() * 100, Math.random() * 100)
      await graphView.vm.zoom(1 + Math.random() * 0.1)
    }

    await waitFor(() => frameRates.length >= 10)

    const avgFrameRate = frameRates.reduce((a, b) => a + b) / frameRates.length
    expect(avgFrameRate).toBeGreaterThanOrEqual(60)
  })
})
```

### 5. End-to-End User Flow Tests

**File**: `tests/e2e/user-flows.spec.ts`

```typescript
import { test, expect } from '@playwright/test'

test.describe('Complete User Flow: Upload to Knowledge Graph', () => {
  test('should upload document, read it, and explore knowledge graph', async ({ page }) => {
    // 1. Upload document
    await page.goto('http://localhost:5173/library')
    await page.locator('[data-testid="upload-button"]').click()

    const fileInput = page.locator('input[type="file"]')
    await fileInput.setInputFiles('./test-documents/sample.txt')

    await expect(page.locator('[data-testid="upload-success"]')).toBeVisible()

    // 2. Navigate to reader
    const documentCard = page.locator('[data-testid="document-card"]').first()
    await documentCard.click()

    await expect(page).toHaveURL(/\/reader\//)
    await expect(page.locator('[data-testid="reader-content"]')).toBeVisible()

    // 3. Wait for pathways to load
    await expect(page.locator('[data-testid="pathway-count"]')).not.toHaveText('0')

    // 4. Select a pathway
    const pathway = page.locator('[data-testid="pathway-item"]').first()
    await pathway.click()

    // 5. Navigate to knowledge graph
    await page.locator('[data-testid="view-in-graph"]').click()

    await expect(page).toHaveURL(/\/knowledge-graph/)
    await expect(page.locator('[data-testid="graph-canvas"]')).toBeVisible()

    // 6. Verify concept is highlighted
    const selectedNode = page.locator('[data-testid="selected-node"]')
    await expect(selectedNode).toBeVisible()

    // 7. Expand node
    await page.locator('[data-testid="expand-node"]').click()

    // Verify new nodes loaded
    const nodeCount = await page.locator('[data-testid="node-count"]').textContent()
    expect(Number(nodeCount)).toBeGreaterThan(1)
  })
})
```

---

## Performance Considerations

### 1. Rendering Optimization

```typescript
// Virtual scrolling for large lists
import { useVirtualList } from '@vueuse/core'

const { list, containerProps, wrapperProps } = useVirtualList(
  documents,
  { itemHeight: 120, overscan: 5 }
)

// Lazy loading for pathways
const visiblePathways = computed(() => {
  const start = Math.floor(scrollTop.value / itemHeight)
  const end = start + visibleCount
  return pathways.value.slice(start, end)
})

// Canvas rendering for large graphs
function renderGraph(graphData: GraphData) {
  if (graphData.nodes.length > 200) {
    // Use Canvas for better performance
    return renderWithCanvas(graphData)
  } else {
    // Use SVG for better interactivity
    return renderWithSVG(graphData)
  }
}
```

### 2. Bundle Size Optimization

```typescript
// Code splitting by route
const routes = [
  {
    path: '/knowledge-graph',
    component: () => import('./views/KnowledgeGraphView.vue'),
    // Prefetch on hover
    meta: { prefetch: true }
  }
]

// Lazy load heavy libraries
const d3 = ref(null)
async function loadD3() {
  if (!d3.value) {
    d3.value = await import('d3')
  }
  return d3.value
}

// Tree shaking for utilities
import { debounce, throttle } from 'lodash-es'
```

### 3. Memory Management

```typescript
// Automatic cleanup
onBeforeUnmount(() => {
  // Clear large data structures
  pathwayStore.clearCache()
  graphStore.clearGraph()

  // Disconnect WebSocket
  wsConnection.disconnect()

  // Cancel pending requests
  pendingRequests.forEach(req => req.cancel())
})

// Weak references for caches
const conceptCache = new WeakMap<string, NeuralConcept>()
```

---

## Implementation Diagrams

### Sequence Diagram: Document to Knowledge Graph Flow

```
User          LibraryView    Router    ReaderView    PathwayStore    GraphStore    KnowledgeGraphView
 │                │             │           │              │              │                │
 │  Click Doc     │             │           │              │              │                │
 │───────────────>│             │           │              │              │                │
 │                │  push()     │           │              │              │                │
 │                │────────────>│           │              │              │                │
 │                │             │  mount    │              │              │                │
 │                │             │──────────>│              │              │                │
 │                │             │           │ loadPathways()│              │                │
 │                │             │           │─────────────>│              │                │
 │                │             │           │              │  API call    │                │
 │                │             │           │              │──────────────────────────────>│
 │                │             │           │              │<─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ │
 │                │             │           │<─ ─ ─ ─ ─ ─ ─│              │                │
 │                │             │           │  render      │              │                │
 │<───────────────────────────────────────────────────────────────────────────────────────│
 │                │             │           │              │              │                │
 │  Select Pathway│             │           │              │              │                │
 │───────────────────────────────────────> │              │              │                │
 │                │             │           │ selectPathway│              │                │
 │                │             │           │─────────────>│              │                │
 │                │             │           │              │ loadGraph()  │                │
 │                │             │           │              │─────────────>│                │
 │                │             │           │              │              │  API call      │
 │                │             │           │              │              │───────────────>│
 │                │             │           │              │              │<─ ─ ─ ─ ─ ─ ─ ─│
 │                │             │           │              │<─ ─ ─ ─ ─ ─ ─│                │
 │                │             │           │              │              │                │
 │  View in Graph │             │           │              │              │                │
 │───────────────────────────────────────> │              │              │                │
 │                │  push()     │           │              │              │                │
 │                │────────────>│           │              │              │                │
 │                │             │  mount    │              │              │                │
 │                │             │──────────────────────────────────────────────────────────>│
 │                │             │           │              │              │  render graph  │
 │<───────────────────────────────────────────────────────────────────────────────────────│
```

### Component Tree Diagram

```
App.vue
├── NavigationBar (global)
│   ├── SearchBar (global access)
│   └── UserMenu
│
├── RouterView (main content)
│   │
│   ├── HomeView
│   │   ├── RecentDocuments (uses documentStore)
│   │   ├── QuickStats (uses neuralStore)
│   │   └── QuickActions
│   │
│   ├── LibraryView
│   │   ├── DocumentGrid (uses documentStore)
│   │   ├── FilterPanel (uses preferences)
│   │   └── UploadDialog
│   │
│   ├── ReaderView (uses documentStore, neuralStore)
│   │   ├── ReaderHeader
│   │   │   ├── Navigation
│   │   │   └── Controls
│   │   ├── ReaderContent
│   │   │   └── ContentRenderer
│   │   └── ReaderSidebar (collapsible)
│   │       ├── TableOfContents
│   │       ├── PathwayConnections (uses pathwayStore)
│   │       ├── KnowledgeGraphMini (uses graphStore)
│   │       ├── AnnotationsList
│   │       ├── MetadataPanel
│   │       └── ChatInterface
│   │
│   ├── SearchView (uses searchStore)
│   │   ├── SearchBar
│   │   ├── SearchFilters
│   │   ├── SearchResults
│   │   └── SearchHistory
│   │
│   └── KnowledgeGraphView (uses graphStore, neuralStore)
│       └── KnowledgeGraphExplorer
│           ├── GraphControls
│           ├── GraphVisualization (Canvas/SVG)
│           ├── NodeDetails
│           ├── QueryBuilder
│           └── GraphLegend
│
└── Footer (global)
```

---

## Conclusion

This architecture provides:

✅ **Unified Navigation**: Seamless flow between all features
✅ **Centralized State**: Pinia stores as single source of truth
✅ **Efficient Data Flow**: Three-tier caching with WebSocket updates
✅ **Clear Contracts**: Well-defined interfaces between components
✅ **Comprehensive Testing**: Integration, performance, and E2E coverage
✅ **Performance**: Optimized rendering, bundling, and memory management

The architecture supports current features while providing extensibility for future enhancements such as collaborative editing, offline mode, and advanced AI integration.
