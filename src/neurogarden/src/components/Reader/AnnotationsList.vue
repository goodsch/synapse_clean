<template>
  <div class="annotations-list">
    <div class="annotations-header">
      <h3>Annotations</h3>
      <span class="count" v-if="annotations.length">{{ annotations.length }}</span>
    </div>

    <div class="annotations-content">
      <div v-if="annotations.length === 0" class="empty-state">
        <div class="icon">📝</div>
        <p>No annotations yet</p>
        <p class="hint">Highlight text to add annotations</p>
      </div>

      <div v-else class="annotation-items">
        <div
          v-for="annotation in annotations"
          :key="annotation.id"
          class="annotation-item"
          @click="handleAnnotationClick(annotation)"
        >
          <div class="annotation-type" :class="annotation.type">
            {{ getAnnotationIcon(annotation.type) }}
          </div>
          <div class="annotation-content">
            <div class="annotation-text">{{ annotation.text }}</div>
            <div class="annotation-note" v-if="annotation.note">
              {{ annotation.note }}
            </div>
            <div class="annotation-meta">
              {{ formatDate(annotation.createdAt) }}
            </div>
          </div>
        </div>
      </div>

      <div class="coming-soon">
        <div class="badge">Coming Soon</div>
        <p>Full annotation management with filtering, search, and export</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

/**
 * AnnotationsList Component
 *
 * Displays a list of document annotations with filtering and navigation.
 * Allows users to view, search, and manage their annotations.
 *
 * @component
 * @example
 * <AnnotationsList
 *   :annotations="annotations"
 *   @annotation-click="handleClick"
 *   @annotation-delete="handleDelete"
 * />
 */

/**
 * Component props
 */
const props = defineProps({
  /**
   * Array of annotation objects
   * @type {Array<{id: string, text: string, note?: string, type: string, createdAt: Date}>}
   */
  annotations: {
    type: Array,
    default: () => []
  },

  /**
   * Filter annotations by type
   * @type {string|null}
   */
  filterType: {
    type: String,
    default: null
  }
})

/**
 * Component events
 */
const emit = defineEmits([
  /**
   * Emitted when an annotation is clicked
   * @param {object} annotation - The clicked annotation object
   */
  'annotation-click',

  /**
   * Emitted when an annotation should be deleted
   * @param {string} annotationId - The ID of the annotation to delete
   */
  'annotation-delete',

  /**
   * Emitted when an annotation is edited
   * @param {object} annotation - The edited annotation object
   */
  'annotation-edit'
])

/**
 * Handle annotation click
 * @param {object} annotation - The clicked annotation
 */
const handleAnnotationClick = (annotation) => {
  emit('annotation-click', annotation)
}

/**
 * Get icon for annotation type
 * @param {string} type - Annotation type
 * @returns {string} Emoji icon
 */
const getAnnotationIcon = (type) => {
  const icons = {
    highlight: '✏️',
    note: '📝',
    bookmark: '🔖',
    question: '❓',
    important: '⭐'
  }
  return icons[type] || '📌'
}

/**
 * Format date for display
 * @param {Date} date - Date to format
 * @returns {string} Formatted date string
 */
const formatDate = (date) => {
  if (!date) return ''
  const d = new Date(date)
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}
</script>

<style scoped>
.annotations-list {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: white;
  border-radius: 8px;
  overflow: hidden;
}

.annotations-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem;
  border-bottom: 1px solid #e5e7eb;
}

.annotations-header h3 {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 600;
  color: #111827;
}

.count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  height: 24px;
  padding: 0 8px;
  background: #f3f4f6;
  border-radius: 12px;
  font-size: 0.875rem;
  font-weight: 600;
  color: #6b7280;
}

.annotations-content {
  flex: 1;
  overflow-y: auto;
  padding: 1rem;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 2rem;
  text-align: center;
}

.empty-state .icon {
  font-size: 3rem;
  margin-bottom: 1rem;
  opacity: 0.5;
}

.empty-state p {
  margin: 0.5rem 0;
  color: #6b7280;
}

.empty-state .hint {
  font-size: 0.875rem;
  color: #9ca3af;
}

.annotation-items {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.annotation-item {
  display: flex;
  gap: 0.75rem;
  padding: 0.75rem;
  background: #f9fafb;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
}

.annotation-item:hover {
  background: #f3f4f6;
  transform: translateX(2px);
}

.annotation-type {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: white;
  border-radius: 6px;
  font-size: 1.25rem;
}

.annotation-content {
  flex: 1;
  min-width: 0;
}

.annotation-text {
  font-size: 0.875rem;
  color: #111827;
  line-height: 1.5;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.annotation-note {
  margin-top: 0.5rem;
  padding: 0.5rem;
  background: white;
  border-left: 2px solid #3b82f6;
  font-size: 0.8125rem;
  color: #4b5563;
  border-radius: 2px;
}

.annotation-meta {
  margin-top: 0.5rem;
  font-size: 0.75rem;
  color: #9ca3af;
}

.coming-soon {
  margin-top: 2rem;
  padding: 1rem;
  background: #fef3c7;
  border: 1px solid #fbbf24;
  border-radius: 6px;
  text-align: center;
}

.badge {
  display: inline-block;
  padding: 0.25rem 0.75rem;
  background: #fbbf24;
  color: #92400e;
  border-radius: 12px;
  font-size: 0.75rem;
  font-weight: 600;
  margin-bottom: 0.5rem;
}

.coming-soon p {
  margin: 0;
  font-size: 0.875rem;
  color: #92400e;
}
</style>
