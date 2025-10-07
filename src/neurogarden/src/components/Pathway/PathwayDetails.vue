<template>
  <div
    class="pathway-details h-full overflow-y-auto"
    role="region"
    aria-label="Selected item details"
  >
    <!-- No Selection State -->
    <div
      v-if="!selectedNode && !selectedEdge"
      class="flex flex-col items-center justify-center h-full p-8 text-center"
      role="status"
    >
      <svg
        class="w-16 h-16 text-gray-300 mb-4"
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
      <p class="text-gray-600">Select a node or pathway to view details</p>
      <p class="text-sm text-gray-500 mt-2">Click on any element in the graph</p>
    </div>

    <!-- Node Details -->
    <div v-else-if="selectedNode" class="p-4 space-y-6">
      <header class="flex items-start justify-between">
        <div class="flex-1">
          <div class="flex items-center gap-2 mb-2">
            <h3 class="text-lg font-semibold text-gray-900" id="node-details-title">
              {{ selectedNode.label }}
            </h3>
            <span
              v-if="selectedNode.category"
              class="px-2 py-0.5 text-xs bg-primary-100 text-primary-700 rounded"
              :aria-label="`Category: ${selectedNode.category}`"
            >
              {{ selectedNode.category }}
            </span>
          </div>
          <p class="text-sm text-gray-600">Concept</p>
        </div>
        <button
          @click="handleClose"
          @keydown.enter="handleClose"
          @keydown.space.prevent="handleClose"
          class="p-1 hover:bg-gray-100 rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
          aria-label="Close details"
          type="button"
        >
          <svg
            class="w-5 h-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      </header>

      <!-- Node Properties -->
      <section aria-labelledby="node-props-heading">
        <h4 id="node-props-heading" class="text-sm font-medium text-gray-700 mb-3">Properties</h4>
        <dl class="space-y-2">
          <div class="flex justify-between items-center">
            <dt class="text-sm text-gray-600">ID:</dt>
            <dd class="text-sm font-mono text-gray-900 truncate ml-2" :title="selectedNode.id">
              {{ selectedNode.id.substring(0, 8) }}...
            </dd>
          </div>

          <div v-if="selectedNode.confidence" class="flex justify-between items-center">
            <dt class="text-sm text-gray-600">Confidence:</dt>
            <dd class="text-sm text-gray-900">
              {{ (selectedNode.confidence * 100).toFixed(0) }}%
            </dd>
          </div>

          <div v-if="selectedNode.type" class="flex justify-between items-center">
            <dt class="text-sm text-gray-600">Type:</dt>
            <dd class="text-sm text-gray-900 capitalize">{{ selectedNode.type }}</dd>
          </div>
        </dl>
      </section>

      <!-- Attributes -->
      <section
        v-if="selectedNode.attributes && Object.keys(selectedNode.attributes).length > 0"
        aria-labelledby="node-attrs-heading"
        class="pt-4 border-t border-gray-200"
      >
        <h4 id="node-attrs-heading" class="text-sm font-medium text-gray-700 mb-3">Attributes</h4>
        <dl class="space-y-2">
          <div
            v-for="(value, key) in selectedNode.attributes"
            :key="key"
            class="flex justify-between items-start"
          >
            <dt class="text-sm text-gray-600 capitalize">{{ key }}:</dt>
            <dd class="text-sm text-gray-900 text-right ml-2 break-words">
              {{ formatAttributeValue(value) }}
            </dd>
          </div>
        </dl>
      </section>

      <!-- Connected Pathways -->
      <section aria-labelledby="connected-pathways-heading" class="pt-4 border-t border-gray-200">
        <h4 id="connected-pathways-heading" class="text-sm font-medium text-gray-700 mb-3">
          Connected Pathways
        </h4>
        <div v-if="connectedPathways.length > 0" class="space-y-2">
          <button
            v-for="pathway in connectedPathways"
            :key="pathway.id"
            @click="selectPathway(pathway)"
            @keydown.enter="selectPathway(pathway)"
            @keydown.space.prevent="selectPathway(pathway)"
            class="w-full text-left p-2 hover:bg-gray-50 rounded border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary-500"
            type="button"
          >
            <div class="flex items-center justify-between">
              <span class="text-sm font-medium text-gray-900 capitalize">
                {{ pathway.type }}
              </span>
              <span class="text-xs text-gray-500">{{ (pathway.strength * 100).toFixed(0) }}%</span>
            </div>
            <div class="text-xs text-gray-600 mt-1">
              {{ pathway.source === selectedNode.id ? 'To' : 'From' }}:
              {{ pathway.source === selectedNode.id ? pathway.target : pathway.source }}
            </div>
          </button>
        </div>
        <p v-else class="text-sm text-gray-500">No connected pathways</p>
      </section>

      <!-- Actions -->
      <section class="pt-4 border-t border-gray-200 space-y-2">
        <button
          @click="exploreNode"
          @keydown.enter="exploreNode"
          @keydown.space.prevent="exploreNode"
          class="w-full px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
          type="button"
        >
          Explore Connections
        </button>
        <button
          @click="copyNodeId"
          @keydown.enter="copyNodeId"
          @keydown.space.prevent="copyNodeId"
          class="w-full px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
          type="button"
        >
          Copy ID
        </button>
      </section>
    </div>

    <!-- Edge Details -->
    <div v-else-if="selectedEdge" class="p-4 space-y-6">
      <header class="flex items-start justify-between">
        <div class="flex-1">
          <h3 class="text-lg font-semibold text-gray-900 capitalize" id="edge-details-title">
            {{ selectedEdge.type }} Relationship
          </h3>
          <p class="text-sm text-gray-600">Pathway</p>
        </div>
        <button
          @click="handleClose"
          @keydown.enter="handleClose"
          @keydown.space.prevent="handleClose"
          class="p-1 hover:bg-gray-100 rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
          aria-label="Close details"
          type="button"
        >
          <svg
            class="w-5 h-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      </header>

      <!-- Edge Properties -->
      <section aria-labelledby="edge-props-heading">
        <h4 id="edge-props-heading" class="text-sm font-medium text-gray-700 mb-3">Properties</h4>
        <dl class="space-y-2">
          <div class="flex justify-between items-center">
            <dt class="text-sm text-gray-600">ID:</dt>
            <dd class="text-sm font-mono text-gray-900 truncate ml-2" :title="selectedEdge.id">
              {{ selectedEdge.id.substring(0, 8) }}...
            </dd>
          </div>

          <div class="flex justify-between items-center">
            <dt class="text-sm text-gray-600">Type:</dt>
            <dd class="text-sm text-gray-900 capitalize">{{ selectedEdge.pathway_type }}</dd>
          </div>

          <div class="flex justify-between items-center">
            <dt class="text-sm text-gray-600">Strength:</dt>
            <dd class="text-sm text-gray-900">
              <div class="flex items-center gap-2">
                <div class="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    class="h-full bg-primary-600 rounded-full"
                    :style="{ width: `${selectedEdge.strength * 100}%` }"
                    :aria-label="`Strength: ${(selectedEdge.strength * 100).toFixed(0)}%`"
                  ></div>
                </div>
                <span>{{ (selectedEdge.strength * 100).toFixed(0) }}%</span>
              </div>
            </dd>
          </div>
        </dl>
      </section>

      <!-- Connection Info -->
      <section aria-labelledby="connection-heading" class="pt-4 border-t border-gray-200">
        <h4 id="connection-heading" class="text-sm font-medium text-gray-700 mb-3">Connection</h4>
        <div class="space-y-3">
          <div>
            <div class="text-xs text-gray-600 mb-1">Source:</div>
            <button
              @click="selectSourceNode"
              @keydown.enter="selectSourceNode"
              @keydown.space.prevent="selectSourceNode"
              class="w-full text-left p-2 bg-gray-50 hover:bg-gray-100 rounded border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary-500"
              type="button"
            >
              <div class="text-sm font-medium text-gray-900 truncate">
                {{ selectedEdge.source }}
              </div>
            </button>
          </div>

          <div class="flex justify-center">
            <svg
              class="w-6 h-6 text-gray-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M19 14l-7 7m0 0l-7-7m7 7V3"
              />
            </svg>
          </div>

          <div>
            <div class="text-xs text-gray-600 mb-1">Target:</div>
            <button
              @click="selectTargetNode"
              @keydown.enter="selectTargetNode"
              @keydown.space.prevent="selectTargetNode"
              class="w-full text-left p-2 bg-gray-50 hover:bg-gray-100 rounded border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary-500"
              type="button"
            >
              <div class="text-sm font-medium text-gray-900 truncate">
                {{ selectedEdge.target }}
              </div>
            </button>
          </div>
        </div>
      </section>

      <!-- Metadata -->
      <section
        v-if="selectedEdge.metadata && Object.keys(selectedEdge.metadata).length > 0"
        aria-labelledby="edge-metadata-heading"
        class="pt-4 border-t border-gray-200"
      >
        <h4 id="edge-metadata-heading" class="text-sm font-medium text-gray-700 mb-3">Metadata</h4>
        <dl class="space-y-2">
          <div
            v-for="(value, key) in selectedEdge.metadata"
            :key="key"
            class="flex justify-between items-start"
          >
            <dt class="text-sm text-gray-600 capitalize">{{ key }}:</dt>
            <dd class="text-sm text-gray-900 text-right ml-2 break-words">
              {{ formatAttributeValue(value) }}
            </dd>
          </div>
        </dl>
      </section>

      <!-- Actions -->
      <section class="pt-4 border-t border-gray-200 space-y-2">
        <button
          @click="copyPathwayId"
          @keydown.enter="copyPathwayId"
          @keydown.space.prevent="copyPathwayId"
          class="w-full px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
          type="button"
        >
          Copy ID
        </button>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { usePathwayStore } from '../../stores/pathway'
