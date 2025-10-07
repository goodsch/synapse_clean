<script setup lang="ts">
import { ref, onMounted } from 'vue'
import TheWelcome from '../components/TheWelcome.vue'
import ConnectionTest from '../components/Debug/ConnectionTest.vue'
// @ts-ignore
import api from '../services/api-enhanced'

const showConnectionTest = ref(true)
const stats = ref({
  documents: 0,
  connected: false
})

onMounted(async () => {
  try {
    const connected = await api.testConnection()
    stats.value.connected = connected
    
    if (connected) {
      const docs = await api.getDocuments()
      stats.value.documents = docs.total
    }
  } catch (error) {
    console.error('Failed to load home stats:', error)
  }
})
</script>

<template>
  <main class="container mx-auto px-4 py-8">
    <!-- Connection Test (Development Mode) -->
    <div v-if="showConnectionTest" class="mb-8">
      <ConnectionTest />
    </div>

    <!-- Welcome Section -->
    <div class="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-8 mb-8">
      <h1 class="text-4xl font-bold text-gray-900 mb-4">Welcome to NeuroGarden</h1>
      <p class="text-lg text-gray-700 mb-6">
        Your intelligent content management and reading platform powered by the Synapse Cortex Engine.
      </p>
      
      <!-- Quick Stats -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div class="bg-white rounded-lg p-4 shadow">
          <div class="flex items-center">
            <div :class="stats.connected ? 'text-green-500' : 'text-red-500'" class="text-2xl mr-3">
              {{ stats.connected ? '✅' : '❌' }}
            </div>
            <div>
              <div class="text-sm text-gray-500">Backend Status</div>
              <div class="font-semibold">{{ stats.connected ? 'Connected' : 'Disconnected' }}</div>
            </div>
          </div>
        </div>
        
        <div class="bg-white rounded-lg p-4 shadow">
          <div class="flex items-center">
            <div class="text-blue-500 text-2xl mr-3">📚</div>
            <div>
              <div class="text-sm text-gray-500">Documents</div>
              <div class="font-semibold">{{ stats.documents }}</div>
            </div>
          </div>
        </div>
        
        <div class="bg-white rounded-lg p-4 shadow">
          <div class="flex items-center">
            <div class="text-purple-500 text-2xl mr-3">🧠</div>
            <div>
              <div class="text-sm text-gray-500">AI Features</div>
              <div class="font-semibold">Active</div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Quick Actions -->
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
      <router-link to="/upload" class="bg-white rounded-lg p-6 shadow-md hover:shadow-lg transition-shadow">
        <div class="text-blue-500 text-3xl mb-3">📤</div>
        <h3 class="font-semibold text-gray-900 mb-2">Upload Content</h3>
        <p class="text-sm text-gray-600">Add documents, books, or web content to your library</p>
      </router-link>
      
      <router-link to="/library" class="bg-white rounded-lg p-6 shadow-md hover:shadow-lg transition-shadow">
        <div class="text-green-500 text-3xl mb-3">📖</div>
        <h3 class="font-semibold text-gray-900 mb-2">Browse Library</h3>
        <p class="text-sm text-gray-600">Explore your processed documents and books</p>
      </router-link>
      
      <router-link to="/search" class="bg-white rounded-lg p-6 shadow-md hover:shadow-lg transition-shadow">
        <div class="text-purple-500 text-3xl mb-3">🔍</div>
        <h3 class="font-semibold text-gray-900 mb-2">Search & Explore</h3>
        <p class="text-sm text-gray-600">Find insights across your entire knowledge base</p>
      </router-link>
      
      <router-link to="/explorer" class="bg-white rounded-lg p-6 shadow-md hover:shadow-lg transition-shadow">
        <div class="text-orange-500 text-3xl mb-3">🕸️</div>
        <h3 class="font-semibold text-gray-900 mb-2">Knowledge Graph</h3>
        <p class="text-sm text-gray-600">Visualize connections between concepts and ideas</p>
      </router-link>
    </div>

    <!-- Original Welcome Component (if needed) -->
    <div class="mt-8">
      <TheWelcome />
    </div>
  </main>
</template>