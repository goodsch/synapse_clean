<template>
  <div class="knowledge-graph-view h-screen flex flex-col" data-testid="knowledge-graph-view">
    <KnowledgeGraphExplorer />
  </div>
</template>

<script setup lang="ts">
import KnowledgeGraphExplorer from '../components/KnowledgeGraph/KnowledgeGraphExplorer.vue'
</script>

<style scoped>
.knowledge-graph-view {
  background: #ffffff;
}
</style>
