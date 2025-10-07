import axios from 'axios'

class ApiClient {
  constructor() {
    // Always use dynamic API URL based on current host
    // This ensures it works regardless of how the app is accessed
    const protocol = window.location.protocol
    const hostname = window.location.hostname
    const baseURL = `${protocol}//${hostname}:8080`

    console.log('[ApiClient] Initializing with baseURL:', baseURL)
    console.log('[ApiClient] VITE_API_BASE_URL (ignored for dynamic routing):', import.meta.env.VITE_API_BASE_URL)

    this.client = axios.create({
      baseURL: baseURL,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    })

    // Request interceptor
    this.client.interceptors.request.use(
      (config) => {
        console.log('[ApiClient] Request:', config.method.toUpperCase(), config.baseURL + config.url)
        const token = localStorage.getItem('auth_token')
        if (token) {
          config.headers.Authorization = `Bearer ${token}`
        }
        return config
      },
      (error) => Promise.reject(error)
    )

    // Response interceptor
    this.client.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response?.status === 401) {
          localStorage.removeItem('auth_token')
          window.location.href = '/login'
        }
        return Promise.reject(error)
      }
    )
  }

  // Content ingestion endpoints
  async uploadContent(file, metadata = {}) {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('metadata', JSON.stringify(metadata))

    return this.client.post('/api/v1/ingest/file', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    })
  }

  async getContent(contentId) {
    return this.client.get(`/content/${contentId}`)
  }

  async searchContent(query, filters = {}) {
    const { page = 1, limit = 20, ...otherFilters } = filters
    return this.client.post('/api/v1/search/text', {
      query,
      filters: otherFilters,
      page,
      limit
    })
  }

  async getContentList(page = 1, limit = 20) {
    return this.client.get('/content', { params: { page, limit } })
  }

  // Processing endpoints
  async getProcessingStatus(contentId) {
    return this.client.get(`/processing/${contentId}/status`)
  }

  async triggerProcessing(contentId, layers = []) {
    return this.client.post(`/processing/${contentId}/trigger`, { layers })
  }

  // Knowledge graph endpoints
  async getKnowledgeGraph(contentId, depth = 2) {
    return this.client.get(`/knowledge-graph/${contentId}`, { params: { depth } })
  }

  async getGraphNodes(filters = {}) {
    return this.client.post('/knowledge-graph/nodes', filters)
  }

  async getGraphEdges(nodeIds = []) {
    return this.client.post('/knowledge-graph/edges', { nodeIds })
  }

  // Annotations endpoints
  async createAnnotation(contentId, annotation) {
    return this.client.post(`/content/${contentId}/annotations`, annotation)
  }

  async getAnnotations(contentId) {
    return this.client.get(`/content/${contentId}/annotations`)
  }

  async updateAnnotation(annotationId, updates) {
    return this.client.put(`/annotations/${annotationId}`, updates)
  }

  async deleteAnnotation(annotationId) {
    return this.client.delete(`/annotations/${annotationId}`)
  }

  // AI Chat endpoints
  async sendMessage(message, context = {}) {
    return this.client.post('/chat/message', { message, context })
  }

  async getChatHistory(sessionId) {
    return this.client.get(`/chat/history/${sessionId}`)
  }

  async createChatSession(contentId = null) {
    return this.client.post('/chat/session', { contentId })
  }

  // Reading endpoints
  async getReadingProgress(contentId) {
    return this.client.get(`/reading/${contentId}/progress`)
  }

  async updateReadingProgress(contentId, progress) {
    return this.client.put(`/reading/${contentId}/progress`, progress)
  }

  async getReadingStats() {
    return this.client.get('/reading/stats')
  }

  // Document statistics endpoint
  async getDocumentStats() {
    return this.client.get('/api/v1/documents/stats')
  }

  // Search analytics endpoints (Task 5, Task 9)
  async getSearchAnalytics(days = 30, minQueryCount = 2, topN = 10) {
    return this.client.get('/api/v1/analytics/search', {
      params: { days, min_query_count: minQueryCount, top_n: topN }
    })
  }

  async getSearchSuggestions(query, limit = 5) {
    return this.client.get('/api/v1/search/suggest', {
      params: { query, limit }
    })
  }

  async getPopularSearchTerms(days = 7, limit = 5) {
    return this.client.get('/api/v1/analytics/search', {
      params: { days, top_n: limit }
    })
  }
}

const apiClient = new ApiClient()
export default apiClient
export { apiClient }