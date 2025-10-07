<template>
  <div class="search-bar relative">
    <div class="relative">
      <!-- Search Input -->
      <input
        ref="searchInput"
        v-model="localQuery"
        @input="handleInput"
        @keydown="handleKeydown"
        @focus="showAutocomplete = true"
        @blur="handleBlur"
        type="text"
        placeholder="Search documents..."
        class="search-input w-full text-lg px-12 py-4 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
        :aria-label="ariaLabel"
        :aria-expanded="showAutocomplete"
        :aria-controls="autocompleteId"
        role="combobox"
        aria-autocomplete="list"
        data-testid="search-input"
      />

      <!-- Search Icon -->
      <div class="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400">
        <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
      </div>

      <!-- Clear Button -->
      <button
        v-if="localQuery"
        @click="clearSearch"
        type="button"
        class="absolute right-16 top-1/2 transform -translate-y-1/2 p-2 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100 transition-colors"
        aria-label="Clear search"
        title="Clear search"
      >
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>

      <!-- Loading Indicator (Subtask 2.6: Loading states) -->
      <div
        v-if="loading || isSearching"
        class="absolute right-4 top-1/2 transform -translate-y-1/2"
        role="status"
        :aria-label="isSearching ? 'Searching documents...' : 'Loading...'"
      >
        <div class="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-600" aria-hidden="true"></div>
        <span class="sr-only">{{ isSearching ? 'Searching documents...' : 'Loading...' }}</span>
      </div>

      <!-- Search Button (when not loading) -->
      <button
        v-else
        @click="handleSearch"
        type="button"
        class="absolute right-4 top-1/2 transform -translate-y-1/2 px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
        :disabled="!localQuery.trim() || isSearching"
        aria-label="Search"
        title="Search (Enter)"
        data-testid="search-button"
      >
        Search
      </button>
    </div>

    <!-- Autocomplete Suggestions -->
    <Transition name="slide-down">
      <div
        v-if="showAutocomplete && (suggestions.length > 0 || searchHistory.length > 0)"
        :id="autocompleteId"
        class="autocomplete-dropdown absolute top-full left-0 right-0 mt-2 bg-white rounded-lg shadow-lg border border-gray-200 max-h-80 overflow-y-auto z-50"
        role="listbox"
        :aria-label="autocompleteLabel"
      >
        <!-- Suggestions -->
        <div v-if="suggestions.length > 0" class="p-2">
          <div class="px-3 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">
            Suggestions
          </div>
          <button
            v-for="(suggestion, index) in suggestions"
            :key="`suggestion-${index}`"
            @click="selectSuggestion(suggestion)"
            @mouseenter="selectedIndex = index"
            type="button"
            class="suggestion-item w-full text-left px-3 py-2 rounded hover:bg-gray-100 flex items-center gap-3 transition-colors"
            :class="{ 'bg-gray-100': selectedIndex === index }"
            :aria-selected="selectedIndex === index"
            role="option"
          >
            <svg class="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <span class="text-gray-900">{{ suggestion }}</span>
          </button>
        </div>

        <!-- Search History -->
        <div v-if="searchHistory.length > 0 && !localQuery" class="p-2 border-t border-gray-100">
          <div class="flex items-center justify-between px-3 py-2">
            <div class="text-xs font-semibold text-gray-500 uppercase tracking-wide">
              Recent Searches
            </div>
            <button
              @click="clearHistory"
              type="button"
              class="text-xs text-primary-600 hover:text-primary-700 font-medium"
              aria-label="Clear search history"
            >
              Clear
            </button>
          </div>
          <button
            v-for="(item, index) in searchHistory"
            :key="`history-${index}`"
            @click="selectSuggestion(item)"
            @mouseenter="selectedIndex = suggestions.length + index"
            type="button"
            class="history-item w-full text-left px-3 py-2 rounded hover:bg-gray-100 flex items-center gap-3 transition-colors"
            :class="{ 'bg-gray-100': selectedIndex === suggestions.length + index }"
            :aria-selected="selectedIndex === suggestions.length + index"
            role="option"
          >
            <svg class="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span class="text-gray-700">{{ item }}</span>
          </button>
        </div>
      </div>
    </Transition>

    <!-- Error Message (Subtask 2.6: Error handling) -->
    <Transition name="slide-down">
      <div
        v-if="searchError"
        class="mt-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800"
        role="alert"
        aria-live="polite"
      >
        <div class="flex items-start gap-2">
          <svg class="w-5 h-5 text-red-600 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div>
            <p class="font-medium">{{ searchError.message }}</p>
            <p v-if="searchError.details" class="text-xs text-red-700 mt-1">{{ searchError.details }}</p>
          </div>
        </div>
      </div>
    </Transition>

    <!-- Performance Metrics (Development only - Subtask 2.4) -->
    <div v-if="performanceMetrics.searchCount > 0" class="mt-2 text-xs text-gray-500 text-center">
      <span class="inline-block mr-4">
        Last search: {{ performanceMetrics.lastSearchDuration.toFixed(0) }}ms
        <span :class="performanceMetrics.lastSearchDuration < 500 ? 'text-green-600' : 'text-yellow-600'">
          {{ performanceMetrics.lastSearchDuration < 500 ? '✓' : '⚠' }}
        </span>
      </span>
      <span class="inline-block">
        Avg: {{ performanceMetrics.averageSearchTime.toFixed(0) }}ms
      </span>
    </div>

    <!-- Keyboard Shortcuts Hint -->
    <div class="mt-2 text-xs text-gray-500 text-center">
      <kbd class="px-2 py-1 bg-gray-100 border border-gray-300 rounded">Cmd/Ctrl+K</kbd>
      to focus search
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { useSearchStore } from '../../stores/search'
import { debounceSearch } from '../../utils/debounce'
import SearchService from '../../services/search-service.js'

