<script setup>
import { RouterView, useRoute } from 'vue-router'
import { computed } from 'vue'
import Navbar from './components/Layout/Navbar.vue'
import { useKeyboardShortcuts } from './composables/useKeyboardShortcuts'

const route = useRoute()

// Initialize keyboard shortcuts globally
useKeyboardShortcuts()

// Hide navbar on reader page for immersive reading
const showNavbar = computed(() => {
  return !route.name?.toString().includes('reader')
})
</script>

<template>
  <div id="app" class="min-h-screen bg-gray-50">
    <!-- Skip to main content link for accessibility -->
    <a href="#main-content" class="skip-link">Skip to main content</a>

    <!-- Navigation -->
    <Navbar v-if="showNavbar" />

    <!-- Main Content -->
    <main id="main-content" :class="showNavbar ? 'pt-16' : ''">
      <RouterView />
    </main>

    <!-- Global Notifications -->
    <div id="notifications" class="fixed top-4 right-4 z-50 space-y-2">
      <!-- Toast notifications will be rendered here -->
    </div>

    <!-- Global Modals -->
    <div id="modals">
      <!-- Global modals will be rendered here -->
    </div>

    <!-- Keyboard Shortcuts Help (Toggle with ?) -->
    <div id="shortcuts-help" class="hidden">
      <!-- Keyboard shortcuts help modal -->
    </div>
  </div>
</template>

<style>
/* Global app styles */
#app {
  font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

/* Ensure full height layout */
html, body {
  height: 100%;
  margin: 0;
  padding: 0;
}

/* Smooth transitions for route changes */
.router-view {
  transition: opacity 0.2s ease;
}

/* Focus management for accessibility */
.skip-link {
  position: absolute;
  top: -40px;
  left: 6px;
  background: #000;
  color: #fff;
  padding: 8px;
  text-decoration: none;
  z-index: 1000;
}

.skip-link:focus {
  top: 6px;
}

/* Print styles */
@media print {
  .no-print {
    display: none !important;
  }
  
  body {
    background: white !important;
    color: black !important;
  }
}
</style>
