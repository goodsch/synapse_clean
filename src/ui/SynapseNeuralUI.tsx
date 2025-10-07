import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import NeuralPipelineVisualizer from './components/NeuralPipelineVisualizer';
import KnowledgeGraphExplorer from './components/KnowledgeGraphExplorer';
import DocumentProcessingDashboard from './components/DocumentProcessingDashboard';
import MemoryDecayVisualizer from './components/MemoryDecayVisualizer';
import RealTimeProcessingMonitor from './components/RealTimeProcessingMonitor';

interface ConnectionStatus {
  backend: boolean;
  websocket: boolean;
  neural: boolean;
  lastUpdate: Date;
}

interface SynapseNeuralUIProps {
  apiBaseUrl?: string;
  websocketUrl?: string;
  theme?: 'dark' | 'light';
  autoConnect?: boolean;
}

type ActiveView = 'pipeline' | 'knowledge' | 'documents' | 'memory' | 'monitor' | 'overview';

export const SynapseNeuralUI: React.FC<SynapseNeuralUIProps> = ({
  apiBaseUrl = 'http://localhost:8080',
  websocketUrl = 'ws://localhost:8080',
  theme = 'dark',
  autoConnect = true
}) => {
  const [activeView, setActiveView] = useState<ActiveView>('overview');
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>({
    backend: false,
    websocket: false,
    neural: false,
    lastUpdate: new Date()
  });
  const [systemStats, setSystemStats] = useState({
    documentsProcessed: 0,
    neuralPathwaysActive: 0,
    memoryUnitsStored: 0,
    knowledgeNodesCreated: 0,
    currentThroughput: 0,
    averageProcessingTime: 0
  });
  const [notifications, setNotifications] = useState<Array<{
    id: string;
    type: 'info' | 'success' | 'warning' | 'error';
    message: string;
    timestamp: Date;
  }>>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Initialize connections
  useEffect(() => {
    if (autoConnect) {
      checkBackendConnection();
      initializeWebSocketConnection();
    }
  }, [autoConnect, apiBaseUrl, websocketUrl]);

  // Check backend API connection
  const checkBackendConnection = async () => {
    try {
      const response = await fetch(`${apiBaseUrl}/health`);
      const isHealthy = response.ok;
      
      setConnectionStatus(prev => ({
        ...prev,
        backend: isHealthy,
        lastUpdate: new Date()
      }));

      if (isHealthy) {
        addNotification('success', 'Connected to Synapse backend API');
        fetchSystemStats();
      } else {
        addNotification('error', 'Backend API connection failed');
      }
    } catch (error) {
      setConnectionStatus(prev => ({
        ...prev,
        backend: false,
        lastUpdate: new Date()
      }));
      addNotification('error', 'Unable to connect to backend API');
    }
  };

  // Initialize WebSocket connection
  const initializeWebSocketConnection = () => {
    try {
      const ws = new WebSocket(websocketUrl);
      
      ws.onopen = () => {
        setConnectionStatus(prev => ({
          ...prev,
          websocket: true,
          lastUpdate: new Date()
        }));
        addNotification('success', 'WebSocket connection established');
        
        // Subscribe to system updates
        ws.send(JSON.stringify({
          type: 'subscribe',
          channels: ['neural_processing', 'system_events', 'memory_updates']
        }));
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          handleWebSocketMessage(data);
        } catch (error) {
          console.error('Failed to parse WebSocket message:', error);
        }
      };

      ws.onclose = () => {
        setConnectionStatus(prev => ({
          ...prev,
          websocket: false,
          lastUpdate: new Date()
        }));
        addNotification('warning', 'WebSocket connection closed');
        
        // Attempt to reconnect after 5 seconds
        setTimeout(initializeWebSocketConnection, 5000);
      };

      ws.onerror = () => {
        addNotification('error', 'WebSocket connection error');
      };

    } catch (error) {
      addNotification('error', 'Failed to initialize WebSocket connection');
    }
  };

  // Handle WebSocket messages
  const handleWebSocketMessage = (data: any) => {
    switch (data.type) {
      case 'system_stats_update':
        setSystemStats(prev => ({ ...prev, ...data.payload }));
        break;
      case 'neural_activity':
        setConnectionStatus(prev => ({
          ...prev,
          neural: data.payload.active,
          lastUpdate: new Date()
        }));
        break;
      case 'processing_complete':
        addNotification('success', `Document "${data.payload.documentName}" processed successfully`);
        break;
      case 'memory_decay_alert':
        addNotification('warning', `Memory decay detected: ${data.payload.message}`);
        break;
      case 'system_error':
        addNotification('error', data.payload.message);
        break;
      default:
        console.log('Unknown WebSocket message type:', data.type);
    }
  };

  // Fetch system statistics
  const fetchSystemStats = async () => {
    try {
      const response = await fetch(`${apiBaseUrl}/metrics`);
      if (response.ok) {
        const data = await response.json();
        setSystemStats({
          documentsProcessed: data.documentsProcessed || 0,
          neuralPathwaysActive: data.neuralPathwaysActive || 0,
          memoryUnitsStored: data.memoryUnitsStored || 0,
          knowledgeNodesCreated: data.knowledgeNodesCreated || 0,
          currentThroughput: data.currentThroughput || 0,
          averageProcessingTime: data.averageProcessingTime || 0
        });
      }
    } catch (error) {
      console.error('Failed to fetch system stats:', error);
    }
  };

  // Add notification
  const addNotification = (type: 'info' | 'success' | 'warning' | 'error', message: string) => {
    const notification = {
      id: `notif_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      type,
      message,
      timestamp: new Date()
    };

    setNotifications(prev => [notification, ...prev.slice(0, 9)]); // Keep last 10 notifications

    // Auto-remove after 5 seconds
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== notification.id));
    }, 5000);
  };

  // Get connection status color
  const getConnectionColor = (connected: boolean) => {
    return connected ? 'bg-green-500' : 'bg-red-500';
  };

  // Navigation items
  const navigationItems = [
    { id: 'overview', label: '🏠 Overview', description: 'System overview and statistics' },
    { id: 'pipeline', label: '🧠 Neural Pipeline', description: '15-stage processing visualization' },
    { id: 'knowledge', label: '🕸️ Knowledge Graph', description: 'Interactive graph explorer' },
    { id: 'documents', label: '📚 Document Processing', description: 'Processing dashboard' },
    { id: 'memory', label: '💭 Memory Decay', description: 'Memory visualization' },
    { id: 'monitor', label: '⚡ Real-time Monitor', description: 'Live system monitoring' }
  ] as const;

  const renderActiveView = () => {
    switch (activeView) {
      case 'pipeline':
        return (
          <NeuralPipelineVisualizer
            onStageClick={(stage) => {
              addNotification('info', `Selected pipeline stage: ${stage.name}`);
            }}
          />
        );
      case 'knowledge':
        return (
          <KnowledgeGraphExplorer
            width={1200}
            height={700}
            onNodeClick={(node) => {
              addNotification('info', `Selected knowledge node: ${node.label}`);
            }}
          />
        );
      case 'documents':
        return (
          <DocumentProcessingDashboard
            onDocumentSelect={(doc) => {
              addNotification('info', `Selected document: ${doc.name}`);
            }}
          />
        );
      case 'memory':
        return (
          <MemoryDecayVisualizer
            width={1200}
            height={700}
            onMemorySelect={(memory) => {
              addNotification('info', `Accessed memory: ${memory.label}`);
            }}
          />
        );
      case 'monitor':
        return (
          <RealTimeProcessingMonitor
            onSystemEvent={(event) => {
              addNotification(event.type, event.message);
            }}
          />
        );
      case 'overview':
      default:
        return (
          <div className="space-y-6">
            {/* System Overview */}
            <div className="bg-gray-800 p-6 rounded-lg">
              <h3 className="text-xl font-bold text-white mb-4">🎯 System Overview</h3>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                <div className="text-center">
                  <div className="text-3xl font-bold text-blue-400">{systemStats.documentsProcessed.toLocaleString()}</div>
                  <div className="text-sm text-gray-400">Documents Processed</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-purple-400">{systemStats.neuralPathwaysActive.toLocaleString()}</div>
                  <div className="text-sm text-gray-400">Neural Pathways</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-green-400">{systemStats.memoryUnitsStored.toLocaleString()}</div>
                  <div className="text-sm text-gray-400">Memory Units</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-orange-400">{systemStats.knowledgeNodesCreated.toLocaleString()}</div>
                  <div className="text-sm text-gray-400">Knowledge Nodes</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-yellow-400">{systemStats.currentThroughput.toFixed(1)}</div>
                  <div className="text-sm text-gray-400">Throughput (ops/sec)</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-cyan-400">{systemStats.averageProcessingTime.toFixed(0)}ms</div>
                  <div className="text-sm text-gray-400">Avg Processing Time</div>
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {navigationItems.filter(item => item.id !== 'overview').map((item) => (
                <motion.div
                  key={item.id}
                  whileHover={{ scale: 1.05 }}
                  className="bg-gray-800 p-6 rounded-lg cursor-pointer border border-gray-700 hover:border-blue-500 transition-colors"
                  onClick={() => setActiveView(item.id as ActiveView)}
                >
                  <h4 className="text-lg font-bold text-white mb-2">{item.label}</h4>
                  <p className="text-gray-400 text-sm">{item.description}</p>
                </motion.div>
              ))}
            </div>

            {/* Connection Status */}
            <div className="bg-gray-800 p-6 rounded-lg">
              <h3 className="text-xl font-bold text-white mb-4">🔗 Connection Status</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="flex items-center gap-3">
                  <div className={`w-3 h-3 rounded-full ${getConnectionColor(connectionStatus.backend)} animate-pulse`}></div>
                  <span className="text-white">Backend API</span>
                  <span className="text-gray-400 text-sm">
                    {connectionStatus.backend ? 'Connected' : 'Disconnected'}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <div className={`w-3 h-3 rounded-full ${getConnectionColor(connectionStatus.websocket)} animate-pulse`}></div>
                  <span className="text-white">WebSocket</span>
                  <span className="text-gray-400 text-sm">
                    {connectionStatus.websocket ? 'Connected' : 'Disconnected'}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <div className={`w-3 h-3 rounded-full ${getConnectionColor(connectionStatus.neural)} animate-pulse`}></div>
                  <span className="text-white">Neural Processing</span>
                  <span className="text-gray-400 text-sm">
                    {connectionStatus.neural ? 'Active' : 'Inactive'}
                  </span>
                </div>
              </div>
              <div className="mt-4 text-sm text-gray-400">
                Last updated: {connectionStatus.lastUpdate.toLocaleTimeString()}
              </div>
            </div>
          </div>
        );
    }
  };

  return (
    <div className={`synapse-neural-ui min-h-screen ${theme === 'dark' ? 'bg-gray-900' : 'bg-white'}`}>
      {/* Header */}
      <header className="bg-gray-800 text-white p-4 border-b border-gray-700">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h1 className="text-2xl font-bold text-blue-400">⚡ Synapse Neural UI</h1>
            <div className="flex items-center gap-2">
              {Object.entries(connectionStatus).filter(([key]) => key !== 'lastUpdate').map(([key, status]) => (
                <div key={key} className={`w-2 h-2 rounded-full ${getConnectionColor(status as boolean)}`}></div>
              ))}
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <button
              onClick={() => setIsFullscreen(!isFullscreen)}
              className="px-3 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg text-sm"
            >
              {isFullscreen ? '⤡ Exit Fullscreen' : '⤢ Fullscreen'}
            </button>
            <button
              onClick={checkBackendConnection}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-sm font-medium"
            >
              Refresh Connection
            </button>
          </div>
        </div>
      </header>

      <div className="flex">
        {/* Sidebar Navigation */}
        <nav className={`bg-gray-800 text-white w-64 min-h-screen p-4 ${isFullscreen ? 'hidden' : ''}`}>
          <div className="space-y-2">
            {navigationItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveView(item.id as ActiveView)}
                className={`
                  w-full text-left p-3 rounded-lg transition-colors
                  ${activeView === item.id 
                    ? 'bg-blue-600 text-white' 
                    : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                  }
                `}
              >
                <div className="font-medium">{item.label}</div>
                <div className="text-sm opacity-75">{item.description}</div>
              </button>
            ))}
          </div>
        </nav>

        {/* Main Content */}
        <main className={`flex-1 p-6 ${isFullscreen ? 'p-0' : ''}`}>
          <AnimatePresence mode="wait">
            <motion.div
              key={activeView}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.3 }}
            >
              {renderActiveView()}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Notifications */}
      <div className="fixed top-4 right-4 space-y-2 z-50 max-w-sm">
        <AnimatePresence>
          {notifications.map((notification) => (
            <motion.div
              key={notification.id}
              initial={{ opacity: 0, x: 100 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 100 }}
              className={`
                p-4 rounded-lg shadow-lg border-l-4 bg-gray-800 text-white
                ${notification.type === 'success' ? 'border-green-500' :
                  notification.type === 'warning' ? 'border-yellow-500' :
                  notification.type === 'error' ? 'border-red-500' :
                  'border-blue-500'}
              `}
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-medium">{notification.message}</div>
                  <div className="text-sm text-gray-400 mt-1">
                    {notification.timestamp.toLocaleTimeString()}
                  </div>
                </div>
                <button
                  onClick={() => setNotifications(prev => prev.filter(n => n.id !== notification.id))}
                  className="text-gray-400 hover:text-white text-sm ml-3"
                >
                  ×
                </button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default SynapseNeuralUI;