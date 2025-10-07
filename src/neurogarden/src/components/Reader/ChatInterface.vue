<template>
  <div class="chat-interface">
    <div class="chat-header">
      <h3>AI Assistant</h3>
      <button class="settings-btn" @click="handleSettings" title="Settings">
        <span>⚙️</span>
      </button>
    </div>

    <div class="chat-messages" ref="messagesContainer">
      <div v-if="messages.length === 0" class="empty-state">
        <div class="icon">💬</div>
        <p>Ask me anything about this document</p>
        <div class="suggestions">
          <button
            v-for="suggestion in suggestions"
            :key="suggestion"
            @click="handleSuggestion(suggestion)"
            class="suggestion-btn"
          >
            {{ suggestion }}
          </button>
        </div>
      </div>

      <div v-else class="message-list">
        <div
          v-for="message in messages"
          :key="message.id"
          class="message"
          :class="message.role"
        >
          <div class="message-avatar">
            {{ message.role === 'user' ? '👤' : '🤖' }}
          </div>
          <div class="message-content">
            <div class="message-text">{{ message.content }}</div>
            <div class="message-time">{{ formatTime(message.timestamp) }}</div>
          </div>
        </div>

        <div v-if="isTyping" class="message assistant typing">
          <div class="message-avatar">🤖</div>
          <div class="message-content">
            <div class="typing-indicator">
              <span></span>
              <span></span>
              <span></span>
            </div>
          </div>
        </div>
      </div>

      <div class="coming-soon-banner">
        <div class="badge">Coming Soon</div>
        <p>Full AI assistant with context-aware responses, document analysis, and citation support</p>
      </div>
    </div>

    <div class="chat-input">
      <textarea
        v-model="inputText"
        @keydown.enter.exact.prevent="handleSend"
        placeholder="Ask about this document..."
        rows="1"
        ref="inputField"
      ></textarea>
      <button
        class="send-btn"
        @click="handleSend"
        :disabled="!inputText.trim()"
      >
        <span>➤</span>
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, nextTick } from 'vue'

/**
 * ChatInterface Component
 *
 * Provides an AI-powered chat interface for asking questions about
 * the document, getting summaries, and exploring related concepts.
 *
 * @component
 * @example
 * <ChatInterface
 *   :messages="chatMessages"
 *   :document-context="currentDoc"
 *   @send-message="handleMessage"
 *   @clear-chat="clearConversation"
 * />
 */

/**
 * Component props
 */
const props = defineProps({
  /**
   * Array of chat messages
   * @type {Array<{id: string, role: 'user'|'assistant', content: string, timestamp: Date}>}
   */
  messages: {
    type: Array,
    default: () => []
  },

  /**
   * Document context for AI responses
   * @type {object}
   */
  documentContext: {
    type: Object,
    default: null
  },

  /**
   * Whether AI is currently typing
   * @type {boolean}
   */
  isTyping: {
    type: Boolean,
    default: false
  }
})

/**
 * Component events
 */
const emit = defineEmits([
  /**
   * Emitted when user sends a message
   * @param {string} message - The message text
   */
  'send-message',

  /**
   * Emitted when user wants to clear chat
   */
  'clear-chat',

  /**
   * Emitted when settings button is clicked
   */
  'settings'
])

/**
 * Input text model
 */
const inputText = ref('')

/**
 * Messages container reference
 */
const messagesContainer = ref(null)

/**
 * Input field reference
 */
const inputField = ref(null)

/**
 * Suggested questions
 */
const suggestions = [
  'Summarize this document',
  'What are the key concepts?',
  'Explain this section',
  'Find related topics'
]

/**
 * Handle send message
 */
const handleSend = () => {
  const text = inputText.value.trim()
  if (!text) return

  emit('send-message', text)
  inputText.value = ''

  nextTick(() => {
    if (messagesContainer.value) {
      messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight
    }
  })
}

/**
 * Handle suggestion click
 * @param {string} suggestion - The clicked suggestion
 */
const handleSuggestion = (suggestion) => {
  inputText.value = suggestion
  handleSend()
}

/**
 * Handle settings button click
 */
const handleSettings = () => {
  emit('settings')
}

/**
 * Format message timestamp
 * @param {Date} timestamp - Message timestamp
 * @returns {string} Formatted time
 */
