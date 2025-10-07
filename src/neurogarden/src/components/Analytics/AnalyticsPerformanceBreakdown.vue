<template>
  <div class="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
    <h2 class="text-lg font-semibold text-gray-900 dark:text-white mb-4">Performance Breakdown by Search Type</h2>

    <div v-if="performanceData.length > 0" class="space-y-4">
      <div
        v-for="item in performanceData"
        :key="item.type"
        class="border border-gray-200 dark:border-gray-700 rounded-lg p-4"
      >
        <div class="flex justify-between items-start mb-3">
          <div>
            <h3 class="font-medium text-gray-900 dark:text-white">{{ item.type }}</h3>
            <p class="text-sm text-gray-600 dark:text-gray-400">{{ item.count }} searches</p>
          </div>
          <span :class="getPerformanceBadgeClass(item.avg_time_ms)" class="px-3 py-1 rounded-full text-xs font-medium">
            {{ getPerformanceLabel(item.avg_time_ms) }}
          </span>
        </div>

        <div class="grid grid-cols-2 md:grid-cols-5 gap-4 text-sm">
          <div>
            <p class="text-gray-600 dark:text-gray-400">Avg</p>
            <p class="font-semibold text-gray-900 dark:text-white">{{ item.avg_time_ms }}ms</p>
          </div>
          <div>
            <p class="text-gray-600 dark:text-gray-400">Min</p>
            <p class="font-semibold text-gray-900 dark:text-white">{{ item.min_time_ms }}ms</p>
          </div>
          <div>
            <p class="text-gray-600 dark:text-gray-400">Max</p>
            <p class="font-semibold text-gray-900 dark:text-white">{{ item.max_time_ms }}ms</p>
          </div>
          <div>
            <p class="text-gray-600 dark:text-gray-400">Median</p>
            <p class="font-semibold text-gray-900 dark:text-white">{{ item.median_time_ms }}ms</p>
          </div>
          <div>
            <p class="text-gray-600 dark:text-gray-400">P95</p>
            <p class="font-semibold text-gray-900 dark:text-white">{{ item.p95_time_ms }}ms</p>
          </div>
        </div>

        <!-- Performance bar -->
        <div class="mt-3">
          <div class="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
            <div
              :class="getPerformanceBarClass(item.avg_time_ms)"
              :style="{ width: `${getPerformancePercentage(item.avg_time_ms)}%` }"
              class="h-full transition-all duration-300"
            ></div>
          </div>
        </div>
      </div>
    </div>

    <div v-else class="text-center py-8 text-gray-500 dark:text-gray-400">
      <p>No performance data available</p>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  performance: {
    type: Object,
    default: () => ({})
  }
})

const performanceData = computed(() => {
  return Object.entries(props.performance).map(([type, metrics]) => ({
    type: type === 'null' ? 'Unknown' : type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
    ...metrics
  })).sort((a, b) => b.count - a.count)
})

function getPerformanceLabel(avgTimeMs) {
  if (avgTimeMs < 100) return 'Excellent'
  if (avgTimeMs < 200) return 'Good'
  if (avgTimeMs < 500) return 'Fair'
  return 'Slow'
}

function getPerformanceBadgeClass(avgTimeMs) {
  if (avgTimeMs < 100) return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
  if (avgTimeMs < 200) return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300'
  if (avgTimeMs < 500) return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300'
  return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
}

function getPerformanceBarClass(avgTimeMs) {
  if (avgTimeMs < 100) return 'bg-green-500'
  if (avgTimeMs < 200) return 'bg-blue-500'
  if (avgTimeMs < 500) return 'bg-yellow-500'
  return 'bg-red-500'
}

function getPerformancePercentage(avgTimeMs) {
  // Scale: 0-1000ms = 0-100%
  return Math.min((avgTimeMs / 1000) * 100, 100)
}
</script>