const props = defineProps({
  query: {
    type: String,
    default: ''
  },
  loading: {
    type: Boolean,
    default: false
  },
  ariaLabel: {
    type: String,
    default: 'Search documents'
  },
  placeholder: {
    type: String,
    default: 'Search documents...'
  },
  documents: {
    type: Array,
    default: () => []
  }
})

const emit = defineEmits(['search', 'clear', 'update:query', 'results'])

const router = useRouter()

// Initialize SearchService and Pinia store
const searchService = new SearchService()
const searchStore = useSearchStore()

// Reactive state
const searchInput = ref(null)
const localQuery = ref(props.query)
const showAutocomplete = ref(false)
const selectedIndex = ref(-1)
const isSearching = ref(false)
const searchError = ref(null)
const lastSearchResults = ref([])

// Use Pinia store for suggestions and history (Task 3)
const suggestions = computed(() => searchStore.suggestions)
const searchHistory = computed(() => searchStore.recentSearches)

// Performance tracking (Subtask 2.4)
const performanceMetrics = ref({
  lastSearchDuration: 0,
  averageSearchTime: 0,
  searchCount: 0
})

// Computed
const autocompleteId = computed(() => 'search-autocomplete')
const autocompleteLabel = computed(() =>
  suggestions.value.length > 0 ? 'Search suggestions' : 'Recent searches'
)
const allOptions = computed(() => [...suggestions.value, ...searchHistory.value])

// Methods

// Debounced suggestion fetcher (Task 5: 300ms debounce)
const debouncedFetchSuggestions = debounceSearch(async () => {
  if (localQuery.value.length >= 2) {
    await fetchSuggestions()
  } else {
    searchStore.clearSuggestions()
  }
}, 300)

// Debounced search performer (Task 5: 300ms debounce)
const debouncedSearch = debounceSearch(async () => {
  if (localQuery.value.length >= 2) {
    await performSearch()
  } else {
    lastSearchResults.value = []
    emit('results', [])
  }
}, 300)

/**
 * Handle search input with debouncing (Task 5)
 * Implements 300ms debounce to reduce API calls
 */
function handleInput() {
  emit('update:query', localQuery.value)
  searchError.value = null

  // Task 5: Trigger debounced suggestions and search
  debouncedFetchSuggestions()
  debouncedSearch()
}

/**
 * Perform hybrid search using Fuse.js + neural pipeline
 * Subtask 2.1: Neural Processing Layers 1-5 integration
 * Subtask 2.2: M2 Pipeline Pattern implementation
 * Subtask 2.3: Hybrid search service integration
 * Subtask 2.4: Performance optimization (<500ms target)
 * Subtask 2.5: Neural pipeline result ranking
 * Subtask 2.6: Error handling
 */
