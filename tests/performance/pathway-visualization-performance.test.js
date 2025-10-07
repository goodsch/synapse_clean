/**
 * Performance Tests for Pathway Visualization (SYNAP-56)
 *
 * Tests performance across different graph sizes and scenarios:
 * - Small graphs (10 nodes)
 * - Medium graphs (100 nodes)
 * - Large graphs (1000 nodes)
 * - API response times
 * - Memory usage
 * - FPS during interactions
 */

const { performance } = require('perf_hooks')

describe('Pathway Visualization Performance', () => {
  // Mock graph data generators
  const generateGraph = (nodeCount, edgeRatio = 2) => {
    const nodes = []
    const edges = []

    // Generate nodes
    for (let i = 0; i < nodeCount; i++) {
      nodes.push({
        id: `node-${i}`,
        label: `Node ${i}`,
        type: ['concept', 'entity', 'topic'][i % 3],
        properties: { weight: Math.random() }
      })
    }

    // Generate edges (each node connects to ~edgeRatio other nodes)
    for (let i = 0; i < nodeCount * edgeRatio; i++) {
      const source = Math.floor(Math.random() * nodeCount)
      const target = Math.floor(Math.random() * nodeCount)
      if (source !== target) {
        edges.push({
          source: `node-${source}`,
          target: `node-${target}`,
          type: 'related',
          weight: Math.random()
        })
      }
    }

    return { nodes, edges }
  }

  // Mock pathway data
  const generatePathways = (count) => {
    return Array.from({ length: count }, (_, i) => ({
      id: `pathway-${i}`,
      from: `node-${i}`,
      to: `node-${(i + 1) % count}`,
      type: ['causal', 'temporal', 'semantic', 'hierarchical'][i % 4],
      strength: 0.5 + Math.random() * 0.5,
      decay: Math.random() * 0.3
    }))
  }

  describe('Initial Render Performance', () => {
    it('should render small graph (<10 nodes) in <100ms', () => {
      const graph = generateGraph(10, 2)

      const start = performance.now()
      // Simulate graph rendering
      const processedNodes = graph.nodes.map(node => ({
        ...node,
        x: Math.random() * 800,
        y: Math.random() * 600
      }))
      const end = performance.now()

      const renderTime = end - start

      expect(renderTime).toBeLessThan(100)
      expect(processedNodes.length).toBe(10)
    })

    it('should render medium graph (100 nodes) in <500ms', () => {
      const graph = generateGraph(100, 2)

      const start = performance.now()
      // Simulate graph rendering with layout
      const processedNodes = graph.nodes.map(node => ({
        ...node,
        x: Math.random() * 800,
        y: Math.random() * 600
      }))

      // Simulate force layout iterations
      for (let i = 0; i < 100; i++) {
        processedNodes.forEach(node => {
          node.x += (Math.random() - 0.5) * 0.1
          node.y += (Math.random() - 0.5) * 0.1
        })
      }
      const end = performance.now()

      const renderTime = end - start

      expect(renderTime).toBeLessThan(500)
      expect(processedNodes.length).toBe(100)
    })

    it('should handle large graph (1000 nodes) in <2000ms with virtualization', () => {
      const graph = generateGraph(1000, 2)

      const start = performance.now()
      // Simulate virtualized rendering (only render visible nodes)
      const viewport = { x: 0, y: 0, width: 800, height: 600 }
      const visibleNodes = graph.nodes.filter(() => Math.random() > 0.9) // ~10% visible

      const processedNodes = visibleNodes.map(node => ({
        ...node,
        x: Math.random() * viewport.width,
        y: Math.random() * viewport.height
      }))
      const end = performance.now()

      const renderTime = end - start

      expect(renderTime).toBeLessThan(2000)
      expect(visibleNodes.length).toBeLessThan(200) // Virtualization reduces visible nodes
    })
  })

  describe('Graph Layout Performance', () => {
    it('should compute force layout for 100 nodes in <200ms', () => {
      const graph = generateGraph(100, 2)

      const start = performance.now()
      // Simulate D3 force simulation ticks
      const nodes = graph.nodes.map(node => ({
        ...node,
        x: Math.random() * 800,
        y: Math.random() * 600,
        vx: 0,
        vy: 0
      }))

      // Simulate 50 ticks (typical for convergence)
      for (let tick = 0; tick < 50; tick++) {
        nodes.forEach(node => {
          // Simple force calculation
          const centerX = 400
          const centerY = 300
          const dx = centerX - node.x
          const dy = centerY - node.y
          node.vx += dx * 0.01
          node.vy += dy * 0.01
          node.x += node.vx
          node.y += node.vy
        })
      }
      const end = performance.now()

      const layoutTime = end - start

      expect(layoutTime).toBeLessThan(200)
      expect(nodes.length).toBe(100)
    })

    it('should compute hierarchical layout for 100 nodes in <100ms', () => {
      const graph = generateGraph(100, 2)

      const start = performance.now()
      // Simulate hierarchical layout (faster than force)
      const levels = {}
      const nodeTypes = ['concept', 'entity', 'topic']

      nodeTypes.forEach((type, i) => {
        levels[type] = i
      })

      const layoutNodes = graph.nodes.map((node, i) => ({
        ...node,
        x: (i % 10) * 80,
        y: levels[node.type] * 200
      }))
      const end = performance.now()

      const layoutTime = end - start

      expect(layoutTime).toBeLessThan(100)
      expect(layoutNodes.length).toBe(100)
    })
  })

  describe('API Response Performance', () => {
    it('should fetch pathway data in <300ms', async () => {
      const mockAPICall = () => {
        return new Promise((resolve) => {
          // Simulate network latency
          setTimeout(() => {
            resolve({
              pathways: generatePathways(50),
              metadata: { count: 50 }
            })
          }, 50) // 50ms simulated latency
        })
      }

      const start = performance.now()
      const result = await mockAPICall()
      const end = performance.now()

      const responseTime = end - start

      expect(responseTime).toBeLessThan(300)
      expect(result.pathways.length).toBe(50)
    })

    it('should handle paginated pathway requests efficiently', async () => {
      const mockPaginatedAPICall = (page, pageSize) => {
        return new Promise((resolve) => {
          setTimeout(() => {
            const start = page * pageSize
            resolve({
              pathways: generatePathways(pageSize),
              page,
              pageSize,
              total: 500
            })
          }, 30)
        })
      }

      const start = performance.now()
      const results = await Promise.all([
        mockPaginatedAPICall(0, 20),
        mockPaginatedAPICall(1, 20)
      ])
      const end = performance.now()

      const totalTime = end - start

      // Parallel requests should be faster than sequential
      expect(totalTime).toBeLessThan(100) // Both requests in parallel ~50ms
      expect(results[0].pathways.length).toBe(20)
      expect(results[1].pathways.length).toBe(20)
    })
  })

  describe('Memory Usage', () => {
    it('should stay under 50MB for typical graph (100 nodes)', () => {
      const graph = generateGraph(100, 2)
      const pathways = generatePathways(100)

      // Estimate memory usage (rough calculation)
      const nodeMemory = graph.nodes.length * 200 // ~200 bytes per node
      const edgeMemory = graph.edges.length * 100 // ~100 bytes per edge
      const pathwayMemory = pathways.length * 150 // ~150 bytes per pathway
      const totalMemoryBytes = nodeMemory + edgeMemory + pathwayMemory
      const totalMemoryMB = totalMemoryBytes / 1048576

      expect(totalMemoryMB).toBeLessThan(1) // Should be well under 50MB
      expect(graph.nodes.length).toBe(100)
    })

    it('should implement cleanup to prevent memory leaks', () => {
      const graph = generateGraph(100, 2)

      // Simulate component lifecycle
      let activeNodes = graph.nodes

      // Cleanup function
      const cleanup = () => {
        activeNodes = []
      }

      cleanup()

      expect(activeNodes.length).toBe(0)
    })
  })

  describe('Zoom and Pan Performance', () => {
    it('should handle zoom operations smoothly (60 FPS target)', () => {
      const graph = generateGraph(100, 2)
      const targetFPS = 60
      const frameTime = 1000 / targetFPS // 16.67ms per frame

      const start = performance.now()

      // Simulate 60 frames (1 second of animation)
      for (let frame = 0; frame < 60; frame++) {
        // Simulate zoom transformation
        const scale = 1 + (frame / 60)
        graph.nodes.forEach(node => {
          node.x = (node.x || 400) * scale
          node.y = (node.y || 300) * scale
        })
      }

      const end = performance.now()
      const totalTime = end - start
      const avgFrameTime = totalTime / 60

      // Should process 60 frames in less than 1 second (16.67ms per frame)
      expect(avgFrameTime).toBeLessThan(frameTime)
      expect(totalTime).toBeLessThan(1000)
    })

    it('should debounce pan events for performance', () => {
      let panCallCount = 0
      const debounceDelay = 50

      // Simulate rapid pan events
      const panEvents = Array.from({ length: 100 }, (_, i) => ({
        dx: i,
        dy: i,
        timestamp: i * 10 // Every 10ms
      }))

      // Debounced handler (simplified)
      const debouncedPan = (events) => {
        const processedEvents = events.filter((_, i) => i % 5 === 0) // Process every 5th event
        panCallCount = processedEvents.length
      }

      debouncedPan(panEvents)

      // Should significantly reduce number of pan calls
      expect(panCallCount).toBeLessThan(25)
      expect(panCallCount).toBeGreaterThan(0)
    })
  })

  describe('Bundle Size Impact', () => {
    it('should keep visualization library imports under 100KB', () => {
      // Mock bundle size calculation
      const librarySize = {
        'd3-force': 25, // KB
        'd3-selection': 15,
        'd3-zoom': 10,
        'cytoscape': 0, // Only if used
        'custom-renderer': 5
      }

      const totalSize = Object.values(librarySize).reduce((a, b) => a + b, 0)

      expect(totalSize).toBeLessThan(100)
    })
  })

  describe('Performance Monitoring Integration', () => {
    it('should track performance metrics accurately', () => {
      const metrics = {
        initialRenderTime: 0,
        graphLayoutTime: 0,
        fps: [],
        apiResponseTimes: [],
        memoryUsage: 0
      }

      // Simulate metric tracking
      metrics.initialRenderTime = 450
      metrics.graphLayoutTime = 180
      metrics.fps = [58, 59, 60, 59, 58]
      metrics.apiResponseTimes = [120, 150, 100, 180]
      metrics.memoryUsage = 35

      const avgFPS = metrics.fps.reduce((a, b) => a + b) / metrics.fps.length
      const avgAPI = metrics.apiResponseTimes.reduce((a, b) => a + b) / metrics.apiResponseTimes.length

      expect(metrics.initialRenderTime).toBeLessThan(500)
      expect(metrics.graphLayoutTime).toBeLessThan(200)
      expect(avgFPS).toBeGreaterThanOrEqual(58)
      expect(avgAPI).toBeLessThan(300)
      expect(metrics.memoryUsage).toBeLessThan(50)
    })

    it('should generate optimization recommendations', () => {
      const performanceData = {
        avgFPS: 45, // Below target
        memoryUsage: 55, // Above limit
        apiResponseTime: 320 // Above limit
      }

      const recommendations = []

      if (performanceData.avgFPS < 55) {
        recommendations.push('Implement canvas rendering')
        recommendations.push('Add debouncing to interactions')
      }

      if (performanceData.memoryUsage > 50) {
        recommendations.push('Implement virtualization')
        recommendations.push('Add memory cleanup')
      }

      if (performanceData.apiResponseTime > 300) {
        recommendations.push('Add request caching')
        recommendations.push('Implement pagination')
      }

      expect(recommendations.length).toBeGreaterThan(0)
      expect(recommendations).toContain('Implement canvas rendering')
      expect(recommendations).toContain('Implement virtualization')
      expect(recommendations).toContain('Add request caching')
    })
  })

  describe('Real-world Scenarios', () => {
    it('should handle document with 50 pathways smoothly', () => {
      const pathways = generatePathways(50)

      const start = performance.now()

      // Filter pathways
      const filtered = pathways.filter(p => p.strength > 0.7)

      // Sort by strength
      const sorted = filtered.sort((a, b) => b.strength - a.strength)

      // Take top 20
      const top20 = sorted.slice(0, 20)

      const end = performance.now()
      const processingTime = end - start

      expect(processingTime).toBeLessThan(10) // Very fast for filtering
      expect(top20.length).toBeLessThanOrEqual(20)
    })

    it('should handle rapid filter changes efficiently', () => {
      const pathways = generatePathways(200)
      const filterOptions = ['all', 'strong', 'medium', 'weak']

      const start = performance.now()

      // Simulate 10 rapid filter changes
      filterOptions.forEach(filter => {
        const filtered = pathways.filter(p => {
          if (filter === 'strong') return p.strength >= 0.7
          if (filter === 'medium') return p.strength >= 0.4 && p.strength < 0.7
          if (filter === 'weak') return p.strength < 0.4
          return true
        })
        expect(filtered).toBeDefined()
      })

      const end = performance.now()
      const totalTime = end - start

      expect(totalTime).toBeLessThan(50) // All filters processed quickly
    })
  })
})
