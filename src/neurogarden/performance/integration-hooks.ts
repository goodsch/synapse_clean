/**
 * React Hooks for Easy Performance Monitoring Integration
 * Provides simple hooks for components to track their performance automatically
 */

import React, { useEffect, useRef, useCallback, useState } from 'react';
import { uiPerformanceMonitor } from './ui-performance-monitor';
import { reactProfiler } from './react-profiler';
import { webSocketMonitor } from './websocket-monitor';

export interface PerformanceMetrics {
  renderTime: number;
  memoryUsage: number;
  reRenderCount: number;
  lastUpdate: number;
}

export interface GraphPerformanceOptions {
  nodeCountThreshold: number;
  fpsThreshold: number;
  enableGPUAcceleration: boolean;
  enableVirtualization: boolean;
}

// Hook for automatic component performance tracking
export function useComponentPerformance(componentName: string, dependencies: any[] = []) {
  const renderStartTime = useRef<number>(0);
  const renderCount = useRef<number>(0);
  const [metrics, setMetrics] = useState<PerformanceMetrics | null>(null);

  // Track render start time
  renderStartTime.current = performance.now();
  renderCount.current++;

  useEffect(() => {
    const endTime = performance.now();
    const renderTime = endTime - renderStartTime.current;
    
    // Track with performance monitor
    uiPerformanceMonitor.trackComponentRender(
      componentName, 
      renderStartTime.current, 
      endTime, 
      { dependencies, renderCount: renderCount.current }
    );

    // Update local metrics
    setMetrics({
      renderTime,
      memoryUsage: (performance as any).memory?.usedJSHeapSize || 0,
      reRenderCount: renderCount.current,
      lastUpdate: endTime
    });
  }, dependencies);

  const trackCustomEvent = useCallback((eventName: string, data?: any) => {
    performance.mark(`${componentName}-${eventName}`);
    console.log(`Performance event: ${componentName}-${eventName}`, data);
  }, [componentName]);

  return {
    metrics,
    trackEvent: trackCustomEvent,
    isSlowRender: metrics ? metrics.renderTime > 16.67 : false,
    renderCount: renderCount.current
  };
}

// Hook for graph visualization performance
export function useGraphPerformance(options: Partial<GraphPerformanceOptions> = {}) {
  const defaultOptions: GraphPerformanceOptions = {
    nodeCountThreshold: 1000,
    fpsThreshold: 55,
    enableGPUAcceleration: true,
    enableVirtualization: true,
    ...options
  };

  const [graphMetrics, setGraphMetrics] = useState({
    fps: 0,
    nodeCount: 0,
    renderTime: 0,
    memoryUsage: 0
  });

  const [recommendations, setRecommendations] = useState<string[]>([]);

  const trackGraphRender = useCallback((metrics: {
    nodeCount: number;
    fps: number;
    renderTime: number;
    memoryUsage?: number;
  }) => {
    setGraphMetrics(metrics);
    
    // Track with performance monitor
    uiPerformanceMonitor.trackGraphVisualization(metrics);
    
    // Generate recommendations
    const newRecommendations = [];
    
    if (metrics.nodeCount > defaultOptions.nodeCountThreshold) {
      newRecommendations.push('Consider enabling virtualization for better performance with large datasets');
    }
    
    if (metrics.fps < defaultOptions.fpsThreshold) {
      newRecommendations.push('Enable GPU acceleration or reduce visual complexity');
    }
    
    if (metrics.renderTime > 16.67) {
      newRecommendations.push('Optimize rendering pipeline - consider batching or level-of-detail');
    }
    
    setRecommendations(newRecommendations);
  }, [defaultOptions]);

  return {
    metrics: graphMetrics,
    recommendations,
    trackRender: trackGraphRender,
    shouldVirtualize: graphMetrics.nodeCount > defaultOptions.nodeCountThreshold,
    shouldOptimize: graphMetrics.fps < defaultOptions.fpsThreshold
  };
}

