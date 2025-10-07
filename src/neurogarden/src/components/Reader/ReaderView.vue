<template>
  <div
    class="reader-container flex h-screen bg-gray-50"
    @keydown="handleKeydown"
  >
    <!-- Reading Panel -->
    <main
      class="reader-panel flex-1 bg-white shadow-sm flex flex-col"
      role="main"
      aria-label="Document reading area"
    >
      <ReaderHeader
        :content="currentContent"
        :reading-progress="readingProgress"
        @toggle-sidebar="toggleSidebar"
        @change-font-size="changeFontSize"
        @change-theme="changeTheme"
      />

      <div
        ref="readerContent"
        class="reader-content flex-1 overflow-y-auto px-8 py-6"
        :class="readerClasses"
        @scroll="updateReadingProgress"
        role="region"
        aria-label="Document content"
        tabindex="0"
      >
        <!-- Loading State -->
        <div
          v-if="loading"
          class="flex justify-center items-center h-64"
          role="status"
          aria-live="polite"
        >
          <div
            class="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"
            aria-label="Loading document"
          ></div>
          <span class="sr-only">Loading document content...</span>
        </div>

        <!-- Error State -->
        <div
          v-else-if="error"
          class="text-center text-red-600 p-8"
          role="alert"
          aria-live="assertive"
        >
          <p class="text-lg">{{ error }}</p>
          <button
            @click="loadContent"
            @keydown.enter="loadContent"
            @keydown.space.prevent="loadContent"
            class="mt-4 px-4 py-2 bg-primary-600 text-white rounded hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2"
            aria-label="Retry loading document"
            type="button"
          >
            Retry
          </button>
        </div>

        <!-- Document Content -->
        <article
          v-else-if="currentContent"
          class="prose prose-lg max-w-4xl mx-auto"
          role="article"
        >
          <header class="mb-8">
            <h1
              class="text-3xl font-bold text-gray-900 mb-2"
              tabindex="0"
            >
              {{ currentContent.filename }}
            </h1>
            <div
              class="text-sm text-gray-600 space-x-4"
              role="contentinfo"
              aria-label="Document metadata"
            >
              <span aria-label="Document type">{{ currentContent.type.toUpperCase() }}</span>
              <span aria-label="File size">{{ (currentContent.size / 1024).toFixed(1) }} KB</span>
              <span
                v-if="currentContent.created_at"
                aria-label="Creation date"
              >
                {{ formatDate(currentContent.created_at) }}
              </span>
            </div>
          </header>

          <div
            class="reader-text leading-relaxed"
            v-html="sanitizedContent"
            role="document"
            aria-label="Document text content"
          ></div>
        </article>
      </div>
    </main>

    <!-- Neural Metadata Sidebar -->
    <Transition name="slide-left">
      <aside
        v-if="showSidebar"
        id="neural-sidebar"
        class="sidebar w-80 bg-white border-l border-gray-200 flex flex-col"
        role="complementary"
        aria-label="Neural metadata sidebar"
      >
        <div class="sidebar-header border-b border-gray-200 p-4">
          <div class="flex items-center justify-between">
            <h2 class="text-lg font-semibold" id="sidebar-title">Neural Metadata</h2>
            <button
              @click="closeSidebar"
              @keydown.enter="closeSidebar"
              @keydown.space.prevent="closeSidebar"
              @keydown.escape="closeSidebar"
              class="p-1 hover:bg-gray-100 rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
              aria-label="Close sidebar"
              title="Close sidebar (Escape)"
              type="button"
            >
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <div
          class="sidebar-content flex-1 overflow-y-auto p-4"
          tabindex="0"
          role="region"
          aria-labelledby="sidebar-title"
        >
          <div v-if="currentContent && currentContent.neural_result" class="space-y-6">
            <!-- Neural Pathways -->
            <section aria-labelledby="pathways-heading">
              <h3 id="pathways-heading" class="font-semibold text-gray-900 mb-2">Neural Pathways</h3>
              <div
                class="text-2xl font-bold text-primary-600"
                aria-label="Number of neural pathways"
              >
                {{ currentContent.neural_result.pathways || 0 }}
              </div>
              <p class="text-sm text-gray-600 mt-1">Active pathways detected</p>
            </section>

            <!-- Processing Status -->
            <section aria-labelledby="status-heading">
              <h3 id="status-heading" class="font-semibold text-gray-900 mb-2">Processing Status</h3>
              <dl class="space-y-2">
                <div class="flex items-center justify-between">
                  <dt class="text-sm text-gray-600">Status</dt>
                  <dd
                    :class="currentContent.processing_complete ? 'text-green-600' : 'text-amber-600'"
                    class="text-sm font-medium"
                    role="status"
                  >
                    {{ currentContent.status }}
                  </dd>
                </div>
                <div v-if="currentContent.processing_complete" class="flex items-center justify-between">
                  <dt class="text-sm text-gray-600">Completed</dt>
                  <dd class="text-sm">{{ formatDate(currentContent.updated_at) }}</dd>
                </div>
              </dl>
            </section>

            <!-- Decay Status -->
            <section
              v-if="currentContent.neural_result.decay_status"
              aria-labelledby="decay-heading"
            >
              <h3 id="decay-heading" class="font-semibold text-gray-900 mb-2">Decay Status</h3>
              <dl class="space-y-2">
                <div class="flex items-center justify-between">
                  <dt class="text-sm text-gray-600">Strength</dt>
                  <dd class="text-sm font-medium">
                    {{ currentContent.neural_result.decay_status.strength || 'N/A' }}
                  </dd>
                </div>
                <div class="flex items-center justify-between">
                  <dt class="text-sm text-gray-600">Last Access</dt>
                  <dd class="text-sm">
                    {{ currentContent.neural_result.decay_status.last_access || 'Never' }}
                  </dd>
                </div>
              </dl>
            </section>

            <!-- Document Info -->
            <section aria-labelledby="info-heading">
              <h3 id="info-heading" class="font-semibold text-gray-900 mb-2">Document Info</h3>
              <dl class="space-y-2">
                <div class="flex items-center justify-between">
                  <dt class="text-sm text-gray-600">Type</dt>
                  <dd class="text-sm font-medium uppercase">{{ currentContent.type }}</dd>
                </div>
                <div class="flex items-center justify-between">
                  <dt class="text-sm text-gray-600">Size</dt>
                  <dd class="text-sm">{{ (currentContent.size / 1024).toFixed(1) }} KB</dd>
                </div>
              </dl>
            </section>

            <!-- Quick Actions -->
            <section aria-labelledby="actions-heading" class="mt-6">
              <h3 id="actions-heading" class="font-semibold text-gray-900 mb-3">Quick Actions</h3>
              <div class="space-y-2">
                <button
                  @click="navigateToGraph"
                  class="w-full px-4 py-2 text-sm bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-purple-500"
                >
                  View in Knowledge Graph
                </button>
                <button
                  @click="navigateToPathways"
                  class="w-full px-4 py-2 text-sm bg-pink-600 text-white rounded-lg hover:bg-pink-700 transition focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-pink-500"
                >
                  Explore Neural Pathways
                </button>
              </div>
            </section>
          </div>

          <div
            v-else
            class="text-center text-gray-500 py-8"
            role="status"
          >
            <p>No neural metadata available</p>
          </div>
        </div>
      </aside>
    </Transition>

    <!-- Reading Progress Bar -->
    <div
      class="fixed bottom-0 left-0 right-0 h-1 bg-gray-200 z-10"
      role="progressbar"
      :aria-valuenow="readingProgress"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-label="`Reading progress: ${readingProgress}%`"
    >
      <div
        class="h-full bg-primary-600 transition-all duration-300"
        :style="{ width: `${readingProgress}%` }"
        aria-hidden="true"
      ></div>
    </div>

    <!-- Screen Reader Announcements -->
    <div
      ref="announcer"
      class="sr-only"
      role="status"
      aria-live="polite"
      aria-atomic="true"
    ></div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useContentStore } from '../../stores/content.js'
