# UI Integration Guide - Neural Component Connectivity

## Overview

This guide documents the seamless neural component connectivity implemented across the NeuroGarden UI, enabling smooth navigation and context preservation between Search, Knowledge Graph, Pathway Visualizer, Library, and Reader views.

## Architecture

### Core Composables

#### 1. `useNeuralContext` - Shared Neural State

**Location**: `/src/neurogarden/src/composables/useNeuralContext.ts`

**Purpose**: Provides centralized reactive state and methods for managing neural data context across all components.

**Features**:
- Document, pathway, and concept state management
- Intelligent caching for performance
- Cross-component navigation with context preservation
- Search history tracking
- Navigation history management

**API**:

```typescript
const neuralContext = useNeuralContext()

// State (readonly)
neuralContext.currentDocument
neuralContext.currentPathway
neuralContext.currentConcept
neuralContext.lastSearchQuery
neuralContext.lastSearchResults
neuralContext.navigationHistory

// Computed
neuralContext.hasDocument
neuralContext.hasPathway
neuralContext.hasConcept
neuralContext.hasNavigationHistory

// Document methods
neuralContext.setCurrentDocument(doc)
neuralContext.getCachedDocument(id)
neuralContext.clearCurrentDocument()

// Pathway methods
neuralContext.setCurrentPathway(pathway)
neuralContext.getCachedPathways(documentId)
neuralContext.loadDocumentPathways(documentId)
neuralContext.clearCurrentPathway()

// Concept methods
neuralContext.setCurrentConcept(concept)
neuralContext.getCachedConcept(id)
neuralContext.clearCurrentConcept()

// Search methods
neuralContext.setSearchContext(query, results)
neuralContext.clearSearchContext()

// Navigation methods (with context preservation)
neuralContext.navigateToDocument(documentId, options)
neuralContext.navigateToGraph(options)
neuralContext.navigateToSearch(options)
neuralContext.navigateToPathways(documentId)

// Utility
neuralContext.clearAllContext()
neuralContext.clearAllCaches()
```

#### 2. `useKeyboardShortcuts` - Global Keyboard Navigation

**Location**: `/src/neurogarden/src/composables/useKeyboardShortcuts.ts`

**Purpose**: Provides consistent keyboard shortcuts across the entire application.

**Shortcuts**:
- `Alt + H` - Home
- `Alt + L` - Library
- `Alt + S` - Search
- `Alt + G` - Knowledge Graph
- `Alt + P` - Pathways
- `Alt + U` - Upload
- `Ctrl + /` - Focus search input
- `Esc` - Go back / Close modal

**Usage**:
```typescript
// Already initialized in App.vue - no setup needed
import { useKeyboardShortcuts } from '@/composables/useKeyboardShortcuts'

const { shortcuts } = useKeyboardShortcuts()
```

### Component Integrations

#### 1. HomeView - Neural Dashboard

**Location**: `/src/neurogarden/src/views/HomeView.vue`

**Features**:
- System health metrics (Cortex, Neo4j, Qdrant, Redis)
- Quick action cards with neural navigation
- Real-time statistics (documents, entities, relationships, pathways)
- Recent documents with pathway indicators
- Interactive feature cards linking to main views

**Integration**:
```vue
<script setup>
import { useNeuralContext } from '@/composables/useNeuralContext'

const neuralContext = useNeuralContext()

function openDocument(docId) {
  neuralContext.navigateToDocument(docId, { fromView: 'home' })
}
</script>
```

#### 2. Navbar - Enhanced Navigation

**Location**: `/src/neurogarden/src/components/Layout/Navbar.vue`

**Features**:
- Updated navigation links (Library, Search, Graph, Pathways, Notes)
- Active route highlighting
- Mobile-responsive navigation
- Consistent icon usage

**Navigation Links**:
- Library (`/library`)
- Search (`/search`)
- Knowledge Graph (`/knowledge-graph`)
- Neural Pathways (`/pathways`)
- Notes (`/annotations`)

#### 3. ReaderView - Integrated Navigation

**Location**: `/src/neurogarden/src/components/Reader/ReaderView.vue`

**Features**:
- Quick action buttons in sidebar:
  - "View in Knowledge Graph" - Opens current document in graph view
  - "Explore Neural Pathways" - Opens pathway visualization for document
