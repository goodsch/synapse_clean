/**
 * useGraphData.js - Hook for knowledge graph data management
 * Handles graph data fetching, filtering, and real-time updates
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { mainApiClient } from '../clients/main-api';

export const useGraphData = ({
  centerEntity = null,
  depth = 2,
  minStrength = 0.1,
  types = [],
  limit = 1000,
  autoRefresh = false,
  refreshInterval = 30000
} = {}) => {
  const [nodes, setNodes] = useState([]);
  const [edges, setEdges] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  
  const abortControllerRef = useRef(null);
  const refreshTimeoutRef = useRef(null);
  const paramsRef = useRef({ centerEntity, depth, minStrength, types, limit });
  
  // Update params ref when props change
  useEffect(() => {
    paramsRef.current = { centerEntity, depth, minStrength, types, limit };
  }, [centerEntity, depth, minStrength, types, limit]);
  
  // Fetch graph data
  const fetchGraphData = useCallback(async (params = paramsRef.current, signal = null) => {
    try {
      setLoading(true);
      setError(null);
      
      // Cancel any existing request
      if (abortControllerRef.current && !signal) {
        abortControllerRef.current.abort();
      }
      
      // Create new abort controller if none provided
      if (!signal) {
        abortControllerRef.current = new AbortController();
        signal = abortControllerRef.current.signal;
      }
      
      const requestParams = {
        center_entity: params.centerEntity,
        depth: params.depth,
        min_strength: params.minStrength,
        types: params.types,
        limit: params.limit
      };
      
      const graphData = await mainApiClient.getGraphData(requestParams, { signal });
      
      // Process nodes - add additional properties for visualization
      const processedNodes = graphData.nodes.map(node => ({
        ...node,
        degree: graphData.edges.filter(edge => 
          edge.source === node.id || edge.target === node.id
        ).length,
        // Assign group based on type for coloring
        group: node.type || 'unknown',
        // Calculate size based on degree
        size: Math.max(4, Math.min(20, Math.sqrt(graphData.edges.filter(edge => 
          edge.source === node.id || edge.target === node.id
        ).length) * 2))
      }));
      
      // Process edges - ensure source/target are node objects for D3
      const processedEdges = graphData.edges.map(edge => {
        const sourceNode = processedNodes.find(n => n.id === edge.source);
        const targetNode = processedNodes.find(n => n.id === edge.target);
        
        return {
          ...edge,
          source: sourceNode || edge.source,
          target: targetNode || edge.target
        };
      }).filter(edge => edge.source && edge.target); // Filter out edges with missing nodes
      
      setNodes(processedNodes);
      setEdges(processedEdges);
      setLastUpdated(new Date());
      
      return { nodes: processedNodes, edges: processedEdges };
      
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error('Failed to fetch graph data:', err);
        setError(err.message || 'Failed to load graph data');
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, []);
  
  // Initial fetch
  useEffect(() => {
    fetchGraphData();
  }, [fetchGraphData]);
  
  // Refetch when parameters change
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      fetchGraphData();
    }, 100); // Debounce parameter changes
    
    return () => clearTimeout(timeoutId);
  }, [centerEntity, depth, minStrength, types, limit, fetchGraphData]);
  
  // Auto-refresh setup
  useEffect(() => {
    if (!autoRefresh || !refreshInterval) return;
    
    const scheduleRefresh = () => {
      refreshTimeoutRef.current = setTimeout(() => {
        fetchGraphData().then(() => {
          scheduleRefresh(); // Schedule next refresh
        });
      }, refreshInterval);
    };
    
    scheduleRefresh();
    
    return () => {
      if (refreshTimeoutRef.current) {
        clearTimeout(refreshTimeoutRef.current);
      }
    };
  }, [autoRefresh, refreshInterval, fetchGraphData]);
  
  // Manual refetch
  const refetch = useCallback(() => {
    return fetchGraphData();
  }, [fetchGraphData]);
  
  // Update filters
  const updateFilters = useCallback((newFilters) => {
    const updatedParams = { ...paramsRef.current, ...newFilters };
    paramsRef.current = updatedParams;
    return fetchGraphData(updatedParams);
  }, [fetchGraphData]);
  
  // Get subgraph around specific entities
  const getSubgraph = useCallback(async (entityIds, subgraphDepth = 2) => {
    try {
      setLoading(true);
      const subgraphData = await mainApiClient.getSubgraph(entityIds, subgraphDepth);
      
      // Process similar to main graph
      const processedNodes = subgraphData.nodes.map(node => ({
        ...node,
        degree: subgraphData.edges.filter(edge => 
          edge.source === node.id || edge.target === node.id
        ).length,
        group: node.type || 'unknown'
      }));
      
      const processedEdges = subgraphData.edges.map(edge => ({
        ...edge,
        source: processedNodes.find(n => n.id === edge.source) || edge.source,
        target: processedNodes.find(n => n.id === edge.target) || edge.target
      })).filter(edge => edge.source && edge.target);
      
      return { nodes: processedNodes, edges: processedEdges };
      
    } catch (err) {
      console.error('Failed to get subgraph:', err);
      setError(err.message || 'Failed to load subgraph');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);
  
  // Get shortest path between two entities
  const getShortestPath = useCallback(async (sourceId, targetId) => {
    try {
      const pathData = await mainApiClient.getShortestPath(sourceId, targetId);
      return pathData;
    } catch (err) {
      console.error('Failed to get shortest path:', err);
      return null;
    }
  }, []);
  
  // Get clustering data
  const getClusters = useCallback(async (algorithm = 'louvain') => {
    try {
      const clusterData = await mainApiClient.getClusters({ algorithm });
      return clusterData;
    } catch (err) {
      console.error('Failed to get clusters:', err);
      return null;
    }
  }, []);
  
  // Get centrality metrics
  const getCentralityMetrics = useCallback(async (entityId = null) => {
    try {
      const metrics = await mainApiClient.getCentralityMetrics(entityId);
      return metrics;
    } catch (err) {
      console.error('Failed to get centrality metrics:', err);
      return null;
    }
  }, []);
  
  // Filter nodes and edges locally
  const filterData = useCallback((nodeFilter, edgeFilter) => {
    let filteredNodes = nodes;
    let filteredEdges = edges;
    
    if (nodeFilter) {
      filteredNodes = nodes.filter(nodeFilter);
      const nodeIds = new Set(filteredNodes.map(n => n.id));
      filteredEdges = edges.filter(edge => 
        nodeIds.has(edge.source.id || edge.source) && 
        nodeIds.has(edge.target.id || edge.target)
      );
    }
    
    if (edgeFilter) {
      filteredEdges = filteredEdges.filter(edgeFilter);
    }
    
    return { nodes: filteredNodes, edges: filteredEdges };
  }, [nodes, edges]);
  
  // Get node neighbors
  const getNodeNeighbors = useCallback((nodeId) => {
    const neighborIds = new Set();
    const neighborEdges = [];
    
    edges.forEach(edge => {
      const sourceId = edge.source.id || edge.source;
      const targetId = edge.target.id || edge.target;
      
      if (sourceId === nodeId) {
        neighborIds.add(targetId);
        neighborEdges.push(edge);
      } else if (targetId === nodeId) {
        neighborIds.add(sourceId);
        neighborEdges.push(edge);
      }
    });
    
    const neighborNodes = nodes.filter(node => neighborIds.has(node.id));
    
    return { nodes: neighborNodes, edges: neighborEdges };
  }, [nodes, edges]);
  
  // Calculate graph statistics
  const graphStats = React.useMemo(() => {
    if (!nodes.length || !edges.length) {
      return {
        nodeCount: 0,
        edgeCount: 0,
        avgDegree: 0,
        density: 0,
        avgStrength: 0
      };
    }
    
    const nodeCount = nodes.length;
    const edgeCount = edges.length;
    const totalDegree = nodes.reduce((sum, node) => sum + (node.degree || 0), 0);
    const avgDegree = totalDegree / nodeCount;
    const maxPossibleEdges = (nodeCount * (nodeCount - 1)) / 2;
    const density = maxPossibleEdges > 0 ? edgeCount / maxPossibleEdges : 0;
    const avgStrength = edges.reduce((sum, edge) => sum + (edge.strength || edge.weight || 1), 0) / edgeCount;
    
    return {
      nodeCount,
      edgeCount,
      avgDegree: Math.round(avgDegree * 100) / 100,
      density: Math.round(density * 100) / 100,
      avgStrength: Math.round(avgStrength * 100) / 100
    };
  }, [nodes, edges]);
  
  // Cleanup
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      if (refreshTimeoutRef.current) {
        clearTimeout(refreshTimeoutRef.current);
      }
    };
  }, []);
  
  return {
    // Data
    nodes,
    edges,
    graphStats,
    lastUpdated,
    
    // State
    loading,
    error,
    
    // Actions
    refetch,
    updateFilters,
    getSubgraph,
    getShortestPath,
    getClusters,
    getCentralityMetrics,
    
    // Utils
    filterData,
    getNodeNeighbors,
    
    // Status
    isEmpty: nodes.length === 0,
    hasData: nodes.length > 0
  };
};