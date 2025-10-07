/**
 * Synapse API Configuration
 * Central configuration for connecting UI to backend services
 */

const API_CONFIG = {
  // Base API URL
  API_BASE_URL: 'http://localhost:8082/api',
  
  // WebSocket URL
  WS_URL: 'ws://localhost:8082',
  
  // API Version
  API_VERSION: 'v1',
  
  // Request timeout (ms)
  REQUEST_TIMEOUT: 30000,
  
  // Retry configuration
  RETRY_ATTEMPTS: 3,
  RETRY_DELAY: 1000,
  
  // Endpoints
  ENDPOINTS: {
    // Pipeline endpoints
    PIPELINE: {
      START: '/pipeline/start',
      STATUS: '/pipeline/status/:id',
      CANCEL: '/pipeline/cancel/:id',
      RESULTS: '/pipeline/results/:id',
      STAGES: '/pipeline/stages'
    },
    
    // Document endpoints
    DOCUMENTS: {
      LIST: '/documents',
      GET: '/documents/:id',
      CREATE: '/documents',
      UPDATE: '/documents/:id',
      DELETE: '/documents/:id',
      UPLOAD: '/documents/upload',
      PROCESS: '/documents/:id/process',
      SEARCH: '/documents/search'
    },
    
    // Knowledge Graph endpoints
    KNOWLEDGE_GRAPH: {
      ENTITIES: '/graph/entities',
      ENTITY: '/graph/entities/:id',
      RELATIONSHIPS: '/graph/relationships',
      RELATIONSHIP: '/graph/relationships/:id',
      QUERY: '/graph/query',
      EXPORT: '/graph/export',
      IMPORT: '/graph/import',
      NEIGHBORS: '/graph/entities/:id/neighbors',
      PATH: '/graph/path'
    },
    
    // Neural Decay endpoints
    DECAY: {
      STATUS: '/decay/status',
      PATHWAYS: '/decay/pathways',
      PATHWAY: '/decay/pathways/:id',
      STRENGTHEN: '/decay/pathways/:id/strengthen',
      PREDICT: '/decay/predict',
      HISTORY: '/decay/history',
      SETTINGS: '/decay/settings'
    },
    
    // Monitoring endpoints
    MONITOR: {
      HEALTH: '/monitor/health',
      METRICS: '/monitor/metrics',
      LOGS: '/monitor/logs',
      STATS: '/monitor/stats',
      ALERTS: '/monitor/alerts'
    },
    
    // Search endpoints
    SEARCH: {
      SEMANTIC: '/search/semantic',
      ENTITIES: '/search/entities',
      DOCUMENTS: '/search/documents',
      SUGGEST: '/search/suggest'
    }
  },
  
  // WebSocket events
  WS_EVENTS: {
    // Connection events
    CONNECT: 'connect',
    DISCONNECT: 'disconnect',
    ERROR: 'error',
    RECONNECT: 'reconnect',
    
    // Pipeline events
    PIPELINE_START: 'pipeline:start',
    PIPELINE_PROGRESS: 'pipeline:progress',
    PIPELINE_COMPLETE: 'pipeline:complete',
    PIPELINE_ERROR: 'pipeline:error',
    PIPELINE_STAGE: 'pipeline:stage',
    
    // Document events
    DOCUMENT_CREATED: 'document:created',
    DOCUMENT_UPDATED: 'document:updated',
    DOCUMENT_DELETED: 'document:deleted',
    DOCUMENT_PROCESSING: 'document:processing',
    
    // Graph events
    ENTITY_CREATED: 'entity:created',
    ENTITY_UPDATED: 'entity:updated',
    ENTITY_DELETED: 'entity:deleted',
    RELATIONSHIP_CREATED: 'relationship:created',
    RELATIONSHIP_UPDATED: 'relationship:updated',
    RELATIONSHIP_DELETED: 'relationship:deleted',
    
    // Decay events
    DECAY_WARNING: 'decay:warning',
    DECAY_CRITICAL: 'decay:critical',
    PATHWAY_STRENGTHENED: 'pathway:strengthened',
    PATHWAY_DECAYED: 'pathway:decayed',
    
    // System events
    SYSTEM_ALERT: 'system:alert',
    SYSTEM_STATUS: 'system:status',
    METRICS_UPDATE: 'metrics:update'
  }
};

/**
 * API Client Class
 * Handles all API communications with proper error handling and retries
 */
class SynapseAPIClient {
  constructor(config = API_CONFIG) {
    this.config = config;
    this.ws = null;
    this.wsReconnectAttempts = 0;
    this.wsMaxReconnectAttempts = 10;
    this.wsReconnectDelay = 1000;
    this.eventHandlers = new Map();
  }
  
  /**
   * Build full URL for an endpoint
   */
  buildUrl(endpoint, params = {}) {
    let url = `${this.config.API_BASE_URL}${endpoint}`;
    
    // Replace path parameters
    Object.keys(params).forEach(key => {
      url = url.replace(`:${key}`, params[key]);
    });
    
    return url;
  }
  
  /**
   * Make HTTP request with retry logic
   */
  async request(method, endpoint, options = {}) {
    const { params = {}, body = null, headers = {}, retries = this.config.RETRY_ATTEMPTS } = options;
    
    const url = this.buildUrl(endpoint, params);
    
    const requestOptions = {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...headers
      }
    };
    
