<template>
  <div class="library-view p-6">
    <div class="max-w-7xl mx-auto">
      <header class="mb-8">
        <h1 class="text-3xl font-bold text-gray-900 mb-2">Your Library</h1>
        <p class="text-gray-600">Manage and explore your content collection</p>
      </header>

      <div class="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div class="lg:col-span-3">
          <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h2 class="text-xl font-semibold mb-4">Recent Content</h2>

            <!-- Loading state -->
            <div v-if="contentStore.loading" class="text-center py-8 text-gray-500">
              Loading content...
            </div>

            <!-- Empty state -->
            <div v-else-if="contents.length === 0" class="text-center py-8 text-gray-500">
              <p class="mb-4">No content yet. Upload your first document to get started!</p>
              <router-link to="/upload" class="btn-primary inline-block">
                Upload Document
              </router-link>
            </div>

            <!-- Content list -->
            <div v-else class="space-y-4">
              <div
                v-for="content in contents"
                :key="content.id"
                class="flex items-center space-x-4 p-4 border border-gray-200 rounded-lg hover:bg-gray-50 hover:border-primary-300 cursor-pointer transition-all"
                @click="openDocument(content)"
              >
                <!-- File type icon with enhanced visuals -->
                <div class="relative w-12 h-16 rounded flex items-center justify-center flex-shrink-0"
                     :class="getFileTypeClass(content.type)">
                  <span class="text-white text-xs font-bold uppercase">{{ content.type }}</span>

                  <!-- Processing indicator overlay -->
                  <div v-if="!content.processing_complete && isProcessingContent(content)"
                       class="absolute -top-1 -right-1 w-4 h-4">
                    <div class="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                  </div>

                  <!-- Success checkmark -->
                  <div v-else-if="content.processing_complete"
                       class="absolute -top-1 -right-1 w-5 h-5 bg-green-500 rounded-full flex items-center justify-center">
                    <svg class="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7" />
                    </svg>
                  </div>

                  <!-- Error indicator -->
                  <div v-else-if="content.status === 'error'"
                       class="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full flex items-center justify-center">
                    <svg class="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </div>
                </div>

                <div class="flex-1 min-w-0">
                  <h3 class="font-medium text-gray-900 truncate">{{ content.filename }}</h3>

                  <!-- Enhanced status messages for PDF -->
                  <p v-if="content.message" class="text-sm text-amber-600 mt-1">{{ content.message }}</p>
                  <p v-else-if="!content.processing_complete && isProcessingContent(content)"
                     class="text-sm mt-1 flex items-center space-x-1">
                    <span class="inline-block w-1 h-1 bg-primary-600 rounded-full animate-pulse"></span>
                    <span class="text-primary-700">{{ getProcessingMessage(content) }}</span>
                  </p>

                  <!-- Metadata row -->
                  <div class="flex items-center space-x-4 mt-2 text-xs text-gray-500">
                    <span class="flex items-center space-x-1">
                      <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                      </svg>
                      <span>{{ (content.size / 1024).toFixed(1) }} KB</span>
                    </span>

                    <!-- Enhanced status badge -->
                    <span class="px-2 py-0.5 rounded-full font-medium"
                          :class="getStatusClass(content)">
                      {{ getStatusText(content) }}
                    </span>

                    <!-- Page count for PDFs -->
                    <span v-if="content.type === 'pdf' && content.metadata?.pageCount"
                          class="flex items-center space-x-1">
                      <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                      <span>{{ content.metadata.pageCount }} pages</span>
                    </span>

                    <!-- Neural pathways -->
                    <span v-if="content.neural_result && content.neural_result.pathways"
                          class="flex items-center space-x-1 text-primary-600">
                      <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
                      </svg>
                      <span>{{ content.neural_result.pathways }} pathways</span>
                    </span>
                  </div>
                </div>

                <!-- Action indicator -->
                <div class="flex items-center text-gray-400 flex-shrink-0">
                  <svg v-if="content.processing_complete"
                       class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
                  </svg>
                  <svg v-else
                       class="w-5 h-5 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="space-y-6">
          <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h3 class="font-semibold mb-4">Quick Actions</h3>
            <div class="space-y-3">
              <router-link to="/upload" class="btn-primary w-full text-center block">
                Upload Content
              </router-link>
              <router-link to="/search" class="btn-secondary w-full text-center block">
                Search Library
              </router-link>
            </div>
          </div>

          <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h3 class="font-semibold mb-4">Statistics</h3>
            <div class="space-y-3">
              <div class="flex justify-between">
                <span class="text-gray-600">Total Documents</span>
                <span class="font-medium">{{ contentStore.statistics.total_documents.toLocaleString() }}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-gray-600">Total Words</span>
                <span class="font-medium">{{ contentStore.statistics.total_words.toLocaleString() }}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-gray-600">Total Annotations</span>
                <span class="font-medium">{{ contentStore.statistics.total_annotations.toLocaleString() }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useContentStore } from '../stores/content'