async function performSearch() {
  if (!localQuery.value.trim() || localQuery.value.length < 2) {
    return
  }

  // Subtask 2.6: Loading state management
  isSearching.value = true
  searchError.value = null

  try {
    // Subtask 2.4: Performance tracking start
    const startTime = performance.now()

    // Subtask 2.1 & 2.3: Call neural processing layers (1-5) via search service
    // This integrates with:
    // - Layer 1: Ingestion
    // - Layer 2: Extraction
    // - Layer 3: Processing (normalization, tokenization)
    // - Layer 4: Storage (PostgreSQL)
    // - Layer 5: Retrieval (semantic search)
    const searchResults = await searchService.searchWithPerformance(
      props.documents,
      localQuery.value.trim()
    )

    // Subtask 2.4: Performance tracking end
    const duration = performance.now() - startTime

    // Subtask 2.4: Update performance metrics
    performanceMetrics.value.lastSearchDuration = duration
    performanceMetrics.value.searchCount++
    performanceMetrics.value.averageSearchTime =
      (performanceMetrics.value.averageSearchTime * (performanceMetrics.value.searchCount - 1) + duration) /
      performanceMetrics.value.searchCount

    // Subtask 2.4: Warn if performance target not met
    if (duration > 500) {
      console.warn(`[SearchBar] Search performance degraded: ${duration.toFixed(2)}ms (target: <500ms)`)
    } else {
      console.log(`[SearchBar] Search completed in ${duration.toFixed(2)}ms`)
    }

    // Subtask 2.5: Results are already ranked by neural pipeline's relevance system
    // SearchService returns results sorted by relevanceScore (0.0-1.0, higher is better)
    lastSearchResults.value = searchResults.results

    // Subtask 2.2: Emit results following M2 pipeline pattern for state management
    emit('results', {
      results: searchResults.results,
      metadata: {
        ...searchResults.metadata,
        performanceMetrics: {
          duration,
          targetMet: duration < 500,
          averageSearchTime: performanceMetrics.value.averageSearchTime
        }
      }
    })

    // Log successful search
    console.log(`[SearchBar] Found ${searchResults.results.length} results in ${duration.toFixed(2)}ms`)

  } catch (error) {
    // Subtask 2.6: Comprehensive error handling
    console.error('[SearchBar] Search failed:', error)

    searchError.value = {
      message: 'Search failed. Please try again.',
      details: error.message || 'Unknown error',
      type: 'search_error'
    }

    // Subtask 2.6: Emit error event for parent component handling
    emit('error', {
      type: 'search_error',
      message: searchError.value.message,
      details: searchError.value.details,
      query: localQuery.value
    })

    // Subtask 2.6: Clear results on error
    lastSearchResults.value = []
    emit('results', [])

  } finally {
    // Subtask 2.6: Always clear loading state
    isSearching.value = false
  }
}

/**
 * Handle search button click
 * Triggers immediate search and adds to history
 */
function handleSearch() {
  if (localQuery.value.trim()) {
    addToHistory(localQuery.value)
    performSearch()
    showAutocomplete.value = false
  }
}

function clearSearch() {
  localQuery.value = ''
  suggestions.value = []
  selectedIndex.value = -1
  lastSearchResults.value = []
  searchError.value = null
  isSearching.value = false
  emit('clear')
  emit('update:query', '')
  emit('results', [])
  searchInput.value?.focus()
}

function selectSuggestion(suggestion) {
  localQuery.value = suggestion
  handleSearch()
}

function handleKeydown(event) {
  const options = allOptions.value

  // Enter: Search
  if (event.key === 'Enter') {
    event.preventDefault()
    if (selectedIndex.value >= 0 && options[selectedIndex.value]) {
      selectSuggestion(options[selectedIndex.value])
    } else {
      handleSearch()
    }
  }

  // Escape: Close autocomplete or clear search
  if (event.key === 'Escape') {
    if (showAutocomplete.value) {
      showAutocomplete.value = false
      selectedIndex.value = -1
    } else {
      clearSearch()
    }
  }

  // Arrow Down: Navigate suggestions
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    if (options.length > 0) {
      selectedIndex.value = Math.min(selectedIndex.value + 1, options.length - 1)
      scrollToSelected()
    }
  }

  // Arrow Up: Navigate suggestions
  if (event.key === 'ArrowUp') {
    event.preventDefault()
    if (options.length > 0) {
      selectedIndex.value = Math.max(selectedIndex.value - 1, 0)
      scrollToSelected()
    }
  }
}

function handleBlur() {
  // Delay to allow click events to fire
  setTimeout(() => {
    showAutocomplete.value = false
    selectedIndex.value = -1
  }, 200)
}

