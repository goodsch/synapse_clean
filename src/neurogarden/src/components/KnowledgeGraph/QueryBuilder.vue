<template>
  <div class="query-builder bg-gray-50 rounded-lg p-4">
    <div class="space-y-4">
      <!-- Query Input -->
      <div>
        <label for="query-input" class="block text-sm font-medium text-gray-700 mb-2">
          Graph Query
        </label>
        <div class="flex gap-2">
          <input
            id="query-input"
            v-model="query"
            type="text"
            placeholder="e.g., 'Find all concepts related to neural networks'"
            @keydown.enter="handleSubmit"
            class="flex-1 px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
            aria-describedby="query-help"
          />
          <button
            @click="handleSubmit"
            :disabled="!query.trim()"
            class="px-4 py-2 bg-primary-600 text-white hover:bg-primary-700 disabled:bg-gray-300 disabled:cursor-not-allowed rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
            type="button"
          >
            Search
          </button>
        </div>
        <p id="query-help" class="mt-1 text-xs text-gray-600">
          Enter a natural language query or use Cypher syntax
        </p>
      </div>

      <!-- Query Options -->
      <details class="group">
        <summary class="cursor-pointer text-sm font-medium text-gray-700 hover:text-gray-900 flex items-center gap-2">
          <svg
            class="w-4 h-4 transition-transform group-open:rotate-90"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
          </svg>
          Advanced Options
        </summary>

        <div class="mt-3 space-y-3 pl-6">
          <!-- Start Node -->
          <div>
            <label for="start-node" class="block text-sm text-gray-700 mb-1">
              Start Node (optional)
            </label>
            <input
              id="start-node"
              v-model="options.startNodeId"
              type="text"
              placeholder="Node ID to start from"
              class="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          <!-- Depth -->
          <div>
            <label for="depth" class="block text-sm text-gray-700 mb-1">
              Max Depth: {{ options.depth }}
            </label>
            <input
              id="depth"
              v-model.number="options.depth"
              type="range"
              min="1"
              max="5"
              step="1"
              class="w-full"
            />
            <div class="flex justify-between text-xs text-gray-600">
              <span>1</span>
              <span>5</span>
            </div>
          </div>

          <!-- Result Limit -->
          <div>
            <label for="limit" class="block text-sm text-gray-700 mb-1">
              Result Limit
            </label>
            <select
              id="limit"
              v-model.number="options.limit"
              class="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option :value="50">50 results</option>
              <option :value="100">100 results</option>
              <option :value="200">200 results</option>
              <option :value="500">500 results</option>
              <option :value="1000">1000 results</option>
            </select>
          </div>
        </div>
      </details>

      <!-- Quick Queries -->
      <div>
        <label class="block text-sm font-medium text-gray-700 mb-2">
          Quick Queries
        </label>
        <div class="grid grid-cols-2 gap-2">
          <button
            v-for="quickQuery in quickQueries"
            :key="quickQuery.label"
            @click="applyQuickQuery(quickQuery)"
            class="px-3 py-2 text-xs bg-white border border-gray-300 hover:bg-gray-50 rounded text-left focus:outline-none focus:ring-2 focus:ring-primary-500"
            type="button"
          >
            {{ quickQuery.label }}
          </button>
        </div>
      </div>

      <!-- Query History -->
      <div v-if="queryHistory.length > 0">
        <label class="block text-sm font-medium text-gray-700 mb-2">
          Recent Queries
        </label>
        <div class="space-y-1 max-h-32 overflow-y-auto">
          <button
            v-for="(historyItem, index) in queryHistory"
            :key="index"
            @click="applyHistoryQuery(historyItem)"
            class="w-full px-3 py-2 text-xs bg-white border border-gray-200 hover:bg-gray-50 rounded text-left truncate focus:outline-none focus:ring-2 focus:ring-primary-500"
            type="button"
          >
            {{ historyItem }}
          </button>
        </div>
        <button
          @click="clearHistory"
          class="mt-2 text-xs text-red-600 hover:text-red-700 focus:outline-none focus:underline"
          type="button"
        >
          Clear History
        </button>
      </div>

      <!-- Clear Button -->
      <button
        @click="handleClear"
        class="w-full px-4 py-2 text-sm bg-gray-100 hover:bg-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
        type="button"
      >
        Clear Query & Reset
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'

