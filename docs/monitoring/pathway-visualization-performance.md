# Pathway Visualization Performance Monitoring (SYNAP-56)

## Overview

Comprehensive performance monitoring system for the Pathway Visualization feature, tracking rendering performance, memory usage, API response times, and providing actionable optimization recommendations.

## Performance Targets

### Critical Metrics

| Metric | Target | Warning | Critical |
|--------|--------|---------|----------|
| **Initial Render** | <500ms | 500-750ms | >750ms |
| **Graph Layout (100 nodes)** | <200ms | 200-300ms | >300ms |
| **Zoom/Pan FPS** | 60 FPS | 45-55 FPS | <45 FPS |
| **Memory Usage** | <50MB | 40-50MB | >50MB |
| **API Response** | <300ms | 250-300ms | >300ms |
| **Bundle Size** | <100KB | 90-100KB | >100KB |

## Implementation

### Performance Monitor Composable

Location: `/src/neurogarden/src/composables/usePerformanceMonitor.ts`

```typescript
import { usePerformanceMonitor } from '@/composables/usePerformanceMonitor'

// In your component
const {
  metrics,
  warnings,
  isPerformanceGood,
  startMark,
  endMark,
  trackAPICall,
  updateGraphMetrics,
  getPerformanceSummary
} = usePerformanceMonitor()

// Track render performance
startMark('initial-render')
// ... render logic ...
const renderTime = endMark('initial-render')

// Track API calls
const apiStart = performance.now()
const data = await fetchPathways()
trackAPICall('fetchPathways', performance.now() - apiStart)

// Update graph metrics
updateGraphMetrics(nodes.length, edges.length)

// Get summary report
const summary = getPerformanceSummary()
console.log(summary)
```

### Performance Marks

Track specific operations:

```typescript
// Initial render
startMark('initial-render')
// ... component mount and initial render ...
endMark('initial-render') // Auto-checks against 500ms threshold

// Graph layout computation
startMark('graph-layout', { nodes: 100, algorithm: 'force' })
// ... D3 force simulation ...
endMark('graph-layout') // Auto-checks against 200ms threshold

// Custom operations
startMark('filter-pathways')
const filtered = pathways.filter(...)
endMark('filter-pathways')
```

### FPS Monitoring

Automatic monitoring during interactions:

```typescript
// Automatically starts on mount
onMounted(() => {
  // FPS monitoring starts automatically
  // Updates every frame:
  // - metrics.currentFPS
  // - metrics.avgFPS
  // - metrics.minFPS
  // - metrics.maxFPS
})

// Warnings triggered automatically:
// - Warning if FPS < 45
// - Critical if FPS < 30
```

### Memory Monitoring

Continuous memory tracking (every 2 seconds):

```typescript
// Automatically monitors:
// - metrics.currentMemory (MB)
// - metrics.peakMemory (MB)
// - metrics.memoryDelta (MB from start)

// Warnings triggered automatically:
// - Warning if memory > 40MB
// - Critical if memory > 50MB
```

### API Performance Tracking

Track all API calls:

```typescript
// Manual tracking
const startTime = performance.now()
const data = await cortexAPI.getPathways(documentId)
trackAPICall('getPathways', performance.now() - startTime)

// Interceptor pattern (recommended)
axios.interceptors.response.use(
  response => {
    const duration = Date.now() - response.config.metadata.startTime
    trackAPICall(response.config.url, duration)
    return response
  }
)

// Metrics tracked:
// - metrics.apiResponseTimes (last 100 calls)
// - metrics.avgApiResponseTime
// - metrics.slowestApiCall
```

## Performance Warnings

### Warning System

Warnings are automatically generated when thresholds are exceeded:

```typescript
interface PerformanceWarning {
  type: 'fps' | 'memory' | 'api' | 'render' | 'layout'
  severity: 'warning' | 'critical'
  message: string
  value: number
  threshold: number
  timestamp: number
  recommendation?: string
}

// Access warnings
const { warnings, criticalWarnings } = usePerformanceMonitor()

// Warning examples:
{
  type: 'fps',
  severity: 'critical',
  message: 'Critical FPS drop detected',
  value: 28,
  threshold: 30,
  recommendation: 'Reduce node count, disable physics, or implement canvas rendering'
}
```

### Automatic Recommendations

Based on current metrics, the system provides optimization recommendations:

