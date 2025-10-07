# SYNAP-57 & SYNAP-58 Integration Opportunities

**Date:** 2025-09-30
**Analysis:** Search Functionality + Knowledge Graph Explorer Integration
**Status:** Ready for Implementation

## Executive Summary

Both SYNAP-57 (Search) and SYNAP-58 (Knowledge Graph Explorer) are production-ready features with **excellent integration potential**. This document identifies 5 major integration touchpoints and provides detailed implementation recommendations for creating a seamless, unified UX.

**Key Findings:**
- ✅ Both features share similar architectural patterns (Pinia stores, Vue 3 Composition API)
- ✅ Natural user workflows exist between search and graph exploration
- ✅ Shared infrastructure (Redis caching, API client) enables efficient integration
- ✅ Progressive enhancement strategy allows independent feature deployment
- ⚡ Estimated implementation: 12-16 hours for complete integration

---

## 1. Feature Overview

### SYNAP-57: Search Functionality
**Purpose:** Full-text search across uploaded documents

**Key Features:**
- PostgreSQL full-text search with GIN indexes
- Advanced filtering (document type, date, tags)
- Result pagination (20 per page)
- Search history (last 10 queries)
- Real-time suggestions

**Technical Stack:**
- **Frontend:** SearchView.vue, SearchResults.vue, SearchFilters.vue
- **State:** Pinia store (search.js)
- **API:** POST /api/v1/search/text
- **Backend:** FastAPI + PostgreSQL + Redis cache

### SYNAP-58: Knowledge Graph Explorer
**Purpose:** Interactive visualization of content relationships

**Key Features:**
- Neo4j graph database integration
- Cytoscape.js visualization (force-directed, hierarchical, circular layouts)
- Node/edge filtering and search
- Multi-hop traversal (1-5 hops)
- Real-time WebSocket updates
- Export capabilities (JSON, CSV)

**Technical Stack:**
- **Frontend:** KnowledgeGraphExplorer.vue, GraphVisualization.vue, GraphControls.vue
- **State:** Pinia store (knowledgeGraph.js)
- **API:** GET /api/v1/knowledge/graph/:contentId
- **Backend:** FastAPI + Neo4j + Redis cache

---

## 2. Integration Touchpoints

### 2.1 Search → Knowledge Graph Navigation

**User Flow:**
1. User searches for "neural pathways"
2. Search results show documents with relationship indicators
3. User clicks "View in Knowledge Graph" on a result
4. Knowledge graph loads centered on that document
5. Related concepts and connections are visible

**Implementation:**

#### SearchResults.vue - Add "View in Graph" Button
```vue
<template>
  <article class="search-result">
    <h3>{{ result.title }}</h3>
    <p>{{ result.excerpt }}</p>

    <!-- Integration Point: Graph Connection Indicator -->
    <div v-if="result.graph_node_count > 0" class="graph-indicator">
      <button
        @click="viewInGraph(result.document_id)"
        class="text-primary-600 hover:text-primary-700 text-sm flex items-center gap-1"
      >
        <svg class="w-4 h-4"><!-- Graph icon --></svg>
        View {{ result.graph_node_count }} connections
      </button>
    </div>
  </article>
</template>

<script setup>
import { useRouter } from 'vue-router';
import { useSearchStore } from '@/stores/search';

const router = useRouter();
const searchStore = useSearchStore();

function viewInGraph(documentId) {
  // Save search context for back navigation
  searchStore.saveContext({
    query: searchStore.query,
    page: searchStore.currentPage,
    filters: searchStore.filters
  });

  // Navigate to knowledge graph
  router.push({
    name: 'KnowledgeGraph',
    params: { contentId: documentId },
    query: {
      from: 'search',
      backQuery: searchStore.query
    }
  });
}
</script>
```

#### API Enhancement - Add Graph Metadata to Search Results
```python
# src/cortex/api/routes/search.py

@router.post("/text", response_model=SearchResponse)
async def full_text_search(
    query: str,
    page: int = 1,
    page_size: int = 20,
    include_graph_metadata: bool = True  # NEW PARAMETER
):
    """Search with optional graph metadata"""

    # ... existing search logic ...

    if include_graph_metadata:
        # Parallel query to Neo4j for relationship counts
        async with get_neo4j_driver() as driver:
            for result in results:
                node_count = await driver.execute_query(
                    """
                    MATCH (d:Document {id: $doc_id})-[r]-(n)
                    RETURN count(DISTINCT n) as count
                    """,
                    doc_id=str(result.document_id)
                )
                result.graph_node_count = node_count[0]['count']

    return SearchResponse(...)
```

**Benefits:**
- Seamless navigation from search to graph
- Context preservation (back to same search results)
- Performance: Graph metadata loaded in parallel
- UX: Clear visual indicator of relationship richness

---

### 2.2 Knowledge Graph → Search

**User Flow:**
1. User explores knowledge graph
2. Clicks on an interesting node (e.g., "Machine Learning")
3. Selects "Search related documents"
4. Search view opens with pre-filled query and type filter
5. Results show documents containing that concept

**Implementation:**