import type { GraphNode, GraphEdge } from '../../stores/pathway'

const props = defineProps<{
  selectedNode: GraphNode | null
  selectedEdge: GraphEdge | null
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

const pathwayStore = usePathwayStore()

// Computed
const connectedPathways = computed(() => {
  if (!props.selectedNode) return []

  return pathwayStore.graphData.edges.filter(
    edge => edge.source === props.selectedNode!.id || edge.target === props.selectedNode!.id
  )
})

// Methods
function handleClose() {
  emit('close')
}

function selectPathway(pathway: GraphEdge) {
  pathwayStore.selectEdge(pathway)
}

function selectSourceNode() {
  if (!props.selectedEdge) return
  const node = pathwayStore.graphData.nodes.find(n => n.id === props.selectedEdge!.source)
  if (node) {
    pathwayStore.selectNode(node)
  }
}

function selectTargetNode() {
  if (!props.selectedEdge) return
  const node = pathwayStore.graphData.nodes.find(n => n.id === props.selectedEdge!.target)
  if (node) {
    pathwayStore.selectNode(node)
  }
}

function exploreNode() {
  if (!props.selectedNode) return
  // TODO: Implement node exploration (expand connections, filter view, etc.)
  console.log('Exploring node:', props.selectedNode.id)
}

function copyNodeId() {
  if (!props.selectedNode) return
  navigator.clipboard.writeText(props.selectedNode.id)
}

function copyPathwayId() {
  if (!props.selectedEdge) return
  navigator.clipboard.writeText(props.selectedEdge.id)
}

function formatAttributeValue(value: any): string {
  if (typeof value === 'object' && value !== null) {
    return JSON.stringify(value, null, 2)
  }
  return String(value)
}
</script>

<style scoped>
/* Scrollbar styling */
.overflow-y-auto::-webkit-scrollbar {
  width: 6px;
}

.overflow-y-auto::-webkit-scrollbar-track {
  background: #f3f4f6;
  border-radius: 3px;
}

.overflow-y-auto::-webkit-scrollbar-thumb {
  background: #d1d5db;
  border-radius: 3px;
}

.overflow-y-auto::-webkit-scrollbar-thumb:hover {
  background: #9ca3af;
}
</style>
