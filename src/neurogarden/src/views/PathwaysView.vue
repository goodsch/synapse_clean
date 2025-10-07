<template>
  <div class="pathways-view h-screen flex flex-col bg-gray-50">
    <PathwayVisualization :content-id="contentId" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import PathwayVisualization from '../components/Pathway/PathwayVisualization.vue'

const route = useRoute()

const contentId = computed(() => {
  return route.query.document as string | undefined
})
</script>

<style scoped>
.pathways-view {
  padding-top: 64px; /* Account for fixed navbar */
}
</style>
