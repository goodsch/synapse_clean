<template>
  <div class="processing-status">
    <!-- Connection Status Indicator -->
    <div v-if="showConnectionStatus" class="connection-status" :class="connectionClass">
      <span class="status-dot"></span>
      <span class="status-text">{{ connectionText }}</span>
    </div>

    <!-- Processing Progress -->
    <transition name="fade">
      <div v-if="isProcessing" class="processing-card">
        <div class="processing-header">
          <div class="spinner"></div>
          <h3 class="processing-title">Processing Document</h3>
        </div>

        <!-- Progress Bar -->
        <div class="progress-container">
          <div
            class="progress-bar"
            :style="{ width: `${progress}%` }"
            :class="{ 'progress-complete': progress === 100 }"
          ></div>
          <span class="progress-text">{{ progress }}%</span>
        </div>

        <!-- Status Message -->
        <p class="status-message">{{ statusMessage }}</p>

        <!-- Processing Stats (if available) -->
        <div v-if="stats" class="stats-grid">
          <div class="stat-item">
            <span class="stat-label">Words</span>
            <span class="stat-value">{{ stats.words }}</span>
          </div>
          <div class="stat-item">
            <span class="stat-label">Entities</span>
            <span class="stat-value">{{ stats.entities }}</span>
          </div>
          <div class="stat-item">
            <span class="stat-label">Pathways</span>
            <span class="stat-value">{{ stats.pathways }}</span>
          </div>
        </div>
      </div>
    </transition>

    <!-- Error Display -->
    <transition name="fade">
      <div v-if="error" class="error-card">
        <div class="error-header">
          <svg class="error-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
              d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <h3 class="error-title">Processing Error</h3>
        </div>
        <p class="error-message">{{ error }}</p>
        <button
          v-if="onRetry"
          @click="onRetry"
          class="retry-button"
        >
          <svg class="retry-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Retry
        </button>
      </div>
    </transition>

    <!-- Success Result -->
    <transition name="fade">
      <div v-if="result && !isProcessing" class="success-card">
        <div class="success-header">
          <svg class="success-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
              d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <h3 class="success-title">Processing Complete!</h3>
        </div>
        <div class="result-stats">
          <div class="result-item">
            <span class="result-label">Processing Time</span>
            <span class="result-value">{{ result.processing_time_ms }}ms</span>
          </div>
          <div class="result-item">
            <span class="result-label">Pathways Created</span>
            <span class="result-value">{{ result.pathways_created }}</span>
          </div>
        </div>
      </div>
    </transition>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { ProcessResponse } from '@/services/api'

interface Props {
  isProcessing?: boolean
  isConnected?: boolean
  progress?: number
  statusMessage?: string
  error?: string | null
  result?: ProcessResponse | null
  stats?: {
    words?: number
    entities?: number
    pathways?: number
  } | null
  showConnectionStatus?: boolean
  onRetry?: () => void
}

const props = withDefaults(defineProps<Props>(), {
  isProcessing: false,
  isConnected: false,
  progress: 0,
  statusMessage: '',
  error: null,
  result: null,
  stats: null,
  showConnectionStatus: true,
  onRetry: undefined
})

const connectionClass = computed(() => ({
  'connected': props.isConnected,
  'disconnected': !props.isConnected
}))

const connectionText = computed(() =>
  props.isConnected ? 'Connected to Neural API' : 'Disconnected'
)
</script>

<style scoped>
.processing-status {
  width: 100%;
  max-width: 600px;
  margin: 0 auto;
}

/* Connection Status */
.connection-status {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  border-radius: 8px;
  font-size: 14px;
  margin-bottom: 16px;
  transition: all 0.3s ease;
}

.connection-status.connected {
  background-color: #d1fae5;
  color: #065f46;
}

.connection-status.disconnected {
  background-color: #fee2e2;
  color: #991b1b;
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
}

.connected .status-dot {
  background-color: #10b981;
}

.disconnected .status-dot {
  background-color: #ef4444;
}

/* Processing Card */
.processing-card,
.error-card,
.success-card {
  background: white;
  border-radius: 12px;
  padding: 24px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  margin-bottom: 16px;
}

.processing-header,
.error-header,
.success-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.processing-title,
.error-title,
.success-title {
  font-size: 18px;
  font-weight: 600;
  margin: 0;
}

/* Spinner */
.spinner {
  width: 24px;
  height: 24px;
  border: 3px solid #e5e7eb;
  border-top-color: #3b82f6;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}

/* Progress Bar */
.progress-container {
  position: relative;
  width: 100%;
  height: 32px;
  background-color: #f3f4f6;
  border-radius: 16px;
  overflow: hidden;
  margin-bottom: 12px;
}

.progress-bar {
  height: 100%;
  background: linear-gradient(90deg, #3b82f6, #8b5cf6);
  border-radius: 16px;
  transition: width 0.3s ease;
}

.progress-bar.progress-complete {
  background: linear-gradient(90deg, #10b981, #059669);
}

.progress-text {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  font-weight: 600;
  color: #1f2937;
  font-size: 14px;
}

/* Status Message */
.status-message {
  text-align: center;
  color: #6b7280;
  font-size: 14px;
  margin: 8px 0;
}

/* Stats Grid */
.stats-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid #e5e7eb;
}

.stat-item {
  text-align: center;
}

.stat-label {
  display: block;
  font-size: 12px;
  color: #6b7280;
  margin-bottom: 4px;
}

.stat-value {
  display: block;
  font-size: 20px;
  font-weight: 600;
  color: #1f2937;
}

/* Error Card */
.error-card {
  border-left: 4px solid #ef4444;
}

.error-icon {
  width: 24px;
  height: 24px;
  color: #ef4444;
}

.error-message {
  color: #6b7280;
  margin: 0 0 16px 36px;
}

.retry-button {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  background-color: #3b82f6;
  color: white;
  border: none;
  border-radius: 6px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.2s;
  margin-left: 36px;
}

.retry-button:hover {
  background-color: #2563eb;
}

.retry-icon {
  width: 16px;
  height: 16px;
}

/* Success Card */
.success-card {
  border-left: 4px solid #10b981;
}

.success-icon {
  width: 24px;
  height: 24px;
  color: #10b981;
}

.result-stats {
  display: flex;
  gap: 24px;
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid #e5e7eb;
}

.result-item {
  flex: 1;
}

.result-label {
  display: block;
  font-size: 12px;
  color: #6b7280;
  margin-bottom: 4px;
}

.result-value {
  display: block;
  font-size: 18px;
  font-weight: 600;
  color: #1f2937;
}

/* Transitions */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>