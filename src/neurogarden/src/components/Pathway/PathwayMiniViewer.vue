<template>
  <div class="pathway-mini-viewer bg-white border-l border-gray-200 flex flex-col h-full">
    <!-- Header -->
    <div class="border-b border-gray-200 p-4">
      <h3 class="text-lg font-semibold text-gray-900 mb-2">Neural Pathways</h3>
      <p class="text-sm text-gray-600">
        {{ pathwayCount }} pathways for this document
      </p>
    </div>

    <!-- Content -->
    <div class="flex-1 overflow-y-auto p-4">
      <!-- Loading State -->
      <div v-if="loading" class="flex justify-center items-center h-32">
        <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
      </div>

      <!-- Error State -->
      <div v-else-if="error" class="text-center text-red-600 p-4">
        <p class="text-sm">{{ error }}</p>
        <button
          @click="reload"
          class="mt-2 px-3 py-1 text-xs bg-primary-600 text-white rounded hover:bg-primary-700"
        >
          Retry
        </button>
      </div>

      <!-- Pathways List -->
      <div v-else-if="pathways.length > 0" class="space-y-3">
        <button
          v-for="pathway in displayedPathways"
          :key="pathway.id"
          @click="selectPathway(pathway)"
          :class="[
            'w-full text-left p-3 rounded-lg border transition',
            selectedPathway?.id === pathway.id
              ? 'border-primary-500 bg-primary-50'
              : 'border-gray-200 hover:border-primary-300 hover:bg-gray-50'
          ]"
        >
          <div class="flex items-start justify-between mb-2">
            <span class="text-xs font-medium text-primary-600 uppercase">
              {{ pathway.relationship_type }}
            </span>
            <span class="text-xs text-gray-500">
              {{ Math.round(pathway.strength * 100) }}%
            </span>
          </div>
          <div class="text-sm text-gray-900 mb-1">
            {{ pathway.source_concept }}
          </div>
          <div class="flex items-center text-xs text-gray-500">
            <svg class="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7l5 5m0 0l-5 5m5-5H6" />
            </svg>
            {{ pathway.target_concept }}
          </div>
        </button>

        <!-- Show More Button -->
        <button
          v-if="pathways.length > maxDisplay"
          @click="showAll = !showAll"
          class="w-full px-3 py-2 text-sm text-primary-600 hover:text-primary-700 hover:bg-primary-50 rounded-lg transition"
        >
          {{ showAll ? 'Show Less' : `Show ${pathways.length - maxDisplay} More` }}
        </button>
      </div>

      <!-- Empty State -->
      <div v-else class="text-center text-gray-500 p-8">
        <svg class="w-12 h-12 mx-auto mb-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
        </svg>
        <p class="text-sm">No neural pathways found for this document</p>
      </div>
    </div>

    <!-- Footer -->
    <div class="border-t border-gray-200 p-4">
      <button
        @click="viewFullPathways"
        class="w-full px-4 py-2 bg-primary-600 text-white text-sm rounded-lg hover:bg-primary-700 transition focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
      >
        View Full Pathway Visualization
      </button>

      <!-- Quick Stats -->
      <div v-if="stats" class="mt-3 grid grid-cols-3 gap-2 text-center">
        <div>
          <div class="text-xs text-gray-500">Concepts</div>
          <div class="text-sm font-semibold text-gray-900">{{ stats.concepts }}</div>
        </div>
        <div>
          <div class="text-xs text-gray-500">Relations</div>
          <div class="text-sm font-semibold text-gray-900">{{ stats.relations }}</div>
        </div>
        <div>
          <div class="text-xs text-gray-500">Avg Strength</div>
          <div class="text-sm font-semibold text-gray-900">{{ stats.avgStrength }}%</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { usePathwayStore } from '../../stores/pathway'
import type { PathwayInfo } from '../../services/api'

const props = defineProps<{
  documentId?: string
}>()

const router = useRouter()
const pathwayStore = usePathwayStore()

// State
const loading = ref(false)
const error = ref<string | null>(null)
const pathways = ref<PathwayInfo[]>([])
const selectedPathway = ref<PathwayInfo | null>(null)
const showAll = ref(false)
const maxDisplay = 5

// Computed
const pathwayCount = computed(() => pathways.value.length)

const displayedPathways = computed(() => {
  return showAll.value ? pathways.value : pathways.value.slice(0, maxDisplay)
})

const stats = computed(() => {
  if (pathways.value.length === 0) return null

  const concepts = new Set<string>()
  let totalStrength = 0

  pathways.value.forEach(p => {
    concepts.add(p.source_concept)
    concepts.add(p.target_concept)
    totalStrength += p.strength
  })

  return {
    concepts: concepts.size,
    relations: pathways.value.length,
    avgStrength: Math.round((totalStrength / pathways.value.length) * 100)
  }
})

// Methods
async function loadPathways() {
  if (!props.documentId) return

  loading.value = true
  error.value = null

  try {
    const response = await pathwayStore.loadPathwaysForContent(props.documentId)
    pathways.value = response.pathways || []
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Failed to load pathways'
    console.error('Failed to load pathways:', err)
  } finally {
    loading.value = false
  }
}

function reload() {
  loadPathways()
}

function selectPathway(pathway: PathwayInfo) {
  selectedPathway.value = selectedPathway.value?.id === pathway.id ? null : pathway
  pathwayStore.selectNode({
    id: pathway.source_concept,
    label: pathway.source_concept,
    type: 'concept'
  })
}

function viewFullPathways() {
  router.push({
    name: 'pathways',
    query: { document: props.documentId }
  })
}

// Lifecycle
onMounted(() => {
  loadPathways()
})

// Watch for document changes
watch(() => props.documentId, () => {
  loadPathways()
})
</script>

<style scoped>
.pathway-mini-viewer {
  width: 320px;
  min-width: 320px;
  max-width: 400px;
}
</style>
