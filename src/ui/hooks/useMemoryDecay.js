/**
 * useMemoryDecay.js - Hook for memory decay analysis and management
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { neuralApiClient } from '../clients/neural-api';

export const useMemoryDecay = ({
  pathwayIds = null,
  timeRange = '7d',
  includePredictions = true,
  autoRefresh = false,
  refreshInterval = 10000
} = {}) => {
  const [decayData, setDecayData] = useState([]);
  const [predictions, setPredictions] = useState({});
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  
  const abortControllerRef = useRef(null);
  const refreshTimeoutRef = useRef(null);
  
  // Fetch decay data
  const fetchDecayData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      
      abortControllerRef.current = new AbortController();
      
      const params = {
        pathway_ids: pathwayIds,
        time_range: timeRange,
        include_predictions: includePredictions
      };
      
      const response = await neuralApiClient.getMemoryDecay(params);
      
      setDecayData(response.decay_data || []);
      setPredictions(response.predictions || {});
      setAlerts(response.alerts || []);
      
      return response;
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error('Failed to fetch decay data:', err);
        setError(err.message || 'Failed to load decay data');
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, [pathwayIds, timeRange, includePredictions]);
  
  // Strengthen pathways
  const strengthenPathways = useCallback(async (pathwayIds, boostFactor = 1.5) => {
    try {
      const response = await neuralApiClient.strengthenPathways({
        pathway_ids: pathwayIds,
        boost_factor: boostFactor,
        reason: 'user_intervention'
      });
      
      // Refresh data after strengthening
      setTimeout(fetchDecayData, 1000);
      
      return response;
    } catch (err) {
      console.error('Failed to strengthen pathways:', err);
      throw err;
    }
  }, [fetchDecayData]);
  
  // Initial fetch
  useEffect(() => {
    fetchDecayData();
  }, [fetchDecayData]);
  
  // Auto-refresh setup
  useEffect(() => {
    if (!autoRefresh || !refreshInterval) return;
    
    const scheduleRefresh = () => {
      refreshTimeoutRef.current = setTimeout(() => {
        fetchDecayData().then(() => {
          scheduleRefresh();
        });
      }, refreshInterval);
    };
    
    scheduleRefresh();
    
    return () => {
      if (refreshTimeoutRef.current) {
        clearTimeout(refreshTimeoutRef.current);
      }
    };
  }, [autoRefresh, refreshInterval, fetchDecayData]);
  
  // Manual refetch
  const refetch = useCallback(() => {
    return fetchDecayData();
  }, [fetchDecayData]);
  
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
    decayData,
    predictions,
    alerts,
    loading,
    error,
    strengthenPathways,
    refetch
  };
};