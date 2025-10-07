/**
 * useProcessingStatus.js - Hook for monitoring processing status and metrics
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { neuralApiClient } from '../clients/neural-api';
import { mainApiClient } from '../clients/main-api';

export const useProcessingStatus = ({
  refreshInterval = 2000,
  includeMetrics = true
} = {}) => {
  const [processingTasks, setProcessingTasks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  
  const intervalRef = useRef(null);
  const abortControllerRef = useRef(null);
  
  // Fetch processing status
  const fetchStatus = useCallback(async () => {
    try {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      
      abortControllerRef.current = new AbortController();
      
      const response = await neuralApiClient.getProcessingStats();
      const tasks = response.tasks || [];
      
      setProcessingTasks(tasks);
      setLastUpdated(new Date());
      
      return tasks;
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error('Failed to fetch processing status:', err);
        setError(err.message || 'Failed to fetch status');
      }
      return null;
    }
  }, []);
  
  // Start polling
  const startPolling = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }
    
    intervalRef.current = setInterval(fetchStatus, refreshInterval);
  }, [fetchStatus, refreshInterval]);
  
  // Stop polling
  const stopPolling = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);
  
  // Initial fetch and start polling
  useEffect(() => {
    setLoading(true);
    fetchStatus().finally(() => setLoading(false));
    startPolling();
    
    return stopPolling;
  }, [fetchStatus, startPolling, stopPolling]);
  
  // Calculated values
  const activeTasks = React.useMemo(() => 
    processingTasks.filter(task => ['pending', 'running'].includes(task.status)),
    [processingTasks]
  );
  
  const queuedTasks = React.useMemo(() => 
    processingTasks.filter(task => task.status === 'pending'),
    [processingTasks]
  );
  
  const completedTasks = React.useMemo(() => 
    processingTasks.filter(task => task.status === 'completed'),
    [processingTasks]
  );
  
  const failedTasks = React.useMemo(() => 
    processingTasks.filter(task => task.status === 'failed'),
    [processingTasks]
  );
  
  const totalProcessed = React.useMemo(() => 
    completedTasks.length + failedTasks.length,
    [completedTasks.length, failedTasks.length]
  );
  
  const averageProcessingTime = React.useMemo(() => {
    const completedWithTime = completedTasks.filter(task => task.processing_time_ms);
    if (completedWithTime.length === 0) return 0;
    
    const totalTime = completedWithTime.reduce((sum, task) => sum + task.processing_time_ms, 0);
    return totalTime / completedWithTime.length;
  }, [completedTasks]);
  
  // Cleanup
  useEffect(() => {
    return () => {
      stopPolling();
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [stopPolling]);
  
  return {
    processingTasks,
    activeTasks,
    queuedTasks,
    completedTasks,
    failedTasks,
    totalProcessed,
    averageProcessingTime,
    loading,
    error,
    lastUpdated,
    startPolling,
    stopPolling
  };
};