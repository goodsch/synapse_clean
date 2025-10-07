/**
 * Vue Composable for Cortex API Integration
 * Provides reactive state management for Cortex operations
 */

import { ref, computed, onBeforeUnmount } from 'vue'
import { useToast } from 'vue-toastification'
import { cortexAPI, type Document, type KnowledgeGraphData, type SystemMetrics } from '../services/cortex-api'

export interface UseCortexAPIOptions {
  autoConnect?: boolean
  onUpdate?: (data: any) => void
}

export function useCortexAPI(options: UseCortexAPIOptions = {}) {
  const toast = useToast()

  // Reactive state
  const isLoading = ref(false)
  const isConnected = ref(false)
  const lastError = ref<string | null>(null)
  const healthStatus = ref<any>(null)

  // Data state
  const documents = ref<Document[]>([])
  const knowledgeGraph = ref<KnowledgeGraphData | null>(null)
  const systemMetrics = ref<SystemMetrics | null>(null)
  const pipelineTasks = ref<any[]>([])
  const decayAlerts = ref<any[]>([])

  /**
   * Check API health status
   */
  async function checkHealth(): Promise<boolean> {
    try {
      const status = await cortexAPI.healthCheck()
      healthStatus.value = status
      isConnected.value = status.status === 'healthy'

      if (!isConnected.value) {
        toast.warning('Cortex API is not fully operational')
      }

      return isConnected.value
    } catch (error) {
      console.error('[Health Check] Failed:', error)
      isConnected.value = false
      healthStatus.value = null
      toast.error('Cannot connect to Cortex API')
      return false
    }
  }

  /**
   * Load documents
   */
  async function loadDocuments(filters?: {
    content_type?: string
    search?: string
    limit?: number
    offset?: number
  }): Promise<Document[] | null> {
    isLoading.value = true
    lastError.value = null

    try {
      const result = await cortexAPI.getDocuments(filters)
      documents.value = result.documents

      return result.documents
    } catch (error: any) {
      console.error('[Load Documents] Error:', error)
      lastError.value = error.message
      toast.error(error.message || 'Failed to load documents')
      return null
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Load knowledge graph
   */
  async function loadKnowledgeGraph(filters?: {
    entity_types?: string[]
    relationship_types?: string[]
    limit?: number
  }): Promise<KnowledgeGraphData | null> {
    isLoading.value = true
    lastError.value = null

    try {
      const data = await cortexAPI.getKnowledgeGraph(filters)
      knowledgeGraph.value = data

      return data
    } catch (error: any) {
      console.error('[Load Knowledge Graph] Error:', error)
      lastError.value = error.message
      toast.error(error.message || 'Failed to load knowledge graph')
      return null
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Search knowledge graph
   */
  async function searchKnowledgeGraph(query: string, limit = 20): Promise<any[] | null> {
    if (!query || query.trim().length === 0) {
      toast.error('Please provide a search query')
      return null
    }

    isLoading.value = true
    lastError.value = null

    try {
      const results = await cortexAPI.searchKnowledgeGraph(query, limit)
      return results
    } catch (error: any) {
      console.error('[Search Knowledge Graph] Error:', error)
      lastError.value = error.message
      toast.error(error.message || 'Failed to search knowledge graph')
      return null
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Get document by ID
   */
  async function getDocument(documentId: string): Promise<Document | null> {
    isLoading.value = true
    lastError.value = null

    try {
      const document = await cortexAPI.getDocument(documentId)
      return document
    } catch (error: any) {
      console.error('[Get Document] Error:', error)
      lastError.value = error.message
      toast.error(error.message || 'Failed to load document')
      return null
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Search documents
   */
  async function searchDocuments(query: string, limit = 20): Promise<Document[] | null> {
    if (!query || query.trim().length === 0) {
      toast.error('Please provide a search query')
      return null
    }

    isLoading.value = true
    lastError.value = null

    try {
      const results = await cortexAPI.searchDocuments(query, limit)
      return results
    } catch (error: any) {
      console.error('[Search Documents] Error:', error)
      lastError.value = error.message
      toast.error(error.message || 'Failed to search documents')
      return null
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Load pipeline tasks
   */
  async function loadPipelineTasks(filters?: {
    document_id?: string
    status?: string
    stage?: string
  }): Promise<any[] | null> {
    isLoading.value = true
    lastError.value = null

    try {
      const tasks = await cortexAPI.getPipelineStatus(filters)
      pipelineTasks.value = tasks

      return tasks
    } catch (error: any) {
      console.error('[Load Pipeline Tasks] Error:', error)
      lastError.value = error.message
      toast.error(error.message || 'Failed to load pipeline tasks')
      return null
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Retry pipeline task
   */
  async function retryPipelineTask(taskId: string): Promise<boolean> {
    isLoading.value = true
    lastError.value = null

    try {
      await cortexAPI.retryPipelineTask(taskId)
      toast.success('Pipeline task queued for retry')

      // Reload tasks
      await loadPipelineTasks()

      return true
    } catch (error: any) {
      console.error('[Retry Pipeline Task] Error:', error)
      lastError.value = error.message
      toast.error(error.message || 'Failed to retry pipeline task')
      return false
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Cancel pipeline task
   */
  async function cancelPipelineTask(taskId: string): Promise<boolean> {
    isLoading.value = true
    lastError.value = null

    try {
      await cortexAPI.cancelPipelineTask(taskId)
      toast.success('Pipeline task cancelled')

      // Reload tasks
      await loadPipelineTasks()

      return true
    } catch (error: any) {
      console.error('[Cancel Pipeline Task] Error:', error)
      lastError.value = error.message
      toast.error(error.message || 'Failed to cancel pipeline task')
      return false
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Load decay alerts
   */
  async function loadDecayAlerts(filters?: {
    alert_level?: 'warning' | 'critical'
    limit?: number
  }): Promise<any[] | null> {
    isLoading.value = true
    lastError.value = null

    try {
      const alerts = await cortexAPI.getDecayAlerts(filters)
      decayAlerts.value = alerts

      return alerts
    } catch (error: any) {
      console.error('[Load Decay Alerts] Error:', error)
      lastError.value = error.message
      toast.error(error.message || 'Failed to load decay alerts')
      return null
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Load system metrics
   */
  async function loadSystemMetrics(): Promise<SystemMetrics | null> {
    isLoading.value = true
    lastError.value = null

    try {
      const metrics = await cortexAPI.getSystemMetrics()
      systemMetrics.value = metrics

      return metrics
    } catch (error: any) {
      console.error('[Load System Metrics] Error:', error)
      lastError.value = error.message
      toast.error(error.message || 'Failed to load system metrics')
      return null
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Reset state
   */
  function reset(): void {
    isLoading.value = false
    lastError.value = null
    documents.value = []
    knowledgeGraph.value = null
    systemMetrics.value = null
    pipelineTasks.value = []
    decayAlerts.value = []
  }

  // Auto-connect on mount if enabled
  if (options.autoConnect) {
    checkHealth()
  }

  // Computed properties
  const hasError = computed(() => lastError.value !== null)
  const hasDocuments = computed(() => documents.value.length > 0)
  const hasKnowledgeGraph = computed(() => knowledgeGraph.value !== null)
  const isHealthy = computed(() => healthStatus.value?.status === 'healthy')
  const documentCount = computed(() => documents.value.length)
  const alertCount = computed(() => decayAlerts.value.length)

  return {
    // State
    isLoading,
    isConnected,
    lastError,
    healthStatus,
    documents,
    knowledgeGraph,
    systemMetrics,
    pipelineTasks,
    decayAlerts,

    // Computed
    hasError,
    hasDocuments,
    hasKnowledgeGraph,
    isHealthy,
    documentCount,
    alertCount,

    // Methods
    checkHealth,
    loadDocuments,
    loadKnowledgeGraph,
    searchKnowledgeGraph,
    getDocument,
    searchDocuments,
    loadPipelineTasks,
    retryPipelineTask,
    cancelPipelineTask,
    loadDecayAlerts,
    loadSystemMetrics,
    reset
  }
}