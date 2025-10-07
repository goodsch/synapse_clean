/**
 * Decay Controls - Interactive controls for managing pathway decay
 * Bulk actions, parameter adjustments, filters, and preservation workflows
 */

import React, { useState, useMemo } from 'react';
import { useDecayStore } from '../../stores/DecayStore.js';

const DecayControls = ({ className = '' }) => {
  const {
    filter,
    sortBy,
    sortOrder,
    pathways,
    isLoading,
    getFilteredPathways,
    setFilter,
    setSorting,
    batchStrengthen,
    strengthenPathway,
  } = useDecayStore();

  const [selectedPathways, setSelectedPathways] = useState(new Set());
  const [showBulkActions, setShowBulkActions] = useState(false);
  const [decayParams, setDecayParams] = useState({
    globalDecayRate: 0.01,
    criticalThreshold: 0.3,
    warningThreshold: 0.5,
    autoStrengthen: false,
    preserveImportant: true,
  });

  const filteredPathways = useMemo(() => getFilteredPathways(), [pathways, filter, sortBy, sortOrder]);
  
  const stats = useMemo(() => {
    const total = filteredPathways.length;
    const selected = selectedPathways.size;
    const critical = filteredPathways.filter(p => p.status === 'critical').length;
    const warning = filteredPathways.filter(p => p.status === 'warning').length;
    const healthy = filteredPathways.filter(p => p.status === 'healthy').length;
    
    return { total, selected, critical, warning, healthy };
  }, [filteredPathways, selectedPathways]);

  const handleSelectAll = (status = 'all') => {
    let pathwaysToSelect;
    if (status === 'all') {
      pathwaysToSelect = filteredPathways;
    } else {
      pathwaysToSelect = filteredPathways.filter(p => p.status === status);
    }
    
    setSelectedPathways(new Set(pathwaysToSelect.map(p => p.id)));
    setShowBulkActions(true);
  };

  const handleDeselectAll = () => {
    setSelectedPathways(new Set());
    setShowBulkActions(false);
  };

  const handlePathwayToggle = (pathwayId, isSelected) => {
    const newSelection = new Set(selectedPathways);
    if (isSelected) {
      newSelection.add(pathwayId);
    } else {
      newSelection.delete(pathwayId);
    }
    setSelectedPathways(newSelection);
    setShowBulkActions(newSelection.size > 0);
  };

  const handleBulkAction = async (action) => {
    const selectedIds = Array.from(selectedPathways);
    
    try {
      switch (action) {
        case 'strengthen':
          await batchStrengthen(selectedIds, 'bulk');
          break;
        case 'emergency-strengthen':
          await batchStrengthen(selectedIds, 'emergency');
          break;
        case 'preserve':
          await batchStrengthen(selectedIds, 'preserve');
          break;
        case 'export':
          const selectedPathwayData = filteredPathways.filter(p => selectedIds.includes(p.id));
          const blob = new Blob([JSON.stringify(selectedPathwayData, null, 2)], 
            { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `selected-pathways-${new Date().toISOString().split('T')[0]}.json`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          break;
      }
      
      // Clear selection after action
      handleDeselectAll();
    } catch (error) {
      console.error(`Failed to execute bulk action ${action}:`, error);
    }
  };

  const handleParameterChange = (param, value) => {
    setDecayParams(prev => ({
      ...prev,
      [param]: value,
    }));
    
    // Apply parameter changes to backend
    fetch('/api/decay/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ [param]: value }),
    }).catch(error => {
      console.error('Failed to update decay parameter:', error);
    });
  };

  return (
    <div className={`decay-controls ${className}`}>
      {/* Filter Controls */}
      <div className="control-section">
        <h3 className="section-title">
          <span className="section-icon">🔍</span>
          Filters & Search
        </h3>
        
        <div className="filter-grid">
          <div className="filter-group">
            <label htmlFor="status-filter">Status Filter:</label>
            <select
              id="status-filter"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="control-select"
            >
              <option value="all">All Pathways ({stats.total})</option>
              <option value="critical">Critical ({stats.critical})</option>
              <option value="warning">Warning ({stats.warning})</option>
              <option value="healthy">Healthy ({stats.healthy})</option>
            </select>
          </div>

          <div className="filter-group">
            <label htmlFor="sort-by">Sort By:</label>
            <select
              id="sort-by"
              value={sortBy}
              onChange={(e) => setSorting(e.target.value, sortOrder)}
              className="control-select"
            >
              <option value="strength">Strength</option>
              <option value="lastAccessed">Last Accessed</option>
              <option value="decayRate">Decay Rate</option>
              <option value="importance">Importance</option>
            </select>
          </div>

          <div className="filter-group">
            <label htmlFor="sort-order">Order:</label>
            <select
              id="sort-order"
              value={sortOrder}
              onChange={(e) => setSorting(sortBy, e.target.value)}
              className="control-select"
            >
              <option value="asc">Ascending</option>
              <option value="desc">Descending</option>
            </select>
          </div>
        </div>
      </div>

      {/* Bulk Selection */}
      <div className="control-section">
        <h3 className="section-title">
          <span className="section-icon">☑️</span>
          Bulk Selection
        </h3>
        
        <div className="bulk-selection">
          <div className="selection-buttons">
            <button 
              onClick={() => handleSelectAll('all')}
              className="select-button select-all"
            >
              Select All ({stats.total})
            </button>
            <button 
              onClick={() => handleSelectAll('critical')}
              className="select-button select-critical"
              disabled={stats.critical === 0}
            >
              Select Critical ({stats.critical})
            </button>
            <button 
              onClick={() => handleSelectAll('warning')}
              className="select-button select-warning"
              disabled={stats.warning === 0}
            >
              Select Warning ({stats.warning})
            </button>
            <button 
              onClick={handleDeselectAll}
              className="select-button deselect-all"
              disabled={selectedPathways.size === 0}
            >
              Deselect All
            </button>
          </div>
          
          {stats.selected > 0 && (
            <div className="selection-summary">
              <span className="selection-count">
                {stats.selected} pathways selected
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Bulk Actions */}
      {showBulkActions && (
        <div className="control-section bulk-actions-section">
          <h3 className="section-title">
            <span className="section-icon">⚡</span>
            Bulk Actions
          </h3>
          
          <div className="bulk-actions">
            <button
              onClick={() => handleBulkAction('strengthen')}
              className="bulk-action-button strengthen"
              disabled={isLoading}
            >
              <span className="action-icon">💪</span>
              <div className="action-content">
                <strong>Strengthen Selected</strong>
                <small>Standard strengthening boost</small>
              </div>
            </button>

            <button
              onClick={() => handleBulkAction('emergency-strengthen')}
              className="bulk-action-button emergency"
              disabled={isLoading}
            >
              <span className="action-icon">🚨</span>
              <div className="action-content">
                <strong>Emergency Boost</strong>
                <small>Maximum strength restoration</small>
              </div>
            </button>

            <button
              onClick={() => handleBulkAction('preserve')}
              className="bulk-action-button preserve"
              disabled={isLoading}
            >
              <span className="action-icon">🔒</span>
              <div className="action-content">
                <strong>Preserve</strong>
                <small>Lock against further decay</small>
              </div>
            </button>

            <button
              onClick={() => handleBulkAction('export')}
              className="bulk-action-button export"
            >
              <span className="action-icon">💾</span>
              <div className="action-content">
                <strong>Export</strong>
                <small>Download as JSON backup</small>
              </div>
            </button>
          </div>
          
          {isLoading && (
            <div className="bulk-loading">
              <div className="loading-spinner"></div>
              <span>Processing bulk action...</span>
            </div>
          )}
        </div>
      )}

      {/* Pathway List for Selection */}
      <div className="control-section">
        <h3 className="section-title">
          <span className="section-icon">📋</span>
          Pathway List
        </h3>
        
        <div className="pathway-list">
          {filteredPathways.length === 0 ? (
            <div className="no-pathways">
              <div className="no-data-icon">🔍</div>
              <p>No pathways match current filters</p>
            </div>
          ) : (
            filteredPathways.slice(0, 20).map(pathway => (
              <div key={pathway.id} className={`pathway-item ${pathway.status}`}>
                <div className="pathway-checkbox">
                  <input
                    type="checkbox"
                    checked={selectedPathways.has(pathway.id)}
                    onChange={(e) => handlePathwayToggle(pathway.id, e.target.checked)}
                  />
                </div>
                
                <div className="pathway-info">
                  <div className="pathway-name">
                    {pathway.title || pathway.concept}
                  </div>
                  <div className="pathway-meta">
                    <span className={`status-indicator ${pathway.status}`}>
                      {pathway.status}
                    </span>
                    <span className="strength-value">
                      {(pathway.currentStrength * 100).toFixed(1)}%
                    </span>
                    <span className="last-access">
                      {pathway.daysSinceAccess?.toFixed(0) || '?'} days ago
                    </span>
                  </div>
                </div>

                <div className="pathway-actions">
                  <button
                    onClick={() => strengthenPathway(pathway.id)}
                    className="quick-strengthen"
                    disabled={pathway.currentStrength >= 0.95}
                    title="Quick strengthen"
                  >
                    ⚡
                  </button>
                </div>
              </div>
            ))
          )}
          
          {filteredPathways.length > 20 && (
            <div className="list-overflow">
              <p>Showing 20 of {filteredPathways.length} pathways</p>
              <small>Use filters to narrow down results</small>
            </div>
          )}
        </div>
      </div>

      {/* Decay Parameters */}
      <div className="control-section">
        <h3 className="section-title">
          <span className="section-icon">⚙️</span>
          Decay Parameters
        </h3>
        
        <div className="parameter-controls">
          <div className="parameter-group">
            <label htmlFor="decay-rate">
              Global Decay Rate: {(decayParams.globalDecayRate * 100).toFixed(2)}%/day
            </label>
            <input
              id="decay-rate"
              type="range"
              min="0.001"
              max="0.05"
              step="0.001"
              value={decayParams.globalDecayRate}
              onChange={(e) => handleParameterChange('globalDecayRate', parseFloat(e.target.value))}
              className="parameter-slider"
            />
          </div>

          <div className="parameter-group">
            <label htmlFor="critical-threshold">
              Critical Threshold: {(decayParams.criticalThreshold * 100).toFixed(0)}%
            </label>
            <input
              id="critical-threshold"
              type="range"
              min="0.1"
              max="0.5"
              step="0.05"
              value={decayParams.criticalThreshold}
              onChange={(e) => handleParameterChange('criticalThreshold', parseFloat(e.target.value))}
              className="parameter-slider critical"
            />
          </div>

          <div className="parameter-group">
            <label htmlFor="warning-threshold">
              Warning Threshold: {(decayParams.warningThreshold * 100).toFixed(0)}%
            </label>
            <input
              id="warning-threshold"
              type="range"
              min="0.3"
              max="0.8"
              step="0.05"
              value={decayParams.warningThreshold}
              onChange={(e) => handleParameterChange('warningThreshold', parseFloat(e.target.value))}
              className="parameter-slider warning"
            />
          </div>

          <div className="parameter-toggles">
            <label className="toggle-label">
              <input
                type="checkbox"
                checked={decayParams.autoStrengthen}
                onChange={(e) => handleParameterChange('autoStrengthen', e.target.checked)}
              />
              <span className="toggle-text">
                Auto-strengthen critical pathways
              </span>
            </label>

            <label className="toggle-label">
              <input
                type="checkbox"
                checked={decayParams.preserveImportant}
                onChange={(e) => handleParameterChange('preserveImportant', e.target.checked)}
              />
              <span className="toggle-text">
                Auto-preserve high-importance pathways
              </span>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DecayControls;