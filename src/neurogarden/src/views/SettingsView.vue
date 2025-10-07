<template>
  <div class="settings-view p-6">
    <div class="max-w-4xl mx-auto">
      <header class="mb-8">
        <h1 class="text-3xl font-bold text-gray-900 mb-2">Settings</h1>
        <p class="text-gray-600">Customize your NeuroGarden experience</p>
      </header>

      <div class="space-y-6">
        <!-- Reading Preferences -->
        <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h2 class="text-xl font-semibold text-gray-900 mb-4">Reading Preferences</h2>
          <div class="space-y-4">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-2">Default Font Size</label>
              <select class="w-full border border-gray-300 rounded-md px-3 py-2">
                <option>14px</option>
                <option selected>16px</option>
                <option>18px</option>
                <option>20px</option>
              </select>
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-2">Default Theme</label>
              <select class="w-full border border-gray-300 rounded-md px-3 py-2">
                <option selected>Light</option>
                <option>Sepia</option>
                <option>Dark</option>
              </select>
            </div>
          </div>
        </div>

        <!-- Privacy & Data -->
        <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h2 class="text-xl font-semibold text-gray-900 mb-4">Privacy & Data</h2>
          <div class="space-y-4">
            <div class="flex items-center justify-between">
              <div>
                <h3 class="font-medium text-gray-900">Analytics</h3>
                <p class="text-sm text-gray-600">Help improve NeuroGarden by sharing usage data</p>
              </div>
              <button class="relative inline-flex h-6 w-11 items-center rounded-full bg-gray-200 transition-colors">
                <span class="translate-x-1 inline-block h-4 w-4 transform rounded-full bg-white transition-transform"></span>
              </button>
            </div>
          </div>
        </div>

        <!-- About -->
        <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h2 class="text-xl font-semibold text-gray-900 mb-4">About</h2>
          <div class="space-y-2 text-sm text-gray-600">
            <p><strong>NeuroGarden</strong> v1.0.0</p>
            <p>Intelligent Content Management Platform</p>
            <p>Built with Vue.js and powered by the Cortex processing engine</p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
// Settings view placeholder
</script>