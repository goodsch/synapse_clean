/**
 * useSystemHealth.js - Hook for system health monitoring
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { mainApiClient } from '../clients/main-api';

export const useSystemHealth = ({
  refreshInterval = 5000,
  enabled = true
} = {}) => {
  const [systemHealth, setSystemHealth] = useState(null);
  const [cpuUsage, setCpuUsage] = useState(0);
  const [memoryUsage, setMemoryUsage] = useState({ used: 0, total: 0, percentage: 0 });
  const [diskUsage, setDiskUsage] = useState({ used: 0, total: 0, percentage: 0 });
  const [networkStats, setNetworkStats] = useState({ bytesIn: 0, bytesOut: 0 });
  const [databaseStatus, setDatabaseStatus] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  
  const intervalRef = useRef(null);
  const abortControllerRef = useRef(null);
  
  // Fetch system health
  const fetchHealth = useCallback(async () => {
    if (!enabled) return;
    
    try {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      
      abortControllerRef.current = new AbortController();
      
      const response = await mainApiClient.getSystemInfo();
      
      setSystemHealth({
        status: response.status,
        uptime: response.uptime,
        version: response.version
      });
      
      setCpuUsage(response.cpu_usage || 0);
      setMemoryUsage(response.memory_usage || { used: 0, total: 0, percentage: 0 });
      setDiskUsage({ percentage: 0 }); // Would come from system info in real implementation
      setNetworkStats({ bytesIn: 0, bytesOut: 0 }); // Would come from system info
      setDatabaseStatus(response.database || {});
      
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error('Failed to fetch system health:', err);
        setError(err.message || 'Failed to fetch health data');
      }
    }
  }, [enabled]);
  
  // Start monitoring
  useEffect(() => {
    if (!enabled) return;
    
    setLoading(true);
    fetchHealth().finally(() => setLoading(false));
    
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }
    
    intervalRef.current = setInterval(fetchHealth, refreshInterval);
    
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [enabled, refreshInterval, fetchHealth]);
  
  // Cleanup
  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);
  
  return {
    systemHealth,
    cpuUsage,
    memoryUsage,
    diskUsage,
    networkStats,
    databaseStatus,
    loading,
    error
  };
};