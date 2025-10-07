/**
 * Example Usage of Performance Monitoring System
 * Demonstrates how to integrate performance monitoring into Synapse UI components
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  useComponentPerformance, 
  useGraphPerformance, 
  useWebSocketPerformance,
  useMemoryPerformance,
  useBrowserPerformance,
  useOptimizationSuggestions,
  withPerformanceTracking
} from './integration-hooks';
import { PerformanceDashboard } from './dashboard';

// Example: Performance-monitored Knowledge Graph Component
const KnowledgeGraphVisualization: React.FC<{
  nodes: any[];
  links: any[];
  onNodeClick?: (node: any) => void;
}> = ({ nodes, links, onNodeClick }) => {
  const [fps, setFps] = useState(60);
  const [renderTime, setRenderTime] = useState(0);
  
  // Track component performance
  const { metrics, trackEvent, isSlowRender } = useComponentPerformance(
    'KnowledgeGraphVisualization',
    [nodes.length, links.length]
  );
  
  // Track graph-specific performance
  const { 
    metrics: graphMetrics, 
    recommendations, 
    trackRender,
    shouldVirtualize 
  } = useGraphPerformance({
    nodeCountThreshold: 1000,
    fpsThreshold: 55
  });

  // Get optimization suggestions
  const suggestions = useOptimizationSuggestions('KnowledgeGraphVisualization');

  // Simulate graph rendering
  useEffect(() => {
    const startTime = performance.now();
    
    // Simulate rendering work
    const renderGraph = () => {
      trackEvent('render-start');
      
      // Simulate expensive rendering
      const complexityFactor = Math.min(nodes.length / 100, 10);
      const simulatedRenderTime = complexityFactor * 2;
      
      setTimeout(() => {
        const endTime = performance.now();
        const actualRenderTime = endTime - startTime;
        
        setRenderTime(actualRenderTime);
        setFps(Math.max(10, 60 - complexityFactor));
        
        // Track with graph performance monitor
        trackRender({
          nodeCount: nodes.length,
          fps: 60 - complexityFactor,
          renderTime: actualRenderTime,
          memoryUsage: nodes.length * 1024 // Simulated memory usage
        });
        
        trackEvent('render-complete', { renderTime: actualRenderTime });
      }, simulatedRenderTime);
    };

    renderGraph();
  }, [nodes, links, trackEvent, trackRender]);

  // Optimized node click handler
  const handleNodeClick = useCallback((node: any) => {
    trackEvent('node-click', { nodeId: node.id });
    onNodeClick?.(node);
  }, [onNodeClick, trackEvent]);

  return (
    <div className="knowledge-graph-container">
      {/* Performance Warning */}
      {isSlowRender && (
        <div className="bg-yellow-100 border border-yellow-400 text-yellow-700 px-4 py-3 rounded mb-4">
          ⚠️ Slow rendering detected. Consider optimizing this component.
        </div>
      )}
      
      {/* Virtualization Recommendation */}
      {shouldVirtualize && (
        <div className="bg-blue-100 border border-blue-400 text-blue-700 px-4 py-3 rounded mb-4">
          💡 Large dataset detected ({nodes.length} nodes). Consider enabling virtualization.
        </div>
      )}
      
      {/* Performance Metrics Display */}
      <div className="performance-metrics bg-gray-100 p-2 rounded mb-4 text-xs">
        <div className="grid grid-cols-4 gap-2">
          <div>Render: {renderTime.toFixed(1)}ms</div>
          <div>FPS: {fps}</div>
          <div>Nodes: {nodes.length}</div>
          <div>Memory: {((graphMetrics.memoryUsage || 0) / 1024 / 1024).toFixed(1)}MB</div>
        </div>
      </div>
      
      {/* Optimization Suggestions */}
      {suggestions.length > 0 && (
        <div className="suggestions bg-green-50 border border-green-200 p-3 rounded mb-4">
          <h4 className="font-medium text-green-800 mb-2">💡 Optimization Suggestions:</h4>
          <ul className="text-green-700 text-sm space-y-1">
            {suggestions.map((suggestion, index) => (
              <li key={index}>• {suggestion}</li>
            ))}
          </ul>
        </div>
      )}
      
      {/* Graph Recommendations */}
      {recommendations.length > 0 && (
        <div className="graph-recommendations bg-orange-50 border border-orange-200 p-3 rounded mb-4">
          <h4 className="font-medium text-orange-800 mb-2">🎯 Graph Optimizations:</h4>
          <ul className="text-orange-700 text-sm space-y-1">
            {recommendations.map((rec, index) => (
              <li key={index}>• {rec}</li>
            ))}
          </ul>
        </div>
      )}
      
      {/* Simulated Canvas */}
      <div 
        className="graph-canvas bg-white border rounded"
        style={{ width: '100%', height: '400px' }}
        onClick={() => trackEvent('canvas-interaction')}
      >
        <div className="flex items-center justify-center h-full text-gray-500">
          📊 Knowledge Graph ({nodes.length} nodes, {links.length} links)
          <br />
          <small>FPS: {fps} | Render: {renderTime.toFixed(1)}ms</small>
        </div>
      </div>
    </div>
  );
};

