<template>
  <aside
    class="search-filters bg-white rounded-lg shadow-sm border border-gray-200 p-6"
    role="complementary"
    aria-label="Search filters"
  >
    <div class="filters-header flex items-center justify-between mb-6">
      <h2 class="text-lg font-semibold text-gray-900">Filters</h2>
      <button
        v-if="hasActiveFilters"
        @click="clearAllFilters"
        type="button"
        class="text-sm text-primary-600 hover:text-primary-700 font-medium transition-colors"
        aria-label="Clear all filters"
      >
        Clear all
      </button>
    </div>

    <div class="filters-content space-y-6">
      <!-- Document Type Filter -->
      <div class="filter-group">
        <h3 class="filter-label text-sm font-semibold text-gray-700 mb-3">
          Document Type
        </h3>
        <div class="space-y-2" role="group" aria-label="Document type filters">
          <label
            v-for="type in documentTypes"
            :key="type.value"
            class="filter-checkbox flex items-center cursor-pointer group"
          >
            <input
              v-model="localFilters.types"
              :value="type.value"
              type="checkbox"
              class="checkbox w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-2 focus:ring-primary-500 focus:ring-offset-2"
              :aria-label="`Filter by ${type.label}`"
            />
            <span class="ml-3 text-sm text-gray-700 group-hover:text-gray-900 transition-colors">
              {{ type.label }}
              <span v-if="type.count !== undefined" class="text-gray-500">({{ type.count }})</span>
            </span>
          </label>
        </div>
      </div>

      <!-- Date Range Filter -->
      <div class="filter-group">
        <h3 class="filter-label text-sm font-semibold text-gray-700 mb-3">
          Date Range
        </h3>
        <div class="space-y-3">
          <div>
            <label for="date-from" class="text-xs text-gray-600 mb-1 block">
              From
            </label>
            <input
              id="date-from"
              v-model="localFilters.dateRange.from"
              type="date"
              class="date-input w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              aria-label="Filter from date"
            />
          </div>
          <div>
            <label for="date-to" class="text-xs text-gray-600 mb-1 block">
              To
            </label>
            <input
              id="date-to"
              v-model="localFilters.dateRange.to"
              type="date"
              class="date-input w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              aria-label="Filter to date"
            />
          </div>
          <button
            v-if="hasDateRange"
            @click="clearDateRange"
            type="button"
            class="text-xs text-primary-600 hover:text-primary-700 font-medium"
            aria-label="Clear date range"
          >
            Clear dates
          </button>
        </div>
      </div>

      <!-- Tags/Categories Filter -->
      <div class="filter-group">
        <h3 class="filter-label text-sm font-semibold text-gray-700 mb-3">
          Tags
        </h3>
        <div class="space-y-2" role="group" aria-label="Tag filters">
          <label
            v-for="tag in availableTags"
            :key="tag.value"
            class="filter-checkbox flex items-center cursor-pointer group"
          >
            <input
              v-model="localFilters.tags"
              :value="tag.value"
              type="checkbox"
              class="checkbox w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-2 focus:ring-primary-500 focus:ring-offset-2"
              :aria-label="`Filter by tag: ${tag.label}`"
            />
            <span class="ml-3 text-sm text-gray-700 group-hover:text-gray-900 transition-colors">
              {{ tag.label }}
              <span v-if="tag.count !== undefined" class="text-gray-500">({{ tag.count }})</span>
            </span>
          </label>
        </div>
      </div>

      <!-- Sort By -->
      <div class="filter-group">
        <h3 class="filter-label text-sm font-semibold text-gray-700 mb-3">
          Sort By
        </h3>
        <select
          v-model="localFilters.sortBy"
          class="sort-select w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent"
          aria-label="Sort results by"
        >
          <option value="relevance">Relevance</option>
          <option value="date_desc">Newest first</option>
          <option value="date_asc">Oldest first</option>
          <option value="title_asc">Title (A-Z)</option>
          <option value="title_desc">Title (Z-A)</option>
          <option value="size_desc">Largest first</option>
          <option value="size_asc">Smallest first</option>
        </select>
      </div>

      <!-- Neural Pathways Filter -->
      <div class="filter-group">
        <h3 class="filter-label text-sm font-semibold text-gray-700 mb-3">
          Neural Pathways
        </h3>
        <div class="space-y-3">
          <label class="flex items-center cursor-pointer group">
            <input
              v-model="localFilters.hasPathways"
              type="checkbox"
              class="checkbox w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-2 focus:ring-primary-500 focus:ring-offset-2"
              aria-label="Show only documents with neural pathways"
            />
            <span class="ml-3 text-sm text-gray-700 group-hover:text-gray-900 transition-colors">
              Has neural pathways
            </span>
          </label>
          <div v-if="localFilters.hasPathways" class="ml-7 space-y-2">
            <label for="min-pathways" class="text-xs text-gray-600 block">
              Minimum pathways
            </label>
            <input
              id="min-pathways"
              v-model.number="localFilters.minPathways"
              type="number"
              min="0"
              class="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              aria-label="Minimum number of pathways"
            />
          </div>
        </div>
      </div>

      <!-- Processing Status Filter -->
      <div class="filter-group">
        <h3 class="filter-label text-sm font-semibold text-gray-700 mb-3">
          Processing Status
        </h3>
        <div class="space-y-2" role="group" aria-label="Processing status filters">
          <label class="filter-checkbox flex items-center cursor-pointer group">
            <input
              v-model="localFilters.statuses"
              value="complete"
              type="checkbox"
              class="checkbox w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-2 focus:ring-primary-500 focus:ring-offset-2"
              aria-label="Show completed documents"
            />
            <span class="ml-3 text-sm text-gray-700 group-hover:text-gray-900 transition-colors">
              Completed
            </span>
          </label>
          <label class="filter-checkbox flex items-center cursor-pointer group">
            <input
              v-model="localFilters.statuses"
              value="processing"
              type="checkbox"
              class="checkbox w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-2 focus:ring-primary-500 focus:ring-offset-2"
              aria-label="Show processing documents"
            />
            <span class="ml-3 text-sm text-gray-700 group-hover:text-gray-900 transition-colors">
              Processing
            </span>
          </label>
          <label class="filter-checkbox flex items-center cursor-pointer group">
            <input
              v-model="localFilters.statuses"
              value="pending"
              type="checkbox"
              class="checkbox w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-2 focus:ring-primary-500 focus:ring-offset-2"
              aria-label="Show pending documents"
            />
            <span class="ml-3 text-sm text-gray-700 group-hover:text-gray-900 transition-colors">
              Pending
            </span>
          </label>
        </div>
      </div>
    </div>

    <!-- Apply Filters Button (Mobile) -->
    <div class="mt-6 md:hidden">
      <button
        @click="applyFilters"
        type="button"
        class="w-full px-4 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors font-medium focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2"
      >
        Apply Filters
      </button>
    </div>

    <!-- Active Filters Summary -->
    <div v-if="hasActiveFilters" class="mt-6 pt-6 border-t border-gray-200">
      <h3 class="text-sm font-semibold text-gray-700 mb-3">Active Filters</h3>
      <div class="flex flex-wrap gap-2">
        <button
          v-for="(filter, index) in activeFilterChips"
          :key="index"
          @click="removeFilter(filter)"
          type="button"
          class="filter-chip flex items-center gap-2 px-3 py-1 bg-primary-100 text-primary-700 text-sm rounded-full hover:bg-primary-200 transition-colors"
          :aria-label="`Remove filter: ${filter.label}`"
        >
          <span>{{ filter.label }}</span>
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  </aside>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'

