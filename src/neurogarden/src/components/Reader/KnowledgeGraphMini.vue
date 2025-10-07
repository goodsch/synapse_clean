<template>
  <div class="knowledge-graph-mini">
    <div class="graph-header">
      <h3>Knowledge Graph</h3>
      <button class="expand-btn" @click="handleExpand" title="Expand to full view">
        <span>⛶</span>
      </button>
    </div>

    <div class="graph-content">
      <div v-if="!hasData" class="empty-state">
        <div class="icon">🕸️</div>
        <p>No connections yet</p>
        <p class="hint">Read more to build your knowledge graph</p>
      </div>

      <div v-else class="graph-container">
        <svg class="graph-svg" ref="graphSvg">
          <!-- Placeholder graph visualization -->
          <g class="nodes">
            <circle cx="100" cy="80" r="20" fill="#3b82f6" opacity="0.7" />
            <circle cx="150" cy="120" r="15" fill="#8b5cf6" opacity="0.7" />
            <circle cx="180" cy="80" r="18" fill="#10b981" opacity="0.7" />
            <circle cx="120" cy="150" r="12" fill="#f59e0b" opacity="0.7" />
          </g>
          <g class="links">
            <line x1="100" y1="80" x2="150" y2="120" stroke="#cbd5e1" stroke-width="2" />
            <line x1="100" y1="80" x2="180" y2="80" stroke="#cbd5e1" stroke-width="2" />
            <line x1="150" y1="120" x2="120" y2="150" stroke="#cbd5e1" stroke-width="2" />
          </g>
        </svg>

        <div class="graph-stats">
          <div class="stat">
            <span class="value">{{ nodeCount }}</span>
            <span class="label">Nodes</span>
          </div>
          <div class="stat">
            <span class="value">{{ edgeCount }}</span>
            <span class="label">Connections</span>
          </div>
        </div>
      </div>

      <div class="coming-soon">
        <div class="badge">Coming Soon</div>
        <p>Interactive knowledge graph with zoom, filtering, and relationship exploration</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'

/**
 * KnowledgeGraphMini Component
 *
 * Displays a miniature view of the knowledge graph showing connections
 * between concepts, entities, and documents. Provides quick access to
 * the full graph view.
 *
 * @component
 * @example
 * <KnowledgeGraphMini
 *   :nodes="graphNodes"
 *   :edges="graphEdges"
 *   @expand="showFullGraph"
 *   @node-click="handleNodeClick"
 * />
 */

/**
 * Component props
 */
const props = defineProps({
  /**
   * Array of graph nodes
   * @type {Array<{id: string, label: string, type: string}>}
   */
  nodes: {
    type: Array,
    default: () => []
  },

  /**
   * Array of graph edges/connections
   * @type {Array<{source: string, target: string, type: string}>}
   */
  edges: {
    type: Array,
    default: () => []
  },

  /**
   * Current document ID for context
   * @type {string}
   */
  documentId: {
    type: String,
    default: null
  },

  /**
   * Maximum number of nodes to display
   * @type {number}
   */
  maxNodes: {
    type: Number,
    default: 20
  }
})

/**
 * Component events
 */
const emit = defineEmits([
  /**
   * Emitted when user wants to expand to full graph view
   */
  'expand',

  /**
   * Emitted when a node is clicked
   * @param {object} node - The clicked node object
   */
  'node-click',

  /**
   * Emitted when an edge is clicked
   * @param {object} edge - The clicked edge object
   */
  'edge-click'
])

/**
 * SVG element reference
 */
const graphSvg = ref(null)

/**
 * Check if graph has data
 */
const hasData = computed(() => {
  return props.nodes.length > 0 || props.edges.length > 0
})

/**
 * Count of nodes in graph
 */
const nodeCount = computed(() => {
  return props.nodes.length || 24 // Placeholder
})

/**
 * Count of edges in graph
 */
const edgeCount = computed(() => {
  return props.edges.length || 18 // Placeholder
})

/**
 * Handle expand button click
 */
const handleExpand = () => {
  emit('expand')
}
</script>

<style scoped>
.knowledge-graph-mini {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: white;
  border-radius: 8px;
  overflow: hidden;
}

.graph-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem;
  border-bottom: 1px solid #e5e7eb;
}

.graph-header h3 {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 600;
  color: #111827;
}

.expand-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  background: #f3f4f6;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
  font-size: 1.25rem;
}

.expand-btn:hover {
  background: #e5e7eb;
  transform: scale(1.05);
}

.graph-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 1rem;
}

.empty-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
}

.empty-state .icon {
  font-size: 3rem;
  margin-bottom: 1rem;
  opacity: 0.5;
}

.empty-state p {
  margin: 0.5rem 0;
  color: #6b7280;
}

.empty-state .hint {
  font-size: 0.875rem;
  color: #9ca3af;
}

.graph-container {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.graph-svg {
  flex: 1;
  width: 100%;
  min-height: 200px;
  background: #f9fafb;
  border-radius: 8px;
  border: 1px solid #e5e7eb;
}

.graph-stats {
  display: flex;
  gap: 1rem;
  padding: 1rem;
  background: #f9fafb;
  border-radius: 6px;
}

.stat {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
}

.stat .value {
  font-size: 1.5rem;
  font-weight: 700;
  color: #111827;
}

.stat .label {
  font-size: 0.75rem;
  color: #6b7280;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.coming-soon {
  margin-top: 1rem;
  padding: 1rem;
  background: #dbeafe;
  border: 1px solid #3b82f6;
  border-radius: 6px;
  text-align: center;
}

.badge {
  display: inline-block;
  padding: 0.25rem 0.75rem;
  background: #3b82f6;
  color: white;
  border-radius: 12px;
  font-size: 0.75rem;
  font-weight: 600;
  margin-bottom: 0.5rem;
}

.coming-soon p {
  margin: 0;
  font-size: 0.875rem;
  color: #1e40af;
}
</style>