// Example: Performance-monitored Real-time Chat Component
const RealTimeChatComponent: React.FC<{
  webSocket: WebSocket | null;
  messages: any[];
}> = ({ webSocket, messages }) => {
  const [newMessage, setNewMessage] = useState('');
  
  // Track WebSocket performance
  const { 
    metrics: wsMetrics, 
    isHealthy, 
    sendMessage,
    recommendations 
  } = useWebSocketPerformance(webSocket);
  
  // Track component performance
  const { trackEvent } = useComponentPerformance('RealTimeChatComponent', [messages.length]);

  const handleSendMessage = useCallback((priority: 'high' | 'normal' | 'low' = 'normal') => {
    if (!newMessage.trim()) return;
    
    trackEvent('message-send', { messageLength: newMessage.length, priority });
    
    sendMessage({
      type: 'chat_message',
      content: newMessage,
      timestamp: Date.now()
    }, priority);
    
    setNewMessage('');
  }, [newMessage, sendMessage, trackEvent]);

  return (
    <div className="real-time-chat">
      {/* Connection Health Status */}
      <div className={`connection-status p-2 rounded mb-4 text-sm ${
        isHealthy ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
      }`}>
        <div className="flex justify-between items-center">
          <span>{isHealthy ? '🟢 Connected' : '🔴 Connection Issues'}</span>
          <div className="text-xs">
            Latency: {wsMetrics.latency}ms | Queue: {wsMetrics.messageQueue}
          </div>
        </div>
      </div>
      
      {/* WebSocket Recommendations */}
      {Object.values(recommendations).some(Boolean) && (
        <div className="websocket-recommendations bg-yellow-50 border border-yellow-200 p-3 rounded mb-4">
          <h4 className="font-medium text-yellow-800 mb-2">⚡ Connection Optimizations:</h4>
          <div className="text-yellow-700 text-sm space-y-1">
            {recommendations.enableCompression && <div>• Enable message compression for better performance</div>}
            {recommendations.implementBatching && <div>• Implement message batching to reduce queue buildup</div>}
            {recommendations.upgradeConnection && <div>• Connection unstable - consider upgrading infrastructure</div>}
          </div>
        </div>
      )}
      
      {/* Messages List */}
      <div className="messages-list border rounded p-4 mb-4" style={{ height: '300px', overflowY: 'auto' }}>
        {messages.map((msg, index) => (
          <div key={index} className="message mb-2 p-2 bg-gray-50 rounded">
            <div className="text-sm text-gray-600">{new Date(msg.timestamp).toLocaleTimeString()}</div>
            <div>{msg.content}</div>
          </div>
        ))}
      </div>
      
      {/* Message Input */}
      <div className="message-input flex gap-2">
        <input
          type="text"
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
          placeholder="Type a message..."
          className="flex-1 p-2 border rounded"
        />
        <button
          onClick={() => handleSendMessage('high')}
          className="px-4 py-2 bg-red-500 text-white rounded text-sm"
          disabled={!isHealthy}
        >
          High Priority
        </button>
        <button
          onClick={() => handleSendMessage('normal')}
          className="px-4 py-2 bg-blue-500 text-white rounded"
          disabled={!isHealthy}
        >
          Send
        </button>
      </div>
    </div>
  );
};

