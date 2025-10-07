<template>
  <div class="decay-stats space-y-4">
    <!-- Current Strength -->
    <div class="stat-card">
      <div class="flex items-center justify-between mb-2">
        <h3 class="text-sm font-medium text-gray-700 dark:text-gray-300">Current Strength</h3>
        <span
          :class="[
            'inline-flex items-center px-2 py-1 rounded text-xs font-medium',
            strengthStatusClass
          ]"
          :aria-label="`Pathway strength status: ${strengthStatus}`"
        >
          {{ strengthStatus }}
        </span>
      </div>
      <div class="flex items-baseline">
        <p class="text-3xl font-bold text-gray-900 dark:text-white">
          {{ formatPercentage(statistics.currentStrength) }}
        </p>
        <span class="ml-2 text-sm text-gray-500 dark:text-gray-400">/ 100%</span>
      </div>
      <!-- Strength Progress Bar -->
      <div class="mt-3 w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2 overflow-hidden">
        <div
          class="h-full rounded-full transition-all duration-300"
          :class="strengthBarClass"
          :style="{ width: `${statistics.currentStrength * 100}%` }"
          role="progressbar"
          :aria-valuenow="statistics.currentStrength * 100"
          aria-valuemin="0"
          aria-valuemax="100"
        ></div>
      </div>
    </div>

    <!-- Predicted Strength -->
    <div class="stat-card">
      <h3 class="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">Predicted Strength</h3>
      <div class="space-y-2">
        <div class="flex items-center justify-between">
          <span class="text-xs text-gray-600 dark:text-gray-400">7 days</span>
          <span class="text-sm font-semibold text-gray-900 dark:text-white">
            {{ formatPercentage(statistics.predicted7d) }}
          </span>
        </div>
        <div class="flex items-center justify-between">
          <span class="text-xs text-gray-600 dark:text-gray-400">30 days</span>
          <span class="text-sm font-semibold text-gray-900 dark:text-white">
            {{ formatPercentage(statistics.predicted30d) }}
          </span>
        </div>
        <div class="flex items-center justify-between">
          <span class="text-xs text-gray-600 dark:text-gray-400">90 days</span>
          <span class="text-sm font-semibold text-gray-900 dark:text-white">
            {{ formatPercentage(statistics.predicted90d) }}
          </span>
        </div>
      </div>
    </div>

    <!-- Time to Threshold -->
    <div class="stat-card">
      <h3 class="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Time to Threshold</h3>
      <div class="flex items-baseline">
        <p class="text-2xl font-bold text-gray-900 dark:text-white">
          {{ timeToThresholdDisplay }}
        </p>
        <span v-if="statistics.timeToThreshold !== null" class="ml-2 text-sm text-gray-500 dark:text-gray-400">
          days
        </span>
      </div>
      <p class="mt-2 text-xs text-gray-600 dark:text-gray-400">
        {{ timeToThresholdDescription }}
      </p>
    </div>

    <!-- Consolidation Events -->
    <div class="stat-card">
      <h3 class="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Consolidation Events</h3>
      <div class="flex items-baseline">
        <p class="text-2xl font-bold text-indigo-600 dark:text-indigo-400">
          {{ statistics.consolidationCount }}
        </p>
        <span class="ml-2 text-sm text-gray-500 dark:text-gray-400">total</span>
      </div>
      <p v-if="statistics.lastConsolidation" class="mt-2 text-xs text-gray-600 dark:text-gray-400">
        Last: {{ formatRelativeTime(statistics.lastConsolidation) }}
      </p>
      <p v-else class="mt-2 text-xs text-gray-600 dark:text-gray-400">
        No consolidation events
      </p>
    </div>

    <!-- Decay Rate -->
    <div class="stat-card">
      <h3 class="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Average Decay Rate</h3>
      <div class="flex items-baseline">
        <p class="text-2xl font-bold text-gray-900 dark:text-white">
          {{ formatPercentage(statistics.avgDecayRate) }}
        </p>
        <span class="ml-2 text-sm text-gray-500 dark:text-gray-400">per day</span>
      </div>
      <div class="mt-3 flex items-center">
        <svg
          class="w-4 h-4 mr-1"
          :class="decayRateIconClass"
          fill="currentColor"
          viewBox="0 0 20 20"
          aria-hidden="true"
        >
          <path
            v-if="statistics.avgDecayRate > 0.02"
            fill-rule="evenodd"
            d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
            clip-rule="evenodd"
          />
          <path
            v-else-if="statistics.avgDecayRate > 0.01"
            fill-rule="evenodd"
            d="M3 10a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z"
            clip-rule="evenodd"
          />
          <path
            v-else
            fill-rule="evenodd"
            d="M14.707 12.707a1 1 0 01-1.414 0L10 9.414l-3.293 3.293a1 1 0 01-1.414-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 010 1.414z"
            clip-rule="evenodd"
          />
        </svg>
        <span class="text-xs" :class="decayRateTextClass">
          {{ decayRateLabel }}
        </span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useDecayStore } from '@/stores/decay'
