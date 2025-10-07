/**
 * KnowledgeGraphLive.jsx - High-performance real-time knowledge graph visualization
 * Uses Cytoscape.js for efficient rendering of 1000+ nodes with incremental updates
 */

import React, { useRef, useEffect, useState, useCallback, useMemo } from 'react';
import cytoscape from 'cytoscape';
import dagre from 'cytoscape-dagre';
import cola from 'cytoscape-cola';
import fcose from 'cytoscape-fcose';
import { useWebSocket } from '../hooks/useWebSocket';
import { mainApiClient } from '../clients/main-api';

// Register layout extensions
cytoscape.use(dagre);
cytoscape.use(cola);
cytoscape.use(fcose);

const NODE_COLORS = {
  entity: '#3b82f6',
  concept: '#10b981',
  document: '#8b5cf6',
  pathway: '#f59e0b',
  default: '#6b7280'
};

const EDGE_COLORS = {
  similar: '#10b981',
  related: '#6b7280',
  acts_on: '#ef4444',
  modifies: '#8b5cf6',
  contains: '#f59e0b',
  default: '#cbd5e1'
};

const LAYOUTS = {
  fcose: {
    name: 'fcose',
    quality: 'proof',
    randomize: false,
    animate: true,
    animationDuration: 1000,
    idealEdgeLength: 100,
    nodeSeparation: 75,
    nodeRepulsion: 4500,
    edgeElasticity: 0.45,
    nestingFactor: 0.1,
    gravity: 0.25,
    numIter: 2500,
    tile: true,
    tilingPaddingVertical: 10,
    tilingPaddingHorizontal: 10,
    gravityRange: 3.8
  },
  dagre: {
    name: 'dagre',
    rankDir: 'TB',
    animate: true,
    animationDuration: 1000,
    nodeSep: 50,
    edgeSep: 10,
    rankSep: 100
  },
  cola: {
    name: 'cola',
    animate: true,
    randomize: false,
    maxSimulationTime: 4000,
    ungrabifyWhileSimulating: false,
    fit: true,
    edgeLength: 100,
    nodeSpacing: 50,
    flow: null,
    alignment: null,
    gapInequalities: []
  },
  concentric: {
    name: 'concentric',
    animate: true,
    animationDuration: 1000,
    fit: true,
    padding: 30,
    startAngle: 3 / 2 * Math.PI,
    sweep: undefined,
    clockwise: true,
    equidistant: false,
    minNodeSpacing: 50,
    concentric: node => node.degree(),
    levelWidth: () => 1
  },
  circle: {
    name: 'circle',
    animate: true,
    animationDuration: 1000,
    fit: true,
    padding: 30,
    radius: undefined,
    startAngle: 3 / 2 * Math.PI,
    sweep: undefined,
    clockwise: true
  }
};

