/**
 * Knowledge Graph Explorer Components
 *
 * Interactive graph visualization system for exploring the Synapse knowledge graph.
 * Built with Vue 3, TypeScript, vis-network, and Pinia for state management.
 *
 * @module KnowledgeGraph
 */

// Main container
export { default as KnowledgeGraphExplorer } from './KnowledgeGraphExplorer.vue'

// Core visualization
export { default as GraphVisualization } from './GraphVisualization.vue'

// UI components
export { default as GraphControls } from './GraphControls.vue'
export { default as NodeDetails } from './NodeDetails.vue'
export { default as QueryBuilder } from './QueryBuilder.vue'

// Store
export { useKnowledgeGraphStore } from '../../stores/knowledgeGraph'

// Types
export type {
  GraphNode,
  GraphEdge,
  GraphData,
  KnowledgeGraphFilters,
  GraphLayout,
  QueryOptions
} from '../../stores/knowledgeGraph'
