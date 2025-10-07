<template>
  <div class="search-dropdown-wrapper relative">
    <!-- Search Input -->
    <div class="relative">
      <input
        ref="searchInput"
        v-model="query"
        @input="handleInput"
        @keydown="handleKeydown"
        @focus="isFocused = true"
        @blur="handleBlur"
        type="text"
        :placeholder="placeholder"
        class="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
        :aria-label="ariaLabel"
        :aria-expanded="showDropdown"
        :aria-controls="dropdownId"
        role="combobox"
        aria-autocomplete="list"
      />

      <!-- Search Icon -->
      <MagnifyingGlassIcon
        class="w-5 h-5 text-gray-400 absolute left-3 top-1/2 transform -translate-y-1/2"
        aria-hidden="true"
      />

      <!-- Loading Indicator -->
      <div
        v-if="isSearching"
        class="absolute right-3 top-1/2 transform -translate-y-1/2"
        role="status"
        aria-label="Searching..."
      >
        <div class="animate-spin rounded-full h-4 w-4 border-b-2 border-primary-600" aria-hidden="true"></div>
        <span class="sr-only">Searching...</span>
      </div>
    </div>

    <!-- Dropdown Results -->
    <Transition name="dropdown-fade">
      <div
        v-if="showDropdown"
        :id="dropdownId"
        class="absolute top-full left-0 right-0 mt-2 bg-white rounded-lg shadow-lg border border-gray-200 max-h-96 overflow-y-auto z-50"
        role="listbox"
        :aria-label="dropdownLabel"
      >
        <!-- Results -->
        <div v-if="results.length > 0" class="py-2">
          <button
            v-for="(result, index) in results"
            :key="result.id || index"
            @click="selectResult(result)"
            @mouseenter="selectedIndex = index"
            type="button"
            class="result-item w-full text-left px-4 py-3 hover:bg-gray-50 border-b border-gray-100 last:border-b-0 transition-colors"
            :class="{ 'bg-gray-50': selectedIndex === index }"
            :aria-selected="selectedIndex === index"
            role="option"
          >
            <!-- Title with highlighting -->
            <div class="flex items-start justify-between gap-3 mb-1">
              <h4
                class="font-medium text-gray-900 text-sm line-clamp-1"
                v-html="highlightMatches(result.title, result.matches, 'title')"
              ></h4>

              <!-- Relevance Score -->
              <span
                class="text-xs font-semibold px-2 py-0.5 rounded-full whitespace-nowrap"
                :class="getScoreColorClass(result.relevanceScore)"
                :title="`Relevance: ${(result.relevanceScore * 100).toFixed(0)}%`"
              >
                {{ (result.relevanceScore * 100).toFixed(0) }}%
              </span>
            </div>

            <!-- Content Snippet -->
            <p
              v-if="result.content"
              class="text-xs text-gray-600 line-clamp-2 mb-1"
              v-html="highlightMatches(getSnippet(result.content, result.matches), result.matches, 'content')"
            ></p>

            <!-- Metadata -->
            <div class="flex items-center gap-3 text-xs text-gray-500">
              <span v-if="result.author" class="flex items-center gap-1">
                <UserIcon class="w-3 h-3" />
                {{ result.author }}
              </span>
              <span v-if="result.tags && result.tags.length > 0" class="flex items-center gap-1">
                <TagIcon class="w-3 h-3" />
                {{ result.tags.slice(0, 2).join(', ') }}
                <span v-if="result.tags.length > 2">+{{ result.tags.length - 2 }}</span>
              </span>
            </div>
          </button>
        </div>

        <!-- No Results -->
        <div v-else-if="query.length >= 2 && !isSearching" class="py-8 px-4 text-center">
          <MagnifyingGlassIcon class="w-8 h-8 text-gray-300 mx-auto mb-2" />
          <p class="text-sm text-gray-500">No results found for "{{ query }}"</p>
          <p class="text-xs text-gray-400 mt-1">Try different keywords or check spelling</p>
        </div>

        <!-- Keyboard Shortcuts Hint -->
        <div v-if="results.length > 0" class="px-4 py-2 bg-gray-50 border-t border-gray-200 text-xs text-gray-500">
          <span class="mr-3">
            <kbd class="keyboard-key">↑↓</kbd> Navigate
          </span>
          <span class="mr-3">
            <kbd class="keyboard-key">Enter</kbd> Select
          </span>
          <span>
            <kbd class="keyboard-key">Esc</kbd> Close
          </span>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { useSearchStore } from '../../stores/search'
