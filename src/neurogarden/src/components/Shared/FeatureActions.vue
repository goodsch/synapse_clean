<template>
  <div class="feature-actions flex items-center gap-2">
    <!-- Export Button -->
    <div class="relative">
      <button
        @click="toggleExportMenu"
        type="button"
        class="action-button px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors flex items-center gap-2"
        :aria-expanded="showExportMenu"
        aria-haspopup="true"
        :aria-label="exportLabel"
      >
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
        </svg>
        <span class="hidden sm:inline">Export</span>
      </button>

      <!-- Export Menu -->
      <Transition name="dropdown">
        <div
          v-if="showExportMenu"
          v-click-outside="closeExportMenu"
          class="export-menu absolute right-0 mt-2 w-48 bg-white border border-gray-200 rounded-md shadow-lg z-50"
          role="menu"
          aria-orientation="vertical"
        >
          <button
            v-for="format in exportFormats"
            :key="format.value"
            @click="handleExport(format.value)"
            type="button"
            class="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-100 focus:outline-none focus:bg-gray-100 transition-colors flex items-center gap-3"
            role="menuitem"
          >
            <component :is="format.icon" class="w-4 h-4 text-gray-500" aria-hidden="true" />
            {{ format.label }}
          </button>
        </div>
      </Transition>
    </div>

    <!-- Share Button -->
    <button
      v-if="showShare"
      @click="handleShare"
      type="button"
      class="action-button px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors flex items-center gap-2"
      aria-label="Share"
      title="Share"
    >
      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
      </svg>
      <span class="hidden sm:inline">Share</span>
    </button>

    <!-- Settings Button -->
    <button
      v-if="showSettings"
      @click="handleSettings"
      type="button"
      class="action-button px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors flex items-center gap-2"
      aria-label="Settings"
      title="Settings"
    >
      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
      <span class="hidden sm:inline">Settings</span>
    </button>

    <!-- Full Screen Button -->
    <button
      v-if="showFullScreen"
      @click="handleFullScreen"
      type="button"
      class="action-button px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors"
      :aria-label="isFullScreen ? 'Exit full screen' : 'Enter full screen'"
      :title="isFullScreen ? 'Exit full screen' : 'Enter full screen'"
    >
      <svg v-if="!isFullScreen" class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
      </svg>
      <svg v-else class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
      </svg>
    </button>
  </div>
</template>

<script setup lang="ts">
import { ref, h } from 'vue'

interface ExportFormat {
  value: string
  label: string
  icon: any
}

interface Props {
  featureType: 'search' | 'knowledge-graph' | 'reader'
  showShare?: boolean
  showSettings?: boolean
  showFullScreen?: boolean
  exportLabel?: string
}

const props = withDefaults(defineProps<Props>(), {
  showShare: true,
  showSettings: true,
  showFullScreen: false,
  exportLabel: 'Export'
})

const emit = defineEmits<{
  'export': [format: string]
  'share': []
  'settings': []
  'fullscreen': [isFullScreen: boolean]
}>()

const showExportMenu = ref(false)
const isFullScreen = ref(false)

const exportFormats = ref<ExportFormat[]>([
  {
    value: 'json',
    label: 'Export as JSON',
    icon: () => h('svg', { fill: 'none', stroke: 'currentColor', viewBox: '0 0 24 24' }, [
      h('path', { 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-width': '2', d: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z' })
    ])
  },
  {
    value: 'csv',
    label: 'Export as CSV',
    icon: () => h('svg', { fill: 'none', stroke: 'currentColor', viewBox: '0 0 24 24' }, [
      h('path', { 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-width': '2', d: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z' })
    ])
  }
])

// Add feature-specific export formats
if (props.featureType === 'knowledge-graph') {
  exportFormats.value.push(
    {
      value: 'png',
      label: 'Export as PNG',
      icon: () => h('svg', { fill: 'none', stroke: 'currentColor', viewBox: '0 0 24 24' }, [
        h('path', { 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-width': '2', d: 'M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z' })
      ])
    },
    {
      value: 'svg',
      label: 'Export as SVG',
      icon: () => h('svg', { fill: 'none', stroke: 'currentColor', viewBox: '0 0 24 24' }, [
        h('path', { 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-width': '2', d: 'M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z' })
      ])
    }
  )
}

function toggleExportMenu() {
  showExportMenu.value = !showExportMenu.value
}

function closeExportMenu() {
  showExportMenu.value = false
}

function handleExport(format: string) {
  emit('export', format)
  closeExportMenu()
}

function handleShare() {
  emit('share')
}

function handleSettings() {
  emit('settings')
}

function handleFullScreen() {
  isFullScreen.value = !isFullScreen.value
  emit('fullscreen', isFullScreen.value)

  if (isFullScreen.value) {
    document.documentElement.requestFullscreen?.()
  } else {
    document.exitFullscreen?.()
  }
}

// Click outside directive
const vClickOutside = {
  mounted(el: HTMLElement, binding: any) {
    el.clickOutsideEvent = (event: Event) => {
      if (!(el === event.target || el.contains(event.target as Node))) {
        binding.value()
      }
    }
    document.addEventListener('click', el.clickOutsideEvent)
  },
  unmounted(el: HTMLElement) {
    document.removeEventListener('click', el.clickOutsideEvent)
  }
}
</script>

<style scoped>
.dropdown-enter-active,
.dropdown-leave-active {
  transition: all 0.2s ease;
}

.dropdown-enter-from,
.dropdown-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

/* Responsive design */
@media (max-width: 640px) {
  .feature-actions {
    gap: 0.5rem;
  }

  .action-button {
    padding: 0.5rem;
  }
}

/* Reduced motion */
@media (prefers-reduced-motion: reduce) {
  .action-button,
  .dropdown-enter-active,
  .dropdown-leave-active {
    transition: none !important;
  }
}
</style>
