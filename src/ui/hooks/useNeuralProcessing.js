/**
 * useNeuralProcessing.js - Hook for neural processing pipeline management
 * Manages processing state, stages, and coordination with backend APIs
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { neuralApiClient } from '../clients/neural-api';

const PROCESSING_STAGES = [
  'input', 'lexical', 'syntactic', 'semantic', 'entity',
  'concept', 'taxonomy', 'relation', 'pathway', 'strength',
  'decay', 'clustering', 'integration', 'optimization', 'output'
];

export const useNeuralProcessing = ({ 
  documentId = null,
  processingId = null,
  autoStart = false,
  onStageComplete = null,
  onComplete = null,
  onError = null
} = {}) => {
  const [processingStatus, setProcessingStatus] = useState('idle');
  const [currentStage, setCurrentStage] = useState(null);
  const [stageProgress, setStageProgress] = useState(0);
  const [metrics, setMetrics] = useState({});
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  
  const processingIdRef = useRef(processingId);
  const intervalRef = useRef(null);
  const abortControllerRef = useRef(null);
  
  // Update processing ID ref when prop changes
  useEffect(() => {
    processingIdRef.current = processingId;
  }, [processingId]);
  
  // Start processing
  const startProcessing = useCallback(async (text = null, mode = 'analyze') => {
    if (!documentId && !text) {
      setError('Document ID or text content required');
      return null;
    }
    
    try {
      setProcessingStatus('pending');
      setError(null);
      setCurrentStage(null);
      setStageProgress(0);
      setMetrics({});
      
      // Create abort controller for cancellation
      abortControllerRef.current = new AbortController();
      
      // Start processing request
      const request = {
        text: text || `document_${documentId}`,
        mode,
        document_id: documentId
      };
      
      const response = await neuralApiClient.processText(request);
      processingIdRef.current = response.request_id;
      
      setProcessingStatus('running');
      setCurrentStage(PROCESSING_STAGES[0]);
      
      // Start polling for status
      startStatusPolling();
      
      return response.request_id;
      
    } catch (err) {
      console.error('Failed to start processing:', err);
      setError(err.message || 'Failed to start processing');
      setProcessingStatus('failed');
      onError?.(err);
      return null;
    }
  }, [documentId, onError]);
  
  // Stop processing
  const stopProcessing = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    
    setProcessingStatus('cancelled');
    setCurrentStage(null);
    setStageProgress(0);
  }, []);
  
  // Status polling
  const startStatusPolling = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }
    
    intervalRef.current = setInterval(async () => {
      if (!processingIdRef.current) return;
      
      try {
        const status = await neuralApiClient.getProcessingStatus(processingIdRef.current);
        
        if (status.status === 'completed') {
          setProcessingStatus('completed');
          setCurrentStage(PROCESSING_STAGES[PROCESSING_STAGES.length - 1]);
          setStageProgress(100);
          setResult(status.result);
          setMetrics(status.metrics || {});
          
          // Clear polling
          clearInterval(intervalRef.current);
          intervalRef.current = null;
          
          onComplete?.(status.result);
          
        } else if (status.status === 'failed') {
          setProcessingStatus('failed');
          setError(status.error || 'Processing failed');
          
          clearInterval(intervalRef.current);
          intervalRef.current = null;
          
          onError?.(new Error(status.error));
          
        } else if (status.status === 'running') {
          const stageIndex = Math.floor(status.progress / 100 * PROCESSING_STAGES.length);
          const stage = PROCESSING_STAGES[Math.min(stageIndex, PROCESSING_STAGES.length - 1)];
          const stageProgress = (status.progress % (100 / PROCESSING_STAGES.length)) * PROCESSING_STAGES.length;
          
          if (stage !== currentStage) {
            onStageComplete?.(currentStage, status.metrics);
          }
          
          setCurrentStage(stage);
          setStageProgress(stageProgress);
          setMetrics(status.metrics || {});
        }
        
      } catch (err) {
        console.error('Status polling error:', err);
        // Continue polling unless it's an abort
        if (err.name !== 'AbortError') {
          // Reduce polling frequency on errors
          setTimeout(() => {}, 2000);
        }
      }
    }, 1000); // Poll every second
  }, [currentStage, onStageComplete, onComplete, onError]);
  
  // Get processing result
  const getResult = useCallback(async (requestId = processingIdRef.current) => {
    if (!requestId) return null;
    
    try {
      const result = await neuralApiClient.getProcessingResult(requestId);
      setResult(result);
      return result;
    } catch (err) {
      console.error('Failed to get result:', err);
      setError(err.message);
      return null;
    }
  }, []);
  
  // Auto-start processing if enabled
  useEffect(() => {
    if (autoStart && documentId && processingStatus === 'idle') {
      startProcessing();
    }
  }, [autoStart, documentId, processingStatus, startProcessing]);
  
  // Cleanup on unmount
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
  
  // Calculate overall progress
  const overallProgress = React.useMemo(() => {
    if (!currentStage) return 0;
    
    const stageIndex = PROCESSING_STAGES.indexOf(currentStage);
    if (stageIndex === -1) return 0;
    
    const stageWeight = 100 / PROCESSING_STAGES.length;
    const completedStages = stageIndex * stageWeight;
    const currentStageProgress = (stageProgress / 100) * stageWeight;
    
    return Math.min(completedStages + currentStageProgress, 100);
  }, [currentStage, stageProgress]);
  
  return {
    // Status
    processingStatus,
    currentStage,
    stageProgress,
    overallProgress,
    
    // Data
    metrics,
    result,
    error,
    
    // Actions
    startProcessing,
    stopProcessing,
    getResult,
    
    // Utils
    isProcessing: processingStatus === 'running',
    isCompleted: processingStatus === 'completed',
    isFailed: processingStatus === 'failed',
    canStart: processingStatus === 'idle' || processingStatus === 'completed' || processingStatus === 'failed'
  };
};