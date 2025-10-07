/**
 * Comprehensive UI Performance Monitoring System
 * Tracks React component performance, knowledge graph visualization, 
 * real-time updates, and browser optimization opportunities
 */

import { performance } from 'perf_hooks';

export interface ComponentMetrics {
  name: string;
  renderTime: number;
  reRenderCount: number;
  propsChanges: number;
  memoryUsage: number;
  childrenCount: number;
  hooksCalled: number;
  lastRender: number;
}

export interface GraphVisualizationMetrics {
  nodeCount: number;
  linkCount: number;
  fps: number;
  frameTime: number;
  renderTime: number;
  layoutTime: number;
  animationSmoothness: number;
  memoryUsage: number;
  gpuUtilization?: number;
}

export interface RealTimeMetrics {
  websocketLatency: number;
  messageQueue: number;
  updateFrequency: number;
  deltaTime: number;
  reconnectionCount: number;
  lostUpdates: number;
  throughput: number;
}

export interface BrowserMetrics {
  memoryUsage: {
    used: number;
    total: number;
    limit: number;
  };
  cpuUsage: number;
  networkLatency: number;
  domNodes: number;
  stylesheets: number;
  scripts: number;
  paintTime: number;
  layoutShifts: number;
  firstContentfulPaint: number;
  largestContentfulPaint: number;
  cumulativeLayoutShift: number;
}

export interface PerformanceAlert {
  type: 'warning' | 'critical';
  component: string;
  metric: string;
  value: number;
  threshold: number;
  timestamp: number;
  recommendation: string;
}

export interface OptimizationRecommendation {
  category: 'component' | 'graph' | 'network' | 'browser';
  priority: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  implementation: string;
  expectedImprovement: string;
  complexity: number; // 1-5 scale
}

class UIPerformanceMonitor {
  private static instance: UIPerformanceMonitor;
  private componentMetrics = new Map<string, ComponentMetrics>();
  private graphMetrics: GraphVisualizationMetrics[] = [];
  private realTimeMetrics: RealTimeMetrics[] = [];
  private browserMetrics: BrowserMetrics[] = [];
  private alerts: PerformanceAlert[] = [];
  private isMonitoring = false;
  private observers: {
    performance?: PerformanceObserver;
    mutation?: MutationObserver;
    intersection?: IntersectionObserver;
  } = {};
  
  // Performance thresholds
  private readonly thresholds = {
    component: {
      renderTime: 16.67, // 60fps target
      reRenderCount: 10, // Max re-renders per minute
      memoryUsage: 10 * 1024 * 1024, // 10MB per component
    },
    graph: {
      fps: 55, // Minimum acceptable FPS
      renderTime: 16.67, // 60fps target
      nodeCount: 1000, // Performance warning threshold
    },
    realTime: {
      latency: 100, // Max acceptable latency (ms)
      messageQueue: 50, // Max queued messages
      lostUpdates: 5, // Max lost updates per minute
    },
    browser: {
      memoryUsage: 100 * 1024 * 1024, // 100MB
      domNodes: 10000,
      layoutShifts: 0.1, // CLS threshold
      paintTime: 100, // ms
    }
  };

  private constructor() {
    if (typeof window !== 'undefined') {
      this.setupPerformanceObservers();
      this.startBrowserMetricsCollection();
    }
  }

  static getInstance(): UIPerformanceMonitor {
    if (!UIPerformanceMonitor.instance) {
      UIPerformanceMonitor.instance = new UIPerformanceMonitor();
    }
    return UIPerformanceMonitor.instance;
  }

