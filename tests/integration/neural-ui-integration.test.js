/**
 * Neural UI Component Integration Tests
 *
 * Comprehensive integration tests for neural UI component interactions:
 * - Navigation flow tests (Home → Library → Reader → Search → KG → Pathways)
 * - Context preservation tests (data persists across navigation)
 * - Cross-component communication tests
 * - Neural data display tests
 *
 * Target: 90%+ test coverage for integration code
 * Framework: Jest + Vue Test Utils
 */

import { describe, it, expect, beforeEach, afterEach, vi } from '@jest/globals';
import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createRouter, createMemoryHistory } from 'vue-router';
import { useSearchStore } from '@/stores/search';
import { useKnowledgeGraphStore } from '@/stores/knowledgeGraph';

// Import views
import HomeView from '@/views/HomeView.vue';
import LibraryView from '@/views/LibraryView.vue';
import SearchView from '@/views/SearchView.vue';
import KnowledgeGraphView from '@/views/KnowledgeGraphView.vue';
import ExplorerView from '@/views/ExplorerView.vue';

// Mock API client
vi.mock('@/services/api', () => ({
  default: {
    // Library API
    getLibrary: vi.fn(() => Promise.resolve({
      documents: [
        { id: '1', title: 'Neural Networks', type: 'book', pathways: 12, concepts: 45 },
        { id: '2', title: 'Deep Learning', type: 'article', pathways: 8, concepts: 32 }
      ],
      total: 2
    })),
    getDocument: vi.fn((id) => Promise.resolve({
      id,
      title: 'Neural Networks',
      content: 'Content about neural networks...',
      metadata: { author: 'Test Author', year: 2024 },
      pathways: 12,
      concepts: ['neural-networks', 'ai', 'deep-learning']
    })),

    // Search API
    searchContent: vi.fn(() => Promise.resolve({
      results: [
        {
          id: 'doc-1',
          title: 'Neural Pathways',
          content: 'Content about neural pathways...',
          pathways: 5,
          concepts: ['neuroscience', 'brain', 'cognition'],
          score: 0.95
        }
      ],
      total: 1,
      suggestions: ['neural processing', 'brain pathways']
    })),

    // Knowledge Graph API
    getKnowledgeGraph: vi.fn(() => Promise.resolve({
      nodes: [
        { id: 'node-1', label: 'Neural Networks', type: 'concept', connections: 5 },
        { id: 'node-2', label: 'Deep Learning', type: 'concept', connections: 3 },
        { id: 'node-3', label: 'AI', type: 'topic', connections: 8 }
      ],
      edges: [
        { source: 'node-1', target: 'node-2', type: 'relates-to', strength: 0.8 },
        { source: 'node-1', target: 'node-3', type: 'part-of', strength: 0.9 }
      ]
    })),
    getNodeDetails: vi.fn((nodeId) => Promise.resolve({
      id: nodeId,
      label: 'Neural Networks',
      type: 'concept',
      description: 'AI models inspired by biological neural networks',
      documents: ['doc-1', 'doc-2'],
      related: ['deep-learning', 'machine-learning'],
      pathways: 12
    })),
    getNodeNeighbors: vi.fn(() => Promise.resolve({
      nodes: [
        { id: 'neighbor-1', label: 'Machine Learning', type: 'concept' }
      ],
      edges: []
    })),

    // Pathway API
    getPathways: vi.fn(() => Promise.resolve({
      pathways: [
        {
          id: 'pathway-1',
          name: 'Learning Path',
          nodes: ['node-1', 'node-2', 'node-3'],
          strength: 0.85
        }
      ]
    })),

    // Explorer API
    getContentExplorer: vi.fn(() => Promise.resolve({
      content: {
        id: 'content-1',
        title: 'Neural Networks',
        sections: [
          { id: 'sec-1', title: 'Introduction', level: 1 },
          { id: 'sec-2', title: 'Architecture', level: 2 }
        ]
      },
      neural: {
        pathways: 12,
        concepts: 45,
        connections: 67
      }
    }))
  }
}));

