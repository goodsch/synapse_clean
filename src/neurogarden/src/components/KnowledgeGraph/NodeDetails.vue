<template>
  <div class="node-details h-full flex flex-col">
    <!-- Empty State -->
    <div
      v-if="!selectedNode && !selectedEdge"
      class="flex-1 flex items-center justify-center p-8 text-center"
    >
      <div>
        <svg
          class="w-16 h-16 mx-auto text-gray-400 mb-4"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
            d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
        <p class="text-gray-600">Select a node or edge to view details</p>
      </div>
    </div>

    <!-- Node Details -->
    <div v-else-if="selectedNode" class="flex-1 overflow-y-auto">
      <!-- Header -->
      <div class="sticky top-0 bg-white border-b border-gray-200 p-4 z-10">
        <div class="flex items-start justify-between">
          <div class="flex-1">
            <h3 class="text-lg font-semibold text-gray-900 mb-1">
              {{ selectedNode.label }}
            </h3>
            <span
              class="inline-block px-2 py-1 text-xs font-medium rounded"
              :style="{
                backgroundColor: getNodeTypeColor(selectedNode.type),
                color: '#ffffff'
              }"
            >
              {{ selectedNode.type }}
            </span>
          </div>

          <button
            @click="$emit('close')"
            class="p-1 text-gray-400 hover:text-gray-600 focus:outline-none focus:ring-2 focus:ring-primary-500 rounded"
            aria-label="Close details"
            type="button"
          >
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>

      <!-- Content -->
      <div class="p-4 space-y-6">
        <!-- Properties -->
        <section>
          <h4 class="text-sm font-medium text-gray-700 mb-2">Properties</h4>
          <dl class="space-y-2">
            <div
              v-for="[key, value] in Object.entries(selectedNode.properties)"
              :key="key"
              class="flex justify-between text-sm"
            >
              <dt class="text-gray-600 capitalize">{{ formatPropertyKey(key) }}:</dt>
              <dd class="text-gray-900 font-medium text-right ml-2">
                {{ formatPropertyValue(value) }}
              </dd>
            </div>
          </dl>
        </section>

        <!-- Connections -->
        <section>
          <div class="flex items-center justify-between mb-2">
            <h4 class="text-sm font-medium text-gray-700">
              Connections ({{ neighbors.nodes.length }})
            </h4>
            <button
              @click="$emit('expand', selectedNode.id)"
              class="text-xs text-primary-600 hover:text-primary-700 focus:outline-none focus:underline"
              type="button"
            >
              Expand
            </button>
          </div>

          <div class="space-y-2 max-h-64 overflow-y-auto">
            <button
              v-for="neighbor in neighbors.nodes"
              :key="neighbor.id"
              @click="$emit('node-select', neighbor)"
              class="w-full flex items-start gap-3 p-3 bg-gray-50 hover:bg-gray-100 rounded text-left focus:outline-none focus:ring-2 focus:ring-primary-500"
              type="button"
            >
              <div
                class="w-3 h-3 rounded-full mt-1 flex-shrink-0"
                :style="{ backgroundColor: getNodeTypeColor(neighbor.type) }"
                :aria-label="`${neighbor.type} node`"
              ></div>
              <div class="flex-1 min-w-0">
                <p class="text-sm font-medium text-gray-900 truncate">
                  {{ neighbor.label }}
                </p>
                <p class="text-xs text-gray-600 truncate">
                  {{ getEdgeToNeighbor(neighbor.id) }}
                </p>
              </div>
            </button>
          </div>
        </section>

        <!-- Actions -->
        <section>
          <h4 class="text-sm font-medium text-gray-700 mb-2">Actions</h4>
          <div class="space-y-2">
            <button
              @click="searchForNode"
              class="w-full px-4 py-2 text-sm bg-primary-600 text-white hover:bg-primary-700 rounded focus:outline-none focus:ring-2 focus:ring-primary-500 flex items-center justify-center gap-2"
              type="button"
              :aria-label="`Search for ${selectedNode.label}`"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              Search for this
            </button>
            <button
              @click="$emit('expand', selectedNode.id, 2)"
              class="w-full px-4 py-2 text-sm bg-gray-100 hover:bg-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
              type="button"
            >
              Expand 2 Levels
            </button>
            <button
              @click="focusOnNode"
              class="w-full px-4 py-2 text-sm bg-gray-100 hover:bg-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
              type="button"
            >
              Focus on Node
            </button>
          </div>
        </section>
      </div>
    </div>

    <!-- Edge Details -->
    <div v-else-if="selectedEdge" class="flex-1 overflow-y-auto">
      <!-- Header -->
      <div class="sticky top-0 bg-white border-b border-gray-200 p-4 z-10">
        <div class="flex items-start justify-between">
          <div class="flex-1">
            <h3 class="text-lg font-semibold text-gray-900 mb-1">
              {{ selectedEdge.type }}
            </h3>
            <p class="text-sm text-gray-600">
              Relationship
            </p>
          </div>

          <button
            @click="$emit('close')"
            class="p-1 text-gray-400 hover:text-gray-600 focus:outline-none focus:ring-2 focus:ring-primary-500 rounded"
            aria-label="Close details"
            type="button"
          >
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>

      <!-- Content -->
      <div class="p-4 space-y-6">
        <!-- Connected Nodes -->
        <section>
          <h4 class="text-sm font-medium text-gray-700 mb-2">Connected Nodes</h4>
          <div class="space-y-2">
            <button
              @click="selectNodeById(selectedEdge.from)"
              class="w-full flex items-center gap-3 p-3 bg-gray-50 hover:bg-gray-100 rounded text-left focus:outline-none focus:ring-2 focus:ring-primary-500"
              type="button"
            >
              <span class="text-xs text-gray-600">From:</span>
              <span class="text-sm font-medium text-gray-900">
                {{ getNodeLabel(selectedEdge.from) }}
              </span>
            </button>

            <div class="flex items-center justify-center text-gray-400">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 14l-7 7m0 0l-7-7m7 7V3" />
              </svg>
            </div>

            <button
              @click="selectNodeById(selectedEdge.to)"
              class="w-full flex items-center gap-3 p-3 bg-gray-50 hover:bg-gray-100 rounded text-left focus:outline-none focus:ring-2 focus:ring-primary-500"
              type="button"
            >
              <span class="text-xs text-gray-600">To:</span>
              <span class="text-sm font-medium text-gray-900">
                {{ getNodeLabel(selectedEdge.to) }}
              </span>
            </button>
          </div>
        </section>

        <!-- Properties -->
        <section>
          <h4 class="text-sm font-medium text-gray-700 mb-2">Properties</h4>
          <dl class="space-y-2">
            <div
              v-for="[key, value] in Object.entries(selectedEdge.properties)"
              :key="key"
              class="flex justify-between text-sm"
            >
              <dt class="text-gray-600 capitalize">{{ formatPropertyKey(key) }}:</dt>
              <dd class="text-gray-900 font-medium text-right ml-2">
                {{ formatPropertyValue(value) }}
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </div>

    <!-- Statistics Panel (always visible at bottom) -->
    <div class="border-t border-gray-200 p-4 bg-gray-50">
      <h4 class="text-sm font-medium text-gray-700 mb-2">Graph Statistics</h4>
      <dl class="space-y-1 text-xs">
        <div class="flex justify-between">
          <dt class="text-gray-600">Total Nodes:</dt>
          <dd class="text-gray-900 font-medium">{{ statistics.totalNodes }}</dd>
        </div>
        <div class="flex justify-between">
          <dt class="text-gray-600">Total Edges:</dt>
          <dd class="text-gray-900 font-medium">{{ statistics.totalEdges }}</dd>
        </div>
        <div class="flex justify-between">
          <dt class="text-gray-600">Graph Density:</dt>
          <dd class="text-gray-900 font-medium">{{ statistics.density }}</dd>
        </div>
      </dl>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useKnowledgeGraphStore } from '../../stores/knowledgeGraph'
