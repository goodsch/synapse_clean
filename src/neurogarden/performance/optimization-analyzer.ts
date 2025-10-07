/**
 * Advanced Performance Optimization Analyzer
 * Analyzes UI performance patterns and provides specific optimization recommendations
 */

import { uiPerformanceMonitor } from './ui-performance-monitor';
import { reactProfiler } from './react-profiler';
import { webSocketMonitor } from './websocket-monitor';

export interface OptimizationAnalysis {
  category: 'react' | 'graph' | 'network' | 'memory' | 'browser';
  severity: 'low' | 'medium' | 'high' | 'critical';
  issue: string;
  impact: string;
  solution: {
    description: string;
    implementation: string;
    codeExample?: string;
    estimatedEffort: number; // Hours
    expectedImprovement: string;
  };
  metrics: {
    before: any;
    targetAfter: any;
  };
}

export interface PerformanceBottleneck {
  type: 'render' | 'memory' | 'network' | 'computation' | 'layout';
  component: string;
  metric: string;
  currentValue: number;
  targetValue: number;
  impact: number; // 0-100 score
  rootCause: string;
  fixComplexity: number; // 1-5 scale
}

export interface OptimizationPlan {
  prioritizedIssues: OptimizationAnalysis[];
  quickWins: OptimizationAnalysis[];
  longTermOptimizations: OptimizationAnalysis[];
  estimatedTotalEffort: number;
  projectedPerformanceGain: number;
}

class PerformanceOptimizationAnalyzer {
  private static instance: PerformanceOptimizationAnalyzer;
  
  // Performance baselines for comparison
  private readonly baselines = {
    react: {
      renderTime: 16.67, // 60fps
      reRenders: 3, // Per component per minute
      memoryPerComponent: 5 * 1024 * 1024, // 5MB
      hookCallsPerRender: 5
    },
    graph: {
      fps: 60,
      nodeLimit: 1000,
      renderTime: 16.67,
      memoryUsage: 50 * 1024 * 1024 // 50MB
    },
    network: {
      latency: 50, // ms
      throughput: 100, // messages/second
      errorRate: 0.01 // 1%
    },
    browser: {
      memoryLimit: 100 * 1024 * 1024, // 100MB
      domNodeLimit: 5000,
      cumulativeLayoutShift: 0.1
    }
  };

  private constructor() {}

  static getInstance(): PerformanceOptimizationAnalyzer {
    if (!this.instance) {
      this.instance = new PerformanceOptimizationAnalyzer();
    }
    return this.instance;
  }

  // Comprehensive performance analysis
  analyzePerformance(): OptimizationPlan {
    const issues = [
      ...this.analyzeReactPerformance(),
      ...this.analyzeGraphPerformance(),
      ...this.analyzeNetworkPerformance(),
      ...this.analyzeMemoryPerformance(),
      ...this.analyzeBrowserPerformance()
    ];

    return this.createOptimizationPlan(issues);
  }

  // React-specific performance analysis
  private analyzeReactPerformance(): OptimizationAnalysis[] {
    const issues: OptimizationAnalysis[] = [];
    const componentInsights = reactProfiler.getAllComponentsInsights();
    const dashboardData = uiPerformanceMonitor.getDashboardData();

    // Analyze slow components
    componentInsights.forEach(insight => {
      if (!insight) return;

      // Slow rendering components
      if (insight.avgRenderTime > this.baselines.react.renderTime) {
        issues.push({
          category: 'react',
          severity: insight.avgRenderTime > this.baselines.react.renderTime * 2 ? 'high' : 'medium',
          issue: `${insight.componentId} has slow render times`,
          impact: `Component takes ${insight.avgRenderTime.toFixed(2)}ms to render, affecting user experience`,
          solution: {
            description: 'Optimize component rendering performance',
            implementation: 'Apply React performance optimization techniques',
            codeExample: this.generateReactOptimizationCode(insight),
            estimatedEffort: insight.avgRenderTime > 50 ? 8 : 4,
            expectedImprovement: '50-70% reduction in render time'
          },
          metrics: {
            before: { renderTime: insight.avgRenderTime },
            targetAfter: { renderTime: this.baselines.react.renderTime }
          }
        });
      }

      // Excessive re-renders
      if (insight.unnecessaryRenders > 10) {
        issues.push({
          category: 'react',
          severity: 'high',
          issue: `${insight.componentId} has excessive re-renders`,
          impact: `${insight.unnecessaryRenders} unnecessary re-renders detected, wasting computational resources`,
          solution: {
            description: 'Eliminate unnecessary re-renders',
            implementation: 'Optimize prop dependencies and state updates',
            codeExample: this.generateReRenderOptimizationCode(insight),
            estimatedEffort: 4,
            expectedImprovement: '60-80% reduction in re-renders'
          },
          metrics: {
            before: { unnecessaryRenders: insight.unnecessaryRenders },
            targetAfter: { unnecessaryRenders: 2 }
          }
        });
      }
    });

    return issues;
  }

