<template>
  <div class="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
    <div class="flex justify-between items-center mb-4">
      <h2 class="text-lg font-semibold text-gray-900 dark:text-white">Top Queries</h2>
      <span class="text-sm text-gray-600 dark:text-gray-400">{{ queries.length }} queries</span>
    </div>

    <!-- Filter Input (Task 9.3) -->
    <div class="mb-4">
      <input
        :value="filter"
        @input="$emit('update:filter', $event.target.value)"
        type="text"
        placeholder="Filter queries..."
        class="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400"
      />
    </div>

    <div v-if="queries.length > 0" class="space-y-3">
      <div
        v-for="(query, index) in queries.slice(0, 10)"
        :key="query.query"
        class="flex items-center gap-3 p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
      >
        <div class="flex-shrink-0 w-8 h-8 rounded-full bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center">
          <span class="text-sm font-semibold text-primary-600 dark:text-primary-400">{{ index + 1 }}</span>
        </div>

        <div class="flex-1 min-w-0">
          <p class="font-medium text-gray-900 dark:text-white truncate">{{ query.query }}</p>
          <div class="flex items-center gap-4 mt-1 text-xs text-gray-600 dark:text-gray-400">
            <span>{{ query.count }} searches</span>
            <span>{{ query.avg_results.toFixed(1) }} avg results</span>
            <span>{{ query.avg_execution_time_ms.toFixed(0) }}ms avg time</span>
          </div>
        </div>

        <div class="flex-shrink-0">
          <div class="text-right">
            <p class="text-sm font-semibold text-gray-900 dark:text-white">{{ query.count }}</p>
            <p class="text-xs text-gray-600 dark:text-gray-400">searches</p>
          </div>
        </div>
      </div>
    </div>

    <div v-else class="text-center py-8 text-gray-500 dark:text-gray-400">
      <svg class="w-12 h-12 mx-auto mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
      </svg>
      <p>{{ filter ? 'No matching queries found' : 'No top queries data available' }}</p>
    </div>
  </div>
</template>

<script setup>
defineProps({
  queries: {
    type: Array,
    default: () => []
  },
  filter: {
    type: String,
    default: ''
  }
})

defineEmits(['update:filter'])
</script>
