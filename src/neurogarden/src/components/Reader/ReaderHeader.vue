<template>
  <header
    class="reader-header border-b border-gray-200 bg-white"
    role="banner"
    aria-label="Document reader header"
  >
    <div class="flex items-center justify-between px-6 py-4">
      <!-- Left: Navigation -->
      <nav class="flex items-center space-x-4" aria-label="Reader navigation">
        <button
          @click="goBack"
          @keydown.enter="goBack"
          @keydown.space.prevent="goBack"
          class="p-2 hover:bg-gray-100 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2"
          aria-label="Back to Library"
          title="Back to Library"
          type="button"
        >
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
        </button>

        <div
          v-if="content"
          class="text-sm text-gray-600"
          role="heading"
          aria-level="2"
          aria-label="Current document"
        >
          {{ content.filename }}
        </div>
      </nav>

      <!-- Center: Reading Progress -->
      <div
        class="flex items-center space-x-2 text-sm text-gray-600"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        <span aria-label="Reading progress">{{ readingProgress }}% complete</span>
      </div>

      <!-- Right: Controls -->
      <div
        class="flex items-center space-x-2"
        role="toolbar"
        aria-label="Reading controls"
      >
        <!-- Font Size Controls -->
        <div
          class="flex items-center space-x-1 border border-gray-300 rounded-lg p-1"
          role="group"
          aria-label="Font size controls"
        >
          <button
            @click="decreaseFontSize"
            @keydown.enter="decreaseFontSize"
            @keydown.space.prevent="decreaseFontSize"
            class="p-1 hover:bg-gray-100 rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
            aria-label="Decrease font size"
            title="Decrease font size (Ctrl + -)"
            type="button"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 12H4" />
            </svg>
          </button>
          <span class="text-xs px-2" aria-hidden="true">A</span>
          <button
            @click="increaseFontSize"
            @keydown.enter="increaseFontSize"
            @keydown.space.prevent="increaseFontSize"
            class="p-1 hover:bg-gray-100 rounded focus:outline-none focus:ring-2 focus:ring-primary-500"
            aria-label="Increase font size"
            title="Increase font size (Ctrl + +)"
            type="button"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
            </svg>
          </button>
        </div>

        <!-- Theme Toggle -->
        <button
          @click="toggleTheme"
          @keydown.enter="toggleTheme"
          @keydown.space.prevent="toggleTheme"
          class="p-2 hover:bg-gray-100 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2"
          aria-label="Change theme. Current theme: light"
          title="Change theme (Shift + T)"
          type="button"
        >
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
          </svg>
        </button>

        <!-- Sidebar Toggle -->
        <button
          @click="$emit('toggle-sidebar')"
          @keydown.enter="$emit('toggle-sidebar')"
          @keydown.space.prevent="$emit('toggle-sidebar')"
          class="p-2 hover:bg-gray-100 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2"
          aria-label="Toggle metadata sidebar"
          aria-expanded="true"
          aria-controls="neural-sidebar"
          title="Toggle sidebar (Shift + S)"
          type="button"
        >
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
      </div>
    </div>
  </header>
</template>

<script setup>
import { useRouter } from 'vue-router'

defineProps({
  content: {
    type: Object,
    default: null
  },
  readingProgress: {
    type: Number,
    default: 0
  }
})

const emit = defineEmits(['toggle-sidebar', 'change-font-size', 'change-theme'])
const router = useRouter()

function goBack() {
  router.push({ name: 'library' })
}

function decreaseFontSize() {
  emit('change-font-size', -2)
}

function increaseFontSize() {
  emit('change-font-size', 2)
}

function toggleTheme() {
  emit('change-theme')
}
</script>

<style scoped>
.reader-header {
  position: sticky;
  top: 0;
  z-index: 10;
}
</style>
