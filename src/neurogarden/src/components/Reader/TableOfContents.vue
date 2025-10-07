<template>
  <div class="table-of-contents">
    <div class="toc-header">
      <h3>Contents</h3>
      <button class="collapse-btn" @click="toggleCollapse" title="Collapse all">
        <span>{{ isCollapsed ? '▼' : '▲' }}</span>
      </button>
    </div>

    <div class="toc-content" v-show="!isCollapsed">
      <div v-if="items.length === 0" class="empty-state">
        <div class="icon">📑</div>
        <p>No table of contents</p>
        <p class="hint">Loading document structure...</p>
      </div>

      <nav v-else class="toc-nav">
        <ul class="toc-list">
          <li
            v-for="item in items"
            :key="item.id"
            class="toc-item"
            :class="{
              active: item.id === activeItem,
              [`level-${item.level}`]: true
            }"
          >
            <a
              href="#"
              @click.prevent="handleItemClick(item)"
              class="toc-link"
            >
              <span class="item-number" v-if="showNumbers">{{ item.number }}</span>
              <span class="item-title">{{ item.title }}</span>
              <span class="item-page" v-if="item.page">p. {{ item.page }}</span>
            </a>

            <ul v-if="item.children && item.children.length > 0" class="toc-list nested">
              <li
                v-for="child in item.children"
                :key="child.id"
                class="toc-item"
                :class="{
                  active: child.id === activeItem,
                  [`level-${child.level}`]: true
                }"
              >
                <a
                  href="#"
                  @click.prevent="handleItemClick(child)"
                  class="toc-link"
                >
                  <span class="item-number" v-if="showNumbers">{{ child.number }}</span>
                  <span class="item-title">{{ child.title }}</span>
                  <span class="item-page" v-if="child.page">p. {{ child.page }}</span>
                </a>
              </li>
            </ul>
          </li>
        </ul>
      </nav>

      <div class="toc-progress">
        <div class="progress-bar">
          <div
            class="progress-fill"
            :style="{ width: `${readProgress}%` }"
          ></div>
        </div>
        <div class="progress-text">{{ readProgress }}% complete</div>
      </div>

      <div class="coming-soon">
        <div class="badge">Coming Soon</div>
        <p>Enhanced navigation with search, bookmarks, and reading position sync</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'

/**
 * TableOfContents Component
 *
 * Displays hierarchical table of contents for document navigation.
 * Supports multi-level headings, page numbers, and reading progress.
 *
 * @component
 * @example
 * <TableOfContents
 *   :items="tocItems"
 *   :active-item="currentSection"
 *   @item-click="navigateToSection"
 * />
 */

/**
 * Component props
 */
const props = defineProps({
  /**
   * Array of TOC items with hierarchical structure
   * @type {Array<{id: string, title: string, level: number, page?: number, children?: Array}>}
   */
  items: {
    type: Array,
    default: () => []
  },

  /**
   * ID of currently active/visible item
   * @type {string}
   */
  activeItem: {
    type: String,
    default: null
  },

  /**
   * Reading progress percentage (0-100)
   * @type {number}
   */
  readProgress: {
    type: Number,
    default: 0
  },

  /**
   * Whether to show section numbers
   * @type {boolean}
   */
  showNumbers: {
    type: Boolean,
    default: true
  }
})

/**
 * Component events
 */
const emit = defineEmits([
  /**
   * Emitted when a TOC item is clicked
   * @param {object} item - The clicked TOC item
   */
  'item-click',

  /**
   * Emitted when TOC needs to be refreshed
   */
  'refresh'
])

/**
 * Whether TOC is collapsed
 */
const isCollapsed = ref(false)

/**
 * Toggle collapse state
 */
const toggleCollapse = () => {
  isCollapsed.value = !isCollapsed.value
}

/**
 * Handle TOC item click
 * @param {object} item - The clicked item
 */
const handleItemClick = (item) => {
  emit('item-click', item)
}
</script>

<style scoped>
.table-of-contents {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: white;
  border-radius: 8px;
  overflow: hidden;
}

.toc-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem;
  border-bottom: 1px solid #e5e7eb;
}

.toc-header h3 {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 600;
  color: #111827;
}

.collapse-btn {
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
  font-size: 0.875rem;
}

.collapse-btn:hover {
  background: #e5e7eb;
}

.toc-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  padding: 1rem;
}

.empty-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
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

.toc-nav {
  flex: 1;
}

.toc-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.toc-list.nested {
  margin-left: 1rem;
  margin-top: 0.25rem;
}

.toc-item {
  margin-bottom: 0.25rem;
}

.toc-link {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 0.75rem;
  text-decoration: none;
  color: #374151;
  border-radius: 4px;
  transition: all 0.2s;
  font-size: 0.9375rem;
  line-height: 1.4;
}

.toc-link:hover {
  background: #f3f4f6;
  color: #111827;
}

.toc-item.active .toc-link {
  background: #dbeafe;
  color: #1e40af;
  font-weight: 500;
}

.item-number {
  flex-shrink: 0;
  font-size: 0.8125rem;
  color: #9ca3af;
  min-width: 2rem;
}

.toc-item.active .item-number {
  color: #3b82f6;
  font-weight: 600;
}

.item-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.item-page {
  flex-shrink: 0;
  font-size: 0.75rem;
  color: #9ca3af;
}

.toc-item.level-1 .toc-link {
  font-weight: 600;
}

.toc-item.level-2 .toc-link {
  font-size: 0.875rem;
}

.toc-item.level-3 .toc-link {
  font-size: 0.8125rem;
  color: #6b7280;
}

.toc-progress {
  margin-top: 1rem;
  padding-top: 1rem;
  border-top: 1px solid #e5e7eb;
}

.progress-bar {
  height: 6px;
  background: #e5e7eb;
  border-radius: 3px;
  overflow: hidden;
  margin-bottom: 0.5rem;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #3b82f6, #8b5cf6);
  border-radius: 3px;
  transition: width 0.3s ease;
}

.progress-text {
  font-size: 0.75rem;
  color: #6b7280;
  text-align: center;
}

.coming-soon {
  margin-top: 1rem;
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