```typescript
const recommendations = getOptimizationRecommendations()

// Example recommendations:
[
  'Implement canvas rendering for better performance',
  'Add debouncing to zoom/pan handlers',
  'Implement virtualization for large node counts',
  'Use WebWorkers for layout computation',
  'Add request caching for repeated queries'
]
```

## Optimization Strategies

### 1. Rendering Optimization

#### Canvas Rendering for Large Graphs

Use canvas instead of SVG/DOM for graphs with >500 nodes:

```typescript
import { useCanvasGraph } from '@/performance/canvas-graph'

const { canvasRef, setData, performanceMetrics } = useCanvasGraph({
  width: 800,
  height: 600,
  backgroundColor: '#ffffff',
  nodeRadius: 5,
  enablePhysics: true,
  maxNodes: 1000
})

// Use canvas for better performance
setData({ nodes, links })
```

#### Virtualization

Only render visible nodes in viewport:

```typescript
const visibleNodes = computed(() => {
  const viewport = getViewport()
  return nodes.value.filter(node =>
    isInViewport(node, viewport)
  )
})
```

### 2. Interaction Optimization

#### Debouncing Zoom/Pan

Reduce render calls during interactions:

```typescript
import { useDebounceFn } from '@vueuse/core'

const debouncedZoom = useDebounceFn((transform) => {
  applyZoomTransform(transform)
}, 50) // 50ms debounce

onZoom((transform) => {
  debouncedZoom(transform)
})
```

#### Disable Physics During Interaction

```typescript
const handleDragStart = () => {
  simulation.value.stop()
}

const handleDragEnd = () => {
  simulation.value.alpha(0.3).restart()
}
```

### 3. Memory Optimization

#### Cleanup on Navigation

```typescript
onUnmounted(() => {
  // Stop simulations
  simulation.value?.stop()

  // Clear references
  nodes.value = []
  edges.value = []

  // Cancel pending requests
  abortController.abort()
})
```

#### Lazy Loading Node Details

```typescript
const nodeDetails = ref<Map<string, NodeDetails>>(new Map())

const loadNodeDetails = async (nodeId: string) => {
  if (!nodeDetails.value.has(nodeId)) {
    const details = await fetchNodeDetails(nodeId)
    nodeDetails.value.set(nodeId, details)
  }
  return nodeDetails.value.get(nodeId)
}
```

### 4. API Optimization

#### Request Caching

```typescript
const cache = new Map<string, CacheEntry>()

const fetchWithCache = async (key: string, fetcher: () => Promise<any>) => {
  if (cache.has(key)) {
    const entry = cache.get(key)!
    if (Date.now() - entry.timestamp < 300000) { // 5 min TTL
      return entry.data
    }
  }

  const data = await fetcher()
  cache.set(key, { data, timestamp: Date.now() })
  return data
}
```

#### Pagination

```typescript
const pageSize = 50
const currentPage = ref(0)

const paginatedPathways = computed(() => {
  const start = currentPage.value * pageSize
  return allPathways.value.slice(start, start + pageSize)
})
```

### 5. Bundle Size Optimization

#### Code Splitting

```typescript
// Lazy load visualization libraries
const GraphView = defineAsyncComponent(() =>
  import('./components/GraphView.vue')
)
```

#### Tree Shaking

Import only needed D3 modules:

```typescript
// ❌ Bad - imports entire D3
import * as d3 from 'd3'

// ✅ Good - imports only needed modules
import { forceSimulation, forceLink, forceManyBody } from 'd3-force'
import { select } from 'd3-selection'
import { zoom } from 'd3-zoom'
```

## Performance Testing

### Test Suite

Location: `/tests/performance/pathway-visualization-performance.test.js`

Run performance tests:

```bash
npm run test:performance

# Or specific test suite
npm test -- tests/performance/pathway-visualization-performance.test.js
```

### Benchmarks

Test different graph sizes:

```javascript
describe('Graph Size Benchmarks', () => {
  const sizes = [10, 50, 100, 500, 1000]

  sizes.forEach(size => {
    it(`should render ${size} nodes within performance budget`, () => {
      const graph = generateGraph(size)
      const startTime = performance.now()

      renderGraph(graph)

      const renderTime = performance.now() - startTime
      const budget = size <= 100 ? 500 : size <= 500 ? 1000 : 2000

      expect(renderTime).toBeLessThan(budget)
    })
  })
})
```

## Monitoring Dashboard

### Real-time Metrics Display

