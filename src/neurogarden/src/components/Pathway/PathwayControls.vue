<template>
  <div
    class="pathway-controls p-4 space-y-6"
    role="region"
    aria-label="Pathway visualization controls"
  >
    <h3 class="text-lg font-semibold text-gray-900">Controls</h3>

    <!-- Relationship Type Filter -->
    <section aria-labelledby="relationship-filter-heading">
      <h4 id="relationship-filter-heading" class="text-sm font-medium text-gray-700 mb-2">
        Relationship Types
      </h4>
      <div class="space-y-2 max-h-48 overflow-y-auto">
        <label
          v-for="type in availableRelationshipTypes"
          :key="type"
          class="flex items-center gap-2 cursor-pointer hover:bg-gray-50 p-1 rounded"
        >
          <input
            v-model="localFilters.relationshipTypes"
            type="checkbox"
            :value="type"
            @change="emitFilterChange"
            class="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
            :aria-label="`Filter by ${type} relationships`"
          />
          <span class="text-sm text-gray-700 capitalize">{{ type }}</span>
          <span class="ml-auto text-xs text-gray-500">
            {{ getRelationshipCount(type) }}
          </span>
        </label>
      </div>
    </section>

    <!-- Pathway Type Filter -->
    <section aria-labelledby="pathway-filter-heading">
      <h4 id="pathway-filter-heading" class="text-sm font-medium text-gray-700 mb-2">
        Pathway Types
      </h4>
      <div class="space-y-2">
        <label
          v-for="type in availablePathwayTypes"
          :key="type"
          class="flex items-center gap-2 cursor-pointer hover:bg-gray-50 p-1 rounded"
        >
          <input
            v-model="localFilters.pathwayTypes"
            type="checkbox"
            :value="type"
            @change="emitFilterChange"
            class="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
            :aria-label="`Filter by ${type} pathways`"
          />
          <span class="text-sm text-gray-700 capitalize">{{ type }}</span>
          <span class="ml-auto text-xs text-gray-500">
            {{ getPathwayTypeCount(type) }}
          </span>
        </label>
      </div>
    </section>

    <!-- Strength Filter -->
    <section aria-labelledby="strength-filter-heading">
      <h4 id="strength-filter-heading" class="text-sm font-medium text-gray-700 mb-2">
        Minimum Strength
      </h4>
      <div class="space-y-2">
        <input
          v-model.number="localFilters.minStrength"
          type="range"
          min="0"
          max="1"
          step="0.1"
          @input="emitFilterChange"
          class="w-full"
          aria-label="Minimum pathway strength"
          :aria-valuenow="localFilters.minStrength"
          aria-valuemin="0"
          aria-valuemax="1"
        />
        <div class="flex justify-between text-xs text-gray-600">
          <span>0.0</span>
          <span class="font-medium">{{ localFilters.minStrength.toFixed(1) }}</span>
          <span>1.0</span>
        </div>
      </div>
    </section>

    <!-- Category Filter -->
    <section v-if="availableCategories.length > 0" aria-labelledby="category-filter-heading">
      <h4 id="category-filter-heading" class="text-sm font-medium text-gray-700 mb-2">
        Categories
      </h4>
      <div class="space-y-2 max-h-48 overflow-y-auto">
        <label
          v-for="category in availableCategories"
          :key="category"
          class="flex items-center gap-2 cursor-pointer hover:bg-gray-50 p-1 rounded"
        >
          <input
            v-model="localFilters.categories"
            type="checkbox"
            :value="category"
            @change="emitFilterChange"
            class="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
            :aria-label="`Filter by ${category} category`"
          />
          <span class="text-sm text-gray-700">{{ category }}</span>
        </label>
      </div>
    </section>

    <!-- Statistics -->
    <section aria-labelledby="stats-heading" class="pt-4 border-t border-gray-200">
      <h4 id="stats-heading" class="text-sm font-medium text-gray-700 mb-3">Statistics</h4>
      <dl class="space-y-2 text-sm">
        <div class="flex justify-between">
          <dt class="text-gray-600">Total Concepts:</dt>
          <dd class="font-medium text-gray-900">{{ statistics.totalConcepts }}</dd>
        </div>
        <div class="flex justify-between">
          <dt class="text-gray-600">Total Pathways:</dt>
          <dd class="font-medium text-gray-900">{{ statistics.totalPathways }}</dd>
        </div>
        <div class="flex justify-between">
          <dt class="text-gray-600">Visible Nodes:</dt>
          <dd class="font-medium text-gray-900">{{ statistics.visibleNodes }}</dd>
        </div>
        <div class="flex justify-between">
          <dt class="text-gray-600">Visible Edges:</dt>
          <dd class="font-medium text-gray-900">{{ statistics.visibleEdges }}</dd>
        </div>
        <div class="flex justify-between">
          <dt class="text-gray-600">Avg Strength:</dt>
          <dd class="font-medium text-gray-900">
            {{ statistics.averageStrength.toFixed(2) }}
          </dd>
        </div>
      </dl>
    </section>

    <!-- Actions -->
    <section class="pt-4 border-t border-gray-200 space-y-2">
      <button
        @click="resetFilters"
        @keydown.enter="resetFilters"
        @keydown.space.prevent="resetFilters"
        class="w-full px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
        type="button"
      >
        Reset Filters
      </button>

      <button
        @click="resetView"
        @keydown.enter="resetView"
        @keydown.space.prevent="resetView"
        class="w-full px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
        type="button"
      >
        Reset View
      </button>

      <div class="relative">
        <button
          @click="showExportMenu = !showExportMenu"
          @keydown.enter="showExportMenu = !showExportMenu"
          @keydown.space.prevent="showExportMenu = !showExportMenu"
          class="w-full px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
          :aria-expanded="showExportMenu"
          type="button"
        >
          Export Graph
        </button>

        <Transition name="fade">
          <div
            v-if="showExportMenu"
            class="absolute bottom-full mb-2 w-full bg-white border border-gray-300 rounded shadow-lg"
            role="menu"
            aria-label="Export options"
          >
            <button
              v-for="format in exportFormats"
              :key="format.value"
              @click="handleExport(format.value)"
              @keydown.enter="handleExport(format.value)"
              @keydown.space.prevent="handleExport(format.value)"
              class="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500 first:rounded-t last:rounded-b"
              role="menuitem"
              type="button"
            >
              {{ format.label }}
            </button>
          </div>
        </Transition>
      </div>
    </section>

    <!-- Layout Options -->
    <section aria-labelledby="layout-heading" class="pt-4 border-t border-gray-200">
      <h4 id="layout-heading" class="text-sm font-medium text-gray-700 mb-2">Layout</h4>
      <div class="space-y-2">
        <label
          v-for="layout in layoutOptions"
          :key="layout.value"
          class="flex items-center gap-2 cursor-pointer hover:bg-gray-50 p-1 rounded"
        >
          <input
            v-model="selectedLayout"
            type="radio"
            :value="layout.value"
            @change="handleLayoutChange"
            class="border-gray-300 text-primary-600 focus:ring-primary-500"
            :aria-label="layout.label"
          />
          <span class="text-sm text-gray-700">{{ layout.label }}</span>
        </label>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { usePathwayStore } from '../../stores/pathway'