export const KnowledgeGraphLive = ({
  centerEntity = null,
  depth = 2,
  minStrength = 0.1,
  width = '100%',
  height = '600px',
  className = '',
  onNodeClick = null,
  onEdgeClick = null,
  enableRealtime = true,
  layoutName = 'fcose',
  showMinimap = true
}) => {
  const containerRef = useRef(null);
  const cyRef = useRef(null);
  const [selectedNode, setSelectedNode] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredTypes, setFilteredTypes] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stats, setStats] = useState({ nodes: 0, edges: 0, clusters: 0 });
  const [currentLayout, setCurrentLayout] = useState(layoutName);
  const updateQueueRef = useRef([]);
  const processingUpdatesRef = useRef(false);

  // WebSocket connection for real-time updates
  const { lastMessage, isConnected } = useWebSocket({
    enabled: enableRealtime,
    topics: ['entity_update', 'relationship_change', 'graph_update']
  });

  // Cytoscape stylesheet
  const stylesheet = useMemo(() => [
    {
      selector: 'node',
      style: {
        'background-color': ele => NODE_COLORS[ele.data('type')] || NODE_COLORS.default,
        'label': 'data(label)',
        'width': ele => Math.max(20, Math.min(80, ele.degree() * 5)),
        'height': ele => Math.max(20, Math.min(80, ele.degree() * 5)),
        'font-size': '12px',
        'text-valign': 'center',
        'text-halign': 'center',
        'text-wrap': 'wrap',
        'text-max-width': '80px',
        'overlay-padding': '6px',
        'z-index': '10',
        'color': '#374151',
        'text-outline-color': '#ffffff',
        'text-outline-width': '2px'
      }
    },
    {
      selector: 'node:selected',
      style: {
        'border-width': '4px',
        'border-color': '#3b82f6',
        'background-opacity': 0.9,
        'z-index': '20'
      }
    },
    {
      selector: 'node:hover',
      style: {
        'border-width': '3px',
        'border-color': '#60a5fa',
        'background-opacity': 0.8
      }
    },
    {
      selector: 'node.highlighted',
      style: {
        'background-color': '#fbbf24',
        'border-width': '4px',
        'border-color': '#f59e0b',
        'z-index': '30'
      }
    },
    {
      selector: 'node.filtered',
      style: {
        'display': 'none'
      }
    },
    {
      selector: 'edge',
      style: {
        'width': ele => Math.max(1, (ele.data('strength') || 0.5) * 4),
        'line-color': ele => EDGE_COLORS[ele.data('type')] || EDGE_COLORS.default,
        'target-arrow-color': ele => EDGE_COLORS[ele.data('type')] || EDGE_COLORS.default,
        'target-arrow-shape': 'triangle',
        'curve-style': 'bezier',
        'opacity': ele => Math.max(0.3, (ele.data('strength') || 0.5)),
        'label': 'data(type)',
        'font-size': '10px',
        'text-rotation': 'autorotate',
        'text-margin-y': -10,
        'color': '#6b7280'
      }
    },
    {
      selector: 'edge:selected',
      style: {
        'line-color': '#3b82f6',
        'target-arrow-color': '#3b82f6',
        'width': 4,
        'z-index': '20'
      }
    },
    {
      selector: 'edge.highlighted',
      style: {
        'line-color': '#fbbf24',
        'target-arrow-color': '#fbbf24',
        'width': 5,
        'z-index': '25'
      }
    },
    {
      selector: 'edge.filtered',
      style: {
        'display': 'none'
      }
    }
  ], []);

  // Initialize Cytoscape
  const initializeCytoscape = useCallback(() => {
    if (!containerRef.current || cyRef.current) return;

    const cy = cytoscape({
      container: containerRef.current,
      elements: [],
      style: stylesheet,
      layout: LAYOUTS[currentLayout],
      minZoom: 0.1,
      maxZoom: 4,
      wheelSensitivity: 0.2,
      boxSelectionEnabled: true,
      selectionType: 'single'
    });

    // Event handlers
    cy.on('tap', 'node', (evt) => {
      const node = evt.target;
      setSelectedNode(node.data());
      onNodeClick?.(node.data());

      // Highlight connected nodes and edges
      const connectedEdges = node.connectedEdges();
      const connectedNodes = connectedEdges.connectedNodes();

      cy.elements().removeClass('highlighted');
      node.addClass('highlighted');
      connectedNodes.addClass('highlighted');
      connectedEdges.addClass('highlighted');
    });

    cy.on('tap', 'edge', (evt) => {
      const edge = evt.target;
      onEdgeClick?.(edge.data());

      cy.elements().removeClass('highlighted');
      edge.addClass('highlighted');
      edge.connectedNodes().addClass('highlighted');
    });

    cy.on('tap', (evt) => {
      if (evt.target === cy) {
        setSelectedNode(null);
        cy.elements().removeClass('highlighted');
      }
    });

    // Add context menu on right-click
    cy.on('cxttap', 'node', (evt) => {
      const node = evt.target;
      console.log('Context menu for node:', node.data());
      // TODO: Implement context menu
    });

    cyRef.current = cy;
  }, [stylesheet, currentLayout, onNodeClick, onEdgeClick]);

  // Load initial graph data
  const loadGraphData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const params = {
        center_entity: centerEntity,
        depth,
        min_strength: minStrength,
        limit: 1000
      };

      const graphData = await mainApiClient.getGraphData(params);

      if (!cyRef.current) return;

      // Clear existing elements
      cyRef.current.elements().remove();

      // Add nodes
      const nodes = graphData.nodes.map(node => ({
        group: 'nodes',
        data: {
          id: node.id,
          label: node.label || node.name || node.id,
          type: node.type,
          properties: node.properties
        }
      }));

      // Add edges
      const edges = graphData.edges.map(edge => ({
        group: 'edges',
        data: {
          id: `${edge.source}-${edge.target}`,
          source: edge.source,
          target: edge.target,
          type: edge.type,
          strength: edge.strength || edge.weight || 0.5,
          properties: edge.properties
        }
      }));

      cyRef.current.add(nodes);
      cyRef.current.add(edges);

      // Apply layout
      const layout = cyRef.current.layout(LAYOUTS[currentLayout]);
      layout.run();

      // Update stats
      setStats({
        nodes: nodes.length,
        edges: edges.length,
        clusters: 0 // TODO: Calculate clusters
      });

      setLoading(false);
    } catch (err) {
      console.error('Failed to load graph data:', err);
      setError(err.message || 'Failed to load graph');
      setLoading(false);
    }
  }, [centerEntity, depth, minStrength, currentLayout]);

  // Process real-time updates
  const processUpdate = useCallback((update) => {
    if (!cyRef.current) return;

    const cy = cyRef.current;

    switch (update.type) {
      case 'node_added':
        if (!cy.getElementById(update.data.id).length) {
          cy.add({
            group: 'nodes',
            data: {
              id: update.data.id,
              label: update.data.label,
              type: update.data.type,
              properties: update.data.properties
            }
          });
        }
        break;

      case 'node_updated':
        const node = cy.getElementById(update.data.id);
        if (node.length) {
          node.data('label', update.data.label);
          node.data('properties', update.data.properties);
        }
        break;

      case 'node_removed':
        cy.getElementById(update.data.id).remove();
        break;

      case 'edge_added':
        const edgeId = `${update.data.source}-${update.data.target}`;
        if (!cy.getElementById(edgeId).length) {
          cy.add({
            group: 'edges',
            data: {
              id: edgeId,
              source: update.data.source,
              target: update.data.target,
              type: update.data.type,
              strength: update.data.strength || 0.5,
              properties: update.data.properties
            }
          });
        }
        break;

      case 'edge_updated':
        const edge = cy.getElementById(`${update.data.source}-${update.data.target}`);
        if (edge.length) {
          edge.data('strength', update.data.strength);
          edge.data('properties', update.data.properties);
        }
        break;

      case 'edge_removed':
        cy.getElementById(`${update.data.source}-${update.data.target}`).remove();
        break;
    }

    // Update stats
    setStats({
      nodes: cy.nodes().length,
      edges: cy.edges().length,
      clusters: 0
    });
  }, []);

  // Batch process updates from queue
  const processBatchUpdates = useCallback(() => {
    if (processingUpdatesRef.current || updateQueueRef.current.length === 0) {
      return;
    }

    processingUpdatesRef.current = true;
    const batch = updateQueueRef.current.splice(0, 10); // Process 10 updates at a time

    batch.forEach(update => processUpdate(update));

    processingUpdatesRef.current = false;

    // Continue processing if more updates are queued
    if (updateQueueRef.current.length > 0) {
      setTimeout(processBatchUpdates, 100);
    }
  }, [processUpdate]);

  // Handle WebSocket messages
  useEffect(() => {
    if (lastMessage && enableRealtime) {
      updateQueueRef.current.push(lastMessage);
      processBatchUpdates();
    }
  }, [lastMessage, enableRealtime, processBatchUpdates]);

  // Initialize
  useEffect(() => {
    initializeCytoscape();
    return () => {
      if (cyRef.current) {
        cyRef.current.destroy();
        cyRef.current = null;
      }
    };
  }, [initializeCytoscape]);

  // Load data
  useEffect(() => {
    if (cyRef.current) {
      loadGraphData();
    }
  }, [loadGraphData]);

  // Layout change
  const changeLayout = useCallback((newLayout) => {
    if (!cyRef.current || !LAYOUTS[newLayout]) return;

    setCurrentLayout(newLayout);
    const layout = cyRef.current.layout(LAYOUTS[newLayout]);
    layout.run();
  }, []);

  // Search
  const handleSearch = useCallback((query) => {
    setSearchQuery(query);

    if (!cyRef.current) return;

    const cy = cyRef.current;

    if (!query) {
      cy.elements().removeClass('filtered');
      return;
    }

    const lowerQuery = query.toLowerCase();

    cy.nodes().forEach(node => {
      const label = (node.data('label') || '').toLowerCase();
      const type = (node.data('type') || '').toLowerCase();

      if (label.includes(lowerQuery) || type.includes(lowerQuery)) {
        node.removeClass('filtered');
      } else {
        node.addClass('filtered');
      }
    });

    // Show edges only if both nodes are visible
    cy.edges().forEach(edge => {
      const source = edge.source();
      const target = edge.target();

      if (source.hasClass('filtered') || target.hasClass('filtered')) {
        edge.addClass('filtered');
      } else {
        edge.removeClass('filtered');
      }
    });
  }, []);

  // Filter by type
  const toggleTypeFilter = useCallback((type) => {
    const newFiltered = new Set(filteredTypes);

    if (newFiltered.has(type)) {
      newFiltered.delete(type);
    } else {
      newFiltered.add(type);
    }

    setFilteredTypes(newFiltered);

    if (!cyRef.current) return;

    const cy = cyRef.current;

    cy.nodes().forEach(node => {
      if (newFiltered.has(node.data('type'))) {
        node.addClass('filtered');
      } else {
        node.removeClass('filtered');
      }
    });

    // Update edges
    cy.edges().forEach(edge => {
      const source = edge.source();
      const target = edge.target();

      if (source.hasClass('filtered') || target.hasClass('filtered')) {
        edge.addClass('filtered');
      } else {
        edge.removeClass('filtered');
      }
    });
  }, [filteredTypes]);

  // Fit to view
  const fitToView = useCallback(() => {
    if (cyRef.current) {
      cyRef.current.fit(null, 50);
    }
  }, []);

  // Reset zoom
  const resetZoom = useCallback(() => {
    if (cyRef.current) {
      cyRef.current.zoom(1);
      cyRef.current.center();
    }
  }, []);

  // Export as image
  const exportImage = useCallback(() => {
    if (!cyRef.current) return;

    const png = cyRef.current.png({
      output: 'blob',
      bg: '#ffffff',
      full: true,
      scale: 2
    });

    const url = URL.createObjectURL(png);
    const link = document.createElement('a');
    link.href = url;
    link.download = `knowledge-graph-${Date.now()}.png`;
    link.click();
    URL.revokeObjectURL(url);
  }, []);

  if (loading && !cyRef.current) {
    return (
      <div className={`knowledge-graph-live knowledge-graph-live--loading ${className}`}>
        <div className="loading-spinner">
          <div className="spinner"></div>
          <p>Loading knowledge graph...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`knowledge-graph-live knowledge-graph-live--error ${className}`}>
        <div className="error-message">
          <h3>Error loading graph</h3>
          <p>{error}</p>
          <button onClick={loadGraphData} className="btn btn--primary">
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`knowledge-graph-live ${className}`}>
      <div className="graph-controls">
        <div className="control-group">
          <input
            type="text"
            placeholder="Search nodes..."
            value={searchQuery}
            onChange={(e) => handleSearch(e.target.value)}
            className="search-input"
          />

          <select
            value={currentLayout}
            onChange={(e) => changeLayout(e.target.value)}
            className="layout-select"
          >
            <option value="fcose">Force (Fast)</option>
            <option value="dagre">Hierarchical</option>
            <option value="cola">Cola</option>
            <option value="concentric">Concentric</option>
            <option value="circle">Circle</option>
          </select>
        </div>

        <div className="control-group">
          <div className="type-filters">
            {Object.keys(NODE_COLORS).filter(t => t !== 'default').map(type => (
              <button
                key={type}
                onClick={() => toggleTypeFilter(type)}
                className={`type-filter ${filteredTypes.has(type) ? 'type-filter--disabled' : ''}`}
                style={{ '--type-color': NODE_COLORS[type] }}
              >
                {type}
              </button>
            ))}
          </div>
        </div>

        <div className="control-group">
          <button onClick={fitToView} className="btn btn--icon" title="Fit to View">
            ⊡
          </button>
          <button onClick={resetZoom} className="btn btn--icon" title="Reset Zoom">
            ⊙
          </button>
          <button onClick={exportImage} className="btn btn--icon" title="Export Image">
            ⤓
          </button>
          <button onClick={loadGraphData} className="btn btn--icon" title="Refresh">
            ↻
          </button>

          {enableRealtime && (
            <div className={`connection-status ${isConnected ? 'connected' : 'disconnected'}`}>
              <span className="status-dot"></span>
              {isConnected ? 'Live' : 'Offline'}
            </div>
          )}
        </div>
      </div>

      <div
        ref={containerRef}
        className="graph-container"
        style={{ width, height }}
      />

      {selectedNode && (
        <div className="node-inspector">
          <div className="inspector-header">
            <h3>{selectedNode.label}</h3>
            <button onClick={() => setSelectedNode(null)} className="close-btn">×</button>
          </div>
          <div className="inspector-content">
            <div className="inspector-item">
              <span className="item-label">Type:</span>
              <span className="item-value">{selectedNode.type}</span>
            </div>
            <div className="inspector-item">
              <span className="item-label">ID:</span>
              <span className="item-value">{selectedNode.id}</span>
            </div>
            {selectedNode.properties && Object.entries(selectedNode.properties).map(([key, value]) => (
              <div key={key} className="inspector-item">
                <span className="item-label">{key}:</span>
                <span className="item-value">{String(value).slice(0, 100)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="graph-stats">
        <div className="stat">
          <span className="stat-value">{stats.nodes}</span>
          <span className="stat-label">Nodes</span>
        </div>
        <div className="stat">
          <span className="stat-value">{stats.edges}</span>
          <span className="stat-label">Edges</span>
        </div>
        <div className="stat">
          <span className="stat-value">{loading ? '...' : '⚡'}</span>
          <span className="stat-label">Status</span>
        </div>
      </div>

      <style jsx>{`
        .knowledge-graph-live {
          display: flex;
          flex-direction: column;
          background: white;
          border-radius: 12px;
          box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
          overflow: hidden;
        }

        .knowledge-graph-live--loading,
        .knowledge-graph-live--error {
          height: 400px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .loading-spinner,
        .error-message {
          text-align: center;
        }

        .spinner {
          width: 40px;
          height: 40px;
          border: 4px solid #f3f4f6;
          border-left: 4px solid #3b82f6;
          border-radius: 50%;
          animation: spin 1s linear infinite;
          margin: 0 auto 16px;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        .graph-controls {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 16px;
          background: #f9fafb;
          border-bottom: 1px solid #e5e7eb;
          flex-wrap: wrap;
          gap: 12px;
        }

        .control-group {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .search-input,
        .layout-select {
          padding: 8px 12px;
          border: 1px solid #d1d5db;
          border-radius: 6px;
          font-size: 14px;
        }

        .search-input {
          width: 200px;
        }

        .layout-select {
          background: white;
        }

        .type-filters {
          display: flex;
          gap: 6px;
        }

        .type-filter {
          padding: 6px 12px;
          border: 2px solid var(--type-color);
          background: var(--type-color);
          color: white;
          border-radius: 16px;
          font-size: 12px;
          cursor: pointer;
          transition: all 0.2s;
        }

        .type-filter--disabled {
          background: transparent;
          color: var(--type-color);
          opacity: 0.5;
        }

        .btn {
          padding: 8px 12px;
          border: none;
          border-radius: 6px;
          background: #f3f4f6;
          color: #374151;
          cursor: pointer;
          transition: all 0.2s;
          font-size: 14px;
        }

        .btn:hover {
          background: #e5e7eb;
        }

        .btn--icon {
          font-size: 18px;
          padding: 6px 10px;
        }

        .btn--primary {
          background: #3b82f6;
          color: white;
        }

        .btn--primary:hover {
          background: #2563eb;
        }

        .connection-status {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 6px 12px;
          border-radius: 16px;
          font-size: 12px;
          font-weight: 500;
        }

        .connection-status.connected {
          background: #d1fae5;
          color: #065f46;
        }

        .connection-status.disconnected {
          background: #fee2e2;
          color: #991b1b;
        }

        .status-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          animation: pulse 2s infinite;
        }

        .connection-status.connected .status-dot {
          background: #10b981;
        }

        .connection-status.disconnected .status-dot {
          background: #ef4444;
        }

        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }

        .graph-container {
          flex: 1;
          position: relative;
          background: #fefefe;
        }

        .node-inspector {
          position: absolute;
          top: 16px;
          right: 16px;
          width: 300px;
          max-height: 500px;
          background: white;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          box-shadow: 0 10px 25px rgba(0, 0, 0, 0.15);
          overflow: hidden;
          z-index: 1000;
        }

        .inspector-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 16px;
          background: #f9fafb;
          border-bottom: 1px solid #e5e7eb;
        }

        .inspector-header h3 {
          margin: 0;
          font-size: 16px;
          font-weight: 600;
        }

        .close-btn {
          background: none;
          border: none;
          font-size: 24px;
          cursor: pointer;
          color: #6b7280;
          padding: 0;
          width: 24px;
          height: 24px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .inspector-content {
          padding: 16px;
          max-height: 400px;
          overflow-y: auto;
        }

        .inspector-item {
          display: flex;
          justify-content: space-between;
          padding: 8px 0;
          border-bottom: 1px solid #f3f4f6;
        }

        .inspector-item:last-child {
          border-bottom: none;
        }

        .item-label {
          font-weight: 500;
          color: #6b7280;
          font-size: 13px;
        }

        .item-value {
          color: #111827;
          font-size: 13px;
          text-align: right;
          max-width: 180px;
          word-break: break-word;
        }

        .graph-stats {
          display: flex;
          justify-content: space-around;
          padding: 12px;
          background: #f9fafb;
          border-top: 1px solid #e5e7eb;
        }

        .stat {
          text-align: center;
        }

        .stat-value {
          display: block;
          font-size: 18px;
          font-weight: 600;
          color: #111827;
        }

        .stat-label {
          font-size: 11px;
          color: #6b7280;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }
      `}</style>
    </div>
  );
};

export default KnowledgeGraphLive;