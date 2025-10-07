<template>
  <div class="search-results">
    <!-- Results Header -->
    <div
      v-if="results.length > 0"
      class="results-header flex items-center justify-between mb-6"
      role="status"
      aria-live="polite"
    >
      <h2 class="text-lg font-semibold text-gray-900">
        {{ totalResults }} {{ totalResults === 1 ? 'result' : 'results' }}
        <span v-if="query" class="text-gray-600 font-normal">
          for "<span class="font-medium">{{ query }}</span>"
        </span>
      </h2>

      <!-- View Toggle -->
      <div class="view-toggle flex gap-2" role="group" aria-label="Results view options">
        <button
          @click="viewMode = 'list'"
          type="button"
          class="view-btn px-3 py-2 rounded-md transition-colors"
          :class="viewMode === 'list' ? 'bg-primary-100 text-primary-700' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'"
          :aria-pressed="viewMode === 'list'"
          aria-label="List view"
          title="List view"
        >
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        <button
          @click="viewMode = 'grid'"
          type="button"
          class="view-btn px-3 py-2 rounded-md transition-colors"
          :class="viewMode === 'grid' ? 'bg-primary-100 text-primary-700' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'"
          :aria-pressed="viewMode === 'grid'"
          aria-label="Grid view"
          title="Grid view"
        >
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
          </svg>
        </button>
      </div>
    </div>

    <!-- Results List/Grid -->
    <div
      v-if="results.length > 0"
      :class="viewMode === 'grid' ? 'results-grid' : 'results-list'"
      role="list"
      :aria-label="`Search results (${results.length} items)`"
      data-testid="search-results"
    >
      <article
        v-for="(result, index) in results"
        :key="result.id"
        class="result-item bg-white rounded-lg shadow-sm border border-gray-200 hover:border-primary-300 hover:shadow-md transition-all cursor-pointer"
        :class="viewMode === 'grid' ? 'p-6' : 'p-4'"
        role="listitem"
        :tabindex="0"
        @click="openResult(result)"
        @keydown.enter="openResult(result)"
        @keydown.space.prevent="openResult(result)"
        data-testid="search-result-item"
      >
        <!-- Document Type Badge -->
        <div class="flex items-center gap-2 mb-3">
          <span
            class="type-badge px-2 py-1 text-xs font-semibold rounded"
            :class="getTypeBadgeClass(result.type)"
            role="status"
          >
            {{ result.type.toUpperCase() }}
          </span>
          <span
            v-if="result.relevance"
            class="relevance-score text-xs text-gray-500"
            :aria-label="`Relevance score: ${Math.round(result.relevance * 100)}%`"
            title="Relevance score"
          >
            {{ Math.round(result.relevance * 100) }}% match
          </span>
        </div>

        <!-- Title -->
        <h3 class="text-lg font-semibold text-gray-900 mb-2 line-clamp-2">
          <span v-html="highlightMatches(result.filename, query)"></span>
        </h3>

        <!-- Excerpt with highlights and context -->
        <p
          v-if="result.excerpt"
          class="text-gray-700 text-sm mb-3"
          :class="viewMode === 'grid' ? 'line-clamp-4' : 'line-clamp-2'"
          v-html="highlightExcerpt(result.excerpt, query)"
        ></p>

        <!-- Metadata -->
        <div class="metadata flex items-center gap-4 text-xs text-gray-500">
          <span
            class="flex items-center gap-1"
            :aria-label="`File size: ${formatFileSize(result.size)}`"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
            </svg>
            {{ formatFileSize(result.size) }}
          </span>
          <span
            v-if="result.created_at"
            class="flex items-center gap-1"
            :aria-label="`Created: ${formatDate(result.created_at)}`"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            {{ formatDate(result.created_at) }}
          </span>
          <span
            v-if="result.neural_result?.pathways"
            class="flex items-center gap-1"
            :aria-label="`${result.neural_result.pathways} neural pathways`"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            {{ result.neural_result.pathways }} pathways
          </span>
        </div>

        <!-- Quick Actions -->
        <div class="quick-actions mt-3 pt-3 border-t border-gray-200 flex items-center gap-2">
          <button
            @click.stop="viewInGraph(result)"
            type="button"
            class="quick-action-btn px-3 py-1.5 text-xs font-medium text-primary-700 bg-primary-50 hover:bg-primary-100 rounded transition-colors flex items-center gap-1.5"
            :aria-label="`View ${result.filename} in knowledge graph`"
            title="View in Knowledge Graph"
          >
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
            </svg>
            View in Graph
          </button>
        </div>
      </article>
    </div>

    <!-- Empty State -->
    <div
      v-else-if="!loading"
      class="empty-state text-center py-12"
      role="status"
      aria-live="polite"
    >
      <svg class="w-16 h-16 mx-auto text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
      </svg>
      <h3 class="text-lg font-semibold text-gray-900 mb-2">No results found</h3>
      <p class="text-gray-600 mb-4">
        <span v-if="query">We couldn't find any documents matching "<strong>{{ query }}</strong>"</span>
        <span v-else>Try searching for something</span>
      </p>
      <ul class="text-sm text-gray-500 space-y-1">
        <li>Try different keywords</li>
        <li>Check your spelling</li>
        <li>Use more general terms</li>
        <li>Remove filters to broaden results</li>
      </ul>
    </div>

    <!-- Loading State -->
    <div
      v-else
      class="loading-state flex justify-center items-center py-12"
      role="status"
      aria-live="polite"
    >
      <div class="text-center">
        <div class="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto mb-4" aria-hidden="true"></div>
        <p class="text-gray-600">Searching...</p>
      </div>
    </div>

    <!-- Pagination -->
    <nav
      v-if="totalPages > 1"
      class="pagination flex items-center justify-between mt-8 pt-6 border-t border-gray-200"
      aria-label="Search results pagination"
    >
      <button
        @click="goToPage(currentPage - 1)"
        :disabled="currentPage === 1"
        type="button"
        class="pagination-btn px-4 py-2 text-sm font-medium rounded-md transition-colors"
        :class="currentPage === 1 ? 'bg-gray-100 text-gray-400 cursor-not-allowed' : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-300'"
        aria-label="Previous page"
      >
        Previous
      </button>

      <div class="page-numbers flex gap-2" role="list">
        <button
          v-for="page in visiblePages"
          :key="page"
          @click="goToPage(page)"
          type="button"
          class="page-btn w-10 h-10 text-sm font-medium rounded-md transition-colors"
          :class="page === currentPage ? 'bg-primary-600 text-white' : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-300'"
          :aria-label="`Page ${page}`"
          :aria-current="page === currentPage ? 'page' : undefined"
        >
          {{ page }}
        </button>
      </div>

      <button
        @click="goToPage(currentPage + 1)"
        :disabled="currentPage === totalPages"
        type="button"
        class="pagination-btn px-4 py-2 text-sm font-medium rounded-md transition-colors"
        :class="currentPage === totalPages ? 'bg-gray-100 text-gray-400 cursor-not-allowed' : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-300'"
        aria-label="Next page"
      >
        Next
      </button>
    </nav>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useFeatureNavigation } from '../../composables/useFeatureNavigation'
