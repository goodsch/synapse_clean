<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useNeuralContext } from '../composables/useNeuralContext'
import {
  BookOpenIcon,
  MagnifyingGlassIcon,
  Square3Stack3DIcon,
  ShareIcon,
  DocumentTextIcon,
  ArrowTrendingUpIcon,
  CpuChipIcon,
  CircleStackIcon,
  BoltIcon,
  BeakerIcon,
  CloudArrowUpIcon,
  ChartBarIcon
} from '@heroicons/vue/24/outline'

const router = useRouter()
const neuralContext = useNeuralContext()

const stats = ref({
  documents: 0,
  entities: 0,
  relationships: 0,
  pathways: 0,
  processing: 0
})

const recentDocuments = ref<any[]>([])
const systemHealth = ref({
  cortex: 'healthy',
  neo4j: 'healthy',
  qdrant: 'healthy',
  redis: 'healthy'
})

const features = [
  {
    title: '15-Layer Neural Processing',
    description: 'From ingestion to consolidation with Cognee integration. Layers 1-5 handle basic processing, 6-10 advanced cognification, and 11-15 deep understanding.',
    icon: CpuChipIcon,
    route: '/library',
    gradient: 'from-indigo-500 to-purple-600'
  },
  {
    title: 'Knowledge Graph',
    description: 'Neo4j-powered graph with 11 relationship types including hierarchical, sequential, dependency, and evidential connections.',
    icon: Square3Stack3DIcon,
    route: '/knowledge-graph',
    gradient: 'from-purple-500 to-pink-600'
  },
  {
    title: 'Neural Pathways',
    description: 'Biological-inspired decay mechanisms with temporal, usage-based, semantic, and confidence-based decay patterns.',
    icon: ShareIcon,
    route: '/pathways',
    gradient: 'from-pink-500 to-rose-600'
  },
  {
    title: 'Real-time Processing',
    description: 'Live visualization of the processing pipeline with performance metrics, bottleneck detection, and system health monitoring.',
    icon: BoltIcon,
    route: '/search',
    gradient: 'from-blue-500 to-indigo-600'
  },
  {
    title: 'Multi-Source Ingestion',
    description: 'Support for 9+ ingestion sources including Karakeep, Reddit, Logseq, PDFs, and more with unified processing pipeline.',
    icon: CloudArrowUpIcon,
    route: '/upload',
    gradient: 'from-green-500 to-teal-600'
  },
  {
    title: 'Semantic Search',
    description: 'Qdrant vector search with contextual retrieval, concept matching, and relationship-aware query expansion.',
    icon: MagnifyingGlassIcon,
    route: '/search',
    gradient: 'from-cyan-500 to-blue-600'
  }
]

const quickStartSteps = [
  {
    number: '01',
    title: 'Upload Document',
    description: 'Start by uploading your first document (PDF, text, or markdown)',
    icon: CloudArrowUpIcon,
    route: '/upload'
  },
  {
    number: '02',
    title: 'Neural Processing',
    description: 'Watch as Synapse processes through 15 layers of neural cognification',
    icon: CpuChipIcon,
    route: '/library'
  },
  {
    number: '03',
    title: 'Explore Graph',
    description: 'Navigate the knowledge graph to discover connections and relationships',
    icon: Square3Stack3DIcon,
    route: '/knowledge-graph'
  },
  {
    number: '04',
    title: 'Search & Discover',
    description: 'Use semantic search to find concepts and insights across your knowledge base',
    icon: MagnifyingGlassIcon,
    route: '/search'
  }
]

const quickActions = [
  {
    title: 'Search Knowledge',
    description: 'Find concepts and documents',
    icon: MagnifyingGlassIcon,
    route: '/search',
    color: 'blue'
  },
  {
    title: 'Knowledge Graph',
    description: 'Explore neural connections',
    icon: Square3Stack3DIcon,
    route: '/knowledge-graph',
    color: 'purple'
  },
  {
    title: 'Neural Pathways',
    description: 'Visualize concept relationships',
    icon: ShareIcon,
    route: '/pathways',
    color: 'pink'
  },
  {
    title: 'Library',
    description: 'Browse your documents',
    icon: BookOpenIcon,
    route: '/library',
    color: 'indigo'
  }
]

const healthStatus = computed(() => {
  const statuses = Object.values(systemHealth.value)
  const healthy = statuses.filter(s => s === 'healthy').length
  const total = statuses.length

  if (healthy === total) return { text: 'All Systems Healthy', color: 'green' }
  if (healthy > total / 2) return { text: 'Partial Systems Healthy', color: 'yellow' }
  return { text: 'System Issues Detected', color: 'red' }
})