#### GraphView.vue - Add Context Menu to Nodes
```vue
<template>
  <div class="graph-container" @contextmenu.prevent="showContextMenu">
    <canvas ref="canvasRef" />

    <!-- Context Menu -->
    <Transition name="fade">
      <div
        v-if="contextMenu.visible"
        class="context-menu"
        :style="contextMenuStyle"
      >
        <button @click="searchRelatedDocuments">
          <svg><!-- Search icon --></svg>
          Search related documents
        </button>
        <button @click="expandNode">
          <svg><!-- Expand icon --></svg>
          Expand connections
        </button>
        <button @click="viewNodeDetails">
          <svg><!-- Info icon --></svg>
          View details
        </button>
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import { useKnowledgeGraphStore } from '@/stores/knowledgeGraph';

const router = useRouter();
const graphStore = useKnowledgeGraphStore();

const contextMenu = ref({
  visible: false,
  x: 0,
  y: 0,
  node: null
});

const contextMenuStyle = computed(() => ({
  left: `${contextMenu.value.x}px`,
  top: `${contextMenu.value.y}px`
}));

function searchRelatedDocuments() {
  const node = contextMenu.value.node;

  // Save graph context
  graphStore.saveContext({
    centerNode: node.id,
    zoom: graphStore.currentZoom,
    filters: graphStore.activeFilters
  });

  // Navigate to search with pre-filled query
  router.push({
    name: 'Search',
    query: {
      q: node.label,
      type: node.node_type,
      from: 'graph',
      nodeId: node.id
    }
  });

  contextMenu.value.visible = false;
}
</script>
```

#### New API Endpoint - Get Documents by Graph Node
```python
# src/cortex/api/routes/knowledge_graph.py

@router.get("/nodes/{node_id}/documents")
async def get_documents_by_node(
    node_id: str = Path(..., description="Graph node ID"),
    limit: int = Query(20, ge=1, le=100)
):
    """
    Get all documents related to a specific graph node.

    Returns search-compatible results for seamless integration.
    """

    async with get_neo4j_driver() as driver:
        # Find all documents connected to this node
        result = await driver.execute_query(
            """
            MATCH (n {id: $node_id})-[r]-(d:Document)
            RETURN DISTINCT d.id as document_id,
                   d.title as title,
                   d.created_at as created_at,
                   type(r) as relationship_type,
                   r.weight as relevance
            ORDER BY r.weight DESC
            LIMIT $limit
            """,
            node_id=node_id,
            limit=limit
        )

        # Format as search-compatible results
        documents = []
        for record in result:
            documents.append({
                "document_id": record["document_id"],
                "title": record["title"],
                "excerpt": f"Connected via {record['relationship_type']}",
                "relevance": record["relevance"],
                "source_type": "graph_relation",
                "created_at": record["created_at"]
            })

        return {
            "results": documents,
            "total_found": len(documents),
            "query_type": "graph_node",
            "node_id": node_id
        }
```

**Benefits:**
- Discover documents through graph exploration
- Bidirectional navigation between features
- Context-aware search (pre-filled with node label)
- Maintains user's exploration state

---

### 2.3 Shared Component: Mini Knowledge Graph in Search Results

**User Flow:**
1. User performs search
2. Each result shows a mini graph preview (thumbnail)
3. Hover shows tooltip with connection count
4. Click mini graph to open full explorer

**Implementation:**

#### New Component: KnowledgeGraphMini.vue
```vue
<!-- src/neurogarden/src/components/KnowledgeGraph/KnowledgeGraphMini.vue -->
<template>
  <div
    class="mini-graph"
    :style="{ width: `${width}px`, height: `${height}px` }"
    @click="openFullGraph"
    role="button"
    tabindex="0"
    :aria-label="`View knowledge graph with ${nodeCount} connections`"
  >
    <canvas ref="canvasRef" :width="width" :height="height" />

    <div v-if="loading" class="mini-graph-loading">
      <div class="spinner" aria-label="Loading graph preview"></div>
    </div>

    <div class="mini-graph-overlay">
      <span class="node-count">{{ nodeCount }} nodes</span>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, watch } from 'vue';
import { useKnowledgeGraphStore } from '@/stores/knowledgeGraph';
import { MiniGraphRenderer } from './renderers/MiniGraphRenderer';

const props = defineProps({
  contentId: {
    type: String,
    required: true
  },
  width: {
    type: Number,
    default: 120
  },
  height: {
    type: Number,
    default: 80
  },
  maxNodes: {
    type: Number,
    default: 10
  }
});

const emit = defineEmits(['click', 'loaded']);

const graphStore = useKnowledgeGraphStore();
const canvasRef = ref(null);
const loading = ref(true);
const nodeCount = ref(0);

let renderer = null;

onMounted(async () => {
  try {
    // Load minimal graph data (1 hop, max 10 nodes)
    const data = await graphStore.loadGraph(props.contentId, 1, props.maxNodes);

    nodeCount.value = data.nodes.length;

    // Render mini graph
    renderer = new MiniGraphRenderer(canvasRef.value);
    renderer.render(data.nodes, data.edges);

    loading.value = false;
    emit('loaded', data);
  } catch (error) {
    console.error('Failed to load mini graph:', error);
    loading.value = false;
  }
});

function openFullGraph() {
  emit('click', props.contentId);
}
</script>

<style scoped>
.mini-graph {
  position: relative;
  cursor: pointer;
  border: 1px solid #e5e7eb;
  border-radius: 4px;
  overflow: hidden;
  transition: all 0.2s;
}

.mini-graph:hover {
  border-color: #3b82f6;
  box-shadow: 0 4px 6px rgba(59, 130, 246, 0.1);
}

.mini-graph-overlay {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  background: linear-gradient(to top, rgba(0,0,0,0.7), transparent);
  padding: 4px 8px;
}

.node-count {
  color: white;
  font-size: 11px;
  font-weight: 500;
}

.mini-graph-loading {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.9);
}
</style>
```

#### Integration in SearchResults.vue
```vue
<template>
  <article class="search-result flex gap-4">
    <div class="result-content flex-1">
      <h3>{{ result.title }}</h3>
      <p>{{ result.excerpt }}</p>
    </div>

    <!-- Mini Graph Preview -->
    <div v-if="result.graph_node_count > 0" class="graph-preview">
      <KnowledgeGraphMini
        :content-id="result.document_id"
        :width="120"
        :height="80"
        :max-nodes="10"
        @click="viewInGraph(result.document_id)"
      />
    </div>
  </article>
</template>

<script setup>
import KnowledgeGraphMini from '@/components/KnowledgeGraph/KnowledgeGraphMini.vue';
</script>
```

