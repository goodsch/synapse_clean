<template>
  <div class="search-view min-h-screen bg-gray-50 py-8">
    <div class="container mx-auto px-4 max-w-7xl">
      <!-- Header -->
      <header class="mb-8">
        <h1 class="text-3xl font-bold text-gray-900 mb-2">Search</h1>
        <p class="text-gray-600">Search across all your documents</p>
      </header>

      <!-- Search Bar -->
      <div class="mb-8 max-w-3xl">
        <SearchBar
          v-model:query="searchStore.query"
          :loading="searchStore.loading"
          @search="handleSearch"
          @clear="handleClear"
        />
      </div>

      <!-- Main Content Area -->
      <div class="flex flex-col lg:flex-row gap-8">
        <!-- Filters Sidebar (Desktop) -->
        <div class="lg:w-80 flex-shrink-0 hidden lg:block">
          <SearchFilters
            :filters="searchStore.filters"
            :document-types="documentTypes"
            :available-tags="availableTags"
            @update:filters="handleFiltersUpdate"
          />
        </div>

        <!-- Results Area -->
        <div class="flex-1">
          <!-- Error Message -->
          <div
            v-if="searchStore.error"
            class="error-message bg-red-50 border border-red-200 rounded-lg p-4 mb-6"
            role="alert"
            aria-live="assertive"
          >
            <div class="flex items-center gap-3">
              <svg class="w-5 h-5 text-red-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span class="text-red-700">{{ searchStore.error }}</span>
              <button
                @click="searchStore.clearError()"
                type="button"
                class="ml-auto text-red-600 hover:text-red-700"
                aria-label="Dismiss error"
              >
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          <!-- Search Results -->
          <SearchResults
            :results="searchStore.results"
            :query="searchStore.query"
            :loading="searchStore.loading"
            :total-results="searchStore.pagination.totalResults"
            :current-page="searchStore.pagination.currentPage"
            :per-page="searchStore.pagination.perPage"
            @page-change="handlePageChange"
            @result-click="handleResultClick"
          />
        </div>
      </div>

      <!-- Mobile Filters Button -->
      <button
        @click="showMobileFilters = true"
        type="button"
        class="lg:hidden fixed bottom-6 right-6 w-14 h-14 bg-primary-600 text-white rounded-full shadow-lg hover:bg-primary-700 transition-colors z-40 flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2"
        aria-label="Show filters"
        title="Filters"
      >
        <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
        </svg>
      </button>

      <!-- Mobile Filters Modal -->
      <Teleport to="body">
        <Transition name="modal">
          <div
            v-if="showMobileFilters"
            class="mobile-filters-modal lg:hidden fixed inset-0 bg-black bg-opacity-50 z-50 flex items-end justify-center"
            @click.self="showMobileFilters = false"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-filters-title"
          >
            <div class="modal-content bg-white w-full max-h-[85vh] rounded-t-2xl overflow-y-auto">
              <div class="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
                <h2 id="mobile-filters-title" class="text-lg font-semibold text-gray-900">Filters</h2>
                <button
                  @click="showMobileFilters = false"
                  type="button"
                  class="p-2 hover:bg-gray-100 rounded-full transition-colors"
                  aria-label="Close filters"
                >
                  <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <div class="p-6">
                <SearchFilters
                  :filters="searchStore.filters"
                  :document-types="documentTypes"
                  :available-tags="availableTags"
                  @update:filters="handleFiltersUpdate"
                />
              </div>
            </div>
          </div>
        </Transition>
      </Teleport>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useSearchStore } from '../stores/search.js'
import SearchBar from '../components/Search/SearchBar.vue'
import SearchResults from '../components/Search/SearchResults.vue'
import SearchFilters from '../components/Search/SearchFilters.vue'

const route = useRoute()
const router = useRouter()
const searchStore = useSearchStore()

const showMobileFilters = ref(false)

// Mock data - will be replaced with API calls
const documentTypes = ref([
  { value: 'txt', label: 'Text', count: 12 },
  { value: 'md', label: 'Markdown', count: 8 },
  { value: 'epub', label: 'EPUB', count: 5 },
  { value: 'pdf', label: 'PDF', count: 3 }
])

const availableTags = ref([
  { value: 'research', label: 'Research', count: 15 },
  { value: 'notes', label: 'Notes', count: 22 },
  { value: 'articles', label: 'Articles', count: 8 },
  { value: 'books', label: 'Books', count: 5 }
])

// Methods
async function handleSearch(query) {
  try {
    await searchStore.performSearch(query)
    updateURL()
  } catch (err) {
    console.error('Search failed:', err)
  }
}

function handleClear() {
  searchStore.clearSearch()
  router.push({ name: 'search' })
}

async function handleFiltersUpdate(filters) {
  try {
    await searchStore.searchWithFilters(filters)
    showMobileFilters.value = false
    updateURL()
  } catch (err) {
    console.error('Filter update failed:', err)
  }
}

function handlePageChange(page) {
  searchStore.setPage(page)
  window.scrollTo({ top: 0, behavior: 'smooth' })
  updateURL()
}

function handleResultClick(result) {
  console.log('Result clicked:', result)
  // Navigation handled in SearchResults component
}

function updateURL() {
  const query = { q: searchStore.query }
  if (searchStore.pagination.currentPage > 1) {
    query.page = searchStore.pagination.currentPage
  }
  router.push({ name: 'search', query })
}

// Initialize from URL
onMounted(() => {
  const urlQuery = route.query.q
  const urlPage = parseInt(route.query.page) || 1

  if (urlQuery) {
    searchStore.query = urlQuery
    handleSearch(urlQuery)
    if (urlPage > 1) {
      searchStore.pagination.currentPage = urlPage
    }
  }
})

// Watch for URL changes (back/forward navigation)
watch(() => route.query, (newQuery) => {
  if (newQuery.q && newQuery.q !== searchStore.query) {
    searchStore.query = newQuery.q
    handleSearch(newQuery.q)
  }
})
</script>

<style scoped>
/* Modal transitions */
.modal-enter-active,
.modal-leave-active {
  transition: opacity 0.3s ease;
}

.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}

.modal-enter-active .modal-content,
.modal-leave-active .modal-content {
  transition: transform 0.3s ease;
}

.modal-enter-from .modal-content,
.modal-leave-to .modal-content {
  transform: translateY(100%);
}

/* Reduced motion */
@media (prefers-reduced-motion: reduce) {
  .modal-enter-active,
  .modal-leave-active,
  .modal-enter-active .modal-content,
  .modal-leave-active .modal-content {
    transition: none !important;
  }
}
</style>