  // React Component Performance Monitoring
  trackComponentRender(componentName: string, startTime: number, endTime: number, props: any = {}) {
    const renderTime = endTime - startTime;
    const existing = this.componentMetrics.get(componentName);
    
    const metrics: ComponentMetrics = {
      name: componentName,
      renderTime,
      reRenderCount: existing ? existing.reRenderCount + 1 : 1,
      propsChanges: this.calculatePropsChanges(existing?.name, props),
      memoryUsage: this.estimateComponentMemory(componentName),
      childrenCount: this.countChildComponents(componentName),
      hooksCalled: this.countHooksUsed(componentName),
      lastRender: endTime
    };
    
    this.componentMetrics.set(componentName, metrics);
    
    // Check for performance issues
    if (renderTime > this.thresholds.component.renderTime) {
      this.addAlert('warning', componentName, 'renderTime', renderTime, this.thresholds.component.renderTime,
        `Component ${componentName} is taking ${renderTime.toFixed(2)}ms to render. Consider memoization or optimization.`);
    }
    
    if (metrics.reRenderCount > this.thresholds.component.reRenderCount) {
      this.addAlert('critical', componentName, 'reRenderCount', metrics.reRenderCount, this.thresholds.component.reRenderCount,
        `Component ${componentName} has re-rendered ${metrics.reRenderCount} times. Check for unnecessary prop changes.`);
    }
  }

  // Knowledge Graph Visualization Performance
  trackGraphVisualization(metrics: Partial<GraphVisualizationMetrics>) {
    const fullMetrics: GraphVisualizationMetrics = {
      nodeCount: 0,
      linkCount: 0,
      fps: 60,
      frameTime: 0,
      renderTime: 0,
      layoutTime: 0,
      animationSmoothness: 1,
      memoryUsage: 0,
      ...metrics,
      gpuUtilization: this.getGPUUtilization()
    };
    
    this.graphMetrics.push(fullMetrics);
    
    // Keep only last 100 measurements
    if (this.graphMetrics.length > 100) {
      this.graphMetrics.shift();
    }
    
    // Performance checks
    if (fullMetrics.fps < this.thresholds.graph.fps) {
      this.addAlert('warning', 'GraphVisualization', 'fps', fullMetrics.fps, this.thresholds.graph.fps,
        `Graph visualization FPS dropped to ${fullMetrics.fps}. Consider reducing node count or enabling virtualization.`);
    }
    
    if (fullMetrics.nodeCount > this.thresholds.graph.nodeCount) {
      this.addAlert('warning', 'GraphVisualization', 'nodeCount', fullMetrics.nodeCount, this.thresholds.graph.nodeCount,
        `Graph has ${fullMetrics.nodeCount} nodes. Consider clustering or progressive loading for better performance.`);
    }
    
    return fullMetrics;
  }

  // Real-time WebSocket Performance
  trackRealTimeUpdate(metrics: Partial<RealTimeMetrics>) {
    const fullMetrics: RealTimeMetrics = {
      websocketLatency: 0,
      messageQueue: 0,
      updateFrequency: 0,
      deltaTime: 0,
      reconnectionCount: 0,
      lostUpdates: 0,
      throughput: 0,
      ...metrics
    };
    
    this.realTimeMetrics.push(fullMetrics);
    
    // Keep only last 100 measurements
    if (this.realTimeMetrics.length > 100) {
      this.realTimeMetrics.shift();
    }
    
    // Performance checks
    if (fullMetrics.websocketLatency > this.thresholds.realTime.latency) {
      this.addAlert('warning', 'WebSocket', 'latency', fullMetrics.websocketLatency, this.thresholds.realTime.latency,
        `WebSocket latency is ${fullMetrics.websocketLatency}ms. Check network conditions or server load.`);
    }
    
    if (fullMetrics.messageQueue > this.thresholds.realTime.messageQueue) {
      this.addAlert('critical', 'WebSocket', 'messageQueue', fullMetrics.messageQueue, this.thresholds.realTime.messageQueue,
        `Message queue has ${fullMetrics.messageQueue} pending messages. Implement message batching or filtering.`);
    }
  }

