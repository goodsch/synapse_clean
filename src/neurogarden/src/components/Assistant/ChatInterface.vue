<template>
  <div class="chat-interface flex flex-col h-full bg-white">
    <!-- Chat Header -->
    <div v-if="!embedded" class="chat-header border-b border-gray-200 p-4">
      <div class="flex items-center justify-between">
        <div class="flex items-center space-x-3">
          <div class="w-10 h-10 bg-gradient-to-r from-primary-500 to-primary-600 rounded-full flex items-center justify-center">
            <span class="text-white font-semibold text-sm">AI</span>
          </div>
          <div>
            <h3 class="font-semibold text-gray-900">NeuroGarden Assistant</h3>
            <p class="text-sm text-gray-600">
              {{ isSessionActive ? 'Ready to help' : 'Start a conversation' }}
            </p>
          </div>
        </div>
        
        <div class="flex items-center space-x-2">
          <button
            v-if="currentSession"
            @click="clearChat"
            class="p-2 text-gray-400 hover:text-gray-600 rounded"
            title="Clear Chat"
          >
            <TrashIcon class="w-5 h-5" />
          </button>
          
          <Menu as="div" class="relative">
            <MenuButton class="p-2 text-gray-400 hover:text-gray-600 rounded">
              <EllipsisVerticalIcon class="w-5 h-5" />
            </MenuButton>
            
            <MenuItems class="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none z-20">
              <MenuItem v-slot="{ active }">
                <button
                  @click="exportChat"
                  :class="[
                    active ? 'bg-gray-100' : '',
                    'group flex w-full items-center px-4 py-2 text-sm text-gray-700'
                  ]"
                >
                  Export Chat
                </button>
              </MenuItem>
              <MenuItem v-slot="{ active }">
                <button
                  @click="openSettings"
                  :class="[
                    active ? 'bg-gray-100' : '',
                    'group flex w-full items-center px-4 py-2 text-sm text-gray-700'
                  ]"
                >
                  Settings
                </button>
              </MenuItem>
            </MenuItems>
          </Menu>
        </div>
      </div>
    </div>

    <!-- Quick Actions (for content context) -->
    <div v-if="context?.content_id && !quickActionsUsed" class="quick-actions border-b border-gray-100 p-3">
      <p class="text-xs text-gray-600 mb-2">Quick actions for this content:</p>
      <div class="flex flex-wrap gap-2">
        <button
          @click="quickSummarize"
          class="px-3 py-1 bg-blue-50 text-blue-700 text-sm rounded-full hover:bg-blue-100"
        >
          Summarize
        </button>
        <button
          @click="quickAnalyze"
          class="px-3 py-1 bg-green-50 text-green-700 text-sm rounded-full hover:bg-green-100"
        >
          Analyze
        </button>
        <button
          @click="quickQuestions"
          class="px-3 py-1 bg-purple-50 text-purple-700 text-sm rounded-full hover:bg-purple-100"
        >
          Key Questions
        </button>
        <button
          @click="quickRelated"
          class="px-3 py-1 bg-orange-50 text-orange-700 text-sm rounded-full hover:bg-orange-100"
        >
          Related Topics
        </button>
      </div>
    </div>

    <!-- Chat Messages -->
    <div 
      ref="messagesContainer"
      class="chat-messages flex-1 overflow-y-auto p-4 space-y-4"
      @scroll="handleScroll"
    >
      <!-- Welcome Message -->
      <div v-if="!currentMessages.length" class="welcome-message text-center py-8">
        <div class="w-16 h-16 bg-gradient-to-r from-primary-500 to-primary-600 rounded-full flex items-center justify-center mx-auto mb-4">
          <ChatBubbleLeftRightIcon class="w-8 h-8 text-white" />
        </div>
        <h4 class="text-lg font-semibold text-gray-900 mb-2">
          Welcome to NeuroGarden Assistant
        </h4>
        <p class="text-gray-600 max-w-md mx-auto">
          I can help you understand your content, answer questions, find connections, 
          and explore ideas. What would you like to know?
        </p>
        
        <div v-if="!context?.content_id" class="mt-6">
          <p class="text-sm text-gray-500 mb-3">Try asking me:</p>
          <div class="space-y-2">
            <button
              v-for="suggestion in welcomeSuggestions"
              :key="suggestion"
              @click="sendMessage(suggestion)"
              class="block w-full max-w-sm mx-auto px-4 py-2 text-sm bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors"
            >
              "{{ suggestion }}"
            </button>
          </div>
        </div>
      </div>

      <!-- Message List -->
      <div v-for="message in currentMessages" :key="message.id" class="message">
        <div :class="[
          'flex',
          message.role === 'user' ? 'justify-end' : 'justify-start'
        ]">
          <div :class="[
            'max-w-3xl rounded-lg px-4 py-3',
            message.role === 'user' 
              ? 'bg-primary-600 text-white ml-12' 
              : 'bg-gray-100 text-gray-900 mr-12',
            message.error && 'bg-red-100 text-red-800'
          ]">
            <!-- User Message -->
            <div v-if="message.role === 'user'" class="text-right">
              <p class="whitespace-pre-wrap">{{ message.content }}</p>
              <span class="text-xs opacity-75 mt-1 block">
                {{ formatTimestamp(message.timestamp) }}
              </span>
            </div>
            
            <!-- Assistant Message -->
            <div v-else-if="message.role === 'assistant'" class="text-left">
              <div class="flex items-start space-x-3">
                <div class="w-6 h-6 bg-primary-600 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                  <span class="text-white text-xs font-medium">AI</span>
                </div>
                <div class="flex-1 min-w-0">
                  <div class="prose prose-sm max-w-none">
                    <div v-html="formatMessage(message.content)"></div>
                  </div>
                  
                  <!-- Message Actions -->
                  <div class="flex items-center space-x-3 mt-2">
                    <span class="text-xs text-gray-500">
                      {{ formatTimestamp(message.timestamp) }}
                    </span>
                    <button
                      @click="copyMessage(message.content)"
                      class="text-xs text-gray-500 hover:text-gray-700"
                    >
                      Copy
                    </button>
                    <button
                      @click="likeMessage(message.id)"
                      class="text-xs text-gray-500 hover:text-gray-700"
                    >
                      👍
                    </button>
                    <button
                      @click="dislikeMessage(message.id)"
                      class="text-xs text-gray-500 hover:text-gray-700"
                    >
                      👎
                    </button>
                  </div>
                </div>
              </div>
            </div>
            
            <!-- System Message -->
            <div v-else class="text-center text-sm text-gray-600">
              {{ message.content }}
            </div>
          </div>
        </div>
      </div>

      <!-- Typing Indicator -->
      <div v-if="typing" class="flex justify-start">
        <div class="bg-gray-100 rounded-lg px-4 py-3 max-w-xs">
          <div class="flex items-center space-x-1">
            <div class="w-6 h-6 bg-primary-600 rounded-full flex items-center justify-center">
              <span class="text-white text-xs font-medium">AI</span>
            </div>
            <div class="typing-dots flex space-x-1 ml-2">
              <div class="w-2 h-2 bg-gray-400 rounded-full animate-pulse"></div>
              <div class="w-2 h-2 bg-gray-400 rounded-full animate-pulse" style="animation-delay: 0.2s"></div>
              <div class="w-2 h-2 bg-gray-400 rounded-full animate-pulse" style="animation-delay: 0.4s"></div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Input Area -->
    <div class="chat-input border-t border-gray-200 p-4">
      <div class="flex items-end space-x-3">
        <!-- Attachment Button -->
        <button
          @click="attachContext"
          class="p-2 text-gray-400 hover:text-gray-600 rounded-lg"
          title="Attach Context"
        >
          <PaperClipIcon class="w-5 h-5" />
        </button>
        
        <!-- Message Input -->
        <div class="flex-1 relative">
          <textarea
            ref="messageInput"
            v-model="newMessage"
            @keydown="handleKeydown"
            @input="handleInput"
            placeholder="Ask a question or share your thoughts..."
            class="w-full px-4 py-3 border border-gray-300 rounded-lg resize-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            rows="1"
            :disabled="loading"
          ></textarea>
          
          <!-- Character Count -->
          <div 
            v-if="newMessage.length > 100"
            class="absolute -top-6 right-0 text-xs text-gray-500"
          >
            {{ newMessage.length }}/2000
          </div>
        </div>
        
        <!-- Send Button -->
        <button
          @click="sendUserMessage"
          :disabled="!newMessage.trim() || loading"
          :class="[
            'p-3 rounded-lg transition-colors',
            newMessage.trim() && !loading
              ? 'bg-primary-600 hover:bg-primary-700 text-white'
              : 'bg-gray-100 text-gray-400 cursor-not-allowed'
          ]"
        >
          <PaperAirplaneIcon class="w-5 h-5" />
        </button>
      </div>
      
      <!-- Error Display -->
      <div v-if="error" class="mt-2 p-2 bg-red-50 border border-red-200 rounded text-sm text-red-700">
        {{ error }}
        <button @click="clearError" class="ml-2 underline">Dismiss</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { Menu, MenuButton, MenuItems, MenuItem } from '@headlessui/vue'