import { useNeuralContext } from '../../composables/useNeuralContext'
import ReaderHeader from './ReaderHeader.vue'
import DOMPurify from 'dompurify'

const props = defineProps({
  id: {
    type: String,
    required: true
  }
})

const route = useRoute()
const router = useRouter()
const contentStore = useContentStore()
const neuralContext = useNeuralContext()

// Reactive state
const contentId = computed(() => props.id || route.params.id)
const currentContent = computed(() => contentStore.currentContent)
const loading = computed(() => contentStore.loading)
const error = computed(() => contentStore.error)

// Reader state
const readerContent = ref(null)
const announcer = ref(null)
const readingProgress = ref(0)
const fontSize = ref(16)
const theme = ref('light')
const showSidebar = ref(true) // Show neural metadata by default

// Computed
const processedContent = computed(() => {
  const content = currentContent.value?.processed_content || currentContent.value?.content || ''

  // If content looks like HTML (contains tags), return as-is
  if (content.includes('<p>') || content.includes('<div>')) {
    return content
  }

  // Otherwise, convert plain text to HTML paragraphs
  return content
    .split('\n\n')  // Split on double newlines for paragraphs
    .map(para => para.trim())
    .filter(para => para.length > 0)
    .map(para => `<p>${para.replace(/\n/g, '<br>')}</p>`)  // Single newlines become <br>
    .join('\n')
})

