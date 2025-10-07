/**
 * Neural Processing API Client
 * Connects NeuroGarden with Synapse Neural backend (port 8001)
 */

import axios, { type AxiosInstance, AxiosError } from 'axios'
import { io } from 'socket.io-client'
import type { Socket } from 'socket.io-client'
import { apiConfig, API_ENDPOINTS, RETRY_CONFIG, WS_EVENTS } from '../config/api.config'

// Type definitions
export interface ProcessRequest {
  text: string
  mode?: 'analyze' | 'extract' | 'synthesize' | 'transform'
  options?: Record<string, any>
}

export interface NeuralConcept {
  id: string
  label: string
  confidence: number
  category: string
  attributes: Record<string, any>
  position: { start: number; end: number }
}

export interface NeuralPathway {
  id: string
  source_concept: string
  target_concept: string
  relationship_type: string
  strength: number
  pathway_type: string
  metadata: Record<string, any>
}

export interface ProcessResponse {
  request_id: string
  processed_at: string
  concepts: NeuralConcept[]
  pathways: NeuralPathway[]
  summary?: string
  metrics: {
    concept_count: number
    pathway_count: number
    text_length: number
    processing_complexity: number
  }
  processing_time_ms: number
}

export interface AnalysisRequest {
  texts: string[]
  include_sentiment?: boolean
}

export interface AnalysisResult {
  request_id: string
  analyzed_at: string
  text_summaries: string[]
  relationships: any[]
  shared_themes: string[]
  sentiment_analysis?: any
  analysis_time_ms: number
}

export interface HealthStatus {
  status: string
  mode: string
  timestamp: string
}

export interface PathwayInfo {
  id: string
  source_concept: string
  target_concept: string
  relationship_type: string
  strength: number
  pathway_type: string
  metadata: Record<string, any>
}

export interface PathwayQuery {
  concept_id?: string
  relationship_type?: string
  pathway_type?: string
  min_strength?: number
  max_results?: number
}

export interface PathwayResponse {
  pathways: PathwayInfo[]
  total_count: number
  query_time_ms: number
  metadata: Record<string, any>
}

/**
 * Neural API Client Class
 */
class NeuralAPIClient {
  private client: AxiosInstance
  private cortexClient: AxiosInstance
  private socket: Socket | null = null
  private reconnectAttempts = 0

  constructor() {
    // Create axios instance with default config for Neural API
    this.client = axios.create({
      baseURL: apiConfig.neural.baseURL,
      timeout: apiConfig.neural.timeout,
      headers: {
        'Content-Type': 'application/json'
      }
    })

    // Create separate client for Cortex API (content uploads)
    this.cortexClient = axios.create({
      baseURL: 'http://localhost:8080',
      timeout: apiConfig.cortex.timeout,
      headers: {
        'Content-Type': 'application/json'
      }
    })

    // Add request interceptor for logging
    this.client.interceptors.request.use(
      (config) => {
        if (apiConfig.debug.enabled) {
          console.debug(`[Neural API] ${config.method?.toUpperCase()} ${config.url}`)
        }
        return config
      },
      (error) => {
        console.error('[Neural API] Request error:', error)
        return Promise.reject(error)
      }
    )

    // Add response interceptor for error handling
    this.client.interceptors.response.use(
      (response) => {
        if (apiConfig.debug.enabled) {
          console.debug(`[Neural API] Response ${response.status} from ${response.config.url}`)
        }
        return response
      },
      (error) => {
        return this.handleResponseError(error)
      }
    )
  }

  /**
   * Handle API response errors with retry logic
   */
  private async handleResponseError(error: AxiosError, retryCount = 0): Promise<any> {
    const status = error.response?.status
    const code = error.code

    // Check if error is retryable
    const isRetryable =
      (status && RETRY_CONFIG.retryableStatuses.includes(status)) ||
      (code && RETRY_CONFIG.retryableErrors.includes(code))

    if (isRetryable && retryCount < RETRY_CONFIG.maxRetries) {
      const delay = RETRY_CONFIG.retryDelay * (retryCount + 1)
      console.warn(`[Neural API] Retrying request (${retryCount + 1}/${RETRY_CONFIG.maxRetries}) after ${delay}ms`)

      await this.delay(delay)

      // Retry the request
      if (error.config) {
        try {
          return await this.client.request(error.config)
        } catch (retryError) {
          return this.handleResponseError(retryError as AxiosError, retryCount + 1)
        }
      }
    }

    // Format error message
    let message = 'An error occurred processing your request'
    if (error.response) {
      message = error.response.data?.error?.message || error.response.data?.detail || error.response.statusText || message
    } else if (error.code === 'ECONNABORTED') {
      message = 'Request timeout. Please try again.'
    } else if (!error.response) {
      message = 'Neural API is not responding. Please check if the backend is running.'
    }

    console.error('[Neural API] Error:', message, error)
    throw new Error(message)
  }