import {
  ChatBubbleLeftRightIcon,
  PaperAirplaneIcon,
  PaperClipIcon,
  TrashIcon,
  EllipsisVerticalIcon
} from '@heroicons/vue/24/outline'
import { useChatStore } from '../../stores/chat.js'

const props = defineProps({
  context: {
    type: Object,
    default: () => ({})
  },
  embedded: {
    type: Boolean,
    default: false
  },
  autoFocus: {
    type: Boolean,
    default: true
  }
})

const emit = defineEmits(['message-sent', 'context-changed'])

const chatStore = useChatStore()

// Reactive state
const newMessage = ref('')
const messageInput = ref(null)
const messagesContainer = ref(null)
const quickActionsUsed = ref(false)

// Computed
const currentMessages = computed(() => chatStore.currentMessages)
const currentSession = computed(() => chatStore.currentSession)
const loading = computed(() => chatStore.loading)
const typing = computed(() => chatStore.typing)
const error = computed(() => chatStore.error)
const isSessionActive = computed(() => chatStore.isSessionActive)

// Welcome suggestions
const welcomeSuggestions = ref([
  "What can you help me with?",
  "How does knowledge graph visualization work?",
  "Show me my recent reading progress",
  "Find connections between my documents"
])

// Methods
async function sendUserMessage() {
  if (!newMessage.value.trim()) return
  
  const message = newMessage.value.trim()
  newMessage.value = ''
  quickActionsUsed.value = true
  
  try {
    await chatStore.sendMessage(message, props.context)
    emit('message-sent', message)
    scrollToBottom()
  } catch (err) {
    console.error('Failed to send message:', err)
  }
}

