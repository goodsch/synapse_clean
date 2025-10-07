# NeuroGarden Developer Guide

## Overview

This guide provides comprehensive information for developers working on or extending the NeuroGarden neural UI integration. It covers component architecture, state management, integration patterns, testing guidelines, and best practices.

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Technology Stack](#technology-stack)
3. [Project Structure](#project-structure)
4. [Component Architecture](#component-architecture)
5. [State Management](#state-management)
6. [Adding New Features](#adding-new-features)
7. [Integration Patterns](#integration-patterns)
8. [Testing Guidelines](#testing-guidelines)
9. [Performance Optimization](#performance-optimization)
10. [Deployment](#deployment)

---

## Architecture Overview

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         NeuroGarden UI                          │
│                         (Vue 3 + Vite)                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────────────┐  ┌──────────────┐  ┌────────────────────┐    │
│  │   Search    │  │   Knowledge  │  │      Reader        │    │
│  │   Feature   │  │     Graph    │  │      Feature       │    │
│  │             │  │    Feature   │  │                    │    │
│  │  - SearchBar│  │  - Explorer  │  │  - ReaderView      │    │
│  │  - Results  │  │  - Graph     │  │  - Header          │    │
│  │  - Filters  │  │  - Controls  │  │  - Sidebar         │    │
│  │  - Store    │  │  - Store     │  │  - Annotations     │    │
│  └─────────────┘  └──────────────┘  └────────────────────┘    │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │              Shared Infrastructure                        │  │
│  │                                                           │  │
│  │  - Navigation Store (Cross-feature navigation)           │  │
│  │  - Feature Navigation Composable                         │  │
│  │  - API Client (Axios with interceptors)                  │  │
│  │  - Router (Vue Router with context preservation)         │  │
│  │  - Shared Components (Breadcrumbs, Modals, etc.)         │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                              │
                              │ REST API / WebSocket
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Cortex Backend                             │
│                     (FastAPI + Python)                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────────────┐  ┌──────────────┐  ┌────────────────────┐    │
│  │   Search    │  │   Knowledge  │  │      Content       │    │
│  │     API     │  │    Graph API │  │       API          │    │
│  │             │  │              │  │                    │    │
│  │  - Text     │  │  - Graph     │  │  - Documents       │    │
│  │  - Semantic │  │  - Nodes     │  │  - Metadata        │    │
│  │  - Hybrid   │  │  - Edges     │  │  - Processing      │    │
│  └─────────────┘  └──────────────┘  └────────────────────┘    │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
                              │
                              │ Database Queries
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                         Data Layer                              │
│                                                                 │
│  ┌──────────────┐  ┌─────────────┐  ┌──────────────┐          │
│  │  PostgreSQL  │  │    Neo4j    │  │    Redis     │          │
│  │  (Content,   │  │  (Knowledge │  │   (Cache)    │          │
│  │   Metadata)  │  │    Graph)   │  │              │          │
│  └──────────────┘  └─────────────┘  └──────────────┘          │
└─────────────────────────────────────────────────────────────────┘
```

### Design Principles

1. **Separation of Concerns**: Each feature is self-contained with its own components and state
2. **Context Preservation**: Navigation between features preserves user context
3. **Progressive Enhancement**: Core functionality works, enhanced features add value
4. **Performance First**: Optimized for large datasets (1000+ nodes, complex graphs)
5. **Accessibility**: WCAG 2.1 AA compliant throughout
6. **Type Safety**: TypeScript for stores and composables, JSDoc for Vue components

---

## Technology Stack

### Frontend

- **Framework**: Vue 3 (Composition API)
- **Build Tool**: Vite 5.x
- **State Management**: Pinia
- **Routing**: Vue Router 4
- **HTTP Client**: Axios
- **Styling**: Tailwind CSS
- **Graph Visualization**: Cytoscape.js (Knowledge Graph)
- **Testing**: Vitest + Vue Test Utils

### Backend

- **Framework**: FastAPI (Python 3.10+)
- **Databases**: PostgreSQL, Neo4j, Redis
- **ORM**: SQLAlchemy
- **Graph Driver**: Neo4j Python Driver
- **Cache**: Redis with connection pooling
- **WebSockets**: FastAPI WebSocket support

### Development Tools

- **Package Manager**: npm
- **Version Control**: Git
- **Code Quality**: ESLint, Prettier
- **Type Checking**: TypeScript, JSDoc
- **API Testing**: Playwright

---

## Project Structure

```
synapse/
├── src/
│   ├── neurogarden/              # Frontend Vue application
│   │   ├── src/
│   │   │   ├── components/       # Vue components
│   │   │   │   ├── Search/       # Search feature components
│   │   │   │   │   ├── SearchBar.vue
│   │   │   │   │   ├── SearchResults.vue
│   │   │   │   │   └── SearchFilters.vue
│   │   │   │   ├── KnowledgeGraph/  # Knowledge Graph components
│   │   │   │   │   ├── KnowledgeGraphExplorer.vue
│   │   │   │   │   ├── GraphVisualization.vue
│   │   │   │   │   ├── GraphControls.vue
│   │   │   │   │   ├── NodeDetails.vue
│   │   │   │   │   └── QueryBuilder.vue
│   │   │   │   ├── Reader/       # Reader feature components
│   │   │   │   │   ├── ReaderView.vue
│   │   │   │   │   ├── ReaderHeader.vue
│   │   │   │   │   ├── TableOfContents.vue
│   │   │   │   │   ├── AnnotationsList.vue
│   │   │   │   │   ├── MetadataPanel.vue
│   │   │   │   │   └── PathwayConnections.vue
│   │   │   │   └── Shared/       # Shared components
│   │   │   │       ├── Breadcrumbs.vue
│   │   │   │       └── Modal.vue
│   │   │   ├── stores/           # Pinia stores
│   │   │   │   ├── navigation.ts # Cross-feature navigation
│   │   │   │   ├── search.ts     # Search state
│   │   │   │   ├── knowledgeGraph.ts  # Graph state
│   │   │   │   └── content.js    # Content/reader state
│   │   │   ├── composables/      # Reusable composition functions
│   │   │   │   └── useFeatureNavigation.ts
│   │   │   ├── views/            # Route views
│   │   │   │   ├── HomeView.vue
│   │   │   │   ├── SearchView.vue
│   │   │   │   ├── KnowledgeGraphView.vue
│   │   │   │   └── LibraryView.vue
│   │   │   ├── router/           # Vue Router configuration
│   │   │   │   └── index.ts
│   │   │   ├── services/         # API clients
│   │   │   │   └── api.js
│   │   │   └── App.vue           # Root component
│   │   ├── package.json
│   │   ├── vite.config.ts
│   │   └── tsconfig.json
│   │
│   └── cortex/                   # Backend API
│       ├── api/
│       │   └── routes/
│       │       ├── search.py     # Search endpoints
│       │       ├── knowledge_graph.py  # Graph endpoints
│       │       └── content.py    # Content endpoints
│       ├── services/
│       │   ├── search.py         # Search business logic
│       │   └── graph.py          # Graph business logic
│       └── main.py               # FastAPI app
│
├── docs/
│   └── neurogarden/              # Documentation
│       ├── USER_GUIDE.md
│       ├── DEVELOPER_GUIDE.md
│       ├── INTEGRATION_SUMMARY.md
│       └── QUICK_REFERENCE.md
│
└── tests/
    └── integration/              # Integration tests
        ├── search/
        ├── knowledge-graph/
        └── reader/
```

---

## Component Architecture

### Component Hierarchy

Each feature follows a consistent component hierarchy:

```
Feature View (Route)
  └── Feature Container (Main component)
      ├── Header (Controls, actions)
      ├── Main Content (Primary UI)
      │   ├── Sub-component 1
      │   ├── Sub-component 2
      │   └── Sub-component 3
      └── Sidebar (Optional details panel)
```

### Example: Search Feature

```vue
<!-- SearchView.vue (Route) -->
<template>
  <div class="search-view">
    <SearchBar @search="handleSearch" />
    <SearchFilters @filter-change="handleFilterChange" />
    <SearchResults :results="results" :loading="loading" />
  </div>
</template>

<script setup>
import { useSearchStore } from '@/stores/search'
// Component logic
</script>
```

### Component Communication Patterns

1. **Props Down**: Parent passes data to children via props
2. **Events Up**: Children emit events to parents
3. **Store for State**: Shared state managed in Pinia stores
4. **Provide/Inject**: For deeply nested components (use sparingly)

### Component Best Practices

1. **Single Responsibility**: Each component has one clear purpose
2. **Composition API**: Use `<script setup>` for cleaner code
3. **TypeScript for Stores**: Strong typing for state management
4. **Accessibility First**: ARIA labels, roles, keyboard navigation
5. **Performance**: Lazy loading, virtual scrolling for large lists
6. **Testing**: Unit tests for logic, integration tests for user flows

---

## State Management

### Pinia Stores

NeuroGarden uses Pinia for state management with feature-specific stores:

#### Navigation Store (`stores/navigation.ts`)

**Purpose**: Manage cross-feature navigation and context preservation

```typescript
// State
interface NavigationState {
  context: NavigationContext
  breadcrumbs: Breadcrumb[]
  previousView: string | null
  history: NavigationContext[]
}

// Key actions
setContext(newContext: NavigationContext): void
navigateToGraph(router, options): void
navigateToSearch(router, options): void
navigateToReader(router, options): void
goBack(router): void
```

**Usage**:
```typescript
import { useNavigationStore } from '@/stores/navigation'

const navigationStore = useNavigationStore()

// Navigate with context
navigationStore.navigateToGraph(router, {
  nodeId: 'concept-123',
  searchQuery: 'machine learning',
  fromView: 'search'
})
```

#### Search Store (`stores/search.ts`)

**Purpose**: Manage search query, results, filters, and history

```typescript
// State
interface SearchState {
  query: string
  results: SearchResult[]
  totalResults: number
  loading: boolean
  filters: SearchFilters
  searchHistory: string[]
}

// Key actions
performSearch(query: string): Promise<void>
applyFilters(filters: SearchFilters): void
clearSearch(): void
```

#### Knowledge Graph Store (`stores/knowledgeGraph.ts`)

**Purpose**: Manage graph data, selection, filters, and layout

```typescript
// State
interface GraphState {
  graphData: { nodes: Node[], edges: Edge[] }
  selectedNode: Node | null
  selectedEdge: Edge | null
  layout: LayoutType
  filters: GraphFilters
  loading: boolean
  isConnected: boolean
}

// Key actions
fetchGraph(query?: string): Promise<void>
selectNode(node: Node): void
applyFilters(filters: GraphFilters): void
changeLayout(layout: LayoutType): void
```

### Store Patterns

1. **Async Actions**: Use async/await for API calls
2. **Error Handling**: Catch and handle errors gracefully
3. **Loading States**: Track loading for UI feedback
4. **Computed Properties**: Use getters for derived state
5. **Persistence**: Save critical state to localStorage

---

## Adding New Features

### Step-by-Step Guide

#### 1. Create Feature Components

```bash
# Create feature directory
mkdir -p src/neurogarden/src/components/MyFeature

# Create components
touch src/neurogarden/src/components/MyFeature/MyFeatureContainer.vue
touch src/neurogarden/src/components/MyFeature/MyFeatureControls.vue
touch src/neurogarden/src/components/MyFeature/MyFeatureView.vue
```

#### 2. Create Pinia Store

```typescript
// src/neurogarden/src/stores/myFeature.ts
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export const useMyFeatureStore = defineStore('myFeature', () => {
  // State
  const data = ref([])
  const loading = ref(false)

  // Getters
  const hasData = computed(() => data.value.length > 0)

  // Actions
  async function fetchData() {
    loading.value = true
    try {
      const response = await api.get('/my-feature/data')
      data.value = response.data
    } catch (error) {
      console.error('Failed to fetch data:', error)
    } finally {
      loading.value = false
    }
  }

  return { data, loading, hasData, fetchData }
})
```

#### 3. Add Route

```typescript
// src/neurogarden/src/router/index.ts
{
  path: '/my-feature',
  name: 'my-feature',
  component: () => import('../views/MyFeatureView.vue'),
}
```

#### 4. Create Backend API

```python
# src/cortex/api/routes/my_feature.py
from fastapi import APIRouter, Depends
from typing import List

router = APIRouter(prefix="/my-feature", tags=["my-feature"])

@router.get("/data")
async def get_data():
    """Get feature data"""
    # Implementation
    return {"data": []}
```

#### 5. Integrate with Navigation

```typescript
// Add to navigation store
function navigateToMyFeature(
  router: ReturnType<typeof useRouter>,
  options: { /* options */ }
) {
  setContext({
    from: {
      name: options.fromView || 'home',
      path: router.currentRoute.value.fullPath
    },
    data: options
  })

  router.push({ name: 'my-feature' })
}
```

#### 6. Add Tests

```javascript
// tests/integration/my-feature.test.js
import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import MyFeatureView from '@/views/MyFeatureView.vue'

describe('MyFeature', () => {
  it('renders correctly', () => {
    const wrapper = mount(MyFeatureView)
    expect(wrapper.exists()).toBe(true)
  })

  it('fetches data on mount', async () => {
    // Test implementation
  })
})
```

### Feature Checklist

- [ ] Components created with proper structure
- [ ] Pinia store with state, actions, getters
- [ ] Route added to router
- [ ] Backend API endpoints created
- [ ] Navigation integration added
- [ ] Tests written (unit + integration)
- [ ] Accessibility verified (ARIA, keyboard)
- [ ] Documentation updated
- [ ] Performance tested
- [ ] Error handling implemented

---

## Integration Patterns

### Cross-Feature Navigation

**Pattern**: Use navigation store for consistent context preservation

```typescript
import { useFeatureNavigation } from '@/composables/useFeatureNavigation'

const { viewInGraph, searchForNode, openDocument } = useFeatureNavigation()

// Navigate from Search to Graph
viewInGraph({
  nodeId: result.conceptId,
  nodeLabel: result.title,
  searchQuery: currentQuery
})

// Navigate from Graph to Search
searchForNode({
  nodeLabel: selectedNode.label,
  nodeId: selectedNode.id,
  nodeType: selectedNode.type
})

// Navigate to Reader
openDocument({
  documentId: doc.id,
  highlight: searchTerm,
  page: 1
})
```

### API Integration

**Pattern**: Centralized API client with interceptors

```javascript
// src/neurogarden/src/services/api.js
import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000',
  timeout: 10000,
})

// Request interceptor
api.interceptors.request.use(config => {
  // Add auth token, etc.
  return config
})

// Response interceptor
api.interceptors.response.use(
  response => response,
  error => {
    // Handle errors globally
    console.error('API Error:', error)
    return Promise.reject(error)
  }
)

export default api
```

### Real-Time Updates

**Pattern**: WebSocket connection for live updates

```typescript
// In Knowledge Graph store
let ws: WebSocket | null = null

function connectWebSocket() {
  ws = new WebSocket('ws://localhost:8000/ws/graph')

  ws.onmessage = (event) => {
    const update = JSON.parse(event.data)
    handleGraphUpdate(update)
  }

  ws.onerror = (error) => {
    console.error('WebSocket error:', error)
    isConnected.value = false
  }

  ws.onclose = () => {
    isConnected.value = false
    // Reconnect logic
  }
}
```

### Error Handling

**Pattern**: Consistent error handling across features

```typescript
async function performAction() {
  loading.value = true
  error.value = null

  try {
    const result = await api.post('/action', data)
    // Handle success
  } catch (err) {
    error.value = err.message || 'An error occurred'
    console.error('Action failed:', err)
    // Show user-friendly error message
  } finally {
    loading.value = false
  }
}
```

---

## Testing Guidelines

### Test Structure

```
tests/
├── unit/                 # Component unit tests
│   ├── components/
│   └── stores/
├── integration/          # Feature integration tests
│   ├── search/
│   ├── knowledge-graph/
│   └── reader/
└── e2e/                  # End-to-end tests
    └── user-flows.spec.js
```

### Unit Tests

**Test Components**:

```javascript
import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import SearchBar from '@/components/Search/SearchBar.vue'

describe('SearchBar', () => {
  it('emits search event on Enter', async () => {
    const wrapper = mount(SearchBar)
    const input = wrapper.find('input')

    await input.setValue('test query')
    await input.trigger('keydown.enter')

    expect(wrapper.emitted('search')).toBeTruthy()
    expect(wrapper.emitted('search')[0]).toEqual(['test query'])
  })

  it('shows autocomplete suggestions', async () => {
    const wrapper = mount(SearchBar)
    const input = wrapper.find('input')

    await input.setValue('te')
    await wrapper.vm.$nextTick()

    expect(wrapper.find('.autocomplete-dropdown').exists()).toBe(true)
  })
})
```

**Test Stores**:

```javascript
import { setActivePinia, createPinia } from 'pinia'
import { describe, it, expect, beforeEach } from 'vitest'
import { useSearchStore } from '@/stores/search'

describe('Search Store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('performs search', async () => {
    const store = useSearchStore()

    await store.performSearch('test')

    expect(store.query).toBe('test')
    expect(store.results.length).toBeGreaterThan(0)
  })
})
```

### Integration Tests

```javascript
import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import SearchView from '@/views/SearchView.vue'

describe('Search Integration', () => {
  it('full search workflow', async () => {
    const wrapper = mount(SearchView, {
      global: {
        plugins: [createPinia()]
      }
    })

    // Enter query
    const input = wrapper.find('[data-testid="search-input"]')
    await input.setValue('neural pathways')
    await input.trigger('keydown.enter')

    // Wait for results
    await wrapper.vm.$nextTick()

    // Verify results displayed
    expect(wrapper.find('[data-testid="search-results"]').exists()).toBe(true)

    // Click result
    await wrapper.find('[data-testid="search-result-item"]').trigger('click')

    // Verify navigation
    // ...
  })
})
```

### E2E Tests

```javascript
import { test, expect } from '@playwright/test'

test('search to graph navigation', async ({ page }) => {
  await page.goto('http://localhost:5173')

  // Perform search
  await page.fill('[data-testid="search-input"]', 'machine learning')
  await page.press('[data-testid="search-input"]', 'Enter')

  // Wait for results
  await page.waitForSelector('[data-testid="search-results"]')

  // Click "View in Graph" button
  await page.click('[data-testid="view-in-graph"]')

  // Verify navigation to graph
  await expect(page).toHaveURL(/.*knowledge-graph/)

  // Verify node is selected
  await expect(page.locator('[data-testid="selected-node"]')).toBeVisible()
})
```

### Testing Best Practices

1. **Test User Behavior**: Focus on what users do, not implementation
2. **Avoid Implementation Details**: Don't test internal component state
3. **Use Data Attributes**: Add `data-testid` for reliable selectors
4. **Mock API Calls**: Use MSW or similar for consistent tests
5. **Test Accessibility**: Verify ARIA labels, keyboard navigation
6. **Test Error States**: Ensure errors are handled gracefully
7. **Performance Tests**: Measure render time, interaction speed

---

## Performance Optimization

### Frontend Optimization

#### Lazy Loading

```typescript
// Lazy load routes
{
  path: '/knowledge-graph',
  name: 'knowledge-graph',
  component: () => import('../views/KnowledgeGraphView.vue')
}

// Lazy load heavy components
const GraphVisualization = defineAsyncComponent(() =>
  import('./GraphVisualization.vue')
)
```

#### Virtual Scrolling

```vue
<!-- For large result lists -->
<template>
  <RecycleScroller
    :items="results"
    :item-size="120"
    key-field="id"
  >
    <template #default="{ item }">
      <SearchResultItem :result="item" />
    </template>
  </RecycleScroller>
</template>
```

#### Debouncing

```typescript
import { debounce } from 'lodash-es'

const debouncedSearch = debounce(async (query: string) => {
  await performSearch(query)
}, 300)
```

#### Memoization

```typescript
import { computed } from 'vue'

// Expensive computation
const filteredResults = computed(() => {
  return results.value.filter(r =>
    r.relevance > threshold.value
  )
})
```

### Backend Optimization

#### Caching

```python
from functools import lru_cache
import redis

# In-memory cache
@lru_cache(maxsize=1000)
def get_cached_data(key: str):
    return expensive_operation(key)

# Redis cache
async def get_from_cache(key: str):
    cached = await redis_client.get(key)
    if cached:
        return json.loads(cached)

    result = await fetch_from_db(key)
    await redis_client.setex(key, 300, json.dumps(result))
    return result
```

#### Database Optimization

```python
# Use database indexes
CREATE INDEX idx_documents_content ON documents USING gin(to_tsvector('english', content));

# Connection pooling
from sqlalchemy.pool import NullPool

engine = create_engine(
    DATABASE_URL,
    poolclass=NullPool,
    pool_size=20,
    max_overflow=40
)
```

#### Pagination

```python
@router.get("/search")
async def search(
    query: str,
    page: int = 1,
    page_size: int = 20
):
    offset = (page - 1) * page_size
    results = await db.query()\
        .offset(offset)\
        .limit(page_size)\
        .all()
    return results
```

### Performance Monitoring

```typescript
// Track render performance
import { onMounted } from 'vue'

onMounted(() => {
  const perfData = performance.getEntriesByType('navigation')[0]
  console.log('Load time:', perfData.loadEventEnd - perfData.fetchStart)
})

// Track interaction performance
function trackInteraction(action: string) {
  const start = performance.now()

  performAction()

  const duration = performance.now() - start
  console.log(`${action} took ${duration}ms`)
}
```

---

## Deployment

### Build for Production

```bash
# Install dependencies
cd src/neurogarden
npm install

# Build for production
npm run build

# Output: dist/ directory
```

### Environment Variables

```bash
# .env.production
VITE_API_BASE_URL=https://api.neurogarden.com
VITE_WS_URL=wss://api.neurogarden.com/ws
VITE_ENABLE_ANALYTICS=true
```

### Docker Deployment

```dockerfile
# Dockerfile
FROM node:18-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/nginx.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

### CI/CD Pipeline

```yaml
# .github/workflows/deploy.yml
name: Deploy
on:
  push:
    branches: [main]

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: 18

      - name: Install dependencies
        run: npm ci

      - name: Run tests
        run: npm test

      - name: Build
        run: npm run build

      - name: Deploy
        run: |
          # Deploy to hosting
```

---

## Best Practices Summary

### Code Quality

1. **Use TypeScript**: For stores and composables
2. **ESLint + Prettier**: Consistent code formatting
3. **Component Size**: Keep components under 300 lines
4. **Single Responsibility**: One component, one job
5. **DRY Principle**: Extract reusable logic to composables

### Performance

1. **Lazy Load Routes**: Use dynamic imports
2. **Virtual Scrolling**: For large lists
3. **Debounce**: User inputs and API calls
4. **Cache**: API responses and computed values
5. **Code Splitting**: Split large bundles

### Accessibility

1. **ARIA Labels**: All interactive elements
2. **Keyboard Navigation**: Tab, Enter, Escape, Arrows
3. **Focus Management**: Visible focus indicators
4. **Semantic HTML**: Use proper HTML elements
5. **Screen Reader**: Test with screen readers

### Testing

1. **Test User Flows**: Not implementation details
2. **Unit Tests**: Components and stores
3. **Integration Tests**: Feature workflows
4. **E2E Tests**: Critical user paths
5. **Accessibility Tests**: Automated a11y checks

### Security

1. **XSS Protection**: Sanitize HTML (DOMPurify)
2. **CSRF Protection**: Token-based auth
3. **Input Validation**: Frontend and backend
4. **Rate Limiting**: Prevent abuse
5. **HTTPS Only**: Production deployments

---

## Troubleshooting

### Common Issues

**Build fails with TypeScript errors**:
- Check `tsconfig.json` configuration
- Ensure all imports have proper types
- Run `npm run typecheck` to find issues

**Components not rendering**:
- Check Vue DevTools for component tree
- Verify props are passed correctly
- Check console for errors

**API calls failing**:
- Verify backend is running
- Check CORS configuration
- Inspect network tab in DevTools
- Verify API base URL in environment

**State not updating**:
- Ensure store actions are called correctly
- Check if state is reactive (ref/reactive)
- Verify computed properties dependencies

### Debugging Tools

- **Vue DevTools**: Inspect component hierarchy and state
- **Browser DevTools**: Network, console, performance
- **Vite Inspector**: Click to locate components in code
- **TypeScript**: Catch type errors at compile time

---

## Resources

### Documentation

- Vue 3: https://vuejs.org/
- Pinia: https://pinia.vuejs.org/
- Vue Router: https://router.vuejs.org/
- Vite: https://vitejs.dev/
- Tailwind CSS: https://tailwindcss.com/
- Cytoscape.js: https://js.cytoscape.org/

### Internal Docs

- Architecture: `docs/architecture/`
- API Reference: `docs/api/`
- Testing Guide: `tests/README.md`
- Deployment: `docs/deployment/`

---

**Version**: 1.0.0
**Last Updated**: October 1, 2025
**Maintainers**: NeuroGarden Development Team