  // Knowledge graph performance analysis
  private analyzeGraphPerformance(): OptimizationAnalysis[] {
    const issues: OptimizationAnalysis[] = [];
    const dashboardData = uiPerformanceMonitor.getDashboardData();
    const graphMetrics = dashboardData.graphVisualization;

    if (!graphMetrics) return issues;

    // Low FPS analysis
    if (graphMetrics.fps < this.baselines.graph.fps) {
      issues.push({
        category: 'graph',
        severity: graphMetrics.fps < 30 ? 'critical' : 'high',
        issue: 'Knowledge graph visualization has low FPS',
        impact: `Current FPS: ${graphMetrics.fps}, causing choppy animations and poor user experience`,
        solution: {
          description: 'Optimize graph rendering pipeline',
          implementation: 'Implement advanced rendering optimizations',
          codeExample: this.generateGraphOptimizationCode(),
          estimatedEffort: 16,
          expectedImprovement: 'Achieve stable 60 FPS for up to 1000 nodes'
        },
        metrics: {
          before: { fps: graphMetrics.fps },
          targetAfter: { fps: this.baselines.graph.fps }
        }
      });
    }

    // Too many nodes
    if (graphMetrics.nodeCount > this.baselines.graph.nodeLimit) {
      issues.push({
        category: 'graph',
        severity: 'high',
        issue: 'Knowledge graph has too many nodes for optimal performance',
        impact: `${graphMetrics.nodeCount} nodes exceed recommended limit of ${this.baselines.graph.nodeLimit}`,
        solution: {
          description: 'Implement graph virtualization and clustering',
          implementation: 'Add viewport culling and level-of-detail rendering',
          codeExample: this.generateGraphVirtualizationCode(),
          estimatedEffort: 20,
          expectedImprovement: 'Handle 5000+ nodes while maintaining 60 FPS'
        },
        metrics: {
          before: { nodeCount: graphMetrics.nodeCount, fps: graphMetrics.fps },
          targetAfter: { nodeCount: graphMetrics.nodeCount, fps: 60 }
        }
      });
    }

    return issues;
  }

  // Network/WebSocket performance analysis
  private analyzeNetworkPerformance(): OptimizationAnalysis[] {
    const issues: OptimizationAnalysis[] = [];
    const websocketData = webSocketMonitor.getDashboardData();
    
    if (!websocketData || !websocketData.metrics) return issues;

    const metrics = websocketData.metrics;

    // High latency
    if (metrics.latency > this.baselines.network.latency * 2) {
      issues.push({
        category: 'network',
        severity: metrics.latency > 200 ? 'high' : 'medium',
        issue: 'High WebSocket latency affecting real-time updates',
        impact: `Current latency: ${metrics.latency}ms, causing delayed user interactions`,
        solution: {
          description: 'Optimize real-time communication',
          implementation: 'Implement message batching and compression',
          codeExample: this.generateWebSocketOptimizationCode(),
          estimatedEffort: 6,
          expectedImprovement: '40-60% reduction in latency'
        },
        metrics: {
          before: { latency: metrics.latency },
          targetAfter: { latency: this.baselines.network.latency }
        }
      });
    }

    // Message queue buildup
    if (metrics.messageQueue > 20) {
      issues.push({
        category: 'network',
        severity: 'high',
        issue: 'WebSocket message queue buildup',
        impact: `${metrics.messageQueue} messages queued, indicating processing bottleneck`,
        solution: {
          description: 'Implement message throttling and prioritization',
          implementation: 'Add message filtering and batch processing',
          codeExample: this.generateMessageQueueOptimizationCode(),
          estimatedEffort: 8,
          expectedImprovement: 'Maintain queue size under 10 messages'
        },
        metrics: {
          before: { messageQueue: metrics.messageQueue },
          targetAfter: { messageQueue: 5 }
        }
      });
    }

    return issues;
  }