  /**
   * Delay helper for retry logic
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
  }

  /**
   * Health check endpoint
   */
  async healthCheck(): Promise<HealthStatus> {
    const response = await this.client.get<HealthStatus>(API_ENDPOINTS.neural.health)
    return response.data
  }

  /**
   * Process text through neural engine
   */
  async processText(request: ProcessRequest): Promise<ProcessResponse> {
    const response = await this.client.post<ProcessResponse>(API_ENDPOINTS.neural.process, request)
    return response.data
  }

  /**
   * Analyze text with specified depth
   */
  async analyzeText(request: AnalysisRequest): Promise<AnalysisResult> {
    const response = await this.client.post<AnalysisResult>(API_ENDPOINTS.neural.analyze, request)
    return response.data
  }

  /**
   * Query pathways
   */
  async queryPathways(query: PathwayQuery): Promise<PathwayResponse> {
    const response = await this.client.post<PathwayResponse>(API_ENDPOINTS.neural.pathwaysQuery, query)
    return response.data
  }

  /**
   * Get specific pathway
   */
  async getPathway(pathwayId: string): Promise<PathwayInfo> {
    const response = await this.client.get<PathwayInfo>(`${API_ENDPOINTS.neural.pathways}/${pathwayId}`)
    return response.data
  }

  /**
   * Get specific concept
   */
  async getConcept(conceptId: string): Promise<NeuralConcept> {
    const response = await this.client.get<NeuralConcept>(`${API_ENDPOINTS.neural.concepts}/${conceptId}`)
    return response.data
  }

  /**
   * Get neural taxonomy
   */
  async getTaxonomy(): Promise<any> {
    const response = await this.client.get(API_ENDPOINTS.neural.taxonomy)
    return response.data
  }

  /**
   * Get system statistics
   */
  async getStatistics(): Promise<any> {
    const response = await this.client.get(API_ENDPOINTS.neural.stats)
    return response.data
  }

  /**
   * Initialize WebSocket connection
   */
  connectWebSocket(onUpdate?: (data: any) => void): Socket {
    if (this.socket?.connected) {
      console.debug('[WebSocket] Already connected')
      return this.socket
    }

    console.debug('[WebSocket] Connecting to', apiConfig.neural.wsURL)

    this.socket = io(apiConfig.neural.wsURL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: apiConfig.websocket.reconnectAttempts,
      reconnectionDelay: apiConfig.websocket.reconnectDelay,
      reconnectionDelayMax: 5000
    })

    // Connection events
    this.socket.on(WS_EVENTS.connect, () => {
      console.info('[WebSocket] Connected to Neural API')
      this.reconnectAttempts = 0
    })

    this.socket.on(WS_EVENTS.disconnect, (reason) => {
      console.warn('[WebSocket] Disconnected:', reason)
    })

    this.socket.on(WS_EVENTS.error, (error) => {
      console.error('[WebSocket] Connection error:', error)
      this.reconnectAttempts++

      if (this.reconnectAttempts >= apiConfig.websocket.reconnectAttempts) {
        console.error('[WebSocket] Max reconnection attempts reached')
      }
    })

    // Processing updates
    if (onUpdate) {
      this.socket.on(WS_EVENTS.processingUpdate, onUpdate)
      this.socket.on(WS_EVENTS.processingComplete, onUpdate)
      this.socket.on(WS_EVENTS.processingError, onUpdate)
    }

    return this.socket
  }

  /**
   * Disconnect WebSocket
   */
  disconnectWebSocket(): void {
    if (this.socket) {
      console.debug('[WebSocket] Disconnecting')
      this.socket.disconnect()
      this.socket = null
      this.reconnectAttempts = 0
    }
  }

  /**
   * Check if WebSocket is connected
   */
  isWebSocketConnected(): boolean {
    return this.socket?.connected ?? false
  }

  /**
   * Subscribe to pathway updates
   */
  subscribeToPathway(pathwayId: string, callback: (data: any) => void): void {
    if (!this.socket) {
      throw new Error('WebSocket not connected. Call connectWebSocket() first.')
    }

    this.socket.emit(WS_EVENTS.subscribePathway, { pathway_id: pathwayId })
    this.socket.on(`pathway_update:${pathwayId}`, callback)
  }

  /**
   * Unsubscribe from pathway updates
   */
  unsubscribeFromPathway(pathwayId: string): void {
    if (!this.socket) return

    this.socket.emit(WS_EVENTS.unsubscribePathway, { pathway_id: pathwayId })
    this.socket.off(`pathway_update:${pathwayId}`)
  }
}

// Export singleton instance
export const apiClient = new NeuralAPIClient()

// Export class for testing
export { NeuralAPIClient }