/**
 * useKeyboardShortcuts - Global keyboard shortcuts for navigation
 */
import { onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'

export interface KeyboardShortcut {
  key: string
  ctrlKey?: boolean
  altKey?: boolean
  shiftKey?: boolean
  metaKey?: boolean
  description: string
  handler: () => void
}

export function useKeyboardShortcuts() {
  const router = useRouter()

  const shortcuts: KeyboardShortcut[] = [
    {
      key: 'h',
      altKey: true,
      description: 'Go to Home',
      handler: () => router.push('/')
    },
    {
      key: 'l',
      altKey: true,
      description: 'Go to Library',
      handler: () => router.push('/library')
    },
    {
      key: 's',
      altKey: true,
      description: 'Go to Search',
      handler: () => router.push('/search')
    },
    {
      key: 'g',
      altKey: true,
      description: 'Go to Knowledge Graph',
      handler: () => router.push('/knowledge-graph')
    },
    {
      key: 'p',
      altKey: true,
      description: 'Go to Pathways',
      handler: () => router.push('/pathways')
    },
    {
      key: 'u',
      altKey: true,
      description: 'Go to Upload',
      handler: () => router.push('/upload')
    },
    {
      key: 'Escape',
      description: 'Close modal or go back',
      handler: () => router.back()
    },
    {
      key: '/',
      ctrlKey: true,
      description: 'Focus search',
      handler: () => {
        const searchInput = document.querySelector<HTMLInputElement>('input[type="text"][placeholder*="Search"]')
        searchInput?.focus()
      }
    }
  ]

  function handleKeydown(event: KeyboardEvent) {
    // Don't trigger shortcuts when typing in input fields
    const target = event.target as HTMLElement
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
      // Allow ctrl+/ for search focus even in inputs
      if (!(event.ctrlKey && event.key === '/')) {
        return
      }
    }

    for (const shortcut of shortcuts) {
      const keyMatch = event.key.toLowerCase() === shortcut.key.toLowerCase()
      const ctrlMatch = shortcut.ctrlKey ? event.ctrlKey : !event.ctrlKey
      const altMatch = shortcut.altKey ? event.altKey : !event.altKey
      const shiftMatch = shortcut.shiftKey ? event.shiftKey : !event.shiftKey
      const metaMatch = shortcut.metaKey ? event.metaKey : !event.metaKey

      if (keyMatch && ctrlMatch && altMatch && shiftMatch && metaMatch) {
        event.preventDefault()
        shortcut.handler()
        break
      }
    }
  }

  onMounted(() => {
    window.addEventListener('keydown', handleKeydown)
  })

  onUnmounted(() => {
    window.removeEventListener('keydown', handleKeydown)
  })

  return {
    shortcuts
  }
}
