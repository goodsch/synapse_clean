<template>
  <div class="metadata-panel">
    <div class="metadata-header">
      <h3>Document Info</h3>
      <button class="edit-btn" @click="handleEdit" title="Edit metadata">
        <span>✏️</span>
      </button>
    </div>

    <div class="metadata-content">
      <div v-if="!metadata" class="empty-state">
        <div class="icon">📄</div>
        <p>No metadata available</p>
      </div>

      <div v-else class="metadata-sections">
        <!-- Basic Info Section -->
        <section class="metadata-section">
          <h4 class="section-title">Basic Information</h4>
          <div class="metadata-items">
            <div class="metadata-item">
              <span class="label">Title</span>
              <span class="value">{{ metadata.title || 'Untitled' }}</span>
            </div>

            <div class="metadata-item" v-if="metadata.author">
              <span class="label">Author</span>
              <span class="value">{{ metadata.author }}</span>
            </div>

            <div class="metadata-item" v-if="metadata.created">
              <span class="label">Created</span>
              <span class="value">{{ formatDate(metadata.created) }}</span>
            </div>

            <div class="metadata-item" v-if="metadata.modified">
              <span class="label">Modified</span>
              <span class="value">{{ formatDate(metadata.modified) }}</span>
            </div>
          </div>
        </section>

        <!-- Document Stats Section -->
        <section class="metadata-section">
          <h4 class="section-title">Statistics</h4>
          <div class="stats-grid">
            <div class="stat-item">
              <span class="stat-icon">📄</span>
              <span class="stat-value">{{ metadata.pages || 0 }}</span>
              <span class="stat-label">Pages</span>
            </div>

            <div class="stat-item">
              <span class="stat-icon">📝</span>
              <span class="stat-value">{{ formatNumber(metadata.words || 0) }}</span>
              <span class="stat-label">Words</span>
            </div>

            <div class="stat-item">
              <span class="stat-icon">⏱️</span>
              <span class="stat-value">{{ readingTime }}</span>
              <span class="stat-label">Read Time</span>
            </div>

            <div class="stat-item">
              <span class="stat-icon">📊</span>
              <span class="stat-value">{{ metadata.progress || 0 }}%</span>
              <span class="stat-label">Progress</span>
            </div>
          </div>
        </section>

        <!-- Tags Section -->
        <section class="metadata-section" v-if="metadata.tags && metadata.tags.length > 0">
          <h4 class="section-title">Tags</h4>
          <div class="tags-list">
            <span
              v-for="tag in metadata.tags"
              :key="tag"
              class="tag"
            >
              {{ tag }}
            </span>
          </div>
        </section>

        <!-- Categories Section -->
        <section class="metadata-section" v-if="metadata.categories && metadata.categories.length > 0">
          <h4 class="section-title">Categories</h4>
          <div class="categories-list">
            <div
              v-for="category in metadata.categories"
              :key="category.id"
              class="category-item"
            >
              <span class="category-icon">📁</span>
              <span class="category-name">{{ category.name }}</span>
              <span class="category-level">L{{ category.level }}</span>
            </div>
          </div>
        </section>

        <!-- File Info Section -->
        <section class="metadata-section">
          <h4 class="section-title">File Information</h4>
          <div class="metadata-items">
            <div class="metadata-item" v-if="metadata.format">
              <span class="label">Format</span>
              <span class="value">{{ metadata.format.toUpperCase() }}</span>
            </div>

            <div class="metadata-item" v-if="metadata.size">
              <span class="label">Size</span>
              <span class="value">{{ formatSize(metadata.size) }}</span>
            </div>

            <div class="metadata-item" v-if="metadata.language">
              <span class="label">Language</span>
              <span class="value">{{ metadata.language }}</span>
            </div>
          </div>
        </section>
      </div>

      <div class="coming-soon">
        <div class="badge">Coming Soon</div>
        <p>Enhanced metadata editing with batch operations and custom fields</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

/**
 * MetadataPanel Component
 *
 * Displays comprehensive document metadata including basic info, statistics,
 * tags, categories, and file information.
 *
 * @component
 * @example
 * <MetadataPanel
 *   :metadata="documentMetadata"
 *   @edit="handleMetadataEdit"
 *   @update="updateMetadata"
 * />
 */