async function loadStats() {
  try {
    const response = await fetch('http://localhost:8001/stats')
    if (response.ok) {
      const data = await response.json()
      stats.value = data
    }
  } catch (error) {
    console.error('Failed to fetch stats:', error)
  }
}

async function loadRecentDocuments() {
  try {
    const response = await fetch('http://localhost:8001/api/content?limit=5&sort=created_at')
    if (response.ok) {
      const data = await response.json()
      recentDocuments.value = data.items || []
    }
  } catch (error) {
    console.error('Failed to fetch recent documents:', error)
  }
}

async function checkSystemHealth() {
  try {
    const response = await fetch('http://localhost:8001/health')
    if (response.ok) {
      const data = await response.json()
      systemHealth.value = {
        cortex: data.cortex?.status || 'unknown',
        neo4j: data.databases?.neo4j?.status || 'unknown',
        qdrant: data.databases?.qdrant?.status || 'unknown',
        redis: data.databases?.redis?.status || 'unknown'
      }
    }
  } catch (error) {
    console.error('Failed to check system health:', error)
  }
}

function navigateTo(route: string) {
  router.push(route)
}

function openDocument(docId: string) {
  neuralContext.navigateToDocument(docId, { fromView: 'home' })
}

function getHealthColor(status: string) {
  switch (status) {
    case 'healthy': return 'text-green-600'
    case 'degraded': return 'text-yellow-600'
    case 'unhealthy': return 'text-red-600'
    default: return 'text-gray-600'
  }
}

onMounted(async () => {
  await Promise.all([
    loadStats(),
    loadRecentDocuments(),
    checkSystemHealth()
  ])
})
</script>

