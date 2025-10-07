/**
 * Search-Knowledge Graph Integration Tests
 *
 * Tests the complete integration between Search and Knowledge Graph features:
 * - E2E user flows (search → graph, graph → search)
 * - Navigation state preservation
 * - Cross-feature data flow
 * - Combined filtering and exploration
 *
 * Target: 90%+ coverage for integration code
 * SYNAP-57 & SYNAP-58 Integration
 */

import { describe, it, expect, beforeEach, afterEach, vi } from '@jest/globals';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createRouter, createMemoryHistory } from 'vue-router';
import { useSearchStore } from '@/stores/search';
import { useKnowledgeGraphStore } from '@/stores/knowledgeGraph';
import SearchView from '@/views/SearchView.vue';
import KnowledgeGraphView from '@/views/KnowledgeGraphView.vue';

// Mock API client
vi.mock('@/services/api', () => ({
  default: {
    searchContent: vi.fn(),
    getKnowledgeGraph: vi.fn(),
    getNodeDetails: vi.fn(),
    getNodeNeighbors: vi.fn(),
  }
}));

describe('Search-Knowledge Graph Integration', () => {
  let pinia;
  let router;
  let searchStore;
  let graphStore;

  beforeEach(() => {
    // Setup Pinia
    pinia = createPinia();
    setActivePinia(pinia);
    searchStore = useSearchStore();
    graphStore = useKnowledgeGraphStore();

    // Setup Router
    router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/search', component: SearchView },
        { path: '/knowledge-graph', component: KnowledgeGraphView },
        { path: '/reader/:id', component: { template: '<div>Reader</div>' } }
      ]
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('User Flow: Search to Knowledge Graph', () => {
    it('should navigate from search result to knowledge graph with context', async () => {
      const mockSearchResults = [
        {
          id: 'doc-1',
          title: 'Neural Pathways',
          content: 'Content about neural pathways...',
          pathways: 5,
          concepts: ['neuroscience', 'brain', 'cognition']
        }
      ];

      // 1. User performs search
      searchStore.results = mockSearchResults;
      searchStore.query = 'neural pathways';

      const wrapper = mount(SearchView, {
        global: {
          plugins: [pinia, router],
        }
      });

      await router.push('/search?q=neural+pathways');
      await router.isReady();

      // 2. User clicks "View in Knowledge Graph" button
      const graphButton = wrapper.find('[data-testid="view-in-graph-button"]');
      await graphButton.trigger('click');

      // 3. Should navigate to knowledge graph with search context
      expect(router.currentRoute.value.path).toBe('/knowledge-graph');
      expect(router.currentRoute.value.query).toMatchObject({
        from: 'search',
        query: 'neural pathways',
        documentId: 'doc-1'
      });

      // 4. Graph store should be initialized with search context
      expect(graphStore.searchContext).toEqual({
        query: 'neural pathways',
        documentId: 'doc-1',
        concepts: ['neuroscience', 'brain', 'cognition']
      });
    });

    it('should highlight search-related nodes in knowledge graph', async () => {
      // Setup search context
      searchStore.query = 'neural networks';
      searchStore.results = [
        { id: 'doc-1', concepts: ['neural', 'network', 'machine-learning'] }
      ];

      const wrapper = mount(KnowledgeGraphView, {
        global: {
          plugins: [pinia, router],
        }
      });

      await router.push({
        path: '/knowledge-graph',
        query: { from: 'search', query: 'neural networks' }
      });
      await router.isReady();

      // Graph should load with highlighted nodes
      await wrapper.vm.$nextTick();

      // Verify highlighted nodes
      const highlightedNodes = graphStore.nodes.filter(n => n.highlighted);
      expect(highlightedNodes.length).toBeGreaterThan(0);
      expect(highlightedNodes.some(n => n.label.includes('neural'))).toBe(true);
    });

    it('should preserve search filters when navigating to graph', async () => {
      // Setup search with filters
      searchStore.filters = {
        types: ['document'],
        dateRange: { from: '2024-01-01', to: '2024-12-31' },
        tags: ['neuroscience'],
        hasPathways: true
      };
      searchStore.query = 'cognition';

      await router.push({
        path: '/knowledge-graph',
        query: {
          from: 'search',
          types: 'document',
          tags: 'neuroscience',
          hasPathways: 'true'
        }
      });
      await router.isReady();

      // Graph should apply search filters
      expect(graphStore.filters).toMatchObject({
        types: ['document'],
        tags: ['neuroscience']
      });
    });
  });

  describe('User Flow: Knowledge Graph to Search', () => {
    it('should navigate from graph node to search results', async () => {
      // Setup knowledge graph with node
      graphStore.selectedNode = {
        id: 'node-1',
        label: 'Neural Networks',
        type: 'concept',
        documentCount: 10
      };

      const wrapper = mount(KnowledgeGraphView, {
        global: {
          plugins: [pinia, router],
        }
      });

      await router.push('/knowledge-graph');
      await router.isReady();

      // User clicks "Search documents" on node
      const searchButton = wrapper.find('[data-testid="node-search-button"]');
      await searchButton.trigger('click');

      // Should navigate to search with graph context
      expect(router.currentRoute.value.path).toBe('/search');
      expect(router.currentRoute.value.query).toMatchObject({
        from: 'graph',
        q: 'Neural Networks',
        nodeId: 'node-1'
      });

      // Search store should be initialized with graph context
      expect(searchStore.graphContext).toEqual({
        nodeId: 'node-1',
        nodeLabel: 'Neural Networks',
        nodeType: 'concept'
      });
    });

    it('should navigate from graph edge to relationship search', async () => {
      graphStore.selectedEdge = {
        id: 'edge-1',
        source: 'node-1',
        target: 'node-2',
        label: 'related_to',
        documentCount: 5
      };

      const wrapper = mount(KnowledgeGraphView, {
        global: {
          plugins: [pinia, router],
        }
      });

      await router.push('/knowledge-graph');
      await router.isReady();

      // User clicks "Search relationship" on edge
      const searchButton = wrapper.find('[data-testid="edge-search-button"]');
      await searchButton.trigger('click');

      // Should navigate to search with relationship context
      expect(router.currentRoute.value.path).toBe('/search');
      expect(router.currentRoute.value.query).toMatchObject({
        from: 'graph',
        relationship: 'related_to',
        sourceNode: 'node-1',
        targetNode: 'node-2'
      });
    });

    it('should preserve graph state when returning from search', async () => {
      // Setup graph state
      graphStore.zoomLevel = 1.5;
      graphStore.centerPosition = { x: 100, y: 200 };
      graphStore.selectedFilters = {
        nodeTypes: ['concept', 'entity'],
        edgeTypes: ['related_to']
      };

      await router.push('/knowledge-graph');
      await router.isReady();

      // Navigate to search
      await router.push({
        path: '/search',
        query: { from: 'graph', backUrl: '/knowledge-graph' }
      });
      await router.isReady();

      // Navigate back to graph
      await router.push('/knowledge-graph');
      await router.isReady();

      // Graph state should be restored
      expect(graphStore.zoomLevel).toBe(1.5);
      expect(graphStore.centerPosition).toEqual({ x: 100, y: 200 });
      expect(graphStore.selectedFilters).toMatchObject({
        nodeTypes: ['concept', 'entity'],
        edgeTypes: ['related_to']
      });
    });
  });

  describe('Cross-Feature Data Flow', () => {
    it('should sync search results with graph node highlighting', async () => {
      // Perform search
      searchStore.query = 'machine learning';
      searchStore.results = [
        { id: 'doc-1', concepts: ['machine-learning', 'ai', 'neural-networks'] },
        { id: 'doc-2', concepts: ['supervised-learning', 'classification'] }
      ];

      // Load knowledge graph
      await graphStore.loadGraph();

      // Graph nodes matching search concepts should be highlighted
      const highlightedConcepts = graphStore.nodes.filter(n =>
        n.highlighted &&
        ['machine-learning', 'ai', 'neural-networks', 'supervised-learning', 'classification']
          .includes(n.id)
      );

      expect(highlightedConcepts.length).toBeGreaterThan(0);
    });

    it('should update search results when graph filters change', async () => {
      // Setup initial search
      searchStore.query = 'neuroscience';
      await searchStore.performSearch();

      // Apply graph filters
      graphStore.filters = {
        nodeTypes: ['concept'],
        minConnections: 3
      };

      // Sync filters to search
      await searchStore.searchWithFilters({
        conceptFilter: true,
        minPathways: 3
      });

      // Search should be re-executed with graph constraints
      expect(searchStore.filters.minPathways).toBe(3);
      expect(searchStore.results.every(r => r.pathways >= 3)).toBe(true);
    });

    it('should sync selected document between search and graph', async () => {
      // User selects document in search
      searchStore.selectedResult = {
        id: 'doc-1',
        title: 'Neural Networks',
        concepts: ['neural', 'network', 'deep-learning']
      };

      // Navigate to graph with selected document
      await router.push({
        path: '/knowledge-graph',
        query: { from: 'search', documentId: 'doc-1' }
      });
      await router.isReady();

      // Graph should center on document's concepts
      expect(graphStore.centerNode).toBeDefined();
      expect(graphStore.centerNode.documentId).toBe('doc-1');

      // Related concept nodes should be visible
      const relatedNodes = graphStore.visibleNodes.filter(n =>
        ['neural', 'network', 'deep-learning'].some(c => n.label.includes(c))
      );
      expect(relatedNodes.length).toBeGreaterThan(0);
    });

    it('should update search facets based on graph exploration', async () => {
      // User explores graph neighborhood
      graphStore.selectedNode = { id: 'node-1', label: 'Cognition' };
      await graphStore.loadNeighbors('node-1', 2); // 2 hops

      // Get all concepts in neighborhood
      const neighborhoodConcepts = graphStore.getNeighborhoodConcepts();

      // Navigate to search with neighborhood context
      await router.push({
        path: '/search',
        query: {
          from: 'graph',
          concepts: neighborhoodConcepts.join(',')
        }
      });
      await router.isReady();

      // Search facets should be updated with neighborhood concepts
      expect(searchStore.availableFacets.concepts).toEqual(
        expect.arrayContaining(neighborhoodConcepts)
      );
    });
  });

  describe('Navigation State Preservation', () => {
    it('should preserve scroll position when navigating between features', async () => {
      // Setup search with scroll position
      const wrapper = mount(SearchView, {
        global: {
          plugins: [pinia, router],
        }
      });

      await router.push('/search');
      await router.isReady();

      // Simulate scroll
      const scrollContainer = wrapper.find('[data-testid="search-results"]');
      scrollContainer.element.scrollTop = 500;

      // Save scroll position
      searchStore.scrollPosition = 500;

      // Navigate to graph
      await router.push('/knowledge-graph');
      await router.isReady();

      // Navigate back to search
      await router.push('/search');
      await router.isReady();

      // Scroll position should be restored
      await wrapper.vm.$nextTick();
      expect(searchStore.scrollPosition).toBe(500);
    });

    it('should preserve search query history across navigation', async () => {
      // Perform multiple searches
      await searchStore.performSearch('neural networks');
      await searchStore.performSearch('machine learning');
      await searchStore.performSearch('deep learning');

      // Navigate to graph
      await router.push('/knowledge-graph');
      await router.isReady();

      // Navigate back to search
      await router.push('/search');
      await router.isReady();

      // Search history should be preserved
      expect(searchStore.searchHistory).toEqual([
        'deep learning',
        'machine learning',
        'neural networks'
      ]);
    });

    it('should preserve graph layout when returning from search', async () => {
      // Setup graph layout
      graphStore.layout = 'force-directed';
      graphStore.layoutParams = {
        linkDistance: 100,
        chargeStrength: -300
      };

      await router.push('/knowledge-graph');
      await router.isReady();

      // Navigate to search
      await router.push('/search');
      await router.isReady();

      // Navigate back to graph
      await router.push('/knowledge-graph');
      await router.isReady();

      // Layout should be preserved
      expect(graphStore.layout).toBe('force-directed');
      expect(graphStore.layoutParams).toEqual({
        linkDistance: 100,
        chargeStrength: -300
      });
    });

    it('should maintain breadcrumb navigation trail', async () => {
      // Start at search
      await router.push('/search?q=test');
      await router.isReady();

      // Navigate to graph from search
      await router.push({
        path: '/knowledge-graph',
        query: { from: 'search', backUrl: '/search?q=test' }
      });
      await router.isReady();

      // Navigate to reader from graph
      await router.push({
        path: '/reader/1',
        query: { from: 'graph', backUrl: '/knowledge-graph' }
      });
      await router.isReady();

      // Breadcrumb trail should exist
      const breadcrumbs = router.currentRoute.value.meta.breadcrumbs;
      expect(breadcrumbs).toEqual([
        { name: 'Search', path: '/search?q=test' },
        { name: 'Knowledge Graph', path: '/knowledge-graph' },
        { name: 'Reader', path: '/reader/1' }
      ]);
    });
  });

  describe('Combined Filtering', () => {
    it('should apply both search and graph filters simultaneously', async () => {
      // Setup search filters
      searchStore.filters = {
        types: ['document', 'article'],
        dateRange: { from: '2024-01-01', to: '2024-12-31' },
        hasPathways: true
      };

      // Setup graph filters
      graphStore.filters = {
        nodeTypes: ['concept', 'entity'],
        minConnections: 5,
        edgeStrength: { min: 0.5, max: 1.0 }
      };

      // Perform combined search
      await searchStore.performSearch('neuroscience', 1);

      // Results should match both filter sets
      const results = searchStore.results;
      expect(results.every(r =>
        ['document', 'article'].includes(r.type) &&
        r.pathways > 0 &&
        r.concepts.length >= 5
      )).toBe(true);
    });

    it('should update graph visualization based on search filters', async () => {
      // Apply search filters
      searchStore.filters = {
        tags: ['neuroscience', 'ai'],
        minPathways: 3
      };

      await searchStore.performSearch('cognition');

      // Navigate to graph with search filters
      await router.push({
        path: '/knowledge-graph',
        query: {
          from: 'search',
          tags: 'neuroscience,ai',
          minPathways: '3'
        }
      });
      await router.isReady();

      // Graph should only show nodes matching search filters
      const visibleNodes = graphStore.visibleNodes;
      expect(visibleNodes.every(n =>
        n.tags?.some(t => ['neuroscience', 'ai'].includes(t)) &&
        n.connectionCount >= 3
      )).toBe(true);
    });

    it('should sync filter changes between features', async () => {
      // Start with search
      await router.push('/search');
      await router.isReady();

      // Apply search filter
      searchStore.updateFilters({ types: ['document'] });

      // Navigate to graph
      await router.push({
        path: '/knowledge-graph',
        query: { from: 'search', types: 'document' }
      });
      await router.isReady();

      // Graph filters should reflect search filters
      expect(graphStore.filters.documentTypes).toContain('document');

      // Change graph filter
      graphStore.updateFilters({ nodeTypes: ['concept'] });

      // Navigate back to search
      await router.push({
        path: '/search',
        query: { from: 'graph', nodeTypes: 'concept' }
      });
      await router.isReady();

      // Search filters should be updated
      expect(searchStore.filters.conceptFilter).toBe(true);
    });
  });

  describe('Performance Integration', () => {
    it('should debounce search queries when typing in graph', async () => {
      vi.useFakeTimers();

      const wrapper = mount(KnowledgeGraphView, {
        global: {
          plugins: [pinia, router],
        }
      });

      await router.push('/knowledge-graph');
      await router.isReady();

      // Simulate rapid typing in graph search
      const searchInput = wrapper.find('[data-testid="graph-search-input"]');
      await searchInput.setValue('n');
      await searchInput.setValue('ne');
      await searchInput.setValue('neu');
      await searchInput.setValue('neur');
      await searchInput.setValue('neuro');

      // Should not trigger search immediately
      expect(graphStore.searchNodes).not.toHaveBeenCalled();

      // After debounce delay
      vi.advanceTimersByTime(300);

      // Should trigger search once
      expect(graphStore.searchNodes).toHaveBeenCalledTimes(1);
      expect(graphStore.searchNodes).toHaveBeenCalledWith('neuro');

      vi.useRealTimers();
    });

    it('should cache graph data when navigating from search', async () => {
      const cacheKey = 'graph-data-neuroscience';

      // Load graph from search
      await router.push({
        path: '/knowledge-graph',
        query: { from: 'search', q: 'neuroscience' }
      });
      await router.isReady();

      await graphStore.loadGraph();

      // Graph data should be cached
      expect(graphStore.cache.has(cacheKey)).toBe(true);

      // Navigate back to search
      await router.push('/search');
      await router.isReady();

      // Return to graph
      await router.push({
        path: '/knowledge-graph',
        query: { from: 'search', q: 'neuroscience' }
      });
      await router.isReady();

      // Should use cached data
      expect(graphStore.cache.get(cacheKey)).toBeDefined();
    });

    it('should lazy load graph nodes when panning from search results', async () => {
      // Setup search results with many concepts
      searchStore.results = Array(100).fill(null).map((_, i) => ({
        id: `doc-${i}`,
        concepts: [`concept-${i}`, `concept-${i+1}`]
      }));

      await router.push({
        path: '/knowledge-graph',
        query: { from: 'search', q: 'test' }
      });
      await router.isReady();

      // Initially only load visible nodes
      expect(graphStore.nodes.length).toBeLessThan(100);

      // Simulate panning
      await graphStore.panViewport({ x: 500, y: 500 });

      // Additional nodes should be lazy loaded
      expect(graphStore.nodes.length).toBeGreaterThan(50);
    });
  });

  describe('Error Handling Integration', () => {
    it('should handle search errors gracefully in graph context', async () => {
      // Mock search error
      searchStore.performSearch = vi.fn().mockRejectedValue(
        new Error('Search service unavailable')
      );

      await router.push({
        path: '/knowledge-graph',
        query: { from: 'search', q: 'test' }
      });
      await router.isReady();

      const wrapper = mount(KnowledgeGraphView, {
        global: {
          plugins: [pinia, router],
        }
      });

      // Try to search from graph
      const searchButton = wrapper.find('[data-testid="graph-search-button"]');
      await searchButton.trigger('click');

      // Should show error message
      await wrapper.vm.$nextTick();
      expect(wrapper.text()).toContain('Search service unavailable');

      // Graph should remain functional
      expect(graphStore.nodes).toBeDefined();
      expect(graphStore.edges).toBeDefined();
    });

    it('should handle graph loading errors when navigating from search', async () => {
      // Mock graph error
      graphStore.loadGraph = vi.fn().mockRejectedValue(
        new Error('Knowledge graph unavailable')
      );

      await router.push({
        path: '/knowledge-graph',
        query: { from: 'search', q: 'test' }
      });
      await router.isReady();

      const wrapper = mount(KnowledgeGraphView, {
        global: {
          plugins: [pinia, router],
        }
      });

      // Should show error with fallback to search
      await wrapper.vm.$nextTick();
      expect(wrapper.text()).toContain('Knowledge graph unavailable');

      // Should offer return to search
      const backButton = wrapper.find('[data-testid="back-to-search-button"]');
      expect(backButton.exists()).toBe(true);
    });

    it('should recover from network errors during integration', async () => {
      let callCount = 0;

      // Mock intermittent network error
      searchStore.performSearch = vi.fn().mockImplementation(() => {
        callCount++;
        if (callCount === 1) {
          return Promise.reject(new Error('Network error'));
        }
        return Promise.resolve({ results: [], total: 0 });
      });

      await router.push('/search');
      await router.isReady();

      const wrapper = mount(SearchView, {
        global: {
          plugins: [pinia, router],
        }
      });

      // First attempt fails
      await wrapper.vm.performSearch('test');
      await wrapper.vm.$nextTick();

      expect(wrapper.text()).toContain('Network error');

      // Retry succeeds
      const retryButton = wrapper.find('[data-testid="retry-button"]');
      await retryButton.trigger('click');
      await wrapper.vm.$nextTick();

      expect(searchStore.error).toBe(null);
    });
  });

  describe('Analytics Integration', () => {
    it('should track user navigation flow from search to graph', async () => {
      const trackingSpy = vi.fn();
      window.analytics = { track: trackingSpy };

      // Navigate from search to graph
      await router.push('/search?q=test');
      await router.isReady();

      await router.push({
        path: '/knowledge-graph',
        query: { from: 'search', q: 'test' }
      });
      await router.isReady();

      // Should track navigation
      expect(trackingSpy).toHaveBeenCalledWith('navigate_search_to_graph', {
        query: 'test',
        resultCount: expect.any(Number)
      });
    });

    it('should track combined feature usage', async () => {
      const trackingSpy = vi.fn();
      window.analytics = { track: trackingSpy };

      // Use search
      await searchStore.performSearch('neuroscience');

      // Navigate to graph
      await router.push({
        path: '/knowledge-graph',
        query: { from: 'search' }
      });
      await router.isReady();

      // Use graph filters
      await graphStore.updateFilters({ nodeTypes: ['concept'] });

      // Should track combined usage
      expect(trackingSpy).toHaveBeenCalledWith('combined_feature_usage', {
        features: ['search', 'knowledge_graph'],
        searchQuery: 'neuroscience',
        graphFilters: { nodeTypes: ['concept'] }
      });
    });
  });
});
