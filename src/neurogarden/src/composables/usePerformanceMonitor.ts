/**
 * Performance Monitoring Composable for Pathway Visualization (SYNAP-56)
 *
 * Tracks and monitors:
 * - Render performance (initial render, graph layout, zoom/pan FPS)
 * - Memory usage (<50MB target)
 * - API response times (<300ms target)
 * - Bundle size impact
 * - Graph complexity handling (10, 100, 1000 nodes)
 *
 * Performance Targets:
 * - Initial render: <500ms
 * - Graph layout: <200ms for 100 nodes
 * - Zoom/pan: 60 FPS
 * - Memory: <50MB for typical graph
 * - API response: <300ms
 * - Bundle impact: <100KB
 */

import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import type { Ref } from 'vue'

export interface PerformanceMetrics {
  // Render Performance
  initialRenderTime: number
  graphLayoutTime: number
  currentFPS: number
  avgFPS: number
  minFPS: number
  maxFPS: number

  // Memory Metrics
  currentMemory: number
  peakMemory: number
  memoryDelta: number

  // API Metrics
  apiResponseTimes: number[]
  avgApiResponseTime: number
  slowestApiCall: number

  // Graph Complexity
  nodeCount: number
  edgeCount: number
  renderCalls: number

  // Bundle Size (static)
  bundleSize?: number

  // Timestamps
  sessionStart: number
  lastUpdate: number
}

export interface PerformanceWarning {
  type: 'fps' | 'memory' | 'api' | 'render' | 'layout'
  severity: 'warning' | 'critical'
  message: string
  value: number
  threshold: number
  timestamp: number
  recommendation?: string
}

export interface PerformanceMark {
  name: string
  startTime: number
  endTime?: number
  duration?: number
  metadata?: Record<string, any>
}

// Performance thresholds
const THRESHOLDS = {
  INITIAL_RENDER_MS: 500,
  GRAPH_LAYOUT_MS: 200,
  TARGET_FPS: 60,
  MIN_FPS_WARNING: 45,
  MIN_FPS_CRITICAL: 30,
  MEMORY_WARNING_MB: 40,
  MEMORY_CRITICAL_MB: 50,
  API_WARNING_MS: 250,
  API_CRITICAL_MS: 300,
  BUNDLE_SIZE_KB: 100
}

