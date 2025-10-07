# Synapse UI Performance Monitoring System

Comprehensive performance monitoring for Synapse's React-based user interface, with specialized tracking for knowledge graph visualization, real-time WebSocket communication, and browser optimization.

## 🚀 Features

### Core Monitoring Capabilities
- **React Component Performance**: Render times, re-render tracking, memory usage
- **Knowledge Graph Visualization**: FPS monitoring, node count optimization, GPU utilization
- **Real-time Communication**: WebSocket latency, message queue, throughput tracking
- **Browser Performance**: Core Web Vitals, memory usage, DOM optimization
- **Automated Optimization Analysis**: Smart recommendations with implementation guidance

### Performance Targets
- **60 FPS** smooth animations for knowledge graphs with 1000+ nodes
- **<16.67ms** React component render times (60fps target)
- **<100ms** WebSocket latency for real-time updates
- **<100MB** memory usage for optimal browser performance
- **99.9%** system availability with comprehensive error tracking

## 🔧 Quick Start

### 1. Basic Setup

```typescript
import { setupPerformanceMonitoring } from '@/neurogarden/performance';

// Initialize monitoring system
const monitor = setupPerformanceMonitoring({
  enableReactProfiling: true,
  enableGraphMonitoring: true,
  enableWebSocketMonitoring: true,
  refreshInterval: 1000
});

// Start monitoring
monitor.start();
```

### 2. Component Integration

```tsx
import { useComponentPerformance, withPerformanceTracking } from '@/neurogarden/performance';

// Hook-based monitoring
function MyComponent({ data }: Props) {
  const { metrics, trackEvent, isSlowRender } = useComponentPerformance('MyComponent', [data]);
  
  // Track custom events
  const handleClick = () => {
    trackEvent('user-interaction', { dataSize: data.length });
    // ... handle click
  };
  
  // Performance warning
  if (isSlowRender) {
    console.warn(`MyComponent is rendering slowly: ${metrics?.renderTime}ms`);
  }
  
  return <div onClick={handleClick}>Content</div>;
}

// HOC-based monitoring
const OptimizedComponent = withPerformanceTracking(MyComponent, 'OptimizedComponent');
```

### 3. Knowledge Graph Performance

```tsx
import { useGraphPerformance } from '@/neurogarden/performance';

function KnowledgeGraphVisualization({ nodes, links }: GraphProps) {
  const { 
    metrics, 
    recommendations, 
    trackRender,
    shouldVirtualize 
  } = useGraphPerformance({
    nodeCountThreshold: 1000,
    fpsThreshold: 55
  });
  
  useEffect(() => {
    const startTime = performance.now();
    
    // Render graph...
    renderGraph(nodes, links);
    
    const endTime = performance.now();
    trackRender({
      nodeCount: nodes.length,
      fps: calculateFPS(),
      renderTime: endTime - startTime,
      memoryUsage: estimateMemoryUsage()
    });
  }, [nodes, links]);
  
  return (
    <div>
      {shouldVirtualize && (
        <div className="performance-warning">
          💡 Large dataset detected. Consider enabling virtualization.
        </div>
      )}
      <GraphCanvas nodes={nodes} links={links} />
    </div>
  );
}
```

### 4. Real-time Communication Monitoring

```tsx
import { useWebSocketPerformance } from '@/neurogarden/performance';

function RealTimeComponent({ websocket }: Props) {
  const { 
    metrics, 
    isHealthy, 
    sendMessage,
    recommendations 
  } = useWebSocketPerformance(websocket);
  
  const handleSend = (data: any) => {
    // Automatically optimized message sending
    sendMessage(data, 'normal'); // priority: 'high' | 'normal' | 'low'
  };
  
  return (
    <div>
      <div className={`connection-status ${isHealthy ? 'healthy' : 'unhealthy'}`}>
        Latency: {metrics.latency}ms | Queue: {metrics.messageQueue}
      </div>
      
      {recommendations.enableCompression && (
        <div className="suggestion">
          💡 Enable compression for better performance
        </div>
      )}
    </div>
  );
}
```

### 5. Performance Dashboard

```tsx
import { PerformanceDashboard } from '@/neurogarden/performance';

function AdminPanel() {
  return (
    <div>
      <h1>System Administration</h1>
      <PerformanceDashboard 
        className="performance-section"
        refreshInterval={2000}
        showDetailedMetrics={true}
      />
    </div>
  );
}
```

## 📈 Performance Analysis

### Automated Optimization Recommendations

The system automatically analyzes performance patterns and provides specific optimization recommendations:

