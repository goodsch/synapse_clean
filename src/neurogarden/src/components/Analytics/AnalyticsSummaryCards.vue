<template>
  <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
    <!-- Total Searches -->
    <StatCard
      title="Total Searches"
      :value="formatNumber(summary.total_searches)"
      icon="search"
      color="blue"
      :subtitle="`${summary.unique_queries} unique queries`"
    />

    <!-- Average Results -->
    <StatCard
      title="Avg Results/Search"
      :value="summary.avg_result_count.toFixed(1)"
      icon="documents"
      color="green"
      :subtitle="`${(summary.zero_result_rate * 100).toFixed(1)}% with 0 results`"
    />

    <!-- Performance -->
    <StatCard
      title="Avg Response Time"
      :value="`${summary.avg_execution_time_ms.toFixed(0)}ms`"
      icon="clock"
      :color="performanceColor"
      :subtitle="performanceStatus"
    />

    <!-- User Activity -->
    <StatCard
      title="Active Users"
      :value="formatNumber(summary.unique_users)"
      icon="users"
      color="purple"
      :subtitle="`${summary.unique_sessions} sessions`"
    />
  </div>
</template>

<script setup>
import { computed } from 'vue'
import StatCard from './StatCard.vue'

const props = defineProps({
  summary: {
    type: Object,
    required: true
  }
})

const performanceColor = computed(() => {
  const time = props.summary.avg_execution_time_ms
  if (time < 100) return 'green'
  if (time < 200) return 'yellow'
  return 'red'
})

const performanceStatus = computed(() => {
  const time = props.summary.avg_execution_time_ms
  if (time < 100) return 'Excellent'
  if (time < 200) return 'Good'
  return 'Needs optimization'
})

function formatNumber(num) {
  if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`
  if (num >= 1000) return `${(num / 1000).toFixed(1)}K`
  return num.toString()
}
</script>