const props = defineProps({
  filters: {
    type: Object,
    default: () => ({})
  },
  documentTypes: {
    type: Array,
    default: () => [
      { value: 'txt', label: 'Text', count: 0 },
      { value: 'md', label: 'Markdown', count: 0 },
      { value: 'epub', label: 'EPUB', count: 0 },
      { value: 'pdf', label: 'PDF', count: 0 }
    ]
  },
  availableTags: {
    type: Array,
    default: () => []
  }
})

const emit = defineEmits(['update:filters'])

// Local filters state
const localFilters = ref({
  types: [],
  dateRange: { from: '', to: '' },
  tags: [],
  sortBy: 'relevance',
  hasPathways: false,
  minPathways: 0,
  statuses: []
})

// Computed
const hasActiveFilters = computed(() => {
  return localFilters.value.types.length > 0 ||
         localFilters.value.tags.length > 0 ||
         localFilters.value.statuses.length > 0 ||
         localFilters.value.hasPathways ||
         hasDateRange.value
})

const hasDateRange = computed(() => {
  return localFilters.value.dateRange.from || localFilters.value.dateRange.to
})

const activeFilterChips = computed(() => {
  const chips = []

  // Document types
  localFilters.value.types.forEach(type => {
    const typeObj = props.documentTypes.find(t => t.value === type)
    if (typeObj) {
      chips.push({ type: 'type', value: type, label: typeObj.label })
    }
  })

  // Tags
  localFilters.value.tags.forEach(tag => {
    const tagObj = props.availableTags.find(t => t.value === tag)
    if (tagObj) {
      chips.push({ type: 'tag', value: tag, label: tagObj.label })
    }
  })

  // Date range
  if (hasDateRange.value) {
    const fromStr = localFilters.value.dateRange.from ? `from ${localFilters.value.dateRange.from}` : ''
    const toStr = localFilters.value.dateRange.to ? `to ${localFilters.value.dateRange.to}` : ''
    chips.push({
      type: 'dateRange',
      value: 'date',
      label: `Date: ${fromStr} ${toStr}`.trim()
    })
  }

  // Processing statuses
  localFilters.value.statuses.forEach(status => {
    chips.push({ type: 'status', value: status, label: status.charAt(0).toUpperCase() + status.slice(1) })
  })

  // Neural pathways
  if (localFilters.value.hasPathways) {
    const label = localFilters.value.minPathways > 0
      ? `Pathways ≥ ${localFilters.value.minPathways}`
      : 'Has pathways'
    chips.push({ type: 'pathways', value: 'pathways', label })
  }

  return chips
})