- Context-aware navigation preserves reading position
- Neural metadata display

**Integration**:
```vue
<script setup>
import { useNeuralContext } from '@/composables/useNeuralContext'

const neuralContext = useNeuralContext()

function navigateToGraph() {
  if (currentContent.value?.id) {
    neuralContext.navigateToGraph({
      nodeId: currentContent.value.id,
      nodeLabel: currentContent.value.filename,
      fromView: 'reader'
    })
  }
}

function navigateToPathways() {
  if (currentContent.value?.id) {
    neuralContext.navigateToPathways(currentContent.value.id)
  }
}
</script>
```

#### 4. PathwaysView - Full Visualization

**Location**: `/src/neurogarden/src/views/PathwaysView.vue`

**Features**:
- Full-screen pathway visualization
- Document-specific pathway filtering via query params
- Integration with PathwayVisualization component

**Usage**:
```typescript
// Navigate to pathways for specific document
router.push({
  name: 'pathways',
  query: { document: documentId }
})

// Or use neural context
neuralContext.navigateToPathways(documentId)
```

#### 5. PathwayMiniViewer - Sidebar Component

**Location**: `/src/neurogarden/src/components/Pathway/PathwayMiniViewer.vue`

**Features**:
- Compact pathway visualization for sidebars
- Pathway list with relationship types and strengths
- Quick stats (concepts, relations, average strength)
- "View Full Pathway Visualization" button
- Automatic loading based on document ID

**Integration**:
```vue
<template>
  <PathwayMiniViewer :document-id="currentDocumentId" />
</template>

<script setup>
import PathwayMiniViewer from '@/components/Pathway/PathwayMiniViewer.vue'
</script>
```

### Navigation Store

**Location**: `/src/neurogarden/src/stores/navigation.ts`

**Purpose**: Manages navigation context, breadcrumbs, and history.

**Features**:
- Navigation context preservation
- Breadcrumb management
- History tracking (last 10 navigation actions)
- Helper methods for cross-feature navigation

**API**:
```typescript
const navigationStore = useNavigationStore()

// Set context before navigation
navigationStore.setContext({
  from: {
    name: 'search',
    path: currentRoute.fullPath,
    query: currentRoute.query
  },
  data: {
    searchQuery: 'neural pathways',
    highlightNodes: ['concept-123']
  }
})

// Navigate with context
navigationStore.navigateToGraph(router, {
  nodeId: 'concept-123',
  searchQuery: 'neural pathways',
  fromView: 'search'
})

// Go back with context restoration
navigationStore.goBack(router)
```

## Navigation Flows

### 1. Search → Graph → Reader → Pathways

```typescript
// From Search: User clicks on search result
neuralContext.setSearchContext(query, results)
neuralContext.navigateToDocument(resultId, {
  highlight: query,
  fromView: 'search'
})

// From Reader: User wants to explore connections
neuralContext.navigateToGraph({
  nodeId: currentDoc.id,
  nodeLabel: currentDoc.filename,
  fromView: 'reader'
})

// From Graph: User wants detailed pathway view
neuralContext.navigateToPathways(documentId)
```

### 2. Library → Reader → Pathways → Graph

```typescript
// From Library: User selects document
neuralContext.navigateToDocument(documentId, {
  fromView: 'library'
})

// From Reader: User clicks "Explore Neural Pathways"
neuralContext.navigateToPathways(currentDoc.id)

// From Pathways: User selects concept
neuralContext.navigateToGraph({
  nodeId: conceptId,
  nodeLabel: conceptLabel,
  fromView: 'pathways'
})
```

### 3. Home → Quick Action → Context Navigation

```typescript
// From Home: User clicks "Search Knowledge" quick action
router.push('/search')

// Or with neural context
neuralContext.navigateToSearch({
  fromView: 'home'
})

// Context is preserved for back navigation
navigationStore.goBack(router) // Returns to home
```

## Best Practices

### 1. Always Use Neural Context for Navigation

**Good**:
```typescript
neuralContext.navigateToDocument(docId, {
  fromView: 'current-view',
  highlight: searchTerm
})
```

**Bad**:
```typescript
router.push(`/reader/${docId}`) // Context lost
```

### 2. Set Context Before Complex Operations

