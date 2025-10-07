<template>
  <div class="decay-timeline">
    <div ref="timelineContainer" class="timeline-container" role="img" :aria-label="timelineAriaLabel"></div>
    <div v-if="!hasData" class="no-data-message text-center text-gray-500 dark:text-gray-400 py-8">
      No timeline data available
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import * as d3 from 'd3'
import { useDecayStore } from '@/stores/decay'
import { storeToRefs } from 'pinia'

const decayStore = useDecayStore()
const { filteredHistoricalData, filteredConsolidationEvents, playback, timeRangeBounds } = storeToRefs(decayStore)

const timelineContainer = ref<HTMLElement | null>(null)
let svg: d3.Selection<SVGSVGElement, unknown, null, undefined> | null = null
let resizeObserver: ResizeObserver | null = null

const hasData = computed(() => filteredHistoricalData.value.length > 0)

const timelineAriaLabel = computed(() => {
  if (!hasData.value) return 'Empty timeline'
  const start = new Date(timeRangeBounds.value.min).toLocaleDateString()
  const end = new Date(timeRangeBounds.value.max).toLocaleDateString()
  const eventCount = filteredConsolidationEvents.value.length
  return `Timeline from ${start} to ${end} with ${eventCount} consolidation events`
})

// Debounce function for scrubber updates
function debounce<T extends (...args: any[]) => void>(func: T, wait: number): (...args: Parameters<T>) => void {
  let timeout: ReturnType<typeof setTimeout> | null = null
  return (...args: Parameters<T>) => {
    if (timeout) clearTimeout(timeout)
    timeout = setTimeout(() => func(...args), wait)
  }
}

const debouncedSetCurrentTime = debounce((timestamp: number) => {
  decayStore.setCurrentTime(timestamp)
}, 16) // ~60fps

function createTimeline(): void {
  if (!timelineContainer.value || !hasData.value) return

  // Clear existing SVG
  d3.select(timelineContainer.value).selectAll('*').remove()

  const container = timelineContainer.value
  const margin = { top: 20, right: 20, bottom: 40, left: 20 }
  const width = container.clientWidth - margin.left - margin.right
  const height = 100 - margin.top - margin.bottom

  // Create SVG
  svg = d3.select(container)
    .append('svg')
    .attr('width', width + margin.left + margin.right)
    .attr('height', height + margin.top + margin.bottom)
    .attr('role', 'img')

  const g = svg.append('g')
    .attr('transform', `translate(${margin.left},${margin.top})`)

  // Create scales
  const xScale = d3.scaleTime()
    .domain([timeRangeBounds.value.min, timeRangeBounds.value.max])
    .range([0, width])

  // Draw axis
  const xAxis = d3.axisBottom(xScale)
    .ticks(6)
    .tickFormat(d3.timeFormat('%b %d') as any)

  g.append('g')
    .attr('class', 'x-axis')
    .attr('transform', `translate(0,${height})`)
    .call(xAxis)
    .selectAll('text')
    .style('fill', 'currentColor')

  g.selectAll('.x-axis path, .x-axis line')
    .style('stroke', 'currentColor')

  // Draw timeline track
  g.append('rect')
    .attr('class', 'timeline-track')
    .attr('x', 0)
    .attr('y', height / 2 - 2)
    .attr('width', width)
    .attr('height', 4)
    .attr('rx', 2)
    .style('fill', '#e5e7eb')

  // Draw consolidation event markers
  const events = g.selectAll('.event-marker')
    .data(filteredConsolidationEvents.value)
    .enter()
    .append('g')
    .attr('class', 'event-marker')
    .attr('transform', d => `translate(${xScale(d.timestamp)},${height / 2})`)
    .style('cursor', 'pointer')

  events.append('circle')
    .attr('r', 6)
    .style('fill', d => {
      switch (d.type) {
        case 'retrieval': return '#3b82f6'
        case 'rehearsal': return '#10b981'
        case 'elaboration': return '#f59e0b'
        case 'semantic_linking': return '#8b5cf6'
        default: return '#6b7280'
      }
    })
    .style('stroke', '#fff')
    .style('stroke-width', 2)

  // Event tooltips
  events.append('title')
    .text(d => `${d.type}\n${new Date(d.timestamp).toLocaleString()}\nStrength +${(d.strengthIncrease * 100).toFixed(1)}%`)

  // Event click handler
  events.on('click', (event, d) => {
    decayStore.setCurrentTime(d.timestamp)
  })

  // Draw current time indicator (scrubber)
  const scrubber = g.append('g')
    .attr('class', 'scrubber')
    .attr('transform', `translate(${xScale(playback.value.currentTime)},0)`)

  scrubber.append('line')
    .attr('y1', 0)
    .attr('y2', height)
    .style('stroke', '#ef4444')
    .style('stroke-width', 2)

  scrubber.append('circle')
    .attr('cy', height / 2)
    .attr('r', 8)
    .style('fill', '#ef4444')
    .style('cursor', 'ew-resize')
    .attr('aria-label', 'Timeline scrubber - drag to change time')

  // Scrubber drag behavior
  const drag = d3.drag<SVGCircleElement, unknown>()
    .on('drag', (event) => {
      const x = Math.max(0, Math.min(width, event.x))
      const timestamp = xScale.invert(x).getTime()

      scrubber.attr('transform', `translate(${x},0)`)
      debouncedSetCurrentTime(timestamp)
    })

  scrubber.select('circle').call(drag as any)

  // Click on timeline to jump
  g.append('rect')
    .attr('class', 'click-overlay')
    .attr('x', 0)
    .attr('y', 0)
    .attr('width', width)
    .attr('height', height)
    .style('fill', 'transparent')
    .style('cursor', 'pointer')
    .on('click', (event) => {
      const [x] = d3.pointer(event)
      const timestamp = xScale.invert(x).getTime()
      decayStore.setCurrentTime(timestamp)
    })
}

