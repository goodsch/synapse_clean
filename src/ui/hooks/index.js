/**
 * UI Hooks Index
 * Exports all custom React hooks for Synapse UI
 */

export { useNeuralProcessing } from './useNeuralProcessing.js';
export { useGraphData } from './useGraphData.js';
export { useDocuments } from './useDocuments.js';
export { useMemoryDecay } from './useMemoryDecay.js';
export { useProcessingStatus } from './useProcessingStatus.js';
export { useSystemHealth } from './useSystemHealth.js';
export { useWebSocket } from './useWebSocket.js';
export { useDebounce } from './useDebounce.js';

// Default export for convenience
export default {
  useNeuralProcessing,
  useGraphData,
  useDocuments,
  useMemoryDecay,
  useProcessingStatus,
  useSystemHealth,
  useWebSocket,
  useDebounce
};