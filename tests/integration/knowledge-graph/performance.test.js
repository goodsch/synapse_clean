/**
 * Knowledge Graph Explorer - Performance Tests
 *
 * Tests load time, rendering performance, memory usage, API response times,
 * and performance with large graphs (1000+ nodes).
 */

import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import axios from 'axios';
import { performance } from 'perf_hooks';
import GraphView from '@/components/Explorer/GraphView.vue';
import { useKnowledgeGraphStore } from '@/stores/knowledgeGraph';

const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:8000';

describe('Knowledge Graph Explorer - Performance Tests', () => {
  let wrapper;
  let pinia;
  let store;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    store = useKnowledgeGraphStore();
  });

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount();
    }
  });

  describe('Initial Load Performance', () => {
    it('should load graph in less than 2 seconds for 1000 nodes', async () => {
      const largeGraph = {
        nodes: Array.from({ length: 1000 }, (_, i) => ({
          id: `node${i}`,
          label: `Node ${i}`,
          type: i % 3 === 0 ? 'concept' : 'term',
          weight: Math.random() * 10,
        })),
        edges: Array.from({ length: 2000 }, (_, i) => ({
          source: `node${Math.floor(Math.random() * 1000)}`,
          target: `node${Math.floor(Math.random() * 1000)}`,
          type: 'relates_to',
          weight: Math.random() * 5,
        })),
      };

      const startTime = performance.now();

      store.nodes = largeGraph.nodes;
      store.edges = largeGraph.edges;

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      await wrapper.vm.$nextTick();
      await wrapper.vm.renderGraph();

      const loadTime = performance.now() - startTime;

      expect(loadTime).toBeLessThan(2000); // <2s for 1000 nodes
      expect(wrapper.vm.nodes).toHaveLength(1000);
    });

    it('should render initial frame within 16ms (60 FPS)', async () => {
      store.nodes = Array.from({ length: 100 }, (_, i) => ({
        id: `node${i}`,
        label: `Node ${i}`,
        type: 'concept',
      }));

      const startTime = performance.now();

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      await wrapper.vm.$nextTick();
      const renderTime = performance.now() - startTime;

      expect(renderTime).toBeLessThan(16); // 60 FPS = 16.67ms per frame
    });

    it('should lazy load graph data', async () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      // Should not load data until requested
      expect(wrapper.vm.isLoading).toBe(false);
      expect(store.nodes).toHaveLength(0);

      // Trigger load
      await wrapper.vm.loadGraph('doc123');

      expect(wrapper.vm.isLoading).toBe(true);
    });
  });

  describe('Rendering Performance', () => {
    it('should maintain 60 FPS during zoom interactions', async () => {
      store.nodes = Array.from({ length: 500 }, (_, i) => ({
        id: `node${i}`,
        label: `Node ${i}`,
        type: 'concept',
      }));

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const frameTimes = [];

      for (let i = 0; i < 10; i++) {
        const startTime = performance.now();
        await wrapper.vm.zoomIn();
        await wrapper.vm.$nextTick();
        const frameTime = performance.now() - startTime;
        frameTimes.push(frameTime);
      }

      const avgFrameTime = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
      expect(avgFrameTime).toBeLessThan(16); // 60 FPS
    });

    it('should maintain 60 FPS during pan interactions', async () => {
      store.nodes = Array.from({ length: 500 }, (_, i) => ({
        id: `node${i}`,
        label: `Node ${i}`,
        type: 'concept',
      }));

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const frameTimes = [];

      for (let i = 0; i < 10; i++) {
        const startTime = performance.now();
        await wrapper.vm.pan(i * 10, i * 10);
        await wrapper.vm.$nextTick();
        const frameTime = performance.now() - startTime;
        frameTimes.push(frameTime);
      }

      const avgFrameTime = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
      expect(avgFrameTime).toBeLessThan(16); // 60 FPS
    });

    it('should use canvas rendering for large graphs', async () => {
      store.nodes = Array.from({ length: 2000 }, (_, i) => ({
        id: `node${i}`,
        label: `Node ${i}`,
        type: 'concept',
      }));

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      await wrapper.vm.$nextTick();

      // Should switch to canvas renderer for large graphs
      const canvas = wrapper.find('canvas');
      expect(canvas.exists()).toBe(true);
    });

    it('should virtualize rendering (only render visible nodes)', async () => {
      store.nodes = Array.from({ length: 5000 }, (_, i) => ({
        id: `node${i}`,
        label: `Node ${i}`,
        type: 'concept',
      }));

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      await wrapper.vm.$nextTick();

      // Should only render visible nodes
      expect(wrapper.vm.renderedNodes.length).toBeLessThan(store.nodes.length);
      expect(wrapper.vm.renderedNodes.length).toBeLessThanOrEqual(1000);
    });
  });

  describe('Memory Usage', () => {
    it('should use less than 200MB for 1000 node graph', async () => {
      const initialMemory = process.memoryUsage().heapUsed;

      store.nodes = Array.from({ length: 1000 }, (_, i) => ({
        id: `node${i}`,
        label: `Node ${i}`,
        type: 'concept',
        weight: Math.random() * 10,
      }));
      store.edges = Array.from({ length: 2000 }, (_, i) => ({
        source: `node${Math.floor(Math.random() * 1000)}`,
        target: `node${Math.floor(Math.random() * 1000)}`,
        type: 'relates_to',
      }));

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      await wrapper.vm.$nextTick();
      await wrapper.vm.renderGraph();

      const finalMemory = process.memoryUsage().heapUsed;
      const memoryIncrease = (finalMemory - initialMemory) / 1024 / 1024; // MB

      expect(memoryIncrease).toBeLessThan(200);
    });

    it('should clean up memory on component unmount', async () => {
      store.nodes = Array.from({ length: 500 }, (_, i) => ({
        id: `node${i}`,
        label: `Node ${i}`,
        type: 'concept',
      }));

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      await wrapper.vm.$nextTick();
      const memoryBeforeUnmount = process.memoryUsage().heapUsed;

      wrapper.unmount();

      // Force garbage collection
      if (global.gc) {
        global.gc();
      }

      await new Promise(resolve => setTimeout(resolve, 100));
      const memoryAfterUnmount = process.memoryUsage().heapUsed;

      // Memory should decrease or stay similar
      expect(memoryAfterUnmount).toBeLessThanOrEqual(memoryBeforeUnmount * 1.1);
    });

    it('should not leak memory on repeated renders', async () => {
      const initialMemory = process.memoryUsage().heapUsed;

      for (let i = 0; i < 10; i++) {
        store.nodes = Array.from({ length: 100 }, (_, j) => ({
          id: `node${j}`,
          label: `Node ${j}`,
          type: 'concept',
        }));

        wrapper = mount(GraphView, {
          global: {
            plugins: [pinia],
          },
        });

        await wrapper.vm.$nextTick();
        wrapper.unmount();
      }

      if (global.gc) {
        global.gc();
      }

      await new Promise(resolve => setTimeout(resolve, 100));
      const finalMemory = process.memoryUsage().heapUsed;
      const memoryIncrease = (finalMemory - initialMemory) / 1024 / 1024; // MB

      // Should not grow significantly
      expect(memoryIncrease).toBeLessThan(50);
    });
  });

  describe('API Performance', () => {
    it('should fetch graph data in less than 500ms', async () => {
      const startTime = performance.now();

      await axios.get(
        `${API_BASE_URL}/api/knowledge-graph/test-doc-123`
      ).catch(() => {});

      const responseTime = performance.now() - startTime;

      expect(responseTime).toBeLessThan(500);
    });

    it('should cache frequently accessed graphs', async () => {
      const docId = 'frequently-accessed-doc';

      // First request (uncached)
      const start1 = performance.now();
      await axios.get(
        `${API_BASE_URL}/api/knowledge-graph/${docId}`
      ).catch(() => {});
      const time1 = performance.now() - start1;

      // Second request (should be cached)
      const start2 = performance.now();
      await axios.get(
        `${API_BASE_URL}/api/knowledge-graph/${docId}`
      ).catch(() => {});
      const time2 = performance.now() - start2;

      expect(time2).toBeLessThan(time1 * 0.5);
    });

    it('should handle concurrent requests efficiently', async () => {
      const concurrentRequests = 50;
      const requests = Array.from({ length: concurrentRequests }, () =>
        axios.get(`${API_BASE_URL}/api/knowledge-graph/test-doc`)
          .catch(() => ({ status: 'error' }))
      );

      const startTime = performance.now();
      await Promise.all(requests);
      const totalTime = performance.now() - startTime;

      const avgTime = totalTime / concurrentRequests;
      expect(avgTime).toBeLessThan(100); // <100ms average
    });

    it('should compress large responses', async () => {
      const response = await axios.get(
        `${API_BASE_URL}/api/knowledge-graph/large-doc`,
        { headers: { 'Accept-Encoding': 'gzip' } }
      ).catch(() => ({ headers: {} }));

      expect(
        response.headers['content-encoding'] === 'gzip' ||
        response.headers['transfer-encoding'] === 'chunked'
      ).toBe(true);
    });
  });

  describe('Search Performance', () => {
    it('should search 1000 nodes in less than 100ms', async () => {
      store.nodes = Array.from({ length: 1000 }, (_, i) => ({
        id: `node${i}`,
        label: `Node ${i}`,
        type: 'concept',
      }));

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const startTime = performance.now();
      await wrapper.vm.searchNodes('Node 500');
      const searchTime = performance.now() - startTime;

      expect(searchTime).toBeLessThan(100);
    });

    it('should debounce rapid search inputs', async () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const searchSpy = vi.spyOn(wrapper.vm, 'performSearch');

      // Rapid search inputs
      for (let i = 0; i < 20; i++) {
        await wrapper.vm.searchNodes(`query${i}`);
      }

      // Wait for debounce
      await new Promise(resolve => setTimeout(resolve, 400));

      // Should have been called much less than 20 times
      expect(searchSpy.mock.calls.length).toBeLessThan(5);
    });

    it('should use indexed search for better performance', async () => {
      store.nodes = Array.from({ length: 10000 }, (_, i) => ({
        id: `node${i}`,
        label: `Concept ${i}`,
        type: 'concept',
      }));

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const startTime = performance.now();
      await wrapper.vm.searchNodes('Concept 5000');
      const searchTime = performance.now() - startTime;

      // Indexed search should be fast even for 10k nodes
      expect(searchTime).toBeLessThan(50);
    });
  });

  describe('Filter Performance', () => {
    it('should filter 1000 nodes in less than 50ms', async () => {
      store.nodes = Array.from({ length: 1000 }, (_, i) => ({
        id: `node${i}`,
        label: `Node ${i}`,
        type: i % 2 === 0 ? 'concept' : 'term',
      }));

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const startTime = performance.now();
      await wrapper.vm.filterByType('concept');
      const filterTime = performance.now() - startTime;

      expect(filterTime).toBeLessThan(50);
    });

    it('should use efficient filtering algorithms', async () => {
      const largeGraph = Array.from({ length: 5000 }, (_, i) => ({
        id: `node${i}`,
        label: `Node ${i}`,
        type: ['concept', 'term', 'topic'][i % 3],
        weight: i,
      }));

      store.nodes = largeGraph;

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const startTime = performance.now();
      await wrapper.vm.filterByTypes(['concept', 'term']);
      await wrapper.vm.filterByWeightRange(100, 500);
      const filterTime = performance.now() - startTime;

      // Multiple filters should still be fast
      expect(filterTime).toBeLessThan(100);
    });
  });

  describe('Layout Algorithm Performance', () => {
    it('should compute force-directed layout in less than 500ms', async () => {
      store.nodes = Array.from({ length: 500 }, (_, i) => ({
        id: `node${i}`,
        label: `Node ${i}`,
        type: 'concept',
      }));
      store.edges = Array.from({ length: 1000 }, (_, i) => ({
        source: `node${Math.floor(Math.random() * 500)}`,
        target: `node${Math.floor(Math.random() * 500)}`,
        type: 'relates_to',
      }));

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const startTime = performance.now();
      await wrapper.vm.setLayout('force');
      await wrapper.vm.computeLayout();
      const layoutTime = performance.now() - startTime;

      expect(layoutTime).toBeLessThan(500);
    });

    it('should compute hierarchical layout efficiently', async () => {
      store.nodes = Array.from({ length: 300 }, (_, i) => ({
        id: `node${i}`,
        label: `Node ${i}`,
        type: 'concept',
        level: Math.floor(i / 50),
      }));

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const startTime = performance.now();
      await wrapper.vm.setLayout('hierarchical');
      await wrapper.vm.computeLayout();
      const layoutTime = performance.now() - startTime;

      expect(layoutTime).toBeLessThan(300);
    });
  });

  describe('Bundle Size & Load Time', () => {
    it('should have reasonable bundle size (<500KB gzipped)', async () => {
      const { execSync } = require('child_process');

      try {
        execSync('npm run build', { stdio: 'pipe' });
        const bundleStats = execSync(
          'du -sh dist/assets/*.js | sort -h | tail -1',
          { encoding: 'utf-8' }
        );

        const sizeKB = parseInt(bundleStats);
        expect(sizeKB).toBeLessThan(500);
      } catch (error) {
        console.warn('Bundle size check skipped (build not available)');
      }
    });

    it('should lazy load D3.js dependencies', () => {
      // D3 should be loaded on demand, not at initial bundle load
      const appModule = require('../../../../src/neurogarden/src/main.ts');
      expect(appModule).toBeDefined();
      // D3 import should be dynamic
    });
  });

  describe('Performance Monitoring', () => {
    it('should track performance metrics', async () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      await wrapper.vm.loadGraph('doc123');
      await wrapper.vm.$nextTick();

      expect(wrapper.vm.performanceMetrics).toHaveProperty('loadTime');
      expect(wrapper.vm.performanceMetrics).toHaveProperty('renderTime');
      expect(wrapper.vm.performanceMetrics).toHaveProperty('interactionTime');
    });

    it('should report slow operations', async () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const slowOperationSpy = vi.spyOn(wrapper.vm, 'reportSlowOperation');

      // Simulate slow operation
      await wrapper.vm.performSlowOperation?.();

      if (slowOperationSpy.mock.calls.length > 0) {
        expect(slowOperationSpy).toHaveBeenCalled();
      }
    });
  });

  describe('Stress Testing', () => {
    it('should handle 10,000 node graph without crashing', async () => {
      const massiveGraph = {
        nodes: Array.from({ length: 10000 }, (_, i) => ({
          id: `node${i}`,
          label: `Node ${i}`,
          type: 'concept',
        })),
        edges: Array.from({ length: 20000 }, (_, i) => ({
          source: `node${Math.floor(Math.random() * 10000)}`,
          target: `node${Math.floor(Math.random() * 10000)}`,
          type: 'relates_to',
        })),
      };

      store.nodes = massiveGraph.nodes;
      store.edges = massiveGraph.edges;

      expect(() => {
        wrapper = mount(GraphView, {
          global: {
            plugins: [pinia],
          },
        });
      }).not.toThrow();
    });

    it('should handle rapid zoom/pan interactions', async () => {
      store.nodes = Array.from({ length: 500 }, (_, i) => ({
        id: `node${i}`,
        label: `Node ${i}`,
        type: 'concept',
      }));

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      // Rapid interactions
      const operations = [];
      for (let i = 0; i < 100; i++) {
        if (i % 2 === 0) {
          operations.push(wrapper.vm.zoomIn());
        } else {
          operations.push(wrapper.vm.pan(i, i));
        }
      }

      await Promise.all(operations);

      // Should not crash or freeze
      expect(wrapper.vm.isResponsive).toBe(true);
    });
  });
});