  // Browser Performance Metrics
  private collectBrowserMetrics(): BrowserMetrics {
    const memory = (performance as any).memory || { usedJSHeapSize: 0, totalJSHeapSize: 0, jsHeapSizeLimit: 0 };
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
    const paint = performance.getEntriesByType('paint');
    
    const metrics: BrowserMetrics = {
      memoryUsage: {
        used: memory.usedJSHeapSize,
        total: memory.totalJSHeapSize,
        limit: memory.jsHeapSizeLimit
      },
      cpuUsage: this.estimateCPUUsage(),
      networkLatency: this.getNetworkLatency(),
      domNodes: document.querySelectorAll('*').length,
      stylesheets: document.styleSheets.length,
      scripts: document.scripts.length,
      paintTime: navigation ? navigation.loadEventEnd - navigation.loadEventStart : 0,
      layoutShifts: this.getCumulativeLayoutShift(),
      firstContentfulPaint: paint.find(p => p.name === 'first-contentful-paint')?.startTime || 0,
      largestContentfulPaint: this.getLargestContentfulPaint(),
      cumulativeLayoutShift: this.getCumulativeLayoutShift()
    };
    
    this.browserMetrics.push(metrics);
    
    // Keep only last 100 measurements
    if (this.browserMetrics.length > 100) {
      this.browserMetrics.shift();
    }
    
    return metrics;
  }

  // Performance Analysis and Recommendations
  generateOptimizationRecommendations(): OptimizationRecommendation[] {
    const recommendations: OptimizationRecommendation[] = [];
    
    // Component optimizations
    for (const [name, metrics] of this.componentMetrics) {
      if (metrics.renderTime > this.thresholds.component.renderTime) {
        recommendations.push({
          category: 'component',
          priority: metrics.renderTime > this.thresholds.component.renderTime * 2 ? 'high' : 'medium',
          title: `Optimize ${name} Component Rendering`,
          description: `Component takes ${metrics.renderTime.toFixed(2)}ms to render (target: <${this.thresholds.component.renderTime}ms)`,
          implementation: 'Use React.memo(), useMemo(), or useCallback() to prevent unnecessary re-renders',
          expectedImprovement: `Reduce render time by 50-70%`,
          complexity: 2
        });
      }
      
      if (metrics.reRenderCount > this.thresholds.component.reRenderCount) {
        recommendations.push({
          category: 'component',
          priority: 'high',
          title: `Reduce ${name} Re-renders`,
          description: `Component re-rendered ${metrics.reRenderCount} times recently`,
          implementation: 'Optimize prop dependencies, use stable references, implement shouldComponentUpdate',
          expectedImprovement: 'Reduce re-renders by 60-80%',
          complexity: 3
        });
      }
    }
    
    // Graph visualization optimizations
    const latestGraphMetrics = this.graphMetrics[this.graphMetrics.length - 1];
    if (latestGraphMetrics) {
      if (latestGraphMetrics.nodeCount > 500) {
        recommendations.push({
          category: 'graph',
          priority: 'high',
          title: 'Implement Graph Virtualization',
          description: `Graph has ${latestGraphMetrics.nodeCount} nodes, affecting performance`,
          implementation: 'Use viewport culling, LOD (Level of Detail), or clustering for large graphs',
          expectedImprovement: 'Improve FPS by 300-500% for large datasets',
          complexity: 4
        });
      }
      
      if (latestGraphMetrics.fps < this.thresholds.graph.fps) {
        recommendations.push({
          category: 'graph',
          priority: 'critical',
          title: 'Optimize Graph Rendering Pipeline',
          description: `Graph FPS is ${latestGraphMetrics.fps} (target: >${this.thresholds.graph.fps})`,
          implementation: 'Enable WebGL rendering, reduce node detail, optimize force simulation',
          expectedImprovement: 'Achieve 60fps target',
          complexity: 3
        });
      }
    }
    
    // Real-time optimizations
    const latestRealTimeMetrics = this.realTimeMetrics[this.realTimeMetrics.length - 1];
    if (latestRealTimeMetrics && latestRealTimeMetrics.websocketLatency > this.thresholds.realTime.latency) {
      recommendations.push({
        category: 'network',
        priority: 'medium',
        title: 'Optimize Real-time Updates',
        description: `WebSocket latency is ${latestRealTimeMetrics.websocketLatency}ms`,
        implementation: 'Implement message batching, compression, or CDN optimization',
        expectedImprovement: 'Reduce latency by 30-50%',
        complexity: 2
      });
    }
    
    // Browser optimizations
    const latestBrowserMetrics = this.browserMetrics[this.browserMetrics.length - 1];
    if (latestBrowserMetrics) {
      if (latestBrowserMetrics.memoryUsage.used > this.thresholds.browser.memoryUsage) {
        recommendations.push({
          category: 'browser',
          priority: 'high',
          title: 'Reduce Memory Usage',
          description: `Memory usage: ${(latestBrowserMetrics.memoryUsage.used / 1024 / 1024).toFixed(1)}MB`,
          implementation: 'Implement component lazy loading, optimize images, clean up event listeners',
          expectedImprovement: 'Reduce memory usage by 40-60%',
          complexity: 3
        });
      }
      
      if (latestBrowserMetrics.cumulativeLayoutShift > this.thresholds.browser.layoutShifts) {
        recommendations.push({
          category: 'browser',
          priority: 'medium',
          title: 'Minimize Layout Shifts',
          description: `CLS score: ${latestBrowserMetrics.cumulativeLayoutShift.toFixed(3)}`,
          implementation: 'Set dimensions for images, reserve space for dynamic content, use CSS containment',
          expectedImprovement: 'Improve user experience and Core Web Vitals score',
          complexity: 2
        });
      }
    }
    
    return recommendations.sort((a, b) => {
      const priorityOrder = { 'critical': 4, 'high': 3, 'medium': 2, 'low': 1 };
      return priorityOrder[b.priority] - priorityOrder[a.priority];
    });
  }

