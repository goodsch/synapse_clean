# NeuroGarden Integration Quick Reference

Fast lookup guide for common integration patterns.

## Table of Contents

1. [Store Access Patterns](#store-access-patterns)
2. [Component Communication](#component-communication)
3. [Navigation Recipes](#navigation-recipes)
4. [Data Loading Patterns](#data-loading-patterns)
5. [Event Handling](#event-handling)
6. [Common Pitfalls](#common-pitfalls)

---

## Store Access Patterns

### Accessing Stores in Components

```vue
<script setup lang="ts">
import { usePathwayStore } from '@/stores/pathway'
import { useDocumentStore } from '@/stores/documentContext'

const pathwayStore = usePathwayStore()
const documentStore = useDocumentStore()

// Read state (reactive)
const pathways = computed(() => pathwayStore.pathways)

// Call actions
await pathwayStore.loadPathwaysForDocument(documentId)
</script>
```

### Accessing Stores in Composables

```typescript
export function useMyFeature() {
  const pathwayStore = usePathwayStore()

  async function doSomething() {
    await pathwayStore.loadPathways()
  }

  return { doSomething }
}
```

### Watch Store Changes

```typescript
// Watch single property
watch(
  () => pathwayStore.selectedPathway,
  (newPathway) => {
    console.log('Selected pathway changed:', newPathway)
  }
)

// Watch multiple properties
watch(
  () => [pathwayStore.loading, pathwayStore.error],
  ([loading, error]) => {
    if (!loading && error) {
      toast.error(error)
    }
  }
)
```

---

## Component Communication

### Props Down, Events Up

```vue
<!-- Parent Component -->
<template>
  <ChildComponent
    :data="myData"
    @update="handleUpdate"
  />
</template>

<script setup lang="ts">
function handleUpdate(newData: Data) {
  // Handle the update
}
</script>

<!-- Child Component -->
<script setup lang="ts">
const props = defineProps<{ data: Data }>()
const emit = defineEmits<{
  update: [data: Data]
}>()

function updateData() {
  emit('update', newData)
}
</script>
```

### Using Event Bus for Cross-Component Communication

```typescript
// In component A
import { useComponentBridge } from '@/composables/useComponentBridge'

const { emit } = useComponentBridge()

function selectConcept(conceptId: string) {
  emit('concept-selected', conceptId)
}

// In component B
import { useComponentBridge } from '@/composables/useComponentBridge'

const { on } = useComponentBridge()

onMounted(() => {
  const cleanup = on('concept-selected', (conceptId: string) => {
    highlightConcept(conceptId)
  })

  onBeforeUnmount(cleanup)
})
```

### Using Stores for Shared State

```typescript
// Component A modifies store
const pathwayStore = usePathwayStore()
pathwayStore.selectNode(node)

// Component B reacts to store changes
watch(
  () => pathwayStore.selectedNode,
  (node) => {
    if (node) {
      // React to selection
    }
  }
)
```

---

## Navigation Recipes

### Navigate to Document

```typescript
import { useRouter } from 'vue-router'
import { useFeatureNavigation } from '@/composables/useFeatureNavigation'

const { navigateToDocument } = useFeatureNavigation()

// Simple navigation
navigateToDocument('doc-123')

// With options
navigateToDocument('doc-123', {
  position: { chunkIndex: 5, scrollPercent: 0.3 },
  highlight: ['concept-1', 'concept-2']
})
```

### Navigate to Knowledge Graph with Context

```typescript
const { navigateToKnowledgeGraph } = useFeatureNavigation()

// Navigate with focused node
navigateToKnowledgeGraph('concept-123', {
  depth: 2,
  expandOnLoad: true
})
```

### Navigate Back/Forward with Context Preservation

```typescript
const { navigateBack, navigateForward } = useFeatureNavigation()

// Save context before navigation
const { saveContext } = useFeatureNavigation()
saveContext()

// Navigate
await navigateBack()

// Restore context after navigation
const { restoreContext } = useFeatureNavigation()
restoreContext('reader')
```

### Navigate with Search Query

```typescript
const { navigateToSearch } = useFeatureNavigation()

navigateToSearch('neural pathways', {
  filters: {
    contentTypes: ['document', 'concept'],
    dateRange: { from: '2024-01-01', to: '2024-12-31' }
  }
})
```

---

## Data Loading Patterns

### Load Data on Component Mount

```vue
<script setup lang="ts">
const pathwayStore = usePathwayStore()
const props = defineProps<{ documentId: string }>()

onMounted(async () => {
  await pathwayStore.loadPathwaysForDocument(props.documentId)
})
</script>
```

### Load Data on Route Change

```vue
<script setup lang="ts">
const route = useRoute()
const pathwayStore = usePathwayStore()

watch(
  () => route.params.id,
  async (documentId) => {
    if (documentId) {
      await pathwayStore.loadPathwaysForDocument(documentId as string)
    }
  },
  { immediate: true }
)
</script>
```

### Conditional Loading with Cache

```typescript
async function loadPathways(documentId: string) {
  const pathwayStore = usePathwayStore()

  // Check if already loaded
  const cached = pathwayStore.pathwaysByDocument.get(documentId)
  if (cached && cached.length > 0) {
    console.log('Using cached pathways')
    return cached
  }

  // Load from API
  return await pathwayStore.loadPathwaysForDocument(documentId)
}
```

### Parallel Data Loading

```typescript
async function loadDocumentData(documentId: string) {
  const [document, pathways, concepts] = await Promise.all([
    documentStore.loadDocument(documentId),
    pathwayStore.loadPathwaysForDocument(documentId),
    neuralStore.loadConceptsForDocument(documentId)
  ])

  return { document, pathways, concepts }
}
```

### Background Data Prefetching

```typescript
import { useIdle } from '@vueuse/core'

const { idle } = useIdle(5000) // 5 seconds

watch(idle, (isIdle) => {
  if (isIdle) {
    // Prefetch data in background
    prefetchRelatedDocuments()
    prefetchPopularPathways()
  }
})
```

---

## Event Handling

### Handle WebSocket Updates

```typescript
import { useRealtimeUpdates } from '@/composables/useRealtimeUpdates'

const { subscribe } = useRealtimeUpdates()

onMounted(() => {
  const unsubscribe = subscribe('pathways', (data) => {
    pathwayStore.handlePathwayUpdate(data)
  })

  onBeforeUnmount(unsubscribe)
})
```

### Debounced Search

```typescript
import { useDebounceFn } from '@vueuse/core'

const searchQuery = ref('')

const debouncedSearch = useDebounceFn(async (query: string) => {
  if (query.length < 3) return

  await searchStore.search(query)
}, 300)

watch(searchQuery, debouncedSearch)
```

### Throttled Scroll Handler

```typescript
import { useThrottleFn } from '@vueuse/core'

const throttledScroll = useThrottleFn((event: Event) => {
  const scrollPercent = calculateScrollPercent(event)
  documentStore.setCurrentPosition({ scrollPercent })
}, 200)

onMounted(() => {
  window.addEventListener('scroll', throttledScroll)
  onBeforeUnmount(() => {
    window.removeEventListener('scroll', throttledScroll)
  })
})
```

### Handle Component Errors

```typescript
import { onErrorCaptured } from 'vue'

onErrorCaptured((err, instance, info) => {
  console.error('Component error:', err)

  // Log to error tracking service
  logError(err, { component: instance, info })

  // Show user-friendly message
  toast.error('An error occurred. Please try again.')

  // Prevent error from propagating
  return false
})
```

---

## Common Pitfalls

### ❌ Accessing Store Before Initialization

```typescript
// BAD: Store might not be initialized
const pathwayStore = usePathwayStore()
console.log(pathwayStore.pathways) // Might be empty

// GOOD: Wait for data to load
const pathwayStore = usePathwayStore()
await pathwayStore.loadPathways()
console.log(pathwayStore.pathways) // Has data
```

### ❌ Not Cleaning Up Event Listeners

```typescript
// BAD: Memory leak
onMounted(() => {
  subscribe('pathways', handler)
})

// GOOD: Clean up on unmount
onMounted(() => {
  const unsubscribe = subscribe('pathways', handler)
  onBeforeUnmount(unsubscribe)
})
```

### ❌ Mutating Store State Directly

```typescript
// BAD: Direct mutation
pathwayStore.pathways.push(newPathway)

// GOOD: Use actions
pathwayStore.addPathway(newPathway)
```

### ❌ Not Handling Loading States

```vue
<!-- BAD: No loading state -->
<template>
  <div v-for="pathway in pathways">
    {{ pathway.name }}
  </div>
</template>

<!-- GOOD: Show loading indicator -->
<template>
  <div v-if="loading">Loading...</div>
  <div v-else-if="error">Error: {{ error }}</div>
  <div v-else v-for="pathway in pathways">
    {{ pathway.name }}
  </div>
</template>
```

### ❌ Not Handling Async Errors

```typescript
// BAD: Unhandled promise rejection
async function loadData() {
  await pathwayStore.loadPathways() // Might throw
}

// GOOD: Proper error handling
async function loadData() {
  try {
    await pathwayStore.loadPathways()
  } catch (error) {
    console.error('Failed to load pathways:', error)
    toast.error('Failed to load pathways')
  }
}
```

### ❌ Circular Dependencies

```typescript
// BAD: Circular dependency
// composableA.ts
import { useComposableB } from './composableB'

// composableB.ts
import { useComposableA } from './composableA'

// GOOD: Extract shared logic to a third composable
// shared.ts
export function useSharedLogic() { }

// composableA.ts
import { useSharedLogic } from './shared'

// composableB.ts
import { useSharedLogic } from './shared'
```

### ❌ Not Using TypeScript Types

```typescript
// BAD: No type safety
function selectPathway(pathway) {
  pathwayStore.selectPathway(pathway.id)
}

// GOOD: Type safety
function selectPathway(pathway: PathwayInfo) {
  pathwayStore.selectPathway(pathway.id)
}
```

---

## Performance Tips

### Use Computed for Derived State

```typescript
// GOOD: Cached computation
const filteredPathways = computed(() => {
  return pathways.value.filter(p => p.strength > minStrength.value)
})

// BAD: Recalculated on every access
function getFilteredPathways() {
  return pathways.value.filter(p => p.strength > minStrength.value)
}
```

### Use Virtual Scrolling for Large Lists

```typescript
import { useVirtualList } from '@vueuse/core'

const { list, containerProps, wrapperProps } = useVirtualList(
  documents,
  { itemHeight: 100, overscan: 10 }
)
```

### Lazy Load Heavy Components

```vue
<script setup lang="ts">
const KnowledgeGraph = defineAsyncComponent(
  () => import('./KnowledgeGraphExplorer.vue')
)
</script>

<template>
  <Suspense>
    <KnowledgeGraph />
    <template #fallback>
      <LoadingSpinner />
    </template>
  </Suspense>
</template>
```

### Use KeepAlive for Expensive Components

```vue
<router-view v-slot="{ Component }">
  <keep-alive :max="5">
    <component :is="Component" />
  </keep-alive>
</router-view>
```

---

## Testing Quick Reference

### Component Testing

```typescript
import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'

it('should load pathways on mount', async () => {
  const pinia = createPinia()
  const wrapper = mount(PathwayView, {
    global: { plugins: [pinia] }
  })

  await flushPromises()

  expect(wrapper.text()).toContain('pathway')
})
```

### Store Testing

```typescript
import { setActivePinia, createPinia } from 'pinia'

beforeEach(() => {
  setActivePinia(createPinia())
})

it('should load pathways', async () => {
  const store = usePathwayStore()

  await store.loadPathways()

  expect(store.pathways.length).toBeGreaterThan(0)
})
```

---

## Useful Composables

- `useFeatureNavigation` - Navigation between features
- `useCortexAPI` - Cortex API integration
- `useRealtimeUpdates` - WebSocket updates
- `useComponentBridge` - Cross-component events
- `usePerformanceMonitor` - Performance tracking

## Useful Stores

- `usePathwayStore` - Pathway visualization state
- `useKnowledgeGraphStore` - Knowledge graph state
- `useDocumentStore` - Document context
- `useNeuralContextStore` - Neural data
- `useNavigationStore` - Navigation history
- `usePreferencesStore` - User preferences

---

**Last Updated**: 2025-10-01
**Version**: 1.0.0
