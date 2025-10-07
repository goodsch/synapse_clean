/**
 * Neural Overlay Components - Main Export
 * Complete React component library for neural processing visualization in Readest
 */

// Core components
export { EntityHighlight } from './EntityHighlight/EntityHighlight';
export { ContextPanel } from './ContextPanel/ContextPanel';
export { NeuralOverlay } from './NeuralOverlay/NeuralOverlay';
export { PathwayVisualization } from './PathwayVisualization/PathwayVisualization';

// Sub-components
export { RelationshipLines } from './RelationshipLines/RelationshipLines';
export { DecayIndicator } from './DecayIndicator/DecayIndicator';

// Types
export type {
  NeuralEntity,
  Relationship,
  PathwayData,
  DecayStatus,
  ProcessedDocument,
  OverlayConfig,
  ContextPanelData,
  NeuralAnnotation
} from '../types/neural';