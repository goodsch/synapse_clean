import { watch, onUnmounted } from 'vue'
import { useDecayStore } from '@/stores/decay'
import { storeToRefs } from 'pinia'

/**
 * Composable for managing decay visualization playback
 * Uses requestAnimationFrame for smooth 60fps updates
 */
export function useDecayPlayback() {
  const decayStore = useDecayStore()
  const { playback } = storeToRefs(decayStore)

  let animationFrameId: number | null = null
  let lastTimestamp: number = 0

  function startPlayback(): void {
    if (animationFrameId !== null) return

    lastTimestamp = performance.now()
    animationFrameId = requestAnimationFrame(updatePlayback)
  }

  function stopPlayback(): void {
    if (animationFrameId !== null) {
      cancelAnimationFrame(animationFrameId)
      animationFrameId = null
    }
  }

  function updatePlayback(timestamp: number): void {
    if (!playback.value.playing) {
      stopPlayback()
      return
    }

    // Calculate delta time in milliseconds
    const deltaMs = timestamp - lastTimestamp
    lastTimestamp = timestamp

    // Update playback time with scaled delta
    decayStore.updatePlaybackTime(deltaMs)

    // Continue animation loop
    animationFrameId = requestAnimationFrame(updatePlayback)
  }

  // Watch for playback state changes
  watch(() => playback.value.playing, (playing) => {
    if (playing) {
      startPlayback()
    } else {
      stopPlayback()
    }
  }, { immediate: true })

  // Cleanup on unmount
  onUnmounted(() => {
    stopPlayback()
  })

  return {
    startPlayback,
    stopPlayback
  }
}