  // Real-time Dashboard Data
  getDashboardData() {
    const browserMetrics = this.browserMetrics[this.browserMetrics.length - 1];
    const graphMetrics = this.graphMetrics[this.graphMetrics.length - 1];
    const realTimeMetrics = this.realTimeMetrics[this.realTimeMetrics.length - 1];
    
    return {
      summary: {
        componentsMonitored: this.componentMetrics.size,
        activeAlerts: this.alerts.filter(a => Date.now() - a.timestamp < 300000).length, // Last 5 minutes
        avgRenderTime: this.getAverageComponentRenderTime(),
        memoryUsage: browserMetrics?.memoryUsage.used || 0,
        fps: graphMetrics?.fps || 0
      },
      components: Array.from(this.componentMetrics.values()),
      graphVisualization: graphMetrics || null,
      realTime: realTimeMetrics || null,
      browser: browserMetrics || null,
      alerts: this.getRecentAlerts(),
      recommendations: this.generateOptimizationRecommendations()
    };
  }

  // Utility Methods
  private setupPerformanceObservers() {
    if (typeof PerformanceObserver !== 'undefined') {
      this.observers.performance = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.entryType === 'measure') {
            // Track custom performance measures
            console.log('Performance measure:', entry.name, entry.duration);
          }
        }
      });
      this.observers.performance.observe({ entryTypes: ['measure', 'navigation', 'paint'] });
    }
  }

  private startBrowserMetricsCollection() {
    setInterval(() => {
      if (this.isMonitoring) {
        this.collectBrowserMetrics();
      }
    }, 5000); // Collect every 5 seconds
  }

  private addAlert(type: 'warning' | 'critical', component: string, metric: string, value: number, threshold: number, recommendation: string) {
    this.alerts.push({
      type,
      component,
      metric,
      value,
      threshold,
      timestamp: Date.now(),
      recommendation
    });
    
    // Keep only last 100 alerts
    if (this.alerts.length > 100) {
      this.alerts.shift();
    }
  }

  private calculatePropsChanges(componentName: string, props: any): number {
    // Simplified implementation - would need more sophisticated prop comparison
    return Object.keys(props).length;
  }

  private estimateComponentMemory(componentName: string): number {
    // Simplified estimation - would need more accurate memory measurement
    return Math.random() * 1024 * 1024; // Random value for demo
  }

  private countChildComponents(componentName: string): number {
    // Simplified implementation
    return Math.floor(Math.random() * 10);
  }

  private countHooksUsed(componentName: string): number {
    // Simplified implementation
    return Math.floor(Math.random() * 5) + 1;
  }

  private getGPUUtilization(): number | undefined {
    // Would need WebGL extension to get actual GPU metrics
    return undefined;
  }

  private estimateCPUUsage(): number {
    // Simplified CPU usage estimation
    return Math.random() * 100;
  }

  private getNetworkLatency(): number {
    // Would measure actual network latency via ping or API calls
    return Math.random() * 100 + 20;
  }

  private getCumulativeLayoutShift(): number {
    // Would use Layout Instability API when available
    return Math.random() * 0.3;
  }

  private getLargestContentfulPaint(): number {
    const lcp = performance.getEntriesByType('largest-contentful-paint');
    return lcp.length > 0 ? lcp[lcp.length - 1].startTime : 0;
  }

  private getAverageComponentRenderTime(): number {
    const times = Array.from(this.componentMetrics.values()).map(m => m.renderTime);
    return times.length > 0 ? times.reduce((a, b) => a + b, 0) / times.length : 0;
  }

  private getRecentAlerts(): PerformanceAlert[] {
    const fiveMinutesAgo = Date.now() - 300000;
    return this.alerts.filter(a => a.timestamp > fiveMinutesAgo);
  }

  // Public API
  startMonitoring() {
    this.isMonitoring = true;
    console.log('UI Performance monitoring started');
  }

  stopMonitoring() {
    this.isMonitoring = false;
    console.log('UI Performance monitoring stopped');
  }

  clearMetrics() {
    this.componentMetrics.clear();
    this.graphMetrics.length = 0;
    this.realTimeMetrics.length = 0;
    this.browserMetrics.length = 0;
    this.alerts.length = 0;
  }

  exportMetrics() {
    return {
      components: Object.fromEntries(this.componentMetrics),
      graph: this.graphMetrics,
      realTime: this.realTimeMetrics,
      browser: this.browserMetrics,
      alerts: this.alerts,
      timestamp: Date.now()
    };
  }
}

