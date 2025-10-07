import axios from 'axios'
import { useToast } from 'vue-toastification'

class EnhancedApiClient {
  constructor() {
    this.baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8003/api'
    this.isConnected = false
    this.connectionStatus = 'unknown'
    this.toast = null // Will be initialized when needed
    
    this.client = axios.create({
      baseURL: this.baseURL,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    })

    this.setupInterceptors()
    this.testConnection()
  }

  initToast() {
    if (!this.toast && typeof window !== 'undefined') {
      this.toast = useToast()
    }
  }

  setupInterceptors() {
    // Request interceptor
    this.client.interceptors.request.use(
      (config) => {
        const token = localStorage.getItem('auth_token')
        if (token) {
          config.headers.Authorization = `Bearer ${token}`
        }
        
        // Add request timestamp for debugging
        config.metadata = { startTime: new Date() }
        
        console.log(`[API] ${config.method?.toUpperCase()} ${config.url}`)
        return config
      },
      (error) => {
        console.error('[API] Request error:', error)
        return Promise.reject(error)
      }
    )

    // Response interceptor
    this.client.interceptors.response.use(
      (response) => {
        const duration = new Date() - response.config.metadata.startTime
        console.log(`[API] ✅ ${response.config.method?.toUpperCase()} ${response.config.url} (${duration}ms)`)
        
        // Mark as connected on successful response
        if (!this.isConnected) {
          this.isConnected = true
          this.connectionStatus = 'connected'
          this.showToast('✅ Connected to Cortex backend', 'success')
        }
        
        return response
      },
      (error) => {
        const duration = error.config?.metadata ? new Date() - error.config.metadata.startTime : 0
        console.error(`[API] ❌ ${error.config?.method?.toUpperCase()} ${error.config?.url} (${duration}ms)`, error)
        
        // Handle connection errors
        if (error.code === 'ECONNREFUSED' || error.code === 'ERR_NETWORK') {
          this.isConnected = false
          this.connectionStatus = 'disconnected'
          this.showToast('❌ Backend connection failed', 'error')
        }
        
        // Handle specific error codes
        if (error.response?.status === 401) {
          localStorage.removeItem('auth_token')
          this.showToast('🔐 Authentication required', 'warning')
          // Don't redirect in library mode
        } else if (error.response?.status === 404) {
          this.showToast('❌ Resource not found', 'error')
        } else if (error.response?.status >= 500) {
          this.showToast('🔧 Server error - please try again', 'error')
        }
        
        return Promise.reject(error)
      }
    )
  }

  showToast(message, type = 'info') {
    this.initToast()
    if (this.toast) {
      this.toast(message, { type })
    } else {
      console.log(`[TOAST] ${type.toUpperCase()}: ${message}`)
    }
  }

  async testConnection() {
    try {
      console.log(`[API] Testing connection to ${this.baseURL}...`)
      const response = await axios.get(this.baseURL.replace('/api', ''), { timeout: 5000 })
      this.isConnected = true
      this.connectionStatus = 'connected'
      console.log('[API] ✅ Backend connection successful:', response.data)
      return true
    } catch (error) {
      this.isConnected = false
      this.connectionStatus = 'failed'
      console.error('[API] ❌ Backend connection failed:', error.message)
      return false
    }
  }

  // Health check endpoint
  async healthCheck() {
    try {
      const response = await this.client.get('/health')
      return {
        status: 'healthy',
        data: response.data,
        connected: true
      }
    } catch (error) {
      return {
        status: 'unhealthy',
        error: error.message,
        connected: false
      }
    }
  }

  // Enhanced content ingestion endpoints
  async uploadFile(file, metadata = {}) {
    const formData = new FormData()
    formData.append('file', file)
    
    if (Object.keys(metadata).length > 0) {
      formData.append('metadata', JSON.stringify(metadata))
    }
    
    try {
      const response = await this.client.post('/ingest/upload', formData, {
        headers: { 
          'Content-Type': 'multipart/form-data'
        },
        onUploadProgress: (progressEvent) => {
          const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total)
          console.log(`[API] Upload progress: ${progress}%`)
        }
      })
      
      this.showToast(`📄 File "${file.name}" uploaded successfully`, 'success')
      return response.data
    } catch (error) {
      this.showToast(`❌ Failed to upload "${file.name}": ${error.message}`, 'error')
      throw error
    }
  }

  async ingestText(title, content, source = 'manual') {
    try {
      const response = await this.client.post('/ingest/text', {
        title,
        content,
        source
      })
      
      this.showToast(`📝 Text "${title}" ingested successfully`, 'success')
      return response.data
    } catch (error) {
      this.showToast(`❌ Failed to ingest text: ${error.message}`, 'error')
      throw error
    }
  }

  async getDocuments(page = 1, limit = 20) {
    try {
      const response = await this.client.get('/documents', {
        params: { page, limit }
      })
      return response.data
    } catch (error) {
      this.showToast('❌ Failed to fetch documents', 'error')
      throw error
    }
  }

  async getDocument(documentId) {
    try {
      const response = await this.client.get(`/documents/${documentId}`)
      return response.data
    } catch (error) {
      this.showToast(`❌ Failed to fetch document ${documentId}`, 'error')
      throw error
    }
  }

  async searchDocuments(query, filters = {}) {
    try {
      const response = await this.client.get('/search', {
        params: { q: query, ...filters }
      })
      return response.data
    } catch (error) {
      this.showToast(`❌ Search failed for "${query}"`, 'error')
      throw error
    }
  }

  async getKnowledgeGraph(filters = {}) {
    try {
      const response = await this.client.get('/knowledge/graph', {
        params: filters
      })
      return response.data
    } catch (error) {
      this.showToast('❌ Failed to fetch knowledge graph', 'error')
      throw error
    }
  }

  async getProcessingStatus(jobId) {
    try {
      const response = await this.client.get(`/processing/status/${jobId}`)
      return response.data
    } catch (error) {
      console.error(`[API] Failed to get processing status for ${jobId}:`, error.message)
      throw error
    }
  }

  // Connection utilities
  getConnectionStatus() {
    return {
      connected: this.isConnected,
      status: this.connectionStatus,
      baseURL: this.baseURL
    }
  }

  async reconnect() {
    this.showToast('🔄 Reconnecting to backend...', 'info')
    const success = await this.testConnection()
    if (success) {
      this.showToast('✅ Reconnected successfully', 'success')
    } else {
      this.showToast('❌ Reconnection failed', 'error')
    }
    return success
  }
}

export default new EnhancedApiClient()