export function usePerformanceMonitor() {
  // Performance metrics state
  const metrics = ref<PerformanceMetrics>({
    initialRenderTime: 0,
    graphLayoutTime: 0,
    currentFPS: 0,
    avgFPS: 0,
    minFPS: 60,
    maxFPS: 60,
    currentMemory: 0,
    peakMemory: 0,
    memoryDelta: 0,
    apiResponseTimes: [],
    avgApiResponseTime: 0,
    slowestApiCall: 0,
    nodeCount: 0,
    edgeCount: 0,
    renderCalls: 0,
    sessionStart: Date.now(),
    lastUpdate: Date.now()
  })

  // Performance warnings
  const warnings = ref<PerformanceWarning[]>([])

  // Active performance marks
  const marks = ref<Map<string, PerformanceMark>>(new Map())

  // FPS tracking
  let fpsFrames: number[] = []
  let lastFrameTime = performance.now()
  let frameCount = 0
  let animationFrameId: number | null = null

  // Memory tracking
  let memoryInterval: number | null = null
  let initialMemory = 0

  /**
   * Start a performance mark
   */
  const startMark = (name: string, metadata?: Record<string, any>): void => {
    const mark: PerformanceMark = {
      name,
      startTime: performance.now(),
      metadata
    }

    marks.value.set(name, mark)

    // Use native Performance API if available
    if (performance.mark) {
      performance.mark(`${name}-start`)
    }
  }

  /**
   * End a performance mark and return duration
   */
  const endMark = (name: string): number => {
    const mark = marks.value.get(name)
    if (!mark) {
      console.warn(`Performance mark "${name}" not found`)
      return 0
    }

    const endTime = performance.now()
    const duration = endTime - mark.startTime

    mark.endTime = endTime
    mark.duration = duration

    // Use native Performance API
    if (performance.mark && performance.measure) {
      performance.mark(`${name}-end`)
      try {
        performance.measure(name, `${name}-start`, `${name}-end`)
      } catch (e) {
        // Ignore measurement errors
      }
    }

    // Update specific metrics
    if (name === 'initial-render') {
      metrics.value.initialRenderTime = duration
      checkThreshold('render', duration, THRESHOLDS.INITIAL_RENDER_MS,
        'Initial render time exceeded target',
        'Consider implementing virtualization or reducing initial node count')
    } else if (name === 'graph-layout') {
      metrics.value.graphLayoutTime = duration
      checkThreshold('layout', duration, THRESHOLDS.GRAPH_LAYOUT_MS,
        'Graph layout computation is slow',
        'Use WebWorkers for layout algorithms or switch to simpler layout')
    }

    marks.value.delete(name)
    return duration
  }

  /**
   * Track API call performance
   */
  const trackAPICall = (endpoint: string, duration: number): void => {
    metrics.value.apiResponseTimes.push(duration)

    // Keep only last 100 API calls
    if (metrics.value.apiResponseTimes.length > 100) {
      metrics.value.apiResponseTimes.shift()
    }

    // Update average
    metrics.value.avgApiResponseTime =
      metrics.value.apiResponseTimes.reduce((a, b) => a + b, 0) /
      metrics.value.apiResponseTimes.length

    // Update slowest
    if (duration > metrics.value.slowestApiCall) {
      metrics.value.slowestApiCall = duration
    }

    // Check thresholds
    checkThreshold('api', duration, THRESHOLDS.API_WARNING_MS,
      `API call to ${endpoint} is slow`,
      'Consider caching, pagination, or optimizing backend query')
  }

  /**
   * Update graph complexity metrics
   */
  const updateGraphMetrics = (nodeCount: number, edgeCount: number): void => {
    metrics.value.nodeCount = nodeCount
    metrics.value.edgeCount = edgeCount

    // Check if graph is too complex
    if (nodeCount > 1000) {
      addWarning('render', 'warning',
        `Large graph with ${nodeCount} nodes may impact performance`,
        nodeCount, 1000,
        'Implement virtualization, clustering, or pagination')
    }
  }

  /**
   * Track render call
   */
  const trackRender = (): void => {
    metrics.value.renderCalls++
  }

  /**
   * Start FPS monitoring
   */
  const startFPSMonitoring = (): void => {
    const measureFPS = () => {
      const now = performance.now()
      const delta = now - lastFrameTime
      lastFrameTime = now

      if (delta > 0) {
        const fps = 1000 / delta
        fpsFrames.push(fps)

        // Keep last 60 frames (1 second at 60fps)
        if (fpsFrames.length > 60) {
          fpsFrames.shift()
        }

        // Update metrics
        metrics.value.currentFPS = Math.round(fps)
        metrics.value.avgFPS = Math.round(
          fpsFrames.reduce((a, b) => a + b, 0) / fpsFrames.length
        )
        metrics.value.minFPS = Math.round(Math.min(...fpsFrames))
        metrics.value.maxFPS = Math.round(Math.max(...fpsFrames))

        // Check FPS thresholds
        if (metrics.value.currentFPS < THRESHOLDS.MIN_FPS_CRITICAL) {
          checkThreshold('fps', metrics.value.currentFPS, THRESHOLDS.MIN_FPS_CRITICAL,
            'Critical FPS drop detected',
            'Reduce node count, disable physics, or implement canvas rendering')
        } else if (metrics.value.currentFPS < THRESHOLDS.MIN_FPS_WARNING) {
          checkThreshold('fps', metrics.value.currentFPS, THRESHOLDS.MIN_FPS_WARNING,
            'FPS below optimal',
            'Consider debouncing zoom/pan or reducing visual effects')
        }
      }

      frameCount++
      animationFrameId = requestAnimationFrame(measureFPS)
    }

    animationFrameId = requestAnimationFrame(measureFPS)
  }

  /**
   * Stop FPS monitoring
   */
  const stopFPSMonitoring = (): void => {
    if (animationFrameId) {
      cancelAnimationFrame(animationFrameId)
      animationFrameId = null
    }
  }

  /**
   * Start memory monitoring
   */
  const startMemoryMonitoring = (): void => {
    // Capture initial memory
    if ('memory' in performance) {
      const memInfo = (performance as any).memory
      initialMemory = memInfo.usedJSHeapSize / 1048576 // Convert to MB
      metrics.value.currentMemory = initialMemory
    }

    // Monitor every 2 seconds
    memoryInterval = window.setInterval(() => {
      if ('memory' in performance) {
        const memInfo = (performance as any).memory
        const currentMB = memInfo.usedJSHeapSize / 1048576

        metrics.value.currentMemory = currentMB
        metrics.value.memoryDelta = currentMB - initialMemory

        if (currentMB > metrics.value.peakMemory) {
          metrics.value.peakMemory = currentMB
        }

        // Check thresholds
        if (currentMB > THRESHOLDS.MEMORY_CRITICAL_MB) {
          checkThreshold('memory', currentMB, THRESHOLDS.MEMORY_CRITICAL_MB,
            'Critical memory usage',
            'Implement node recycling, lazy loading, or reduce graph size')
        } else if (currentMB > THRESHOLDS.MEMORY_WARNING_MB) {
          checkThreshold('memory', currentMB, THRESHOLDS.MEMORY_WARNING_MB,
            'High memory usage',
            'Monitor for memory leaks, implement cleanup on navigation')
        }
      }
    }, 2000)
  }

  /**
   * Stop memory monitoring
   */
  const stopMemoryMonitoring = (): void => {
    if (memoryInterval) {
      clearInterval(memoryInterval)
      memoryInterval = null
    }
  }

  /**
   * Check threshold and add warning if exceeded
   */
  const checkThreshold = (
    type: PerformanceWarning['type'],
    value: number,
    threshold: number,
    message: string,
    recommendation?: string
  ): void => {
    const severity: 'warning' | 'critical' = value > threshold * 1.2 ? 'critical' : 'warning'

    // Don't add duplicate warnings within 5 seconds
    const recentWarning = warnings.value.find(
      w => w.type === type &&
           w.severity === severity &&
           Date.now() - w.timestamp < 5000
    )

    if (!recentWarning) {
      addWarning(type, severity, message, value, threshold, recommendation)
    }
  }

  /**
   * Add performance warning
   */
  const addWarning = (
    type: PerformanceWarning['type'],
    severity: 'warning' | 'critical',
    message: string,
    value: number,
    threshold: number,
    recommendation?: string
  ): void => {
    const warning: PerformanceWarning = {
      type,
      severity,
      message,
      value,
      threshold,
      timestamp: Date.now(),
      recommendation
    }

    warnings.value.push(warning)

    // Keep only last 50 warnings
    if (warnings.value.length > 50) {
      warnings.value.shift()
    }

    // Log to console
    const logFn = severity === 'critical' ? console.error : console.warn
    logFn(`[Performance ${severity}] ${message}`, {
      value,
      threshold,
      recommendation
    })
  }

  /**
   * Clear warnings of a specific type
   */
  const clearWarnings = (type?: PerformanceWarning['type']): void => {
    if (type) {
      warnings.value = warnings.value.filter(w => w.type !== type)
    } else {
      warnings.value = []
    }
  }

  /**
   * Get performance summary
   */
  const getPerformanceSummary = () => {
    const critical = warnings.value.filter(w => w.severity === 'critical')
    const warningCount = warnings.value.filter(w => w.severity === 'warning')

    return {
      status: critical.length > 0 ? 'critical' :
              warningCount.length > 0 ? 'warning' : 'good',
      metrics: {
        render: {
          initialRender: metrics.value.initialRenderTime,
          graphLayout: metrics.value.graphLayoutTime,
          fps: metrics.value.avgFPS,
          target: THRESHOLDS.TARGET_FPS
        },
        memory: {
          current: metrics.value.currentMemory.toFixed(2),
          peak: metrics.value.peakMemory.toFixed(2),
          delta: metrics.value.memoryDelta.toFixed(2),
          target: THRESHOLDS.MEMORY_CRITICAL_MB
        },
        api: {
          avgResponseTime: metrics.value.avgApiResponseTime.toFixed(0),
          slowestCall: metrics.value.slowestApiCall.toFixed(0),
          target: THRESHOLDS.API_CRITICAL_MS
        },
        graph: {
          nodes: metrics.value.nodeCount,
          edges: metrics.value.edgeCount,
          renders: metrics.value.renderCalls
        }
      },
      warnings: {
        critical: critical.length,
        warning: warningCount.length,
        total: warnings.value.length
      },
      recommendations: getOptimizationRecommendations()
    }
  }

  /**
   * Get optimization recommendations based on current metrics
   */
  const getOptimizationRecommendations = (): string[] => {
    const recommendations: string[] = []

    // FPS recommendations
    if (metrics.value.avgFPS < THRESHOLDS.MIN_FPS_WARNING) {
      recommendations.push('Implement canvas rendering for better performance')
      recommendations.push('Add debouncing to zoom/pan handlers')
      recommendations.push('Consider disabling physics for large graphs')
    }

    // Memory recommendations
    if (metrics.value.peakMemory > THRESHOLDS.MEMORY_WARNING_MB) {
      recommendations.push('Implement virtualization for large node counts')
      recommendations.push('Add cleanup handlers for unmounted components')
      recommendations.push('Use lazy loading for node details')
    }

    // API recommendations
    if (metrics.value.avgApiResponseTime > THRESHOLDS.API_WARNING_MS) {
      recommendations.push('Implement request caching for repeated queries')
      recommendations.push('Add pagination for large result sets')
      recommendations.push('Consider using GraphQL for selective field loading')
    }

    // Graph complexity recommendations
    if (metrics.value.nodeCount > 500) {
      recommendations.push('Implement node clustering for better overview')
      recommendations.push('Add level-of-detail rendering')
      recommendations.push('Use WebWorkers for layout computation')
    }

    // Render call recommendations
    if (metrics.value.renderCalls > 100) {
      recommendations.push('Use React.memo or Vue computed for expensive renders')
      recommendations.push('Implement shouldComponentUpdate optimizations')
    }

    return recommendations
  }

  /**
   * Export metrics for reporting
   */
  const exportMetrics = () => {
    return {
      ...metrics.value,
      warnings: warnings.value,
      summary: getPerformanceSummary(),
      timestamp: Date.now()
    }
  }

  /**
   * Reset all metrics
   */
  const reset = (): void => {
    metrics.value = {
      initialRenderTime: 0,
      graphLayoutTime: 0,
      currentFPS: 0,
      avgFPS: 0,
      minFPS: 60,
      maxFPS: 60,
      currentMemory: 0,
      peakMemory: 0,
      memoryDelta: 0,
      apiResponseTimes: [],
      avgApiResponseTime: 0,
      slowestApiCall: 0,
      nodeCount: 0,
      edgeCount: 0,
      renderCalls: 0,
      sessionStart: Date.now(),
      lastUpdate: Date.now()
    }
    warnings.value = []
    marks.value.clear()
    fpsFrames = []
  }

  // Lifecycle
  onMounted(() => {
    startFPSMonitoring()
    startMemoryMonitoring()
  })

  onUnmounted(() => {
    stopFPSMonitoring()
    stopMemoryMonitoring()
  })

  // Computed
  const isPerformanceGood = computed(() => {
    return metrics.value.avgFPS >= THRESHOLDS.MIN_FPS_WARNING &&
           metrics.value.currentMemory < THRESHOLDS.MEMORY_WARNING_MB &&
           metrics.value.avgApiResponseTime < THRESHOLDS.API_WARNING_MS
  })

  const criticalWarnings = computed(() =>
    warnings.value.filter(w => w.severity === 'critical')
  )

  const hasBottlenecks = computed(() =>
    criticalWarnings.value.length > 0 || !isPerformanceGood.value
  )

  return {
    // State
    metrics,
    warnings,
    criticalWarnings,

    // Computed
    isPerformanceGood,
    hasBottlenecks,

    // Methods
    startMark,
    endMark,
    trackAPICall,
    updateGraphMetrics,
    trackRender,
    clearWarnings,
    getPerformanceSummary,
    exportMetrics,
    reset,

    // Constants
    THRESHOLDS
  }
}