const formatTime = (timestamp) => {
  if (!timestamp) return ''
  const date = new Date(timestamp)
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}
</script>

<style scoped>
.chat-interface {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: white;
  border-radius: 8px;
  overflow: hidden;
}

.chat-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem;
  border-bottom: 1px solid #e5e7eb;
}

.chat-header h3 {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 600;
  color: #111827;
}

.settings-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  background: #f3f4f6;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
  font-size: 1.125rem;
}

.settings-btn:hover {
  background: #e5e7eb;
  transform: rotate(45deg);
}

.chat-messages {
  flex: 1;
  overflow-y: auto;
  padding: 1rem;
  display: flex;
  flex-direction: column;
}

.empty-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 2rem 1rem;
}

.empty-state .icon {
  font-size: 3rem;
  margin-bottom: 1rem;
  opacity: 0.5;
}

.empty-state p {
  margin: 0.5rem 0 1.5rem;
  color: #6b7280;
}

.suggestions {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  width: 100%;
  max-width: 300px;
}

.suggestion-btn {
  padding: 0.75rem;
  background: #f3f4f6;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
  font-size: 0.875rem;
  color: #374151;
  text-align: left;
}

.suggestion-btn:hover {
  background: #e5e7eb;
  border-color: #3b82f6;
  transform: translateX(4px);
}

.message-list {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.message {
  display: flex;
  gap: 0.75rem;
  animation: slideIn 0.3s ease-out;
}

@keyframes slideIn {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.message-avatar {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.25rem;
}

.message-content {
  flex: 1;
  min-width: 0;
}

.message-text {
  padding: 0.75rem 1rem;
  background: #f3f4f6;
  border-radius: 12px;
  font-size: 0.9375rem;
  line-height: 1.5;
  color: #111827;
  white-space: pre-wrap;
  word-wrap: break-word;
}

.message.user .message-text {
  background: #3b82f6;
  color: white;
  border-radius: 12px 12px 4px 12px;
}

.message.assistant .message-text {
  background: #f3f4f6;
  color: #111827;
  border-radius: 12px 12px 12px 4px;
}

.message-time {
  margin-top: 0.25rem;
  padding: 0 1rem;
  font-size: 0.75rem;
  color: #9ca3af;
}

.typing-indicator {
  padding: 0.75rem 1rem;
  background: #f3f4f6;
  border-radius: 12px 12px 12px 4px;
  display: flex;
  gap: 4px;
}

.typing-indicator span {
  width: 8px;
  height: 8px;
  background: #9ca3af;
  border-radius: 50%;
  animation: typing 1.4s infinite;
}

.typing-indicator span:nth-child(2) {
  animation-delay: 0.2s;
}

.typing-indicator span:nth-child(3) {
  animation-delay: 0.4s;
}

@keyframes typing {
  0%, 60%, 100% {
    transform: translateY(0);
  }
  30% {
    transform: translateY(-10px);
  }
}

.coming-soon-banner {
  margin-top: 1rem;
  padding: 0.75rem;
  background: #f0fdf4;
  border: 1px solid #10b981;
  border-radius: 6px;
  text-align: center;
}

.badge {
  display: inline-block;
  padding: 0.25rem 0.75rem;
  background: #10b981;
  color: white;
  border-radius: 12px;
  font-size: 0.75rem;
  font-weight: 600;
  margin-bottom: 0.25rem;
}

.coming-soon-banner p {
  margin: 0;
  font-size: 0.75rem;
  color: #047857;
}

.chat-input {
  display: flex;
  gap: 0.5rem;
  padding: 1rem;
  border-top: 1px solid #e5e7eb;
  background: white;
}

.chat-input textarea {
  flex: 1;
  min-height: 40px;
  max-height: 120px;
  padding: 0.75rem;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  font-family: inherit;
  font-size: 0.9375rem;
  resize: none;
  outline: none;
  transition: border-color 0.2s;
}

.chat-input textarea:focus {
  border-color: #3b82f6;
}

.send-btn {
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #3b82f6;
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
  font-size: 1.25rem;
}

.send-btn:hover:not(:disabled) {
  background: #2563eb;
  transform: scale(1.05);
}

.send-btn:disabled {
  background: #e5e7eb;
  cursor: not-allowed;
  opacity: 0.5;
}
</style>