async function sendMessage(message) {
  newMessage.value = message
  await sendUserMessage()
}

function handleKeydown(event) {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault()
    sendUserMessage()
  }
}

function handleInput() {
  // Auto-resize textarea
  const textarea = messageInput.value
  if (textarea) {
    textarea.style.height = 'auto'
    textarea.style.height = Math.min(textarea.scrollHeight, 120) + 'px'
  }
}

function scrollToBottom() {
  nextTick(() => {
    if (messagesContainer.value) {
      messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight
    }
  })
}

function handleScroll() {
  // Could implement infinite scroll for chat history here
}

function formatMessage(content) {
  // Basic markdown-like formatting
  return content
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/`(.*?)`/g, '<code class="bg-gray-200 px-1 rounded">$1</code>')
    .replace(/\n/g, '<br>')
}

function formatTimestamp(timestamp) {
  const date = new Date(timestamp)
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

async function copyMessage(content) {
  try {
    await navigator.clipboard.writeText(content)
    // Could show a toast notification here
  } catch (err) {
    console.error('Failed to copy message:', err)
  }
}

function likeMessage(messageId) {
  // Could implement message feedback here
  console.log('Liked message:', messageId)
}

function dislikeMessage(messageId) {
  // Could implement message feedback here
  console.log('Disliked message:', messageId)
}

function clearChat() {
  chatStore.clearMessages()
  quickActionsUsed.value = false
}

function clearError() {
  chatStore.clearError()
}

function attachContext() {
  // Could open a context selection modal
  console.log('Attach context')
}

function exportChat() {
  const messages = currentMessages.value
  const content = messages.map(m => 
    `${m.role.toUpperCase()}: ${m.content}`
  ).join('\n\n')
  
  const blob = new Blob([content], { type: 'text/plain' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `chat-${new Date().toISOString().split('T')[0]}.txt`
  a.click()
  URL.revokeObjectURL(url)
}

function openSettings() {
  // Could open chat settings modal
  console.log('Open chat settings')
}

// Quick actions
async function quickSummarize() {
  quickActionsUsed.value = true
  await chatStore.summarizeContent(props.context.content_id)
  scrollToBottom()
}

async function quickAnalyze() {
  quickActionsUsed.value = true
  await sendMessage("Please provide a detailed analysis of this content, including key themes, arguments, and insights.")
}

async function quickQuestions() {
  quickActionsUsed.value = true
  await sendMessage("What are the key questions raised by this content? What important topics should I explore further?")
}

async function quickRelated() {
  quickActionsUsed.value = true
  await sendMessage("What topics and concepts in this content relate to other areas of knowledge? Show me potential connections.")
}

// Lifecycle
onMounted(() => {
  if (props.autoFocus && messageInput.value) {
    messageInput.value.focus()
  }
  
  // Set context if provided
  if (props.context && Object.keys(props.context).length > 0) {
    chatStore.setContext(props.context)
  }
  
  // Create session if none exists
  if (!isSessionActive.value) {
    chatStore.createSession(props.context.content_id)
  }
  
  scrollToBottom()
})

// Watch for context changes
watch(() => props.context, (newContext) => {
  chatStore.setContext(newContext)
  emit('context-changed', newContext)
}, { deep: true })

// Watch for new messages
watch(currentMessages, () => {
  scrollToBottom()
}, { deep: true })
</script>

<style scoped>
.chat-interface {
  max-height: 100vh;
}

.chat-messages {
  scroll-behavior: smooth;
}

.chat-messages::-webkit-scrollbar {
  width: 6px;
}

.chat-messages::-webkit-scrollbar-track {
  background: #f1f5f9;
}

.chat-messages::-webkit-scrollbar-thumb {
  background: #cbd5e1;
  border-radius: 3px;
}

.chat-messages::-webkit-scrollbar-thumb:hover {
  background: #94a3b8;
}

.typing-dots div {
  animation: typing 1.4s infinite;
}

.typing-dots div:nth-child(2) {
  animation-delay: 0.2s;
}

.typing-dots div:nth-child(3) {
  animation-delay: 0.4s;
}

@keyframes typing {
  0%, 60%, 100% {
    transform: translateY(0);
    opacity: 0.4;
  }
  30% {
    transform: translateY(-10px);
    opacity: 1;
  }
}

/* Message styling */
.message .prose p:last-child {
  margin-bottom: 0;
}

.message .prose code {
  font-size: 0.875em;
}

/* Quick actions */
.quick-actions button {
  transition: all 0.2s;
}

.quick-actions button:hover {
  transform: translateY(-1px);
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}
</style>