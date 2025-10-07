<template>
  <div class="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
    <h2 class="text-lg font-semibold text-gray-900 dark:text-white mb-4">Search Trends</h2>

    <div v-if="trends && trends.length > 0" class="relative">
      <!-- Simple Line Chart (SVG) -->
      <div class="h-64">
        <svg width="100%" height="100%" viewBox="0 0 800 250" class="text-gray-700 dark:text-gray-300">
          <!-- Grid lines -->
          <g class="grid opacity-20">
            <line v-for="i in 5" :key="`h-${i}`" :x1="0" :y1="i * 50" :x2="800" :y2="i * 50" stroke="currentColor" stroke-width="1" />
            <line v-for="i in 8" :key="`v-${i}`" :x1="i * 100" :y1="0" :x2="i * 100" :y2="250" stroke="currentColor" stroke-width="1" />
          </g>

          <!-- Data line -->
          <polyline
            :points="chartPoints"
            fill="none"
            stroke="#3b82f6"
            stroke-width="3"
            class="transition-all duration-300"
          />

          <!-- Data points -->
          <circle
            v-for="(point, index) in parsedPoints"
            :key="`point-${index}`"
            :cx="point.x"
            :cy="point.y"
            r="4"
            fill="#3b82f6"
            class="cursor-pointer hover:r-6 transition-all"
            @mouseenter="showTooltip(index, $event)"
            @mouseleave="hideTooltip"
          >
            <title>{{ trends[index].date }}: {{ trends[index].search_count }} searches</title>
          </circle>

          <!-- Y-axis labels -->
          <text
            v-for="(label, i) in yAxisLabels"
            :key="`y-label-${i}`"
            :x="-10"
            :y="250 - (i * 250 / 4)"
            text-anchor="end"
            class="text-xs fill-gray-600 dark:fill-gray-400"
          >
            {{ label }}
          </text>
        </svg>
      </div>

      <!-- X-axis labels (dates) -->
      <div class="flex justify-between mt-2 text-xs text-gray-600 dark:text-gray-400">
        <span v-for="(trend, i) in displayedDateLabels" :key="`date-${i}`">
          {{ formatDate(trend.date) }}
        </span>
      </div>

      <!-- Legend -->
      <div class="mt-4 flex items-center gap-4 text-sm">
        <div class="flex items-center gap-2">
          <div class="w-3 h-3 bg-blue-500 rounded-full"></div>
          <span class="text-gray-700 dark:text-gray-300">Search Count</span>
        </div>
        <div class="flex items-center gap-2">
          <div class="w-3 h-3 bg-green-500 rounded-full"></div>
          <span class="text-gray-700 dark:text-gray-300">Unique Users</span>
        </div>
      </div>
    </div>

    <div v-else class="text-center py-8 text-gray-500 dark:text-gray-400">
      <svg class="w-12 h-12 mx-auto mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z" />
      </svg>
      <p>No trend data available</p>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  trends: {
    type: Array,
    default: () => []
  },
  loading: Boolean
})

// Calculate chart points
const maxSearches = computed(() =>
  Math.max(...props.trends.map(t => t.search_count), 1)
)

const parsedPoints = computed(() => {
  if (!props.trends || props.trends.length === 0) return []

  const width = 800
  const height = 250
  const padding = 40

  return props.trends.map((trend, index) => {
    const x = padding + (index / (props.trends.length - 1 || 1)) * (width - 2 * padding)
    const y = height - padding - ((trend.search_count / maxSearches.value) * (height - 2 * padding))

    return { x, y }
  })
})

const chartPoints = computed(() =>
  parsedPoints.value.map(p => `${p.x},${p.y}`).join(' ')
)

const yAxisLabels = computed(() => {
  const max = maxSearches.value
  const step = Math.ceil(max / 4)
  return [0, step, step * 2, step * 3, max].reverse()
})

const displayedDateLabels = computed(() => {
  if (!props.trends || props.trends.length === 0) return []

  // Show evenly spaced date labels (max 7)
  const step = Math.ceil(props.trends.length / 7)
  return props.trends.filter((_, i) => i % step === 0 || i === props.trends.length - 1)
})

function formatDate(dateString) {
  const date = new Date(dateString)
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function showTooltip(index, event) {
  // Could implement custom tooltip here
  console.log('Show tooltip for:', props.trends[index])
}

function hideTooltip() {
  // Hide tooltip
}
</script>

<style scoped>
circle {
  transition: r 0.2s ease;
}

circle:hover {
  r: 6;
}
</style>
