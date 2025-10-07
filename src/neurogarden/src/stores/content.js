import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import apiClient from '../services/api.js'

export const useContentStore = defineStore('content', () => {
  // State
  const contents = ref([])
  const currentContent = ref(null)
  const loading = ref(false)
  const error = ref(null)
  const searchResults = ref([])
  const searchQuery = ref('')
  const filters = ref({})
  const processingStatus = ref({})
  const statistics = ref({
    total_documents: 0,
    total_words: 0,
    total_annotations: 0
  })

  // Getters
  const contentById = computed(() => (id) => {
    return contents.value.find(content => content.id === id)
  })

  const isProcessing = computed(() => (contentId) => {
    const status = processingStatus.value[contentId]
    return status && status.status === 'processing'
  })

  const processedContents = computed(() => {
    return contents.value.filter(content => content.processing_complete)
  })

  const recentContents = computed(() => {
    return contents.value
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, 10)
  })

  // Actions
  async function fetchContents(page = 1, limit = 20) {
    loading.value = true
    error.value = null

    try {
      console.log('[ContentStore] Fetching contents from API...')
      const response = await apiClient.getContentList(page, limit)
      console.log('[ContentStore] API Response:', response.data)
      console.log('[ContentStore] Contents received:', response.data.contents.length)
      if (page === 1) {
        contents.value = response.data.contents
      } else {
        contents.value.push(...response.data.contents)
      }
      console.log('[ContentStore] Store updated with:', contents.value)
      return response.data
    } catch (err) {
      console.error('[ContentStore] API Error:', err)
      error.value = err.response?.data?.message || 'Failed to fetch contents'
      throw err
    } finally {
      loading.value = false
    }
  }

  async function fetchContent(id) {
    loading.value = true
    error.value = null
    
    try {
      const response = await apiClient.getContent(id)
      currentContent.value = response.data
      
      // Update in contents array if exists
      const index = contents.value.findIndex(c => c.id === id)
      if (index !== -1) {
        contents.value[index] = response.data
      }
      
      return response.data
    } catch (err) {
      error.value = err.response?.data?.message || 'Failed to fetch content'
      throw err
    } finally {
      loading.value = false
    }
  }

  async function uploadContent(file, metadata = {}) {
    loading.value = true
    error.value = null

    try {
      const response = await apiClient.uploadContent(file, metadata)
      const newContent = response.data
      contents.value.unshift(newContent)

      // Start polling for processing status
      pollProcessingStatus(newContent.id)

      // Fetch updated statistics after successful upload
      await fetchStatistics()

      return newContent
    } catch (err) {
      error.value = err.response?.data?.message || 'Failed to upload content'
      throw err
    } finally {
      loading.value = false
    }
  }

  async function searchContent(query, searchFilters = {}) {
    loading.value = true
    error.value = null
    searchQuery.value = query
    filters.value = searchFilters
    
    try {
      const response = await apiClient.searchContent(query, searchFilters)
      searchResults.value = response.data.results
      return response.data
    } catch (err) {
      error.value = err.response?.data?.message || 'Search failed'
      throw err
    } finally {
      loading.value = false
    }
  }

  async function pollProcessingStatus(contentId) {
    try {
      const response = await apiClient.getProcessingStatus(contentId)
      const status = response.data
      
      processingStatus.value[contentId] = status
      
      if (status.status === 'processing') {
        // Poll again in 2 seconds
        setTimeout(() => pollProcessingStatus(contentId), 2000)
      } else if (status.status === 'completed') {
        // Update content in store
        await fetchContent(contentId)
      }
    } catch (err) {
      console.error('Failed to poll processing status:', err)
    }
  }

  async function triggerProcessing(contentId, layers = []) {
    try {
      const response = await apiClient.triggerProcessing(contentId, layers)
      pollProcessingStatus(contentId)
      return response.data
    } catch (err) {
      error.value = err.response?.data?.message || 'Failed to trigger processing'
      throw err
    }
  }

  function clearSearch() {
    searchResults.value = []
    searchQuery.value = ''
    filters.value = {}
  }

  function setCurrentContent(content) {
    currentContent.value = content
  }

  function clearCurrentContent() {
    currentContent.value = null
  }

  function clearError() {
    error.value = null
  }

  async function fetchStatistics() {
    try {
      const response = await apiClient.getDocumentStats()
      statistics.value = response.data
      return response.data
    } catch (err) {
      console.error('Failed to fetch statistics:', err)
      // Don't throw - statistics are not critical
    }
  }

  // WebSocket handlers for real-time updates
  function addDocument(document) {
    // Add to beginning of array
    contents.value.unshift(document)
    // Update statistics
    statistics.value.total_documents += 1
  }

  function removeDocument(documentId) {
    const index = contents.value.findIndex(c => c.id === documentId)
    if (index !== -1) {
      contents.value.splice(index, 1)
      // Update statistics
      statistics.value.total_documents -= 1
    }
  }

  function updateDocument(document) {
    const index = contents.value.findIndex(c => c.id === document.id)
    if (index !== -1) {
      contents.value[index] = document
    } else {
      // Add if not found
      contents.value.push(document)
    }
    // Update current content if it's the same document
    if (currentContent.value?.id === document.id) {
      currentContent.value = document
    }
  }

  function updateStatistics(stats) {
    statistics.value = { ...statistics.value, ...stats }
  }

  return {
    // State
    contents,
    currentContent,
    loading,
    error,
    searchResults,
    searchQuery,
    filters,
    processingStatus,
    statistics,

    // Getters
    contentById,
    isProcessing,
    processedContents,
    recentContents,

    // Actions
    fetchContents,
    fetchContent,
    uploadContent,
    searchContent,
    triggerProcessing,
    clearSearch,
    setCurrentContent,
    clearCurrentContent,
    clearError,
    fetchStatistics,
    addDocument, // WebSocket
    removeDocument, // WebSocket
    updateDocument, // WebSocket
    updateStatistics // WebSocket
  }
})