// Methods
function clearAllFilters() {
  localFilters.value = {
    types: [],
    dateRange: { from: '', to: '' },
    tags: [],
    sortBy: 'relevance',
    hasPathways: false,
    minPathways: 0,
    statuses: []
  }
  emitFilters()
}

function clearDateRange() {
  localFilters.value.dateRange = { from: '', to: '' }
  emitFilters()
}

function removeFilter(filter) {
  switch (filter.type) {
    case 'type':
      localFilters.value.types = localFilters.value.types.filter(t => t !== filter.value)
      break
    case 'tag':
      localFilters.value.tags = localFilters.value.tags.filter(t => t !== filter.value)
      break
    case 'dateRange':
      clearDateRange()
      break
    case 'status':
      localFilters.value.statuses = localFilters.value.statuses.filter(s => s !== filter.value)
      break
    case 'pathways':
      localFilters.value.hasPathways = false
      localFilters.value.minPathways = 0
      break
  }
  emitFilters()
}

function applyFilters() {
  emitFilters()
}

function emitFilters() {
  emit('update:filters', { ...localFilters.value })
  saveFilters()
}

function saveFilters() {
  try {
    localStorage.setItem('search_filters', JSON.stringify(localFilters.value))
  } catch (err) {
    console.error('Failed to save filters:', err)
  }
}

function loadFilters() {
  try {
    const saved = localStorage.getItem('search_filters')
    if (saved) {
      localFilters.value = { ...localFilters.value, ...JSON.parse(saved) }
    }
  } catch (err) {
    console.error('Failed to load filters:', err)
  }
}

// Watchers
watch(() => props.filters, (newFilters) => {
  if (newFilters) {
    localFilters.value = { ...localFilters.value, ...newFilters }
  }
}, { deep: true, immediate: true })

// Auto-emit filters on change (desktop)
watch(localFilters, () => {
  if (window.innerWidth >= 768) {
    emitFilters()
  }
}, { deep: true })

// Lifecycle
onMounted(() => {
  loadFilters()
})
</script>

<style scoped>
.checkbox {
  cursor: pointer;
}

.checkbox:checked {
  background-color: #2563eb;
  border-color: #2563eb;
}

.date-input,
.sort-select {
  cursor: pointer;
}

.filter-chip {
  user-select: none;
}

/* Focus styles */
.checkbox:focus,
.date-input:focus,
.sort-select:focus {
  outline: none;
}

/* High contrast mode */
@media (prefers-contrast: high) {
  .checkbox,
  .date-input,
  .sort-select {
    border-width: 2px;
  }

  .filter-chip {
    border: 2px solid currentColor;
  }
}

/* Reduced motion */
@media (prefers-reduced-motion: reduce) {
  * {
    transition: none !important;
  }
}
</style>
