<template>
  <div class="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
    <div class="flex justify-between items-center mb-4">
      <h2 class="text-lg font-semibold text-gray-900 dark:text-white">Zero-Result Queries</h2>
      <span class="text-sm text-red-600 dark:text-red-400">{{ queries.length }} queries</span>
    </div>

    <!-- Filter Input (Task 9.3) -->
    <div class="mb-4">
      <input
        :value="filter"
        @input="$emit('update:filter', $event.target.value)"
        type="text"
        placeholder="Filter zero-result queries..."
        class="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400"
      />
    </div>

    <div v-if="queries.length > 0" class="space-y-2">
      <div
        v-for="query in queries.slice(0, 15)"
        :key="query"
        class="flex items-center gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-900/10 hover:bg-red-100 dark:hover:bg-red-900/20 transition-colors"
      >
        <svg class="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <p class="text-sm text-gray-900 dark:text-white flex-1 truncate">{{ query }}</p>
      </div>
    </div>

    <div v-else class="text-center py-8 text-gray-500 dark:text-gray-400">
      <svg class="w-12 h-12 mx-auto mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
      <p>{{ filter ? 'No matching queries found' : 'Great! No zero-result queries' }}</p>
    </div>

    <div v-if="queries.length > 15" class="mt-4 text-center">
      <p class="text-xs text-gray-600 dark:text-gray-400">Showing 15 of {{ queries.length }} queries</p>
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