/**
 * Component props
 */
const props = defineProps({
  /**
   * Document metadata object
   * @type {object}
   */
  metadata: {
    type: Object,
    default: null
  }
})

/**
 * Component events
 */
const emit = defineEmits([
  /**
   * Emitted when edit button is clicked
   */
  'edit',

  /**
   * Emitted when metadata is updated
   * @param {object} metadata - Updated metadata
   */
  'update',

  /**
   * Emitted when a tag is clicked
   * @param {string} tag - The clicked tag
   */
  'tag-click'
])

/**
 * Handle edit button click
 */
const handleEdit = () => {
  emit('edit')
}

/**
 * Calculate reading time based on word count
 */
const readingTime = computed(() => {
  if (!props.metadata || !props.metadata.words) return '0 min'
  const minutes = Math.ceil(props.metadata.words / 200) // 200 words per minute
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  return `${hours}h ${mins}m`
})

/**
 * Format date for display
 * @param {Date|string} date - Date to format
 * @returns {string} Formatted date
 */
const formatDate = (date) => {
  if (!date) return ''
  const d = new Date(date)
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  })
}

/**
 * Format number with thousands separator
 * @param {number} num - Number to format
 * @returns {string} Formatted number
 */
const formatNumber = (num) => {
  return num.toLocaleString('en-US')
}

/**
 * Format file size in human-readable format
 * @param {number} bytes - Size in bytes
 * @returns {string} Formatted size
 */
const formatSize = (bytes) => {
  if (!bytes) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  let size = bytes
  let unitIndex = 0

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024
    unitIndex++
  }

  return `${size.toFixed(1)} ${units[unitIndex]}`
}
</script>

<style scoped>
.metadata-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: white;
  border-radius: 8px;
  overflow: hidden;
}

.metadata-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem;
  border-bottom: 1px solid #e5e7eb;
}

.metadata-header h3 {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 600;
  color: #111827;
}

.edit-btn {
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

.edit-btn:hover {
  background: #e5e7eb;
  transform: scale(1.05);
}

.metadata-content {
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
  margin: 0;
  color: #6b7280;
}

.metadata-sections {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.metadata-section {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.section-title {
  margin: 0;
  font-size: 0.875rem;
  font-weight: 600;
  color: #6b7280;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.metadata-items {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.metadata-item {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  padding: 0.5rem 0;
  border-bottom: 1px solid #f3f4f6;
}

.metadata-item:last-child {
  border-bottom: none;
}

.metadata-item .label {
  font-size: 0.875rem;
  color: #6b7280;
  font-weight: 500;
}

.metadata-item .value {
  font-size: 0.875rem;
  color: #111827;
  text-align: right;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.75rem;
}

.stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  padding: 1rem;
  background: #f9fafb;
  border-radius: 6px;
}

.stat-icon {
  font-size: 1.5rem;
}

.stat-value {
  font-size: 1.25rem;
  font-weight: 700;
  color: #111827;
}

.stat-label {
  font-size: 0.75rem;
  color: #6b7280;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.tags-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.tag {
  display: inline-flex;
  align-items: center;
  padding: 0.375rem 0.75rem;
  background: #f3f4f6;
  border-radius: 12px;
  font-size: 0.8125rem;
  color: #374151;
  transition: all 0.2s;
  cursor: pointer;
}

.tag:hover {
  background: #e5e7eb;
  transform: translateY(-1px);
}

.categories-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.category-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 0.75rem;
  background: #f9fafb;
  border-radius: 6px;
}

.category-icon {
  font-size: 1.125rem;
}

.category-name {
  flex: 1;
  font-size: 0.875rem;
  color: #111827;
}

.category-level {
  font-size: 0.75rem;
  color: #6b7280;
  padding: 0.125rem 0.5rem;
  background: white;
  border-radius: 4px;
}

.coming-soon {
  margin-top: 1.5rem;
  padding: 1rem;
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
  margin-bottom: 0.5rem;
}

.coming-soon p {
  margin: 0;
  font-size: 0.875rem;
  color: #047857;
}
</style>
