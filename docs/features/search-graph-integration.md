# Search and Knowledge Graph Integration

## Overview

This document describes the integration features between the Search and Knowledge Graph views in NeuroGarden, providing seamless navigation and unified user experience.

## Integration Features Implemented

### 1. Navigation Store (`stores/navigation.ts`)

Centralized state management for cross-feature navigation with context preservation.

**Key Features:**
- Bidirectional navigation context preservation
- Navigation history (last 10 transitions)
- Breadcrumb management
- Query parameter preservation
- From/To view tracking

**API:**
```typescript
interface NavigationContext {
  from?: {
    name: string
    path: string
    query?: Record<string, any>
    params?: Record<string, any>
  }
  data?: Record<string, any>
}

// Navigation helpers
navigateToGraph(router, options)
navigateToSearch(router, options)
navigateToReader(router, options)
goBack(router)
```

### 2. Feature Navigation Composable (`composables/useFeatureNavigation.ts`)

Vue composable providing high-level navigation functions with automatic context management.

**Features:**
- Current feature detection (search, knowledge-graph, reader)
- View-specific navigation helpers
- Context restoration on back navigation
- Automatic breadcrumb generation

**Usage:**
```typescript
const {
  // State
  currentFeature,
  isSearchView,
  isGraphView,
  canGoBack,

  // Actions
  viewInGraph,
  searchForNode,
  openDocument,
  goBack,
  getCurrentBreadcrumbs
} = useFeatureNavigation()
```

### 3. Breadcrumb Navigation (`components/Shared/Breadcrumbs.vue`)

Consistent breadcrumb navigation across all features with back button support.

**Features:**
- Automatic breadcrumb generation from route and context
- Icon support (home, search, graph, book)
- Back button when navigation history available
- Responsive design (mobile-optimized)
- Accessibility compliant (ARIA labels, keyboard navigation)

**Props:**
```typescript
interface Props {
  items: Breadcrumb[]
  canGoBack?: boolean
}

interface Breadcrumb {
  label: string
  path?: string  // Clickable if provided
  icon?: string  // home | search | graph | book
  current?: boolean  // Current page
}
```

### 4. Feature Actions Component (`components/Shared/FeatureActions.vue`)

Consistent action buttons across Search and Knowledge Graph features.

**Actions:**
- Export (JSON, CSV, PNG, SVG)
- Share (URL sharing)
- Settings (feature-specific settings)
- Full Screen (optional, for graph view)

**Props:**
```typescript
interface Props {
  featureType: 'search' | 'knowledge-graph' | 'reader'
  showShare?: boolean  // default: true
  showSettings?: boolean  // default: true
  showFullScreen?: boolean  // default: false
  exportLabel?: string  // default: 'Export'
}
```

### 5. Search Result Actions

Each search result now includes a "View in Graph" button that:

1. Navigates to Knowledge Graph view
2. Preserves search query for context
3. Highlights related nodes if available
4. Automatically selects the node if found

**Implementation:**
```vue
<button @click="viewInGraph(result)">
  View in Graph
</button>

<script>
function viewInGraph(result) {
  navigateToGraph({
    documentId: result.id,
    nodeLabel: result.filename,
    searchQuery: props.query
  })
}
</script>
```

### 6. Knowledge Graph Node Actions

Node details panel includes "Search for this" button that:

1. Navigates to Search view
2. Pre-fills search with node label
3. Applies type filter if applicable
4. Preserves graph context for back navigation

**Implementation:**
```vue
<button @click="searchForNode">
  Search for this
</button>

<script>
function searchForNode() {
  navigateToSearch({
    nodeLabel: selectedNode.label,
    nodeId: selectedNode.id,
    nodeType: selectedNode.type
  })
}
</script>
```

## Navigation Flows

### Flow 1: Search → Graph → Back to Search

```
User Story:
1. User searches for "machine learning"
2. Clicks "View in Graph" on a result
3. Views the node in Knowledge Graph
4. Clicks back button
5. Returns to search results with query preserved

Technical Flow:
SearchView
  → viewInGraph() → navigationStore.navigateToGraph()
  → KnowledgeGraphView (with context)
  → User clicks back
  → goBack() → restores SearchView with query
```

### Flow 2: Graph → Search → Back to Graph

```
User Story:
1. User explores Knowledge Graph
2. Selects a node "Neural Networks"
3. Clicks "Search for this"
4. Views search results
5. Clicks back button
6. Returns to graph with same node selected

Technical Flow:
KnowledgeGraphView
  → searchForNode() → navigationStore.navigateToSearch()
  → SearchView (with query "Neural Networks")
  → User clicks back
  → goBack() → restores KnowledgeGraphView
  → Auto-selects previous node
```

### Flow 3: Search → Graph → Document Reader

```
User Story:
1. User searches for documents
2. Views result in graph
3. Opens document from graph
4. Can navigate back through history

Technical Flow:
SearchView
  → viewInGraph()
  → KnowledgeGraphView
  → openDocument() → navigationStore.navigateToReader()
  → ReaderView
  → Back navigation available through history
```

## Responsive Design