```typescript
import { optimizationAnalyzer } from '@/neurogarden/performance';

// Get comprehensive optimization plan
const plan = optimizationAnalyzer.analyzePerformance();

console.log('Priority Issues:', plan.prioritizedIssues);
console.log('Quick Wins:', plan.quickWins);
console.log('Long-term Optimizations:', plan.longTermOptimizations);
console.log('Estimated Effort:', plan.estimatedTotalEffort, 'hours');
console.log('Projected Gain:', plan.projectedPerformanceGain, '%');

// Get performance report
const report = optimizationAnalyzer.generatePerformanceReport();
console.log(report);
```

### Performance Bottleneck Identification

```typescript
const bottlenecks = optimizationAnalyzer.getBottlenecks();

bottlenecks.forEach(bottleneck => {
  console.log(`Bottleneck: ${bottleneck.component}`);
  console.log(`Type: ${bottleneck.type}`);
  console.log(`Impact: ${bottleneck.impact}/100`);
  console.log(`Root Cause: ${bottleneck.rootCause}`);
  console.log(`Fix Complexity: ${bottleneck.fixComplexity}/5`);
});
```

## 📄 Reporting & Analytics

### Generate Performance Reports

```bash
# Generate comprehensive performance report
npm run performance:report

# Run performance tests
npm run test:performance

# Benchmark specific components
npm run performance:benchmark -- --component=KnowledgeGraph
```

### Export Performance Data

```typescript
// Export metrics for analysis
const data = {
  ui: uiPerformanceMonitor.exportMetrics(),
  components: reactProfiler.exportData(),
  websocket: webSocketMonitor.exportData(),
  timestamp: Date.now()
};

// Save to file or send to analytics service
fetch('/api/performance-data', {
  method: 'POST',
  body: JSON.stringify(data)
});
```

## ⚙️ Configuration

### Performance Thresholds

```typescript
import { PERFORMANCE_THRESHOLDS } from '@/neurogarden/performance';

// Customize thresholds
const customThresholds = {
  ...PERFORMANCE_THRESHOLDS,
  RENDER_TIME_WARNING: 20, // Custom warning threshold
  FPS_CRITICAL: 25,        // Custom FPS threshold
  MEMORY_WARNING: 150 * 1024 * 1024 // 150MB
};
```

### Monitoring Options

```typescript
const monitor = setupPerformanceMonitoring({
  // React component monitoring
  enableReactProfiling: true,
  
  // Graph visualization monitoring  
  enableGraphMonitoring: true,
  
  // WebSocket performance tracking
  enableWebSocketMonitoring: true,
  
  // Browser performance metrics
  enableBrowserMetrics: true,
  
  // Update frequency
  refreshInterval: 1000,
  
  // Dashboard container
  dashboardContainer: document.getElementById('dashboard')
});
```

## 📁 API Reference

### Core Monitors

#### UIPerformanceMonitor
- `trackComponentRender(name, startTime, endTime, props)` - Track component render performance
- `trackGraphVisualization(metrics)` - Track graph visualization metrics
- `trackRealTimeUpdate(metrics)` - Track WebSocket/real-time performance
- `getDashboardData()` - Get comprehensive performance data
- `generateOptimizationRecommendations()` - Get optimization suggestions
- `exportMetrics()` - Export all collected metrics

#### ReactProfiler
- `onRender(id, phase, actualDuration, baseDuration, startTime, commitTime)` - React Profiler callback
- `getComponentInsights(componentId)` - Get detailed component performance analysis
- `getAllComponentsInsights()` - Get insights for all components
- `exportData()` - Export profiling data

#### WebSocketMonitor
- `monitorWebSocket(websocket)` - Start monitoring WebSocket connection
- `getPerformanceAnalysis()` - Get network performance analysis
- `getDashboardData()` - Get real-time metrics dashboard data
- `exportData()` - Export WebSocket performance data

### React Hooks

#### useComponentPerformance(componentName, dependencies)
Returns: `{ metrics, trackEvent, isSlowRender, renderCount }`

#### useGraphPerformance(options)
Returns: `{ metrics, recommendations, trackRender, shouldVirtualize, shouldOptimize }`

#### useWebSocketPerformance(webSocket)
Returns: `{ metrics, isHealthy, sendMessage, recommendations }`

#### useMemoryPerformance()
Returns: `{ metrics, isOptimized, forceGC, recommendations }`

#### useBrowserPerformance()
Returns: `{ vitals, score, grade, recommendations }`

## 🔍 Performance Optimization Strategies

### React Component Optimization

1. **Render Time Optimization**
   ```tsx
   // Use React.memo for expensive components
   const ExpensiveComponent = React.memo(({ data }) => {
     const processedData = useMemo(() => 
       expensiveProcessing(data), [data]
     );
     
     return <div>{processedData}</div>;
   });
   ```