import { highlightText, extractContextWithHighlights } from '../../utils/highlighter'

const props = defineProps({
  results: {
    type: Array,
    required: true
  },
  query: {
    type: String,
    default: ''
  },
  loading: {
    type: Boolean,
    default: false
  },
  totalResults: {
    type: Number,
    default: 0
  },
  currentPage: {
    type: Number,
    default: 1
  },
  perPage: {
    type: Number,
    default: 20
  }
})

const emit = defineEmits(['page-change', 'result-click'])

const router = useRouter()
const { viewInGraph: navigateToGraph } = useFeatureNavigation()
const viewMode = ref('list')

// Computed
const totalPages = computed(() => Math.ceil(props.totalResults / props.perPage))

const visiblePages = computed(() => {
  const pages = []
  const maxVisible = 7
  const current = props.currentPage
  const total = totalPages.value

  if (total <= maxVisible) {
    for (let i = 1; i <= total; i++) {
      pages.push(i)
    }
  } else {
    pages.push(1)

    if (current > 3) {
      pages.push('...')
    }

    for (let i = Math.max(2, current - 1); i <= Math.min(total - 1, current + 1); i++) {
      pages.push(i)
    }

    if (current < total - 2) {
      pages.push('...')
    }

    pages.push(total)
  }

  return pages
})

// Methods
function openResult(result) {
  emit('result-click', result)
  router.push(`/reader/${result.id}`)
}

function goToPage(page) {
  if (page !== '...' && page >= 1 && page <= totalPages.value) {
    emit('page-change', page)
  }
}

/**
 * Highlight matches in text using mark.js utility
 * For titles and short text, uses simple highlighting
 */
function highlightMatches(text, query) {
  if (!text || !query) return text
  return highlightText(text, query)
}

/**
 * Extract context with highlights for excerpts
 * Shows 50 characters of context around each match
 */
function highlightExcerpt(text, query) {
  if (!text || !query) return text
  return extractContextWithHighlights(text, query, 50)
}

function getTypeBadgeClass(type) {
  const classes = {
    txt: 'bg-blue-100 text-blue-700',
    md: 'bg-green-100 text-green-700',
    epub: 'bg-purple-100 text-purple-700',
    pdf: 'bg-red-100 text-red-700'
  }
  return classes[type.toLowerCase()] || 'bg-gray-100 text-gray-700'
}

function formatFileSize(bytes) {
  if (!bytes) return '0 KB'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatDate(dateString) {
  if (!dateString) return 'N/A'
  return new Date(dateString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  })
}

function viewInGraph(result) {
  navigateToGraph({
    documentId: result.id,
    nodeLabel: result.filename,
    searchQuery: props.query
  })
}
</script>

<style scoped>
.results-list {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.results-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 1.5rem;
}

.result-item:focus {
  outline: 2px solid #3b82f6;
  outline-offset: 2px;
}

.line-clamp-2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.line-clamp-4 {
  display: -webkit-box;
  -webkit-line-clamp: 4;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

mark {
  padding: 0 2px;
  border-radius: 2px;
}

/* Responsive design */
@media (max-width: 768px) {
  .results-grid {
    grid-template-columns: 1fr;
  }

  .page-numbers {
    display: none;
  }
}

/* Reduced motion */
@media (prefers-reduced-motion: reduce) {
  .result-item,
  .pagination-btn,
  .page-btn {
    transition: none !important;
  }

  .animate-spin {
    animation: none !important;
  }
}

/* High contrast mode */
@media (prefers-contrast: high) {
  .result-item {
    border-width: 2px;
  }

  mark {
    outline: 2px solid currentColor;
  }
}
</style>
