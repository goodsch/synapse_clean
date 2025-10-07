import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { apiClient } from '../services/api.js' // Use main API client (port 8080) not api-enhanced (port 8003)

export const useChatStore = defineStore('chat', () => {
  // State
  const messages = ref([])
  const currentSession = ref(null)
  const sessions = ref([])
  const loading = ref(false)
  const typing = ref(false)
  const error = ref(null)
  const context = ref({})

  // Getters
  const currentMessages = computed(() => {
    return currentSession.value 
      ? messages.value.filter(m => m.session_id === currentSession.value.id)
      : []
  })

  const recentSessions = computed(() => {
    return sessions.value
      .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))
      .slice(0, 10)
  })

  const isSessionActive = computed(() => {
    return currentSession.value !== null
  })

  const messageCount = computed(() => {
    return currentMessages.value.length
  })

  // Actions
  async function createSession(contentId = null) {
    loading.value = true
    error.value = null
    
    try {
      const response = await apiClient.createChatSession(contentId)
      const session = response.data
      
      currentSession.value = session
      sessions.value.unshift(session)
      
      // Clear messages for new session
      messages.value = messages.value.filter(m => m.session_id !== session.id)
      
      return session
    } catch (err) {
      error.value = err.response?.data?.message || 'Failed to create chat session'
      throw err
    } finally {
      loading.value = false
    }
  }

  async function loadSession(sessionId) {
    loading.value = true
    error.value = null
    
    try {
      const response = await apiClient.getChatHistory(sessionId)
      const sessionData = response.data
      
      currentSession.value = sessionData.session
      
      // Replace messages for this session
      messages.value = messages.value.filter(m => m.session_id !== sessionId)
      messages.value.push(...(sessionData.messages || []))
      
      return sessionData
    } catch (err) {
      error.value = err.response?.data?.message || 'Failed to load chat session'
      throw err
    } finally {
      loading.value = false
    }
  }

  async function sendMessage(messageText, messageContext = {}) {
    if (!currentSession.value) {
      await createSession()
    }

    const userMessage = {
      id: Date.now().toString(),
      session_id: currentSession.value.id,
      role: 'user',
      content: messageText,
      timestamp: new Date().toISOString(),
      context: messageContext
    }

    messages.value.push(userMessage)
    typing.value = true
    error.value = null

    try {
      const response = await apiClient.sendMessage(messageText, {
        ...context.value,
        ...messageContext,
        session_id: currentSession.value.id
      })

      const assistantMessage = {
        id: response.data.id || Date.now().toString(),
        session_id: currentSession.value.id,
        role: 'assistant',
        content: response.data.content,
        timestamp: response.data.timestamp || new Date().toISOString(),
        metadata: response.data.metadata
      }

      messages.value.push(assistantMessage)
      
      // Update session timestamp
      if (currentSession.value) {
        currentSession.value.updated_at = new Date().toISOString()
      }

      return assistantMessage
    } catch (err) {
      error.value = err.response?.data?.message || 'Failed to send message'
      
      // Add error message to chat
      const errorMessage = {
        id: Date.now().toString(),
        session_id: currentSession.value.id,
        role: 'system',
        content: 'Sorry, I encountered an error processing your message.',
        timestamp: new Date().toISOString(),
        error: true
      }
      
      messages.value.push(errorMessage)
      throw err
    } finally {
      typing.value = false
    }
  }

  function setContext(newContext) {
    context.value = { ...context.value, ...newContext }
  }

  function clearContext() {
    context.value = {}
  }

  function addMessage(message) {
    messages.value.push(message)
  }

  function removeMessage(messageId) {
    messages.value = messages.value.filter(m => m.id !== messageId)
  }

  function clearMessages() {
    messages.value = messages.value.filter(m => 
      !currentSession.value || m.session_id !== currentSession.value.id
    )
  }

  function closeSession() {
    currentSession.value = null
    clearContext()
  }

  function deleteSession(sessionId) {
    sessions.value = sessions.value.filter(s => s.id !== sessionId)
    messages.value = messages.value.filter(m => m.session_id !== sessionId)
    
    if (currentSession.value?.id === sessionId) {
      currentSession.value = null
    }
  }

  function updateSession(sessionId, updates) {
    const index = sessions.value.findIndex(s => s.id === sessionId)
    if (index !== -1) {
      sessions.value[index] = { ...sessions.value[index], ...updates }
    }
    
    if (currentSession.value?.id === sessionId) {
      currentSession.value = { ...currentSession.value, ...updates }
    }
  }

  function clearError() {
    error.value = null
  }

  // Quick message templates
  async function askAboutContent(contentId, question) {
    const contextData = {
      content_id: contentId,
      type: 'content_query'
    }
    
    return sendMessage(question, contextData)
  }

  async function askAboutSelection(selection, question) {
    const contextData = {
      selection: selection,
      type: 'selection_query'
    }
    
    return sendMessage(question, contextData)
  }

  async function summarizeContent(contentId) {
    const contextData = {
      content_id: contentId,
      type: 'summarization'
    }
    
    return sendMessage('Please provide a summary of this content.', contextData)
  }

  async function explainConcept(concept, contentId = null) {
    const contextData = {
      concept: concept,
      type: 'concept_explanation'
    }
    
    if (contentId) {
      contextData.content_id = contentId
    }
    
    return sendMessage(`Please explain the concept: ${concept}`, contextData)
  }

  return {
    // State
    messages,
    currentSession,
    sessions,
    loading,
    typing,
    error,
    context,
    
    // Getters
    currentMessages,
    recentSessions,
    isSessionActive,
    messageCount,
    
    // Actions
    createSession,
    loadSession,
    sendMessage,
    setContext,
    clearContext,
    addMessage,
    removeMessage,
    clearMessages,
    closeSession,
    deleteSession,
    updateSession,
    clearError,
    
    // Quick actions
    askAboutContent,
    askAboutSelection,
    summarizeContent,
    explainConcept
  }
})