2. **Re-render Prevention**
   ```tsx
   // Use useCallback for stable references
   const handleClick = useCallback((id) => {
     onItemClick(id);
   }, [onItemClick]);
   ```

3. **Memory Optimization**
   ```tsx
   // Cleanup in useEffect
   useEffect(() => {
     const cleanup = () => {
       // Clear references, remove listeners
     };
     return cleanup;
   }, []);
   ```

### Knowledge Graph Optimization

1. **Viewport Culling**
   ```typescript
   const visibleNodes = nodes.filter(node => 
     isInViewport(node, viewport)
   );
   ```

2. **Level of Detail (LOD)**
   ```typescript
   const nodeDetail = zoomLevel > 2 ? 'high' : 
                     zoomLevel > 1 ? 'medium' : 'low';
   ```

3. **GPU Acceleration**
   ```typescript
   // Use WebGL for large datasets
   const renderer = webglSupported ? 
     new WebGLRenderer(canvas) : 
     new Canvas2DRenderer(canvas);
   ```

### WebSocket Optimization

1. **Message Batching**
   ```typescript
   const batchedSend = (messages) => {
     const batch = { type: 'batch', messages };
     websocket.send(JSON.stringify(batch));
   };
   ```

2. **Compression**
   ```typescript
   const compressedMessage = compress(JSON.stringify(message));
   websocket.send(compressedMessage);
   ```

3. **Priority Queuing**
   ```typescript
   const sendWithPriority = (message, priority) => {
     messageQueue.enqueue(message, priority);
     processQueue();
   };
   ```

## 🚦 Performance Thresholds & Alerts

### Default Thresholds

| Metric | Excellent | Good | Warning | Critical |
|--------|-----------|------|---------|----------|
| React Render Time | <10ms | <16.67ms | <33.33ms | >50ms |
| Graph FPS | 60+ | 55+ | 30+ | <15 |
| WebSocket Latency | <50ms | <100ms | <200ms | >500ms |
| Memory Usage | <50MB | <100MB | <200MB | >500MB |
| Cumulative Layout Shift | <0.05 | <0.1 | <0.25 | >0.5 |
| Largest Contentful Paint | <1.5s | <2.5s | <4s | >8s |

### Alert Categories

- **🟢 Excellent**: Performance exceeds expectations
- **🟡 Good**: Performance meets targets
- **🟠 Warning**: Performance issues detected, optimization recommended
- **🔴 Critical**: Significant performance problems, immediate action required

## 📊 Metrics Collection

### Automatic Metrics
- Component render times and frequencies
- Memory usage patterns and leaks
- Graph visualization FPS and frame times
- WebSocket message latency and throughput
- Browser Core Web Vitals (CLS, LCP, FID)
- DOM node count and complexity

### Custom Metrics
```typescript
// Track custom performance events
trackEvent('data-processing', {
  itemCount: 1000,
  processingTime: 150,
  memoryUsed: 25 * 1024 * 1024
});

// Track async operations
const result = await trackAsync(async () => {
  return await expensiveAsyncOperation();
});
```

## 🤝 Contributing

When contributing to the performance monitoring system:

1. **Add Performance Tests**: Include performance tests for new components
2. **Update Thresholds**: Adjust thresholds based on real-world usage
3. **Document Optimizations**: Include optimization examples in code
4. **Monitor Regressions**: Use CI/CD to catch performance regressions

### Test Example
```typescript
describe('Component Performance', () => {
  test('should render within performance budget', () => {
    const { trackRender } = renderWithPerformanceTracking(
      <MyComponent data={largeDataset} />
    );
    
    expect(trackRender.renderTime).toBeLessThan(16.67);
    expect(trackRender.memoryUsage).toBeLessThan(10 * 1024 * 1024);
  });
});
```

## 🔗 Integration Examples

See `/src/neurogarden/performance/example-usage.tsx` for comprehensive integration examples including:

- Knowledge Graph with 1000+ nodes
- Real-time chat with WebSocket monitoring
- Virtual scrolling for large lists
- Memory-optimized components
- Performance dashboard implementation

## 🚀 Next Steps

1. **Implement in existing components**: Add performance tracking to critical UI components
2. **Set up monitoring dashboard**: Deploy the performance dashboard for real-time monitoring
3. **Configure alerts**: Set up automated alerts for performance degradation
4. **Analyze and optimize**: Use the optimization recommendations to improve performance
5. **Monitor continuously**: Track performance trends and regressions over time

The Synapse UI Performance Monitoring System provides comprehensive insights and automated optimization recommendations to ensure your React application delivers exceptional user experience with smooth 60fps animations and responsive interactions.
