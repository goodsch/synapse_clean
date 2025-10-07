<template>
  <div class="decay-controls space-y-6">
    <!-- Time Range Selector -->
    <div>
      <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
        Time Range
      </label>
      <div class="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Time range selection">
        <button
          v-for="range in timeRanges"
          :key="range.value"
          @click="handleTimeRangeChange(range.value)"
          :class="[
            'px-3 py-2 text-sm font-medium rounded-md border transition-colors',
            decayStore.timeRange === range.value
              ? 'bg-indigo-600 text-white border-indigo-600'
              : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200 border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-600'
          ]"
          :aria-pressed="decayStore.timeRange === range.value"
          role="radio"
        >
          {{ range.label }}
        </button>
      </div>
    </div>

    <!-- Decay Type Toggles -->
    <div>
      <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
        Decay Types
      </label>
      <div class="space-y-2">
        <div
          v-for="(config, type) in decayTypeConfigs"
          :key="type"
          class="flex items-center"
        >
          <input
            :id="`decay-type-${type}`"
            type="checkbox"
            :checked="decayStore.decayTypes[type as keyof typeof decayStore.decayTypes]"
            @change="handleDecayTypeToggle(type as keyof DecayTypes)"
            class="h-4 w-4 rounded border-gray-300 dark:border-gray-600 text-indigo-600 focus:ring-indigo-500"
            :aria-label="`Toggle ${type} decay visibility`"
          />
          <label
            :for="`decay-type-${type}`"
            class="ml-3 flex items-center cursor-pointer"
          >
            <span
              class="w-3 h-3 rounded-full mr-2"
              :style="{ backgroundColor: config.color }"
              aria-hidden="true"
            ></span>
            <span class="text-sm text-gray-700 dark:text-gray-300">
              {{ config.label }}
            </span>
          </label>
        </div>
      </div>
    </div>

    <!-- Playback Controls -->
    <div>
      <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
        Playback
      </label>
      <div class="space-y-3">
        <!-- Play/Pause Button -->
        <button
          @click="handlePlaybackToggle"
          class="w-full inline-flex items-center justify-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
          :aria-label="decayStore.playback.playing ? 'Pause playback' : 'Start playback'"
        >
          <svg v-if="!decayStore.playback.playing" class="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
            <path d="M6.3 2.841A1.5 1.5 0 004 4.11V15.89a1.5 1.5 0 002.3 1.269l9.344-5.89a1.5 1.5 0 000-2.538L6.3 2.84z" />
          </svg>
          <svg v-else class="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
            <path d="M5.75 3a.75.75 0 00-.75.75v12.5c0 .414.336.75.75.75h1.5a.75.75 0 00.75-.75V3.75A.75.75 0 007.25 3h-1.5zM12.75 3a.75.75 0 00-.75.75v12.5c0 .414.336.75.75.75h1.5a.75.75 0 00.75-.75V3.75a.75.75 0 00-.75-.75h-1.5z" />
          </svg>
          {{ decayStore.playback.playing ? 'Pause' : 'Play' }}
        </button>

        <!-- Speed Selector -->
        <div>
          <label class="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
            Speed
          </label>
          <div class="grid grid-cols-4 gap-1" role="radiogroup" aria-label="Playback speed">
            <button
              v-for="speed in playbackSpeeds"
              :key="speed"
              @click="handleSpeedChange(speed)"
              :class="[
                'px-2 py-1 text-xs font-medium rounded border transition-colors',
                decayStore.playback.speed === speed
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200 border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-600'
              ]"
              :aria-pressed="decayStore.playback.speed === speed"
              role="radio"
            >
              {{ speed }}x
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Export Button -->
    <div>
      <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
        Export Data
      </label>
      <div class="grid grid-cols-2 gap-2">
        <button
          @click="handleExport('csv')"
          :disabled="exporting"
          class="inline-flex items-center justify-center px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
          aria-label="Export data as CSV"
        >
          <svg class="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          CSV
        </button>
        <button
          @click="handleExport('json')"
          :disabled="exporting"
          class="inline-flex items-center justify-center px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
          aria-label="Export data as JSON"
        >
          <svg class="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          JSON
        </button>
      </div>
      <p v-if="exportSuccess" class="mt-2 text-xs text-green-600 dark:text-green-400" role="status">
        Export successful!
      </p>
      <p v-if="exportError" class="mt-2 text-xs text-red-600 dark:text-red-400" role="alert">
        Export failed. Please try again.
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useDecayStore, type TimeRange, type PlaybackSpeed, type DecayTypes } from '@/stores/decay'

const decayStore = useDecayStore()

const timeRanges = [
  { value: '7d' as TimeRange, label: '7 Days' },
  { value: '30d' as TimeRange, label: '30 Days' },
  { value: '90d' as TimeRange, label: '90 Days' },
  { value: 'all' as TimeRange, label: 'All Time' }
]

const playbackSpeeds: PlaybackSpeed[] = [1, 2, 5, 10]

const decayTypeConfigs = {
  temporal: { label: 'Temporal', color: '#3b82f6' },
  usage: { label: 'Usage', color: '#10b981' },
  semantic: { label: 'Semantic', color: '#f59e0b' },
  confidence: { label: 'Confidence', color: '#8b5cf6' }
}

const exporting = ref(false)
const exportSuccess = ref(false)
const exportError = ref(false)

function handleTimeRangeChange(range: TimeRange): void {
  decayStore.setTimeRange(range)
}

function handleDecayTypeToggle(type: keyof DecayTypes): void {
  decayStore.toggleDecayType(type)
}

function handlePlaybackToggle(): void {
  decayStore.togglePlayback()
}

function handleSpeedChange(speed: PlaybackSpeed): void {
  decayStore.setPlaybackSpeed(speed)
}

async function handleExport(format: 'csv' | 'json'): Promise<void> {
  exporting.value = true
  exportSuccess.value = false
  exportError.value = false

  try {
    await decayStore.exportData(format)
    exportSuccess.value = true

    // Clear success message after 3 seconds
    setTimeout(() => {
      exportSuccess.value = false
    }, 3000)
  } catch (error) {
    exportError.value = true
    console.error('Export error:', error)

    // Clear error message after 3 seconds
    setTimeout(() => {
      exportError.value = false
    }, 3000)
  } finally {
    exporting.value = false
  }
}
</script>

<style scoped>
/* Component-specific styles handled by Tailwind */
</style>
