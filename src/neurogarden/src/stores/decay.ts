import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

/**
 * Decay data point representing pathway strength at a specific time
 */
export interface DecayDataPoint {
  timestamp: number
  temporalDecay: number
  usageDecay: number
  semanticDecay: number
  confidenceDecay: number
  overallStrength: number
}

/**
 * Future decay prediction
 */
export interface DecayPrediction {
  timestamp: number
  predictedStrength: number
  temporalDecay: number
  usageDecay: number
  semanticDecay: number
  confidenceDecay: number
}

/**
 * Consolidation event that strengthened the pathway
 */
export interface ConsolidationEvent {
  id: string
  timestamp: number
  type: 'retrieval' | 'rehearsal' | 'elaboration' | 'semantic_linking'
  strengthIncrease: number
  description: string
}

/**
 * Statistical summary of decay behavior
 */
export interface DecayStatistics {
  currentStrength: number
  predicted7d: number
  predicted30d: number
  predicted90d: number
  timeToThreshold: number | null // Days until removal threshold
  consolidationCount: number
  avgDecayRate: number // Percentage per day
  lastConsolidation: number | null
}

/**
 * Time range options for visualization
 */
export type TimeRange = '7d' | '30d' | '90d' | 'all'

/**
 * Playback speed multipliers
 */
export type PlaybackSpeed = 1 | 2 | 5 | 10

/**
 * Decay type toggles
 */
export interface DecayTypes {
  temporal: boolean
  usage: boolean
  semantic: boolean
  confidence: boolean
}

/**
 * Playback state for historical replay
 */
export interface PlaybackState {
  playing: boolean
  currentTime: number // Timestamp
  speed: PlaybackSpeed
}

/**
 * Pinia store for decay visualization state management
 */