interface QuickQuery {
  label: string
  query: string
  options?: {
    depth?: number
    limit?: number
  }
}

const emit = defineEmits<{
  'query-submit': [query: string, options: any]
  'query-clear': []
}>()

const query = ref('')
const options = ref({
  startNodeId: '',
  depth: 3,
  limit: 100
})

const queryHistory = ref<string[]>([])

const quickQueries: QuickQuery[] = [
  {
    label: 'All Concepts',
    query: 'MATCH (n:Concept) RETURN n LIMIT 100',
    options: { depth: 1, limit: 100 }
  },
  {
    label: 'Most Connected',
    query: 'MATCH (n)-[r]-() RETURN n, count(r) as connections ORDER BY connections DESC LIMIT 50',
    options: { depth: 2, limit: 50 }
  },
  {
    label: 'Recent Documents',
    query: 'MATCH (n:Document) RETURN n ORDER BY n.created_at DESC LIMIT 50',
    options: { depth: 1, limit: 50 }
  },
  {
    label: 'Pathway Clusters',
    query: 'MATCH (n)-[r:relates_to]-(m) RETURN n, r, m',
    options: { depth: 2, limit: 200 }
  },
  {
    label: 'Entity Network',
    query: 'MATCH (n:Entity)-[r]-(m) RETURN n, r, m LIMIT 100',
    options: { depth: 2, limit: 100 }
  },
  {
    label: 'Topic Hierarchy',
    query: 'MATCH (n:Topic)-[r:extends]->(m:Topic) RETURN n, r, m',
    options: { depth: 3, limit: 200 }
  }
]

function handleSubmit() {
  if (!query.value.trim()) return

  // Add to history
  addToHistory(query.value)

  // Clean options (remove empty values)
  const cleanOptions = {
    ...options.value,
    startNodeId: options.value.startNodeId || undefined
  }

  emit('query-submit', query.value, cleanOptions)
}

function handleClear() {
  query.value = ''
  options.value = {
    startNodeId: '',
    depth: 3,
    limit: 100
  }
  emit('query-clear')
}

function applyQuickQuery(quickQuery: QuickQuery) {
  query.value = quickQuery.query

  if (quickQuery.options) {
    options.value = {
      ...options.value,
      ...quickQuery.options
    }
  }

  handleSubmit()
}

function applyHistoryQuery(historyQuery: string) {
  query.value = historyQuery
  handleSubmit()
}

function addToHistory(queryText: string) {
  const trimmed = queryText.trim()
  if (!trimmed) return

  // Remove if already exists
  const filtered = queryHistory.value.filter(item => item !== trimmed)

  // Add to beginning
  filtered.unshift(trimmed)

  // Keep only last 10
  queryHistory.value = filtered.slice(0, 10)

  // Save to localStorage
  try {
    localStorage.setItem('kg_query_history', JSON.stringify(queryHistory.value))
  } catch (err) {
    console.error('Failed to save query history:', err)
  }
}

function loadHistory() {
  try {
    const saved = localStorage.getItem('kg_query_history')
    if (saved) {
      queryHistory.value = JSON.parse(saved)
    }
  } catch (err) {
    console.error('Failed to load query history:', err)
    queryHistory.value = []
  }
}

function clearHistory() {
  queryHistory.value = []
  try {
    localStorage.removeItem('kg_query_history')
  } catch (err) {
    console.error('Failed to clear query history:', err)
  }
}

onMounted(() => {
  loadHistory()
})
</script>

<style scoped>
/* Scrollbar styling */
.overflow-y-auto::-webkit-scrollbar {
  width: 6px;
}

.overflow-y-auto::-webkit-scrollbar-track {
  background: #f1f5f9;
  border-radius: 3px;
}

.overflow-y-auto::-webkit-scrollbar-thumb {
  background: #cbd5e1;
  border-radius: 3px;
}

.overflow-y-auto::-webkit-scrollbar-thumb:hover {
  background: #94a3b8;
}

/* Details summary styling */
details summary {
  list-style: none;
}

details summary::-webkit-details-marker {
  display: none;
}
</style>
