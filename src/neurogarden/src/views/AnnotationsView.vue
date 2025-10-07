<template>
  <div class="annotations-view p-6">
    <div class="max-w-6xl mx-auto">
      <header class="mb-8">
        <h1 class="text-3xl font-bold text-gray-900 mb-2">Your Annotations</h1>
        <p class="text-gray-600">View and manage all your notes, highlights, and bookmarks</p>
      </header>

      <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div class="text-center text-gray-500 py-12">
          <div class="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg class="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 4V2a1 1 0 011-1h8a1 1 0 011 1v2m-9 4h10m-5 4v6" />
            </svg>
          </div>
          <h3 class="text-lg font-medium text-gray-900 mb-2">No annotations yet</h3>
          <p class="text-gray-600 mb-4">Start reading content and create annotations to see them here</p>
          <router-link to="/library" class="btn-primary">
            Go to Library
          </router-link>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
// Placeholder view - would show all user annotations
</script>