<template>
  <div
    class="pathway-legend p-4 space-y-4"
    role="region"
    aria-label="Pathway visualization legend"
  >
    <h3 class="text-lg font-semibold text-gray-900">Legend</h3>

    <!-- Relationship Types -->
    <section aria-labelledby="relationship-legend-heading">
      <h4 id="relationship-legend-heading" class="text-sm font-medium text-gray-700 mb-3">
        Relationship Types
      </h4>
      <div class="grid grid-cols-2 gap-2">
        <div
          v-for="type in relationshipTypes"
          :key="type.name"
          class="flex items-center gap-2"
          :title="type.description"
        >
          <div
            class="w-6 h-0.5"
            :style="{ backgroundColor: type.color }"
            :aria-label="`${type.name} color indicator`"
          ></div>
          <span class="text-xs text-gray-700">{{ type.label }}</span>
        </div>
      </div>
    </section>

    <!-- Pathway Types -->
    <section aria-labelledby="pathway-legend-heading" class="pt-4 border-t border-gray-200">
      <h4 id="pathway-legend-heading" class="text-sm font-medium text-gray-700 mb-3">
        Pathway Types
      </h4>
      <div class="space-y-2">
        <div
          v-for="type in pathwayTypes"
          :key="type.name"
          class="flex items-center gap-2"
          :title="type.description"
        >
          <div class="flex items-center">
            <component :is="type.icon" class="w-5 h-5 text-gray-600" aria-hidden="true" />
          </div>
          <span class="text-xs text-gray-700">{{ type.label }}</span>
        </div>
      </div>
    </section>

    <!-- Node States -->
    <section aria-labelledby="node-legend-heading" class="pt-4 border-t border-gray-200">
      <h4 id="node-legend-heading" class="text-sm font-medium text-gray-700 mb-3">Node States</h4>
      <div class="space-y-2">
        <div class="flex items-center gap-2">
          <div
            class="w-3 h-3 rounded-full bg-gray-200 border border-gray-400"
            aria-label="Normal node indicator"
          ></div>
          <span class="text-xs text-gray-700">Normal</span>
        </div>
        <div class="flex items-center gap-2">
          <div
            class="w-4 h-4 rounded-full bg-blue-100 border-2 border-blue-400"
            aria-label="Hovered node indicator"
          ></div>
          <span class="text-xs text-gray-700">Hovered</span>
        </div>
        <div class="flex items-center gap-2">
          <div
            class="w-5 h-5 rounded-full bg-primary-500 border-2 border-primary-700"
            aria-label="Selected node indicator"
          ></div>
          <span class="text-xs text-gray-700">Selected</span>
        </div>
      </div>
    </section>

    <!-- Strength Indicator -->
    <section aria-labelledby="strength-legend-heading" class="pt-4 border-t border-gray-200">
      <h4 id="strength-legend-heading" class="text-sm font-medium text-gray-700 mb-3">
        Pathway Strength
      </h4>
      <div class="space-y-2">
        <div class="flex items-center gap-2">
          <div class="w-6 h-0.5 bg-gray-300 opacity-25" aria-label="Weak strength indicator"></div>
          <span class="text-xs text-gray-700">Weak (0.0 - 0.3)</span>
        </div>
        <div class="flex items-center gap-2">
          <div class="w-6 h-0.5 bg-gray-600 opacity-50" aria-label="Medium strength indicator"></div>
          <span class="text-xs text-gray-700">Medium (0.3 - 0.7)</span>
        </div>
        <div class="flex items-center gap-2">
          <div class="w-6 h-0.5 bg-gray-900" aria-label="Strong strength indicator"></div>
          <span class="text-xs text-gray-700">Strong (0.7 - 1.0)</span>
        </div>
      </div>
    </section>

    <!-- Keyboard Shortcuts -->
    <section aria-labelledby="shortcuts-heading" class="pt-4 border-t border-gray-200">
      <h4 id="shortcuts-heading" class="text-sm font-medium text-gray-700 mb-3">
        Keyboard Shortcuts
      </h4>
      <dl class="space-y-2 text-xs">
        <div class="flex justify-between">
          <dt class="text-gray-600">Zoom In:</dt>
          <dd class="font-mono bg-gray-100 px-2 py-0.5 rounded">+</dd>
        </div>
        <div class="flex justify-between">
          <dt class="text-gray-600">Zoom Out:</dt>
          <dd class="font-mono bg-gray-100 px-2 py-0.5 rounded">-</dd>
        </div>
        <div class="flex justify-between">
          <dt class="text-gray-600">Reset Zoom:</dt>
          <dd class="font-mono bg-gray-100 px-2 py-0.5 rounded">0</dd>
        </div>
        <div class="flex justify-between">
          <dt class="text-gray-600">Deselect:</dt>
          <dd class="font-mono bg-gray-100 px-2 py-0.5 rounded">Esc</dd>
        </div>
      </dl>
    </section>
  </div>