  // Memory performance analysis
  private analyzeMemoryPerformance(): OptimizationAnalysis[] {
    const issues: OptimizationAnalysis[] = [];
    const dashboardData = uiPerformanceMonitor.getDashboardData();
    
    if (!dashboardData.browser) return issues;

    const memoryUsage = dashboardData.browser.memoryUsage.used;

    if (memoryUsage > this.baselines.browser.memoryLimit) {
      issues.push({
        category: 'memory',
        severity: memoryUsage > this.baselines.browser.memoryLimit * 2 ? 'critical' : 'high',
        issue: 'High memory usage',
        impact: `Memory usage: ${(memoryUsage / 1024 / 1024).toFixed(1)}MB, may cause browser slowdowns`,
        solution: {
          description: 'Optimize memory usage across components',
          implementation: 'Implement memory management best practices',
          codeExample: this.generateMemoryOptimizationCode(),
          estimatedEffort: 12,
          expectedImprovement: '40-60% reduction in memory usage'
        },
        metrics: {
          before: { memoryUsage },
          targetAfter: { memoryUsage: this.baselines.browser.memoryLimit }
        }
      });
    }

    return issues;
  }

  // Browser performance analysis
  private analyzeBrowserPerformance(): OptimizationAnalysis[] {
    const issues: OptimizationAnalysis[] = [];
    const dashboardData = uiPerformanceMonitor.getDashboardData();
    
    if (!dashboardData.browser) return issues;

    const browser = dashboardData.browser;

    // Cumulative Layout Shift
    if (browser.cumulativeLayoutShift > this.baselines.browser.cumulativeLayoutShift) {
      issues.push({
        category: 'browser',
        severity: 'medium',
        issue: 'High Cumulative Layout Shift (CLS)',
        impact: `CLS: ${browser.cumulativeLayoutShift.toFixed(3)}, affecting user experience and Core Web Vitals`,
        solution: {
          description: 'Minimize unexpected layout shifts',
          implementation: 'Reserve space for dynamic content and optimize image loading',
          codeExample: this.generateCLSOptimizationCode(),
          estimatedEffort: 4,
          expectedImprovement: 'Achieve CLS < 0.1 for better user experience'
        },
        metrics: {
          before: { cls: browser.cumulativeLayoutShift },
          targetAfter: { cls: this.baselines.browser.cumulativeLayoutShift }
        }
      });
    }

    // Too many DOM nodes
    if (browser.domNodes > this.baselines.browser.domNodeLimit) {
      issues.push({
        category: 'browser',
        severity: 'medium',
        issue: 'Excessive DOM nodes',
        impact: `${browser.domNodes} DOM nodes may slow down rendering and interactions`,
        solution: {
          description: 'Optimize DOM structure and implement virtualization',
          implementation: 'Use virtual scrolling and lazy loading for large lists',
          codeExample: this.generateDOMOptimizationCode(),
          estimatedEffort: 8,
          expectedImprovement: 'Reduce DOM nodes by 50-70%'
        },
        metrics: {
          before: { domNodes: browser.domNodes },
          targetAfter: { domNodes: this.baselines.browser.domNodeLimit }
        }
      });
    }

    return issues;
  }

  // Create prioritized optimization plan
  private createOptimizationPlan(issues: OptimizationAnalysis[]): OptimizationPlan {
    // Sort by severity and impact
    const prioritizedIssues = issues.sort((a, b) => {
      const severityWeight = { critical: 4, high: 3, medium: 2, low: 1 };
      return severityWeight[b.severity] - severityWeight[a.severity];
    });

    // Identify quick wins (high impact, low effort)
    const quickWins = issues.filter(issue => 
      issue.solution.estimatedEffort <= 4 && 
      ['high', 'critical'].includes(issue.severity)
    );

    // Identify long-term optimizations (high effort but significant impact)
    const longTermOptimizations = issues.filter(issue => 
      issue.solution.estimatedEffort > 8
    );

    const estimatedTotalEffort = issues.reduce((total, issue) => total + issue.solution.estimatedEffort, 0);
    
    return {
      prioritizedIssues,
      quickWins,
      longTermOptimizations,
      estimatedTotalEffort,
      projectedPerformanceGain: this.calculateProjectedGain(issues)
    };
  }

