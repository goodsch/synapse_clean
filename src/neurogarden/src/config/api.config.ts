/**
 * API Configuration
 * Centralized configuration for all API endpoints and settings
 */

export interface APIConfig {
  neural: {
    baseURL: string
    wsURL: string
    timeout: number
  }
  cortex: {
    baseURL: string
    wsURL: string
    timeout: number
  }
  websocket: {
    reconnectAttempts: number
    reconnectDelay: number
    heartbeatInterval: number
  }
  features: {
    analytics: boolean
    chat: boolean
    knowledgeGraph: boolean
    annotations: boolean
    neuralOverlay: boolean
    realtimeUpdates: boolean
  }
  debug: {
    enabled: boolean
    logLevel: 'debug' | 'info' | 'warn' | 'error'
  }
}

// Environment variable helpers with fallbacks
const getEnvVar = (key: string, defaultValue: string): string => {
  return import.meta.env[key] || defaultValue
}

const getEnvBool = (key: string, defaultValue: boolean): boolean => {
  const value = import.meta.env[key]
  if (value === undefined) return defaultValue
  return value === 'true' || value === '1'
}

const getEnvNumber = (key: string, defaultValue: number): number => {
  const value = import.meta.env[key]
  if (value === undefined) return defaultValue
  const parsed = parseInt(value, 10)
  return isNaN(parsed) ? defaultValue : parsed
}

/**
 * API Configuration
 */
export const apiConfig: APIConfig = {
  neural: {
    baseURL: getEnvVar('VITE_NEURAL_API_URL', 'http://localhost:8001'),
    wsURL: getEnvVar('VITE_NEURAL_WS_URL', 'ws://localhost:8001'),
    timeout: getEnvNumber('VITE_API_TIMEOUT', 30000)
  },
  cortex: {
    baseURL: getEnvVar('VITE_API_BASE_URL', 'http://localhost:8080/api/ui'),
    wsURL: getEnvVar('VITE_WS_BASE_URL', 'ws://localhost:8080'),
    timeout: getEnvNumber('VITE_API_TIMEOUT', 30000)
  },
  websocket: {
    reconnectAttempts: getEnvNumber('VITE_WS_RECONNECT_ATTEMPTS', 5),
    reconnectDelay: getEnvNumber('VITE_WS_RECONNECT_DELAY', 1000),
    heartbeatInterval: 30000 // 30 seconds
  },
  features: {
    analytics: getEnvBool('VITE_ENABLE_ANALYTICS', false),
    chat: getEnvBool('VITE_ENABLE_CHAT', true),
    knowledgeGraph: getEnvBool('VITE_ENABLE_KNOWLEDGE_GRAPH', true),
    annotations: getEnvBool('VITE_ENABLE_ANNOTATIONS', true),
    neuralOverlay: getEnvBool('VITE_ENABLE_NEURAL_OVERLAY', true),
    realtimeUpdates: getEnvBool('VITE_ENABLE_REALTIME_UPDATES', true)
  },
  debug: {
    enabled: getEnvBool('VITE_DEBUG_MODE', false),
    logLevel: (getEnvVar('VITE_LOG_LEVEL', 'info') as 'debug' | 'info' | 'warn' | 'error')
  }
}

/**
 * API Endpoints
 */
export const API_ENDPOINTS = {
  // Neural API (Python FastAPI - port 8001)
  neural: {
    health: '/health',
    process: '/neural/process',
    analyze: '/neural/analyze',
    pathways: '/neural/pathways',
    pathwaysQuery: '/neural/pathways/query',
    concepts: '/neural/concepts',
    taxonomy: '/neural/taxonomy',
    stats: '/neural/stats'
  },

  // Cortex API (Node.js Express - port 8080)
  cortex: {
    health: '/health',
    pipeline: '/pipeline',
    pipelineStages: '/pipeline/stages',
    knowledgeGraph: '/knowledge-graph',
    knowledgeGraphSearch: '/knowledge-graph/search',
    documents: '/documents',
    documentsSearch: '/documents/search',
    decay: '/decay',
    decayAlerts: '/decay/alerts',
    monitor: '/monitor',
    monitorMetrics: '/monitor/metrics'
  }
}

/**
 * WebSocket Events
 */
export const WS_EVENTS = {
  // Client events
  connect: 'connect',
  disconnect: 'disconnect',
  error: 'connect_error',

  // Neural processing events
  processingUpdate: 'processing_update',
  processingComplete: 'processing_complete',
  processingError: 'processing_error',

  // Cortex events
  documentChange: 'document_change',
  entityUpdate: 'entity_update',
  relationshipChange: 'relationship_change',
  decayAlert: 'decay_alert',
  systemHealth: 'system_health',

  // Pathway events
  pathwayUpdate: 'pathway_update',
  pathwayDecay: 'pathway_decay',

  // Subscription events
  subscribePathway: 'subscribe_pathway',
  unsubscribePathway: 'unsubscribe_pathway'
}

/**
 * HTTP Status Codes
 */
export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  NO_CONTENT: 204,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UNPROCESSABLE_ENTITY: 422,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
  SERVICE_UNAVAILABLE: 503
}

/**
 * Request retry configuration
 */
export const RETRY_CONFIG = {
  maxRetries: 3,
  retryDelay: 1000,
  retryableStatuses: [408, 429, 500, 502, 503, 504],
  retryableErrors: ['ECONNABORTED', 'ENOTFOUND', 'ENETUNREACH', 'ETIMEDOUT']
}

export default apiConfig