// Sanitized content for safe rendering - protects against XSS attacks
const sanitizedContent = computed(() => {
  const content = processedContent.value

  // Configure DOMPurify to allow safe HTML elements
  const config = {
    ALLOWED_TAGS: [
      'p', 'br', 'strong', 'em', 'u', 'i', 'b', 'a', 'ul', 'ol', 'li',
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'pre', 'code',
      'div', 'span', 'table', 'thead', 'tbody', 'tr', 'th', 'td'
    ],
    ALLOWED_ATTR: ['href', 'title', 'class', 'id', 'target', 'rel'],
    ALLOW_DATA_ATTR: false,
    SAFE_FOR_TEMPLATES: true,
    // Sanitize links to prevent javascript: and data: URIs
    ALLOWED_URI_REGEXP: /^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i
  }

  // Sanitize and return safe HTML
  return DOMPurify.sanitize(content, config)
})

const readerClasses = computed(() => {
  const sizeClass = {
    14: 'text-sm',
    16: 'text-base',
    18: 'text-lg',
    20: 'text-xl',
    22: 'text-2xl'
  }[fontSize.value] || 'text-base'

  const themeClass = {
    dark: 'bg-gray-900 text-gray-100',
    light: 'bg-white text-gray-900',
    sepia: 'bg-yellow-50 text-gray-900'
  }[theme.value] || 'bg-white text-gray-900'

  return `${sizeClass} ${themeClass}`
})

// Methods
async function loadContent() {
  if (!contentId.value) return

  try {
    await contentStore.fetchContent(contentId.value)
    // Restore reading progress from localStorage
    loadReadingProgress()
  } catch (err) {
    console.error('Failed to load content:', err)
  }
}

function toggleSidebar() {
  showSidebar.value = !showSidebar.value
}

function closeSidebar() {
  showSidebar.value = false
}

function changeFontSize(delta) {
  const newSize = fontSize.value + delta
  if (newSize >= 14 && newSize <= 22) {
    fontSize.value = newSize
    saveReaderSettings()
  }
}

function changeTheme() {
  const themes = ['light', 'sepia', 'dark']
  const currentIndex = themes.indexOf(theme.value)
  theme.value = themes[(currentIndex + 1) % themes.length]
  saveReaderSettings()
}