import { storeToRefs } from 'pinia'

const decayStore = useDecayStore()
const { statistics } = storeToRefs(decayStore)

const REMOVAL_THRESHOLD = 0.2 // 20%

// Format percentage with one decimal place
function formatPercentage(value: number): string {
  return `${(value * 100).toFixed(1)}%`
}

// Format relative time (e.g., "2 hours ago", "3 days ago")
function formatRelativeTime(timestamp: number): string {
  const now = Date.now()
  const diffMs = now - timestamp
  const diffSeconds = Math.floor(diffMs / 1000)
  const diffMinutes = Math.floor(diffSeconds / 60)
  const diffHours = Math.floor(diffMinutes / 60)
  const diffDays = Math.floor(diffHours / 24)

  if (diffDays > 0) {
    return `${diffDays} day${diffDays !== 1 ? 's' : ''} ago`
  } else if (diffHours > 0) {
    return `${diffHours} hour${diffHours !== 1 ? 's' : ''} ago`
  } else if (diffMinutes > 0) {
    return `${diffMinutes} minute${diffMinutes !== 1 ? 's' : ''} ago`
  } else {
    return 'Just now'
  }
}

// Strength status
const strengthStatus = computed(() => {
  const strength = statistics.value.currentStrength
  if (strength >= 0.8) return 'Excellent'
  if (strength >= 0.6) return 'Good'
  if (strength >= 0.4) return 'Fair'
  if (strength >= REMOVAL_THRESHOLD) return 'Weak'
  return 'Critical'
})

const strengthStatusClass = computed(() => {
  const strength = statistics.value.currentStrength
  if (strength >= 0.8) return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
  if (strength >= 0.6) return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
  if (strength >= 0.4) return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
  if (strength >= REMOVAL_THRESHOLD) return 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200'
  return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
})

const strengthBarClass = computed(() => {
  const strength = statistics.value.currentStrength
  if (strength >= 0.8) return 'bg-green-600 dark:bg-green-500'
  if (strength >= 0.6) return 'bg-blue-600 dark:bg-blue-500'
  if (strength >= 0.4) return 'bg-yellow-600 dark:bg-yellow-500'
  if (strength >= REMOVAL_THRESHOLD) return 'bg-orange-600 dark:bg-orange-500'
  return 'bg-red-600 dark:bg-red-500'
})

// Time to threshold
const timeToThresholdDisplay = computed(() => {
  if (statistics.value.timeToThreshold === null) {
    return '—'
  }
  return Math.round(statistics.value.timeToThreshold).toString()
})

const timeToThresholdDescription = computed(() => {
  if (statistics.value.timeToThreshold === null) {
    return 'Pathway is stable or strengthening'
  }
  const days = statistics.value.timeToThreshold
  if (days < 7) {
    return 'Pathway will be removed soon without consolidation'
  }
  if (days < 30) {
    return 'Pathway needs consolidation within a month'
  }
  return 'Pathway is decaying but has time for consolidation'
})

// Decay rate
const decayRateLabel = computed(() => {
  const rate = statistics.value.avgDecayRate
  if (rate > 0.02) return 'Rapid decay'
  if (rate > 0.01) return 'Moderate decay'
  if (rate > 0.005) return 'Slow decay'
  return 'Minimal decay'
})

const decayRateIconClass = computed(() => {
  const rate = statistics.value.avgDecayRate
  if (rate > 0.02) return 'text-red-600 dark:text-red-400'
  if (rate > 0.01) return 'text-yellow-600 dark:text-yellow-400'
  return 'text-green-600 dark:text-green-400'
})

const decayRateTextClass = computed(() => {
  const rate = statistics.value.avgDecayRate
  if (rate > 0.02) return 'text-red-600 dark:text-red-400'
  if (rate > 0.01) return 'text-yellow-600 dark:text-yellow-400'
  return 'text-green-600 dark:text-green-400'
})
</script>

<style scoped>
.stat-card {
  padding: 1rem;
  background-color: #f9fafb;
  border-radius: 0.5rem;
  border: 1px solid #e5e7eb;
}

@media (prefers-color-scheme: dark) {
  .stat-card {
    background-color: rgba(31, 41, 55, 0.5);
    border-color: #374151;
  }
}
</style>