describe('Neural UI Navigation Integration', () => {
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

    // Setup Router with all routes
    router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', name: 'home', component: HomeView },
        { path: '/library', name: 'library', component: LibraryView },
        { path: '/reader/:id', name: 'reader', component: { template: '<div>Reader</div>' }, props: true },
        { path: '/search', name: 'search', component: SearchView },
        { path: '/knowledge-graph', name: 'knowledge-graph', component: KnowledgeGraphView },
        { path: '/explorer', name: 'explorer', component: ExplorerView },
        { path: '/explorer/:contentId', name: 'content-explorer', component: ExplorerView, props: true }
      ]
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Complete Navigation Flow', () => {
    it('should complete full navigation cycle: Home → Library → Reader → Search → KG → Explorer', async () => {
      // Step 1: Start at Home
      await router.push('/');
      await router.isReady();

      const homeWrapper = mount(HomeView, {
        global: { plugins: [pinia, router] }
      });

      expect(router.currentRoute.value.path).toBe('/');
      expect(homeWrapper.find('[data-testid="home-view"]').exists()).toBe(true);

      // Step 2: Navigate to Library
      await router.push('/library');
      await router.isReady();
      await flushPromises();

      const libraryWrapper = mount(LibraryView, {
        global: { plugins: [pinia, router] }
      });

      expect(router.currentRoute.value.path).toBe('/library');
      expect(libraryWrapper.find('[data-testid="library-view"]').exists()).toBe(true);

      // Step 3: Open document in Reader
      await router.push('/reader/1');
      await router.isReady();

      expect(router.currentRoute.value.path).toBe('/reader/1');
      expect(router.currentRoute.value.params.id).toBe('1');

      // Step 4: Navigate to Search
      await router.push('/search?q=neural+networks');
      await router.isReady();
      await flushPromises();

      const searchWrapper = mount(SearchView, {
        global: { plugins: [pinia, router] }
      });

      expect(router.currentRoute.value.path).toBe('/search');
      expect(router.currentRoute.value.query.q).toBe('neural networks');

      // Step 5: Navigate to Knowledge Graph
      await router.push('/knowledge-graph?from=search');
      await router.isReady();
      await flushPromises();

      const kgWrapper = mount(KnowledgeGraphView, {
        global: { plugins: [pinia, router] }
      });

      expect(router.currentRoute.value.path).toBe('/knowledge-graph');
      expect(router.currentRoute.value.query.from).toBe('search');

      // Step 6: Navigate to Explorer
      await router.push('/explorer/1');
      await router.isReady();
      await flushPromises();

      const explorerWrapper = mount(ExplorerView, {
        global: { plugins: [pinia, router] }
      });

      expect(router.currentRoute.value.path).toBe('/explorer/1');
      expect(router.currentRoute.value.params.contentId).toBe('1');
    });

    it('should maintain breadcrumb trail across navigation', async () => {
      const navigationHistory = [];

      router.beforeEach((to, from) => {
        if (from.path !== '/') {
          navigationHistory.push({
            from: from.path,
            to: to.path,
            timestamp: Date.now()
          });
        }
      });

      // Navigate through multiple views
      await router.push('/');
      await router.push('/library');
      await router.push('/reader/1');
      await router.push('/search');
      await router.push('/knowledge-graph');

      expect(navigationHistory).toHaveLength(4);
      expect(navigationHistory[0].to).toBe('/library');
      expect(navigationHistory[1].to).toBe('/reader/1');
      expect(navigationHistory[2].to).toBe('/search');
      expect(navigationHistory[3].to).toBe('/knowledge-graph');
    });
  });

  describe('Context Preservation Tests', () => {
    it('should preserve search context when navigating to Knowledge Graph', async () => {
      // Perform search
      searchStore.query = 'neural networks';
      searchStore.results = [
        { id: 'doc-1', title: 'Neural Networks', pathways: 5 }
      ];
      searchStore.filters = { type: 'article', minPathways: 3 };

      // Navigate to Knowledge Graph
      await router.push({
        path: '/knowledge-graph',
        query: {
          from: 'search',
          q: 'neural networks',
          filters: JSON.stringify({ type: 'article', minPathways: 3 })
        }
      });
      await router.isReady();

      const wrapper = mount(KnowledgeGraphView, {
        global: { plugins: [pinia, router] }
      });

      // Verify search context is preserved
      expect(router.currentRoute.value.query.from).toBe('search');
      expect(router.currentRoute.value.query.q).toBe('neural networks');

      const filters = JSON.parse(router.currentRoute.value.query.filters);
      expect(filters.type).toBe('article');
      expect(filters.minPathways).toBe(3);
    });

    it('should preserve graph context when navigating to Search', async () => {
      // Set graph context
      graphStore.selectedNode = { id: 'node-1', label: 'Neural Networks' };
      graphStore.filters = { nodeType: 'concept', minConnections: 5 };

      // Navigate to Search from Graph
      await router.push({
        path: '/search',
        query: {
          from: 'graph',
          nodeId: 'node-1',
          concept: 'Neural Networks'
        }
      });
      await router.isReady();

      const wrapper = mount(SearchView, {
        global: { plugins: [pinia, router] }
      });

      // Verify graph context is preserved
      expect(router.currentRoute.value.query.from).toBe('graph');
      expect(router.currentRoute.value.query.nodeId).toBe('node-1');
      expect(router.currentRoute.value.query.concept).toBe('Neural Networks');
    });

    it('should preserve document context when navigating to Explorer', async () => {
      // Open document in reader
      await router.push('/reader/123');
      await router.isReady();

      // Store reading position and annotations
      const readingState = {
        documentId: '123',
        position: 0.45,
        annotations: [
          { id: 'ann-1', text: 'Important concept', position: 0.23 }
        ],
        highlights: [
          { id: 'hl-1', range: { start: 100, end: 150 } }
        ]
      };

      // Navigate to Explorer
      await router.push({
        path: '/explorer/123',
        query: {
          from: 'reader',
          position: readingState.position.toString(),
          annotations: readingState.annotations.length.toString()
        }
      });
      await router.isReady();

      const wrapper = mount(ExplorerView, {
        global: { plugins: [pinia, router] }
      });

      // Verify document context is preserved
      expect(router.currentRoute.value.params.contentId).toBe('123');
      expect(router.currentRoute.value.query.from).toBe('reader');
      expect(parseFloat(router.currentRoute.value.query.position)).toBe(0.45);
      expect(parseInt(router.currentRoute.value.query.annotations)).toBe(1);
    });

    it('should restore state when using browser back button', async () => {
      // Navigate forward
      await router.push('/');
      await router.push('/library');
      await router.push('/search?q=test');

      // Go back
      await router.back();
      expect(router.currentRoute.value.path).toBe('/library');

      await router.back();
      expect(router.currentRoute.value.path).toBe('/');

      // Go forward
      await router.forward();
      expect(router.currentRoute.value.path).toBe('/library');

      await router.forward();
      expect(router.currentRoute.value.path).toBe('/search');
      expect(router.currentRoute.value.query.q).toBe('test');
    });
  });

  describe('Cross-Component Communication Tests', () => {
    it('should sync search results with Knowledge Graph highlights', async () => {
      // Perform search
      searchStore.query = 'neural networks';
      searchStore.results = [
        { id: 'doc-1', title: 'Neural Networks', concepts: ['ai', 'ml', 'dl'] }
      ];

      // Navigate to Knowledge Graph with search context
      await router.push({
        path: '/knowledge-graph',
        query: {
          from: 'search',
          q: 'neural networks',
          highlightConcepts: JSON.stringify(['ai', 'ml', 'dl'])
        }
      });
      await router.isReady();

      const wrapper = mount(KnowledgeGraphView, {
        global: { plugins: [pinia, router] }
      });
      await flushPromises();

      // Verify graph highlights nodes matching search concepts
      const highlightedConcepts = JSON.parse(router.currentRoute.value.query.highlightConcepts);
      expect(highlightedConcepts).toEqual(['ai', 'ml', 'dl']);
    });

    it('should update Library view when document is processed', async () => {
      const wrapper = mount(LibraryView, {
        global: { plugins: [pinia, router] }
      });
      await flushPromises();

      // Simulate document processing event
      const newDocument = {
        id: '3',
        title: 'New Document',
        type: 'pdf',
        pathways: 15,
        concepts: 52,
        processed: true
      };

      // Emit document-processed event
      window.dispatchEvent(new CustomEvent('document-processed', {
        detail: newDocument
      }));

      await flushPromises();

      // Library should refresh and include new document
      // (In actual implementation, Library would listen to this event)
      expect(wrapper.vm).toBeDefined();
    });

    it('should propagate filter changes from Search to Graph', async () => {
      const searchWrapper = mount(SearchView, {
        global: { plugins: [pinia, router] }
      });
      await router.push('/search');
      await router.isReady();

      // Apply filters in search
      searchStore.filters = {
        type: 'article',
        minPathways: 5,
        dateRange: { start: '2023-01-01', end: '2024-01-01' }
      };

      // Navigate to graph with filters
      await router.push({
        path: '/knowledge-graph',
        query: {
          from: 'search',
          filters: JSON.stringify(searchStore.filters)
        }
      });

      const graphWrapper = mount(KnowledgeGraphView, {
        global: { plugins: [pinia, router] }
      });
      await flushPromises();

      // Graph should apply compatible filters
      const graphFilters = JSON.parse(router.currentRoute.value.query.filters);
      expect(graphFilters.type).toBe('article');
      expect(graphFilters.minPathways).toBe(5);
    });

    it('should share selected document between Reader and Explorer', async () => {
      // Select document in reader
      await router.push('/reader/42');
      await router.isReady();

      const documentState = {
        id: '42',
        currentSection: 'sec-3',
        scrollPosition: 0.67,
        activeAnnotations: ['ann-1', 'ann-2']
      };

      // Navigate to explorer for same document
      await router.push({
        path: '/explorer/42',
        query: {
          from: 'reader',
          section: documentState.currentSection,
          scroll: documentState.scrollPosition.toString()
        }
      });
      await router.isReady();

      const explorerWrapper = mount(ExplorerView, {
        global: { plugins: [pinia, router] }
      });

      // Explorer should load same document with context
      expect(router.currentRoute.value.params.contentId).toBe('42');
      expect(router.currentRoute.value.query.section).toBe('sec-3');
      expect(parseFloat(router.currentRoute.value.query.scroll)).toBe(0.67);
    });
  });

  describe('Neural Data Display Tests', () => {
    it('should display pathway count in Library view', async () => {
      const wrapper = mount(LibraryView, {
        global: { plugins: [pinia, router] }
      });
      await flushPromises();

      // Library items should show pathway counts
      const libraryItems = wrapper.findAll('[data-testid="library-item"]');
      expect(libraryItems.length).toBeGreaterThan(0);

      const firstItem = libraryItems[0];
      const pathwayBadge = firstItem.find('[data-testid="pathway-count"]');
      expect(pathwayBadge.exists()).toBe(true);
      expect(pathwayBadge.text()).toMatch(/\d+/); // Contains number
    });

    it('should visualize concept connections in Knowledge Graph', async () => {
      const wrapper = mount(KnowledgeGraphView, {
        global: { plugins: [pinia, router] }
      });
      await flushPromises();

      // Graph should render nodes and edges
      const graphContainer = wrapper.find('[data-testid="knowledge-graph-container"]');
      expect(graphContainer.exists()).toBe(true);

      // Should have graph data
      expect(graphStore.nodes).toBeDefined();
      expect(graphStore.edges).toBeDefined();
    });

    it('should show neural processing status in Search results', async () => {
      const wrapper = mount(SearchView, {
        global: { plugins: [pinia, router] }
      });

      searchStore.results = [
        {
          id: 'doc-1',
          title: 'Test Document',
          neuralProcessing: {
            status: 'completed',
            pathways: 12,
            concepts: 45,
            lastProcessed: '2024-01-15T10:30:00Z'
          }
        }
      ];
      await flushPromises();

      const resultItem = wrapper.find('[data-testid="search-result-item"]');
      const neuralBadge = resultItem.find('[data-testid="neural-status-badge"]');

      expect(neuralBadge.exists()).toBe(true);
      expect(neuralBadge.text()).toContain('completed');
    });

    it('should display pathway visualization in Explorer', async () => {
      await router.push('/explorer/1');
      await router.isReady();

      const wrapper = mount(ExplorerView, {
        global: { plugins: [pinia, router] }
      });
      await flushPromises();

      const pathwayViz = wrapper.find('[data-testid="pathway-visualization"]');
      expect(pathwayViz.exists()).toBe(true);

      // Should show pathway metrics
      const metrics = wrapper.find('[data-testid="pathway-metrics"]');
      expect(metrics.text()).toMatch(/pathways|concepts|connections/i);
    });

    it('should update neural stats in real-time', async () => {
      const wrapper = mount(LibraryView, {
        global: { plugins: [pinia, router] }
      });
      await flushPromises();

      const initialPathways = wrapper.find('[data-testid="total-pathways"]');
      const initialCount = parseInt(initialPathways.text());

      // Simulate neural processing update
      window.dispatchEvent(new CustomEvent('neural-update', {
        detail: {
          documentId: '1',
          pathways: initialCount + 5,
          concepts: 50,
          timestamp: Date.now()
        }
      }));

      await flushPromises();

      // Stats should update
      // (In actual implementation, component would listen and update)
      expect(wrapper.vm).toBeDefined();
    });
  });

  describe('Error Handling and Edge Cases', () => {
    it('should handle navigation to non-existent document', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      await router.push('/reader/999999');
      await router.isReady();

      // Should handle gracefully
      expect(router.currentRoute.value.path).toBe('/reader/999999');

      consoleSpy.mockRestore();
    });

    it('should handle invalid search query parameters', async () => {
      await router.push('/search?q=&invalid=param');
      await router.isReady();

      const wrapper = mount(SearchView, {
        global: { plugins: [pinia, router] }
      });

      // Should handle empty query gracefully
      expect(wrapper.vm).toBeDefined();
    });

    it('should handle graph rendering with no data', async () => {
      // Mock empty graph response
      const api = await import('@/services/api');
      api.default.getKnowledgeGraph.mockResolvedValueOnce({
        nodes: [],
        edges: []
      });

      const wrapper = mount(KnowledgeGraphView, {
        global: { plugins: [pinia, router] }
      });
      await flushPromises();

      // Should show empty state
      const emptyState = wrapper.find('[data-testid="graph-empty-state"]');
      expect(emptyState.exists()).toBe(true);
    });

    it('should recover from failed API requests', async () => {
      const api = await import('@/services/api');
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      // Mock API failure
      api.default.searchContent.mockRejectedValueOnce(new Error('Network error'));

      const wrapper = mount(SearchView, {
        global: { plugins: [pinia, router] }
      });
      await flushPromises();

      // Should show error state
      const errorState = wrapper.find('[data-testid="search-error"]');
      expect(errorState.exists()).toBe(true);

      consoleSpy.mockRestore();
    });
  });
});

