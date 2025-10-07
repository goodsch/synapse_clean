<template>
  <div class="decay-visualization min-h-screen bg-gray-50 dark:bg-gray-900">
    <!-- Header -->
    <header class="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <div class="flex items-center justify-between">
          <div>
            <h1 class="text-2xl font-bold text-gray-900 dark:text-white">
              Neural Pathway Decay Visualization
            </h1>
            <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Pathway ID: <span class="font-mono">{{ pathwayId }}</span>
            </p>
          </div>
          <button
            @click="handleBack"
            class="inline-flex items-center px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
            aria-label="Go back to previous page"
          >
            <svg class="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Back
          </button>
        </div>
      </div>
    </header>

    <!-- Loading State -->
    <div v-if="decayStore.loading" class="flex items-center justify-center h-96">
      <div class="text-center">
        <div class="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600" role="status" aria-live="polite">
          <span class="sr-only">Loading decay data...</span>
        </div>
        <p class="mt-4 text-gray-600 dark:text-gray-400">Loading decay data...</p>
      </div>
    </div>

    <!-- Error State -->
    <div v-else-if="decayStore.error" class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div class="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-6" role="alert">
        <div class="flex items-start">
          <svg class="w-6 h-6 text-red-600 dark:text-red-400 mr-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div>
            <h3 class="text-lg font-medium text-red-800 dark:text-red-200">Error Loading Decay Data</h3>
            <p class="mt-2 text-sm text-red-700 dark:text-red-300">{{ decayStore.error }}</p>
            <button
              @click="handleRetry"
              class="mt-4 inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Main Content -->
    <div v-else class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div class="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <!-- Main Visualization Area (3 columns) -->
        <div class="lg:col-span-3 space-y-6">
          <!-- Timeline -->
          <div class="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
            <h2 class="text-lg font-semibold text-gray-900 dark:text-white mb-4">Timeline</h2>
            <DecayTimeline />
          </div>

          <!-- Chart -->
          <div class="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
            <h2 class="text-lg font-semibold text-gray-900 dark:text-white mb-4">Decay Curves</h2>
            <DecayChart />
          </div>
        </div>

        <!-- Sidebar (1 column) -->
        <div class="lg:col-span-1 space-y-6">
          <!-- Controls -->
          <div class="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
            <h2 class="text-lg font-semibold text-gray-900 dark:text-white mb-4">Controls</h2>
            <DecayControls />
          </div>

          <!-- Statistics -->
          <div class="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
            <h2 class="text-lg font-semibold text-gray-900 dark:text-white mb-4">Statistics</h2>
            <DecayStats />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useDecayStore } from '@/stores/decay'
import { useDecayPlayback } from '@/composables/useDecayPlayback'
import DecayTimeline from './DecayTimeline.vue'
import DecayChart from './DecayChart.vue'
import DecayControls from './DecayControls.vue'
import DecayStats from './DecayStats.vue'

interface Props {
  pathwayId: string
}

const props = defineProps<Props>()
const router = useRouter()
const decayStore = useDecayStore()

// Initialize playback composable for smooth 60fps updates
useDecayPlayback()

onMounted(async () => {
  // Load decay data for the pathway
  await decayStore.loadDecayData(props.pathwayId)
})

onUnmounted(() => {
  // Reset store when leaving the page
  decayStore.reset()
})

function handleBack(): void {
  router.back()
}

async function handleRetry(): Promise<void> {
  await decayStore.loadDecayData(props.pathwayId)
}
</script>

<style scoped>
.decay-visualization {
  min-height: 100vh;
}

/* Responsive adjustments */
@media (max-width: 1024px) {
  .decay-visualization {
    padding-bottom: 2rem;
  }
}

@media (max-width: 640px) {
  .decay-visualization header {
    padding: 1rem;
  }

  .decay-visualization header h1 {
    font-size: 1.25rem;
  }

  .decay-visualization header p {
    font-size: 0.75rem;
  }
}
</style>