// Hook for WebSocket performance monitoring
export function useWebSocketPerformance(webSocket: WebSocket | null) {
  const [metrics, setMetrics] = useState({
    latency: 0,
    throughput: 0,
    messageQueue: 0,
    connectionStability: 1
  });

  const [isHealthy, setIsHealthy] = useState(true);

  useEffect(() => {
    if (!webSocket) return;

    // Start monitoring
    webSocketMonitor.monitorWebSocket(webSocket);

    // Update metrics every second
    const interval = setInterval(() => {
      const dashboardData = webSocketMonitor.getDashboardData();
      const currentMetrics = dashboardData.metrics;
      
      setMetrics(currentMetrics);
      
      // Determine health status
      const healthy = 
        currentMetrics.latency < 200 &&
        currentMetrics.messageQueue < 20 &&
        currentMetrics.connectionStability > 0.8;
      
      setIsHealthy(healthy);
    }, 1000);

    return () => {
      clearInterval(interval);
    };
  }, [webSocket]);

  const sendOptimizedMessage = useCallback((message: any, priority: 'high' | 'normal' | 'low' = 'normal') => {
    if (!webSocket) return;

    // Add priority and optimize message
    const optimizedMessage = {
      ...message,
      priority,
      timestamp: Date.now(),
      compressed: JSON.stringify(message).length > 1000
    };

    webSocket.send(JSON.stringify(optimizedMessage));
  }, [webSocket]);

  return {
    metrics,
    isHealthy,
    sendMessage: sendOptimizedMessage,
    recommendations: {
      enableCompression: metrics.latency > 100,
      implementBatching: metrics.messageQueue > 10,
      upgradeConnection: metrics.connectionStability < 0.8
    }
  };
}

// Hook for memory performance monitoring
export function useMemoryPerformance() {
  const [memoryMetrics, setMemoryMetrics] = useState({
    used: 0,
    total: 0,
    percentage: 0
  });

  const [isOptimized, setIsOptimized] = useState(true);

  useEffect(() => {
    const updateMemoryMetrics = () => {
      const memory = (performance as any).memory;
      if (memory) {
        const used = memory.usedJSHeapSize;
        const total = memory.totalJSHeapSize;
        const percentage = (used / total) * 100;
        
        setMemoryMetrics({ used, total, percentage });
        setIsOptimized(percentage < 80); // Consider optimized if under 80%
      }
    };

    updateMemoryMetrics();
    const interval = setInterval(updateMemoryMetrics, 2000);

    return () => clearInterval(interval);
  }, []);

  const forceGarbageCollection = useCallback(() => {
    if (window.gc) {
      window.gc();
    }
  }, []);

  return {
    metrics: memoryMetrics,
    isOptimized,
    forceGC: forceGarbageCollection,
    recommendations: {
      cleanup: memoryMetrics.percentage > 80,
      optimizeComponents: memoryMetrics.percentage > 90,
      enableLazyLoading: memoryMetrics.used > 100 * 1024 * 1024 // 100MB
    }
  };
}

// Hook for browser performance metrics
export function useBrowserPerformance() {
  const [vitals, setVitals] = useState({
    lcp: 0, // Largest Contentful Paint
    fid: 0, // First Input Delay
    cls: 0, // Cumulative Layout Shift
    ttfb: 0 // Time to First Byte
  });

  const [performanceScore, setPerformanceScore] = useState(100);

  useEffect(() => {
    // Measure Core Web Vitals
    const measureVitals = () => {
      // LCP
      const lcpEntries = performance.getEntriesByType('largest-contentful-paint');
      if (lcpEntries.length > 0) {
        const lcp = lcpEntries[lcpEntries.length - 1].startTime;
        setVitals(prev => ({ ...prev, lcp }));
      }

      // Navigation timing for TTFB
      const navEntry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
      if (navEntry) {
        const ttfb = navEntry.responseStart - navEntry.requestStart;
        setVitals(prev => ({ ...prev, ttfb }));
      }
    };

    measureVitals();
    
    // Listen for layout shift entries
    if ('LayoutShift' in window) {
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.entryType === 'layout-shift' && !(entry as any).hadRecentInput) {
            setVitals(prev => ({ ...prev, cls: prev.cls + (entry as any).value }));
          }
        }
      });
      observer.observe({ entryTypes: ['layout-shift'] });

      return () => observer.disconnect();
    }
  }, []);

  // Calculate performance score based on Core Web Vitals
  useEffect(() => {
    let score = 100;
    
    // LCP scoring (good: <2.5s, needs improvement: <4s, poor: ≥4s)
    if (vitals.lcp > 4000) score -= 30;
    else if (vitals.lcp > 2500) score -= 15;
    
    // CLS scoring (good: <0.1, needs improvement: <0.25, poor: ≥0.25)
    if (vitals.cls > 0.25) score -= 25;
    else if (vitals.cls > 0.1) score -= 10;
    
    // TTFB scoring (good: <800ms, needs improvement: <1800ms, poor: ≥1800ms)
    if (vitals.ttfb > 1800) score -= 20;
    else if (vitals.ttfb > 800) score -= 10;
    
    setPerformanceScore(Math.max(0, score));
  }, [vitals]);

  return {
    vitals,
    score: performanceScore,
    grade: performanceScore >= 90 ? 'A' : performanceScore >= 75 ? 'B' : performanceScore >= 60 ? 'C' : 'D',
    recommendations: {
      optimizeLCP: vitals.lcp > 2500,
      reduceCLS: vitals.cls > 0.1,
      improveTTFB: vitals.ttfb > 800
    }
  };
}