    if (body && method !== 'GET') {
      requestOptions.body = JSON.stringify(body);
    }
    
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), this.config.REQUEST_TIMEOUT);
        
        const response = await fetch(url, {
          ...requestOptions,
          signal: controller.signal
        });
        
        clearTimeout(timeout);
        
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        return await response.json();
      } catch (error) {
        console.error(`Request failed (attempt ${attempt + 1}/${retries + 1}):`, error);
        
        if (attempt < retries) {
          await new Promise(resolve => setTimeout(resolve, this.config.RETRY_DELAY * Math.pow(2, attempt)));
        } else {
          throw error;
        }
      }
    }
  }
  
  /**
   * GET request
   */
  async get(endpoint, params = {}) {
    return this.request('GET', endpoint, { params });
  }
  
  /**
   * POST request
   */
  async post(endpoint, body = {}, params = {}) {
    return this.request('POST', endpoint, { body, params });
  }
  
  /**
   * PUT request
   */
  async put(endpoint, body = {}, params = {}) {
    return this.request('PUT', endpoint, { body, params });
  }
  
  /**
   * DELETE request
   */
  async delete(endpoint, params = {}) {
    return this.request('DELETE', endpoint, { params });
  }
  
  /**
   * Connect to WebSocket
   */
  connectWebSocket() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      console.log('WebSocket already connected');
      return;
    }
    
    console.log('Connecting to WebSocket:', this.config.WS_URL);
    
    this.ws = new WebSocket(this.config.WS_URL);
    
    this.ws.onopen = () => {
      console.log('WebSocket connected');
      this.wsReconnectAttempts = 0;
      this.emit(this.config.WS_EVENTS.CONNECT);
    };
    
    this.ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        console.log('WebSocket message:', data);
        
        if (data.event) {
          this.emit(data.event, data.payload);
        }
      } catch (error) {
        console.error('Failed to parse WebSocket message:', error);
      }
    };
    
    this.ws.onerror = (error) => {
      console.error('WebSocket error:', error);
      this.emit(this.config.WS_EVENTS.ERROR, error);
    };
    
    this.ws.onclose = () => {
      console.log('WebSocket disconnected');
      this.emit(this.config.WS_EVENTS.DISCONNECT);
      
      // Attempt reconnection
      if (this.wsReconnectAttempts < this.wsMaxReconnectAttempts) {
        this.wsReconnectAttempts++;
        const delay = this.wsReconnectDelay * Math.pow(2, this.wsReconnectAttempts - 1);
        
        console.log(`Reconnecting in ${delay}ms (attempt ${this.wsReconnectAttempts}/${this.wsMaxReconnectAttempts})`);
        
        setTimeout(() => {
          this.connectWebSocket();
        }, delay);
      }
    };
  }
  
  /**
   * Disconnect WebSocket
   */
  disconnectWebSocket() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
  
  /**
   * Send WebSocket message
   */
  sendWebSocketMessage(event, payload = {}) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ event, payload }));
    } else {
      console.error('WebSocket not connected');
    }
  }
  
  /**
   * Subscribe to WebSocket event
   */
  on(event, handler) {
    if (!this.eventHandlers.has(event)) {
      this.eventHandlers.set(event, new Set());
    }
    this.eventHandlers.get(event).add(handler);
  }
  
  /**
   * Unsubscribe from WebSocket event
   */
  off(event, handler) {
    if (this.eventHandlers.has(event)) {
      this.eventHandlers.get(event).delete(handler);
    }
  }
  
  /**
   * Emit event to handlers
   */
  emit(event, data = {}) {
    if (this.eventHandlers.has(event)) {
      this.eventHandlers.get(event).forEach(handler => {
        try {
          handler(data);
        } catch (error) {
          console.error(`Error in event handler for ${event}:`, error);
        }
      });
    }
  }
  
  // Convenience methods for common operations
  
  /**
   * Start document processing pipeline
   */
  async startPipeline(documentId, options = {}) {
    return this.post(this.config.ENDPOINTS.PIPELINE.START, {
      documentId,
      ...options
    });
  }
  
  /**
   * Get pipeline status
   */
  async getPipelineStatus(pipelineId) {
    return this.get(this.config.ENDPOINTS.PIPELINE.STATUS, { id: pipelineId });
  }
  
  /**
   * Search documents
   */
  async searchDocuments(query, options = {}) {
    return this.post(this.config.ENDPOINTS.DOCUMENTS.SEARCH, {
      query,
      ...options
    });
  }
  
  /**
   * Query knowledge graph
   */
  async queryGraph(query, options = {}) {
    return this.post(this.config.ENDPOINTS.KNOWLEDGE_GRAPH.QUERY, {
      query,
      ...options
    });
  }
  
  /**
   * Get system health
   */
  async getHealth() {
    return this.get(this.config.ENDPOINTS.MONITOR.HEALTH);
  }
}

// Create and export global API client instance
const synapseAPI = new SynapseAPIClient();

// Auto-connect WebSocket when DOM is ready
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    synapseAPI.connectWebSocket();
  });
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { API_CONFIG, SynapseAPIClient, synapseAPI };
}