export const useDecayStore = defineStore('decay', () => {
  // State
  const pathwayId = ref<string | null>(null)
  const timeRange = ref<TimeRange>('30d')
  const decayTypes = ref<DecayTypes>({
    temporal: true,
    usage: true,
    semantic: true,
    confidence: true
  })
  const playback = ref<PlaybackState>({
    playing: false,
    currentTime: Date.now(),
    speed: 1
  })
  const historicalData = ref<DecayDataPoint[]>([])
  const predictions = ref<DecayPrediction[]>([])
  const consolidationEvents = ref<ConsolidationEvent[]>([])
  const statistics = ref<DecayStatistics>({
    currentStrength: 0,
    predicted7d: 0,
    predicted30d: 0,
    predicted90d: 0,
    timeToThreshold: null,
    consolidationCount: 0,
    avgDecayRate: 0,
    lastConsolidation: null
  })
  const loading = ref(false)
  const error = ref<string | null>(null)

  // Computed
  const filteredHistoricalData = computed(() => {
    if (!historicalData.value.length) return []

    const now = Date.now()
    let cutoffTime: number

    switch (timeRange.value) {
      case '7d':
        cutoffTime = now - 7 * 24 * 60 * 60 * 1000
        break
      case '30d':
        cutoffTime = now - 30 * 24 * 60 * 60 * 1000
        break
      case '90d':
        cutoffTime = now - 90 * 24 * 60 * 60 * 1000
        break
      case 'all':
      default:
        cutoffTime = 0
    }

    return historicalData.value.filter(point => point.timestamp >= cutoffTime)
  })

  const filteredConsolidationEvents = computed(() => {
    if (!consolidationEvents.value.length) return []

    const now = Date.now()
    let cutoffTime: number

    switch (timeRange.value) {
      case '7d':
        cutoffTime = now - 7 * 24 * 60 * 60 * 1000
        break
      case '30d':
        cutoffTime = now - 30 * 24 * 60 * 60 * 1000
        break
      case '90d':
        cutoffTime = now - 90 * 24 * 60 * 60 * 1000
        break
      case 'all':
      default:
        cutoffTime = 0
    }

    return consolidationEvents.value.filter(event => event.timestamp >= cutoffTime)
  })

  const timeRangeBounds = computed(() => {
    if (!filteredHistoricalData.value.length) {
      return { min: Date.now() - 30 * 24 * 60 * 60 * 1000, max: Date.now() }
    }

    const timestamps = filteredHistoricalData.value.map(point => point.timestamp)
    return {
      min: Math.min(...timestamps),
      max: Math.max(...timestamps)
    }
  })

  // Actions
  async function loadDecayData(id: string): Promise<void> {
    loading.value = true
    error.value = null
    pathwayId.value = id

    try {
      // Fetch decay data from API
      const response = await fetch(`/api/pathways/${id}/decay`)

      if (!response.ok) {
        throw new Error(`Failed to load decay data: ${response.statusText}`)
      }

      const data = await response.json()

      historicalData.value = data.historicalData || []
      predictions.value = data.predictions || []
      consolidationEvents.value = data.consolidationEvents || []
      statistics.value = data.statistics || {
        currentStrength: 0,
        predicted7d: 0,
        predicted30d: 0,
        predicted90d: 0,
        timeToThreshold: null,
        consolidationCount: 0,
        avgDecayRate: 0,
        lastConsolidation: null
      }

      // Set playback current time to latest data point
      if (historicalData.value.length > 0) {
        playback.value.currentTime = historicalData.value[historicalData.value.length - 1].timestamp
      }
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Unknown error occurred'
      console.error('Error loading decay data:', err)
    } finally {
      loading.value = false
    }
  }

  function setTimeRange(range: TimeRange): void {
    timeRange.value = range

    // Reset playback to end of new range
    if (filteredHistoricalData.value.length > 0) {
      playback.value.currentTime = filteredHistoricalData.value[filteredHistoricalData.value.length - 1].timestamp
    }
  }

  function toggleDecayType(type: keyof DecayTypes): void {
    decayTypes.value[type] = !decayTypes.value[type]
  }

  function setPlaybackSpeed(speed: PlaybackSpeed): void {
    playback.value.speed = speed
  }

  function togglePlayback(): void {
    playback.value.playing = !playback.value.playing
  }

  function setCurrentTime(timestamp: number): void {
    playback.value.currentTime = timestamp
  }

  function updatePlaybackTime(deltaMs: number): void {
    const scaledDelta = deltaMs * playback.value.speed
    const newTime = playback.value.currentTime + scaledDelta
    const bounds = timeRangeBounds.value

    if (newTime >= bounds.max) {
      playback.value.currentTime = bounds.max
      playback.value.playing = false
    } else if (newTime <= bounds.min) {
      playback.value.currentTime = bounds.min
    } else {
      playback.value.currentTime = newTime
    }
  }

  async function exportData(format: 'csv' | 'json'): Promise<void> {
    if (!pathwayId.value) return

    try {
      const response = await fetch(`/api/pathways/${pathwayId.value}/decay/export?format=${format}`)

      if (!response.ok) {
        throw new Error(`Failed to export data: ${response.statusText}`)
      }

      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `pathway-${pathwayId.value}-decay.${format}`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Export failed'
      console.error('Error exporting decay data:', err)
    }
  }

  function reset(): void {
    pathwayId.value = null
    timeRange.value = '30d'
    decayTypes.value = {
      temporal: true,
      usage: true,
      semantic: true,
      confidence: true
    }
    playback.value = {
      playing: false,
      currentTime: Date.now(),
      speed: 1
    }
    historicalData.value = []
    predictions.value = []
    consolidationEvents.value = []
    statistics.value = {
      currentStrength: 0,
      predicted7d: 0,
      predicted30d: 0,
      predicted90d: 0,
      timeToThreshold: null,
      consolidationCount: 0,
      avgDecayRate: 0,
      lastConsolidation: null
    }
    error.value = null
  }

  return {
    // State
    pathwayId,
    timeRange,
    decayTypes,
    playback,
    historicalData,
    predictions,
    consolidationEvents,
    statistics,
    loading,
    error,

    // Computed
    filteredHistoricalData,
    filteredConsolidationEvents,
    timeRangeBounds,

    // Actions
    loadDecayData,
    setTimeRange,
    toggleDecayType,
    setPlaybackSpeed,
    togglePlayback,
    setCurrentTime,
    updatePlaybackTime,
    exportData,
    reset
  }
})
