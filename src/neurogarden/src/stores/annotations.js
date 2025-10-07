import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import apiClient from '../services/api.js'

export const useAnnotationsStore = defineStore('annotations', () => {
  // State
  const annotations = ref([])
  const selectedAnnotation = ref(null)
  const loading = ref(false)
  const error = ref(null)
  const filters = ref({
    type: '',
    tags: [],
    dateRange: null
  })

  // Getters
  const annotationsByContent = computed(() => (contentId) => {
    return annotations.value.filter(annotation => annotation.content_id === contentId)
  })

  const annotationsByType = computed(() => {
    const grouped = {}
    annotations.value.forEach(annotation => {
      if (!grouped[annotation.type]) {
        grouped[annotation.type] = []
      }
      grouped[annotation.type].push(annotation)
    })
    return grouped
  })

  const recentAnnotations = computed(() => {
    return annotations.value
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, 10)
  })

  const filteredAnnotations = computed(() => {
    let filtered = annotations.value

    if (filters.value.type) {
      filtered = filtered.filter(annotation => annotation.type === filters.value.type)
    }

    if (filters.value.tags.length > 0) {
      filtered = filtered.filter(annotation => 
        annotation.tags?.some(tag => filters.value.tags.includes(tag))
      )
    }

    if (filters.value.dateRange) {
      const { start, end } = filters.value.dateRange
      filtered = filtered.filter(annotation => {
        const date = new Date(annotation.created_at)
        return date >= start && date <= end
      })
    }

    return filtered
  })

  const annotationTypes = computed(() => {
    return [...new Set(annotations.value.map(a => a.type))]
  })

  const allTags = computed(() => {
    const tags = new Set()
    annotations.value.forEach(annotation => {
      annotation.tags?.forEach(tag => tags.add(tag))
    })
    return Array.from(tags)
  })

  // Actions
  async function fetchAnnotations(contentId) {
    loading.value = true
    error.value = null
    
    try {
      const response = await apiClient.getAnnotations(contentId)
      const contentAnnotations = response.data.annotations || []
      
      // Replace annotations for this content
      annotations.value = annotations.value.filter(a => a.content_id !== contentId)
      annotations.value.push(...contentAnnotations)
      
      return contentAnnotations
    } catch (err) {
      error.value = err.response?.data?.message || 'Failed to fetch annotations'
      throw err
    } finally {
      loading.value = false
    }
  }

  async function createAnnotation(contentId, annotationData) {
    loading.value = true
    error.value = null
    
    try {
      const response = await apiClient.createAnnotation(contentId, annotationData)
      const newAnnotation = response.data
      annotations.value.push(newAnnotation)
      return newAnnotation
    } catch (err) {
      error.value = err.response?.data?.message || 'Failed to create annotation'
      throw err
    } finally {
      loading.value = false
    }
  }

  async function updateAnnotation(annotationId, updates) {
    loading.value = true
    error.value = null
    
    try {
      const response = await apiClient.updateAnnotation(annotationId, updates)
      const updatedAnnotation = response.data
      
      const index = annotations.value.findIndex(a => a.id === annotationId)
      if (index !== -1) {
        annotations.value[index] = updatedAnnotation
      }
      
      return updatedAnnotation
    } catch (err) {
      error.value = err.response?.data?.message || 'Failed to update annotation'
      throw err
    } finally {
      loading.value = false
    }
  }

  async function deleteAnnotation(annotationId) {
    loading.value = true
    error.value = null
    
    try {
      await apiClient.deleteAnnotation(annotationId)
      annotations.value = annotations.value.filter(a => a.id !== annotationId)
      
      if (selectedAnnotation.value?.id === annotationId) {
        selectedAnnotation.value = null
      }
    } catch (err) {
      error.value = err.response?.data?.message || 'Failed to delete annotation'
      throw err
    } finally {
      loading.value = false
    }
  }

  function selectAnnotation(annotation) {
    selectedAnnotation.value = annotation
  }

  function clearSelection() {
    selectedAnnotation.value = null
  }

  function updateFilters(newFilters) {
    filters.value = { ...filters.value, ...newFilters }
  }

  function clearFilters() {
    filters.value = {
      type: '',
      tags: [],
      dateRange: null
    }
  }

  function addAnnotation(annotation) {
    if (!annotations.value.find(a => a.id === annotation.id)) {
      annotations.value.push(annotation)
    }
  }

  function removeAnnotation(annotationId) {
    annotations.value = annotations.value.filter(a => a.id !== annotationId)
    if (selectedAnnotation.value?.id === annotationId) {
      selectedAnnotation.value = null
    }
  }

  function clearError() {
    error.value = null
  }

  // Annotation creation helpers
  function createHighlightAnnotation(contentId, selection, note = '') {
    return createAnnotation(contentId, {
      type: 'highlight',
      selection,
      note,
      tags: [],
      position: {
        start: selection.start,
        end: selection.end,
        text: selection.text
      }
    })
  }

  function createNoteAnnotation(contentId, position, note, tags = []) {
    return createAnnotation(contentId, {
      type: 'note',
      note,
      tags,
      position
    })
  }

  function createBookmarkAnnotation(contentId, position, title = '') {
    return createAnnotation(contentId, {
      type: 'bookmark',
      title: title || 'Bookmark',
      position
    })
  }

  return {
    // State
    annotations,
    selectedAnnotation,
    loading,
    error,
    filters,
    
    // Getters
    annotationsByContent,
    annotationsByType,
    recentAnnotations,
    filteredAnnotations,
    annotationTypes,
    allTags,
    
    // Actions
    fetchAnnotations,
    createAnnotation,
    updateAnnotation,
    deleteAnnotation,
    selectAnnotation,
    clearSelection,
    updateFilters,
    clearFilters,
    addAnnotation,
    removeAnnotation,
    clearError,
    
    // Helpers
    createHighlightAnnotation,
    createNoteAnnotation,
    createBookmarkAnnotation
  }
})