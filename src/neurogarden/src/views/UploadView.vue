<template>
  <div class="upload-view p-6">
    <div class="max-w-4xl mx-auto">
      <header class="mb-8 text-center">
        <h1 class="text-3xl font-bold text-gray-900 mb-2">Upload Content</h1>
        <p class="text-gray-600">Add new documents to your NeuroGarden library</p>
      </header>

      <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-8">
        <div 
          @drop="handleDrop"
          @dragover.prevent
          @dragenter.prevent
          class="border-2 border-dashed border-gray-300 rounded-lg p-12 text-center hover:border-primary-400 transition-colors"
        >
          <div class="space-y-4">
            <div class="w-16 h-16 bg-primary-100 rounded-full flex items-center justify-center mx-auto">
              <svg class="w-8 h-8 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
            </div>
            
            <div>
              <h3 class="text-lg font-medium text-gray-900 mb-2">Drop files here</h3>
              <p class="text-gray-600 mb-4">or click to browse and select files</p>
              
              <input
                ref="fileInput"
                type="file"
                multiple
                accept=".pdf,.txt,.md,.docx,.epub"
                @change="handleFileSelect"
                class="hidden"
              />
              
              <button
                @click="$refs.fileInput.click()"
                class="btn-primary"
              >
                Select Files
              </button>
            </div>
            
            <p class="text-sm text-gray-500">
              Supported formats: PDF, TXT, Markdown, DOCX, EPUB
            </p>
          </div>
        </div>

        <!-- File List -->
        <div v-if="files.length > 0" class="mt-8">
          <h3 class="text-lg font-medium text-gray-900 mb-4">Selected Files</h3>
          <div class="space-y-3">
            <div
              v-for="(file, index) in files"
              :key="index"
              class="flex items-center justify-between p-4 border border-gray-200 rounded-lg"
            >
              <div class="flex items-center space-x-3">
                <div class="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center">
                  <span class="text-xs font-medium text-gray-600">{{ getFileExtension(file.name) }}</span>
                </div>
                <div>
                  <p class="font-medium text-gray-900">{{ file.name }}</p>
                  <p class="text-sm text-gray-600">{{ formatFileSize(file.size) }}</p>
                </div>
              </div>
              
              <button
                @click="removeFile(index)"
                class="text-red-600 hover:text-red-800 p-1"
              >
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          <div class="mt-6 flex justify-end space-x-3">
            <button
              @click="clearFiles"
              class="btn-secondary"
            >
              Clear All
            </button>
            <button
              @click="uploadFiles"
              :disabled="uploading"
              class="btn-primary"
            >
              {{ uploading ? 'Uploading...' : 'Upload Files' }}
            </button>
          </div>
        </div>

        <!-- Upload Progress -->
        <div v-if="uploading" class="mt-8 space-y-4">
          <!-- Overall Progress -->
          <div class="bg-gray-100 rounded-lg p-4">
            <div class="flex items-center justify-between mb-2">
              <span class="text-sm font-medium text-gray-700">Overall Progress</span>
              <span class="text-sm text-gray-600">{{ uploadProgress }}%</span>
            </div>
            <div class="w-full bg-gray-200 rounded-full h-2">
              <div
                class="bg-primary-600 h-2 rounded-full transition-all duration-300"
                :style="{ width: uploadProgress + '%' }"
              ></div>
            </div>
          </div>

          <!-- Current File Processing -->
          <div v-if="currentFile" class="bg-white rounded-lg border border-gray-200 p-4">
            <div class="flex items-start space-x-3">
              <div class="flex-shrink-0">
                <div class="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center">
                  <div v-if="processingStage === 'uploading'" class="animate-spin rounded-full h-5 w-5 border-b-2 border-primary-600"></div>
                  <svg v-else-if="processingStage === 'processing'" class="w-5 h-5 text-primary-600 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                  </svg>
                  <svg v-else class="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
                  </svg>
                </div>
              </div>
              <div class="flex-1 min-w-0">
                <p class="text-sm font-medium text-gray-900 truncate">{{ currentFile }}</p>
                <p class="text-sm text-gray-600 mt-1">
                  <span v-if="processingStage === 'uploading'">📤 Uploading...</span>
                  <span v-else-if="processingStage === 'extracting'">📄 Extracting text...</span>
                  <span v-else-if="processingStage === 'processing'">🧠 Neural processing...</span>
                  <span v-else-if="processingStage === 'complete'">✅ Complete!</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useContentStore } from '../stores/content.js'