// Example: Memory-optimized Large List Component
const LargeListComponent: React.FC<{
  items: any[];
  renderItem: (item: any) => React.ReactNode;
}> = ({ items, renderItem }) => {
  const [visibleRange, setVisibleRange] = useState({ start: 0, end: 50 });
  
  // Track memory performance
  const { metrics: memoryMetrics, isOptimized, forceGC, recommendations } = useMemoryPerformance();
  
  // Track component performance
  const { metrics, trackEvent } = useComponentPerformance('LargeListComponent', [items.length]);

  // Virtualized rendering
  const visibleItems = useMemo(() => {
    trackEvent('virtualization-update', { visibleRange });
    return items.slice(visibleRange.start, visibleRange.end);
  }, [items, visibleRange, trackEvent]);

  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const target = e.target as HTMLDivElement;
    const itemHeight = 50; // Assumed item height
    const containerHeight = target.clientHeight;
    const scrollTop = target.scrollTop;
    
    const start = Math.floor(scrollTop / itemHeight);
    const end = Math.min(start + Math.ceil(containerHeight / itemHeight) + 10, items.length);
    
    setVisibleRange({ start, end });
  }, [items.length]);

  return (
    <div className="large-list-container">
      {/* Memory Performance Status */}
      <div className={`memory-status p-2 rounded mb-4 text-sm ${
        isOptimized ? 'bg-green-100 text-green-800' : 'bg-orange-100 text-orange-800'
      }`}>
        <div className="flex justify-between items-center">
          <span>Memory: {(memoryMetrics.used / 1024 / 1024).toFixed(1)}MB ({memoryMetrics.percentage.toFixed(1)}%)</span>
          {!isOptimized && (
            <button onClick={forceGC} className="text-xs bg-orange-200 px-2 py-1 rounded">
              Force GC
            </button>
          )}
        </div>
      </div>
      
      {/* Memory Recommendations */}
      {Object.values(recommendations).some(Boolean) && (
        <div className="memory-recommendations bg-purple-50 border border-purple-200 p-3 rounded mb-4">
          <h4 className="font-medium text-purple-800 mb-2">🧠 Memory Optimizations:</h4>
          <div className="text-purple-700 text-sm space-y-1">
            {recommendations.cleanup && <div>• Consider cleaning up unused components and references</div>}
            {recommendations.optimizeComponents && <div>• Critical: Optimize component memory usage immediately</div>}
            {recommendations.enableLazyLoading && <div>• Enable lazy loading for large datasets</div>}
          </div>
        </div>
      )}
      
      {/* Virtualized List */}
      <div 
        className="list-container border rounded"
        style={{ height: '400px', overflowY: 'auto' }}
        onScroll={handleScroll}
      >
        <div style={{ height: `${items.length * 50}px`, position: 'relative' }}>
          {visibleItems.map((item, index) => (
            <div
              key={visibleRange.start + index}
              style={{
                position: 'absolute',
                top: `${(visibleRange.start + index) * 50}px`,
                width: '100%',
                height: '50px'
              }}
              className="border-b flex items-center px-4"
            >
              {renderItem(item)}
            </div>
          ))}
        </div>
      </div>
      
      {/* Performance Stats */}
      <div className="performance-stats mt-4 text-xs text-gray-600">
        Total items: {items.length} | 
        Visible: {visibleRange.end - visibleRange.start} | 
        Render time: {metrics?.renderTime.toFixed(1)}ms
      </div>
    </div>
  );
};

// Example: Browser Performance Component
const BrowserPerformanceIndicator: React.FC = () => {
  const { vitals, score, grade, recommendations } = useBrowserPerformance();

  return (
    <div className="browser-performance bg-gray-50 p-4 rounded">
      <h3 className="font-medium mb-3">🌐 Browser Performance Score: {score}/100 (Grade: {grade})</h3>
      
      <div className="vitals-grid grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
        <div className={`vital-metric p-3 rounded text-center ${
          vitals.lcp <= 2500 ? 'bg-green-100 text-green-800' : 
          vitals.lcp <= 4000 ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'
        }`}>
          <div className="text-lg font-bold">{(vitals.lcp / 1000).toFixed(1)}s</div>
          <div className="text-xs">LCP</div>
        </div>
        
        <div className={`vital-metric p-3 rounded text-center ${
          vitals.cls <= 0.1 ? 'bg-green-100 text-green-800' : 
          vitals.cls <= 0.25 ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'
        }`}>
          <div className="text-lg font-bold">{vitals.cls.toFixed(3)}</div>
          <div className="text-xs">CLS</div>
        </div>
        
        <div className={`vital-metric p-3 rounded text-center ${
          vitals.ttfb <= 800 ? 'bg-green-100 text-green-800' : 
          vitals.ttfb <= 1800 ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'
        }`}>
          <div className="text-lg font-bold">{vitals.ttfb.toFixed(0)}ms</div>
          <div className="text-xs">TTFB</div>
        </div>
        
        <div className="vital-metric p-3 bg-blue-100 text-blue-800 rounded text-center">
          <div className="text-lg font-bold">{score}</div>
          <div className="text-xs">Score</div>
        </div>
      </div>
      
      {/* Browser Recommendations */}
      {Object.values(recommendations).some(Boolean) && (
        <div className="browser-recommendations bg-indigo-50 border border-indigo-200 p-3 rounded">
          <h4 className="font-medium text-indigo-800 mb-2">🚀 Browser Optimizations:</h4>
          <div className="text-indigo-700 text-sm space-y-1">
            {recommendations.optimizeLCP && <div>• Optimize images and fonts to improve Largest Contentful Paint</div>}
            {recommendations.reduceCLS && <div>• Reserve space for dynamic content to reduce layout shifts</div>}
            {recommendations.improveTTFB && <div>• Optimize server response time and use CDN</div>}
          </div>
        </div>
      )}
    </div>
  );
};