  // Calculate projected performance gain
  private calculateProjectedGain(issues: OptimizationAnalysis[]): number {
    // Simplified calculation - in reality would be more complex
    const severityWeights = { critical: 0.4, high: 0.3, medium: 0.2, low: 0.1 };
    return issues.reduce((gain, issue) => gain + severityWeights[issue.severity] * 20, 0);
  }

  // Code generation methods for examples
  private generateReactOptimizationCode(insight: any): string {
    return `
// Optimize ${insight.componentId} with React.memo and useMemo
import React, { memo, useMemo, useCallback } from 'react';

const ${insight.componentId} = memo(({ data, onUpdate }) => {
  // Memoize expensive calculations
  const processedData = useMemo(() => {
    return data.map(item => expensiveProcessing(item));
  }, [data]);

  // Stable callback reference
  const handleUpdate = useCallback((id, changes) => {
    onUpdate(id, changes);
  }, [onUpdate]);

  return (
    <div>
      {processedData.map(item => (
        <Item key={item.id} data={item} onUpdate={handleUpdate} />
      ))}
    </div>
  );
});

// Add display name for debugging
${insight.componentId}.displayName = '${insight.componentId}';
    `.trim();
  }

  private generateReRenderOptimizationCode(insight: any): string {
    return `
// Reduce re-renders in ${insight.componentId}
import React, { memo, useCallback, useRef } from 'react';

const ${insight.componentId} = memo(({ items, onChange }) => {
  // Use ref for mutable values that don't trigger re-renders
  const lastUpdateRef = useRef(Date.now());
  
  // Stable callback with proper dependencies
  const handleChange = useCallback((id, value) => {
    lastUpdateRef.current = Date.now();
    onChange?.(id, value);
  }, [onChange]);

  return (
    <div>
      {items.map(item => (
        <MemoizedItem 
          key={item.id} 
          item={item} 
          onChange={handleChange}
        />
      ))}
    </div>
  );
}, (prevProps, nextProps) => {
  // Custom comparison function
  return (
    prevProps.items.length === nextProps.items.length &&
    prevProps.items.every((item, index) => 
      item.id === nextProps.items[index].id &&
      item.version === nextProps.items[index].version
    )
  );
});
    `.trim();
  }

  private generateGraphOptimizationCode(): string {
    return `
// Optimize graph rendering with Canvas and GPU acceleration
class OptimizedGraphRenderer {
  constructor(canvas, options) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.webglCtx = canvas.getContext('webgl2') || canvas.getContext('webgl');
    
    // Enable GPU acceleration if available
    if (this.webglCtx) {
      this.setupWebGLRenderer();
    }
    
    // Use OffscreenCanvas for background processing
    this.offscreenCanvas = new OffscreenCanvas(canvas.width, canvas.height);
  }

  render(nodes, links) {
    // Viewport culling - only render visible nodes
    const visibleNodes = this.cullNodes(nodes);
    
    // Use requestAnimationFrame for smooth 60fps
    if (this.animationId) cancelAnimationFrame(this.animationId);
    
    this.animationId = requestAnimationFrame(() => {
      this.clearCanvas();
      
      // Batch render operations
      this.renderLinks(links, visibleNodes);
      this.renderNodes(visibleNodes);
      
      // Level of detail based on zoom
      if (this.zoomLevel > 1) {
        this.renderLabels(visibleNodes);
      }
    });
  }

  cullNodes(nodes) {
    const viewport = this.getViewport();
    return nodes.filter(node => 
      node.x >= viewport.x && node.x <= viewport.x + viewport.width &&
      node.y >= viewport.y && node.y <= viewport.y + viewport.height
    );
  }
}
    `.trim();
  }

