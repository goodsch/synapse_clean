/**
 * Virtual Scrolling Implementation for Large Lists
 * Handles 1000+ nodes efficiently by rendering only visible items
 */

import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue'

export interface VirtualItem {
  id: string | number
  height?: number
  data: any
}

export interface VirtualScrollOptions {
  itemHeight: number
  containerHeight: number
  buffer: number // Number of items to render outside viewport
  overscan: number // Additional items for smoother scrolling
}

export function useVirtualScroll(
  items: VirtualItem[],
  options: VirtualScrollOptions
) {
  const containerRef = ref<HTMLElement>()
  const scrollTop = ref(0)
  const containerHeight = ref(options.containerHeight)
  
  // Calculate visible range
  const visibleRange = computed(() => {
    const start = Math.floor(scrollTop.value / options.itemHeight)
    const end = Math.min(
      start + Math.ceil(containerHeight.value / options.itemHeight) + options.overscan,
      items.length
    )
    
    return {
      start: Math.max(0, start - options.buffer),
      end: Math.min(items.length, end + options.buffer)
    }
  })
  
  // Get visible items
  const visibleItems = computed(() => {
    const { start, end } = visibleRange.value
    return items.slice(start, end).map((item, index) => ({
      ...item,
      index: start + index,
      offsetTop: (start + index) * options.itemHeight
    }))
  })
  
  // Calculate total height
  const totalHeight = computed(() => items.length * options.itemHeight)
  
  // Scroll event handler with throttling
  let scrollTimeout: number | null = null
  const handleScroll = (event: Event) => {
    if (scrollTimeout) clearTimeout(scrollTimeout)
    
    scrollTimeout = window.setTimeout(() => {
      const target = event.target as HTMLElement
      scrollTop.value = target.scrollTop
    }, 16) // ~60fps
  }
  
  // Intersection Observer for dynamic height updates
  const observeItems = () => {
    if (!window.IntersectionObserver || !containerRef.value) return
    
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            // Update item height if different from expected
            const actualHeight = entry.boundingClientRect.height
            if (Math.abs(actualHeight - options.itemHeight) > 1) {
              // Handle dynamic heights if needed
              console.log(`Item height variance detected: ${actualHeight}px vs ${options.itemHeight}px`)
            }
          }
        })
      },
      {
        root: containerRef.value,
        rootMargin: '100px 0px',
        threshold: 0.1
      }
    )
    
    return observer
  }
  
  // Performance monitoring
  const performanceMetrics = ref({
    renderTime: 0,
    visibleItemCount: 0,
    totalItems: 0,
    memoryUsage: 0
  })
  
  const updateMetrics = async () => {
    const start = performance.now()
    await nextTick()
    const end = performance.now()
    
    performanceMetrics.value = {
      renderTime: end - start,
      visibleItemCount: visibleItems.value.length,
      totalItems: items.length,
      memoryUsage: (performance as any).memory?.usedJSHeapSize || 0
    }
  }
  
  onMounted(() => {
    if (containerRef.value) {
      containerRef.value.addEventListener('scroll', handleScroll, { passive: true })
      const observer = observeItems()
      
      onUnmounted(() => {
        containerRef.value?.removeEventListener('scroll', handleScroll)
        observer?.disconnect()
        if (scrollTimeout) clearTimeout(scrollTimeout)
      })
    }
  })
  
  return {
    containerRef,
    visibleItems,
    totalHeight,
    scrollTop,
    performanceMetrics,
    updateMetrics
  }
}

// Pre-built VirtualList component
export const VirtualListComponent = {
  name: 'VirtualList',
  props: {
    items: { type: Array, required: true },
    itemHeight: { type: Number, default: 50 },
    height: { type: Number, required: true },
    buffer: { type: Number, default: 5 },
    overscan: { type: Number, default: 5 }
  },
  setup(props: any, { slots }: any) {
    const virtualScroll = useVirtualScroll(props.items, {
      itemHeight: props.itemHeight,
      containerHeight: props.height,
      buffer: props.buffer,
      overscan: props.overscan
    })
    
    return () => {
      const { containerRef, visibleItems, totalHeight } = virtualScroll
      
      return (
        <div
          ref={containerRef}
          style={{ height: `${props.height}px`, overflow: 'auto' }}
          class="virtual-scroll-container"
        >
          <div style={{ height: `${totalHeight.value}px`, position: 'relative' }}>
            {visibleItems.value.map((item: any) => (
              <div
                key={item.id}
                style={{
                  position: 'absolute',
                  top: `${item.offsetTop}px`,
                  width: '100%',
                  height: `${props.itemHeight}px`
                }}
              >
                {slots.default?.(item)}
              </div>
            ))}
          </div>
        </div>
      )
    }
  }
}