<template>
  <div class="decay-chart">
    <div ref="chartContainer" class="chart-container" role="img" :aria-label="chartAriaLabel"></div>
    <div v-if="!hasData" class="no-data-message text-center text-gray-500 dark:text-gray-400 py-12">
      No decay data available
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import * as d3 from 'd3'
import { useDecayStore } from '@/stores/decay'
import { storeToRefs } from 'pinia'

const decayStore = useDecayStore()
const { filteredHistoricalData, predictions, decayTypes, playback } = storeToRefs(decayStore)

const chartContainer = ref<HTMLElement | null>(null)
let svg: d3.Selection<SVGSVGElement, unknown, null, undefined> | null = null
let tooltip: d3.Selection<HTMLDivElement, unknown, null, undefined> | null = null
let resizeObserver: ResizeObserver | null = null
let zoom: d3.ZoomBehavior<SVGSVGElement, unknown> | null = null

const DECAY_THRESHOLD = 0.2 // Threshold below which pathway is removed (20%)

const hasData = computed(() => filteredHistoricalData.value.length > 0)

const chartAriaLabel = computed(() => {
  if (!hasData.value) return 'Empty decay chart'
  const activeTypes = Object.entries(decayTypes.value)
    .filter(([, active]) => active)
    .map(([type]) => type)
    .join(', ')
  return `Decay chart showing ${activeTypes} over time`
})

const decayColors = {
  temporal: '#3b82f6',    // blue
  usage: '#10b981',       // green
  semantic: '#f59e0b',    // amber
  confidence: '#8b5cf6'   // purple
}

