/**
 * Search-Knowledge Graph Performance Tests
 *
 * Tests performance characteristics of integrated search and graph features:
 * - Navigation performance
 * - Data synchronization speed
 * - Memory usage
 * - Rendering performance
 * - Network efficiency
 *
 * Target: <2s navigation, <500ms sync, <100MB memory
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

// Mock API
vi.mock('@/services/api');

describe('Search-Graph Performance Integration', () => {
  let pinia;
  let router;
  let searchStore;
  let graphStore;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    searchStore = useSearchStore();
    graphStore = useKnowledgeGraphStore();

    router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/search', component: SearchView },
        { path: '/knowledge-graph', component: KnowledgeGraphView }
      ]
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Navigation Performance', () => {
    it('should navigate from search to graph in under 2 seconds', async () => {
      await router.push('/search?q=test');
      await router.isReady();

      const wrapper = mount(SearchView, {
        global: {
          plugins: [pinia, router]
        }
      });

      // Measure navigation time
      const startTime = performance.now();

      await router.push('/knowledge-graph');
      await router.isReady();
      await wrapper.vm.$nextTick();

      const navigationTime = performance.now() - startTime;

      expect(navigationTime).toBeLessThan(2000);
      console.log(`Navigation time: ${navigationTime.toFixed(2)}ms`);
    });

    it('should render first graph nodes within 1 second', async () => {
      await router.push({
        path: '/knowledge-graph',
        query: { from: 'search', q: 'test' }
      });
      await router.isReady();

      const startTime = performance.now();

      const wrapper = mount(KnowledgeGraphView, {
        global: {
          plugins: [pinia, router]
        }
      });

      await wrapper.vm.$nextTick();

      // Wait for initial nodes to render
      await wrapper.vm.initializeGraph();

      const renderTime = performance.now() - startTime;

      expect(renderTime).toBeLessThan(1000);
      expect(graphStore.nodes.length).toBeGreaterThan(0);

      console.log(`First nodes rendered in: ${renderTime.toFixed(2)}ms`);
    });

    it('should handle rapid navigation without memory leaks', async () => {
      const iterations = 10;
      const initialMemory = performance.memory?.usedJSHeapSize || 0;

      for (let i = 0; i < iterations; i++) {
        await router.push('/search');
        await router.isReady();

        await router.push('/knowledge-graph');
        await router.isReady();
      }

      // Force garbage collection if available
      if (global.gc) {
        global.gc();
      }

      const finalMemory = performance.memory?.usedJSHeapSize || 0;
      const memoryIncrease = finalMemory - initialMemory;

      // Should not leak more than 50MB
      expect(memoryIncrease).toBeLessThan(50 * 1024 * 1024);

      console.log(`Memory increase after ${iterations} navigations: ${(memoryIncrease / 1024 / 1024).toFixed(2)}MB`);
    });
  });

  describe('Data Synchronization Performance', () => {
    it('should sync search context to graph in under 500ms', async () => {
      // Setup search with results
      searchStore.query = 'neural networks';
      searchStore.results = Array(50).fill(null).map((_, i) => ({
        id: `doc-${i}`,
        concepts: [`concept-${i}`, `concept-${i+1}`]
      }));

      const startTime = performance.now();

      // Navigate to graph
      await router.push({
        path: '/knowledge-graph',
        query: { from: 'search', q: 'neural networks' }
      });
      await router.isReady();

      // Wait for sync to complete
      await graphStore.syncSearchContext(searchStore.query, searchStore.results);

      const syncTime = performance.now() - startTime;

      expect(syncTime).toBeLessThan(500);
      expect(graphStore.highlightedNodes.length).toBeGreaterThan(0);

      console.log(`Context sync time: ${syncTime.toFixed(2)}ms`);
    });

    it('should update search filters from graph in under 300ms', async () => {
      // Setup graph filters
      graphStore.filters = {
        nodeTypes: ['concept', 'entity'],
        minConnections: 5,
        edgeStrength: { min: 0.5, max: 1.0 }
      };

      const startTime = performance.now();

      // Sync to search
      await searchStore.syncGraphFilters(graphStore.filters);

      const syncTime = performance.now() - startTime;

      expect(syncTime).toBeLessThan(300);
      expect(searchStore.filters.conceptFilter).toBe(true);
      expect(searchStore.filters.minPathways).toBe(5);

      console.log(`Filter sync time: ${syncTime.toFixed(2)}ms`);
    });

    it('should handle large result sets efficiently', async () => {
      // Large search results (1000 items)
      const largeResults = Array(1000).fill(null).map((_, i) => ({
        id: `doc-${i}`,
        title: `Document ${i}`,
        concepts: [`concept-${i % 100}`, `concept-${(i + 1) % 100}`]
      }));

      searchStore.results = largeResults;

      const startTime = performance.now();

      // Process and sync to graph
      await graphStore.processSearchResults(largeResults);

      const processTime = performance.now() - startTime;

      // Should handle 1000 results in under 1 second
      expect(processTime).toBeLessThan(1000);
      expect(graphStore.nodes.length).toBeGreaterThan(0);

      console.log(`Processed 1000 results in: ${processTime.toFixed(2)}ms`);
    });
  });

  describe('Rendering Performance', () => {
    it('should maintain 60 FPS during graph interaction from search', async () => {
      await router.push({
        path: '/knowledge-graph',
        query: { from: 'search' }
      });
      await router.isReady();

      const wrapper = mount(KnowledgeGraphView, {
        global: {
          plugins: [pinia, router]
        }
      });

      // Measure frame times during interaction
      const frameTimes = [];
      let lastTime = performance.now();

      const measureFrame = () => {
        const currentTime = performance.now();
        frameTimes.push(currentTime - lastTime);
        lastTime = currentTime;
      };

      // Simulate interactions
      for (let i = 0; i < 60; i++) {
        await wrapper.vm.panGraph({ x: i * 10, y: i * 10 });
        measureFrame();
      }

      // Calculate average FPS
      const averageFrameTime = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
      const averageFPS = 1000 / averageFrameTime;

      // Should maintain close to 60 FPS
      expect(averageFPS).toBeGreaterThanOrEqual(55);

      console.log(`Average FPS during interaction: ${averageFPS.toFixed(2)}`);
    });

    it('should lazy load graph nodes progressively', async () => {
      // Setup with many potential nodes
      graphStore.allNodes = Array(500).fill(null).map((_, i) => ({
        id: `node-${i}`,
        x: i * 20,
        y: i * 20
      }));

      const wrapper = mount(KnowledgeGraphView, {
        global: {
          plugins: [pinia, router]
        }
      });

      // Initially should only load visible nodes
      const initialNodes = graphStore.nodes.length;
      expect(initialNodes).toBeLessThan(100);

      // Pan to load more
      await wrapper.vm.panGraph({ x: 500, y: 500 });
      await wrapper.vm.$nextTick();

      const afterPanNodes = graphStore.nodes.length;
      expect(afterPanNodes).toBeGreaterThan(initialNodes);
      expect(afterPanNodes).toBeLessThan(500); // Still not all

      console.log(`Loaded ${initialNodes} → ${afterPanNodes} nodes progressively`);
    });

    it('should debounce search input updates', async () => {
      vi.useFakeTimers();

      const wrapper = mount(SearchView, {
        global: {
          plugins: [pinia, router]
        }
      });

      const searchSpy = vi.spyOn(searchStore, 'performSearch');

      // Rapid typing
      const input = wrapper.find('[data-testid="search-input"]');
      await input.setValue('n');
      await input.setValue('ne');
      await input.setValue('neu');
      await input.setValue('neur');
      await input.setValue('neuro');

      // Should not search yet
      expect(searchSpy).not.toHaveBeenCalled();

      // After debounce
      vi.advanceTimersByTime(300);

      // Should search once
      expect(searchSpy).toHaveBeenCalledTimes(1);

      vi.useRealTimers();
    });
  });

  describe('Memory Usage', () => {
    it('should not exceed 100MB when navigating with large datasets', async () => {
      if (!performance.memory) {
        console.log('Memory API not available, skipping test');
        return;
      }

      // Setup large dataset
      searchStore.results = Array(1000).fill(null).map((_, i) => ({
        id: `doc-${i}`,
        title: `Document ${i}`,
        content: 'X'.repeat(1000), // 1KB per document
        concepts: Array(10).fill(null).map((_, j) => `concept-${j}`)
      }));

      const initialMemory = performance.memory.usedJSHeapSize;

      // Navigate to graph
      await router.push({
        path: '/knowledge-graph',
        query: { from: 'search' }
      });
      await router.isReady();

      const wrapper = mount(KnowledgeGraphView, {
        global: {
          plugins: [pinia, router]
        }
      });

      await wrapper.vm.initializeGraph();
      await wrapper.vm.$nextTick();

      const finalMemory = performance.memory.usedJSHeapSize;
      const memoryUsed = finalMemory - initialMemory;

      expect(memoryUsed).toBeLessThan(100 * 1024 * 1024); // 100MB

      console.log(`Memory used: ${(memoryUsed / 1024 / 1024).toFixed(2)}MB`);
    });

    it('should properly cleanup when navigating away', async () => {
      if (!performance.memory) {
        console.log('Memory API not available, skipping test');
        return;
      }

      await router.push('/knowledge-graph');
      await router.isReady();

      const wrapper = mount(KnowledgeGraphView, {
        global: {
          plugins: [pinia, router]
        }
      });

      await wrapper.vm.initializeGraph();
      const beforeCleanup = performance.memory.usedJSHeapSize;

      // Navigate away
      wrapper.unmount();
      await router.push('/search');

      // Force GC if available
      if (global.gc) {
        global.gc();
      }

      await new Promise(resolve => setTimeout(resolve, 100));

      const afterCleanup = performance.memory.usedJSHeapSize;
      const memoryFreed = beforeCleanup - afterCleanup;

      // Should free at least some memory
      expect(memoryFreed).toBeGreaterThan(0);

      console.log(`Memory freed: ${(memoryFreed / 1024 / 1024).toFixed(2)}MB`);
    });
  });

  describe('Network Efficiency', () => {
    it('should cache graph data when navigating from search', async () => {
      const apiSpy = vi.spyOn(graphStore, 'fetchGraphData');

      // First navigation
      await router.push({
        path: '/knowledge-graph',
        query: { from: 'search', q: 'test' }
      });
      await router.isReady();

      await graphStore.loadGraph();

      expect(apiSpy).toHaveBeenCalledTimes(1);

      // Second navigation with same query
      await router.push('/search');
      await router.push({
        path: '/knowledge-graph',
        query: { from: 'search', q: 'test' }
      });
      await router.isReady();

      await graphStore.loadGraph();

      // Should use cache
      expect(apiSpy).toHaveBeenCalledTimes(1); // Still only 1 call

      console.log('Cache hit - no additional API call');
    });

    it('should batch multiple filter updates', async () => {
      const apiSpy = vi.spyOn(searchStore, 'performSearch');

      // Apply multiple filters rapidly
      searchStore.updateFilters({ types: ['document'] });
      searchStore.updateFilters({ tags: ['neuroscience'] });
      searchStore.updateFilters({ hasPathways: true });

      await new Promise(resolve => setTimeout(resolve, 350)); // Wait for debounce

      // Should only trigger one search
      expect(apiSpy).toHaveBeenCalledTimes(1);

      console.log('Batched filter updates into single request');
    });

    it('should use progressive loading for large result sets', async () => {
      const apiSpy = vi.spyOn(searchStore, 'performSearch');

      // Initial search
      await searchStore.performSearch('test', 1);

      // Should load first page
      expect(apiSpy).toHaveBeenCalledWith('test', expect.objectContaining({
        page: 1,
        limit: 20
      }));

      // Load more (pagination)
      await searchStore.nextPage();

      // Should load next page
      expect(apiSpy).toHaveBeenCalledWith('test', expect.objectContaining({
        page: 2,
        limit: 20
      }));

      console.log('Progressive loading: 2 requests for pagination');
    });
  });

  describe('Interaction Performance', () => {
    it('should respond to node selection within 100ms', async () => {
      const wrapper = mount(KnowledgeGraphView, {
        global: {
          plugins: [pinia, router]
        }
      });

      await wrapper.vm.initializeGraph();

      const startTime = performance.now();

      // Simulate node selection
      await wrapper.vm.selectNode({ id: 'node-1', label: 'Test' });

      const responseTime = performance.now() - startTime;

      expect(responseTime).toBeLessThan(100);
      expect(graphStore.selectedNode).toBeDefined();

      console.log(`Node selection response: ${responseTime.toFixed(2)}ms`);
    });

    it('should filter search results in under 200ms', async () => {
      // Setup search with results
      searchStore.results = Array(100).fill(null).map((_, i) => ({
        id: `doc-${i}`,
        title: `Document ${i}`,
        type: i % 2 === 0 ? 'document' : 'article'
      }));

      const startTime = performance.now();

      // Apply filter
      await searchStore.updateFilters({ types: ['document'] });

      const filterTime = performance.now() - startTime;

      expect(filterTime).toBeLessThan(200);

      console.log(`Filter application time: ${filterTime.toFixed(2)}ms`);
    });

    it('should maintain smooth scrolling with large result sets', async () => {
      const wrapper = mount(SearchView, {
        global: {
          plugins: [pinia, router]
        }
      });

      // Large result set
      searchStore.results = Array(500).fill(null).map((_, i) => ({
        id: `doc-${i}`,
        title: `Document ${i}`
      }));

      await wrapper.vm.$nextTick();

      // Measure scroll performance
      const container = wrapper.find('[data-testid="search-results"]');
      const scrollTimes = [];

      for (let i = 0; i < 10; i++) {
        const startTime = performance.now();
        container.element.scrollTop = i * 100;
        await wrapper.vm.$nextTick();
        scrollTimes.push(performance.now() - startTime);
      }

      const averageScrollTime = scrollTimes.reduce((a, b) => a + b, 0) / scrollTimes.length;

      // Should scroll smoothly (< 16ms per frame for 60 FPS)
      expect(averageScrollTime).toBeLessThan(16);

      console.log(`Average scroll time: ${averageScrollTime.toFixed(2)}ms`);
    });
  });

  describe('Overall Integration Performance', () => {
    it('should complete full search-to-graph-to-reader flow in under 5 seconds', async () => {
      const startTime = performance.now();

      // Step 1: Search
      await router.push('/search?q=test');
      await router.isReady();
      await searchStore.performSearch('test');

      // Step 2: Navigate to graph
      await router.push({
        path: '/knowledge-graph',
        query: { from: 'search' }
      });
      await router.isReady();
      await graphStore.loadGraph();

      // Step 3: Navigate to reader
      await router.push('/reader/1');
      await router.isReady();

      const totalTime = performance.now() - startTime;

      expect(totalTime).toBeLessThan(5000);

      console.log(`Full flow completed in: ${(totalTime / 1000).toFixed(2)}s`);
    });

    it('should handle concurrent interactions efficiently', async () => {
      const startTime = performance.now();

      // Concurrent operations
      await Promise.all([
        searchStore.performSearch('test'),
        graphStore.loadGraph(),
        searchStore.updateFilters({ types: ['document'] }),
        graphStore.selectNode({ id: 'node-1' })
      ]);

      const concurrentTime = performance.now() - startTime;

      // Should complete in parallel efficiently
      expect(concurrentTime).toBeLessThan(1000);

      console.log(`Concurrent operations completed in: ${concurrentTime.toFixed(2)}ms`);
    });
  });
});