function updateReadingProgress() {
  if (!readerContent.value) return
  
  const element = readerContent.value
  const scrollTop = element.scrollTop
  const scrollHeight = element.scrollHeight - element.clientHeight
  
  if (scrollHeight > 0) {
    readingProgress.value = Math.round((scrollTop / scrollHeight) * 100)
    saveReadingProgress()
  }
}

function loadReadingProgress() {
  try {
    const saved = localStorage.getItem(`reading_progress_${contentId.value}`)
    if (saved) {
      const progress = parseInt(saved, 10)
      nextTick(() => {
        if (readerContent.value && progress > 0) {
          const element = readerContent.value
          const scrollHeight = element.scrollHeight - element.clientHeight
          const scrollTop = (progress / 100) * scrollHeight
          element.scrollTop = scrollTop
        }
      })
    }
  } catch (err) {
    // Reading progress not found, start from beginning
  }
}

function saveReadingProgress() {
  // Debounced save to localStorage
  clearTimeout(saveReadingProgress.timeoutId)
  saveReadingProgress.timeoutId = setTimeout(() => {
    try {
      localStorage.setItem(`reading_progress_${contentId.value}`, readingProgress.value.toString())
    } catch (err) {
      console.error('Failed to save reading progress:', err)
    }
  }, 1000)
}

function saveReaderSettings() {
  localStorage.setItem('reader_settings', JSON.stringify({
    fontSize: fontSize.value,
    theme: theme.value
  }))
}

function loadReaderSettings() {
  try {
    const settings = JSON.parse(localStorage.getItem('reader_settings') || '{}')
    fontSize.value = settings.fontSize || 16
    theme.value = settings.theme || 'light'
  } catch (err) {
    // Use defaults
  }
}

function formatDate(dateString) {
  if (!dateString) return 'N/A'
  return new Date(dateString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  })
}

// Keyboard Navigation
function handleKeydown(event) {
  // Check for modifier keys
  const isCtrl = event.ctrlKey || event.metaKey
  const isShift = event.shiftKey

  // Ctrl/Cmd + Plus: Increase font size
  if (isCtrl && (event.key === '+' || event.key === '=')) {
    event.preventDefault()
    changeFontSize(2)
    announce('Font size increased')
  }

  // Ctrl/Cmd + Minus: Decrease font size
  if (isCtrl && event.key === '-') {
    event.preventDefault()
    changeFontSize(-2)
    announce('Font size decreased')
  }

  // Shift + T: Toggle theme
  if (isShift && event.key === 'T') {
    event.preventDefault()
    changeTheme()
    announce(`Theme changed to ${theme.value}`)
  }

  // Shift + S: Toggle sidebar
  if (isShift && event.key === 'S') {
    event.preventDefault()
    toggleSidebar()
    announce(showSidebar.value ? 'Sidebar opened' : 'Sidebar closed')
  }

  // Escape: Close sidebar if open
  if (event.key === 'Escape' && showSidebar.value) {
    event.preventDefault()
    closeSidebar()
    announce('Sidebar closed')
  }

  // Arrow keys for scrolling (when content area is focused)
  if (event.target === readerContent.value) {
    if (event.key === 'ArrowDown' || event.key === 'PageDown') {
      // Default browser scrolling works, but we can enhance it
      if (event.key === 'PageDown') {
        event.preventDefault()
        readerContent.value.scrollBy({ top: window.innerHeight * 0.9, behavior: 'smooth' })
      }
    }
    if (event.key === 'ArrowUp' || event.key === 'PageUp') {
      if (event.key === 'PageUp') {
        event.preventDefault()
        readerContent.value.scrollBy({ top: -window.innerHeight * 0.9, behavior: 'smooth' })
      }
    }
    if (event.key === 'Home' && isCtrl) {
      event.preventDefault()
      readerContent.value.scrollTo({ top: 0, behavior: 'smooth' })
      announce('Scrolled to top')
    }
    if (event.key === 'End' && isCtrl) {
      event.preventDefault()
      readerContent.value.scrollTo({ top: readerContent.value.scrollHeight, behavior: 'smooth' })
      announce('Scrolled to bottom')
    }
  }
}