function createChart(): void {
  if (!chartContainer.value || !hasData.value) return

  // Clear existing SVG and tooltip
  d3.select(chartContainer.value).selectAll('*').remove()

  const container = chartContainer.value
  const margin = { top: 20, right: 120, bottom: 50, left: 60 }
  const width = container.clientWidth - margin.left - margin.right
  const height = 400 - margin.top - margin.bottom

  // Create SVG
  svg = d3.select(container)
    .append('svg')
    .attr('width', width + margin.left + margin.right)
    .attr('height', height + margin.top + margin.bottom)
    .attr('role', 'img')

  const g = svg.append('g')
    .attr('transform', `translate(${margin.left},${margin.top})`)

  // Create tooltip
  tooltip = d3.select('body')
    .append('div')
    .attr('class', 'decay-chart-tooltip')
    .style('position', 'absolute')
    .style('visibility', 'hidden')
    .style('background-color', 'rgba(0, 0, 0, 0.9)')
    .style('color', 'white')
    .style('padding', '8px 12px')
    .style('border-radius', '6px')
    .style('font-size', '12px')
    .style('pointer-events', 'none')
    .style('z-index', '1000')

  // Create scales
  const xExtent = d3.extent(filteredHistoricalData.value, d => d.timestamp) as [number, number]
  const xScale = d3.scaleTime()
    .domain(xExtent)
    .range([0, width])

  const yScale = d3.scaleLinear()
    .domain([0, 1])
    .range([height, 0])

  // Create axes
  const xAxis = d3.axisBottom(xScale)
    .ticks(8)
    .tickFormat(d3.timeFormat('%b %d') as any)

  const yAxis = d3.axisLeft(yScale)
    .ticks(10)
    .tickFormat(d => `${(d as number * 100).toFixed(0)}%`)

  g.append('g')
    .attr('class', 'x-axis')
    .attr('transform', `translate(0,${height})`)
    .call(xAxis)
    .selectAll('text')
    .style('fill', 'currentColor')

  g.append('g')
    .attr('class', 'y-axis')
    .call(yAxis)
    .selectAll('text')
    .style('fill', 'currentColor')

  g.selectAll('.x-axis path, .x-axis line, .y-axis path, .y-axis line')
    .style('stroke', 'currentColor')

  // Add axis labels
  g.append('text')
    .attr('class', 'x-label')
    .attr('text-anchor', 'middle')
    .attr('x', width / 2)
    .attr('y', height + 40)
    .style('fill', 'currentColor')
    .text('Time')

  g.append('text')
    .attr('class', 'y-label')
    .attr('text-anchor', 'middle')
    .attr('transform', 'rotate(-90)')
    .attr('y', -45)
    .attr('x', -height / 2)
    .style('fill', 'currentColor')
    .text('Strength (%)')

  // Draw threshold line
  g.append('line')
    .attr('class', 'threshold-line')
    .attr('x1', 0)
    .attr('x2', width)
    .attr('y1', yScale(DECAY_THRESHOLD))
    .attr('y2', yScale(DECAY_THRESHOLD))
    .style('stroke', '#ef4444')
    .style('stroke-width', 2)
    .style('stroke-dasharray', '5,5')

  g.append('text')
    .attr('class', 'threshold-label')
    .attr('x', width - 10)
    .attr('y', yScale(DECAY_THRESHOLD) - 5)
    .attr('text-anchor', 'end')
    .style('fill', '#ef4444')
    .style('font-size', '12px')
    .text('Removal Threshold')

  // Create line generators
  const lineGenerators: Record<string, d3.Line<any>> = {
    temporal: d3.line()
      .x(d => xScale(d.timestamp))
      .y(d => yScale(d.temporalDecay))
      .curve(d3.curveMonotoneX),
    usage: d3.line()
      .x(d => xScale(d.timestamp))
      .y(d => yScale(d.usageDecay))
      .curve(d3.curveMonotoneX),
    semantic: d3.line()
      .x(d => xScale(d.timestamp))
      .y(d => yScale(d.semanticDecay))
      .curve(d3.curveMonotoneX),
    confidence: d3.line()
      .x(d => xScale(d.timestamp))
      .y(d => yScale(d.confidenceDecay))
      .curve(d3.curveMonotoneX)
  }

  // Draw decay curves
  Object.entries(decayTypes.value).forEach(([type, active]) => {
    if (!active) return

    const typedType = type as keyof typeof decayColors

    g.append('path')
      .datum(filteredHistoricalData.value)
      .attr('class', `decay-line decay-line-${type}`)
      .attr('fill', 'none')
      .attr('stroke', decayColors[typedType])
      .attr('stroke-width', 2)
      .attr('d', lineGenerators[type])
  })

  // Draw prediction curves (dashed)
  if (predictions.value.length > 0) {
    const predictionLineGenerators: Record<string, d3.Line<any>> = {
      temporal: d3.line()
        .x(d => xScale(d.timestamp))
        .y(d => yScale(d.temporalDecay))
        .curve(d3.curveMonotoneX),
      usage: d3.line()
        .x(d => xScale(d.timestamp))
        .y(d => yScale(d.usageDecay))
        .curve(d3.curveMonotoneX),
      semantic: d3.line()
        .x(d => xScale(d.timestamp))
        .y(d => yScale(d.semanticDecay))
        .curve(d3.curveMonotoneX),
      confidence: d3.line()
        .x(d => xScale(d.timestamp))
        .y(d => yScale(d.confidenceDecay))
        .curve(d3.curveMonotoneX)
    }

    Object.entries(decayTypes.value).forEach(([type, active]) => {
      if (!active) return

      const typedType = type as keyof typeof decayColors

      g.append('path')
        .datum(predictions.value)
        .attr('class', `prediction-line prediction-line-${type}`)
        .attr('fill', 'none')
        .attr('stroke', decayColors[typedType])
        .attr('stroke-width', 2)
        .attr('stroke-dasharray', '5,5')
        .attr('opacity', 0.6)
        .attr('d', predictionLineGenerators[type])
    })
  }

  // Draw current time indicator
  const currentTimeX = xScale(playback.value.currentTime)
  g.append('line')
    .attr('class', 'current-time-line')
    .attr('x1', currentTimeX)
    .attr('x2', currentTimeX)
    .attr('y1', 0)
    .attr('y2', height)
    .style('stroke', '#ef4444')
    .style('stroke-width', 2)
    .style('stroke-dasharray', '3,3')

  // Add interactive overlay for tooltips
  const overlay = g.append('rect')
    .attr('class', 'overlay')
    .attr('width', width)
    .attr('height', height)
    .style('fill', 'transparent')
    .style('cursor', 'crosshair')

  overlay.on('mousemove', (event) => {
    const [x] = d3.pointer(event)
    const timestamp = xScale.invert(x).getTime()

    // Find closest data point
    const bisect = d3.bisector((d: any) => d.timestamp).left
    const index = bisect(filteredHistoricalData.value, timestamp)
    const dataPoint = filteredHistoricalData.value[index]

    if (dataPoint && tooltip) {
      const activeDecays = Object.entries(decayTypes.value)
        .filter(([, active]) => active)
        .map(([type]) => {
          const value = dataPoint[`${type}Decay` as keyof typeof dataPoint] as number
          const color = decayColors[type as keyof typeof decayColors]
          return `<div style="color: ${color}; margin: 4px 0;">${type}: ${(value * 100).toFixed(1)}%</div>`
        })
        .join('')

      tooltip
        .style('visibility', 'visible')
        .html(`
          <div style="font-weight: bold; margin-bottom: 4px;">${new Date(dataPoint.timestamp).toLocaleString()}</div>
          <div style="margin: 4px 0;">Overall: ${(dataPoint.overallStrength * 100).toFixed(1)}%</div>
          ${activeDecays}
        `)
        .style('left', `${event.pageX + 10}px`)
        .style('top', `${event.pageY - 10}px`)
    }
  })

  overlay.on('mouseout', () => {
    if (tooltip) {
      tooltip.style('visibility', 'hidden')
    }
  })

  // Add legend
  const legend = g.append('g')
    .attr('class', 'legend')
    .attr('transform', `translate(${width + 10}, 0)`)

  let legendY = 0
  Object.entries(decayTypes.value).forEach(([type, active]) => {
    if (!active) return

    const typedType = type as keyof typeof decayColors
    const legendItem = legend.append('g')
      .attr('transform', `translate(0, ${legendY})`)

    legendItem.append('line')
      .attr('x1', 0)
      .attr('x2', 30)
      .attr('y1', 0)
      .attr('y2', 0)
      .style('stroke', decayColors[typedType])
      .style('stroke-width', 2)

    legendItem.append('text')
      .attr('x', 35)
      .attr('y', 4)
      .style('fill', 'currentColor')
      .style('font-size', '12px')
      .text(type)

    legendY += 20
  })

  // Add zoom behavior
  zoom = d3.zoom<SVGSVGElement, unknown>()
    .scaleExtent([0.5, 10])
    .translateExtent([[0, 0], [width, height]])
    .on('zoom', (event) => {
      const transform = event.transform

      // Update scales
      const newXScale = transform.rescaleX(xScale)
      const newYScale = transform.rescaleY(yScale)

      // Update axes
      g.select('.x-axis').call(xAxis.scale(newXScale) as any)
      g.select('.y-axis').call(yAxis.scale(newYScale) as any)

      // Update lines
      Object.entries(decayTypes.value).forEach(([type, active]) => {
        if (!active) return

        const newLineGenerator = d3.line<any>()
          .x(d => newXScale(d.timestamp))
          .y(d => newYScale(d[`${type}Decay`]))
          .curve(d3.curveMonotoneX)

        g.select(`.decay-line-${type}`)
          .attr('d', newLineGenerator(filteredHistoricalData.value))
      })

      // Update threshold line
      g.select('.threshold-line')
        .attr('y1', newYScale(DECAY_THRESHOLD))
        .attr('y2', newYScale(DECAY_THRESHOLD))

      g.select('.threshold-label')
        .attr('y', newYScale(DECAY_THRESHOLD) - 5)

      // Update current time line
      g.select('.current-time-line')
        .attr('x1', newXScale(playback.value.currentTime))
        .attr('x2', newXScale(playback.value.currentTime))
    })

  svg.call(zoom)
}