// Main Example Application
const PerformanceMonitoringExample: React.FC = () => {
  const [webSocket, setWebSocket] = useState<WebSocket | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [graphData, setGraphData] = useState({
    nodes: Array.from({ length: 100 }, (_, i) => ({ id: i, label: `Node ${i}` })),
    links: []
  });
  
  // Generate more data for testing
  const generateLargeDataset = () => {
    const nodeCount = Math.floor(Math.random() * 1500) + 500;
    setGraphData({
      nodes: Array.from({ length: nodeCount }, (_, i) => ({ 
        id: i, 
        label: `Node ${i}`,
        category: ['primary', 'secondary', 'tertiary'][i % 3]
      })),
      links: Array.from({ length: nodeCount * 2 }, (_, i) => ({
        source: Math.floor(Math.random() * nodeCount),
        target: Math.floor(Math.random() * nodeCount)
      }))
    });
  };

  const simulateWebSocket = () => {
    const ws = new WebSocket('wss://echo.websocket.org/');
    setWebSocket(ws);
    
    ws.onmessage = (event) => {
      setMessages(prev => [...prev, {
        content: event.data,
        timestamp: Date.now()
      }]);
    };
  };

  return (
    <div className="performance-monitoring-example p-6 space-y-8">
      <h1 className="text-3xl font-bold mb-6">Synapse UI Performance Monitoring Examples</h1>
      
      {/* Browser Performance */}
      <section>
        <h2 className="text-xl font-semibold mb-4">Browser Performance Metrics</h2>
        <BrowserPerformanceIndicator />
      </section>
      
      {/* Controls */}
      <section className="controls bg-gray-100 p-4 rounded">
        <h2 className="text-xl font-semibold mb-4">Test Controls</h2>
        <div className="flex gap-4">
          <button 
            onClick={generateLargeDataset}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Generate Large Dataset
          </button>
          <button 
            onClick={simulateWebSocket}
            className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600"
          >
            Connect WebSocket
          </button>
        </div>
      </section>
      
      {/* Knowledge Graph */}
      <section>
        <h2 className="text-xl font-semibold mb-4">Knowledge Graph Performance</h2>
        <KnowledgeGraphVisualization 
          nodes={graphData.nodes}
          links={graphData.links}
          onNodeClick={(node) => console.log('Node clicked:', node)}
        />
      </section>
      
      {/* Real-time Chat */}
      {webSocket && (
        <section>
          <h2 className="text-xl font-semibold mb-4">Real-time Communication</h2>
          <RealTimeChatComponent webSocket={webSocket} messages={messages} />
        </section>
      )}
      
      {/* Large List */}
      <section>
        <h2 className="text-xl font-semibold mb-4">Virtualized Large List</h2>
        <LargeListComponent 
          items={Array.from({ length: 10000 }, (_, i) => ({ id: i, name: `Item ${i}` }))}
          renderItem={(item) => (
            <div className="flex items-center">
              <div className="w-8 h-8 bg-blue-500 rounded-full mr-3"></div>
              <span>{item.name}</span>
            </div>
          )}
        />
      </section>
      
      {/* Performance Dashboard */}
      <section>
        <h2 className="text-xl font-semibold mb-4">Performance Dashboard</h2>
        <PerformanceDashboard className="max-w-full" />
      </section>
    </div>
  );
};

// Export components wrapped with performance tracking
export const OptimizedKnowledgeGraph = withPerformanceTracking(KnowledgeGraphVisualization, 'OptimizedKnowledgeGraph');
export const OptimizedRealTimeChat = withPerformanceTracking(RealTimeChatComponent, 'OptimizedRealTimeChat');
export const OptimizedLargeList = withPerformanceTracking(LargeListComponent, 'OptimizedLargeList');

export default PerformanceMonitoringExample;
