/**
 * Real-time Performance Monitoring Dashboard
 * Displays comprehensive UI performance metrics and optimization recommendations
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { uiPerformanceMonitor } from './ui-performance-monitor';
import { reactProfiler } from './react-profiler';
import { webSocketMonitor } from './websocket-monitor';

interface DashboardProps {
  className?: string;
  refreshInterval?: number;
  showDetailedMetrics?: boolean;
}

interface MetricCardProps {
  title: string;
  value: number | string;
  unit?: string;
  status?: 'good' | 'warning' | 'critical';
  trend?: 'up' | 'down' | 'stable';
  children?: React.ReactNode;
}

const MetricCard: React.FC<MetricCardProps> = ({ title, value, unit, status = 'good', trend, children }) => {
  const statusColors = {
    good: 'border-green-200 bg-green-50 text-green-800',
    warning: 'border-yellow-200 bg-yellow-50 text-yellow-800',
    critical: 'border-red-200 bg-red-50 text-red-800'
  };

  const trendIcons = {
    up: '↗',
    down: '↘',
    stable: '→'
  };

  return (
    <div className={`p-4 rounded-lg border-2 ${statusColors[status]} transition-all duration-300`}>
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-medium">{title}</h3>
        {trend && <span className="text-lg">{trendIcons[trend]}</span>}
      </div>
      <div className="flex items-baseline">
        <span className="text-2xl font-bold">
          {typeof value === 'number' ? value.toFixed(2) : value}
        </span>
        {unit && <span className="text-sm ml-1 opacity-75">{unit}</span>}
      </div>
      {children && <div className="mt-2">{children}</div>}
    </div>
  );
};

const ComponentInsights: React.FC<{ insights: any[] }> = ({ insights }) => {
  if (!insights || insights.length === 0) {
    return <div className="text-gray-500 text-sm">No component insights available</div>;
  }

  return (
    <div className="space-y-2">
      {insights.slice(0, 5).map((insight, index) => (
        <div key={insight.componentId || index} className="p-3 bg-gray-50 rounded border">
          <div className="flex justify-between items-center mb-1">
            <span className="font-medium text-sm">{insight.componentId}</span>
            <span className={`text-xs px-2 py-1 rounded ${
              insight.avgRenderTime > 16.67 ? 'bg-red-100 text-red-800' : 
              insight.avgRenderTime > 10 ? 'bg-yellow-100 text-yellow-800' : 'bg-green-100 text-green-800'
            }`}>
              {insight.avgRenderTime.toFixed(1)}ms
            </span>
          </div>
          <div className="text-xs text-gray-600">
            Renders: {insight.totalRenders} | Unnecessary: {insight.unnecessaryRenders}
          </div>
        </div>
      ))}
    </div>
  );
};

const OptimizationRecommendations: React.FC<{ recommendations: any[] }> = ({ recommendations }) => {
  if (!recommendations || recommendations.length === 0) {
    return <div className="text-gray-500 text-sm">No optimization recommendations</div>;
  }

  const priorityColors = {
    critical: 'border-l-red-500 bg-red-50',
    high: 'border-l-orange-500 bg-orange-50',
    medium: 'border-l-yellow-500 bg-yellow-50',
    low: 'border-l-blue-500 bg-blue-50'
  };

  return (
    <div className="space-y-3">
      {recommendations.slice(0, 5).map((rec, index) => (
        <div key={index} className={`p-3 border-l-4 rounded ${priorityColors[rec.priority]}`}>
          <div className="flex justify-between items-start mb-2">
            <h4 className="font-medium text-sm">{rec.title}</h4>
            <span className={`text-xs px-2 py-1 rounded ${
              rec.priority === 'critical' ? 'bg-red-100 text-red-800' :
              rec.priority === 'high' ? 'bg-orange-100 text-orange-800' :
              rec.priority === 'medium' ? 'bg-yellow-100 text-yellow-800' :
              'bg-blue-100 text-blue-800'
            }`}>
              {rec.priority}
            </span>
          </div>
          <p className="text-xs text-gray-600 mb-2">{rec.description}</p>
          <div className="text-xs">
            <div className="mb-1"><strong>Fix:</strong> {rec.implementation}</div>
            <div className="text-green-600"><strong>Impact:</strong> {rec.expectedImprovement}</div>
          </div>
        </div>
      ))}
    </div>
  );
};

const AlertsPanel: React.FC<{ alerts: any[] }> = ({ alerts }) => {
  const activeAlerts = alerts.filter(alert => Date.now() - alert.timestamp < 300000); // Last 5 minutes

  if (activeAlerts.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        <div className="text-2xl mb-2">✅</div>
        <div>No active alerts</div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {activeAlerts.map((alert, index) => (
        <div key={index} className={`p-3 rounded border ${
          alert.type === 'critical' ? 'bg-red-50 border-red-200' : 'bg-yellow-50 border-yellow-200'
        }`}>
          <div className="flex justify-between items-start mb-1">
            <span className="font-medium text-sm">{alert.component}</span>
            <span className="text-xs text-gray-500">
              {new Date(alert.timestamp).toLocaleTimeString()}
            </span>
          </div>
          <div className="text-xs text-gray-600 mb-1">
            {alert.metric}: {alert.value.toFixed(2)} (threshold: {alert.threshold})
          </div>
          <div className="text-xs">{alert.recommendation}</div>
        </div>
      ))}
    </div>
  );
};

const GraphVisualizationMetrics: React.FC<{ metrics: any }> = ({ metrics }) => {
  if (!metrics) {
    return <div className="text-gray-500 text-sm">No graph metrics available</div>;
  }

  return (
    <div className="grid grid-cols-2 gap-4">
      <MetricCard
        title="FPS"
        value={metrics.fps || 0}
        status={metrics.fps >= 55 ? 'good' : metrics.fps >= 30 ? 'warning' : 'critical'}
      />
      <MetricCard
        title="Nodes"
        value={metrics.nodeCount || 0}
        status={metrics.nodeCount <= 500 ? 'good' : metrics.nodeCount <= 1000 ? 'warning' : 'critical'}
      />
      <MetricCard
        title="Render Time"
        value={metrics.renderTime || 0}
        unit="ms"
        status={metrics.renderTime <= 16.67 ? 'good' : metrics.renderTime <= 33.33 ? 'warning' : 'critical'}
      />
      <MetricCard
        title="Memory"
        value={(metrics.memoryUsage / 1024 / 1024) || 0}
        unit="MB"
        status={metrics.memoryUsage <= 50 * 1024 * 1024 ? 'good' : 'warning'}
      />
    </div>
  );
};

const RealTimeMetrics: React.FC<{ metrics: any }> = ({ metrics }) => {
  if (!metrics) {
    return <div className="text-gray-500 text-sm">No real-time metrics available</div>;
  }

  return (
    <div className="grid grid-cols-2 gap-4">
      <MetricCard
        title="Latency"
        value={metrics.websocketLatency || 0}
        unit="ms"
        status={metrics.websocketLatency <= 100 ? 'good' : metrics.websocketLatency <= 300 ? 'warning' : 'critical'}
      />
      <MetricCard
        title="Message Queue"
        value={metrics.messageQueue || 0}
        status={metrics.messageQueue <= 10 ? 'good' : metrics.messageQueue <= 50 ? 'warning' : 'critical'}
      />
      <MetricCard
        title="Throughput"
        value={metrics.throughput || 0}
        unit="msg/s"
      />
      <MetricCard
        title="Lost Updates"
        value={metrics.lostUpdates || 0}
        status={metrics.lostUpdates === 0 ? 'good' : metrics.lostUpdates <= 5 ? 'warning' : 'critical'}
      />
    </div>
  );
};

export const PerformanceDashboard: React.FC<DashboardProps> = ({
  className = '',
  refreshInterval = 1000,
  showDetailedMetrics = true
}) => {
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'components' | 'graph' | 'realtime' | 'recommendations'>('overview');
  const [isMonitoring, setIsMonitoring] = useState(false);

  // Fetch dashboard data
  const fetchData = useCallback(() => {
    try {
      const data = {
        ui: uiPerformanceMonitor.getDashboardData(),
        components: reactProfiler.getAllComponentsInsights(),
        websocket: webSocketMonitor.getDashboardData()
      };
      setDashboardData(data);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    }
  }, []);

  // Auto-refresh effect
  useEffect(() => {
    if (!isMonitoring) return;

    fetchData();
    const interval = setInterval(fetchData, refreshInterval);
    return () => clearInterval(interval);
  }, [isMonitoring, refreshInterval, fetchData]);

  // Start/stop monitoring
  const toggleMonitoring = useCallback(() => {
    if (isMonitoring) {
      uiPerformanceMonitor.stopMonitoring();
      webSocketMonitor.stopMonitoring();
    } else {
      uiPerformanceMonitor.startMonitoring();
      webSocketMonitor.startMonitoring();
    }
    setIsMonitoring(!isMonitoring);
  }, [isMonitoring]);

  // Export data
  const exportData = useCallback(() => {
    const data = {
      ui: uiPerformanceMonitor.exportMetrics(),
      components: reactProfiler.exportData(),
      websocket: webSocketMonitor.exportData(),
      timestamp: Date.now()
    };
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `synapse-performance-${new Date().toISOString().slice(0, 19)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  // Clear all data
  const clearData = useCallback(() => {
    uiPerformanceMonitor.clearMetrics();
    reactProfiler.clear();
    webSocketMonitor.clear();
    setDashboardData(null);
  }, []);

  const tabs = [
    { id: 'overview', label: 'Overview', icon: '📊' },
    { id: 'components', label: 'Components', icon: '⚛️' },
    { id: 'graph', label: 'Graph', icon: '🕸️' },
    { id: 'realtime', label: 'Real-time', icon: '⚡' },
    { id: 'recommendations', label: 'Recommendations', icon: '💡' }
  ];

  return (
    <div className={`performance-dashboard bg-white rounded-lg shadow-lg ${className}`}>
      {/* Header */}
      <div className="border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Synapse UI Performance Monitor</h2>
            <p className="text-sm text-gray-500 mt-1">
              Real-time monitoring of React components, knowledge graph, and WebSocket performance
            </p>
          </div>
          <div className="flex space-x-2">
            <button
              onClick={toggleMonitoring}
              className={`px-4 py-2 rounded text-sm font-medium transition-colors ${
                isMonitoring
                  ? 'bg-red-100 text-red-800 hover:bg-red-200'
                  : 'bg-green-100 text-green-800 hover:bg-green-200'
              }`}
            >
              {isMonitoring ? '⏹️ Stop' : '▶️ Start'}
            </button>
            <button
              onClick={exportData}
              className="px-4 py-2 bg-blue-100 text-blue-800 hover:bg-blue-200 rounded text-sm font-medium transition-colors"
            >
              📥 Export
            </button>
            <button
              onClick={clearData}
              className="px-4 py-2 bg-gray-100 text-gray-800 hover:bg-gray-200 rounded text-sm font-medium transition-colors"
            >
              🗑️ Clear
            </button>
          </div>
        </div>
      </div>

      {/* Status Bar */}
      {dashboardData && (
        <div className="px-6 py-3 bg-gray-50 border-b border-gray-200">
          <div className="flex items-center justify-between text-sm">
            <div className="flex space-x-4">
              <span>Components: <strong>{dashboardData.ui?.summary?.componentsMonitored || 0}</strong></span>
              <span>Alerts: <strong className={dashboardData.ui?.summary?.activeAlerts > 0 ? 'text-red-600' : 'text-green-600'}>
                {dashboardData.ui?.summary?.activeAlerts || 0}
              </strong></span>
              <span>Memory: <strong>{((dashboardData.ui?.summary?.memoryUsage || 0) / 1024 / 1024).toFixed(1)}MB</strong></span>
            </div>
            <div className="flex items-center space-x-2">
              <div className={`w-2 h-2 rounded-full ${isMonitoring ? 'bg-green-400 animate-pulse' : 'bg-gray-400'}`}></div>
              <span className="text-gray-600">{isMonitoring ? 'Monitoring' : 'Stopped'}</span>
            </div>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="flex space-x-8 px-6">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === tab.id
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              {tab.icon} {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Content */}
      <div className="p-6">
        {!dashboardData && (
          <div className="text-center py-12">
            <div className="text-4xl mb-4">📊</div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">Performance Monitoring</h3>
            <p className="text-gray-500 mb-4">Start monitoring to see real-time performance metrics</p>
            <button
              onClick={toggleMonitoring}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              Start Monitoring
            </button>
          </div>
        )}

        {dashboardData && (
          <div className="space-y-6">
            {/* Overview Tab */}
            {activeTab === 'overview' && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2">
                  <h3 className="text-lg font-medium mb-4">Performance Overview</h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <MetricCard
                      title="Avg Render Time"
                      value={dashboardData.ui?.summary?.avgRenderTime || 0}
                      unit="ms"
                      status={dashboardData.ui?.summary?.avgRenderTime <= 16.67 ? 'good' : 'warning'}
                    />
                    <MetricCard
                      title="Graph FPS"
                      value={dashboardData.ui?.graphVisualization?.fps || 0}
                      status={dashboardData.ui?.graphVisualization?.fps >= 55 ? 'good' : 'warning'}
                    />
                    <MetricCard
                      title="WebSocket Latency"
                      value={dashboardData.ui?.realTime?.websocketLatency || 0}
                      unit="ms"
                      status={dashboardData.ui?.realTime?.websocketLatency <= 100 ? 'good' : 'warning'}
                    />
                    <MetricCard
                      title="Memory Usage"
                      value={(dashboardData.ui?.summary?.memoryUsage / 1024 / 1024) || 0}
                      unit="MB"
                    />
                  </div>
                </div>
                
                <div>
                  <h3 className="text-lg font-medium mb-4">Active Alerts</h3>
                  <AlertsPanel alerts={dashboardData.ui?.alerts || []} />
                </div>
              </div>
            )}

            {/* Components Tab */}
            {activeTab === 'components' && (
              <div>
                <h3 className="text-lg font-medium mb-4">Component Performance</h3>
                <ComponentInsights insights={dashboardData.components || []} />
              </div>
            )}

            {/* Graph Tab */}
            {activeTab === 'graph' && (
              <div>
                <h3 className="text-lg font-medium mb-4">Knowledge Graph Visualization</h3>
                <GraphVisualizationMetrics metrics={dashboardData.ui?.graphVisualization} />
              </div>
            )}

            {/* Real-time Tab */}
            {activeTab === 'realtime' && (
              <div>
                <h3 className="text-lg font-medium mb-4">Real-time Performance</h3>
                <RealTimeMetrics metrics={dashboardData.websocket?.metrics} />
              </div>
            )}

            {/* Recommendations Tab */}
            {activeTab === 'recommendations' && (
              <div>
                <h3 className="text-lg font-medium mb-4">Optimization Recommendations</h3>
                <OptimizationRecommendations recommendations={dashboardData.ui?.recommendations || []} />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default PerformanceDashboard;
