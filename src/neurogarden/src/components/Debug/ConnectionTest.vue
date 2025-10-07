<template>
  <div class="bg-white shadow-lg rounded-lg p-6 mb-6">
    <h2 class="text-lg font-semibold text-gray-900 mb-4 flex items-center">
      <span class="mr-2">🔌</span>
      Backend Connection Status
    </h2>
    
    <!-- Connection Status -->
    <div class="flex items-center space-x-4 mb-4">
      <div :class="connectionStatusClass" class="px-3 py-1 rounded-full text-sm font-medium">
        {{ connectionStatus.status }}
      </div>
      <div class="text-sm text-gray-600">
        {{ connectionStatus.baseURL }}
      </div>
    </div>

    <!-- Connection Details -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
      <div class="bg-gray-50 p-4 rounded">
        <h3 class="font-medium text-gray-900 mb-2">Health Check</h3>
        <div class="text-sm">
          <div :class="healthStatus.connected ? 'text-green-600' : 'text-red-600'">
            {{ healthStatus.connected ? '✅ Connected' : '❌ Disconnected' }}
          </div>
          <div class="text-gray-600 mt-1">
            {{ healthStatus.status === 'healthy' ? 'All services operational' : 'Service issues detected' }}
          </div>
        </div>
      </div>

      <div class="bg-gray-50 p-4 rounded">
        <h3 class="font-medium text-gray-900 mb-2">API Endpoints</h3>
        <div class="text-sm space-y-1">
          <div v-for="endpoint in testedEndpoints" :key="endpoint.name" 
               :class="endpoint.working ? 'text-green-600' : 'text-red-600'">
            {{ endpoint.working ? '✅' : '❌' }} {{ endpoint.name }}
          </div>
        </div>
      </div>
    </div>

    <!-- Actions -->
    <div class="flex space-x-3">
      <button @click="testConnection" 
              :disabled="testing"
              class="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white px-4 py-2 rounded-md text-sm font-medium">
        {{ testing ? '🔄 Testing...' : '🔍 Test Connection' }}
      </button>
      
      <button @click="reconnect" 
              :disabled="testing"
              class="bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white px-4 py-2 rounded-md text-sm font-medium">
        🔄 Reconnect
      </button>

      <button @click="testFullIntegration" 
              :disabled="testing"
              class="bg-purple-600 hover:bg-purple-700 disabled:bg-gray-400 text-white px-4 py-2 rounded-md text-sm font-medium">
        🧪 Full Test
      </button>
    </div>

    <!-- Test Results -->
    <div v-if="testResults.length > 0" class="mt-4 border-t pt-4">
      <h3 class="font-medium text-gray-900 mb-2">Test Results</h3>
      <div class="space-y-2 max-h-40 overflow-y-auto">
        <div v-for="result in testResults" :key="result.id" 
             :class="result.success ? 'text-green-700 bg-green-50' : 'text-red-700 bg-red-50'"
             class="text-sm p-2 rounded">
          <span class="font-medium">{{ result.test }}:</span>
          {{ result.message }}
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, computed } from 'vue'
import api from '@/services/api-enhanced'

const testing = ref(false)
const testResults = ref([])

const connectionStatus = reactive({
  connected: false,
  status: 'unknown',
  baseURL: ''
})

const healthStatus = reactive({
  connected: false,
  status: 'unknown',
  data: null
})

const testedEndpoints = ref([
  { name: 'Health', endpoint: 'health', working: false },
  { name: 'Documents', endpoint: 'documents', working: false },
  { name: 'Knowledge Graph', endpoint: 'knowledge/graph', working: false },
  { name: 'Search', endpoint: 'search', working: false }
])

const connectionStatusClass = computed(() => {
  if (connectionStatus.connected) {
    return 'bg-green-100 text-green-800'
  } else if (connectionStatus.status === 'failed') {
    return 'bg-red-100 text-red-800'
  } else {
    return 'bg-yellow-100 text-yellow-800'
  }
})

function addTestResult(test, message, success) {
  testResults.value.unshift({
    id: Date.now(),
    test,
    message,
    success,
    timestamp: new Date().toLocaleTimeString()
  })
  
  // Keep only last 10 results
  if (testResults.value.length > 10) {
    testResults.value = testResults.value.slice(0, 10)
  }
}

async function updateConnectionStatus() {
  const status = api.getConnectionStatus()
  Object.assign(connectionStatus, status)
}

async function testHealthCheck() {
  try {
    const health = await api.healthCheck()
    Object.assign(healthStatus, health)
    addTestResult('Health Check', 
      health.connected ? 'Backend is healthy' : `Failed: ${health.error}`, 
      health.connected
    )
    return health.connected
  } catch (error) {
    addTestResult('Health Check', `Error: ${error.message}`, false)
    return false
  }
}

async function testEndpoints() {
  const endpointTests = [
    { name: 'Documents', test: () => api.getDocuments() },
    { name: 'Knowledge Graph', test: () => api.getKnowledgeGraph() },
    { name: 'Search', test: () => api.searchDocuments('test') }
  ]

  for (const endpoint of testedEndpoints.value) {
    const test = endpointTests.find(t => t.name === endpoint.name)
    if (test) {
      try {
        await test.test()
        endpoint.working = true
        addTestResult(endpoint.name, 'Endpoint working correctly', true)
      } catch (error) {
        endpoint.working = false
        addTestResult(endpoint.name, `Failed: ${error.message}`, false)
      }
    }
  }
}

async function testConnection() {
  testing.value = true
  testResults.value = []
  
  try {
    // Test basic connectivity
    const connected = await api.testConnection()
    addTestResult('Basic Connection', 
      connected ? 'Successfully connected to backend' : 'Connection failed', 
      connected
    )
    
    await updateConnectionStatus()
    
    if (connected) {
      // Test health check
      await testHealthCheck()
      
      // Test individual endpoints
      await testEndpoints()
    }
    
  } catch (error) {
    addTestResult('Connection Test', `Unexpected error: ${error.message}`, false)
  } finally {
    testing.value = false
  }
}

async function reconnect() {
  testing.value = true
  
  try {
    const success = await api.reconnect()
    await updateConnectionStatus()
    
    if (success) {
      await testHealthCheck()
    }
    
  } catch (error) {
    addTestResult('Reconnect', `Failed: ${error.message}`, false)
  } finally {
    testing.value = false
  }
}

async function testFullIntegration() {
  testing.value = true
  testResults.value = []
  
  try {
    // Test document ingestion
    const testDoc = await api.ingestText(
      'Integration Test',
      'This is a test document created by the connection test component.',
      'connection-test'
    )
    
    addTestResult('Document Ingestion', 
      `Successfully created document: ${testDoc.id}`, 
      true
    )
    
    // Test document retrieval
    const documents = await api.getDocuments()
    addTestResult('Document Retrieval', 
      `Found ${documents.total} documents in library`, 
      true
    )
    
    // Test search
    const searchResults = await api.searchDocuments('test')
    addTestResult('Search', 
      `Found ${searchResults.count} results for "test"`, 
      true
    )
    
    addTestResult('Full Integration', 
      'All integration tests passed successfully!', 
      true
    )
    
  } catch (error) {
    addTestResult('Full Integration', `Test failed: ${error.message}`, false)
  } finally {
    testing.value = false
  }
}

onMounted(async () => {
  await updateConnectionStatus()
  await testHealthCheck()
})
</script>

<style scoped>
/* Add any component-specific styles here */
</style>