  private generateGraphVirtualizationCode(): string {
    return `
// Graph virtualization for handling 1000+ nodes
class VirtualizedGraph {
  constructor(container, options) {
    this.container = container;
    this.options = { maxVisibleNodes: 200, ...options };
    this.spatialIndex = new QuadTree(); // For fast spatial queries
  }

  updateNodes(allNodes) {
    // Build spatial index for fast lookups
    this.spatialIndex.clear();
    allNodes.forEach(node => this.spatialIndex.insert(node));
    
    // Only render nodes in current viewport
    const viewport = this.getViewportBounds();
    const visibleNodes = this.spatialIndex.queryRange(viewport);
    
    // Limit to prevent performance issues
    const renderNodes = visibleNodes.slice(0, this.options.maxVisibleNodes);
    
    // Cluster distant nodes
    const clusteredNodes = this.clusterNodes(renderNodes);
    
    this.render(clusteredNodes);
  }

  clusterNodes(nodes) {
    const clusters = new Map();
    const clusterRadius = 50 / this.zoomLevel;
    
    return nodes.reduce((result, node) => {
      const clusterKey = \`\${Math.floor(node.x / clusterRadius)},\${Math.floor(node.y / clusterRadius)}\`;
      
      if (clusters.has(clusterKey)) {
        // Add to existing cluster
        const cluster = clusters.get(clusterKey);
        cluster.nodes.push(node);
        cluster.size++;
      } else {
        // Create new cluster
        clusters.set(clusterKey, {
          x: node.x,
          y: node.y,
          size: 1,
          nodes: [node],
          isCluster: true
        });
        result.push(clusters.get(clusterKey));
      }
      
      return result;
    }, []);
  }
}
    `.trim();
  }

  private generateWebSocketOptimizationCode(): string {
    return `
// Optimized WebSocket with batching and compression
class OptimizedWebSocket {
  constructor(url, options = {}) {
    this.ws = new WebSocket(url);
    this.messageQueue = [];
    this.batchTimeout = null;
    this.options = {
      batchDelay: 16, // ~60fps
      maxBatchSize: 10,
      enableCompression: true,
      ...options
    };
    
    this.setupEventHandlers();
  }

  // Batch messages for better performance
  send(message) {
    this.messageQueue.push({
      ...message,
      timestamp: Date.now()
    });
    
    this.scheduleBatchSend();
  }

  scheduleBatchSend() {
    if (this.batchTimeout) return;
    
    this.batchTimeout = setTimeout(() => {
      this.flushMessageQueue();
      this.batchTimeout = null;
    }, this.options.batchDelay);
  }

  flushMessageQueue() {
    if (this.messageQueue.length === 0) return;
    
    const batch = this.messageQueue.splice(0, this.options.maxBatchSize);
    
    const batchMessage = {
      type: 'batch',
      messages: batch,
      timestamp: Date.now()
    };
    
    // Compress if enabled
    const payload = this.options.enableCompression 
      ? this.compress(JSON.stringify(batchMessage))
      : JSON.stringify(batchMessage);
    
    this.ws.send(payload);
  }

  compress(data) {
    // Simple compression - in production use better algorithms
    return data; // Placeholder
  }
}
    `.trim();
  }

  private generateMessageQueueOptimizationCode(): string {
    return `
// Message queue optimization with prioritization
class PriorityMessageQueue {
  constructor() {
    this.queues = {
      high: [],
      normal: [],
      low: []
    };
    this.processing = false;
  }

  enqueue(message, priority = 'normal') {
    // Add message priority and deduplication
    const messageWithPriority = {
      ...message,
      id: message.id || this.generateId(),
      priority,
      timestamp: Date.now()
    };
    
    // Deduplicate messages
    this.deduplicateMessage(messageWithPriority);
    
    this.queues[priority].push(messageWithPriority);
    this.processQueue();
  }

  deduplicateMessage(message) {
    // Remove duplicate messages based on type and target
    Object.values(this.queues).forEach(queue => {
      const index = queue.findIndex(m => 
        m.type === message.type && 
        m.target === message.target
      );
      if (index !== -1) {
        queue.splice(index, 1);
      }
    });
  }

  async processQueue() {
    if (this.processing) return;
    
    this.processing = true;
    
    while (this.hasMessages()) {
      const message = this.getNextMessage();
      if (message) {
        await this.processMessage(message);
      }
      
      // Yield to prevent blocking
      await this.sleep(0);
    }
    
    this.processing = false;
  }

  getNextMessage() {
    // Process high priority first
    if (this.queues.high.length > 0) {
      return this.queues.high.shift();
    }
    if (this.queues.normal.length > 0) {
      return this.queues.normal.shift();
    }
    if (this.queues.low.length > 0) {
      return this.queues.low.shift();
    }
    return null;
  }
}
    `.trim();
  }

