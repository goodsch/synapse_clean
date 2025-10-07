<template>
  <nav
    class="breadcrumbs flex items-center gap-2 text-sm text-gray-600 py-3"
    aria-label="Breadcrumb"
  >
    <!-- Back Button (if can go back) -->
    <button
      v-if="canGoBack"
      @click="handleGoBack"
      type="button"
      class="back-button p-2 hover:bg-gray-100 rounded-full transition-colors mr-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
      aria-label="Go back"
      title="Go back"
    >
      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
      </svg>
    </button>

    <!-- Breadcrumb Items -->
    <ol class="flex items-center gap-2" role="list">
      <li
        v-for="(crumb, index) in items"
        :key="index"
        class="flex items-center gap-2"
      >
        <!-- Separator -->
        <svg
          v-if="index > 0"
          class="w-4 h-4 text-gray-400 flex-shrink-0"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
        </svg>

        <!-- Icon -->
        <component
          v-if="crumb.icon"
          :is="getIcon(crumb.icon)"
          class="w-4 h-4 flex-shrink-0"
          :class="crumb.current ? 'text-primary-600' : 'text-gray-500'"
          aria-hidden="true"
        />

        <!-- Link or Text -->
        <router-link
          v-if="crumb.path && !crumb.current"
          :to="crumb.path"
          class="hover:text-primary-600 transition-colors font-medium truncate max-w-xs"
          :aria-current="crumb.current ? 'page' : undefined"
        >
          {{ crumb.label }}
        </router-link>
        <span
          v-else
          class="font-medium truncate max-w-xs"
          :class="crumb.current ? 'text-gray-900' : 'text-gray-600'"
          :aria-current="crumb.current ? 'page' : undefined"
        >
          {{ crumb.label }}
        </span>
      </li>
    </ol>
  </nav>
</template>

<script setup lang="ts">
import { h } from 'vue'
import type { Breadcrumb } from '../../stores/navigation'

interface Props {
  items: Breadcrumb[]
  canGoBack?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  canGoBack: false
})

const emit = defineEmits<{
  'go-back': []
}>()

function handleGoBack() {
  emit('go-back')
}

function getIcon(name: string) {
  const icons: Record<string, any> = {
    home: () => h('svg', {
      fill: 'none',
      stroke: 'currentColor',
      viewBox: '0 0 24 24'
    }, [
      h('path', {
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        'stroke-width': '2',
        d: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6'
      })
    ]),
    search: () => h('svg', {
      fill: 'none',
      stroke: 'currentColor',
      viewBox: '0 0 24 24'
    }, [
      h('path', {
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        'stroke-width': '2',
        d: 'M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z'
      })
    ]),
    graph: () => h('svg', {
      fill: 'none',
      stroke: 'currentColor',
      viewBox: '0 0 24 24'
    }, [
      h('path', {
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        'stroke-width': '2',
        d: 'M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01'
      })
    ]),
    book: () => h('svg', {
      fill: 'none',
      stroke: 'currentColor',
      viewBox: '0 0 24 24'
    }, [
      h('path', {
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        'stroke-width': '2',
        d: 'M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253'
      })
    ])
  }

  return icons[name] || icons.home
}
</script>

<style scoped>
.breadcrumbs {
  background: transparent;
}

.breadcrumb-link:hover {
  text-decoration: underline;
}

/* Responsive design */
@media (max-width: 640px) {
  .breadcrumbs {
    font-size: 0.875rem;
  }

  .max-w-xs {
    max-width: 8rem;
  }
}

/* Reduced motion */
@media (prefers-reduced-motion: reduce) {
  .back-button,
  .breadcrumb-link {
    transition: none !important;
  }
}
</style>