// Screen Reader Announcements
function announce(message) {
  if (announcer.value) {
    announcer.value.textContent = ''
    // Force reflow to ensure announcement
    void announcer.value.offsetHeight
    announcer.value.textContent = message
  }
}

// Neural navigation methods
function navigateToGraph() {
  if (currentContent.value?.id) {
    neuralContext.navigateToGraph({
      nodeId: currentContent.value.id,
      nodeLabel: currentContent.value.filename,
      fromView: 'reader'
    })
  }
}

function navigateToPathways() {
  if (currentContent.value?.id) {
    neuralContext.navigateToPathways(currentContent.value.id)
  }
}

// Lifecycle
onMounted(() => {
  loadReaderSettings()
  loadContent()

  // Announce document loaded
  watch(() => currentContent.value, (content) => {
    if (content) {
      announce(`Document loaded: ${content.filename}`)
    }
  }, { immediate: true })
})

// Watch for content changes
watch(contentId, () => {
  if (contentId.value) {
    loadContent()
  }
})
</script>

<style scoped>
.reader-container {
  font-family: 'Georgia', 'Times New Roman', serif;
}

.prose {
  line-height: 1.8;
}

.prose h1, .prose h2, .prose h3, .prose h4, .prose h5, .prose h6 {
  font-family: system-ui, -apple-system, sans-serif;
}

.slide-left-enter-active,
.slide-left-leave-active {
  transition: transform 0.3s ease;
}

.slide-left-enter-from,
.slide-left-leave-to {
  transform: translateX(100%);
}

/* Reading themes */
.bg-gray-900.text-gray-100 .prose {
  color: #f3f4f6;
}

.bg-yellow-50.text-gray-900 .prose {
  color: #374151;
}

/* Selection highlight - ensuring WCAG AA contrast */
::selection {
  background-color: rgba(59, 130, 246, 0.4);
  color: inherit;
}

/* Screen reader only class */
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border-width: 0;
}

/* Focus indicators - high visibility for keyboard navigation */
button:focus-visible,
[tabindex]:focus-visible {
  outline: 2px solid #3b82f6;
  outline-offset: 2px;
}

/* Enhanced focus for dark theme */
.bg-gray-900 button:focus-visible,
.bg-gray-900 [tabindex]:focus-visible {
  outline-color: #60a5fa;
}

/* Scrollbar styling with enhanced visibility */
.reader-content::-webkit-scrollbar {
  width: 12px;
}

.reader-content::-webkit-scrollbar-track {
  background: #f1f5f9;
}

.reader-content::-webkit-scrollbar-thumb {
  background: #94a3b8;
  border-radius: 6px;
  border: 2px solid #f1f5f9;
}

.reader-content::-webkit-scrollbar-thumb:hover {
  background: #64748b;
}

/* High contrast mode support */
@media (prefers-contrast: high) {
  button {
    border: 2px solid currentColor;
  }

  button:focus-visible {
    outline-width: 3px;
  }
}

/* Reduced motion support */
@media (prefers-reduced-motion: reduce) {
  .slide-left-enter-active,
  .slide-left-leave-active,
  .transition-all,
  [class*="transition"] {
    transition: none !important;
  }

  .animate-spin {
    animation: none !important;
  }
}

/* Ensure adequate color contrast for status indicators */
.text-green-600 {
  color: #059669; /* WCAG AA compliant */
}

.text-amber-600 {
  color: #d97706; /* WCAG AA compliant */
}

.text-red-600 {
  color: #dc2626; /* WCAG AA compliant */
}
</style>