<template>
  <div class="analytics-dashboard min-h-screen bg-gray-50 dark:bg-gray-900">
    <!-- Header -->
    <header class="bg-white dark:bg-gray-800 shadow">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div class="flex justify-between items-center">
          <div>
            <h1 class="text-3xl font-bold text-gray-900 dark:text-white">
              Search Analytics Dashboard
            </h1>
            <p class="mt-1 text-sm text-gray-600 dark:text-gray-400">
              Monitor search performance and user behavior
            </p>
          </div>

          <!-- Date Range Selector (Task 9.3) -->
          <div class="flex items-center gap-4">
            <label for="days-select" class="text-sm font-medium text-gray-700 dark:text-gray-300">
              Time Period:
            </label>
            <select
              id="days-select"
              v-model="selectedDays"
              @change="fetchAnalytics"
              class="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
            >
              <option :value="7">Last 7 days</option>
              <option :value="14">Last 14 days</option>
              <option :value="30">Last 30 days</option>
              <option :value="60">Last 60 days</option>
              <option :value="90">Last 90 days</option>
            </select>

            <button
              @click="fetchAnalytics"
              :disabled="loading"
              class="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
            >
              <svg v-if="!loading" class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <div v-else class="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
              Refresh
            </button>
          </div>
        </div>
      </div>
    </header>

    <!-- Main Content -->
    <main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <!-- Loading State -->
      <div v-if="loading && !analytics" class="text-center py-12">
        <div class="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
        <p class="mt-4 text-gray-600 dark:text-gray-400">Loading analytics data...</p>
      </div>

      <!-- Error State -->
      <div v-else-if="error" class="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-6">
        <div class="flex items-start gap-3">
          <svg class="w-6 h-6 text-red-600 dark:text-red-400 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div>
            <h3 class="text-lg font-semibold text-red-800 dark:text-red-300">Failed to Load Analytics</h3>
            <p class="mt-1 text-red-700 dark:text-red-400">{{ error }}</p>
            <button
              @click="fetchAnalytics"
              class="mt-3 px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors"
            >
              Retry
            </button>
          </div>
        </div>
      </div>

      <!-- Analytics Content -->
      <div v-else-if="analytics" class="space-y-6">
        <!-- Summary Cards -->
        <AnalyticsSummaryCards :summary="analytics.summary" />

        <!-- Search Trends Chart -->
        <AnalyticsTrendsChart :trends="analytics.search_trends" :loading="loading" />

        <!-- Performance Breakdown -->
        <AnalyticsPerformanceBreakdown :performance="analytics.performance_breakdown" />

        <!-- Top Queries and Zero Results (Two Columns) -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <AnalyticsTopQueries
            :queries="filteredTopQueries"
            :filter="queryFilter"
            @update:filter="queryFilter = $event"
          />
          <AnalyticsZeroResultQueries
            :queries="filteredZeroResultQueries"
            :filter="zeroResultFilter"
            @update:filter="zeroResultFilter = $event"
          />
        </div>
      </div>

      <!-- Empty State -->
      <div v-else class="text-center py-12 bg-white dark:bg-gray-800 rounded-lg shadow">
        <svg class="w-16 h-16 text-gray-400 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
        <h3 class="mt-4 text-lg font-medium text-gray-900 dark:text-white">No Analytics Data</h3>
        <p class="mt-2 text-gray-600 dark:text-gray-400">Start searching to generate analytics</p>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import AnalyticsSummaryCards from '../components/Analytics/AnalyticsSummaryCards.vue'
import AnalyticsTrendsChart from '../components/Analytics/AnalyticsTrendsChart.vue'
import AnalyticsPerformanceBreakdown from '../components/Analytics/AnalyticsPerformanceBreakdown.vue'
import AnalyticsTopQueries from '../components/Analytics/AnalyticsTopQueries.vue'
import AnalyticsZeroResultQueries from '../components/Analytics/AnalyticsZeroResultQueries.vue'

// State
const analytics = ref(null)
const loading = ref(false)
const error = ref(null)
const selectedDays = ref(30)

// Filters (Task 9.3)
const queryFilter = ref('')
const zeroResultFilter = ref('')

// Filtered data (Task 9.3)
const filteredTopQueries = computed(() => {
  if (!analytics.value?.top_queries || !queryFilter.value) {
    return analytics.value?.top_queries || []
  }

  const filter = queryFilter.value.toLowerCase()
  return analytics.value.top_queries.filter(q =>
    q.query.toLowerCase().includes(filter)
  )
})

const filteredZeroResultQueries = computed(() => {
  if (!analytics.value?.zero_result_queries || !zeroResultFilter.value) {
    return analytics.value?.zero_result_queries || []
  }

  const filter = zeroResultFilter.value.toLowerCase()
  return analytics.value.zero_result_queries.filter(q =>
    q.toLowerCase().includes(filter)
  )
})

// API fetch
async function fetchAnalytics() {
  loading.value = true
  error.value = null

  try {
    const response = await fetch(
      `http://localhost:8000/api/v1/analytics/search?days=${selectedDays.value}&top_n=10`
    )

    if (!response.ok) {
      throw new Error(`API error: ${response.status} ${response.statusText}`)
    }

    analytics.value = await response.json()
    console.log('[Analytics] Fetched data:', analytics.value)
  } catch (err) {
    console.error('[Analytics] Fetch error:', err)
    error.value = err.message || 'Failed to fetch analytics data'
  } finally {
    loading.value = false
  }
}

// Lifecycle
onMounted(() => {
  fetchAnalytics()
})
</script>

<style scoped>
.analytics-dashboard {
  min-height: 100vh;
}

/* Loading animation */
@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.animate-spin {
  animation: spin 1s linear infinite;
}

/* Reduced motion */
@media (prefers-reduced-motion: reduce) {
  .animate-spin {
    animation: none !important;
  }
}
</style>