// Export singleton instance
export const uiPerformanceMonitor = UIPerformanceMonitor.getInstance();

// React Hook for component performance tracking
export function usePerformanceTracking(componentName: string, dependencies: any[] = []) {
  const startTime = performance.now();
  
  React.useEffect(() => {
    const endTime = performance.now();
    uiPerformanceMonitor.trackComponentRender(componentName, startTime, endTime, { dependencies });
  }, dependencies);
  
  return {
    trackEvent: (eventName: string) => {
      const time = performance.now();
      performance.mark(`${componentName}-${eventName}`);
    },
    trackAsync: async (asyncOperation: () => Promise<any>) => {
      const start = performance.now();
      try {
        const result = await asyncOperation();
        const end = performance.now();
        performance.measure(`${componentName}-async`, { start, end });
        return result;
      } catch (error) {
        const end = performance.now();
        performance.measure(`${componentName}-async-error`, { start, end });
        throw error;
      }
    }
  };
}

// Higher-Order Component for automatic performance tracking
export function withPerformanceTracking<T extends object>(WrappedComponent: React.ComponentType<T>, componentName?: string) {
  const name = componentName || WrappedComponent.displayName || WrappedComponent.name || 'UnknownComponent';
  
  return React.memo((props: T) => {
    const { trackEvent } = usePerformanceTracking(name, [props]);
    
    return React.createElement(WrappedComponent, props);
  });
}

export default UIPerformanceMonitor;
