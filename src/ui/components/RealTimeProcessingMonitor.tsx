import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface ProcessingMetric {
  id: string;
  name: string;
  value: number;
  unit: string;
  trend: 'up' | 'down' | 'stable';
  critical: boolean;
  target?: number;
  color: string;
  history: { timestamp: number; value: number }[];
}

interface SystemEvent {
  id: string;
  timestamp: Date;
  type: 'info' | 'warning' | 'error' | 'success';
  source: string;
  message: string;
  details?: any;
}

interface ProcessingStage {
  id: string;
  name: string;
  status: 'idle' | 'processing' | 'completed' | 'error';
  throughput: number;
  latency: number;
  queueSize: number;
  errorRate: number;
}

interface RealTimeProcessingMonitorProps {
  updateInterval?: number;
  maxHistoryPoints?: number;
  onMetricAlert?: (metric: ProcessingMetric) => void;
  onSystemEvent?: (event: SystemEvent) => void;
}

export const RealTimeProcessingMonitor: React.FC<RealTimeProcessingMonitorProps> = ({
  updateInterval = 1000,
  maxHistoryPoints = 50,
  onMetricAlert,
  onSystemEvent
}) => {
  const [metrics, setMetrics] = useState<ProcessingMetric[]>([]);
  const [events, setEvents] = useState<SystemEvent[]>([]);
  const [stages, setStages] = useState<ProcessingStage[]>([]);
  const [isMonitoring, setIsMonitoring] = useState(true);
  const [selectedMetric, setSelectedMetric] = useState<ProcessingMetric | null>(null);
  const [systemHealth, setSystemHealth] = useState<'healthy' | 'warning' | 'critical'>('healthy');
  const [alertsEnabled, setAlertsEnabled] = useState(true);
  const eventListRef = useRef<HTMLDivElement>(null);
  const metricsUpdateRef = useRef<number>(0);

  // Initialize metrics
  useEffect(() => {
    const initialMetrics: ProcessingMetric[] = [
      {
        id: 'cpu_usage',
        name: 'CPU Usage',
        value: 45.2,
        unit: '%',
        trend: 'stable',
        critical: false,
        target: 80,
        color: '#3B82F6',
        history: []
      },
      {
        id: 'memory_usage',
        name: 'Memory Usage',
        value: 67.8,
        unit: '%',
        trend: 'up',
        critical: false,
        target: 85,
        color: '#10B981',
        history: []
      },
      {
        id: 'neural_throughput',
        name: 'Neural Throughput',
        value: 1247,
        unit: 'ops/sec',
        trend: 'up',
        critical: false,
        target: 1500,
        color: '#8B5CF6',
        history: []
      },
      {
        id: 'queue_depth',
        name: 'Processing Queue',
        value: 23,
        unit: 'items',
        trend: 'down',
        critical: false,
        target: 50,
        color: '#F59E0B',
        history: []
      },
      {
        id: 'error_rate',
        name: 'Error Rate',
        value: 0.5,
        unit: '%',
        trend: 'stable',
        critical: false,
        target: 2,
        color: '#EF4444',
        history: []
      },
      {
        id: 'response_time',
        name: 'Response Time',
        value: 127,
        unit: 'ms',
        trend: 'down',
        critical: false,
        target: 200,
        color: '#06B6D4',
        history: []
      },
      {
        id: 'active_connections',
        name: 'Active Connections',
        value: 342,
        unit: 'conn',
        trend: 'up',
        critical: false,
        target: 500,
        color: '#84CC16',
        history: []
      },
      {
        id: 'neural_pathways_active',
        name: 'Active Neural Pathways',
        value: 1847,
        unit: 'paths',
        trend: 'stable',
        critical: false,
        target: 2000,
        color: '#F97316',
        history: []
      }
    ];

    setMetrics(initialMetrics);
  }, []);

  // Initialize processing stages
  useEffect(() => {
    const initialStages: ProcessingStage[] = [
      {
        id: 'ingestion',
        name: 'Document Ingestion',
        status: 'processing',
        throughput: 25.4,
        latency: 120,
        queueSize: 8,
        errorRate: 0.1
      },
      {
        id: 'tokenization',
        name: 'Neural Tokenization',
        status: 'processing',
        throughput: 89.2,
        latency: 45,
        queueSize: 3,
        errorRate: 0.2
      },
      {
        id: 'embedding',
        name: 'Semantic Embedding',
        status: 'processing',
        throughput: 156.7,
        latency: 230,
        queueSize: 12,
        errorRate: 0.05
      },
      {
        id: 'knowledge_graph',
        name: 'Knowledge Graph Update',
        status: 'idle',
        throughput: 12.3,
        latency: 890,
        queueSize: 0,
        errorRate: 0.3
      },
      {
        id: 'memory_consolidation',
        name: 'Memory Consolidation',
        status: 'processing',
        throughput: 34.8,
        latency: 320,
        queueSize: 5,
        errorRate: 0.15
      }
    ];

    setStages(initialStages);
  }, []);

  // Add sample events
  const addEvent = useCallback((type: SystemEvent['type'], source: string, message: string, details?: any) => {
    const newEvent: SystemEvent = {
      id: `event_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      timestamp: new Date(),
      type,
      source,
      message,
      details
    };

    setEvents(prev => [newEvent, ...prev.slice(0, 99)]); // Keep last 100 events
    onSystemEvent?.(newEvent);

    // Auto-scroll to top of event list
    if (eventListRef.current) {
      eventListRef.current.scrollTop = 0;
    }
  }, [onSystemEvent]);

  // Update metrics with realistic simulation
  const updateMetrics = useCallback(() => {
    setMetrics(prevMetrics => 
      prevMetrics.map(metric => {
        const now = Date.now();
        const lastValue = metric.value;
        
        // Simulate realistic metric changes
        let newValue;
        let trend: 'up' | 'down' | 'stable' = 'stable';
        
        switch (metric.id) {
          case 'cpu_usage':
            newValue = Math.max(10, Math.min(95, lastValue + (Math.random() - 0.5) * 10));
            break;
          case 'memory_usage':
            newValue = Math.max(20, Math.min(90, lastValue + (Math.random() - 0.5) * 5));
            break;
          case 'neural_throughput':
            newValue = Math.max(800, Math.min(2000, lastValue + (Math.random() - 0.5) * 200));
            break;
          case 'queue_depth':
            newValue = Math.max(0, Math.min(100, lastValue + (Math.random() - 0.5) * 8));
            break;
          case 'error_rate':
            newValue = Math.max(0, Math.min(5, lastValue + (Math.random() - 0.5) * 0.3));
            break;
          case 'response_time':
            newValue = Math.max(50, Math.min(500, lastValue + (Math.random() - 0.5) * 30));
            break;
          case 'active_connections':
            newValue = Math.max(100, Math.min(600, lastValue + (Math.random() - 0.5) * 25));
            break;
          case 'neural_pathways_active':
            newValue = Math.max(1000, Math.min(3000, lastValue + (Math.random() - 0.5) * 100));
            break;
          default:
            newValue = lastValue;
        }

        // Determine trend
        if (newValue > lastValue * 1.02) trend = 'up';
        else if (newValue < lastValue * 0.98) trend = 'down';

        // Check for critical values
        const critical = metric.target ? newValue > metric.target * 0.9 : false;
        
        // Update history
        const newHistoryPoint = { timestamp: now, value: newValue };
        const newHistory = [...metric.history, newHistoryPoint]
          .slice(-maxHistoryPoints);

        // Generate events for significant changes
        if (critical && !metric.critical && alertsEnabled) {
          addEvent('warning', metric.name, `${metric.name} approaching threshold: ${newValue.toFixed(1)}${metric.unit}`);
          onMetricAlert?.(metric);
        }

        if (newValue > (metric.target || 100) && alertsEnabled) {
          addEvent('error', metric.name, `${metric.name} exceeded target: ${newValue.toFixed(1)}${metric.unit}`);
        }

        return {
          ...metric,
          value: newValue,
          trend,
          critical,
          history: newHistory
        };
      })
    );

    // Update processing stages
    setStages(prevStages =>
      prevStages.map(stage => ({
        ...stage,
        throughput: Math.max(0, stage.throughput + (Math.random() - 0.5) * 10),
        latency: Math.max(10, stage.latency + (Math.random() - 0.5) * 50),
        queueSize: Math.max(0, Math.floor(stage.queueSize + (Math.random() - 0.5) * 3)),
        errorRate: Math.max(0, Math.min(2, stage.errorRate + (Math.random() - 0.5) * 0.1)),
        status: Math.random() > 0.95 ? 
          (stage.status === 'processing' ? 'idle' : 'processing') : 
          stage.status
      }))
    );

    // Update system health
    const criticalMetrics = metrics.filter(m => m.critical).length;
    if (criticalMetrics >= 3) {
      setSystemHealth('critical');
    } else if (criticalMetrics >= 1) {
      setSystemHealth('warning');
    } else {
      setSystemHealth('healthy');
    }

    // Occasional system events
    if (Math.random() > 0.95) {
      const eventTypes: Array<{ type: SystemEvent['type'], message: string }> = [
        { type: 'info', message: 'Neural pathway optimization completed' },
        { type: 'success', message: 'Memory consolidation batch processed successfully' },
        { type: 'warning', message: 'High memory usage detected in embedding stage' },
        { type: 'info', message: 'New document batch added to processing queue' },
        { type: 'success', message: 'Knowledge graph update completed' }
      ];
      
      const randomEvent = eventTypes[Math.floor(Math.random() * eventTypes.length)];
      addEvent(randomEvent.type, 'System', randomEvent.message);
    }

    metricsUpdateRef.current = Date.now();
  }, [metrics, maxHistoryPoints, addEvent, onMetricAlert, alertsEnabled]);

  // Start monitoring
  useEffect(() => {
    if (!isMonitoring) return;

    const interval = setInterval(updateMetrics, updateInterval);
    return () => clearInterval(interval);
  }, [isMonitoring, updateInterval, updateMetrics]);

  // Get system health color
  const getSystemHealthColor = () => {
    switch (systemHealth) {
      case 'healthy': return 'text-green-400';
      case 'warning': return 'text-yellow-400';
      case 'critical': return 'text-red-400';
      default: return 'text-gray-400';
    }
  };

  // Get event color
  const getEventColor = (type: SystemEvent['type']) => {
    switch (type) {
      case 'info': return 'text-blue-400';
      case 'success': return 'text-green-400';
      case 'warning': return 'text-yellow-400';
      case 'error': return 'text-red-400';
      default: return 'text-gray-400';
    }
  };

  // Get event icon
  const getEventIcon = (type: SystemEvent['type']) => {
    switch (type) {
      case 'info': return 'ℹ️';
      case 'success': return '✅';
      case 'warning': return '⚠️';
      case 'error': return '❌';
      default: return '📄';
    }
  };

  // Get trend icon
  const getTrendIcon = (trend: 'up' | 'down' | 'stable') => {
    switch (trend) {
      case 'up': return '📈';
      case 'down': return '📉';
      case 'stable': return '➡️';
    }
  };

  const renderMiniChart = (history: { timestamp: number; value: number }[]) => {
    if (history.length < 2) return null;

    const width = 60;
    const height = 20;
    const points = history.slice(-10);
    
    const minValue = Math.min(...points.map(p => p.value));
    const maxValue = Math.max(...points.map(p => p.value));
    const valueRange = maxValue - minValue || 1;

    const pathData = points.map((point, index) => {
      const x = (index / (points.length - 1)) * width;
      const y = height - ((point.value - minValue) / valueRange) * height;
      return `${index === 0 ? 'M' : 'L'}${x},${y}`;
    }).join(' ');

    return (
      <svg width={width} height={height} className="inline-block ml-2">
        <path
          d={pathData}
          stroke="currentColor"
          strokeWidth="2"
          fill="none"
          className="opacity-60"
        />
      </svg>
    );
  };

  return (
    <div className="real-time-processing-monitor bg-gray-900 text-white p-6 rounded-lg">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <h2 className="text-2xl font-bold text-blue-400">
            ⚡ Real-time Processing Monitor
          </h2>
          <div className={`flex items-center gap-2 ${getSystemHealthColor()}`}>
            <div className={`w-3 h-3 rounded-full ${
              systemHealth === 'healthy' ? 'bg-green-400' :
              systemHealth === 'warning' ? 'bg-yellow-400' : 'bg-red-400'
            } animate-pulse`}></div>
            <span className="font-medium capitalize">{systemHealth}</span>
          </div>
        </div>
        <div className="flex gap-4">
          <button
            onClick={() => setAlertsEnabled(!alertsEnabled)}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              alertsEnabled ? 'bg-green-600 hover:bg-green-700' : 'bg-gray-600 hover:bg-gray-700'
            }`}
          >
            {alertsEnabled ? 'Alerts On' : 'Alerts Off'}
          </button>
          <button
            onClick={() => setIsMonitoring(!isMonitoring)}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              isMonitoring ? 'bg-red-600 hover:bg-red-700' : 'bg-green-600 hover:bg-green-700'
            }`}
          >
            {isMonitoring ? 'Stop Monitoring' : 'Start Monitoring'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Metrics Grid */}
        <div className="lg:col-span-2">
          <h3 className="text-lg font-semibold mb-4 text-white">System Metrics</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {metrics.map((metric) => (
              <motion.div
                key={metric.id}
                whileHover={{ scale: 1.05 }}
                className={`
                  bg-gray-800 p-4 rounded-lg cursor-pointer transition-all border-l-4
                  ${metric.critical ? 'border-red-500 bg-red-900 bg-opacity-20' : 'border-gray-600'}
                  ${selectedMetric?.id === metric.id ? 'ring-2 ring-blue-400' : ''}
                `}
                onClick={() => setSelectedMetric(metric)}
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="text-sm text-gray-400">{metric.name}</div>
                  <span className="text-xs">{getTrendIcon(metric.trend)}</span>
                </div>
                
                <div className="flex items-end justify-between">
                  <div>
                    <div className="text-2xl font-bold" style={{ color: metric.color }}>
                      {typeof metric.value === 'number' ? metric.value.toFixed(1) : metric.value}
                    </div>
                    <div className="text-xs text-gray-400">{metric.unit}</div>
                  </div>
                  {renderMiniChart(metric.history)}
                </div>

                {metric.target && (
                  <div className="mt-2">
                    <div className="w-full bg-gray-700 rounded-full h-1">
                      <div
                        className={`h-1 rounded-full ${
                          metric.value / metric.target > 0.9 ? 'bg-red-500' : 
                          metric.value / metric.target > 0.7 ? 'bg-yellow-500' : 'bg-green-500'
                        }`}
                        style={{ width: `${Math.min(100, (metric.value / metric.target) * 100)}%` }}
                      />
                    </div>
                    <div className="text-xs text-gray-400 mt-1">
                      Target: {metric.target}{metric.unit}
                    </div>
                  </div>
                )}
              </motion.div>
            ))}
          </div>

          {/* Processing Stages */}
          <div className="mt-8">
            <h3 className="text-lg font-semibold mb-4 text-white">Processing Stages</h3>
            <div className="space-y-3">
              {stages.map((stage) => (
                <div key={stage.id} className="bg-gray-800 p-4 rounded-lg">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-3">
                      <div className={`w-3 h-3 rounded-full ${
                        stage.status === 'processing' ? 'bg-blue-500 animate-pulse' :
                        stage.status === 'completed' ? 'bg-green-500' :
                        stage.status === 'error' ? 'bg-red-500' : 'bg-gray-500'
                      }`}></div>
                      <h4 className="font-medium text-white">{stage.name}</h4>
                    </div>
                    <span className="text-sm text-gray-400 capitalize">{stage.status}</span>
                  </div>
                  
                  <div className="grid grid-cols-4 gap-4 text-sm">
                    <div>
                      <div className="text-gray-400">Throughput</div>
                      <div className="text-green-400">{stage.throughput.toFixed(1)}/s</div>
                    </div>
                    <div>
                      <div className="text-gray-400">Latency</div>
                      <div className="text-yellow-400">{stage.latency.toFixed(0)}ms</div>
                    </div>
                    <div>
                      <div className="text-gray-400">Queue</div>
                      <div className="text-blue-400">{stage.queueSize}</div>
                    </div>
                    <div>
                      <div className="text-gray-400">Error Rate</div>
                      <div className={`${stage.errorRate > 1 ? 'text-red-400' : 'text-gray-400'}`}>
                        {stage.errorRate.toFixed(2)}%
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Events Panel */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-white">System Events</h3>
            <button
              onClick={() => setEvents([])}
              className="px-3 py-1 bg-gray-700 hover:bg-gray-600 rounded text-sm"
            >
              Clear
            </button>
          </div>
          
          <div
            ref={eventListRef}
            className="bg-gray-800 rounded-lg p-4 h-96 overflow-y-auto space-y-2"
          >
            <AnimatePresence>
              {events.map((event) => (
                <motion.div
                  key={event.id}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="border-l-2 border-gray-600 pl-3 py-2"
                >
                  <div className="flex items-start gap-2">
                    <span className="text-sm">{getEventIcon(event.type)}</span>
                    <div className="flex-1">
                      <div className={`text-sm ${getEventColor(event.type)}`}>
                        {event.message}
                      </div>
                      <div className="text-xs text-gray-400 mt-1">
                        {event.timestamp.toLocaleTimeString()} • {event.source}
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
            
            {events.length === 0 && (
              <div className="text-center text-gray-400 py-8">
                No events yet. System monitoring is active.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Detailed Metric View */}
      {selectedMetric && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
          onClick={() => setSelectedMetric(null)}
        >
          <div
            className="bg-gray-800 p-6 rounded-lg max-w-2xl w-full max-h-[80vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-white">{selectedMetric.name}</h3>
              <button
                onClick={() => setSelectedMetric(null)}
                className="text-gray-400 hover:text-white text-xl"
              >
                ×
              </button>
            </div>

            <div className="grid grid-cols-2 gap-6 mb-6">
              <div>
                <div className="text-3xl font-bold mb-2" style={{ color: selectedMetric.color }}>
                  {selectedMetric.value.toFixed(2)} {selectedMetric.unit}
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-400">
                  <span>{getTrendIcon(selectedMetric.trend)}</span>
                  <span className="capitalize">{selectedMetric.trend} trend</span>
                </div>
              </div>
              
              {selectedMetric.target && (
                <div>
                  <div className="text-sm text-gray-400 mb-1">Target</div>
                  <div className="text-xl font-semibold text-white">
                    {selectedMetric.target} {selectedMetric.unit}
                  </div>
                  <div className="text-sm text-gray-400">
                    {((selectedMetric.value / selectedMetric.target) * 100).toFixed(1)}% of target
                  </div>
                </div>
              )}
            </div>

            {selectedMetric.history.length > 0 && (
              <div>
                <h4 className="text-lg font-semibold text-white mb-2">History</h4>
                <div className="bg-gray-900 p-4 rounded h-48">
                  {/* Simple history visualization - in a real app you'd use a proper charting library */}
                  <div className="text-gray-400 text-sm">
                    Last {selectedMetric.history.length} data points shown
                  </div>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </div>
  );
};

export default RealTimeProcessingMonitor;