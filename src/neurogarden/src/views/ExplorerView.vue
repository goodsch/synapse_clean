<template>
  <div class="explorer-view h-screen bg-gray-50">
    <div class="h-full flex">
      <!-- Knowledge Graph -->
      <div class="flex-1">
        <GraphView 
          :content-id="contentId" 
          @node-selected="onNodeSelected"
          @graph-loaded="onGraphLoaded"
        />
      </div>

      <!-- Side Panel -->
      <div v-if="showPanel" class="w-80 bg-white border-l border-gray-200 flex flex-col">
        <div class="p-4 border-b border-gray-200">
          <h2 class="text-lg font-semibold">Knowledge Explorer</h2>
        </div>
        
        <div class="flex-1 overflow-y-auto p-4">
          <div v-if="selectedNode" class="space-y-4">
            <div>
              <h3 class="font-medium text-gray-900 mb-2">{{ selectedNode.label }}</h3>
              <p class="text-sm text-gray-600">{{ selectedNode.type }}</p>
            </div>
            
            <div v-if="selectedNode.properties?.description">
              <h4 class="font-medium text-gray-900 mb-1">Description</h4>
              <p class="text-sm text-gray-700">{{ selectedNode.properties.description }}</p>
            </div>
          </div>
          
          <div v-else class="text-center text-gray-500 mt-8">
            <p>Select a node to explore its connections</p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useRoute } from 'vue-router'
import GraphView from '../components/Explorer/GraphView.vue'
import { useKnowledgeGraphStore } from '../stores/knowledgeGraph.js'

const route = useRoute()
const graphStore = useKnowledgeGraphStore()

const showPanel = ref(true)
const contentId = computed(() => route.params.contentId)
const selectedNode = computed(() => graphStore.selectedNode)

function onNodeSelected(node) {
  console.log('Node selected:', node)
}

function onGraphLoaded(nodes) {
  console.log('Graph loaded with nodes:', nodes.length)
}
</script>