import type { PathwayFilters } from '../../stores/pathway'

const emit = defineEmits<{
  (e: 'filter-change', filters: Partial<PathwayFilters>): void
  (e: 'reset-view'): void
  (e: 'export', format: 'png' | 'svg' | 'json'): void
  (e: 'layout-change', layout: string): void
}>()

const pathwayStore = usePathwayStore()

// Local state
const localFilters = ref<PathwayFilters>({ ...pathwayStore.filters })
const showExportMenu = ref(false)
const selectedLayout = ref('force')

// Store computed
const availableRelationshipTypes = computed(() => pathwayStore.availableRelationshipTypes)
const availablePathwayTypes = computed(() => pathwayStore.availablePathwayTypes)
const availableCategories = computed(() => pathwayStore.availableCategories)
const statistics = computed(() => pathwayStore.statistics)

// Export formats
const exportFormats = [
  { label: 'Export as PNG', value: 'png' },
  { label: 'Export as SVG', value: 'svg' },
  { label: 'Export as JSON', value: 'json' }
]

// Layout options
const layoutOptions = [
  { label: 'Force Directed', value: 'force' },
  { label: 'Hierarchical', value: 'hierarchical' },
  { label: 'Circular', value: 'circular' },
  { label: 'Grid', value: 'grid' }
]

// Methods
function emitFilterChange() {
  emit('filter-change', localFilters.value)
}

function resetFilters() {
  localFilters.value = {
    relationshipTypes: [],
    pathwayTypes: [],
    minStrength: 0,
    categories: []
  }
  emitFilterChange()
}

function resetView() {
  emit('reset-view')
}

function handleExport(format: 'png' | 'svg' | 'json') {
  showExportMenu.value = false
  emit('export', format)
}

function handleLayoutChange() {
  emit('layout-change', selectedLayout.value)
}

function getRelationshipCount(type: string): number {
  return statistics.value.relationshipTypeDistribution[type] || 0
}

function getPathwayTypeCount(type: string): number {
  return statistics.value.pathwayTypeDistribution[type] || 0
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

/* Transition */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

/* Reduced motion support */
@media (prefers-reduced-motion: reduce) {
  .fade-enter-active,
  .fade-leave-active,
  [class*="transition"] {
    transition: none !important;
  }
}
</style>