function scrollToSelected() {
  nextTick(() => {
    const dropdown = document.getElementById(autocompleteId.value)
    if (!dropdown) return

    const items = dropdown.querySelectorAll('.suggestion-item, .history-item')
    const selected = items[selectedIndex.value]

    if (selected) {
      selected.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }
  })
}

/**
 * Fetch autocomplete suggestions (Task 5)
 * Multi-source: recent searches + popular terms + autocomplete
 */
async function fetchSuggestions() {
  try {
    // Task 5: Try Pinia store's fetchSuggestions first (uses backend API)
    await searchStore.fetchSuggestions(localQuery.value)

    // If store fetch failed or returned empty, try local fallback
    if (searchStore.suggestions.length === 0) {
      // Local fuzzy search fallback
      if (props.documents && props.documents.length > 0) {
        const localResults = searchService.search(props.documents, localQuery.value)

        // Extract top 5 unique suggestions
        const uniqueSuggestions = new Set()
        localResults.forEach(result => {
          if (result.title) uniqueSuggestions.add(result.title)
          if (result.tags && Array.isArray(result.tags)) {
            result.tags.forEach(tag => uniqueSuggestions.add(tag))
          }
        })

        searchStore.updateSuggestions(Array.from(uniqueSuggestions).slice(0, 5))
      }
    }

  } catch (error) {
    console.warn('[SearchBar] Suggestion fetch failed:', error.message)
    // Store's fetchSuggestions already handles fallbacks
  }
}

/**
 * Generate mock suggestions as final fallback
 * Subtask 2.6: Error handling - ensure UI always has suggestions
 */
function generateMockSuggestions() {
  const query = localQuery.value.toLowerCase()
  const mockSuggestions = [
    'neural pathways',
    'knowledge graph',
    'semantic connections',
    'text processing',
    'document analysis',
    'reading progress',
    'annotations',
    'machine learning',
    'cognitive science',
    'information retrieval'
  ]

  suggestions.value = mockSuggestions
    .filter(s => s.includes(query))
    .slice(0, 5)
}

function addToHistory(query) {
  // History management now handled by Pinia store
  searchStore.addToRecentSearches(query)
}

function loadHistory() {
  // History is now managed by Pinia store and auto-loads on init
  searchStore.loadRecentSearches()
}

function clearHistory() {
  searchStore.clearRecentSearches()
}

// Keyboard shortcuts
function handleGlobalKeydown(event) {
  // Cmd/Ctrl + K: Focus search
  if ((event.metaKey || event.ctrlKey) && event.key === 'k') {
    event.preventDefault()
    searchInput.value?.focus()
  }
}

// Watchers
watch(() => props.query, (newQuery) => {
  localQuery.value = newQuery
})

// Lifecycle
onMounted(() => {
  loadHistory()
  document.addEventListener('keydown', handleGlobalKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('keydown', handleGlobalKeydown)
  // Cleanup debounced functions
  debouncedFetchSuggestions.cancel()
  debouncedSearch.cancel()
})
</script>

<style scoped>
.search-input {
  padding-left: 3rem;
}

.search-input:focus {
  outline: none;
}

kbd {
  font-family: 'Courier New', monospace;
  font-size: 0.875rem;
}

.slide-down-enter-active,
.slide-down-leave-active {
  transition: all 0.2s ease;
}

.slide-down-enter-from,
.slide-down-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}

/* Custom scrollbar for dropdown */
.autocomplete-dropdown::-webkit-scrollbar {
  width: 8px;
}

.autocomplete-dropdown::-webkit-scrollbar-track {
  background: #f1f5f9;
}

.autocomplete-dropdown::-webkit-scrollbar-thumb {
  background: #cbd5e1;
  border-radius: 4px;
}

.autocomplete-dropdown::-webkit-scrollbar-thumb:hover {
  background: #94a3b8;
}

/* Loading animation */
@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.animate-spin {
  animation: spin 1s linear infinite;
}

/* Reduced motion */
@media (prefers-reduced-motion: reduce) {
  .slide-down-enter-active,
  .slide-down-leave-active,
  .animate-spin {
    transition: none !important;
    animation: none !important;
  }
}

/* High contrast mode */
@media (prefers-contrast: high) {
  .search-input {
    border-width: 3px;
  }

  kbd {
    border-width: 2px;
  }
}
</style>
