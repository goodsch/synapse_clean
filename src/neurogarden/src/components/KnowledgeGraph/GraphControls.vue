<template>
  <div class="graph-controls p-4 space-y-6">
    <h3 class="text-lg font-semibold text-gray-900">Graph Controls</h3>

    <!-- Layout Section -->
    <section aria-labelledby="layout-heading">
      <h4 id="layout-heading" class="text-sm font-medium text-gray-700 mb-3">
        Layout
      </h4>

      <div class="space-y-2">
        <label class="flex items-center space-x-2 cursor-pointer">
          <input
            v-model="localLayout.type"
            type="radio"
            value="force"
            @change="emitLayoutChange"
            class="form-radio text-primary-600 focus:ring-primary-500"
          />
          <span class="text-sm text-gray-700">Force-Directed</span>
        </label>

        <label class="flex items-center space-x-2 cursor-pointer">
          <input
            v-model="localLayout.type"
            type="radio"
            value="hierarchical"
            @change="emitLayoutChange"
            class="form-radio text-primary-600 focus:ring-primary-500"
          />
          <span class="text-sm text-gray-700">Hierarchical</span>
        </label>

        <label class="flex items-center space-x-2 cursor-pointer">
          <input
            v-model="localLayout.type"
            type="radio"
            value="circular"
            @change="emitLayoutChange"
            class="form-radio text-primary-600 focus:ring-primary-500"
          />
          <span class="text-sm text-gray-700">Circular</span>
        </label>

        <label class="flex items-center space-x-2 cursor-pointer">
          <input
            v-model="localLayout.type"
            type="radio"
            value="spring"
            @change="emitLayoutChange"
            class="form-radio text-primary-600 focus:ring-primary-500"
          />
          <span class="text-sm text-gray-700">Spring</span>
        </label>
      </div>

      <!-- Hierarchical Direction -->
      <div v-if="localLayout.type === 'hierarchical'" class="mt-3">
        <label for="direction" class="block text-sm text-gray-700 mb-1">
          Direction
        </label>
        <select
          id="direction"
          v-model="localLayout.direction"
          @change="emitLayoutChange"
          class="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
        >
          <option value="UD">Top to Bottom</option>
          <option value="DU">Bottom to Top</option>
          <option value="LR">Left to Right</option>
          <option value="RL">Right to Left</option>
        </select>
      </div>

      <!-- Spacing Control -->
      <div class="mt-3">
        <label for="spacing" class="block text-sm text-gray-700 mb-1">
          Node Spacing: {{ localLayout.spacing }}
        </label>
        <input
          id="spacing"
          v-model.number="localLayout.spacing"
          type="range"
          min="50"
          max="300"
          step="10"
          @change="emitLayoutChange"
          class="w-full"
        />
      </div>
    </section>

    <!-- Filters Section -->
    <section aria-labelledby="filters-heading">
      <h4 id="filters-heading" class="text-sm font-medium text-gray-700 mb-3">
        Filters
      </h4>

      <!-- Node Types -->
      <div class="mb-4">
        <label class="block text-sm text-gray-700 mb-2">Node Types</label>
        <div class="space-y-2">
          <label
            v-for="type in availableNodeTypes"
            :key="type"
            class="flex items-center space-x-2 cursor-pointer"
          >
            <input
              v-model="localFilters.nodeTypes"
              type="checkbox"
              :value="type"
              @change="emitFilterChange"
              class="form-checkbox text-primary-600 focus:ring-primary-500"
            />
            <span class="text-sm text-gray-700 capitalize">{{ type }}</span>
          </label>
        </div>
      </div>

      <!-- Edge Types -->
      <div class="mb-4">
        <label class="block text-sm text-gray-700 mb-2">Edge Types</label>
        <div class="space-y-2 max-h-48 overflow-y-auto">
          <label
            v-for="type in availableEdgeTypes"
            :key="type"
            class="flex items-center space-x-2 cursor-pointer"
          >
            <input
              v-model="localFilters.edgeTypes"
              type="checkbox"
              :value="type"
              @change="emitFilterChange"
              class="form-checkbox text-primary-600 focus:ring-primary-500"
            />
            <span class="text-sm text-gray-700">{{ formatEdgeType(type) }}</span>
          </label>
        </div>
      </div>

      <!-- Minimum Strength -->
      <div class="mb-4">
        <label for="min-strength" class="block text-sm text-gray-700 mb-1">
          Minimum Edge Strength: {{ localFilters.minStrength.toFixed(2) }}
        </label>
        <input
          id="min-strength"
          v-model.number="localFilters.minStrength"
          type="range"
          min="0"
          max="1"
          step="0.05"
          @change="emitFilterChange"
          class="w-full"
        />
      </div>

      <!-- Search Query -->
      <div class="mb-4">
        <label for="search" class="block text-sm text-gray-700 mb-1">
          Search Nodes
        </label>
        <input
          id="search"
          v-model="localFilters.searchQuery"
          type="text"
          placeholder="Search by name or description..."
          @input="debouncedFilterChange"
          class="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
        />
      </div>

      <!-- Hide Isolated Nodes -->
      <label class="flex items-center space-x-2 cursor-pointer">
        <input
          v-model="localFilters.hideIsolated"
          type="checkbox"
          @change="emitFilterChange"
          class="form-checkbox text-primary-600 focus:ring-primary-500"
        />
        <span class="text-sm text-gray-700">Hide Isolated Nodes</span>
      </label>
    </section>

    <!-- Actions Section -->
    <section aria-labelledby="actions-heading">
      <h4 id="actions-heading" class="text-sm font-medium text-gray-700 mb-3">
        Actions
      </h4>

      <div class="space-y-2">
        <button
          @click="$emit('reset-view')"
          class="w-full px-4 py-2 text-sm bg-gray-100 hover:bg-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
          type="button"
        >
          Reset View & Filters
        </button>

        <div class="relative">
          <button
            @click="showExportMenu = !showExportMenu"
            class="w-full px-4 py-2 text-sm bg-primary-600 text-white hover:bg-primary-700 rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
            type="button"
          >
            Export Graph
          </button>

          <Transition name="fade">
            <div
              v-if="showExportMenu"
              class="absolute bottom-full mb-2 w-full bg-white border border-gray-300 rounded shadow-lg py-1"
              @click.stop
            >
              <button
                @click="handleExport('png')"
                class="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 focus:outline-none focus:bg-gray-100"
                type="button"
              >
                Export as PNG
              </button>
              <button
                @click="handleExport('svg')"
                class="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 focus:outline-none focus:bg-gray-100"
                type="button"
              >
                Export as SVG
              </button>
              <button
                @click="handleExport('json')"
                class="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 focus:outline-none focus:bg-gray-100"
                type="button"
              >
                Export as JSON
              </button>
            </div>
          </Transition>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onMounted } from 'vue'
