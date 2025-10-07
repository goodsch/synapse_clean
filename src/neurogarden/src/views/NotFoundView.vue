<template>
  <div class="not-found-view flex items-center justify-center min-h-screen bg-gray-50">
    <div class="text-center">
      <div class="w-24 h-24 bg-primary-100 rounded-full flex items-center justify-center mx-auto mb-6">
        <span class="text-4xl text-primary-600">404</span>
      </div>
      
      <h1 class="text-3xl font-bold text-gray-900 mb-4">Page Not Found</h1>
      <p class="text-gray-600 mb-8 max-w-md">
        The page you're looking for doesn't exist or has been moved.
      </p>
      
      <div class="space-x-4">
        <router-link to="/" class="btn-primary">
          Go Home
        </router-link>
        <router-link to="/library" class="btn-secondary">
          View Library
        </router-link>
      </div>
    </div>
  </div>
</template>

<script setup>
// 404 page
</script>