```vue
<template>
  <div class="performance-dashboard">
    <div class="metric" :class="{ warning: metrics.avgFPS < 55 }">
      <span class="label">FPS:</span>
      <span class="value">{{ metrics.avgFPS }}</span>
    </div>

    <div class="metric" :class="{ warning: metrics.currentMemory > 40 }">
      <span class="label">Memory:</span>
      <span class="value">{{ metrics.currentMemory.toFixed(2) }} MB</span>
    </div>

    <div class="metric" :class="{ warning: metrics.avgApiResponseTime > 250 }">
      <span class="label">API:</span>
      <span class="value">{{ metrics.avgApiResponseTime.toFixed(0) }} ms</span>
    </div>

    <div class="warnings" v-if="warnings.length > 0">
      <div v-for="warning in warnings"
           :key="warning.timestamp"
           :class="['warning-item', warning.severity]">
        {{ warning.message }}
      </div>
    </div>
  </div>
</template>
```

### Export Metrics

Export performance data for analysis:

```typescript
const exportMetrics = () => {
  const data = {
    ...metrics.value,
    warnings: warnings.value,
    summary: getPerformanceSummary(),
    timestamp: Date.now(),
    environment: {
      userAgent: navigator.userAgent,
      viewport: {
        width: window.innerWidth,
        height: window.innerHeight
      }
    }
  }

  // Send to analytics or download
  downloadJSON(data, `performance-${Date.now()}.json`)
}
```

## Integration with Existing Components

### PathwayConnections.vue

```vue
<script setup>
import { usePerformanceMonitor } from '@/composables/usePerformanceMonitor'

const {
  startMark,
  endMark,
  trackRender,
  updateGraphMetrics
} = usePerformanceMonitor()

onMounted(() => {
  startMark('initial-render')
  // ... render logic ...
  endMark('initial-render')
})

watch([pathways], () => {
  trackRender()
  updateGraphMetrics(pathways.value.length, 0)
})
</script>
```

### GraphView.vue

```vue
<script setup>
import { usePerformanceMonitor } from '@/composables/usePerformanceMonitor'

const {
  startMark,
  endMark,
  updateGraphMetrics,
  metrics
} = usePerformanceMonitor()

const renderGraph = () => {
  startMark('graph-layout')

  // D3 layout computation
  simulation.value
    .nodes(nodes.value)
    .force('link').links(edges.value)

  endMark('graph-layout')
  updateGraphMetrics(nodes.value.length, edges.value.length)
}

// Show performance indicator
const performanceStatus = computed(() => {
  if (metrics.value.avgFPS >= 55) return 'good'
  if (metrics.value.avgFPS >= 45) return 'warning'
  return 'critical'
})
</script>
```

## Continuous Monitoring

### Development Mode

Enable verbose logging:

```typescript
// .env.development
VITE_PERFORMANCE_LOGGING=true
VITE_PERFORMANCE_WARNINGS=true

// In code
if (import.meta.env.VITE_PERFORMANCE_LOGGING) {
  console.log('[Performance]', getPerformanceSummary())
}
```

### Production Mode

Send metrics to analytics:

```typescript
onUnmounted(() => {
  if (import.meta.env.PROD) {
    const summary = getPerformanceSummary()

    // Send to analytics service
    analytics.track('pathway_visualization_performance', {
      avgFPS: summary.metrics.render.fps,
      peakMemory: summary.metrics.memory.peak,
      avgApiTime: summary.metrics.api.avgResponseTime,
      nodeCount: summary.metrics.graph.nodes
    })
  }
})
```

## Next Steps

1. ✅ **Performance monitoring infrastructure** - Complete
2. ✅ **Comprehensive test suite** - Complete
3. ⏳ **Integrate with PathwayConnections component** - Ready
4. ⏳ **Integrate with GraphView component** - Ready
5. ⏳ **Add performance dashboard UI** - Pending
6. ⏳ **Set up production monitoring** - Pending
7. ⏳ **Conduct real-world performance testing** - Pending

## References

- [Web Performance APIs](https://developer.mozilla.org/en-US/docs/Web/API/Performance)
- [D3 Performance Best Practices](https://observablehq.com/@d3/learn-d3-performance)
- [Canvas vs SVG Performance](https://www.w3.org/Graphics/SVG/)
- [Vue 3 Performance Optimization](https://vuejs.org/guide/best-practices/performance.html)