function updateScrubber(): void {
  if (!svg || !hasData.value) return

  const container = timelineContainer.value
  if (!container) return

  const margin = { top: 20, right: 20, bottom: 40, left: 20 }
  const width = container.clientWidth - margin.left - margin.right

  const xScale = d3.scaleTime()
    .domain([timeRangeBounds.value.min, timeRangeBounds.value.max])
    .range([0, width])

  svg.select('.scrubber')
    .attr('transform', `translate(${xScale(playback.value.currentTime)},0)`)
}

// Watch for playback time changes
watch(() => playback.value.currentTime, () => {
  updateScrubber()
})

// Watch for data changes
watch([filteredHistoricalData, filteredConsolidationEvents], () => {
  createTimeline()
})

onMounted(() => {
  createTimeline()

  // Set up resize observer
  if (timelineContainer.value) {
    resizeObserver = new ResizeObserver(() => {
      createTimeline()
    })
    resizeObserver.observe(timelineContainer.value)
  }
})

onUnmounted(() => {
  if (resizeObserver && timelineContainer.value) {
    resizeObserver.unobserve(timelineContainer.value)
  }
})
</script>

<style scoped>
.decay-timeline {
  width: 100%;
  min-height: 140px;
}

.timeline-container {
  width: 100%;
  height: 140px;
}

:deep(.x-axis text) {
  color: #4b5563;
  font-size: 0.875rem;
}

:deep(.x-axis path),
:deep(.x-axis line) {
  stroke: #d1d5db;
}

@media (prefers-color-scheme: dark) {
  :deep(.x-axis text) {
    color: #9ca3af;
  }
  :deep(.x-axis path),
  :deep(.x-axis line) {
    stroke: #4b5563;
  }
}

.no-data-message {
  min-height: 140px;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* Responsive adjustments */
@media (max-width: 640px) {
  .timeline-container {
    height: 120px;
  }

  :deep(.x-axis text) {
    font-size: 0.75rem;
  }
}
</style>