</template>

<script setup lang="ts">
import { h } from 'vue'

// Relationship types with colors and descriptions
const relationshipTypes = [
  {
    name: 'causal',
    label: 'Causal',
    color: '#ef4444',
    description: 'Cause and effect relationships'
  },
  {
    name: 'temporal',
    label: 'Temporal',
    color: '#f59e0b',
    description: 'Time-based relationships'
  },
  {
    name: 'spatial',
    label: 'Spatial',
    color: '#10b981',
    description: 'Location and space relationships'
  },
  {
    name: 'logical',
    label: 'Logical',
    color: '#3b82f6',
    description: 'Logical connections'
  },
  {
    name: 'categorical',
    label: 'Categorical',
    color: '#8b5cf6',
    description: 'Category-based grouping'
  },
  {
    name: 'associative',
    label: 'Associative',
    color: '#ec4899',
    description: 'Associated concepts'
  },
  {
    name: 'compositional',
    label: 'Compositional',
    color: '#14b8a6',
    description: 'Part-whole relationships'
  },
  {
    name: 'comparative',
    label: 'Comparative',
    color: '#f97316',
    description: 'Comparison relationships'
  },
  {
    name: 'functional',
    label: 'Functional',
    color: '#06b6d4',
    description: 'Function and purpose'
  },
  {
    name: 'dependency',
    label: 'Dependency',
    color: '#6366f1',
    description: 'Dependent relationships'
  },
  {
    name: 'semantic',
    label: 'Semantic',
    color: '#84cc16',
    description: 'Meaning relationships'
  }
]

// Pathway types with icons
const pathwayTypes = [
  {
    name: 'direct',
    label: 'Direct',
    description: 'Direct connection between concepts',
    icon: () =>
      h('svg', { fill: 'none', stroke: 'currentColor', viewBox: '0 0 24 24' }, [
        h('path', {
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
          'stroke-width': '2',
          d: 'M14 5l7 7m0 0l-7 7m7-7H3'
        })
      ])
  },
  {
    name: 'indirect',
    label: 'Indirect',
    description: 'Indirect connection through intermediary',
    icon: () =>
      h('svg', { fill: 'none', stroke: 'currentColor', viewBox: '0 0 24 24' }, [
        h('path', {
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
          'stroke-width': '2',
          d: 'M13 7h8m0 0v8m0-8l-8 8-4-4-6 6'
        })
      ])
  },
  {
    name: 'bidirectional',
    label: 'Bidirectional',
    description: 'Two-way relationship',
    icon: () =>
      h('svg', { fill: 'none', stroke: 'currentColor', viewBox: '0 0 24 24' }, [
        h('path', {
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
          'stroke-width': '2',
          d: 'M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4'
        })
      ])
  },
  {
    name: 'hierarchical',
    label: 'Hierarchical',
    description: 'Parent-child relationship',
    icon: () =>
      h('svg', { fill: 'none', stroke: 'currentColor', viewBox: '0 0 24 24' }, [
        h('path', {
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
          'stroke-width': '2',
          d: 'M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2m-2-4h.01M17 16h.01'
        })
      ])
  }
]
</script>

<style scoped>
/* No additional styles needed - using Tailwind utilities */
</style>
