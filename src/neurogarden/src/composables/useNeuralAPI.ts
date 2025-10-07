/**
 * Vue Composable for Neural API Integration
 * Provides reactive state management for API operations
 */

import { ref, computed, onBeforeUnmount } from 'vue'
import { useToast } from 'vue-toastification'
import {
  apiClient,
  type ProcessRequest,
  type ProcessResponse,
  type AnalysisRequest,
  type HealthStatus,
  type PathwayQuery,
  type PathwayResponse
} from '../services/api'
import type { Socket } from 'socket.io-client'

export interface UseNeuralAPIOptions {
  autoConnect?: boolean
  enableWebSocket?: boolean
  onProcessingUpdate?: (data: any) => void
}

export function useNeuralAPI(options: UseNeuralAPIOptions = {}) {
  const toast = useToast()

  // Reactive state
  const isProcessing = ref(false)
  const isConnected = ref(false)
  const currentProgress = ref(0)
  const currentStatus = ref('')
  const lastError = ref<string | null>(null)
  const healthStatus = ref<HealthStatus | null>(null)
  const processedResults = ref<ProcessResponse | null>(null)

  // WebSocket instance
  let socket: Socket | null = null

  /**
   * Check API health status
   */
  async function checkHealth(): Promise<boolean> {
    try {
      const status = await apiClient.healthCheck()
      healthStatus.value = status
      isConnected.value = status.status === 'healthy'

      if (!isConnected.value) {
        toast.warning('Neural API is not fully operational')
      }

      return isConnected.value
    } catch (error) {
      console.error('[Health Check] Failed:', error)
      isConnected.value = false
      healthStatus.value = null
      toast.error('Cannot connect to Neural API')
      return false
    }
  }

  /**
   * Process text through neural engine
   */
  async function processText(
    text: string,
    mode: 'analyze' | 'extract' | 'synthesize' | 'transform' = 'analyze',
    options: Record<string, any> = {}
  ): Promise<ProcessResponse | null> {
    if (!text || text.trim().length === 0) {
      toast.error('Please provide text to process')
      return null
    }

    isProcessing.value = true
    currentProgress.value = 0
    currentStatus.value = 'Initializing processing...'
    lastError.value = null
    processedResults.value = null

    try {
      // Simulate progress updates (real updates would come from WebSocket)
      const progressInterval = setInterval(() => {
        if (currentProgress.value < 90) {
          currentProgress.value += 10
          currentStatus.value = getProgressStatus(currentProgress.value)
        }
      }, 500)

      const request: ProcessRequest = {
        text,
        mode,
        options
      }

      const response = await apiClient.processText(request)

      clearInterval(progressInterval)
      currentProgress.value = 100
      currentStatus.value = 'Processing complete!'
      processedResults.value = response

      toast.success(`Processed successfully! Created ${response.pathways.length} pathways.`)

      return response
    } catch (error: any) {
      console.error('[Process Text] Error:', error)
      lastError.value = error.message
      toast.error(error.message || 'Failed to process text')
      return null
    } finally {
      isProcessing.value = false
    }
  }

  /**
   * Analyze multiple texts
   */
  async function analyzeTexts(
    texts: string[],
    includeSentiment = true
  ): Promise<any> {
    if (!texts || texts.length === 0) {
      toast.error('Please provide texts to analyze')
      return null
    }

    isProcessing.value = true
    currentStatus.value = 'Analyzing texts...'
    lastError.value = null

    try {
      const request: AnalysisRequest = {
        texts,
        include_sentiment: includeSentiment
      }

      const response = await apiClient.analyzeText(request)

      toast.success('Analysis complete!')

      return response
    } catch (error: any) {
      console.error('[Analyze Texts] Error:', error)
      lastError.value = error.message
      toast.error(error.message || 'Failed to analyze texts')
      return null
    } finally {
      isProcessing.value = false
      currentStatus.value = ''
    }
  }

  /**
   * Query pathways
   */
  async function queryPathways(query: PathwayQuery): Promise<PathwayResponse | null> {
    isProcessing.value = true
    lastError.value = null

    try {
      const response = await apiClient.queryPathways(query)
      return response
    } catch (error: any) {
      console.error('[Query Pathways] Error:', error)
      lastError.value = error.message
      toast.error(error.message || 'Failed to query pathways')
      return null
    } finally {
      isProcessing.value = false
    }
  }

  /**
   * Get pathway by ID
   */
  async function getPathway(pathwayId: string): Promise<any> {
    isProcessing.value = true
    lastError.value = null

    try {
      const pathway = await apiClient.getPathway(pathwayId)
      return pathway
    } catch (error: any) {
      console.error('[Get Pathway] Error:', error)
      lastError.value = error.message
      toast.error(error.message || 'Failed to get pathway')
      return null
    } finally {
      isProcessing.value = false
    }
  }

  /**
   * Get concept by ID
   */
  async function getConcept(conceptId: string): Promise<any> {
    isProcessing.value = true
    lastError.value = null

    try {
      const concept = await apiClient.getConcept(conceptId)
      return concept
    } catch (error: any) {
      console.error('[Get Concept] Error:', error)
      lastError.value = error.message
      toast.error(error.message || 'Failed to get concept')
      return null
    } finally {
      isProcessing.value = false
    }
  }

  /**
   * Get taxonomy
   */
  async function getTaxonomy(): Promise<any> {
    isProcessing.value = true
    lastError.value = null

    try {
      const taxonomy = await apiClient.getTaxonomy()
      return taxonomy
    } catch (error: any) {
      console.error('[Get Taxonomy] Error:', error)
      lastError.value = error.message
      toast.error(error.message || 'Failed to get taxonomy')
      return null
    } finally {
      isProcessing.value = false
    }
  }

  /**
   * Get statistics
   */
  async function getStatistics(): Promise<any> {
    isProcessing.value = true
    lastError.value = null

    try {
      const stats = await apiClient.getStatistics()
      return stats
    } catch (error: any) {
      console.error('[Get Statistics] Error:', error)
      lastError.value = error.message
      toast.error(error.message || 'Failed to get statistics')
      return null
    } finally {
      isProcessing.value = false
    }
  }

  /**
   * Initialize WebSocket connection for real-time updates
   */
  function connectWebSocket(): void {
    if (socket?.connected) {
      console.debug('[useNeuralAPI] WebSocket already connected')
      return
    }

    try {
      socket = apiClient.connectWebSocket((data) => {
        // Handle processing updates
        if (data.type === 'progress') {
          currentProgress.value = data.progress || 0
          currentStatus.value = data.status || ''
        } else if (data.type === 'complete') {
          currentProgress.value = 100
          currentStatus.value = 'Complete!'
          toast.success('Processing complete!')
        } else if (data.type === 'error') {
          lastError.value = data.error
          toast.error(data.error || 'Processing error')
        }

        // Call user-provided callback
        if (options.onProcessingUpdate) {
          options.onProcessingUpdate(data)
        }
      })

      isConnected.value = true
      toast.info('Connected to real-time updates')
    } catch (error) {
      console.error('[WebSocket] Connection failed:', error)
      toast.error('Failed to connect for real-time updates')
    }
  }

  /**
   * Disconnect WebSocket
   */
  function disconnectWebSocket(): void {
    apiClient.disconnectWebSocket()
    socket = null
    isConnected.value = false
  }

  /**
   * Get progress status message based on percentage
   */
  function getProgressStatus(progress: number): string {
    if (progress < 20) return 'Initializing neural pathways...'
    if (progress < 40) return 'Extracting concepts...'
    if (progress < 60) return 'Building knowledge graph...'
    if (progress < 80) return 'Analyzing relationships...'
    if (progress < 100) return 'Finalizing processing...'
    return 'Complete!'
  }

  /**
   * Reset state
   */
  function reset(): void {
    isProcessing.value = false
    currentProgress.value = 0
    currentStatus.value = ''
    lastError.value = null
    processedResults.value = null
  }

  // Auto-connect on mount if enabled
  if (options.autoConnect) {
    checkHealth()
  }

  if (options.enableWebSocket) {
    connectWebSocket()
  }

  // Cleanup on unmount
  onBeforeUnmount(() => {
    disconnectWebSocket()
  })

  // Computed properties
  const hasError = computed(() => lastError.value !== null)
  const canProcess = computed(() => isConnected.value && !isProcessing.value)
  const isHealthy = computed(() => healthStatus.value?.status === 'healthy')

  return {
    // State
    isProcessing,
    isConnected,
    currentProgress,
    currentStatus,
    lastError,
    healthStatus,
    processedResults,

    // Computed
    hasError,
    canProcess,
    isHealthy,

    // Methods
    checkHealth,
    processText,
    analyzeTexts,
    queryPathways,
    getPathway,
    getConcept,
    getTaxonomy,
    getStatistics,
    connectWebSocket,
    disconnectWebSocket,
    reset
  }
}