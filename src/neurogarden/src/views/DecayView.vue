<template>
  <DecayVisualization :pathway-id="pathwayId" />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import DecayVisualization from '@/components/Decay/DecayVisualization.vue'

const route = useRoute()

const pathwayId = computed(() => {
  const id = route.params.pathwayId
  return Array.isArray(id) ? id[0] : id
})
</script>