const router = useRouter()
const contentStore = useContentStore()

onMounted(async () => {
  try {
    await contentStore.fetchContents()
    await contentStore.fetchStatistics()
  } catch (error) {
    console.error('Failed to load content:', error)
  }
})

const contents = computed(() => contentStore.contents)

/**
 * Get Tailwind classes for file type icons
 */
function getFileTypeClass(fileType) {
  const typeMap = {
    'pdf': 'bg-gradient-to-br from-red-500 to-red-600',
    'epub': 'bg-gradient-to-br from-purple-500 to-purple-600',
    'txt': 'bg-gradient-to-br from-gray-500 to-gray-600',
    'md': 'bg-gradient-to-br from-blue-500 to-blue-600',
    'docx': 'bg-gradient-to-br from-blue-500 to-blue-700'
  }
  return typeMap[fileType?.toLowerCase()] || 'bg-gradient-to-br from-primary-500 to-primary-600'
}

/**
 * Check if content is currently being processed
 */
function isProcessingContent(content) {
  return contentStore.isProcessing(content.id) ||
         (content.status && content.status !== 'completed' && content.status !== 'error')
}

/**
 * Get dynamic processing message based on file type and status
 */
function getProcessingMessage(content) {
  const fileType = content.type?.toLowerCase()

  if (content.status === 'extracting' || content.status === 'processing_extraction') {
    if (fileType === 'pdf') {
      const pages = content.metadata?.pageCount || 'multiple'
      return `Extracting text from ${pages} pages...`
    }
    return 'Extracting text from document...'
  }

  if (content.status === 'processing' || content.status === 'neural_processing') {
    return 'Neural processing pathways...'
  }

  if (content.status === 'uploading') {
    return 'Uploading document...'
  }

  return 'Processing document...'
}

/**
 * Get status badge classes based on content state
 */
function getStatusClass(content) {
  if (content.processing_complete) {
    return 'bg-green-100 text-green-800'
  }

  if (content.status === 'error') {
    return 'bg-red-100 text-red-800'
  }

  if (isProcessingContent(content)) {
    return 'bg-amber-100 text-amber-800'
  }

  return 'bg-gray-100 text-gray-800'
}

/**
 * Get human-readable status text
 */
function getStatusText(content) {
  if (content.processing_complete) {
    return 'Ready'
  }

  if (content.status === 'error') {
    return 'Failed'
  }

  if (content.status === 'extracting' || content.status === 'processing_extraction') {
    return 'Extracting...'
  }

  if (content.status === 'processing' || content.status === 'neural_processing') {
    return 'Processing...'
  }

  if (content.status === 'uploading') {
    return 'Uploading...'
  }

  return content.status || 'Pending'
}

function openDocument(content) {
  if (content.processing_complete) {
    // Navigate to reader view with content ID
    router.push({ name: 'reader', params: { id: content.id } })
  } else {
    // Show tooltip or message that document is still processing
    console.log('Document is still processing:', content.filename)
    // Could add a toast notification here
  }
}
</script>