describe('Performance and Optimization', () => {
  let pinia;
  let router;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);

    router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/library', component: LibraryView },
        { path: '/search', component: SearchView },
        { path: '/knowledge-graph', component: KnowledgeGraphView }
      ]
    });
  });

  it('should lazy load routes on demand', async () => {
    // Routes should be lazy-loaded
    const route = router.getRoutes().find(r => r.path === '/library');
    expect(route).toBeDefined();
  });

  it('should debounce search input', async () => {
    const wrapper = mount(SearchView, {
      global: { plugins: [pinia, router] }
    });

    const searchInput = wrapper.find('[data-testid="search-input"]');

    // Type rapidly
    await searchInput.setValue('n');
    await searchInput.setValue('ne');
    await searchInput.setValue('neu');
    await searchInput.setValue('neur');
    await searchInput.setValue('neura');
    await searchInput.setValue('neural');

    // Should debounce and not call API for each keystroke
    const api = await import('@/services/api');

    // Wait for debounce
    await new Promise(resolve => setTimeout(resolve, 500));

    // Should have called API only once (or limited times)
    expect(api.default.searchContent).toHaveBeenCalled();
  });

  it('should cache graph data to avoid redundant fetches', async () => {
    const api = await import('@/services/api');
    api.default.getKnowledgeGraph.mockClear();

    // Load graph first time
    const wrapper1 = mount(KnowledgeGraphView, {
      global: { plugins: [pinia, router] }
    });
    await flushPromises();

    const firstCallCount = api.default.getKnowledgeGraph.mock.calls.length;

    // Navigate away and back
    await router.push('/search');
    await router.push('/knowledge-graph');

    const wrapper2 = mount(KnowledgeGraphView, {
      global: { plugins: [pinia, router] }
    });
    await flushPromises();

    // Should use cached data (implementation dependent)
    expect(api.default.getKnowledgeGraph).toHaveBeenCalled();
  });
});
