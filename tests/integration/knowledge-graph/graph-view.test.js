/**
 * Knowledge Graph Explorer - Component Unit Tests
 *
 * Tests the GraphView.vue component rendering, lifecycle, and state management.
 * Target: 80%+ code coverage
 */

import { describe, it, expect, beforeEach, vi } from '@jest/globals';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { nextTick } from 'vue';
import GraphView from '@/components/Explorer/GraphView.vue';
import { useKnowledgeGraphStore } from '@/stores/knowledgeGraph';

describe('Knowledge Graph Explorer - GraphView Component', () => {
  let wrapper;
  let store;
  let pinia;

  beforeEach(() => {
    // Setup Pinia store
    pinia = createPinia();
    setActivePinia(pinia);
    store = useKnowledgeGraphStore();

    // Mock D3.js functions
    global.d3 = {
      select: vi.fn(() => ({
        append: vi.fn().mockReturnThis(),
        attr: vi.fn().mockReturnThis(),
        call: vi.fn().mockReturnThis(),
        selectAll: vi.fn().mockReturnThis(),
        data: vi.fn().mockReturnThis(),
        enter: vi.fn().mockReturnThis(),
        exit: vi.fn().mockReturnThis(),
        remove: vi.fn().mockReturnThis(),
        on: vi.fn().mockReturnThis(),
      })),
      zoom: vi.fn(() => ({
        scaleExtent: vi.fn().mockReturnThis(),
        on: vi.fn().mockReturnThis(),
      })),
      forceSimulation: vi.fn(() => ({
        nodes: vi.fn().mockReturnThis(),
        force: vi.fn().mockReturnThis(),
        on: vi.fn().mockReturnThis(),
        restart: vi.fn().mockReturnThis(),
        stop: vi.fn(),
      })),
      forceLink: vi.fn(() => ({
        id: vi.fn().mockReturnThis(),
        distance: vi.fn().mockReturnThis(),
      })),
      forceManyBody: vi.fn(() => ({
        strength: vi.fn().mockReturnThis(),
      })),
      forceCenter: vi.fn(() => ({})),
    };
  });

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount();
    }
  });

  describe('Component Rendering', () => {
    it('should render graph container with correct structure', () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      expect(wrapper.find('.knowledge-graph-explorer').exists()).toBe(true);
      expect(wrapper.find('.graph-container').exists()).toBe(true);
      expect(wrapper.find('.graph-controls').exists()).toBe(true);
      expect(wrapper.find('.graph-legend').exists()).toBe(true);
    });

    it('should render loading state when graph is loading', async () => {
      store.loading = true;

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      expect(wrapper.find('.loading-spinner').exists()).toBe(true);
      expect(wrapper.text()).toContain('Loading knowledge graph');
    });

    it('should render error state when graph fails to load', async () => {
      store.error = 'Failed to fetch graph data';

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      expect(wrapper.find('.error-message').exists()).toBe(true);
      expect(wrapper.text()).toContain('Failed to fetch graph data');
    });

    it('should render empty state when no graph data available', async () => {
      store.nodes = [];
      store.edges = [];

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      expect(wrapper.find('.empty-state').exists()).toBe(true);
      expect(wrapper.text()).toContain('No knowledge graph data');
    });
  });

  describe('Graph Data Handling', () => {
    const mockGraphData = {
      nodes: [
        { id: 'node1', label: 'Concept A', type: 'concept', weight: 10 },
        { id: 'node2', label: 'Concept B', type: 'concept', weight: 8 },
        { id: 'node3', label: 'Term A', type: 'term', weight: 5 },
      ],
      edges: [
        { source: 'node1', target: 'node2', type: 'relates_to', weight: 5 },
        { source: 'node1', target: 'node3', type: 'contains', weight: 3 },
      ],
    };

    it('should load and render graph data from store', async () => {
      store.nodes = mockGraphData.nodes;
      store.edges = mockGraphData.edges;

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      await nextTick();

      expect(wrapper.vm.nodes).toHaveLength(3);
      expect(wrapper.vm.edges).toHaveLength(2);
    });

    it('should filter nodes by type', async () => {
      store.nodes = mockGraphData.nodes;
      store.edges = mockGraphData.edges;

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      await wrapper.vm.filterByType('concept');
      await nextTick();

      const visibleNodes = wrapper.vm.filteredNodes;
      expect(visibleNodes).toHaveLength(2);
      expect(visibleNodes.every(n => n.type === 'concept')).toBe(true);
    });

    it('should search nodes by label', async () => {
      store.nodes = mockGraphData.nodes;

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      await wrapper.vm.searchNodes('Concept A');
      await nextTick();

      expect(wrapper.vm.searchResults).toHaveLength(1);
      expect(wrapper.vm.searchResults[0].label).toBe('Concept A');
    });

    it('should handle node selection', async () => {
      store.nodes = mockGraphData.nodes;

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const node = mockGraphData.nodes[0];
      await wrapper.vm.selectNode(node);
      await nextTick();

      expect(wrapper.vm.selectedNode).toEqual(node);
      expect(wrapper.emitted('node-selected')).toBeTruthy();
      expect(wrapper.emitted('node-selected')[0][0]).toEqual(node);
    });
  });

  describe('Graph Interactions', () => {
    it('should handle zoom in action', async () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const initialZoom = wrapper.vm.zoomLevel;
      await wrapper.vm.zoomIn();

      expect(wrapper.vm.zoomLevel).toBeGreaterThan(initialZoom);
    });

    it('should handle zoom out action', async () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      await wrapper.vm.zoomIn(); // Set non-default zoom
      const currentZoom = wrapper.vm.zoomLevel;
      await wrapper.vm.zoomOut();

      expect(wrapper.vm.zoomLevel).toBeLessThan(currentZoom);
    });

    it('should reset zoom to default', async () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      await wrapper.vm.zoomIn();
      await wrapper.vm.zoomIn();
      await wrapper.vm.resetZoom();

      expect(wrapper.vm.zoomLevel).toBe(1);
    });

    it('should toggle layout modes', async () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      expect(wrapper.vm.layout).toBe('force'); // default
      await wrapper.vm.setLayout('circular');
      expect(wrapper.vm.layout).toBe('circular');

      await wrapper.vm.setLayout('hierarchical');
      expect(wrapper.vm.layout).toBe('hierarchical');
    });

    it('should handle drag and pan interactions', async () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const panX = 100;
      const panY = 50;
      await wrapper.vm.pan(panX, panY);

      expect(wrapper.vm.transform.x).toBe(panX);
      expect(wrapper.vm.transform.y).toBe(panY);
    });
  });

  describe('Filter and Search', () => {
    const mockGraphData = {
      nodes: [
        { id: 'node1', label: 'Machine Learning', type: 'concept', weight: 10 },
        { id: 'node2', label: 'Neural Networks', type: 'concept', weight: 8 },
        { id: 'node3', label: 'Algorithm', type: 'term', weight: 5 },
        { id: 'node4', label: 'Deep Learning', type: 'concept', weight: 7 },
      ],
      edges: [
        { source: 'node1', target: 'node2', type: 'relates_to', weight: 5 },
        { source: 'node1', target: 'node3', type: 'contains', weight: 3 },
        { source: 'node2', target: 'node4', type: 'includes', weight: 4 },
      ],
    };

    it('should filter nodes by multiple types', async () => {
      store.nodes = mockGraphData.nodes;

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      await wrapper.vm.filterByTypes(['concept', 'term']);
      const visible = wrapper.vm.filteredNodes;

      expect(visible).toHaveLength(4);
    });

    it('should search with fuzzy matching', async () => {
      store.nodes = mockGraphData.nodes;

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      await wrapper.vm.searchNodes('learn', { fuzzy: true });
      const results = wrapper.vm.searchResults;

      expect(results.length).toBeGreaterThan(1);
      expect(results.some(n => n.label.toLowerCase().includes('learning'))).toBe(true);
    });

    it('should filter edges by relationship type', async () => {
      store.edges = mockGraphData.edges;

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      await wrapper.vm.filterEdgesByType('relates_to');
      const filtered = wrapper.vm.filteredEdges;

      expect(filtered).toHaveLength(1);
      expect(filtered[0].type).toBe('relates_to');
    });

    it('should clear all filters', async () => {
      store.nodes = mockGraphData.nodes;
      store.edges = mockGraphData.edges;

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      await wrapper.vm.filterByType('concept');
      await wrapper.vm.searchNodes('learning');
      await wrapper.vm.clearFilters();

      expect(wrapper.vm.filteredNodes).toHaveLength(mockGraphData.nodes.length);
      expect(wrapper.vm.searchResults).toHaveLength(0);
    });
  });

  describe('Error Handling', () => {
    it('should handle API fetch errors gracefully', async () => {
      const fetchError = new Error('Network error');
      vi.spyOn(store, 'fetchGraph').mockRejectedValue(fetchError);

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      await wrapper.vm.loadGraph('doc123');
      await nextTick();

      expect(wrapper.vm.error).toBeTruthy();
      expect(wrapper.find('.error-message').exists()).toBe(true);
    });

    it('should handle malformed graph data', async () => {
      const malformedData = {
        nodes: [{ id: 'node1' }], // missing required fields
        edges: [{ source: 'node1', target: 'node2' }], // target doesn't exist
      };

      store.nodes = malformedData.nodes;
      store.edges = malformedData.edges;

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      expect(() => wrapper.vm.validateGraphData()).not.toThrow();
      expect(wrapper.vm.validationErrors).toHaveLength(2);
    });

    it('should recover from rendering errors', async () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      // Simulate rendering error
      const renderError = new Error('D3 rendering failed');
      vi.spyOn(wrapper.vm, 'renderGraph').mockImplementation(() => {
        throw renderError;
      });

      await wrapper.vm.loadGraph('doc123');
      await nextTick();

      expect(wrapper.vm.error).toBeTruthy();
      expect(wrapper.find('.error-recovery').exists()).toBe(true);
    });
  });

  describe('Performance Optimization', () => {
    it('should debounce search input', async () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const searchSpy = vi.spyOn(wrapper.vm, 'performSearch');

      // Rapid search inputs
      await wrapper.vm.searchNodes('a');
      await wrapper.vm.searchNodes('ab');
      await wrapper.vm.searchNodes('abc');

      // Wait for debounce
      await new Promise(resolve => setTimeout(resolve, 350));

      expect(searchSpy).toHaveBeenCalledTimes(1);
    });

    it('should throttle zoom events', async () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const zoomSpy = vi.spyOn(wrapper.vm, 'applyZoom');

      // Rapid zoom events
      for (let i = 0; i < 10; i++) {
        await wrapper.vm.handleZoom({ scale: 1 + i * 0.1 });
      }

      expect(zoomSpy.mock.calls.length).toBeLessThan(10);
    });

    it('should virtualize rendering for large graphs', async () => {
      const largeGraph = {
        nodes: Array.from({ length: 5000 }, (_, i) => ({
          id: `node${i}`,
          label: `Node ${i}`,
          type: 'concept',
        })),
        edges: [],
      };

      store.nodes = largeGraph.nodes;

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      await nextTick();

      // Should only render visible nodes
      expect(wrapper.vm.renderedNodes.length).toBeLessThan(largeGraph.nodes.length);
      expect(wrapper.vm.renderedNodes.length).toBeLessThanOrEqual(1000);
    });
  });

  describe('State Persistence', () => {
    it('should save graph state to localStorage', async () => {
      const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      await wrapper.vm.zoomIn();
      await wrapper.vm.filterByType('concept');
      await wrapper.vm.saveState();

      expect(setItemSpy).toHaveBeenCalledWith(
        'knowledge-graph-state',
        expect.any(String)
      );
    });

    it('should restore graph state from localStorage', async () => {
      const savedState = {
        zoomLevel: 1.5,
        filters: { type: 'concept' },
        selectedNode: 'node1',
      };

      vi.spyOn(Storage.prototype, 'getItem').mockReturnValue(
        JSON.stringify(savedState)
      );

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      await wrapper.vm.restoreState();

      expect(wrapper.vm.zoomLevel).toBe(1.5);
      expect(wrapper.vm.filters.type).toBe('concept');
    });
  });

  describe('Accessibility', () => {
    it('should have proper ARIA labels', () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const graphContainer = wrapper.find('.graph-container');
      expect(graphContainer.attributes('role')).toBe('img');
      expect(graphContainer.attributes('aria-label')).toBeTruthy();
    });

    it('should support keyboard navigation', async () => {
      store.nodes = [
        { id: 'node1', label: 'Node 1' },
        { id: 'node2', label: 'Node 2' },
      ];

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      // Tab to first node
      await wrapper.trigger('keydown', { key: 'Tab' });
      expect(wrapper.vm.focusedNode).toBe(store.nodes[0]);

      // Arrow right to next node
      await wrapper.trigger('keydown', { key: 'ArrowRight' });
      expect(wrapper.vm.focusedNode).toBe(store.nodes[1]);

      // Enter to select node
      await wrapper.trigger('keydown', { key: 'Enter' });
      expect(wrapper.vm.selectedNode).toBe(store.nodes[1]);
    });

    it('should announce state changes to screen readers', async () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      await wrapper.vm.filterByType('concept');
      const announcement = wrapper.find('[aria-live="polite"]');

      expect(announcement.exists()).toBe(true);
      expect(announcement.text()).toContain('Filtered');
    });
  });
});
