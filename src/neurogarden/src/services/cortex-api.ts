/**
 * Cortex API Client
 * Handles communication with the Node.js Cortex backend (port 8080)
 */

import axios, { type AxiosInstance, AxiosError } from 'axios'
import { apiConfig, API_ENDPOINTS, RETRY_CONFIG } from '../config/api.config'

// Type definitions
export interface Document {
  id: string
  title: string
  content_type: string
  file_path?: string
  metadata: Record<string, any>
  created_at: string
  updated_at: string
}

export interface KnowledgeNode {
  id: string
  label: string
  type: string
  properties: Record<string, any>
}

export interface KnowledgeRelationship {
  id: string
  source: string
  target: string
  type: string
  properties: Record<string, any>
}

export interface KnowledgeGraphData {
  nodes: KnowledgeNode[]
  relationships: KnowledgeRelationship[]
  metadata: {
    node_count: number
    relationship_count: number
    types: string[]
  }
}

export interface PipelineTask {
  id: string
  document_id: string
  task_type: string
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled'
  progress: number
  error_message?: string
  started_at?: string
  completed_at?: string
}

export interface DecayAlert {
  id: string
  pathway_id: string
  entity_id: string
  decay_type: string
  current_strength: number
  threshold: number
  alert_level: 'warning' | 'critical'
  created_at: string
}

export interface SystemMetrics {
  total_documents: number
  total_entities: number
  total_relationships: number
  total_pathways: number
  active_pathways: number
  decaying_pathways: number
  avg_pathway_strength: number
  memory_usage: number
  cpu_usage: number
}

/**
 * Cortex API Client Class
 */
class CortexAPIClient {
  private client: AxiosInstance

  constructor() {
    this.client = axios.create({
      baseURL: apiConfig.cortex.baseURL,
      timeout: apiConfig.cortex.timeout,
      headers: {
        'Content-Type': 'application/json'
      }
    })

    // Request interceptor
    this.client.interceptors.request.use(
      (config) => {
        if (apiConfig.debug.enabled) {
          console.debug(`[Cortex API] ${config.method?.toUpperCase()} ${config.url}`)
        }
        return config
      },
      (error) => {
        console.error('[Cortex API] Request error:', error)
        return Promise.reject(error)
      }
    )

    // Response interceptor with retry logic
    this.client.interceptors.response.use(
      (response) => {
        if (apiConfig.debug.enabled) {
          console.debug(`[Cortex API] Response ${response.status} from ${response.config.url}`)
        }
        return response
      },
      (error) => {
        return this.handleResponseError(error)
      }
    )
  }

  /**
   * Handle API errors with retry logic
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
      console.warn(`[Cortex API] Retrying request (${retryCount + 1}/${RETRY_CONFIG.maxRetries}) after ${delay}ms`)

      await this.delay(delay)

      if (error.config) {
        try {
          return await this.client.request(error.config)
        } catch (retryError) {
          return this.handleResponseError(retryError as AxiosError, retryCount + 1)
        }
      }
    }

    // Format error message
    let message = 'An error occurred communicating with Cortex API'
    if (error.response) {
      message = error.response.data?.error?.message || error.response.statusText || message
    } else if (error.code === 'ECONNABORTED') {
      message = 'Request timeout. Please try again.'
    } else if (!error.response) {
      message = 'Cannot connect to Cortex API. Please check if the backend is running.'
    }

    console.error('[Cortex API] Error:', message, error)
    throw new Error(message)
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
  }

  /**
   * Health check
   */
  async healthCheck(): Promise<any> {
    const response = await this.client.get(API_ENDPOINTS.cortex.health)
    return response.data
  }

  /**
   * Get pipeline status
   */
  async getPipelineStatus(filters?: {
    document_id?: string
    status?: string
    stage?: string
  }): Promise<PipelineTask[]> {
    const response = await this.client.get(API_ENDPOINTS.cortex.pipeline, {
      params: filters
    })
    return response.data.data
  }

  /**
   * Get pipeline stage metrics
   */
  async getPipelineStageMetrics(): Promise<any> {
    const response = await this.client.get(API_ENDPOINTS.cortex.pipelineStages)
    return response.data.data
  }

  /**
   * Get specific pipeline task
   */
  async getPipelineTask(taskId: string): Promise<PipelineTask> {
    const response = await this.client.get(`${API_ENDPOINTS.cortex.pipeline}/${taskId}`)
    return response.data.data
  }

  /**
   * Retry failed pipeline task
   */
  async retryPipelineTask(taskId: string): Promise<PipelineTask> {
    const response = await this.client.post(`${API_ENDPOINTS.cortex.pipeline}/${taskId}/retry`)
    return response.data.data
  }

  /**
   * Cancel pipeline task
   */
  async cancelPipelineTask(taskId: string): Promise<PipelineTask> {
    const response = await this.client.delete(`${API_ENDPOINTS.cortex.pipeline}/${taskId}`)
    return response.data.data
  }

  /**
   * Get knowledge graph data
   */
  async getKnowledgeGraph(filters?: {
    entity_types?: string[]
    relationship_types?: string[]
    limit?: number
  }): Promise<KnowledgeGraphData> {
    const response = await this.client.get(API_ENDPOINTS.cortex.knowledgeGraph, {
      params: filters
    })
    return response.data.data
  }

  /**
   * Search knowledge graph
   */
  async searchKnowledgeGraph(query: string, limit = 20): Promise<KnowledgeNode[]> {
    const response = await this.client.get(API_ENDPOINTS.cortex.knowledgeGraphSearch, {
      params: { query, limit }
    })
    return response.data.data
  }

  /**
   * Get documents
   */
  async getDocuments(filters?: {
    content_type?: string
    search?: string
    limit?: number
    offset?: number
  }): Promise<{ documents: Document[], total: number }> {
    const response = await this.client.get(API_ENDPOINTS.cortex.documents, {
      params: filters
    })
    return {
      documents: response.data.data,
      total: response.data.meta.total
    }
  }

  /**
   * Get specific document
   */
  async getDocument(documentId: string): Promise<Document> {
    const response = await this.client.get(`${API_ENDPOINTS.cortex.documents}/${documentId}`)
    return response.data.data
  }

  /**
   * Search documents
   */
  async searchDocuments(query: string, limit = 20): Promise<Document[]> {
    const response = await this.client.get(API_ENDPOINTS.cortex.documentsSearch, {
      params: { query, limit }
    })
    return response.data.data
  }

  /**
   * Get decay alerts
   */
  async getDecayAlerts(filters?: {
    alert_level?: 'warning' | 'critical'
    limit?: number
  }): Promise<DecayAlert[]> {
    const response = await this.client.get(API_ENDPOINTS.cortex.decayAlerts, {
      params: filters
    })
    return response.data.data
  }

  /**
   * Get decay statistics
   */
  async getDecayStatistics(): Promise<any> {
    const response = await this.client.get(API_ENDPOINTS.cortex.decay)
    return response.data.data
  }

  /**
   * Get system metrics
   */
  async getSystemMetrics(): Promise<SystemMetrics> {
    const response = await this.client.get(API_ENDPOINTS.cortex.monitorMetrics)
    return response.data.data
  }

  /**
   * Get system monitor data
   */
  async getMonitorData(): Promise<any> {
    const response = await this.client.get(API_ENDPOINTS.cortex.monitor)
    return response.data.data
  }
}

// Export singleton instance
export const cortexAPI = new CortexAPIClient()

// Export class for testing
export { CortexAPIClient }