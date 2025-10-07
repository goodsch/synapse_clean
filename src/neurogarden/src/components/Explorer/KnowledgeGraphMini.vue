<template>
  <div class="knowledge-graph-mini">
    <div class="h-64 border border-gray-200 rounded-lg bg-gray-50 flex items-center justify-center">
      <div class="text-center text-gray-500">
        <div class="w-12 h-12 bg-gray-200 rounded-full flex items-center justify-center mx-auto mb-2">
          <svg class="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
            <path d="M10 2L3 7v11h4v-6h6v6h4V7l-7-5z"/>
          </svg>
        </div>
        <p class="text-sm">Mini Knowledge Graph</p>
        <p class="text-xs text-gray-400">Coming soon</p>
      </div>
    </div>
  </div>
</template>

<script setup>
// Mini knowledge graph component for sidebar
const props = defineProps({
  contentId: String
})

const emit = defineEmits(['node-selected'])
</script>