```typescript
// Before loading related data
neuralContext.setCurrentDocument(document)
await neuralContext.loadDocumentPathways(document.id)

// Now pathways are cached and available
const pathways = neuralContext.getCachedPathways(document.id)
```

### 3. Use Caching for Performance

```typescript
// Check cache first
const cachedDoc = neuralContext.getCachedDocument(docId)
if (cachedDoc) {
  // Use cached data
  processDocument(cachedDoc)
} else {
  // Fetch and cache
  const doc = await fetchDocument(docId)
  neuralContext.setCurrentDocument(doc)
}
```

### 4. Preserve Search Context

```typescript
// When navigating from search results
neuralContext.setSearchContext(searchQuery, searchResults)
neuralContext.navigateToDocument(selectedResult.id, {
  highlight: searchQuery,
  fromView: 'search'
})

// User can navigate back and search context is preserved
const lastQuery = neuralContext.lastSearchQuery
const lastResults = neuralContext.lastSearchResults
```

### 5. Handle Navigation History

```typescript
// Navigation history is automatically tracked
const history = neuralContext.navigationHistory

// Check if we can go back
if (neuralContext.hasNavigationHistory) {
  navigationStore.goBack(router)
}
```

## Testing Navigation Flows

### Manual Testing Checklist

1. **Home → Library → Reader**
   - [ ] Click Library quick action from Home
   - [ ] Select document from Library
   - [ ] Verify document loads in Reader
   - [ ] Check neural metadata in sidebar

2. **Reader → Graph → Pathways**
   - [ ] Click "View in Knowledge Graph" from Reader
   - [ ] Verify current document is highlighted in graph
   - [ ] Click "Explore Neural Pathways"
   - [ ] Verify pathways load for current document

3. **Search → Reader → Graph**
   - [ ] Perform search from Navbar
   - [ ] Click search result
   - [ ] Verify search term is highlighted
   - [ ] Navigate to graph from Reader
   - [ ] Verify graph shows related concepts

4. **Keyboard Navigation**
   - [ ] Test Alt+H (Home)
   - [ ] Test Alt+L (Library)
   - [ ] Test Alt+S (Search)
   - [ ] Test Alt+G (Knowledge Graph)
   - [ ] Test Alt+P (Pathways)
   - [ ] Test Ctrl+/ (Focus search)
   - [ ] Test Esc (Back navigation)

5. **Context Preservation**
   - [ ] Navigate through multiple views
   - [ ] Use back button
   - [ ] Verify context is restored
   - [ ] Check search query persistence
   - [ ] Verify document highlighting

## Troubleshooting

### Issue: Navigation context not preserved

**Solution**: Ensure you're using `neuralContext.navigateTo*` methods instead of direct router.push:

```typescript
// Wrong
router.push('/knowledge-graph')

// Correct
neuralContext.navigateToGraph({ fromView: 'current-view' })
```

### Issue: Cached data not updating

**Solution**: Clear caches when data changes:

```typescript
// After document update
neuralContext.clearAllCaches()
await neuralContext.loadDocumentPathways(documentId)
```

### Issue: Keyboard shortcuts not working

**Solution**: Verify keyboard shortcuts are initialized in App.vue:

```typescript
// In App.vue <script setup>
import { useKeyboardShortcuts } from '@/composables/useKeyboardShortcuts'
useKeyboardShortcuts()
```

## Future Enhancements

1. **Advanced Search Integration**
   - Semantic search with neural pathway awareness
   - Search result ranking based on pathway strength

2. **Real-time Updates**
   - WebSocket integration for live pathway updates
   - Real-time collaboration features

3. **Enhanced Visualizations**
   - 3D pathway visualization
   - Timeline view for document relationships
   - Heatmap for pathway strength

4. **Mobile Optimization**
   - Touch-optimized navigation
   - Simplified pathway viewer for mobile
   - Progressive Web App (PWA) features

5. **Accessibility Improvements**
   - Voice navigation
   - Screen reader optimizations
   - High contrast themes

## Related Documentation

- [Navigation Store API](./navigation-store-api.md)
- [Pathway Store API](./pathway-store-api.md)
- [Component Architecture](./component-architecture.md)
- [State Management](./state-management.md)
- [Testing Guide](./testing-guide.md)