import { useFeatureNavigation } from '../../composables/useFeatureNavigation'
import type { GraphNode, GraphEdge } from '../../stores/knowledgeGraph'

const props = defineProps<{
  selectedNode: GraphNode | null
  selectedEdge: GraphEdge | null
  neighbors: { nodes: GraphNode[]; edges: GraphEdge[] }
  statistics: any
}>()

const emit = defineEmits<{
  'close': []
  'node-select': [node: GraphNode]
  'expand': [nodeId: string, depth?: number]
}>()

const graphStore = useKnowledgeGraphStore()
const { searchForNode: navigateToSearch } = useFeatureNavigation()

const nodeColors: Record<string, string> = {
  concept: '#3b82f6',
  entity: '#10b981',
  topic: '#f59e0b',
  document: '#8b5cf6',
  author: '#ec4899',
  tag: '#6366f1'
}

function getNodeTypeColor(type: string): string {
  return nodeColors[type] || '#94a3b8'
}

function formatPropertyKey(key: string): string {
  return key
    .split('_')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

function formatPropertyValue(value: any): string {
  if (value === null || value === undefined) return 'N/A'
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (typeof value === 'number') return value.toLocaleString()
  if (value instanceof Date) return value.toLocaleDateString()
  if (typeof value === 'string' && value.match(/^\d{4}-\d{2}-\d{2}/)) {
    return new Date(value).toLocaleDateString()
  }
  return String(value)
}

function getNodeLabel(nodeId: string): string {
  const node = graphStore.graphData.nodes.find(n => n.id === nodeId)
  return node?.label || nodeId
}

function getEdgeToNeighbor(neighborId: string): string {
  if (!props.selectedNode) return ''

  const edge = props.neighbors.edges.find(
    e =>
      (e.from === props.selectedNode!.id && e.to === neighborId) ||
      (e.to === props.selectedNode!.id && e.from === neighborId)
  )

  if (!edge) return ''

  const direction = edge.from === props.selectedNode.id ? '→' : '←'
  return `${direction} ${edge.type}`
}

function selectNodeById(nodeId: string) {
  const node = graphStore.graphData.nodes.find(n => n.id === nodeId)
  if (node) {
    emit('node-select', node)
  }
}

function searchForNode() {
  if (!props.selectedNode) return

  navigateToSearch({
    nodeLabel: props.selectedNode.label,
    nodeId: props.selectedNode.id,
    nodeType: props.selectedNode.type
  })
}

function focusOnNode() {
  // This will be handled by the parent component
  // which has access to the network instance
}
</script>

<style scoped>
/* Scrollbar styling */
.overflow-y-auto::-webkit-scrollbar {
  width: 6px;
}

.overflow-y-auto::-webkit-scrollbar-track {
  background: #f1f5f9;
  border-radius: 3px;
}

.overflow-y-auto::-webkit-scrollbar-thumb {
  background: #cbd5e1;
  border-radius: 3px;
}

.overflow-y-auto::-webkit-scrollbar-thumb:hover {
  background: #94a3b8;
}
</style>