  private generateMemoryOptimizationCode(): string {
    return `
// Memory optimization techniques
class MemoryOptimizer {
  constructor() {
    this.cache = new Map();
    this.maxCacheSize = 100;
    this.weakReferences = new WeakMap();
  }

  // Use WeakMap for object references to prevent memory leaks
  setObjectData(obj, data) {
    this.weakReferences.set(obj, data);
  }

  // Implement LRU cache for expensive computations
  memoize(key, computeFn) {
    if (this.cache.has(key)) {
      // Move to end (most recently used)
      const value = this.cache.get(key);
      this.cache.delete(key);
      this.cache.set(key, value);
      return value;
    }

    const result = computeFn();
    
    // Remove oldest if cache is full
    if (this.cache.size >= this.maxCacheSize) {
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }
    
    this.cache.set(key, result);
    return result;
  }

  // Clean up unused references
  cleanup() {
    // Clear caches periodically
    if (this.cache.size > this.maxCacheSize * 0.8) {
      const keysToDelete = Array.from(this.cache.keys()).slice(0, this.maxCacheSize * 0.3);
      keysToDelete.forEach(key => this.cache.delete(key));
    }
    
    // Force garbage collection if available
    if (window.gc) {
      window.gc();
    }
  }
}

// React hook for memory optimization
function useMemoryOptimizedState(initialValue, maxHistory = 5) {
  const [state, setState] = useState(initialValue);
  const historyRef = useRef([]);
  
  const optimizedSetState = useCallback((newValue) => {
    setState(newValue);
    
    // Keep limited history
    historyRef.current.push(newValue);
    if (historyRef.current.length > maxHistory) {
      historyRef.current.shift();
    }
  }, [maxHistory]);
  
  // Cleanup on unmount
  useEffect(() => {
    return () => {
      historyRef.current = [];
    };
  }, []);
  
  return [state, optimizedSetState];
}
    `.trim();
  }

  private generateCLSOptimizationCode(): string {
    return `
// Cumulative Layout Shift optimization
class CLSOptimizer {
  constructor() {
    this.observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.entryType === 'layout-shift' && !entry.hadRecentInput) {
          console.log('Layout shift detected:', entry.value);
        }
      }
    });
    
    if ('layoutInstability' in window) {
      this.observer.observe({entryTypes: ['layout-shift']});
    }
  }

  // Reserve space for dynamic content
  reserveSpace(element, width, height) {
    element.style.minWidth = width + 'px';
    element.style.minHeight = height + 'px';
  }

  // Optimize image loading to prevent layout shifts
  loadImageWithPlaceholder(src, placeholder) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        // Calculate aspect ratio
        const aspectRatio = img.naturalHeight / img.naturalWidth;
        resolve({ src, aspectRatio });
      };
      img.src = src;
    });
  }
}

// React component for CLS-optimized images
const OptimizedImage = ({ src, alt, className }) => {
  const [imageData, setImageData] = useState(null);
  const [isLoaded, setIsLoaded] = useState(false);
  
  useEffect(() => {
    const loadImage = async () => {
      const data = await loadImageWithPlaceholder(src);
      setImageData(data);
      setIsLoaded(true);
    };
    
    loadImage();
  }, [src]);
  
  return (
    <div 
      className={className}
      style={{
        paddingBottom: imageData ? \`\${imageData.aspectRatio * 100}%\` : '50%',
        position: 'relative',
        backgroundColor: '#f0f0f0'
      }}
    >
      {isLoaded && (
        <img
          src={src}
          alt={alt}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover'
          }}
        />
      )}
    </div>
  );
};
    `.trim();
  }

