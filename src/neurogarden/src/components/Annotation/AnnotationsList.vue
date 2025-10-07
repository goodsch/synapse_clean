<template>
  <div class="annotations-list">
    <!-- Header -->
    <div class="flex items-center justify-between mb-4">
      <h4 class="font-medium text-gray-900">Annotations</h4>
      <button
        @click="createNewAnnotation"
        class="px-3 py-1 bg-primary-600 text-white text-sm rounded hover:bg-primary-700"
      >
        Add Note
      </button>
    </div>

    <!-- Filters -->
    <div class="space-y-2 mb-4">
      <select 
        v-model="selectedType" 
        @change="updateFilters"
        class="w-full text-sm border border-gray-300 rounded px-2 py-1"
      >
        <option value="">All Types</option>
        <option v-for="type in annotationTypes" :key="type" :value="type">
          {{ type }}
        </option>
      </select>
      
      <input
        v-model="searchQuery"
        @input="searchAnnotations"
        type="text"
        placeholder="Search annotations..."
        class="w-full text-sm border border-gray-300 rounded px-2 py-1"
      />
    </div>

    <!-- Loading State -->
    <div v-if="loading" class="text-center py-8">
      <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto"></div>
      <p class="text-sm text-gray-600 mt-2">Loading annotations...</p>
    </div>

    <!-- Error State -->
    <div v-else-if="error" class="text-center py-8 text-red-600">
      <p class="text-sm">{{ error }}</p>
      <button 
        @click="loadAnnotations" 
        class="mt-2 text-sm underline"
      >
        Retry
      </button>
    </div>

    <!-- Empty State -->
    <div v-else-if="!filteredAnnotations.length" class="text-center py-8">
      <div class="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3">
        <BookmarkIcon class="w-6 h-6 text-gray-400" />
      </div>
      <p class="text-sm text-gray-600 mb-2">No annotations yet</p>
      <p class="text-xs text-gray-500">
        Select text in the reader to create your first annotation
      </p>
    </div>

    <!-- Annotations List -->
    <div v-else class="space-y-3">
      <div
        v-for="annotation in filteredAnnotations"
        :key="annotation.id"
        @click="selectAnnotation(annotation)"
        :class="[
          'annotation-item p-3 border rounded-lg cursor-pointer transition-colors',
          selectedAnnotation?.id === annotation.id
            ? 'border-primary-300 bg-primary-50'
            : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
        ]"
      >
        <!-- Annotation Type Badge -->
        <div class="flex items-start justify-between mb-2">
          <span :class="[
            'inline-flex items-center px-2 py-0.5 rounded text-xs font-medium',
            getTypeColor(annotation.type)
          ]">
            <component :is="getTypeIcon(annotation.type)" class="w-3 h-3 mr-1" />
            {{ annotation.type }}
          </span>
          
          <div class="flex items-center space-x-1">
            <button
              @click.stop="editAnnotation(annotation)"
              class="p-1 text-gray-400 hover:text-gray-600"
              title="Edit"
            >
              <PencilIcon class="w-3 h-3" />
            </button>
            <button
              @click.stop="deleteAnnotation(annotation.id)"
              class="p-1 text-gray-400 hover:text-red-600"
              title="Delete"
            >
              <TrashIcon class="w-3 h-3" />
            </button>
          </div>
        </div>

        <!-- Annotation Content -->
        <div class="space-y-2">
          <!-- Selected Text (for highlights) -->
          <div v-if="annotation.selection?.text" class="annotation-selection">
            <p class="text-xs text-gray-500 mb-1">Selected text:</p>
            <blockquote class="text-sm italic text-gray-700 border-l-2 border-gray-300 pl-2">
              "{{ truncateText(annotation.selection.text, 100) }}"
            </blockquote>
          </div>

          <!-- Annotation Note -->
          <div v-if="annotation.note" class="annotation-note">
            <p class="text-sm text-gray-900">{{ annotation.note }}</p>
          </div>

          <!-- Tags -->
          <div v-if="annotation.tags?.length" class="annotation-tags">
            <div class="flex flex-wrap gap-1">
              <span
                v-for="tag in annotation.tags"
                :key="tag"
                class="inline-flex items-center px-2 py-0.5 rounded text-xs bg-gray-100 text-gray-700"
              >
                #{{ tag }}
              </span>
            </div>
          </div>

          <!-- Metadata -->
          <div class="annotation-meta flex items-center justify-between text-xs text-gray-500">
            <span>{{ formatDate(annotation.created_at) }}</span>
            <span v-if="annotation.updated_at !== annotation.created_at">
              Updated {{ formatDate(annotation.updated_at) }}
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- Create Annotation Modal -->
    <AnnotationModal
      v-if="showCreateModal"
      :annotation="editingAnnotation"
      @save="handleSave"
      @cancel="cancelEdit"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import {
  BookmarkIcon,
  PencilIcon,
  TrashIcon,
  ChatBubbleLeftIcon,
  FlagIcon
} from '@heroicons/vue/24/outline'
import { useAnnotationsStore } from '../../stores/annotations.js'
import AnnotationModal from './AnnotationModal.vue'