import { useKnowledgeGraphStore } from '../../stores/knowledgeGraph'
import type { KnowledgeGraphFilters, GraphLayout } from '../../stores/knowledgeGraph'

const emit = defineEmits<{
  'filter-change': [filters: Partial<KnowledgeGraphFilters>]
  'layout-change': [layout: Partial<GraphLayout>]
  'reset-view': []
  'export': [format: 'png' | 'svg' | 'json']
}>()

const graphStore = useKnowledgeGraphStore()

const localFilters = ref<KnowledgeGraphFilters>({ ...graphStore.filters })
const localLayout = ref<GraphLayout>({ ...graphStore.layout })
const showExportMenu = ref(false)

const availableNodeTypes = ref<string[]>([])
const availableEdgeTypes = ref<string[]>([])

let debounceTimeout: ReturnType<typeof setTimeout> | null = null

function emitFilterChange() {
  emit('filter-change', localFilters.value)
}

function debouncedFilterChange() {
  if (debounceTimeout) {
    clearTimeout(debounceTimeout)
  }

  debounceTimeout = setTimeout(() => {
    emitFilterChange()
  }, 300)
}

function emitLayoutChange() {
  emit('layout-change', localLayout.value)
}

function formatEdgeType(type: string): string {
  return type
    .split('_')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

function handleExport(format: 'png' | 'svg' | 'json') {
  emit('export', format)
  showExportMenu.value = false
}

// Watch for store changes to sync local state
watch(
  () => graphStore.filters,
  (newFilters) => {
    localFilters.value = { ...newFilters }
  },
  { deep: true }
)

watch(
  () => graphStore.layout,
  (newLayout) => {
    localLayout.value = { ...newLayout }
  },
  { deep: true }
)

watch(
  () => graphStore.availableNodeTypes,
  (types) => {
    availableNodeTypes.value = types
  }
)

watch(
  () => graphStore.availableEdgeTypes,
  (types) => {
    availableEdgeTypes.value = types
  }
)

onMounted(() => {
  availableNodeTypes.value = graphStore.availableNodeTypes
  availableEdgeTypes.value = graphStore.availableEdgeTypes

  // Close export menu on outside click
  document.addEventListener('click', () => {
    showExportMenu.value = false
  })
})
</script>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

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