  private generateDOMOptimizationCode(): string {
    return `
// DOM optimization with virtual scrolling
class VirtualScrollOptimizer {
  constructor(container, itemHeight = 50) {
    this.container = container;
    this.itemHeight = itemHeight;
    this.scrollTop = 0;
    this.containerHeight = container.clientHeight;
    
    this.setupScrollListener();
  }

  setupScrollListener() {
    let ticking = false;
    
    this.container.addEventListener('scroll', () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          this.scrollTop = this.container.scrollTop;
          this.updateVisibleItems();
          ticking = false;
        });
        ticking = true;
      }
    });
  }

  updateVisibleItems() {
    const startIndex = Math.floor(this.scrollTop / this.itemHeight);
    const endIndex = Math.min(
      startIndex + Math.ceil(this.containerHeight / this.itemHeight) + 1,
      this.totalItems
    );
    
    // Only render visible items
    this.renderRange(startIndex, endIndex);
  }

  renderRange(start, end) {
    // Remove items outside visible range
    const existingItems = this.container.querySelectorAll('.virtual-item');
    existingItems.forEach(item => {
      const index = parseInt(item.dataset.index);
      if (index < start || index >= end) {
        item.remove();
      }
    });
    
    // Add new visible items
    for (let i = start; i < end; i++) {
      if (!this.container.querySelector(\`[data-index="\${i}"]\`)) {
        this.createItem(i);
      }
    }
  }

  createItem(index) {
    const item = document.createElement('div');
    item.className = 'virtual-item';
    item.dataset.index = index;
    item.style.cssText = \`
      position: absolute;
      top: \${index * this.itemHeight}px;
      height: \${this.itemHeight}px;
      width: 100%;
    \`;
    
    // Populate item content
    item.innerHTML = this.renderItem(index);
    this.container.appendChild(item);
  }
}
    `.trim();
  }

  // Public API methods
  getBottlenecks(): PerformanceBottleneck[] {
    const dashboardData = uiPerformanceMonitor.getDashboardData();
    const bottlenecks: PerformanceBottleneck[] = [];

    // Identify the most critical bottlenecks
    if (dashboardData.summary?.avgRenderTime > 50) {
      bottlenecks.push({
        type: 'render',
        component: 'React Components',
        metric: 'Average Render Time',
        currentValue: dashboardData.summary.avgRenderTime,
        targetValue: 16.67,
        impact: 90,
        rootCause: 'Inefficient component rendering and excessive re-renders',
        fixComplexity: 3
      });
    }

    return bottlenecks.sort((a, b) => b.impact - a.impact);
  }

  generatePerformanceReport(): string {
    const analysis = this.analyzePerformance();
    const bottlenecks = this.getBottlenecks();
    
    return `
# Synapse UI Performance Analysis Report

## Executive Summary
- Total Issues Found: ${analysis.prioritizedIssues.length}
- Quick Wins Available: ${analysis.quickWins.length}
- Estimated Total Effort: ${analysis.estimatedTotalEffort} hours
- Projected Performance Gain: ${analysis.projectedPerformanceGain}%

## Critical Bottlenecks
${bottlenecks.map(b => \`
### \${b.component} - \${b.metric}
- Current: \${b.currentValue}
- Target: \${b.targetValue}
- Impact Score: \${b.impact}/100
- Root Cause: \${b.rootCause}
\`).join('\n')}

## Prioritized Optimization Plan
${analysis.prioritizedIssues.map((issue, index) => \`
### \${index + 1}. \${issue.issue} (\${issue.severity.toUpperCase()})
**Impact:** \${issue.impact}
**Solution:** \${issue.solution.description}
**Effort:** \${issue.solution.estimatedEffort} hours
**Expected Improvement:** \${issue.solution.expectedImprovement}
\`).join('\n')}

## Quick Wins (High Impact, Low Effort)
${analysis.quickWins.map(issue => \`
- \${issue.issue}: \${issue.solution.expectedImprovement} (\${issue.solution.estimatedEffort}h)
\`).join('')}

Generated: ${new Date().toISOString()}
    `.trim();
  }
}

// Export singleton instance
export const optimizationAnalyzer = PerformanceOptimizationAnalyzer.getInstance();
export default PerformanceOptimizationAnalyzer;