const props = defineProps({
  contentId: {
    type: String,
    required: true
  }
})

const emit = defineEmits(['select-annotation', 'create-annotation'])

const annotationsStore = useAnnotationsStore()

// State
const selectedType = ref('')
const searchQuery = ref('')
const showCreateModal = ref(false)
const editingAnnotation = ref(null)

// Computed
const loading = computed(() => annotationsStore.loading)
const error = computed(() => annotationsStore.error)
const selectedAnnotation = computed(() => annotationsStore.selectedAnnotation)
const annotationTypes = computed(() => annotationsStore.annotationTypes)

const filteredAnnotations = computed(() => {
  let annotations = annotationsStore.annotationsByContent(props.contentId)
  
  if (selectedType.value) {
    annotations = annotations.filter(a => a.type === selectedType.value)
  }
  
  if (searchQuery.value) {
    const query = searchQuery.value.toLowerCase()
    annotations = annotations.filter(a => 
      a.note?.toLowerCase().includes(query) ||
      a.selection?.text?.toLowerCase().includes(query) ||
      a.tags?.some(tag => tag.toLowerCase().includes(query))
    )
  }
  
  return annotations.sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
})

// Methods
async function loadAnnotations() {
  if (!props.contentId) return
  
  try {
    await annotationsStore.fetchAnnotations(props.contentId)
  } catch (err) {
    console.error('Failed to load annotations:', err)
  }
}

function selectAnnotation(annotation) {
  annotationsStore.selectAnnotation(annotation)
  emit('select-annotation', annotation)
}

function createNewAnnotation() {
  editingAnnotation.value = null
  showCreateModal.value = true
}

function editAnnotation(annotation) {
  editingAnnotation.value = annotation
  showCreateModal.value = true
}

async function deleteAnnotation(annotationId) {
  if (!confirm('Are you sure you want to delete this annotation?')) {
    return
  }
  
  try {
    await annotationsStore.deleteAnnotation(annotationId)
  } catch (err) {
    console.error('Failed to delete annotation:', err)
  }
}

async function handleSave(annotationData) {
  try {
    if (editingAnnotation.value) {
      await annotationsStore.updateAnnotation(editingAnnotation.value.id, annotationData)
    } else {
      await annotationsStore.createAnnotation(props.contentId, annotationData)
      emit('create-annotation', annotationData)
    }
    showCreateModal.value = false
    editingAnnotation.value = null
  } catch (err) {
    console.error('Failed to save annotation:', err)
  }
}

function cancelEdit() {
  showCreateModal.value = false
  editingAnnotation.value = null
}

function updateFilters() {
  annotationsStore.updateFilters({
    type: selectedType.value
  })
}

function searchAnnotations() {
  // Search is handled by computed filteredAnnotations
}

function getTypeColor(type) {
  const colors = {
    highlight: 'bg-yellow-100 text-yellow-800',
    note: 'bg-blue-100 text-blue-800',
    bookmark: 'bg-green-100 text-green-800',
    question: 'bg-purple-100 text-purple-800',
    default: 'bg-gray-100 text-gray-800'
  }
  return colors[type] || colors.default
}

function getTypeIcon(type) {
  const icons = {
    highlight: BookmarkIcon, // Using BookmarkIcon as placeholder for highlight
    note: ChatBubbleLeftIcon,
    bookmark: BookmarkIcon,
    question: FlagIcon,
    default: BookmarkIcon
  }
  return icons[type] || icons.default
}

function truncateText(text, maxLength) {
  if (!text) return ''
  return text.length > maxLength ? text.substring(0, maxLength) + '...' : text
}

function formatDate(dateString) {
  const date = new Date(dateString)
  const now = new Date()
  const diffMs = now - date
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))
  
  if (diffDays === 0) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  } else if (diffDays === 1) {
    return 'Yesterday'
  } else if (diffDays < 7) {
    return `${diffDays} days ago`
  } else {
    return date.toLocaleDateString()
  }
}

// Lifecycle
onMounted(() => {
  loadAnnotations()
})

// Watch for content changes
watch(() => props.contentId, () => {
  if (props.contentId) {
    loadAnnotations()
  }
})
</script>

<style scoped>
.annotation-item {
  transition: all 0.15s ease;
}

.annotation-item:hover {
  transform: translateY(-1px);
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.annotation-selection blockquote {
  position: relative;
}

.annotation-selection blockquote::before {
  content: '"';
  position: absolute;
  left: -8px;
  top: -2px;
  font-size: 1.2em;
  color: #6b7280;
}

.annotation-selection blockquote::after {
  content: '"';
  position: absolute;
  right: -8px;
  bottom: -8px;
  font-size: 1.2em;
  color: #6b7280;
}
</style>