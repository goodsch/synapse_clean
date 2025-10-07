import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueJsx from '@vitejs/plugin-vue-jsx'
import vueDevTools from 'vite-plugin-vue-devtools'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    vueJsx(),
    vueDevTools(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    },
  },
  server: {
    host: '0.0.0.0',  // Listen on all interfaces for network access
    port: 5173,
    proxy: {
      '/api': {
        target: process.env.VITE_API_URL || 'http://cortex:8000',  // Use Docker service name
        changeOrigin: true,
        secure: false,
      }
    }
  }
})
