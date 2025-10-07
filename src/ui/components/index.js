/**
 * UI Components Index
 * Exports all main Synapse UI components
 */

export { default as NeuralPipeline } from './NeuralPipeline.jsx';
export { default as KnowledgeGraph } from './KnowledgeGraph.jsx';
export { default as DocumentDashboard } from './DocumentDashboard.jsx';
export { default as MemoryDecay } from './MemoryDecay.jsx';
export { default as ProcessingMonitor } from './ProcessingMonitor.jsx';

// Re-export with named exports for convenience
export {
  NeuralPipeline,
  KnowledgeGraph, 
  DocumentDashboard,
  MemoryDecay,
  ProcessingMonitor
} from './index.js';