All integration components are fully responsive:

### Mobile Adaptations
- Breadcrumbs: Truncated labels, smaller icons
- Actions: Icon-only buttons, compact spacing
- Back button: Always visible on mobile
- Navigation: Touch-optimized tap targets (44x44px minimum)

### Tablet Adaptations
- Breadcrumbs: Full labels with icons
- Actions: Text + icon buttons
- Side-by-side navigation when space permits

### Desktop
- Full breadcrumb trail
- All action buttons visible
- Keyboard shortcuts supported
- Mouse hover states

## Accessibility

All integration features meet WCAG 2.1 AA standards:

### Keyboard Navigation
- All actions keyboard accessible
- Tab order logical
- Focus indicators visible
- Escape key closes modals

### Screen Readers
- ARIA labels on all interactive elements
- Current page indicated with `aria-current="page"`
- Navigation landmarks properly labeled
- State changes announced

### Visual Accessibility
- High contrast mode support
- Reduced motion support
- Color-blind friendly (not relying on color alone)
- Minimum 4.5:1 contrast ratio

## State Management

### Navigation Context Flow

```typescript
// When navigating TO another view
1. Save current view state to navigation context
2. Add current context to history stack
3. Navigate with new context

// When navigating BACK
1. Pop previous context from history
2. Navigate to previous view
3. Restore previous state
4. Update UI to reflect restored state
```

### Context Preservation

The navigation store preserves:
- Previous view name and path
- Query parameters
- Selected items (nodes, documents)
- Scroll positions
- Filter states
- Sort orders

## Testing Strategy

### Unit Tests
- Navigation store actions
- Composable functions
- Context preservation logic
- Breadcrumb generation

### Integration Tests
- Cross-feature navigation flows
- Context restoration
- History management
- Back navigation

### E2E Tests
- Full user workflows
- Mobile responsive behavior
- Keyboard navigation
- Accessibility compliance

## Usage Examples

### Adding Navigation to a New Feature

```typescript
// In your view component
import { useFeatureNavigation } from '@/composables/useFeatureNavigation'

export default {
  setup() {
    const { viewInGraph, searchForNode, openDocument } = useFeatureNavigation()

    function handleAction(item) {
      // Navigate based on context
      if (action === 'graph') {
        viewInGraph({ nodeId: item.id, nodeLabel: item.name })
      } else if (action === 'search') {
        searchForNode({ nodeLabel: item.name })
      }
    }

    return { handleAction }
  }
}
```

### Adding Breadcrumbs to a View

```vue
<template>
  <div>
    <Breadcrumbs
      :items="breadcrumbs"
      :can-go-back="canGoBack"
      @go-back="handleGoBack"
    />
    <!-- Rest of view -->
  </div>
</template>

<script setup>
import { computed } from 'vue'
import Breadcrumbs from '@/components/Shared/Breadcrumbs.vue'
import { useFeatureNavigation } from '@/composables/useFeatureNavigation'

const { getCurrentBreadcrumbs, canGoBack, goBack } = useFeatureNavigation()

const breadcrumbs = computed(() => getCurrentBreadcrumbs())

function handleGoBack() {
  goBack()
}
</script>
```

### Adding Feature Actions

```vue
<template>
  <div class="header">
    <h1>My Feature</h1>
    <FeatureActions
      feature-type="search"
      :show-full-screen="true"
      @export="handleExport"
      @share="handleShare"
      @settings="handleSettings"
    />
  </div>
</template>

<script setup>
import FeatureActions from '@/components/Shared/FeatureActions.vue'

function handleExport(format) {
  console.log('Export as:', format)
}

function handleShare() {
  console.log('Share')
}

function handleSettings() {
  console.log('Settings')
}
</script>
```

## Performance Considerations

### Optimization Strategies
- Context stored in Pinia (reactive but optimized)
- History limited to last 10 entries
- Breadcrumbs computed on-demand
- Navigation actions debounced where appropriate

### Memory Management
- Automatic cleanup of old history entries
- Weak references where possible
- No circular references in context data
- Efficient state updates (no deep clones)

## Future Enhancements

### Planned Features
1. **Keyboard Shortcuts**
   - Alt+G: Jump to Graph
   - Alt+S: Jump to Search
   - Alt+← : Go back
   - Alt+→ : Go forward

2. **Navigation Preloading**
   - Preload likely next views
   - Cache graph data for faster navigation
   - Prefetch related documents

3. **Advanced Context**
   - Viewport position preservation
   - Selected text preservation
   - Expanded/collapsed states
   - Custom user notes

4. **Navigation Analytics**
   - Track navigation patterns
   - Identify common workflows
   - Optimize based on usage

## Related Documentation

- [Search Feature Documentation](./search-feature.md)
- [Knowledge Graph Documentation](./knowledge-graph.md)
- [Navigation Store API](../api/navigation-store.md)
- [Accessibility Guidelines](../guidelines/accessibility.md)

## Support

For issues or questions about navigation integration:
- GitHub Issues: [Synapse Issues](https://github.com/your-org/synapse/issues)
- Slack: #synapse-dev
- Email: support@synapse.dev
