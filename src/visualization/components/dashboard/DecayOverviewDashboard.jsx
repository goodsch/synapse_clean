/**
 * Decay Overview Dashboard - Main visualization showing system-wide decay patterns
 * Features heatmaps, timeline, statistics, and critical alerts
 */

import React, { useEffect, useMemo } from 'react';
import { useDecayStore } from '../../stores/DecayStore.js';
import DecayHeatmap from './DecayHeatmap.jsx';
import DecayTimeline from './DecayTimeline.jsx';
import DecayStatistics from './DecayStatistics.jsx';
import CriticalPathwaysPanel from './CriticalPathwaysPanel.jsx';
import './DecayOverviewDashboard.css';

const DecayOverviewDashboard = ({ className = '' }) => {
  const {
    decayStats,
    pathways,
    filter,
    isLoading,
    alerts,
    isConnected,
    getFilteredPathways,
    setFilter,
    connectWebSocket,
    disconnectWebSocket,
  } = useDecayStore();

  const filteredPathways = useMemo(() => getFilteredPathways(), [pathways, filter]);

  useEffect(() => {
    // Initialize WebSocket connection for real-time updates
    if (!isConnected) {
      connectWebSocket();
    }

    return () => {
      // Cleanup on unmount
      disconnectWebSocket();
    };
  }, []);

  // Prepare data for heatmap visualization
  const heatmapData = useMemo(() => {
    const pathwayArray = Array.from(pathways.values());
    const now = new Date();
    
    // Group pathways by time buckets (days) and strength levels
    const timeSeriesData = [];
    for (let i = 29; i >= 0; i--) {
      const date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const dayData = {
        date,
        day: i,
        critical: 0,
        warning: 0,
        healthy: 0,
        totalStrength: 0,
      };
      
      pathwayArray.forEach(pathway => {
        // Simulate strength at this point in time
        const daysSinceAccess = (date - new Date(pathway.lastAccessed)) / (1000 * 60 * 60 * 24);
        const simulatedStrength = pathway.baseStrength * Math.exp(-0.01 * daysSinceAccess);
        
        dayData.totalStrength += simulatedStrength;
        if (simulatedStrength < 0.3) dayData.critical++;
        else if (simulatedStrength < 0.5) dayData.warning++;
        else dayData.healthy++;
      });
      
      dayData.avgStrength = dayData.totalStrength / pathwayArray.length || 0;
      timeSeriesData.push(dayData);
    }
    
    return timeSeriesData;
  }, [pathways]);

  const handleFilterChange = (newFilter) => {
    setFilter(newFilter);
  };

  const connectionStatus = isConnected ? 'connected' : 'disconnected';

  return (
    <div className={`decay-overview-dashboard ${className}`}>
      <div className="dashboard-header">
        <div className="header-content">
          <h1 className="dashboard-title">
            <span className="neural-icon">🧠</span>
            Neural Pathway Decay Monitor
          </h1>
          <div className={`connection-status ${connectionStatus}`}>
            <div className="status-indicator"></div>
            <span>{isConnected ? 'Live Updates' : 'Reconnecting...'}</span>
          </div>
        </div>
        
        <div className="dashboard-controls">
          <div className="filter-controls">
            <label>Filter Pathways:</label>
            <select 
              value={filter} 
              onChange={(e) => handleFilterChange(e.target.value)}
              className="filter-select"
            >
              <option value="all">All Pathways</option>
              <option value="critical">Critical (≤30%)</option>
              <option value="warning">Warning (≤50%)</option>
              <option value="healthy">Healthy (>50%)</option>
            </select>
          </div>
          
          {alerts.length > 0 && (
            <div className="alert-badge">
              <span className="alert-icon">⚠️</span>
              <span className="alert-count">{alerts.length}</span>
            </div>
          )}
        </div>
      </div>

      {isLoading && (
        <div className="loading-overlay">
          <div className="neural-loading">
            <div className="synaptic-pulse"></div>
            <span>Analyzing Neural Pathways...</span>
          </div>
        </div>
      )}

      <div className="dashboard-grid">
        {/* System Statistics */}
        <div className="dashboard-section stats-section">
          <DecayStatistics 
            stats={decayStats}
            pathwayCount={filteredPathways.length}
          />
        </div>

        {/* Temporal Heatmap */}
        <div className="dashboard-section heatmap-section">
          <div className="section-header">
            <h2>Temporal Decay Heatmap</h2>
            <p>30-day pathway strength evolution</p>
          </div>
          <DecayHeatmap 
            data={heatmapData}
            width={800}
            height={200}
          />
        </div>

        {/* Usage Timeline */}
        <div className="dashboard-section timeline-section">
          <div className="section-header">
            <h2>Usage & Strengthening Timeline</h2>
            <p>Recent access patterns and interventions</p>
          </div>
          <DecayTimeline 
            pathways={filteredPathways}
            timeRange={30}
          />
        </div>

        {/* Critical Pathways */}
        <div className="dashboard-section critical-section">
          <div className="section-header">
            <h2>Critical Pathways</h2>
            <p>Pathways requiring immediate attention</p>
          </div>
          <CriticalPathwaysPanel 
            pathways={filteredPathways.filter(p => p.status === 'critical')}
            alerts={alerts}
          />
        </div>

        {/* Quick Actions */}
        <div className="dashboard-section actions-section">
          <div className="section-header">
            <h2>Quick Actions</h2>
          </div>
          <div className="action-grid">
            <button 
              className="action-button strengthen-critical"
              onClick={() => {
                const criticalIds = filteredPathways
                  .filter(p => p.status === 'critical')
                  .map(p => p.id);
                useDecayStore.getState().batchStrengthen(criticalIds, 'emergency');
              }}
              disabled={filteredPathways.filter(p => p.status === 'critical').length === 0}
            >
              <span className="action-icon">⚡</span>
              <div className="action-content">
                <strong>Emergency Strengthen</strong>
                <span>Boost all critical pathways</span>
              </div>
            </button>

            <button 
              className="action-button preserve-important"
              onClick={() => {
                const importantIds = filteredPathways
                  .filter(p => (p.semanticImportance || 0) > 0.8)
                  .map(p => p.id);
                useDecayStore.getState().batchStrengthen(importantIds, 'preserve');
              }}
            >
              <span className="action-icon">🔒</span>
              <div className="action-content">
                <strong>Preserve Important</strong>
                <span>Lock high-importance pathways</span>
              </div>
            </button>

            <button 
              className="action-button maintenance-sweep"
              onClick={() => {
                const warningIds = filteredPathways
                  .filter(p => p.status === 'warning')
                  .map(p => p.id);
                useDecayStore.getState().batchStrengthen(warningIds, 'maintenance');
              }}
            >
              <span className="action-icon">🔧</span>
              <div className="action-content">
                <strong>Maintenance Sweep</strong>
                <span>Strengthen warning pathways</span>
              </div>
            </button>

            <button 
              className="action-button export-backup"
              onClick={() => {
                const criticalData = filteredPathways.filter(p => p.status === 'critical');
                const blob = new Blob([JSON.stringify(criticalData, null, 2)], 
                  { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `critical-pathways-${new Date().toISOString().split('T')[0]}.json`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
              }}
            >
              <span className="action-icon">💾</span>
              <div className="action-content">
                <strong>Export Critical</strong>
                <span>Backup critical pathways</span>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Neural Activity Visualization */}
      <div className="neural-activity-overlay">
        {Array.from(pathways.values())
          .filter(p => p.lastAccessed && (Date.now() - new Date(p.lastAccessed)) < 5000)
          .map(p => (
            <div key={p.id} className="neural-pulse" style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 2}s`,
            }} />
          ))
        }
      </div>
    </div>
  );
};

export default DecayOverviewDashboard;