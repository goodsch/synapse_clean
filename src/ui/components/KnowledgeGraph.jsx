/**
 * KnowledgeGraph.jsx - Interactive D3-powered knowledge graph visualization
 * Displays entities, relationships, and neural pathways with real-time updates
 */

import React, { useRef, useEffect, useState, useCallback } from 'react';
import * as d3 from 'd3';
import { useGraphData } from '../hooks/useGraphData';
import { useWebSocket } from '../hooks/useWebSocket';
import { debounce, throttle } from '../utils/performance';

const NODE_TYPES = {
  entity: { color: '#3b82f6', size: 8, icon: '◉' },
  concept: { color: '#10b981', size: 6, icon: '◯' },
  document: { color: '#8b5cf6', size: 10, icon: '◈' },
  pathway: { color: '#f59e0b', size: 4, icon: '◊' }
};

const RELATIONSHIP_TYPES = {
  similar: { color: '#10b981', width: 2, dash: '0' },
  related: { color: '#6b7280', width: 1, dash: '2,2' },
  acts_on: { color: '#ef4444', width: 3, dash: '0' },
  modifies: { color: '#8b5cf6', width: 2, dash: '4,2' },
  contains: { color: '#f59e0b', width: 2, dash: '0' }
};

export const KnowledgeGraph = ({
  centerEntity = null,
  depth = 2,
  minStrength = 0.1,
  width = 800,
  height = 600,
  className = '',
  onNodeClick = null,
  onEdgeClick = null,
  enablePhysics = true,
  showLabels = true,
  highlightPath = null,
  realTimeUpdates = true
}) => {
  const svgRef = useRef(null);
  const containerRef = useRef(null);
  const simulationRef = useRef(null);
  
  const [selectedNode, setSelectedNode] = useState(null);
  const [hoveredNode, setHoveredNode] = useState(null);
  const [transform, setTransform] = useState(d3.zoomIdentity);
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredTypes, setFilteredTypes] = useState(new Set());
  const [layoutMode, setLayoutMode] = useState('force'); // force, circular, hierarchical
  
  const {
    nodes,
    edges,
    loading,
    error,
    refetch,
    updateFilters
  } = useGraphData({
    centerEntity,
    depth,
    minStrength,
    autoRefresh: realTimeUpdates
  });
  
  const { lastMessage } = useWebSocket({
    enabled: realTimeUpdates,
    topics: ['entity_update', 'relationship_change']
  });

  // Handle real-time updates
  useEffect(() => {
    if (lastMessage && realTimeUpdates) {
      const debouncedRefetch = debounce(refetch, 1000);
      debouncedRefetch();
    }
  }, [lastMessage, refetch, realTimeUpdates]);

  // Filter nodes and edges based on search and type filters
  const filteredData = React.useMemo(() => {
    let filteredNodes = nodes;
    let filteredEdges = edges;
    
    // Apply search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filteredNodes = nodes.filter(node => 
        node.label.toLowerCase().includes(query) ||
        node.type.toLowerCase().includes(query)
      );
      
      const nodeIds = new Set(filteredNodes.map(n => n.id));
      filteredEdges = edges.filter(edge => 
        nodeIds.has(edge.source.id || edge.source) && 
        nodeIds.has(edge.target.id || edge.target)
      );
    }
    
    // Apply type filter
    if (filteredTypes.size > 0) {
      filteredNodes = filteredNodes.filter(node => !filteredTypes.has(node.type));
      
      const nodeIds = new Set(filteredNodes.map(n => n.id));
      filteredEdges = filteredEdges.filter(edge => 
        nodeIds.has(edge.source.id || edge.source) && 
        nodeIds.has(edge.target.id || edge.target)
      );
    }
    
    return { nodes: filteredNodes, edges: filteredEdges };
  }, [nodes, edges, searchQuery, filteredTypes]);

  // D3 force simulation setup
  const setupSimulation = useCallback((nodes, edges) => {
    if (!enablePhysics) return null;
    
    const simulation = d3.forceSimulation(nodes)
      .force('link', d3.forceLink(edges).id(d => d.id).distance(d => 50 + d.strength * 100))
      .force('charge', d3.forceManyBody().strength(-300))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius(d => getNodeSize(d) + 5));
    
    // Apply different layouts
    if (layoutMode === 'circular') {
      const radius = Math.min(width, height) / 3;
      nodes.forEach((node, i) => {
        const angle = (i / nodes.length) * 2 * Math.PI;
        node.fx = width / 2 + radius * Math.cos(angle);
        node.fy = height / 2 + radius * Math.sin(angle);
      });
    } else if (layoutMode === 'hierarchical') {
      // Simple hierarchical layout by node type
      const typeGroups = d3.group(nodes, d => d.type);
      const typeOrder = ['document', 'entity', 'concept', 'pathway'];
      
      typeOrder.forEach((type, levelIndex) => {
        const typeNodes = typeGroups.get(type) || [];
        typeNodes.forEach((node, nodeIndex) => {
          node.fx = (width / typeOrder.length) * (levelIndex + 0.5);
          node.fy = (height / (typeNodes.length + 1)) * (nodeIndex + 1);
        });
      });
    } else {
      // Remove fixed positions for force layout
      nodes.forEach(node => {
        delete node.fx;
        delete node.fy;
      });
    }
    
    return simulation;
  }, [enablePhysics, width, height, layoutMode]);

  // Get node size based on type and properties
  const getNodeSize = useCallback((node) => {
    const baseSize = NODE_TYPES[node.type]?.size || 6;
    const scaleFactor = node.degree ? Math.sqrt(node.degree) : 1;
    return baseSize * scaleFactor;
  }, []);

  // Get edge style based on type
  const getEdgeStyle = useCallback((edge) => {
    const style = RELATIONSHIP_TYPES[edge.type] || RELATIONSHIP_TYPES.related;
    return {
      ...style,
      width: style.width * (edge.strength || 0.5),
      opacity: edge.strength || 0.5
    };
  }, []);

  // Main D3 rendering effect
  useEffect(() => {
    if (!svgRef.current || !filteredData.nodes.length) return;
    
    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();
    
    // Setup zoom behavior
    const zoom = d3.zoom()
      .scaleExtent([0.1, 4])
      .on('zoom', (event) => {
        setTransform(event.transform);
        container.attr('transform', event.transform);
      });
    
    svg.call(zoom);
    
    const container = svg.append('g');
    
    // Apply current transform
    container.attr('transform', transform);
    
    // Create simulation
    const simulation = setupSimulation(filteredData.nodes, filteredData.edges);
    simulationRef.current = simulation;
    
    // Create edges
    const links = container.selectAll('.edge')
      .data(filteredData.edges)
      .enter().append('line')
      .attr('class', 'edge')
      .style('stroke', d => getEdgeStyle(d).color)
      .style('stroke-width', d => getEdgeStyle(d).width)
      .style('stroke-dasharray', d => getEdgeStyle(d).dash)
      .style('opacity', d => getEdgeStyle(d).opacity)
      .on('click', (event, d) => {
        event.stopPropagation();
        onEdgeClick?.(d);
      });
    
    // Create nodes
    const nodeGroups = container.selectAll('.node')
      .data(filteredData.nodes)
      .enter().append('g')
      .attr('class', 'node')
      .style('cursor', 'pointer')
      .call(d3.drag()
        .on('start', (event, d) => {
          if (!event.active && simulation) simulation.alphaTarget(0.3).restart();
          d.fx = d.x;
          d.fy = d.y;
        })
        .on('drag', (event, d) => {
          d.fx = event.x;
          d.fy = event.y;
        })
        .on('end', (event, d) => {
          if (!event.active && simulation) simulation.alphaTarget(0);
          if (!event.defaultPrevented) {
            d.fx = null;
            d.fy = null;
          }
        })
      )
      .on('click', (event, d) => {
        event.stopPropagation();
        setSelectedNode(selectedNode?.id === d.id ? null : d);
        onNodeClick?.(d);
      })
      .on('mouseover', (event, d) => {
        setHoveredNode(d);
        // Highlight connected nodes and edges
        const connectedEdges = filteredData.edges.filter(
          edge => edge.source.id === d.id || edge.target.id === d.id
        );
        const connectedNodeIds = new Set(
          connectedEdges.flatMap(edge => [edge.source.id, edge.target.id])
        );
        
        nodeGroups
          .style('opacity', node => connectedNodeIds.has(node.id) || node.id === d.id ? 1 : 0.3);
        
        links
          .style('opacity', edge => 
            edge.source.id === d.id || edge.target.id === d.id ? 1 : 0.1
          );
      })
      .on('mouseout', () => {
        setHoveredNode(null);
        nodeGroups.style('opacity', 1);
        links.style('opacity', d => getEdgeStyle(d).opacity);
      });
    
    // Add node circles
    nodeGroups.append('circle')
      .attr('r', getNodeSize)
      .style('fill', d => NODE_TYPES[d.type]?.color || '#6b7280')
      .style('stroke', d => selectedNode?.id === d.id ? '#fff' : 'none')
      .style('stroke-width', 3);
    
    // Add node labels
    if (showLabels) {
      nodeGroups.append('text')
        .text(d => d.label)
        .style('font-size', '12px')
        .style('font-family', 'Inter, sans-serif')
        .style('fill', '#374151')
        .style('text-anchor', 'middle')
        .style('dominant-baseline', 'middle')
        .style('pointer-events', 'none')
        .attr('dy', d => getNodeSize(d) + 16);
    }
    
    // Add node icons for better visual distinction
    nodeGroups.append('text')
      .text(d => NODE_TYPES[d.type]?.icon || '●')
      .style('font-size', d => `${getNodeSize(d)}px`)
      .style('fill', 'white')
      .style('text-anchor', 'middle')
      .style('dominant-baseline', 'middle')
      .style('pointer-events', 'none');
    
    // Highlight path if specified
    if (highlightPath && highlightPath.length > 1) {
      const pathEdges = [];
      for (let i = 0; i < highlightPath.length - 1; i++) {
        const edge = filteredData.edges.find(
          e => (e.source.id === highlightPath[i] && e.target.id === highlightPath[i + 1]) ||
               (e.target.id === highlightPath[i] && e.source.id === highlightPath[i + 1])
        );
        if (edge) pathEdges.push(edge);
      }
      
      links
        .style('stroke', d => pathEdges.includes(d) ? '#ef4444' : getEdgeStyle(d).color)
        .style('stroke-width', d => pathEdges.includes(d) ? 4 : getEdgeStyle(d).width);
      
      nodeGroups.select('circle')
        .style('stroke', d => highlightPath.includes(d.id) ? '#ef4444' : 'none')
        .style('stroke-width', d => highlightPath.includes(d.id) ? 4 : 0);
    }
    
    // Simulation tick function
    if (simulation) {
      simulation.on('tick', () => {
        links
          .attr('x1', d => d.source.x)
          .attr('y1', d => d.source.y)
          .attr('x2', d => d.target.x)
          .attr('y2', d => d.target.y);
        
        nodeGroups
          .attr('transform', d => `translate(${d.x}, ${d.y})`);
      });
    }
    
    // Cleanup
    return () => {
      if (simulation) {
        simulation.stop();
      }
    };
  }, [filteredData, width, height, selectedNode, highlightPath, showLabels, setupSimulation, getNodeSize, getEdgeStyle, onNodeClick, onEdgeClick, transform]);

  // Handle layout mode changes
  const handleLayoutChange = (newMode) => {
    setLayoutMode(newMode);
    if (simulationRef.current) {
      simulationRef.current.alpha(1).restart();
    }
  };

  // Toggle node type visibility
  const toggleNodeType = (type) => {
    const newFiltered = new Set(filteredTypes);
    if (newFiltered.has(type)) {
      newFiltered.delete(type);
    } else {
      newFiltered.add(type);
    }
    setFilteredTypes(newFiltered);
  };

  if (loading) {
    return (
      <div className={`knowledge-graph knowledge-graph--loading ${className}`}>
        <div className="loading-indicator">
          <div className="spinner" />
          <p>Loading knowledge graph...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`knowledge-graph knowledge-graph--error ${className}`}>
        <div className="error-message">
          <h3>Error loading graph</h3>
          <p>{error}</p>
          <button onClick={refetch} className="btn btn--primary">
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`knowledge-graph ${className}`} ref={containerRef}>
      <div className="knowledge-graph__controls">
        <div className="control-group">
          <input
            type="text"
            placeholder="Search nodes..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="search-input"
          />
          
          <select 
            value={layoutMode} 
            onChange={(e) => handleLayoutChange(e.target.value)}
            className="layout-select"
          >
            <option value="force">Force Layout</option>
            <option value="circular">Circular Layout</option>
            <option value="hierarchical">Hierarchical Layout</option>
          </select>
        </div>
        
        <div className="control-group">
          <div className="type-filters">
            {Object.keys(NODE_TYPES).map(type => {
              const nodeType = NODE_TYPES[type];
              const count = nodes.filter(n => n.type === type).length;
              return (
                <button
                  key={type}
                  onClick={() => toggleNodeType(type)}
                  className={`type-filter ${filteredTypes.has(type) ? 'type-filter--disabled' : ''}`}
                  style={{ '--type-color': nodeType.color }}
                >
                  <span className="type-filter__icon">{nodeType.icon}</span>
                  <span className="type-filter__label">{type}</span>
                  <span className="type-filter__count">({count})</span>
                </button>
              );
            })}
          </div>
        </div>
        
        <div className="control-group">
          <button 
            onClick={() => setTransform(d3.zoomIdentity)} 
            className="btn btn--secondary"
          >
            Reset Zoom
          </button>
          <button 
            onClick={refetch} 
            className="btn btn--secondary"
            disabled={loading}
          >
            Refresh
          </button>
        </div>
      </div>
      
      <div className="knowledge-graph__container">
        <svg
          ref={svgRef}
          width={width}
          height={height}
          className="knowledge-graph__svg"
        />
        
        {selectedNode && (
          <div className="node-details">
            <div className="node-details__header">
              <h3>{selectedNode.label}</h3>
              <button 
                onClick={() => setSelectedNode(null)}
                className="node-details__close"
              >
                ×
              </button>
            </div>
            <div className="node-details__content">
              <div className="detail-item">
                <span className="detail-label">Type:</span>
                <span className="detail-value">{selectedNode.type}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Connections:</span>
                <span className="detail-value">{selectedNode.degree || 0}</span>
              </div>
              {selectedNode.properties && Object.entries(selectedNode.properties).map(([key, value]) => (
                <div key={key} className="detail-item">
                  <span className="detail-label">{key}:</span>
                  <span className="detail-value">{String(value).slice(0, 100)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
        
        {hoveredNode && (
          <div className="node-tooltip">
            <strong>{hoveredNode.label}</strong>
            <div>Type: {hoveredNode.type}</div>
            <div>Connections: {hoveredNode.degree || 0}</div>
          </div>
        )}
      </div>
      
      <div className="knowledge-graph__stats">
        <div className="stat">
          <span className="stat__value">{filteredData.nodes.length}</span>
          <span className="stat__label">Nodes</span>
        </div>
        <div className="stat">
          <span className="stat__value">{filteredData.edges.length}</span>
          <span className="stat__label">Edges</span>
        </div>
        <div className="stat">
          <span className="stat__value">{Math.round(filteredData.edges.reduce((sum, e) => sum + (e.strength || 0), 0) / filteredData.edges.length * 100) || 0}%</span>
          <span className="stat__label">Avg Strength</span>
        </div>
      </div>
      
      <style jsx>{`
        .knowledge-graph {
          display: flex;
          flex-direction: column;
          background: white;
          border-radius: 12px;
          box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
          overflow: hidden;
        }
        
        .knowledge-graph--loading,
        .knowledge-graph--error {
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
          border-left: 4px solid #3b82f6;
          border-radius: 50%;
          animation: spin 1s linear infinite;
          margin: 0 auto 16px;
        }
        
        .error-message {
          text-align: center;
          color: #ef4444;
        }
        
        .knowledge-graph__controls {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 16px;
          background: #f9fafb;
          border-bottom: 1px solid #e5e7eb;
          flex-wrap: wrap;
          gap: 16px;
        }
        
        .control-group {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        
        .search-input {
          padding: 8px 12px;
          border: 1px solid #d1d5db;
          border-radius: 6px;
          font-size: 14px;
          width: 200px;
        }
        
        .layout-select {
          padding: 8px 12px;
          border: 1px solid #d1d5db;
          border-radius: 6px;
          font-size: 14px;
          background: white;
        }
        
        .type-filters {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
        }
        
        .type-filter {
          display: flex;
          align-items: center;
          gap: 4px;
          padding: 6px 10px;
          border: 2px solid var(--type-color);
          background: var(--type-color);
          color: white;
          border-radius: 20px;
          font-size: 12px;
          cursor: pointer;
          transition: all 0.2s ease;
        }
        
        .type-filter--disabled {
          background: transparent;
          color: var(--type-color);
          opacity: 0.5;
        }
        
        .type-filter__count {
          font-weight: 500;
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
        
        .btn--primary {
          background: #3b82f6;
          color: white;
        }
        
        .btn--secondary {
          background: #f3f4f6;
          color: #374151;
        }
        
        .btn:hover {
          transform: translateY(-1px);
        }
        
        .btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }
        
        .knowledge-graph__container {
          position: relative;
          flex: 1;
        }
        
        .knowledge-graph__svg {
          width: 100%;
          height: 100%;
          background: #fefefe;
        }
        
        .node-details {
          position: absolute;
          top: 16px;
          right: 16px;
          width: 280px;
          background: white;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
          max-height: 400px;
          overflow-y: auto;
        }
        
        .node-details__header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 16px;
          border-bottom: 1px solid #e5e7eb;
        }
        
        .node-details__header h3 {
          margin: 0;
          font-size: 16px;
          color: #111827;
        }
        
        .node-details__close {
          background: none;
          border: none;
          font-size: 20px;
          cursor: pointer;
          color: #6b7280;
          padding: 4px;
        }
        
        .node-details__content {
          padding: 16px;
        }
        
        .detail-item {
          display: flex;
          justify-content: space-between;
          padding: 8px 0;
          border-bottom: 1px solid #f3f4f6;
        }
        
        .detail-item:last-child {
          border-bottom: none;
        }
        
        .detail-label {
          font-weight: 500;
          color: #6b7280;
          font-size: 14px;
        }
        
        .detail-value {
          color: #111827;
          font-size: 14px;
          text-align: right;
          max-width: 150px;
          word-break: break-word;
        }
        
        .node-tooltip {
          position: absolute;
          background: rgba(0, 0, 0, 0.8);
          color: white;
          padding: 8px 12px;
          border-radius: 6px;
          font-size: 12px;
          pointer-events: none;
          z-index: 1000;
          max-width: 200px;
        }
        
        .knowledge-graph__stats {
          display: flex;
          justify-content: space-around;
          padding: 16px;
          background: #f9fafb;
          border-top: 1px solid #e5e7eb;
        }
        
        .stat {
          text-align: center;
        }
        
        .stat__value {
          display: block;
          font-size: 20px;
          font-weight: 600;
          color: #111827;
        }
        
        .stat__label {
          font-size: 12px;
          color: #6b7280;
          text-transform: uppercase;
        }
        
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
        
        @media (max-width: 768px) {
          .knowledge-graph__controls {
            flex-direction: column;
            align-items: stretch;
          }
          
          .control-group {
            justify-content: center;
          }
          
          .search-input {
            width: 100%;
          }
          
          .type-filters {
            justify-content: center;
          }
          
          .node-details {
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            width: 90vw;
            max-width: 400px;
            max-height: 80vh;
            z-index: 1001;
          }
        }
      `}</style>
    </div>
  );
};

export default KnowledgeGraph;