import * as pdfjsLib from 'pdfjs-dist'

// Configure PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.mjs',
  import.meta.url
).toString()

const router = useRouter()
const contentStore = useContentStore()

const files = ref([])
const uploading = ref(false)
const uploadProgress = ref(0)
const currentFile = ref(null)
const processingStage = ref('uploading') // uploading, extracting, processing, complete

function handleFileSelect(event) {
  const selectedFiles = Array.from(event.target.files)
  files.value.push(...selectedFiles)
}

function handleDrop(event) {
  event.preventDefault()
  const droppedFiles = Array.from(event.dataTransfer.files)
  files.value.push(...droppedFiles)
}

function removeFile(index) {
  files.value.splice(index, 1)
}

function clearFiles() {
  files.value = []
}

function getFileExtension(filename) {
  return filename.split('.').pop().toUpperCase()
}

function formatFileSize(bytes) {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

/**
 * Extract text content from PDF file using PDF.js
 * @param {File} file - The PDF file to extract text from
 * @returns {Promise<Object>} - Object containing extracted text and metadata
 */
async function extractPdfText(file) {
  try {
    // Read file as ArrayBuffer
    const arrayBuffer = await file.arrayBuffer()

    // Load PDF document
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer })
    const pdf = await loadingTask.promise

    // Extract metadata
    const metadata = await pdf.getMetadata().catch(() => ({}))
    const numPages = pdf.numPages

    // Extract text from all pages
    let fullText = ''
    const pageTexts = []

    for (let pageNum = 1; pageNum <= numPages; pageNum++) {
      const page = await pdf.getPage(pageNum)
      const textContent = await page.getTextContent()

      // Combine text items from page
      const pageText = textContent.items
        .map(item => item.str)
        .join(' ')

      pageTexts.push(pageText)
      fullText += pageText + '\n\n'
    }

    return {
      text: fullText.trim(),
      metadata: {
        title: metadata.info?.Title || file.name.replace('.pdf', ''),
        author: metadata.info?.Author || 'Unknown',
        subject: metadata.info?.Subject || '',
        keywords: metadata.info?.Keywords || '',
        creator: metadata.info?.Creator || '',
        producer: metadata.info?.Producer || '',
        creationDate: metadata.info?.CreationDate || null,
        modificationDate: metadata.info?.ModDate || null,
        pageCount: numPages,
        pages: pageTexts
      }
    }
  } catch (error) {
    console.error('PDF extraction error:', error)
    throw new Error(`Failed to extract PDF text: ${error.message}`)
  }
}

async function uploadFiles() {
  if (files.value.length === 0) return

  uploading.value = true
  uploadProgress.value = 0

  try {
    for (let i = 0; i < files.value.length; i++) {
      const file = files.value[i]
      currentFile.value = file.name

      // Stage 1: Uploading
      processingStage.value = 'uploading'
      await new Promise(resolve => setTimeout(resolve, 200))

      // Stage 2: Extract text (for supported formats)
      processingStage.value = 'extracting'
      let extractedData = null

      if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        try {
          extractedData = await extractPdfText(file)
          console.log('PDF extracted:', extractedData.metadata.pageCount, 'pages')
        } catch (error) {
          console.error('PDF extraction failed:', error)
          // Continue with upload even if extraction fails
          // The backend may have its own extraction mechanisms
        }
      }

      // Stage 3: Upload to server
      processingStage.value = 'processing'
      const metadata = extractedData ? {
        extractedText: extractedData.text,
        ...extractedData.metadata
      } : {}

      await contentStore.uploadContent(file, metadata)

      processingStage.value = 'complete'
      await new Promise(resolve => setTimeout(resolve, 500))

      uploadProgress.value = Math.round(((i + 1) / files.value.length) * 100)
    }

    // Success - redirect to library after short delay
    await new Promise(resolve => setTimeout(resolve, 1000))
    router.push('/library')
  } catch (error) {
    console.error('Upload failed:', error)
    // Handle error - show toast notification
    // TODO: Add proper error notification to user
    alert(`Upload failed: ${error.message}`)
  } finally {
    uploading.value = false
    uploadProgress.value = 0
    currentFile.value = null
    files.value = []
  }
}
</script>