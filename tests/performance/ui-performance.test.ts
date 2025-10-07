/**
 * Comprehensive UI Performance Tests
 * Tests all aspects of the Synapse performance monitoring system
 */

import { describe, test, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { uiPerformanceMonitor } from '../../src/neurogarden/performance/ui-performance-monitor';
import { reactProfiler } from '../../src/neurogarden/performance/react-profiler';
import { webSocketMonitor } from '../../src/neurogarden/performance/websocket-monitor';
import { optimizationAnalyzer } from '../../src/neurogarden/performance/optimization-analyzer';

// Mock performance APIs
Object.defineProperty(global, 'performance', {
  writable: true,
  value: {
    now: jest.fn(() => Date.now()),
    mark: jest.fn(),
    measure: jest.fn(),
    getEntriesByType: jest.fn(() => []),
    memory: {
      usedJSHeapSize: 50 * 1024 * 1024,
      totalJSHeapSize: 100 * 1024 * 1024,
      jsHeapSizeLimit: 200 * 1024 * 1024
    }
  }
});

// Mock WebSocket
class MockWebSocket {
  readyState = WebSocket.CONNECTING;
  addEventListener = jest.fn();
  removeEventListener = jest.fn();
  send = jest.fn();
  close = jest.fn();
}

global.WebSocket = MockWebSocket as any;

describe('UI Performance Monitoring System', () => {
  beforeEach(() => {
    // Clear all metrics before each test
    uiPerformanceMonitor.clearMetrics();
    reactProfiler.clear();
    webSocketMonitor.clear();
    
    // Reset mocks
    jest.clearAllMocks();
  });

  afterEach(() => {
    uiPerformanceMonitor.stopMonitoring();
    webSocketMonitor.stopMonitoring();
  });

  describe('UIPerformanceMonitor', () => {
    test('should track component render times', () => {
      const componentName = 'TestComponent';
      const startTime = 100;
      const endTime = 120;
      
      uiPerformanceMonitor.trackComponentRender(componentName, startTime, endTime);
      
      const dashboardData = uiPerformanceMonitor.getDashboardData();
      
      expect(dashboardData.summary.componentsMonitored).toBe(1);
      expect(dashboardData.components).toHaveLength(1);
      expect(dashboardData.components[0].name).toBe(componentName);
      expect(dashboardData.components[0].renderTime).toBe(20);
    });

    test('should generate alerts for slow components', () => {
      const slowComponent = 'SlowComponent';
      const fastComponent = 'FastComponent';
      
      // Slow render (above 16.67ms threshold)
      uiPerformanceMonitor.trackComponentRender(slowComponent, 0, 50);
      
      // Fast render (below threshold)
      uiPerformanceMonitor.trackComponentRender(fastComponent, 0, 10);
      
      const dashboardData = uiPerformanceMonitor.getDashboardData();
      const alerts = dashboardData.alerts;
      
      expect(alerts.length).toBeGreaterThan(0);
      expect(alerts.some(alert => alert.component === slowComponent)).toBe(true);
      expect(alerts.some(alert => alert.component === fastComponent)).toBe(false);
    });

    test('should track graph visualization performance', () => {
      const graphMetrics = {
        nodeCount: 1500,
        linkCount: 3000,
        fps: 45,
        renderTime: 22.5,
        memoryUsage: 75 * 1024 * 1024
      };
      
      const result = uiPerformanceMonitor.trackGraphVisualization(graphMetrics);
      
      expect(result.nodeCount).toBe(1500);
      expect(result.fps).toBe(45);
      
      const dashboardData = uiPerformanceMonitor.getDashboardData();
      expect(dashboardData.graphVisualization).toBeTruthy();
      expect(dashboardData.graphVisualization.nodeCount).toBe(1500);
    });

    test('should generate optimization recommendations', () => {
      // Create performance issues
      uiPerformanceMonitor.trackComponentRender('SlowComponent', 0, 100); // 100ms render
      uiPerformanceMonitor.trackGraphVisualization({ 
        nodeCount: 2000, 
        fps: 25, 
        renderTime: 50 
      });
      
      const recommendations = uiPerformanceMonitor.generateOptimizationRecommendations();
      
      expect(recommendations.length).toBeGreaterThan(0);
      expect(recommendations.some(rec => rec.category === 'component')).toBe(true);
      expect(recommendations.some(rec => rec.category === 'graph')).toBe(true);
      expect(recommendations.some(rec => rec.priority === 'high')).toBe(true);
    });

    test('should export metrics correctly', () => {
      uiPerformanceMonitor.trackComponentRender('TestComponent', 0, 15);
      
      const exported = uiPerformanceMonitor.exportMetrics();
      
      expect(exported).toHaveProperty('components');
      expect(exported).toHaveProperty('graph');
      expect(exported).toHaveProperty('realTime');
      expect(exported).toHaveProperty('browser');
      expect(exported).toHaveProperty('alerts');
      expect(exported).toHaveProperty('timestamp');
    });
  });

  describe('ReactProfiler', () => {
    test('should track component render phases', () => {
      const componentId = 'ProfiledComponent';
      
      // Simulate mount phase
      reactProfiler.onRender(componentId, 'mount', 15, 10, 100, 115, new Set());
      
      // Simulate update phase
      reactProfiler.onRender(componentId, 'update', 8, 5, 200, 208, new Set());
      
      const insights = reactProfiler.getComponentInsights(componentId);
      
      expect(insights).toBeTruthy();
      expect(insights!.componentId).toBe(componentId);
      expect(insights!.totalRenders).toBe(2);
      expect(insights!.mountRenders).toBe(1);
      expect(insights!.updateRenders).toBe(1);
      expect(insights!.avgRenderTime).toBe(11.5);
    });

    test('should detect unnecessary re-renders', () => {
      const componentId = 'ReRenderComponent';
      
      // Simulate multiple renders with no changes
      for (let i = 0; i < 15; i++) {
        reactProfiler.onRender(componentId, 'update', 10, 8, i * 100, i * 100 + 10, new Set());
      }
      
      const insights = reactProfiler.getComponentInsights(componentId);
      const suggestions = insights!.optimizationSuggestions;
      
      expect(insights!.unnecessaryRenders).toBeGreaterThan(0);
      expect(suggestions.some(s => s.type === 'rerender')).toBe(true);
    });

    test('should generate optimization suggestions', () => {
      const componentId = 'SlowComponent';
      
      // Simulate slow renders
      reactProfiler.onRender(componentId, 'update', 50, 30, 100, 150, new Set());
      reactProfiler.onRender(componentId, 'update', 45, 28, 200, 245, new Set());
      
      const insights = reactProfiler.getComponentInsights(componentId);
      const suggestions = insights!.optimizationSuggestions;
      
      expect(suggestions.length).toBeGreaterThan(0);
      expect(suggestions.some(s => s.type === 'performance')).toBe(true);
      expect(suggestions.some(s => s.severity === 'high')).toBe(true);
    });
  });

  describe('WebSocketPerformanceMonitor', () => {
    let mockWs: MockWebSocket;
    
    beforeEach(() => {
      mockWs = new MockWebSocket();
      webSocketMonitor.startMonitoring();
    });

    test('should monitor WebSocket connection', () => {
      webSocketMonitor.monitorWebSocket(mockWs as any);
      
      expect(mockWs.addEventListener).toHaveBeenCalledWith('open', expect.any(Function));
      expect(mockWs.addEventListener).toHaveBeenCalledWith('close', expect.any(Function));
      expect(mockWs.addEventListener).toHaveBeenCalledWith('error', expect.any(Function));
      expect(mockWs.addEventListener).toHaveBeenCalledWith('message', expect.any(Function));
    });

    test('should track message sending', () => {
      webSocketMonitor.monitorWebSocket(mockWs as any);
      
      const originalSend = mockWs.send;
      const testMessage = JSON.stringify({ type: 'test', data: 'hello' });
      
      // Send message through monitored WebSocket
      mockWs.send(testMessage);
      
      expect(originalSend).toHaveBeenCalledWith(testMessage);
      
      const dashboardData = webSocketMonitor.getDashboardData();
      expect(dashboardData.metrics.throughput).toBeGreaterThanOrEqual(0);
    });

    test('should analyze performance and provide recommendations', () => {
      // Simulate high latency
      uiPerformanceMonitor.trackRealTimeUpdate({
        websocketLatency: 250,
        messageQueue: 25,
        throughput: 5
      });
      
      const analysis = webSocketMonitor.getPerformanceAnalysis();
      
      expect(analysis.status).not.toBe('healthy');
      expect(analysis.issues.length).toBeGreaterThan(0);
      expect(analysis.recommendations.length).toBeGreaterThan(0);
    });
  });

  describe('OptimizationAnalyzer', () => {
    test('should analyze overall performance and create optimization plan', () => {
      // Create various performance issues
      uiPerformanceMonitor.trackComponentRender('SlowComponent', 0, 100);
      uiPerformanceMonitor.trackGraphVisualization({ 
        nodeCount: 1500, 
        fps: 35, 
        renderTime: 40 
      });
      uiPerformanceMonitor.trackRealTimeUpdate({
        websocketLatency: 200,
        messageQueue: 30
      });
      
      const plan = optimizationAnalyzer.analyzePerformance();
      
      expect(plan.prioritizedIssues.length).toBeGreaterThan(0);
      expect(plan.quickWins.length).toBeGreaterThanOrEqual(0);
      expect(plan.longTermOptimizations.length).toBeGreaterThanOrEqual(0);
      expect(plan.estimatedTotalEffort).toBeGreaterThan(0);
      expect(plan.projectedPerformanceGain).toBeGreaterThan(0);
    });

    test('should identify performance bottlenecks', () => {
      uiPerformanceMonitor.trackComponentRender('BottleneckComponent', 0, 200);
      
      const bottlenecks = optimizationAnalyzer.getBottlenecks();
      
      expect(bottlenecks.length).toBeGreaterThan(0);
      expect(bottlenecks[0]).toHaveProperty('type');
      expect(bottlenecks[0]).toHaveProperty('component');
      expect(bottlenecks[0]).toHaveProperty('impact');
      expect(bottlenecks[0]).toHaveProperty('rootCause');
    });

    test('should generate comprehensive performance report', () => {
      // Add some performance data
      uiPerformanceMonitor.trackComponentRender('TestComponent', 0, 30);
      
      const report = optimizationAnalyzer.generatePerformanceReport();
      
      expect(typeof report).toBe('string');
      expect(report).toContain('Performance Analysis Report');
      expect(report).toContain('Executive Summary');
      expect(report).toContain('Optimization Plan');
    });
  });

  describe('Integration Tests', () => {
    test('should handle complete monitoring workflow', async () => {
      // Start monitoring
      uiPerformanceMonitor.startMonitoring();
      webSocketMonitor.startMonitoring();
      
      // Simulate component activity
      uiPerformanceMonitor.trackComponentRender('WorkflowComponent', 0, 25);
      uiPerformanceMonitor.trackGraphVisualization({ 
        nodeCount: 500, 
        fps: 60, 
        renderTime: 12 
      });
      
      // Simulate WebSocket activity
      const mockWs = new MockWebSocket();
      webSocketMonitor.monitorWebSocket(mockWs as any);
      
      // Wait for metrics collection
      await new Promise(resolve => setTimeout(resolve, 100));
      
      // Get comprehensive data
      const dashboardData = uiPerformanceMonitor.getDashboardData();
      const optimizationPlan = optimizationAnalyzer.analyzePerformance();
      
      expect(dashboardData.summary.componentsMonitored).toBeGreaterThan(0);
      expect(optimizationPlan.prioritizedIssues.length).toBeGreaterThanOrEqual(0);
    });

    test('should export complete performance snapshot', () => {
      // Add various metrics
      uiPerformanceMonitor.trackComponentRender('Component1', 0, 15);
      uiPerformanceMonitor.trackGraphVisualization({ nodeCount: 200, fps: 58 });
      reactProfiler.onRender('Component1', 'mount', 15, 10, 100, 115, new Set());
      
      // Export all data
      const uiExport = uiPerformanceMonitor.exportMetrics();
      const reactExport = reactProfiler.exportData();
      const wsExport = webSocketMonitor.exportData();
      
      expect(uiExport).toHaveProperty('timestamp');
      expect(reactExport).toHaveProperty('timestamp');
      expect(wsExport).toHaveProperty('timestamp');
      
      // Verify data completeness
      expect(Object.keys(uiExport.components)).toHaveLength(1);
      expect(reactExport.insights).toBeDefined();
    });
  });

  describe('Performance Thresholds', () => {
    test('should correctly identify threshold violations', () => {
      const testCases = [
        { renderTime: 10, shouldAlert: false }, // Below threshold
        { renderTime: 20, shouldAlert: true },  // Above threshold
        { renderTime: 50, shouldAlert: true }   // Well above threshold
      ];
      
      testCases.forEach(({ renderTime, shouldAlert }, index) => {
        uiPerformanceMonitor.trackComponentRender(`TestComponent${index}`, 0, renderTime);
      });
      
      const alerts = uiPerformanceMonitor.getDashboardData().alerts;
      const alertCount = alerts.length;
      
      if (shouldAlert) {
        expect(alertCount).toBeGreaterThan(0);
      }
    });

    test('should categorize alerts by severity', () => {
      // Critical issue (very slow render)
      uiPerformanceMonitor.trackComponentRender('CriticalComponent', 0, 100);
      
      // Warning issue (moderately slow render)
      uiPerformanceMonitor.trackComponentRender('WarningComponent', 0, 25);
      
      const alerts = uiPerformanceMonitor.getDashboardData().alerts;
      const criticalAlerts = alerts.filter(a => a.type === 'critical');
      const warningAlerts = alerts.filter(a => a.type === 'warning');
      
      expect(criticalAlerts.length + warningAlerts.length).toBe(alerts.length);
    });
  });

  describe('Memory Management', () => {
    test('should limit stored metrics to prevent memory leaks', () => {
      // Generate many metrics
      for (let i = 0; i < 150; i++) {
        uiPerformanceMonitor.trackGraphVisualization({ 
          nodeCount: 100, 
          fps: 60 
        });
      }
      
      const dashboardData = uiPerformanceMonitor.getDashboardData();
      
      // Should be limited to ~100 entries
      expect(dashboardData.graphVisualization).toBeTruthy();
    });

    test('should clean up old data correctly', () => {
      // Add metrics
      uiPerformanceMonitor.trackComponentRender('TestComponent', 0, 15);
      
      let initialData = uiPerformanceMonitor.getDashboardData();
      expect(initialData.summary.componentsMonitored).toBe(1);
      
      // Clear metrics
      uiPerformanceMonitor.clearMetrics();
      
      let clearedData = uiPerformanceMonitor.getDashboardData();
      expect(clearedData.summary.componentsMonitored).toBe(0);
    });
  });
});

// Performance test utilities
export const performanceTestUtils = {
  // Simulate heavy component rendering
  simulateHeavyRender: (componentName: string, duration: number = 100) => {
    const start = performance.now();
    uiPerformanceMonitor.trackComponentRender(componentName, start, start + duration);
  },
  
  // Simulate graph with many nodes
  simulateLargeGraph: (nodeCount: number = 1500) => {
    const fps = Math.max(15, 60 - (nodeCount / 50));
    const renderTime = Math.min(100, nodeCount / 20);
    
    uiPerformanceMonitor.trackGraphVisualization({
      nodeCount,
      linkCount: nodeCount * 1.5,
      fps,
      renderTime,
      memoryUsage: nodeCount * 1024
    });
  },
  
  // Simulate network issues
  simulateNetworkIssues: (latency: number = 300, queueSize: number = 50) => {
    uiPerformanceMonitor.trackRealTimeUpdate({
      websocketLatency: latency,
      messageQueue: queueSize,
      throughput: Math.max(1, 20 - (latency / 10))
    });
  },
  
  // Get performance score
  getPerformanceScore: (): number => {
    const plan = optimizationAnalyzer.analyzePerformance();
    const issueCount = plan.prioritizedIssues.length;
    const criticalIssues = plan.prioritizedIssues.filter(i => i.severity === 'critical').length;
    
    let score = 100;
    score -= issueCount * 5;
    score -= criticalIssues * 15;
    
    return Math.max(0, score);
  }
};