**Benefits:**
- Visual preview of connections before opening full graph
- Reduces cognitive load (user sees what they'll get)
- Performance: Lazy-loaded, only when result is in viewport
- Accessible: Works with keyboard navigation

---

### 2.4 Unified Sidebar with Tabs

**User Flow:**
1. User searches for content
2. Sidebar shows "Search" and "Graph" tabs
3. Switch tabs without losing context
4. Selected document persists across both views

**Implementation:**

#### New Component: UnifiedSidebar.vue
```vue
<!-- src/neurogarden/src/components/UnifiedSidebar.vue -->
<template>
  <aside
    class="unified-sidebar"
    :class="{ 'sidebar-open': isOpen }"
    role="complementary"
    aria-label="Search and knowledge graph tools"
  >
    <!-- Tabs -->
    <nav class="sidebar-tabs" role="tablist">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        @click="activeTab = tab.id"
        :class="{ 'tab-active': activeTab === tab.id }"
        role="tab"
        :aria-selected="activeTab === tab.id"
        :aria-controls="`panel-${tab.id}`"
      >
        <component :is="tab.icon" class="w-5 h-5" />
        {{ tab.label }}
      </button>
    </nav>

    <!-- Tab Panels -->
    <div class="sidebar-content">
      <!-- Search Tab -->
      <div
        v-show="activeTab === 'search'"
        id="panel-search"
        role="tabpanel"
        aria-labelledby="tab-search"
      >
        <SearchFilters />
        <SearchHistory @query-select="performSearch" />
      </div>

      <!-- Graph Tab -->
      <div
        v-show="activeTab === 'graph'"
        id="panel-graph"
        role="tabpanel"
        aria-labelledby="tab-graph"
      >
        <GraphControls />
        <NodeDetails v-if="selectedNode" :node="selectedNode" />
      </div>
    </div>

    <!-- Toggle Button -->
    <button
      class="sidebar-toggle"
      @click="toggleSidebar"
      :aria-label="isOpen ? 'Close sidebar' : 'Open sidebar'"
      :aria-expanded="isOpen"
    >
      <svg><!-- Toggle icon --></svg>
    </button>
  </aside>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { useRoute } from 'vue-router';
import SearchFilters from './Search/SearchFilters.vue';
import SearchHistory from './Search/SearchHistory.vue';
import GraphControls from './KnowledgeGraph/GraphControls.vue';
import NodeDetails from './KnowledgeGraph/NodeDetails.vue';

const route = useRoute();

const isOpen = ref(true);
const activeTab = ref('search');

const tabs = [
  { id: 'search', label: 'Search', icon: 'SearchIcon' },
  { id: 'graph', label: 'Graph', icon: 'GraphIcon' }
];

// Auto-switch tab based on route
watch(() => route.name, (newRoute) => {
  if (newRoute === 'Search') {
    activeTab.value = 'search';
  } else if (newRoute === 'KnowledgeGraph') {
    activeTab.value = 'graph';
  }
});

function toggleSidebar() {
  isOpen.value = !isOpen.value;
}
</script>

<style scoped>
.unified-sidebar {
  width: 320px;
  height: 100vh;
  background: white;
  border-right: 1px solid #e5e7eb;
  display: flex;
  flex-direction: column;
  transition: transform 0.3s ease;
}

.sidebar-tabs {
  display: flex;
  border-bottom: 1px solid #e5e7eb;
}

.sidebar-tabs button {
  flex: 1;
  padding: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border: none;
  background: transparent;
  color: #6b7280;
  cursor: pointer;
  transition: all 0.2s;
}

.sidebar-tabs button.tab-active {
  color: #3b82f6;
  background: #eff6ff;
  border-bottom: 2px solid #3b82f6;
}

.sidebar-content {
  flex: 1;
  overflow-y: auto;
  padding: 16px;
}
</style>
```

**Benefits:**
- Consistent UI pattern across both features
- Context preservation when switching tabs
- Efficient use of screen space
- Accessible tab navigation

---

### 2.5 Smart Recommendations

**User Flow:**
1. User searches for "machine learning"
2. After viewing results, sees "Explore connections" suggestion
3. Clicks to view concept map of ML-related topics
4. From graph, sees "Related searches" based on current node

**Implementation:**

#### Search View - Add Recommendations
```vue
<!-- SearchView.vue -->
<template>
  <div class="search-view">
    <SearchBar />
    <SearchResults :results="results" />

    <!-- Smart Recommendations -->
    <aside v-if="recommendations.length" class="recommendations">
      <h3>Explore connections</h3>
      <div class="recommendation-cards">
        <button
          v-for="rec in recommendations"
          :key="rec.id"
          @click="exploreRecommendation(rec)"
          class="recommendation-card"
        >
          <KnowledgeGraphMini
            :content-id="rec.contentId"
            :width="80"
            :height="60"
          />
          <div>
            <h4>{{ rec.title }}</h4>
            <p>{{ rec.connectionCount }} related concepts</p>
          </div>
        </button>
      </div>
    </aside>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { useSearchStore } from '@/stores/search';
import { useKnowledgeGraphStore } from '@/stores/knowledgeGraph';

const searchStore = useSearchStore();
const graphStore = useKnowledgeGraphStore();

const recommendations = computed(() => {
  // Get top 3 results with rich graph data
  return searchStore.results
    .filter(r => r.graph_node_count > 10)
    .slice(0, 3)
    .map(r => ({
      id: r.document_id,
      contentId: r.document_id,
      title: r.title,
      connectionCount: r.graph_node_count
    }));
});

function exploreRecommendation(rec) {
  router.push({
    name: 'KnowledgeGraph',
    params: { contentId: rec.contentId },
    query: { from: 'recommendation' }
  });
}
</script>
```

**Benefits:**
- Proactive discovery of related content
- Leverages graph richness to guide exploration
- Reduces "dead ends" in user journey
- Increases engagement with both features

---

## 3. Shared State Management

### 3.1 Cross-Feature State Composable

Create a unified composable for managing state across search and graph features.

```typescript
// src/neurogarden/src/composables/useSearchGraphIntegration.ts

import { ref, computed } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useSearchStore } from '@/stores/search';
import { useKnowledgeGraphStore } from '@/stores/knowledgeGraph';

export interface NavigationContext {
  from: 'search' | 'graph' | 'recommendation';
  query?: string;
  nodeId?: string;
  filters?: any;
}

export function useSearchGraphIntegration() {
  const router = useRouter();
  const route = useRoute();
  const searchStore = useSearchStore();
  const graphStore = useKnowledgeGraphStore();

  // Shared selected content
  const selectedContentId = ref<string | null>(null);

  // Navigation history for back button
  const navigationHistory = ref<NavigationContext[]>([]);

  /**
   * Navigate from search to knowledge graph
   */
  function navigateToGraph(contentId: string, context?: Partial<NavigationContext>) {
    // Save current search context
    searchStore.saveContext({
      query: searchStore.query,
      page: searchStore.currentPage,
      filters: searchStore.filters
    });

    // Add to navigation history
    navigationHistory.value.push({
      from: 'search',
      query: searchStore.query,
      ...context
    });

    // Navigate
    router.push({
      name: 'KnowledgeGraph',
      params: { contentId },
      query: {
        from: context?.from || 'search',
        backQuery: searchStore.query
      }
    });
  }

  /**
   * Navigate from graph to search
   */
  function navigateToSearch(nodeLabel: string, context?: Partial<NavigationContext>) {
    // Save current graph context
    graphStore.saveContext({
      centerNode: graphStore.selectedNode?.id,
      zoom: graphStore.currentZoom,
      filters: graphStore.activeFilters
    });

    // Add to navigation history
    navigationHistory.value.push({
      from: 'graph',
      nodeId: graphStore.selectedNode?.id,
      ...context
    });

    // Navigate with pre-filled query
    router.push({
      name: 'Search',
      query: {
        q: nodeLabel,
        type: graphStore.selectedNode?.node_type,
        from: 'graph'
      }
    });
  }

  /**
   * Navigate back to previous context
   */
  function navigateBack() {
    if (navigationHistory.value.length === 0) {
      router.back();
      return;
    }

    const lastContext = navigationHistory.value.pop();

    if (lastContext?.from === 'search') {
      // Restore search state
      searchStore.restoreContext();
      router.push({ name: 'Search' });
    } else if (lastContext?.from === 'graph') {
      // Restore graph state
      graphStore.restoreContext();
      router.push({ name: 'KnowledgeGraph' });
    }
  }

  /**
   * Check if user came from search
   */
  const isFromSearch = computed(() => route.query.from === 'search');

  /**
   * Check if user came from graph
   */
  const isFromGraph = computed(() => route.query.from === 'graph');

  /**
   * Get back button label based on context
   */
  const backButtonLabel = computed(() => {
    if (isFromSearch.value) {
      return `Back to search: "${route.query.backQuery}"`;
    } else if (isFromGraph.value) {
      return 'Back to knowledge graph';
    }
    return 'Back';
  });

  return {
    selectedContentId,
    navigationHistory,
    navigateToGraph,
    navigateToSearch,
    navigateBack,
    isFromSearch,
    isFromGraph,
    backButtonLabel
  };
}
```

### 3.2 Enhanced Pinia Stores

#### search.js - Add Context Saving
```javascript
// src/neurogarden/src/stores/search.js

export const useSearchStore = defineStore('search', () => {
  // ... existing state ...

  const savedContext = ref(null);

  /**
   * Save current search context for later restoration
   */
  function saveContext() {
    savedContext.value = {
      query: query.value,
      page: currentPage.value,
      filters: { ...filters.value },
      results: [...results.value],
      timestamp: Date.now()
    };

    // Also save to sessionStorage for persistence
    sessionStorage.setItem('search_context', JSON.stringify(savedContext.value));
  }

  /**
   * Restore previously saved search context
   */
  function restoreContext() {
    let context = savedContext.value;

    // Try sessionStorage if no in-memory context
    if (!context) {
      const stored = sessionStorage.getItem('search_context');
      if (stored) {
        context = JSON.parse(stored);
      }
    }

    if (context) {
      query.value = context.query;
      currentPage.value = context.page;
      filters.value = { ...context.filters };
      results.value = [...context.results];
    }
  }

  return {
    // ... existing exports ...
    savedContext,
    saveContext,
    restoreContext
  };
});
```

#### knowledgeGraph.js - Add Context Saving
```javascript
// src/neurogarden/src/stores/knowledgeGraph.js

export const useKnowledgeGraphStore = defineStore('knowledgeGraph', () => {
  // ... existing state ...

  const savedContext = ref(null);

  /**
   * Save current graph context for later restoration
   */
  function saveContext(context = {}) {
    savedContext.value = {
      centerNode: context.centerNode || selectedNode.value?.id,
      zoom: context.zoom || currentZoom.value,
      filters: context.filters || { ...activeFilters.value },
      layout: graphLayout.value,
      timestamp: Date.now()
    };

    sessionStorage.setItem('graph_context', JSON.stringify(savedContext.value));
  }

  /**
   * Restore previously saved graph context
   */
  function restoreContext() {
    let context = savedContext.value;

    if (!context) {
      const stored = sessionStorage.getItem('graph_context');
      if (stored) {
        context = JSON.parse(stored);
      }
    }

    if (context) {
      if (context.centerNode) {
        centerOnNode(context.centerNode);
      }
      if (context.zoom) {
        setZoom(context.zoom);
      }
      if (context.filters) {
        updateFilters(context.filters);
      }
      if (context.layout) {
        setGraphLayout(context.layout);
      }
    }
  }

  return {
    // ... existing exports ...
    savedContext,
    saveContext,
    restoreContext
  };
});
```

---

## 4. Performance Optimizations

### 4.1 Lazy Loading Strategy

**Problem:** Loading full graph data for every search result is expensive.

**Solution:** Progressive enhancement with lazy loading.

```typescript
// src/neurogarden/src/composables/useLazyGraphData.ts

export function useLazyGraphData(contentId: string, options = {}) {
  const { autoLoad = false, maxNodes = 10 } = options;

  const graphData = ref(null);
  const loading = ref(false);
  const error = ref(null);
  const isLoaded = ref(false);

  /**
   * Load graph data only when needed
   */
  async function loadGraphData() {
    if (isLoaded.value) return graphData.value;

    loading.value = true;
    error.value = null;

    try {
      // Check cache first
      const cacheKey = `graph:${contentId}:mini`;
      const cached = sessionStorage.getItem(cacheKey);

      if (cached) {
        graphData.value = JSON.parse(cached);
        isLoaded.value = true;
        loading.value = false;
        return graphData.value;
      }

      // Load from API
      const response = await apiClient.getKnowledgeGraph(contentId, 1, maxNodes);
      graphData.value = response;
      isLoaded.value = true;

      // Cache for 5 minutes
      sessionStorage.setItem(cacheKey, JSON.stringify(response));
      setTimeout(() => {
        sessionStorage.removeItem(cacheKey);
      }, 5 * 60 * 1000);

      return graphData.value;
    } catch (err) {
      error.value = err;
      throw err;
    } finally {
      loading.value = false;
    }
  }

  // Auto-load if requested
  if (autoLoad) {
    loadGraphData();
  }

  return {
    graphData,
    loading,
    error,
    isLoaded,
    loadGraphData
  };
}
```

### 4.2 Intersection Observer for Mini Graphs

Only load mini graph data when search results are in viewport.

```vue
<!-- SearchResults.vue -->
<script setup>
import { ref, onMounted } from 'vue';
import { useLazyGraphData } from '@/composables/useLazyGraphData';

const props = defineProps(['result']);

const containerRef = ref(null);
const shouldLoadGraph = ref(false);

onMounted(() => {
  // Create intersection observer
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          shouldLoadGraph.value = true;
          observer.disconnect(); // Load once
        }
      });
    },
    { threshold: 0.1 }
  );

  if (containerRef.value) {
    observer.observe(containerRef.value);
  }
});
</script>

<template>
  <article ref="containerRef" class="search-result">
    <!-- ... result content ... -->

    <KnowledgeGraphMini
      v-if="shouldLoadGraph && result.graph_node_count > 0"
      :content-id="result.document_id"
    />
  </article>
</template>
```

### 4.3 Shared Redis Cache

Configure both search and graph APIs to use the same Redis cache layer with shared keys.

```python
# src/cortex/api/services/cache_manager.py

class IntegratedCacheManager:
    """Unified cache manager for search and graph features"""

    def __init__(self, redis_client):
        self.redis = redis_client
        self.default_ttl = 300  # 5 minutes

    async def cache_graph_metadata(self, document_id: str, metadata: dict):
        """Cache graph metadata for search results"""
        key = f"graph:meta:{document_id}"
        await self.redis.setex(
            key,
            self.default_ttl,
            json.dumps(metadata)
        )

    async def get_graph_metadata(self, document_id: str) -> dict | None:
        """Get cached graph metadata"""
        key = f"graph:meta:{document_id}"
        cached = await self.redis.get(key)
        return json.loads(cached) if cached else None

    async def cache_search_results(self, query_hash: str, results: list):
        """Cache search results"""
        key = f"search:results:{query_hash}"
        await self.redis.setex(
            key,
            self.default_ttl,
            json.dumps(results)
        )

    async def invalidate_document_cache(self, document_id: str):
        """Invalidate all cache entries for a document"""
        patterns = [
            f"graph:*:{document_id}",
            f"search:*:{document_id}",
            f"graph:meta:{document_id}"
        ]

        for pattern in patterns:
            keys = await self.redis.keys(pattern)
            if keys:
                await self.redis.delete(*keys)
```

---

## 5. API Integration Points

### 5.1 New Combined Endpoint

Create a single endpoint that returns both search results and graph metadata.

```python
# src/cortex/api/routes/search_graph_combined.py

@router.post("/search/with-graph", response_model=EnrichedSearchResponse)
async def search_with_graph_enrichment(
    query: str,
    page: int = 1,
    page_size: int = 20,
    include_graph_preview: bool = True,
    max_preview_nodes: int = 10
):
    """
    Search with automatic graph enrichment.

    Returns search results with embedded graph preview data
    for seamless frontend integration.
    """

    start_time = time.time()

    # 1. Perform search
    search_results = await perform_full_text_search(
        query, page, page_size
    )

    if not include_graph_preview:
        return search_results

    # 2. Enrich with graph data (parallel)
    enriched_results = []

    async def enrich_result(result):
        try:
            # Get graph metadata
            graph_meta = await get_graph_metadata(result.document_id)

            if graph_meta['node_count'] > 0:
                # Load mini graph
                mini_graph = await load_mini_graph(
                    result.document_id,
                    max_nodes=max_preview_nodes
                )

                result.graph_data = {
                    'node_count': graph_meta['node_count'],
                    'edge_count': graph_meta['edge_count'],
                    'preview_nodes': mini_graph['nodes'],
                    'preview_edges': mini_graph['edges']
                }
        except Exception as e:
            logger.error(f"Failed to enrich result {result.document_id}: {e}")
            result.graph_data = None

        return result

    # Process in parallel
    enriched_results = await asyncio.gather(*[
        enrich_result(result) for result in search_results.results
    ])

    # 3. Return enriched response
    return EnrichedSearchResponse(
        query=query,
        results=enriched_results,
        total_found=search_results.total_found,
        page=page,
        page_size=page_size,
        search_time_ms=(time.time() - start_time) * 1000,
        graph_enriched=True
    )
```

### 5.2 Related Documents Endpoint

```python
# src/cortex/api/routes/knowledge_graph.py

@router.get("/nodes/{node_id}/related-documents")
async def get_related_documents(
    node_id: str,
    limit: int = 20,
    include_search_scores: bool = True
):
    """
    Get documents related to a graph node.

    Returns search-compatible results for seamless integration.
    Optionally includes search relevance scores.
    """

    async with get_neo4j_driver() as driver:
        # Get connected documents
        result = await driver.execute_query(
            """
            MATCH (n {id: $node_id})-[r]-(d:Document)
            OPTIONAL MATCH (d)-[r2]-(other)
            WITH d, type(r) as rel_type, r.weight as weight,
                 count(DISTINCT other) as connection_count
            RETURN d.id as document_id,
                   d.title as title,
                   d.created_at as created_at,
                   rel_type,
                   weight,
                   connection_count
            ORDER BY weight DESC, connection_count DESC
            LIMIT $limit
            """,
            node_id=node_id,
            limit=limit
        )

        documents = []
        for record in result:
            doc = {
                "document_id": record["document_id"],
                "title": record["title"],
                "excerpt": f"Connected via {record['rel_type']}",
                "relevance": record["weight"],
                "graph_node_count": record["connection_count"],
                "source_type": "graph_relation",
                "created_at": record["created_at"]
            }

            # Optionally add search scores
            if include_search_scores:
                # Calculate pseudo-search score based on graph metrics
                doc["search_score"] = calculate_search_score(
                    record["weight"],
                    record["connection_count"]
                )

            documents.append(doc)

        return {
            "results": documents,
            "total_found": len(documents),
            "query_type": "graph_node",
            "node_id": node_id,
            "search_compatible": True
        }
```

---

## 6. UX Recommendations

### 6.1 Visual Continuity

**Color Coding:**
- Use same color palette for node types in both features
- Search highlights match graph node colors
- Consistent iconography (document, concept, entity)

```css
/* Shared color variables */
:root {
  --node-document: #3b82f6;
  --node-concept: #8b5cf6;
  --node-entity: #10b981;
  --node-relationship: #f59e0b;

  --highlight-primary: #eff6ff;
  --highlight-secondary: #f3e8ff;
}

/* Search highlighting */
.search-highlight {
  background-color: var(--highlight-primary);
  color: var(--node-document);
  font-weight: 600;
}

/* Graph node styling */
.graph-node-document {
  fill: var(--node-document);
}

.graph-node-concept {
  fill: var(--node-concept);
}
```

### 6.2 Keyboard Shortcuts

Implement global keyboard shortcuts for seamless navigation.

```typescript
// src/neurogarden/src/composables/useKeyboardShortcuts.ts

export function useKeyboardShortcuts() {
  const router = useRouter();

  onMounted(() => {
    window.addEventListener('keydown', handleKeydown);
  });

  onUnmounted(() => {
    window.removeEventListener('keydown', handleKeydown);
  });

  function handleKeydown(event: KeyboardEvent) {
    // Cmd/Ctrl + K: Open search
    if ((event.metaKey || event.ctrlKey) && event.key === 'k') {
      event.preventDefault();
      router.push({ name: 'Search' });
    }

    // Cmd/Ctrl + G: Open knowledge graph
    if ((event.metaKey || event.ctrlKey) && event.key === 'g') {
      event.preventDefault();
      router.push({ name: 'KnowledgeGraph' });
    }

    // Alt + Left: Navigate back
    if (event.altKey && event.key === 'ArrowLeft') {
      event.preventDefault();
      router.back();
    }

    // Alt + S: Switch between search and graph
    if (event.altKey && event.key === 's') {
      event.preventDefault();
      const currentRoute = router.currentRoute.value.name;

      if (currentRoute === 'Search') {
        router.push({ name: 'KnowledgeGraph' });
      } else if (currentRoute === 'KnowledgeGraph') {
        router.push({ name: 'Search' });
      }
    }
  }
}
```

### 6.3 Loading States

Provide clear feedback during graph enrichment.

```vue
<!-- SearchResults.vue -->
<template>
  <article class="search-result">
    <div class="result-content">
      <h3>{{ result.title }}</h3>
      <p>{{ result.excerpt }}</p>
    </div>

    <!-- Graph preview with loading state -->
    <div class="graph-preview-container">
      <div v-if="loadingGraph" class="graph-loading">
        <div class="spinner-small"></div>
        <span>Loading connections...</span>
      </div>

      <KnowledgeGraphMini
        v-else-if="graphData"
        :data="graphData"
        @click="viewInGraph"
      />

      <button
        v-else-if="result.graph_node_count > 0"
        @click="loadGraph"
        class="load-graph-btn"
      >
        Load {{ result.graph_node_count }} connections
      </button>
    </div>
  </article>
</template>
```

### 6.4 Accessibility

Ensure integration features are fully accessible.

```vue
<!-- Integration-specific ARIA labels -->
<template>
  <div role="region" aria-label="Search and knowledge graph integration">
    <!-- Back navigation -->
    <nav aria-label="Integration navigation">
      <button
        @click="navigateBack"
        :aria-label="backButtonLabel"
      >
        <svg aria-hidden="true"><!-- Back icon --></svg>
        {{ backButtonLabel }}
      </button>
    </nav>

    <!-- Context indicator -->
    <div
      v-if="isFromSearch"
      role="status"
      aria-live="polite"
      aria-atomic="true"
      class="context-indicator"
    >
      Viewing knowledge graph from search: "{{ searchQuery }}"
    </div>

    <!-- Mini graph accessibility -->
    <button
      @click="openFullGraph"
      :aria-label="`View full knowledge graph with ${nodeCount} nodes and ${edgeCount} connections`"
      :aria-describedby="`graph-preview-${contentId}`"
    >
      <KnowledgeGraphMini :content-id="contentId" />
    </button>
    <div :id="`graph-preview-${contentId}`" class="sr-only">
      Graph preview showing {{ nodeCount }} connected concepts
    </div>
  </div>
</template>
```

---

## 7. Implementation Roadmap

### Phase 1: Basic Navigation (4 hours)
**Goal:** Enable basic navigation between search and graph.

**Tasks:**
1. ✅ Add "View in Graph" button to search results
2. ✅ Add "Search related" to graph node context menu
3. ✅ Create `useSearchGraphIntegration` composable
4. ✅ Implement context saving in both stores
5. ✅ Add back navigation with context restoration

**Deliverables:**
- Users can navigate from search result to graph
- Users can search from graph node
- Back button restores previous state

---

### Phase 2: Mini Graph Preview (4 hours)
**Goal:** Show graph previews in search results.

**Tasks:**
1. ✅ Create `KnowledgeGraphMini` component
2. ✅ Implement mini graph renderer (canvas-based)
3. ✅ Add lazy loading with Intersection Observer
4. ✅ Integrate mini graphs into search results
5. ✅ Add loading states and error handling

**Deliverables:**
- Search results show mini graph thumbnails
- Graphs load only when visible
- Click mini graph to open full view

---

### Phase 3: API Integration (3 hours)
**Goal:** Backend support for integrated features.

**Tasks:**
1. ✅ Add graph metadata to search results
2. ✅ Create `/nodes/{id}/related-documents` endpoint
3. ✅ Implement Redis caching for graph metadata
4. ✅ Add `/search/with-graph` combined endpoint
5. ✅ Update API client with new methods

**Deliverables:**
- Search API returns graph metadata
- Graph API provides search-compatible results
- Shared caching layer improves performance

---

### Phase 4: Unified Sidebar (3 hours)
**Goal:** Create consistent sidebar UI across both features.

**Tasks:**
1. ✅ Create `UnifiedSidebar` component
2. ✅ Implement tab switching logic
3. ✅ Integrate SearchFilters and GraphControls
4. ✅ Add keyboard shortcuts (Alt+S to switch)
5. ✅ Test responsive behavior

**Deliverables:**
- Consistent sidebar with search and graph tabs
- Smooth tab switching with state preservation
- Keyboard navigation support

---

### Phase 5: Smart Recommendations (2 hours)
**Goal:** Proactive discovery suggestions.

**Tasks:**
1. ✅ Add "Explore connections" section to search view
2. ✅ Add "Related searches" section to graph view
3. ✅ Implement recommendation algorithm
4. ✅ Create recommendation card components
5. ✅ Track recommendation clicks for analytics

**Deliverables:**
- Search shows exploration suggestions
- Graph shows related search suggestions
- Recommendations are contextually relevant

---

## 8. Testing Strategy

### 8.1 Integration Tests

```typescript
// tests/integration/search-graph-integration.test.ts

describe('Search-Graph Integration', () => {
  test('Navigate from search result to knowledge graph', async () => {
    // Perform search
    await searchStore.performSearch('machine learning');

    // Click "View in Graph" on first result
    const firstResult = searchStore.results[0];
    await navigateToGraph(firstResult.document_id);

    // Verify navigation
    expect(router.currentRoute.value.name).toBe('KnowledgeGraph');
    expect(router.currentRoute.value.params.contentId).toBe(firstResult.document_id);

    // Verify search context is saved
    expect(searchStore.savedContext).toBeTruthy();
    expect(searchStore.savedContext.query).toBe('machine learning');
  });

  test('Search from graph node', async () => {
    // Load graph
    await graphStore.loadGraph('content-id-123');

    // Select a node
    const node = graphStore.nodes[0];
    await graphStore.selectNode(node);

    // Search related documents
    await navigateToSearch(node.label);

    // Verify navigation
    expect(router.currentRoute.value.name).toBe('Search');
    expect(router.currentRoute.value.query.q).toBe(node.label);

    // Verify graph context is saved
    expect(graphStore.savedContext).toBeTruthy();
  });

  test('Back navigation restores context', async () => {
    // Start from search
    await searchStore.performSearch('neural networks');
    const originalPage = searchStore.currentPage;

    // Navigate to graph
    await navigateToGraph('content-id-456');

    // Navigate back
    await navigateBack();

    // Verify search state is restored
    expect(router.currentRoute.value.name).toBe('Search');
    expect(searchStore.query).toBe('neural networks');
    expect(searchStore.currentPage).toBe(originalPage);
  });

  test('Mini graph loads lazily', async () => {
    // Render search results
    await searchStore.performSearch('testing');

    // Mini graph should not be loaded initially
    expect(graphStore.nodes.length).toBe(0);

    // Scroll result into view
    const result = screen.getByTestId('search-result-0');
    result.scrollIntoView();

    // Wait for intersection observer
    await waitFor(() => {
      expect(graphStore.nodes.length).toBeGreaterThan(0);
    });
  });
});
```

### 8.2 E2E Tests

```typescript
// tests/e2e/search-graph-workflow.spec.ts

import { test, expect } from '@playwright/test';

test.describe('Search-Graph Workflow', () => {
  test('Complete user journey: search → graph → back', async ({ page }) => {
    // Navigate to search
    await page.goto('http://localhost:5173/search');

    // Perform search
    await page.fill('[data-testid="search-input"]', 'artificial intelligence');
    await page.click('[data-testid="search-submit"]');

    // Wait for results
    await expect(page.locator('.search-result')).toHaveCount(20);

    // Click "View in Graph" on first result
    await page.click('[data-testid="view-in-graph-0"]');

    // Verify graph loads
    await expect(page.locator('.knowledge-graph-explorer')).toBeVisible();
    await expect(page.locator('canvas')).toBeVisible();

    // Verify back button shows context
    const backButton = page.locator('[data-testid="back-button"]');
    await expect(backButton).toContainText('artificial intelligence');

    // Click back
    await backButton.click();

    // Verify returned to search with same results
    await expect(page.locator('.search-result')).toHaveCount(20);
    await expect(page.locator('[data-testid="search-input"]')).toHaveValue('artificial intelligence');
  });

  test('Mini graph preview interaction', async ({ page }) => {
    await page.goto('http://localhost:5173/search?q=knowledge+graph');

    // Wait for mini graph to load
    await expect(page.locator('.mini-graph').first()).toBeVisible();

    // Hover to see tooltip
    await page.hover('.mini-graph');
    await expect(page.locator('.graph-tooltip')).toBeVisible();

    // Click to open full graph
    await page.click('.mini-graph');

    // Verify full graph opens
    await expect(page).toHaveURL(/\/explorer\/[0-9a-f-]+/);
  });

  test('Unified sidebar tab switching', async ({ page }) => {
    await page.goto('http://localhost:5173/search');

    // Verify search tab is active
    await expect(page.locator('[data-testid="tab-search"]')).toHaveClass(/tab-active/);

    // Switch to graph tab
    await page.click('[data-testid="tab-graph"]');

    // Verify graph tab is active
    await expect(page.locator('[data-testid="tab-graph"]')).toHaveClass(/tab-active/);

    // Verify graph controls are visible
    await expect(page.locator('.graph-controls')).toBeVisible();

    // Switch back to search
    await page.click('[data-testid="tab-search"]');
    await expect(page.locator('.search-filters')).toBeVisible();
  });
});
```

---

## 9. Performance Metrics

### 9.1 Target Metrics

| Metric | Target | Measurement |
|--------|--------|-------------|
| **Search → Graph navigation** | <500ms | Time from click to graph load |
| **Mini graph render** | <200ms | Time to render mini graph thumbnail |
| **Graph → Search navigation** | <300ms | Time from node click to search results |
| **Back navigation** | <100ms | Time to restore previous state |
| **Graph metadata enrichment** | <1s | Time to enrich 20 search results |
| **Cache hit rate** | >80% | Redis cache effectiveness |

### 9.2 Performance Monitoring

```typescript
// src/neurogarden/src/composables/useIntegrationMetrics.ts

export function useIntegrationMetrics() {
  function trackNavigation(from: string, to: string, duration: number) {
    // Send to analytics
    analytics.track('integration_navigation', {
      from,
      to,
      duration_ms: duration,
      timestamp: Date.now()
    });

    // Log slow navigations
    if (duration > 500) {
      console.warn(`Slow navigation: ${from} → ${to} took ${duration}ms`);
    }
  }

  function trackMiniGraphLoad(contentId: string, duration: number) {
    analytics.track('mini_graph_load', {
      content_id: contentId,
      duration_ms: duration
    });
  }

  function trackCacheHit(cacheKey: string, hit: boolean) {
    analytics.track('cache_access', {
      key: cacheKey,
      hit,
      timestamp: Date.now()
    });
  }

  return {
    trackNavigation,
    trackMiniGraphLoad,
    trackCacheHit
  };
}
```

---

## 10. Next Steps

### Immediate Actions (Week 1)
1. ✅ Implement Phase 1 (Basic Navigation)
2. ✅ Create integration composable
3. ✅ Add context saving to stores
4. ✅ Test navigation flows

### Short-term (Week 2-3)
5. ✅ Implement Phase 2 (Mini Graph Preview)
6. ✅ Implement Phase 3 (API Integration)
7. ✅ Create unified sidebar
8. ✅ Add keyboard shortcuts

### Medium-term (Month 2)
9. ✅ Implement smart recommendations
10. ✅ Performance optimization
11. ✅ Comprehensive E2E tests
12. ✅ User feedback collection

---

## 11. Success Criteria

### User Experience
- ✅ Seamless navigation between search and graph (<2 clicks)
- ✅ Context preservation on back navigation (100%)
- ✅ Visual continuity across both features
- ✅ No loading delays perceived by users

### Technical
- ✅ All integration tests passing (100%)
- ✅ Performance targets met (see section 9.1)
- ✅ Cache hit rate >80%
- ✅ Zero breaking changes to existing features

### Business
- ✅ Increased user engagement with both features
- ✅ Reduced "dead ends" in user journeys
- ✅ Positive user feedback (NPS >8)
- ✅ Feature adoption rate >70%

---

## 12. Conclusion

The integration of SYNAP-57 (Search) and SYNAP-58 (Knowledge Graph Explorer) presents **excellent opportunities** for creating a unified, powerful exploration experience. Both features are:

✅ **Production-ready** with high code quality
✅ **Architecturally compatible** (Vue 3, Pinia, FastAPI)
✅ **Naturally complementary** (search finds content, graph shows connections)
✅ **Performance-optimized** (Redis caching, lazy loading)

**Recommended Priority:** HIGH
**Estimated Effort:** 12-16 hours
**Expected Impact:** High user engagement, reduced friction, powerful discovery workflows

The integration patterns outlined in this document provide a **clear roadmap** from basic navigation to advanced features like mini graph previews and smart recommendations. By implementing these touchpoints progressively, we can deliver immediate value while building toward a fully integrated experience.

---

**Document Metadata:**
- **Version:** 1.0
- **Date:** 2025-09-30
- **Author:** Integration Research Specialist
- **Status:** Ready for Implementation
- **Next Review:** After Phase 1 completion