<template>
  <div class="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50">
    <!-- Hero Section -->
    <section class="relative overflow-hidden">
      <div class="absolute inset-0 bg-gradient-to-r from-indigo-500/10 to-purple-500/10 pointer-events-none"></div>
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 md:py-28 relative">
        <div class="text-center animate-fade-in">
          <div class="inline-block mb-4 px-4 py-2 bg-indigo-100 text-indigo-700 rounded-full text-sm font-semibold">
            Autonomous Neural Coordination System
          </div>
          <h1 class="text-5xl md:text-6xl lg:text-7xl font-bold text-gray-900 mb-6">
            Welcome to <span class="bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">Synapse</span>
          </h1>
          <p class="text-xl md:text-2xl text-gray-600 mb-8 max-w-3xl mx-auto leading-relaxed">
            Experience the power of 15-layer neural processing that transforms your documents into
            an interconnected knowledge graph with biological-inspired learning
          </p>
          <div class="flex flex-col sm:flex-row justify-center gap-4">
            <router-link
              to="/upload"
              class="group bg-gradient-to-r from-indigo-600 to-purple-600 text-white px-8 py-4 rounded-lg hover:shadow-xl transition-all transform hover:-translate-y-0.5 font-semibold text-lg"
              aria-label="Get started by uploading a document"
            >
              <span class="flex items-center justify-center gap-2">
                <CloudArrowUpIcon class="w-6 h-6" />
                Get Started
              </span>
            </router-link>
            <router-link
              to="/library"
              class="group bg-white text-indigo-600 px-8 py-4 rounded-lg border-2 border-indigo-600 hover:bg-indigo-50 transition-all transform hover:-translate-y-0.5 font-semibold text-lg"
              aria-label="Explore your document library"
            >
              <span class="flex items-center justify-center gap-2">
                <BookOpenIcon class="w-6 h-6" />
                Explore Library
              </span>
            </router-link>
          </div>
        </div>
      </div>
    </section>

    <!-- System Health & Stats -->
    <section class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div class="bg-white rounded-2xl shadow-lg p-6 md:p-8 animate-fade-in" style="animation-delay: 0.1s">
        <div class="flex flex-col md:flex-row items-start md:items-center justify-between mb-6">
          <div>
            <h3 class="text-lg font-semibold text-gray-900">System Health</h3>
            <p :class="['text-sm mt-1', `text-${healthStatus.color}-600`]">{{ healthStatus.text }}</p>
          </div>
          <div class="flex gap-6 mt-4 md:mt-0">
            <div class="text-center">
              <div :class="['w-3 h-3 rounded-full mx-auto mb-1', getHealthColor(systemHealth.cortex).replace('text-', 'bg-')]"></div>
              <span class="text-xs text-gray-600">Cortex</span>
            </div>
            <div class="text-center">
              <div :class="['w-3 h-3 rounded-full mx-auto mb-1', getHealthColor(systemHealth.neo4j).replace('text-', 'bg-')]"></div>
              <span class="text-xs text-gray-600">Neo4j</span>
            </div>
            <div class="text-center">
              <div :class="['w-3 h-3 rounded-full mx-auto mb-1', getHealthColor(systemHealth.qdrant).replace('text-', 'bg-')]"></div>
              <span class="text-xs text-gray-600">Qdrant</span>
            </div>
            <div class="text-center">
              <div :class="['w-3 h-3 rounded-full mx-auto mb-1', getHealthColor(systemHealth.redis).replace('text-', 'bg-')]"></div>
              <span class="text-xs text-gray-600">Redis</span>
            </div>
          </div>
        </div>

        <!-- Stats Grid -->
        <div class="grid grid-cols-2 md:grid-cols-5 gap-4 mt-6">
          <div class="text-center p-4 bg-gradient-to-br from-indigo-50 to-indigo-100 rounded-xl">
            <div class="text-3xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">{{ stats.documents }}</div>
            <div class="text-gray-600 mt-1 text-sm font-medium">Documents</div>
          </div>
          <div class="text-center p-4 bg-gradient-to-br from-purple-50 to-purple-100 rounded-xl">
            <div class="text-3xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">{{ stats.entities }}</div>
            <div class="text-gray-600 mt-1 text-sm font-medium">Entities</div>
          </div>
          <div class="text-center p-4 bg-gradient-to-br from-pink-50 to-pink-100 rounded-xl">
            <div class="text-3xl font-bold bg-gradient-to-r from-pink-600 to-rose-600 bg-clip-text text-transparent">{{ stats.relationships }}</div>
            <div class="text-gray-600 mt-1 text-sm font-medium">Relationships</div>
          </div>
          <div class="text-center p-4 bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl">
            <div class="text-3xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">{{ stats.pathways }}</div>
            <div class="text-gray-600 mt-1 text-sm font-medium">Neural Pathways</div>
          </div>
          <div class="text-center p-4 bg-gradient-to-br from-green-50 to-green-100 rounded-xl">
            <div class="text-3xl font-bold bg-gradient-to-r from-green-600 to-teal-600 bg-clip-text text-transparent">{{ stats.processing }}</div>
            <div class="text-gray-600 mt-1 text-sm font-medium">Processing</div>
          </div>
        </div>
      </div>
    </section>

    <!-- Features Section -->
    <section class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div class="text-center mb-12 animate-fade-in" style="animation-delay: 0.2s">
        <h2 class="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
          Powerful Features Built for Intelligence
        </h2>
        <p class="text-lg text-gray-600 max-w-3xl mx-auto">
          Synapse combines cutting-edge neural processing with biological-inspired learning mechanisms
          to create a truly intelligent knowledge management system
        </p>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        <button
          v-for="(feature, index) in features"
          :key="feature.title"
          @click="navigateTo(feature.route)"
          class="group bg-white rounded-2xl shadow-lg p-8 hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-1 text-left focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 animate-fade-in"
          :style="`animation-delay: ${0.3 + index * 0.1}s`"
          :aria-label="`Navigate to ${feature.title}`"
        >
          <div :class="['w-14 h-14 rounded-xl bg-gradient-to-br', feature.gradient, 'flex items-center justify-center mb-4 group-hover:scale-110 transition-transform']">
            <component :is="feature.icon" class="w-8 h-8 text-white" />
          </div>
          <h3 class="text-xl font-bold text-gray-900 mb-3 group-hover:text-indigo-600 transition-colors">
            {{ feature.title }}
          </h3>
          <p class="text-gray-600 leading-relaxed">{{ feature.description }}</p>
        </button>
      </div>
    </section>

    <!-- Quick Start Guide -->
    <section class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div class="bg-gradient-to-br from-indigo-500 to-purple-600 rounded-3xl p-8 md:p-12 text-white animate-fade-in" style="animation-delay: 0.4s">
        <div class="text-center mb-12">
          <h2 class="text-3xl md:text-4xl font-bold mb-4">Get Started in Minutes</h2>
          <p class="text-lg text-indigo-100 max-w-2xl mx-auto">
            Follow these simple steps to unlock the full potential of your knowledge base
          </p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <button
            v-for="(step, index) in quickStartSteps"
            :key="step.number"
            @click="navigateTo(step.route)"
            class="group bg-white/10 backdrop-blur-sm rounded-2xl p-6 hover:bg-white/20 transition-all text-left border border-white/20 focus:outline-none focus:ring-2 focus:ring-white focus:ring-offset-2 focus:ring-offset-indigo-600"
            :aria-label="`Step ${step.number}: ${step.title}`"
          >
            <div class="text-4xl font-bold text-white/40 mb-3">{{ step.number }}</div>
            <component :is="step.icon" class="w-10 h-10 text-white mb-4 group-hover:scale-110 transition-transform" />
            <h3 class="text-xl font-bold mb-2">{{ step.title }}</h3>
            <p class="text-indigo-100 text-sm">{{ step.description }}</p>
          </button>
        </div>
      </div>
    </section>

    <!-- Recent Documents -->
    <section v-if="recentDocuments.length > 0" class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div class="flex items-center justify-between mb-8">
        <h2 class="text-3xl font-bold text-gray-900">Recent Documents</h2>
        <router-link
          to="/library"
          class="text-indigo-600 hover:text-indigo-700 font-semibold flex items-center gap-2 group"
        >
          View All
          <BookOpenIcon class="w-5 h-5 group-hover:translate-x-1 transition-transform" />
        </router-link>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <button
          v-for="doc in recentDocuments"
          :key="doc.id"
          @click="openDocument(doc.id)"
          class="group bg-white rounded-2xl shadow-lg p-6 hover:shadow-xl transition-all text-left focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transform hover:-translate-y-1"
          :aria-label="`Open document ${doc.filename}`"
        >
          <div class="flex items-start justify-between mb-4">
            <div class="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <DocumentTextIcon class="w-6 h-6 text-white" />
            </div>
            <span class="text-xs font-semibold text-gray-500 bg-gray-100 px-3 py-1 rounded-full">
              {{ doc.type.toUpperCase() }}
            </span>
          </div>
          <h3 class="text-lg font-semibold text-gray-900 mb-2 line-clamp-2 group-hover:text-indigo-600 transition-colors">
            {{ doc.filename }}
          </h3>
          <div class="flex items-center justify-between text-sm text-gray-600">
            <span>{{ (doc.size / 1024).toFixed(1) }} KB</span>
            <div class="flex items-center gap-1">
              <ArrowTrendingUpIcon class="w-4 h-4" />
              <span>{{ doc.pathway_count || 0 }} pathways</span>
            </div>
          </div>
        </button>
      </div>
    </section>

    <!-- Quick Actions -->
    <section class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <button
          v-for="action in quickActions"
          :key="action.title"
          @click="navigateTo(action.route)"
          :class="[
            'bg-white rounded-xl shadow-md p-6 hover:shadow-lg transition-all cursor-pointer text-left transform hover:-translate-y-1',
            'focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500'
          ]"
          :aria-label="`Navigate to ${action.title}`"
        >
          <component :is="action.icon" :class="['w-8 h-8 mb-3', `text-${action.color}-600`]" />
          <h3 class="text-lg font-semibold text-gray-900 mb-1">{{ action.title }}</h3>
          <p class="text-sm text-gray-600">{{ action.description }}</p>
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
/* Enhanced animations with staggered delays */
@keyframes fadeInUp {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.animate-fade-in {
  animation: fadeInUp 0.6s ease-out forwards;
  opacity: 0;
}

/* Responsive text utilities */
@media (max-width: 640px) {
  .line-clamp-2 {
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
}

/* Gradient text support for older browsers */
@supports not (background-clip: text) {
  .bg-clip-text {
    color: #4f46e5;
  }
}

/* Smooth transitions for all interactive elements */
button, a {
  transition-property: all;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 200ms;
}

/* Focus visible for better keyboard navigation */
button:focus-visible, a:focus-visible {
  outline: 2px solid #4f46e5;
  outline-offset: 2px;
}

/* Improved hover states */
.group:hover .group-hover\:scale-110 {
  transform: scale(1.1);
}

.group:hover .group-hover\:translate-x-1 {
  transform: translateX(0.25rem);
}

/* Loading skeleton animation */
@keyframes pulse {
  0%, 100% {
    opacity: 1;
  }
  50% {
    opacity: 0.5;
  }
}

/* Glassmorphism effect for cards */
.backdrop-blur-sm {
  backdrop-filter: blur(8px);
}
</style>
