/**
 * ProcessingMonitor.jsx - Real-time processing status monitor
 * Shows live updates of neural processing, system health, and performance metrics
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useProcessingStatus } from '../hooks/useProcessingStatus';
import { useSystemHealth } from '../hooks/useSystemHealth';
import { useWebSocket } from '../hooks/useWebSocket';
import { formatDuration, formatBytes, formatNumber } from '../utils/formatters';

const STATUS_COLORS = {
  idle: '#6b7280',
  pending: '#f59e0b',
  running: '#10b981',
  completed: '#059669',
  failed: '#ef4444',
  cancelled: '#8b5cf6'
};

const HEALTH_STATUS = {
  healthy: { color: '#10b981', icon: '✓', label: 'Healthy' },
  degraded: { color: '#f59e0b', icon: '⚠', label: 'Degraded' },
  unhealthy: { color: '#ef4444', icon: '✗', label: 'Unhealthy' }
};

const PROCESSING_STAGES = [
  'Input Processing',
  'Lexical Analysis', 
  'Syntactic Parsing',
  'Semantic Analysis',
  'Entity Recognition',
  'Concept Extraction',
  'Taxonomy Mapping',
  'Relation Detection',
  'Pathway Generation',
  'Strength Calculation',
  'Decay Modeling',
  'Concept Clustering',
  'Knowledge Integration',
  'Performance Optimization',
  'Output Generation'
];

export const ProcessingMonitor = ({
  refreshInterval = 2000,
  showSystemHealth = true,
  showMetrics = true,
  showLogs = true,
  maxLogLines = 100,
  className = '',
  onStatusChange = null,
  onError = null,
  compact = false
}) => {
  const [selectedFilter, setSelectedFilter] = useState('all');
  const [expandedSections, setExpandedSections] = useState(new Set(['processing']));
  const [autoScroll, setAutoScroll] = useState(true);
  const [showDetails, setShowDetails] = useState(!compact);
  const logsRef = useRef(null);
  
  // Hooks for data
  const {
    processingTasks,
    activeTasks,
    queuedTasks,
    completedTasks,
    failedTasks,
    totalProcessed,
    averageProcessingTime,
    loading,
    error
  } = useProcessingStatus({ refreshInterval });
  
  const {
    systemHealth,
    cpuUsage,
    memoryUsage,
    diskUsage,
    networkStats,
    databaseStatus
  } = useSystemHealth({ refreshInterval, enabled: showSystemHealth });
  
  const { messages, connectionStatus } = useWebSocket({
    enabled: true,
    topics: ['processing_update', 'system_health', 'error_alert'],
    maxMessages: maxLogLines
  });
  
  // Handle status changes
  useEffect(() => {
    if (onStatusChange) {
      onStatusChange({
        activeTasks: activeTasks.length,
        queuedTasks: queuedTasks.length,
        systemHealth: systemHealth?.status || 'unknown'
      });
    }
  }, [activeTasks.length, queuedTasks.length, systemHealth, onStatusChange]);
  
  // Handle errors
  useEffect(() => {
    if (error && onError) {
      onError(error);
    }
  }, [error, onError]);
  
  // Auto-scroll logs
  useEffect(() => {
    if (autoScroll && logsRef.current) {
      logsRef.current.scrollTop = logsRef.current.scrollHeight;
    }
  }, [messages, autoScroll]);
  
  // Filter tasks
  const filteredTasks = React.useMemo(() => {
    if (selectedFilter === 'all') return processingTasks;
    return processingTasks.filter(task => task.status === selectedFilter);
  }, [processingTasks, selectedFilter]);
  
  // Get current stage for active tasks
  const getCurrentStageIndex = (task) => {
    if (!task.stage) return 0;
    return PROCESSING_STAGES.findIndex(stage => 
      task.stage.toLowerCase().includes(stage.toLowerCase().split(' ')[0])
    ) || 0;
  };
  
  const toggleSection = (section) => {
    const newExpanded = new Set(expandedSections);
    if (newExpanded.has(section)) {
      newExpanded.delete(section);
    } else {
      newExpanded.add(section);
    }
    setExpandedSections(newExpanded);
  };
  
  const renderTaskCard = (task) => {
    const statusColor = STATUS_COLORS[task.status] || STATUS_COLORS.idle;
    const currentStageIndex = getCurrentStageIndex(task);
    const progress = task.progress || (currentStageIndex / PROCESSING_STAGES.length * 100);
    
    return (
      <div key={task.id} className="task-card">
        <div className="task-card__header">
          <div className="task-card__status">
            <div 
              className="status-indicator"
              style={{ backgroundColor: statusColor }}
            />
            <span className="status-text">{task.status}</span>
          </div>
          
          <div className="task-card__meta">
            <span className="task-id">ID: {task.id.slice(0, 8)}</span>
            <span className="task-time">
              {task.status === 'running' && task.started_at && 
                `Running for ${formatDuration(Date.now() - new Date(task.started_at))}`
              }
              {task.status === 'completed' && task.processing_time_ms &&
                `Completed in ${formatDuration(task.processing_time_ms)}`
              }
            </span>
          </div>
        </div>
        
        <div className="task-card__content">
          <div className="task-description">
            {task.description || task.message || 'Processing document...'}
          </div>
          
          {task.status === 'running' && (
            <div className="task-progress">
              <div className="progress-bar">
                <div 
                  className="progress-fill"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <div className="progress-text">
                <span className="current-stage">{task.stage || PROCESSING_STAGES[currentStageIndex]}</span>
                <span className="progress-percent">{Math.round(progress)}%</span>
              </div>
            </div>
          )}
          
          {showDetails && task.metrics && (
            <div className="task-metrics">
              <div className="metric">
                <span className="metric-label">Concepts:</span>
                <span className="metric-value">{task.metrics.concept_count || 0}</span>
              </div>
              <div className="metric">
                <span className="metric-label">Pathways:</span>
                <span className="metric-value">{task.metrics.pathway_count || 0}</span>
              </div>
              <div className="metric">
                <span className="metric-label">Memory:</span>
                <span className="metric-value">{formatBytes(task.metrics.memory_usage || 0)}</span>
              </div>
            </div>
          )}
          
          {task.error && (
            <div className="task-error">
              <strong>Error:</strong> {task.error}
            </div>
          )}
        </div>
      </div>
    );
  };
  
  const renderSystemHealth = () => {
    if (!showSystemHealth) return null;
    
    const health = systemHealth || { status: 'unknown' };
    const healthConfig = HEALTH_STATUS[health.status] || HEALTH_STATUS.unhealthy;
    
    return (
      <div className="monitor-section">
        <div 
          className="section-header"
          onClick={() => toggleSection('health')}
        >
          <h3>System Health</h3>
          <div className="health-indicator">
            <span 
              className="health-icon"
              style={{ color: healthConfig.color }}
            >
              {healthConfig.icon}
            </span>
            <span className="health-label">{healthConfig.label}</span>
            <button className="expand-btn">
              {expandedSections.has('health') ? '▼' : '▶'}
            </button>
          </div>
        </div>
        
        {expandedSections.has('health') && (
          <div className="section-content">
            <div className="health-grid">
              <div className="health-card">
                <div className="health-card__header">
                  <span className="health-card__title">CPU Usage</span>
                  <span className="health-card__value">{cpuUsage?.toFixed(1) || 0}%</span>
                </div>
                <div className="health-bar">
                  <div 
                    className="health-bar__fill"
                    style={{ 
                      width: `${cpuUsage || 0}%`,
                      backgroundColor: cpuUsage > 80 ? '#ef4444' : cpuUsage > 60 ? '#f59e0b' : '#10b981'
                    }}
                  />
                </div>
              </div>
              
              <div className="health-card">
                <div className="health-card__header">
                  <span className="health-card__title">Memory Usage</span>
                  <span className="health-card__value">
                    {memoryUsage?.percentage?.toFixed(1) || 0}%
                  </span>
                </div>
                <div className="health-bar">
                  <div 
                    className="health-bar__fill"
                    style={{ 
                      width: `${memoryUsage?.percentage || 0}%`,
                      backgroundColor: memoryUsage?.percentage > 80 ? '#ef4444' : memoryUsage?.percentage > 60 ? '#f59e0b' : '#10b981'
                    }}
                  />
                </div>
              </div>
              
              <div className="health-card">
                <div className="health-card__header">
                  <span className="health-card__title">Disk Usage</span>
                  <span className="health-card__value">{diskUsage?.percentage?.toFixed(1) || 0}%</span>
                </div>
                <div className="health-bar">
                  <div 
                    className="health-bar__fill"
                    style={{ 
                      width: `${diskUsage?.percentage || 0}%`,
                      backgroundColor: diskUsage?.percentage > 90 ? '#ef4444' : diskUsage?.percentage > 70 ? '#f59e0b' : '#10b981'
                    }}
                  />
                </div>
              </div>
              
              {databaseStatus && (
                <div className="health-card">
                  <div className="health-card__header">
                    <span className="health-card__title">Database</span>
                    <div className="db-indicators">
                      {Object.entries(databaseStatus).map(([db, status]) => (
                        <span 
                          key={db}
                          className="db-indicator"
                          style={{ color: status ? '#10b981' : '#ef4444' }}
                          title={`${db}: ${status ? 'Connected' : 'Disconnected'}`}
                        >
                          {db.charAt(0).toUpperCase()}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };
  
  const renderMetrics = () => {
    if (!showMetrics) return null;
    
    return (
      <div className="monitor-section">
        <div 
          className="section-header"
          onClick={() => toggleSection('metrics')}
        >
          <h3>Performance Metrics</h3>
          <button className="expand-btn">
            {expandedSections.has('metrics') ? '▼' : '▶'}
          </button>
        </div>
        
        {expandedSections.has('metrics') && (
          <div className="section-content">
            <div className="metrics-grid">
              <div className="metric-card">
                <div className="metric-card__value">{formatNumber(totalProcessed)}</div>
                <div className="metric-card__label">Total Processed</div>
              </div>
              
              <div className="metric-card">
                <div className="metric-card__value">{activeTasks.length}</div>
                <div className="metric-card__label">Active Tasks</div>
              </div>
              
              <div className="metric-card">
                <div className="metric-card__value">{queuedTasks.length}</div>
                <div className="metric-card__label">Queued Tasks</div>
              </div>
              
              <div className="metric-card">
                <div className="metric-card__value">
                  {formatDuration(averageProcessingTime)}
                </div>
                <div className="metric-card__label">Avg Processing Time</div>
              </div>
              
              <div className="metric-card">
                <div className="metric-card__value">{completedTasks.length}</div>
                <div className="metric-card__label">Completed Today</div>
              </div>
              
              <div className="metric-card">
                <div className="metric-card__value" style={{ color: '#ef4444' }}>
                  {failedTasks.length}
                </div>
                <div className="metric-card__label">Failed Tasks</div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };
  
  const renderLogs = () => {
    if (!showLogs) return null;
    
    return (
      <div className="monitor-section">
        <div 
          className="section-header"
          onClick={() => toggleSection('logs')}
        >
          <h3>System Logs</h3>
          <div className="log-controls">
            <div className="connection-status">
              <div 
                className="connection-indicator"
                style={{ 
                  backgroundColor: connectionStatus === 'connected' ? '#10b981' : '#ef4444' 
                }}
              />
              <span className="connection-text">{connectionStatus}</span>
            </div>
            
            <label className="auto-scroll-toggle">
              <input
                type="checkbox"
                checked={autoScroll}
                onChange={(e) => setAutoScroll(e.target.checked)}
              />
              Auto-scroll
            </label>
            
            <button className="expand-btn">
              {expandedSections.has('logs') ? '▼' : '▶'}
            </button>
          </div>
        </div>
        
        {expandedSections.has('logs') && (
          <div className="section-content">
            <div className="logs-container" ref={logsRef}>
              {messages.length === 0 ? (
                <div className="logs-empty">No log messages yet...</div>
              ) : (
                messages.map((message, index) => (
                  <div key={index} className={`log-entry log-entry--${message.type}`}>
                    <span className="log-timestamp">
                      {new Date(message.timestamp).toLocaleTimeString()}
                    </span>
                    <span className="log-type">{message.type}</span>
                    <span className="log-message">
                      {typeof message.data === 'string' ? message.data : JSON.stringify(message.data, null, 2)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    );
  };
  
  if (loading && !processingTasks.length) {
    return (
      <div className={`processing-monitor processing-monitor--loading ${className}`}>
        <div className="loading-indicator">
          <div className="spinner" />
          <p>Initializing monitor...</p>
        </div>
      </div>
    );
  }
  
  return (
    <div className={`processing-monitor ${compact ? 'processing-monitor--compact' : ''} ${className}`}>
      {/* Header */}
      <div className="monitor-header">
        <h2 className="monitor-title">
          Processing Monitor
          <span className="live-indicator">● LIVE</span>
        </h2>
        
        <div className="monitor-controls">
          {!compact && (
            <button
              onClick={() => setShowDetails(!showDetails)}
              className="btn btn--secondary"
            >
              {showDetails ? 'Hide' : 'Show'} Details
            </button>
          )}
        </div>
      </div>
      
      {/* Processing Tasks */}
      <div className="monitor-section">
        <div 
          className="section-header"
          onClick={() => toggleSection('processing')}
        >
          <h3>Active Processing ({activeTasks.length + queuedTasks.length})</h3>
          
          <div className="task-filters">
            <select
              value={selectedFilter}
              onChange={(e) => setSelectedFilter(e.target.value)}
              className="filter-select"
              onClick={(e) => e.stopPropagation()}
            >
              <option value="all">All Tasks</option>
              <option value="pending">Pending</option>
              <option value="running">Running</option>
              <option value="completed">Completed</option>
              <option value="failed">Failed</option>
            </select>
            
            <button className="expand-btn">
              {expandedSections.has('processing') ? '▼' : '▶'}
            </button>
          </div>
        </div>
        
        {expandedSections.has('processing') && (
          <div className="section-content">
            {filteredTasks.length === 0 ? (
              <div className="tasks-empty">
                No {selectedFilter === 'all' ? '' : selectedFilter} tasks found.
              </div>
            ) : (
              <div className="tasks-list">
                {filteredTasks.map(renderTaskCard)}
              </div>
            )}
          </div>
        )}
      </div>
      
      {/* System Health */}
      {renderSystemHealth()}
      
      {/* Performance Metrics */}
      {renderMetrics()}
      
      {/* System Logs */}
      {renderLogs()}
      
      <style jsx>{`
        .processing-monitor {
          display: flex;
          flex-direction: column;
          background: white;
          border-radius: 12px;
          box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
          overflow: hidden;
        }
        
        .processing-monitor--compact {
          max-height: 400px;
        }
        
        .processing-monitor--loading {
          height: 400px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        
        .loading-indicator {
          text-align: center;
        }
        
        .spinner {
          width: 40px;
          height: 40px;
          border: 4px solid #f3f4f6;
          border-left: 4px solid #10b981;
          border-radius: 50%;
          animation: spin 1s linear infinite;
          margin: 0 auto 16px;
        }
        
        .monitor-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 20px 24px;
          border-bottom: 1px solid #e5e7eb;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
        }
        
        .monitor-title {
          margin: 0;
          font-size: 20px;
          font-weight: 600;
          display: flex;
          align-items: center;
          gap: 12px;
        }
        
        .live-indicator {
          font-size: 12px;
          color: #10b981;
          animation: pulse 2s infinite;
        }
        
        .monitor-controls {
          display: flex;
          gap: 12px;
        }
        
        .monitor-section {
          border-bottom: 1px solid #e5e7eb;
        }
        
        .section-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 16px 24px;
          cursor: pointer;
          background: #f9fafb;
          transition: background-color 0.2s ease;
        }
        
        .section-header:hover {
          background: #f3f4f6;
        }
        
        .section-header h3 {
          margin: 0;
          font-size: 16px;
          font-weight: 600;
          color: #111827;
        }
        
        .section-content {
          padding: 16px 24px;
        }
        
        .task-filters {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        
        .filter-select {
          padding: 4px 8px;
          border: 1px solid #d1d5db;
          border-radius: 4px;
          font-size: 12px;
          background: white;
        }
        
        .expand-btn {
          background: none;
          border: none;
          color: #6b7280;
          font-size: 12px;
          cursor: pointer;
          padding: 4px;
        }
        
        .tasks-empty {
          text-align: center;
          color: #6b7280;
          padding: 24px;
          font-style: italic;
        }
        
        .tasks-list {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }
        
        .task-card {
          background: #fafafa;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          padding: 16px;
          transition: all 0.2s ease;
        }
        
        .task-card:hover {
          border-color: #3b82f6;
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
        }
        
        .task-card__header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 12px;
        }
        
        .task-card__status {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        
        .status-indicator {
          width: 8px;
          height: 8px;
          border-radius: 50%;
        }
        
        .status-text {
          font-weight: 500;
          text-transform: capitalize;
          font-size: 14px;
        }
        
        .task-card__meta {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 2px;
          font-size: 12px;
          color: #6b7280;
        }
        
        .task-id {
          font-family: monospace;
        }
        
        .task-description {
          color: #374151;
          font-size: 14px;
          margin-bottom: 12px;
        }
        
        .task-progress {
          margin-bottom: 12px;
        }
        
        .progress-bar {
          background: #e5e7eb;
          height: 6px;
          border-radius: 3px;
          overflow: hidden;
          margin-bottom: 8px;
        }
        
        .progress-fill {
          height: 100%;
          background: linear-gradient(90deg, #10b981, #059669);
          transition: width 0.3s ease;
        }
        
        .progress-text {
          display: flex;
          justify-content: space-between;
          font-size: 12px;
        }
        
        .current-stage {
          color: #6b7280;
        }
        
        .progress-percent {
          color: #10b981;
          font-weight: 500;
        }
        
        .task-metrics {
          display: flex;
          gap: 16px;
          margin-bottom: 8px;
        }
        
        .metric {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }
        
        .metric-label {
          font-size: 10px;
          color: #6b7280;
          text-transform: uppercase;
        }
        
        .metric-value {
          font-weight: 600;
          color: #111827;
          font-size: 12px;
        }
        
        .task-error {
          background: #fee2e2;
          border: 1px solid #fecaca;
          border-radius: 4px;
          padding: 8px;
          color: #991b1b;
          font-size: 12px;
        }
        
        .health-indicator {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        
        .health-icon {
          font-size: 16px;
          font-weight: bold;
        }
        
        .health-label {
          font-size: 14px;
          font-weight: 500;
        }
        
        .health-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 16px;
        }
        
        .health-card {
          background: white;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          padding: 16px;
        }
        
        .health-card__header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 8px;
        }
        
        .health-card__title {
          font-size: 14px;
          font-weight: 500;
          color: #374151;
        }
        
        .health-card__value {
          font-weight: 600;
          color: #111827;
        }
        
        .health-bar {
          background: #e5e7eb;
          height: 6px;
          border-radius: 3px;
          overflow: hidden;
        }
        
        .health-bar__fill {
          height: 100%;
          transition: width 0.3s ease;
        }
        
        .db-indicators {
          display: flex;
          gap: 4px;
        }
        
        .db-indicator {
          width: 16px;
          height: 16px;
          border-radius: 50%;
          background: currentColor;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 10px;
          font-weight: bold;
          color: white;
        }
        
        .metrics-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
          gap: 16px;
        }
        
        .metric-card {
          text-align: center;
          padding: 16px;
          background: white;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
        }
        
        .metric-card__value {
          font-size: 24px;
          font-weight: 700;
          color: #111827;
          margin-bottom: 4px;
        }
        
        .metric-card__label {
          font-size: 12px;
          color: #6b7280;
          text-transform: uppercase;
        }
        
        .log-controls {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        
        .connection-status {
          display: flex;
          align-items: center;
          gap: 6px;
        }
        
        .connection-indicator {
          width: 8px;
          height: 8px;
          border-radius: 50%;
        }
        
        .connection-text {
          font-size: 12px;
          color: #6b7280;
          text-transform: capitalize;
        }
        
        .auto-scroll-toggle {
          display: flex;
          align-items: center;
          gap: 4px;
          font-size: 12px;
          color: #6b7280;
          cursor: pointer;
        }
        
        .logs-container {
          background: #111827;
          color: #f9fafb;
          border-radius: 6px;
          padding: 12px;
          font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
          font-size: 12px;
          line-height: 1.4;
          max-height: 300px;
          overflow-y: auto;
        }
        
        .logs-empty {
          color: #6b7280;
          font-style: italic;
          text-align: center;
          padding: 20px;
        }
        
        .log-entry {
          display: flex;
          gap: 12px;
          margin-bottom: 4px;
          align-items: flex-start;
        }
        
        .log-entry--processing_update {
          color: #10b981;
        }
        
        .log-entry--system_health {
          color: #3b82f6;
        }
        
        .log-entry--error_alert {
          color: #ef4444;
        }
        
        .log-timestamp {
          color: #6b7280;
          flex-shrink: 0;
          width: 80px;
        }
        
        .log-type {
          color: #f59e0b;
          flex-shrink: 0;
          width: 100px;
          text-transform: uppercase;
        }
        
        .log-message {
          flex: 1;
          word-break: break-word;
        }
        
        .btn {
          padding: 8px 16px;
          border-radius: 6px;
          border: none;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.2s ease;
          font-size: 14px;
        }
        
        .btn--secondary {
          background: rgba(255, 255, 255, 0.2);
          color: white;
        }
        
        .btn:hover {
          transform: translateY(-1px);
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
        }
        
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
        
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
        
        @media (max-width: 768px) {
          .monitor-header {
            flex-direction: column;
            gap: 12px;
            text-align: center;
          }
          
          .section-header {
            flex-direction: column;
            gap: 12px;
            align-items: stretch;
          }
          
          .task-filters {
            justify-content: center;
          }
          
          .health-grid,
          .metrics-grid {
            grid-template-columns: repeat(2, 1fr);
          }
          
          .task-card__header {
            flex-direction: column;
            gap: 8px;
            align-items: stretch;
          }
          
          .task-metrics {
            flex-wrap: wrap;
          }
        }
      `}</style>
    </div>
  );
};

export default ProcessingMonitor;