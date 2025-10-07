/**
 * Decay Visualization Store - Centralized state management for temporal decay data
 * Manages real-time updates, filtering, and aggregation of pathway decay information
 */

import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';

const DECAY_RATE = 0.01; // 1% per day
const CRITICAL_THRESHOLD = 0.3; // Below 30% strength is critical
const WARNING_THRESHOLD = 0.5; // Below 50% strength needs attention

export const useDecayStore = create(
  subscribeWithSelector((set, get) => ({
    // Core Data
    pathways: new Map(),
    decayStats: {
      totalPathways: 0,
      criticalCount: 0,
      warningCount: 0,
      avgDecayRate: 0,
      lastUpdate: null,
    },
    timeRange: {
      start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // 30 days ago
      end: new Date(),
    },
    
    // UI State
    selectedPathway: null,
    filter: 'all', // 'all', 'critical', 'warning', 'healthy'
    sortBy: 'strength', // 'strength', 'lastAccessed', 'decayRate', 'importance'
    sortOrder: 'desc',
    isLoading: false,
    alerts: [],
    
    // Real-time Connection
    wsConnection: null,
    isConnected: false,
    
    // Actions
    setPathways: (pathways) => {
      const pathwayMap = new Map();
      const now = new Date();
      
      pathways.forEach(pathway => {
        // Calculate current strength based on temporal decay
        const daysSinceLastAccess = (now - new Date(pathway.lastAccessed)) / (1000 * 60 * 60 * 24);
        const baseDecay = Math.exp(-DECAY_RATE * daysSinceLastAccess);
        
        // Apply semantic importance and confidence weighting
        const semanticWeight = pathway.semanticImportance || 1.0;
        const confidenceWeight = pathway.confidence || 1.0;
        const currentStrength = Math.min(1.0, pathway.baseStrength * baseDecay * semanticWeight * confidenceWeight);
        
        pathwayMap.set(pathway.id, {
          ...pathway,
          currentStrength,
          decayRate: DECAY_RATE * (2 - semanticWeight), // Higher importance = slower decay
          daysSinceAccess: daysSinceLastAccess,
          status: currentStrength < CRITICAL_THRESHOLD ? 'critical' : 
                  currentStrength < WARNING_THRESHOLD ? 'warning' : 'healthy',
          decayHistory: pathway.decayHistory || [],
        });
      });
      
      set({ pathways: pathwayMap });
      get().updateStats();
    },
    
    updateStats: () => {
      const pathways = Array.from(get().pathways.values());
      const criticalCount = pathways.filter(p => p.status === 'critical').length;
      const warningCount = pathways.filter(p => p.status === 'warning').length;
      const avgDecayRate = pathways.reduce((sum, p) => sum + p.decayRate, 0) / pathways.length || 0;
      
      set({
        decayStats: {
          totalPathways: pathways.length,
          criticalCount,
          warningCount,
          avgDecayRate,
          lastUpdate: new Date(),
        }
      });
      
      // Generate alerts for critical pathways
      const newAlerts = pathways
        .filter(p => p.status === 'critical' && !get().alerts.some(alert => alert.pathwayId === p.id))
        .map(p => ({
          id: `alert-${p.id}-${Date.now()}`,
          pathwayId: p.id,
          type: 'critical-decay',
          title: `Critical Decay: ${p.title || p.concept}`,
          message: `Pathway strength has dropped to ${(p.currentStrength * 100).toFixed(1)}%`,
          timestamp: new Date(),
          actions: ['strengthen', 'preserve', 'archive'],
        }));
      
      if (newAlerts.length > 0) {
        set({ alerts: [...get().alerts, ...newAlerts] });
      }
    },
    
    getFilteredPathways: () => {
      const { pathways, filter, sortBy, sortOrder } = get();
      let filtered = Array.from(pathways.values());
      
      // Apply filter
      if (filter !== 'all') {
        filtered = filtered.filter(p => p.status === filter);
      }
      
      // Apply sorting
      filtered.sort((a, b) => {
        let aVal, bVal;
        switch (sortBy) {
          case 'strength':
            aVal = a.currentStrength;
            bVal = b.currentStrength;
            break;
          case 'lastAccessed':
            aVal = new Date(a.lastAccessed);
            bVal = new Date(b.lastAccessed);
            break;
          case 'decayRate':
            aVal = a.decayRate;
            bVal = b.decayRate;
            break;
          case 'importance':
            aVal = a.semanticImportance || 0;
            bVal = b.semanticImportance || 0;
            break;
          default:
            return 0;
        }
        
        if (sortOrder === 'asc') {
          return aVal > bVal ? 1 : -1;
        } else {
          return aVal < bVal ? 1 : -1;
        }
      });
      
      return filtered;
    },
    
    strengthenPathway: async (pathwayId, method = 'manual') => {
      const pathway = get().pathways.get(pathwayId);
      if (!pathway) return;
      
      try {
        const response = await fetch(`/api/decay/strengthen/${pathwayId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ method, timestamp: new Date() }),
        });
        
        if (response.ok) {
          const updated = await response.json();
          get().pathways.set(pathwayId, { ...pathway, ...updated });
          get().updateStats();
        }
      } catch (error) {
        console.error('Failed to strengthen pathway:', error);
      }
    },
    
    batchStrengthen: async (pathwayIds, method = 'bulk') => {
      try {
        set({ isLoading: true });
        const response = await fetch('/api/decay/strengthen/batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pathwayIds, method, timestamp: new Date() }),
        });
        
        if (response.ok) {
          const updated = await response.json();
          updated.forEach(pathway => {
            get().pathways.set(pathway.id, pathway);
          });
          get().updateStats();
        }
      } catch (error) {
        console.error('Failed to batch strengthen:', error);
      } finally {
        set({ isLoading: false });
      }
    },
    
    setTimeRange: (start, end) => {
      set({ timeRange: { start, end } });
      get().fetchDecayHistory();
    },
    
    fetchDecayHistory: async () => {
      const { timeRange, selectedPathway } = get();
      if (!selectedPathway) return;
      
      try {
        const response = await fetch(`/api/decay/history/${selectedPathway}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            start: timeRange.start.toISOString(),
            end: timeRange.end.toISOString(),
          }),
        });
        
        if (response.ok) {
          const history = await response.json();
          const pathway = get().pathways.get(selectedPathway);
          if (pathway) {
            get().pathways.set(selectedPathway, { ...pathway, decayHistory: history });
          }
        }
      } catch (error) {
        console.error('Failed to fetch decay history:', error);
      }
    },
    
    connectWebSocket: () => {
      const ws = new WebSocket(`ws://${window.location.host}/api/decay/ws`);
      
      ws.onopen = () => {
        set({ isConnected: true, wsConnection: ws });
        console.log('Decay WebSocket connected');
      };
      
      ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        switch (data.type) {
          case 'pathway-updated':
            const pathway = get().pathways.get(data.pathwayId);
            if (pathway) {
              get().pathways.set(data.pathwayId, { ...pathway, ...data.updates });
              get().updateStats();
            }
            break;
          case 'batch-update':
            data.pathways.forEach(p => get().pathways.set(p.id, p));
            get().updateStats();
            break;
          case 'decay-tick':
            // Periodic decay calculation update
            get().updateStats();
            break;
        }
      };
      
      ws.onclose = () => {
        set({ isConnected: false, wsConnection: null });
        // Attempt to reconnect after 5 seconds
        setTimeout(() => get().connectWebSocket(), 5000);
      };
      
      ws.onerror = (error) => {
        console.error('Decay WebSocket error:', error);
      };
    },
    
    disconnectWebSocket: () => {
      const { wsConnection } = get();
      if (wsConnection) {
        wsConnection.close();
        set({ wsConnection: null, isConnected: false });
      }
    },
    
    dismissAlert: (alertId) => {
      set({ alerts: get().alerts.filter(a => a.id !== alertId) });
    },
    
    setFilter: (filter) => set({ filter }),
    setSorting: (sortBy, sortOrder) => set({ sortBy, sortOrder }),
    setSelectedPathway: (pathwayId) => {
      set({ selectedPathway: pathwayId });
      if (pathwayId) {
        get().fetchDecayHistory();
      }
    },
  }))
);

// Initialize store with data fetch
useDecayStore.getState().connectWebSocket();