function updateCurrentTimeLine(): void {
  if (!svg || !hasData.value) return

  const container = chartContainer.value
  if (!container) return

  const margin = { top: 20, right: 120, bottom: 50, left: 60 }
  const width = container.clientWidth - margin.left - margin.right

  const xExtent = d3.extent(filteredHistoricalData.value, d => d.timestamp) as [number, number]
  const xScale = d3.scaleTime()
    .domain(xExtent)
    .range([0, width])

  const currentTimeX = xScale(playback.value.currentTime)

  svg.select('.current-time-line')
    .attr('x1', currentTimeX)
    .attr('x2', currentTimeX)
}

// Watch for data or settings changes
watch([filteredHistoricalData, predictions, decayTypes], () => {
  createChart()
}, { deep: true })

// Watch for playback time changes
watch(() => playback.value.currentTime, () => {
  updateCurrentTimeLine()
})

onMounted(() => {
  createChart()

  // Set up resize observer
  if (chartContainer.value) {
    resizeObserver = new ResizeObserver(() => {
      createChart()
    })
    resizeObserver.observe(chartContainer.value)
  }
})

onUnmounted(() => {
  if (resizeObserver && chartContainer.value) {
    resizeObserver.unobserve(chartContainer.value)
  }

  // Remove tooltip
  if (tooltip) {
    tooltip.remove()
  }
})
</script>

<style scoped>
.decay-chart {
  width: 100%;
  min-height: 400px;
}

.chart-container {
  width: 100%;
  height: 400px;
}

:deep(.x-axis text),
:deep(.y-axis text) {
  color: #4b5563;
  font-size: 0.875rem;
}

:deep(.x-axis path),
:deep(.x-axis line),
:deep(.y-axis path),
:deep(.y-axis line) {
  stroke: #d1d5db;
}

:deep(.x-label),
:deep(.y-label) {
  color: #374151;
  font-size: 0.875rem;
  font-weight: 500;
}

@media (prefers-color-scheme: dark) {
  :deep(.x-axis text),
  :deep(.y-axis text) {
    color: #9ca3af;
  }
  :deep(.x-axis path),
  :deep(.x-axis line),
  :deep(.y-axis path),
  :deep(.y-axis line) {
    stroke: #4b5563;
  }
  :deep(.x-label),
  :deep(.y-label) {
    color: #d1d5db;
  }
}

.no-data-message {
  min-height: 400px;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* Responsive adjustments */
@media (max-width: 768px) {
  .chart-container {
    height: 300px;
  }

  :deep(.legend) {
    transform: translate(0, 320px) !important;
  }
}
</style>
