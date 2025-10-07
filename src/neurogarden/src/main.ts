import './assets/main.css'

import { createApp } from 'vue'
import { createPinia } from 'pinia'
import Toast from 'vue-toastification'
import 'vue-toastification/dist/index.css'

import App from './App.vue'
import router from './router'
import websocketService from './services/websocket-service.js'

const app = createApp(App)

// Pinia store
const pinia = createPinia()
app.use(pinia)

// Vue Router
app.use(router)

// Toast notifications
app.use(Toast, {
  position: 'top-right',
  timeout: 5000,
  closeOnClick: true,
  pauseOnFocusLoss: true,
  pauseOnHover: true,
  draggable: true,
  draggablePercent: 0.6,
  showCloseButtonOnHover: false,
  hideProgressBar: false,
  closeButton: 'button',
  icon: true,
  rtl: false
})

// Error handling
app.config.errorHandler = (err, vm, info) => {
  console.error('Vue Error:', err, vm, info)
  // Could send to error tracking service here
}

// Global properties
app.config.globalProperties.$appName = import.meta.env.VITE_APP_NAME || 'NeuroGarden'
app.config.globalProperties.$appVersion = import.meta.env.VITE_APP_VERSION || '1.0.0'
app.config.globalProperties.$websocket = websocketService

// Initialize WebSocket connection after app mount
app.mount('#app')

// Connect to WebSocket server
console.log('[Main] Initializing WebSocket service...')
websocketService.connect()

// Cleanup on window unload
window.addEventListener('beforeunload', () => {
  console.log('[Main] Disconnecting WebSocket service...')
  websocketService.disconnect()
})