import { MagnifyingGlassIcon, UserIcon, TagIcon } from '@heroicons/vue/24/outline'
import SearchService from '../../services/search-service'
import { debounceSearch } from '../../utils/debounce'

const props = defineProps({
  placeholder: {
    type: String,
    default: 'Search...'
  },
  ariaLabel: {
    type: String,
    default: 'Search documents'
  },
  documents: {
    type: Array,
    default: () => []
  },
  maxResults: {
    type: Number,
    default: 10
  }
})

const emit = defineEmits(['select'])

const router = useRouter()
const searchStore = useSearchStore()
const searchService = new SearchService({
  threshold: 0.6, // Task requirement: 0.6 relevance threshold
  keys: [
    { name: 'title', weight: 0.5 },
    { name: 'content', weight: 0.2 },
    { name: 'author', weight: 0.15 },
    { name: 'tags', weight: 0.15 }
  ],
  includeMatches: true // For highlighting
})

// State
const searchInput = ref(null)
const query = ref('')
const results = ref([])
const selectedIndex = ref(-1)
const isFocused = ref(false)
const isSearching = ref(false)

// Computed
const dropdownId = computed(() => 'navbar-search-dropdown')
const dropdownLabel = computed(() => results.value.length > 0 ? 'Search results' : 'No results')
const showDropdown = computed(() => {
  return isFocused.value && query.value.length >= 2 && (results.value.length > 0 || !isSearching.value)
})

// Debounced search with 300ms delay (Task requirement)
const debouncedSearch = debounceSearch(async () => {
  if (query.value.length < 2) {
    results.value = []
    return
  }

  isSearching.value = true

  try {
    // Perform Fuse.js fuzzy search
    const searchResults = searchService.search(props.documents, query.value)

    // Limit to top N results (default: 10)
    results.value = searchResults.slice(0, props.maxResults)

    console.log(`[SearchDropdown] Found ${results.value.length} results for "${query.value}"`)
  } catch (error) {
    console.error('[SearchDropdown] Search failed:', error)
    results.value = []
  } finally {
    isSearching.value = false
  }
}, 300) // Task requirement: 300ms debounce

// Methods
function handleInput() {
  selectedIndex.value = -1
  debouncedSearch()
}

function handleKeydown(event) {
  // Arrow Down: Navigate down
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    if (results.value.length > 0) {
      selectedIndex.value = Math.min(selectedIndex.value + 1, results.value.length - 1)
      scrollToSelected()
    }
  }

  // Arrow Up: Navigate up
  if (event.key === 'ArrowUp') {
    event.preventDefault()
    if (results.value.length > 0) {
      selectedIndex.value = Math.max(selectedIndex.value - 1, -1)
      scrollToSelected()
    }
  }

  // Enter: Select result
  if (event.key === 'Enter') {
    event.preventDefault()
    if (selectedIndex.value >= 0 && results.value[selectedIndex.value]) {
      selectResult(results.value[selectedIndex.value])
    } else if (query.value.trim()) {
      // Navigate to full search page
      router.push({ name: 'search', query: { q: query.value } })
      closeDropdown()
    }
  }

  // Escape: Close dropdown
  if (event.key === 'Escape') {
    event.preventDefault()
    closeDropdown()
  }
}

function handleBlur() {
  // Delay to allow click events to fire
  setTimeout(() => {
    isFocused.value = false
    selectedIndex.value = -1
  }, 200)
}

function selectResult(result) {
  emit('select', result)

  // Navigate to document detail page
  if (result.id) {
    router.push({ name: 'document', params: { id: result.id } })
  }

  // Add to search history
  searchStore.addToRecentSearches(query.value)

  closeDropdown()
}

function closeDropdown() {
  isFocused.value = false
  query.value = ''
  results.value = []
  selectedIndex.value = -1
}

function scrollToSelected() {
  nextTick(() => {
    const dropdown = document.getElementById(dropdownId.value)
    if (!dropdown) return

    const items = dropdown.querySelectorAll('.result-item')
    const selected = items[selectedIndex.value]

    if (selected) {
      selected.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }
  })
}

