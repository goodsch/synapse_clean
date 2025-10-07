/**
 * Synapse UI Performance Monitoring System
 * Comprehensive performance monitoring and optimization for React components,
 * knowledge graph visualization, and real-time communication
 */

// Core monitoring systems
export { uiPerformanceMonitor, UIPerformanceMonitor } from './ui-performance-monitor';
export { reactProfiler, ReactProfiler, PerformanceProfiler } from './react-profiler';
export { webSocketMonitor, WebSocketPerformanceMonitor } from './websocket-monitor';
export { optimizationAnalyzer, PerformanceOptimizationAnalyzer } from './optimization-analyzer';

// React integration hooks
export {
  useComponentPerformance,
  useGraphPerformance,
  useWebSocketPerformance,
  useMemoryPerformance,
  useBrowserPerformance,
  usePerformanceDashboard,
  useOptimizationSuggestions,
  withPerformanceTracking
} from './integration-hooks';

// Dashboard and UI components
export { PerformanceDashboard } from './dashboard';

// Example components and usage patterns
export {
  OptimizedKnowledgeGraph,
  OptimizedRealTimeChat,
  OptimizedLargeList
} from './example-usage';

// Existing graph performance utilities
export { CanvasGraphRenderer, useCanvasGraph } from './canvas-graph';
export { useVirtualScroll, VirtualListComponent } from './virtualization';

// Types and interfaces
export type {
  ComponentMetrics,
  GraphVisualizationMetrics,
  RealTimeMetrics,
  BrowserMetrics,
  PerformanceAlert,
  OptimizationRecommendation,
  OptimizationAnalysis,
  PerformanceBottleneck,
  OptimizationPlan
} from './ui-performance-monitor';

export type {
  RenderPhase,
  ComponentProfile
} from './react-profiler';

export type {
  WebSocketMetrics,
  MessageTiming
} from './websocket-monitor';

export type {
  PerformanceMetrics,
  GraphPerformanceOptions
} from './integration-hooks';

// Quick setup function for easy integration
export function setupPerformanceMonitoring(options: {
  enableReactProfiling?: boolean;
  enableGraphMonitoring?: boolean;
  enableWebSocketMonitoring?: boolean;
  enableBrowserMetrics?: boolean;
  dashboardContainer?: HTMLElement;
  refreshInterval?: number;
} = {}) {
  const {
    enableReactProfiling = true,
    enableGraphMonitoring = true,
    enableWebSocketMonitoring = true,
    enableBrowserMetrics = true,
    refreshInterval = 1000
  } = options;

  // Start monitoring systems
  if (enableReactProfiling || enableGraphMonitoring || enableBrowserMetrics) {
    uiPerformanceMonitor.startMonitoring();
  }

  console.log('🚀 Synapse Performance Monitoring initialized', {
    reactProfiling: enableReactProfiling,
    graphMonitoring: enableGraphMonitoring,
    webSocketMonitoring: enableWebSocketMonitoring,
    browserMetrics: enableBrowserMetrics,
    refreshInterval
  });

  return {
    // Control methods
    start: () => uiPerformanceMonitor.startMonitoring(),
    stop: () => uiPerformanceMonitor.stopMonitoring(),
    clear: () => {
      uiPerformanceMonitor.clearMetrics();
      reactProfiler.clear();
      webSocketMonitor.clear();
    },
    
    // Data export
    exportMetrics: () => ({
      ui: uiPerformanceMonitor.exportMetrics(),
      components: reactProfiler.exportData(),
      websocket: webSocketMonitor.exportData(),
      timestamp: Date.now()
    }),
    
    // Analysis
    getOptimizationPlan: () => optimizationAnalyzer.analyzePerformance(),
    getBottlenecks: () => optimizationAnalyzer.getBottlenecks(),
    generateReport: () => optimizationAnalyzer.generatePerformanceReport()
  };
}

// Performance monitoring constants
export const PERFORMANCE_THRESHOLDS = {
  RENDER_TIME_WARNING: 16.67, // 60fps target
  RENDER_TIME_CRITICAL: 33.33, // 30fps minimum
  FPS_WARNING: 55,
  FPS_CRITICAL: 30,
  MEMORY_WARNING: 100 * 1024 * 1024, // 100MB
  MEMORY_CRITICAL: 250 * 1024 * 1024, // 250MB
  LATENCY_WARNING: 100, // ms
  LATENCY_CRITICAL: 300, // ms
  CLS_WARNING: 0.1,
  CLS_CRITICAL: 0.25,
  LCP_WARNING: 2500, // ms
  LCP_CRITICAL: 4000, // ms
};

// Default export for easy access to main monitoring system
export default {
  monitor: uiPerformanceMonitor,
  profiler: reactProfiler,
  websocket: webSocketMonitor,
  optimizer: optimizationAnalyzer,
  setup: setupPerformanceMonitoring,
  thresholds: PERFORMANCE_THRESHOLDS
};