// Hook for comprehensive dashboard data
export function usePerformanceDashboard(refreshInterval = 1000) {
  const [dashboardData, setDashboardData] = useState(null);
  const [isMonitoring, setIsMonitoring] = useState(false);

  const startMonitoring = useCallback(() => {
    uiPerformanceMonitor.startMonitoring();
    setIsMonitoring(true);
  }, []);

  const stopMonitoring = useCallback(() => {
    uiPerformanceMonitor.stopMonitoring();
    setIsMonitoring(false);
  }, []);

  useEffect(() => {
    if (!isMonitoring) return;

    const fetchData = () => {
      try {
        const data = uiPerformanceMonitor.getDashboardData();
        setDashboardData(data);
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
      }
    };

    fetchData();
    const interval = setInterval(fetchData, refreshInterval);
    return () => clearInterval(interval);
  }, [isMonitoring, refreshInterval]);

  return {
    data: dashboardData,
    isMonitoring,
    startMonitoring,
    stopMonitoring,
    exportData: () => uiPerformanceMonitor.exportMetrics()
  };
}

// Higher-order component for automatic performance tracking
export function withPerformanceTracking<P extends object>(
  Component: React.ComponentType<P>,
  componentName?: string
) {
  const PerformanceTrackedComponent = React.forwardRef<any, P>((props, ref) => {
    const name = componentName || Component.displayName || Component.name || 'UnknownComponent';
    const { metrics, trackEvent } = useComponentPerformance(name, [props]);

    return (
      <React.Profiler id={name} onRender={reactProfiler.onRender}>
        <Component {...props} ref={ref} />
      </React.Profiler>
    );
  });

  PerformanceTrackedComponent.displayName = `withPerformanceTracking(${componentName || Component.displayName || Component.name})`;
  return PerformanceTrackedComponent;
}

// Custom hook for performance optimization suggestions
export function useOptimizationSuggestions(componentName: string) {
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const { metrics } = useComponentPerformance(componentName);
  const { metrics: memoryMetrics } = useMemoryPerformance();
  const { vitals } = useBrowserPerformance();

  useEffect(() => {
    const newSuggestions = [];

    // Component-specific suggestions
    if (metrics && metrics.renderTime > 16.67) {
      newSuggestions.push('Consider using React.memo() or useMemo() to optimize rendering');
    }

    if (metrics && metrics.reRenderCount > 10) {
      newSuggestions.push('Use useCallback() to prevent unnecessary re-renders');
    }

    // Memory suggestions
    if (memoryMetrics.percentage > 80) {
      newSuggestions.push('Implement component lazy loading to reduce memory usage');
    }

    // Browser performance suggestions
    if (vitals.cls > 0.1) {
      newSuggestions.push('Reserve space for dynamic content to improve Cumulative Layout Shift');
    }

    if (vitals.lcp > 2500) {
      newSuggestions.push('Optimize images and fonts to improve Largest Contentful Paint');
    }

    setSuggestions(newSuggestions);
  }, [metrics, memoryMetrics, vitals]);

  return suggestions;
}

export default {
  useComponentPerformance,
  useGraphPerformance,
  useWebSocketPerformance,
  useMemoryPerformance,
  useBrowserPerformance,
  usePerformanceDashboard,
  useOptimizationSuggestions,
  withPerformanceTracking
};