/**
 * Highlight matching terms in text
 * Uses Fuse.js match indices for precise highlighting
 */
function highlightMatches(text, matches = [], key = '') {
  if (!text || !matches.length) return text

  // Find matches for this specific key
  const keyMatches = matches.filter(m => m.key === key)
  if (!keyMatches.length) return text

  let highlightedText = text
  const highlights = []

  keyMatches.forEach(match => {
    match.indices.forEach(([start, end]) => {
      highlights.push({ start, end })
    })
  })

  // Sort by start position (descending) to avoid index shifting
  highlights.sort((a, b) => b.start - a.start)

  highlights.forEach(({ start, end }) => {
    const before = highlightedText.slice(0, start)
    const matchedText = highlightedText.slice(start, end + 1)
    const after = highlightedText.slice(end + 1)

    highlightedText = `${before}<mark class="bg-yellow-200 dark:bg-yellow-600 px-0.5 rounded">${matchedText}</mark>${after}`
  })

  return highlightedText
}

/**
 * Get content snippet around first match
 */
function getSnippet(content, matches = [], maxLength = 150) {
  if (!content) return ''

  // Find first content match
  const contentMatch = matches.find(m => m.key === 'content')

  if (contentMatch && contentMatch.indices.length > 0) {
    const [start] = contentMatch.indices[0]
    const snippetStart = Math.max(0, start - 50)
    const snippetEnd = Math.min(content.length, start + maxLength)

    let snippet = content.slice(snippetStart, snippetEnd)

    if (snippetStart > 0) snippet = '...' + snippet
    if (snippetEnd < content.length) snippet = snippet + '...'

    return snippet
  }

  // Default: first N characters
  return content.slice(0, maxLength) + (content.length > maxLength ? '...' : '')
}

/**
 * Get color class based on relevance score
 */
function getScoreColorClass(score) {
  if (score >= 0.8) return 'bg-green-100 text-green-700'
  if (score >= 0.6) return 'bg-blue-100 text-blue-700'
  if (score >= 0.4) return 'bg-yellow-100 text-yellow-700'
  return 'bg-gray-100 text-gray-700'
}

// Lifecycle
onMounted(() => {
  // Global keyboard shortcut: Cmd/Ctrl + K
  const handleGlobalKeydown = (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'k') {
      event.preventDefault()
      searchInput.value?.focus()
    }
  }

  document.addEventListener('keydown', handleGlobalKeydown)

  // Cleanup
  onBeforeUnmount(() => {
    document.removeEventListener('keydown', handleGlobalKeydown)
    debouncedSearch.cancel?.()
  })
})

// Watch for external query changes
watch(() => props.documents, () => {
  if (query.value.length >= 2) {
    debouncedSearch()
  }
})
</script>

<style scoped>
.keyboard-key {
  display: inline-block;
  padding: 0.5rem 0.125rem;
  background-color: #e5e7eb;
  border: 1px solid #d1d5db;
  border-radius: 0.25rem;
  font-size: 0.75rem;
  font-family: ui-monospace, monospace;
}

.line-clamp-1 {
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.line-clamp-2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

/* Dropdown animation */
.dropdown-fade-enter-active,
.dropdown-fade-leave-active {
  transition: all 0.2s ease;
}

.dropdown-fade-enter-from,
.dropdown-fade-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}

/* Custom scrollbar */
.search-dropdown-wrapper ::-webkit-scrollbar {
  width: 8px;
}

.search-dropdown-wrapper ::-webkit-scrollbar-track {
  background: #f1f5f9;
}

.search-dropdown-wrapper ::-webkit-scrollbar-thumb {
  background: #cbd5e1;
  border-radius: 4px;
}

.search-dropdown-wrapper ::-webkit-scrollbar-thumb:hover {
  background: #94a3b8;
}

/* Accessibility */
@media (prefers-reduced-motion: reduce) {
  .dropdown-fade-enter-active,
  .dropdown-fade-leave-active {
    transition: none !important;
  }
}

@media (prefers-contrast: high) {
  .result-item:hover,
  .result-item.bg-gray-50 {
    outline: 2px solid currentColor;
  }
}
</style>
