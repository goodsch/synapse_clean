# NeuroGarden Integration Testing Specification

Comprehensive testing strategy for validating seamless component interaction.

## Testing Pyramid

```
        ┌─────────────┐
        │   E2E (10%) │  ← Full user flows
        ├─────────────┤
       ┌┴─────────────┴┐
       │ Integration    │  ← Cross-component
       │    (30%)       │     interactions
       ├───────────────┤
      ┌┴───────────────┴┐
      │   Unit (60%)     │  ← Component logic
      │                  │     Store actions
      │                  │     Pure functions
      └──────────────────┘
```

## Test Coverage Goals

| Layer | Target Coverage | Priority |
|-------|----------------|----------|
| Unit Tests | 80%+ | High |
| Integration Tests | 70%+ | High |
| E2E Tests | 60%+ | Medium |
| Performance Tests | Key flows | High |

---

## 1. Navigation Flow Tests

### Test Suite: `tests/integration/navigation-flow.test.ts`

#### Test Cases

```typescript
describe('Unified Navigation Flow', () => {
  describe('Library to Reader Navigation', () => {
    it('should navigate from library to reader with document context', async () => {
      // Given: User is on library page
      await router.push('/library')
      const libraryView = wrapper.findComponent(LibraryView)

      // When: User selects a document
      const document = mockDocuments[0]
      await libraryView.vm.selectDocument(document.id)

      // Then: Should navigate to reader
      expect(router.currentRoute.value.name).toBe('reader')
      expect(router.currentRoute.value.params.id).toBe(document.id)

      // And: Document should be loaded
      const readerView = wrapper.findComponent(ReaderView)
      await flushPromises()
      expect(readerView.vm.currentDocument?.id).toBe(document.id)

      // And: Pathways should be loaded automatically
      const pathwayStore = usePathwayStore()
      expect(pathwayStore.pathways.length).toBeGreaterThan(0)
    })

    it('should preserve reading position when returning to library', async () => {
      // Given: User is reading a document at specific position
      await router.push('/reader/doc-123')
      const readerView = wrapper.findComponent(ReaderView)
      await readerView.vm.scrollToPosition({ chunkIndex: 5, scrollPercent: 0.5 })

      // When: User navigates back to library
      await router.push('/library')

      // And: Returns to the same document
      await router.push('/reader/doc-123')

      // Then: Reading position should be restored
      await flushPromises()
      const position = readerView.vm.currentPosition
      expect(position.chunkIndex).toBe(5)
      expect(position.scrollPercent).toBeCloseTo(0.5, 1)
    })
  })

  describe('Reader to Knowledge Graph Navigation', () => {
    it('should navigate with selected concept context', async () => {
      // Given: User is reading a document
      await router.push('/reader/doc-123')
      const readerView = wrapper.findComponent(ReaderView)

      // When: User selects a concept and views in graph
      const conceptId = 'concept-456'
      await readerView.vm.selectConcept(conceptId)
      await readerView.vm.viewInKnowledgeGraph()

      // Then: Should navigate to knowledge graph
      expect(router.currentRoute.value.name).toBe('knowledge-graph')

      // And: Concept should be focused
      const graphStore = useKnowledgeGraphStore()
      expect(graphStore.selectedNode?.id).toBe(conceptId)

      // And: Graph should be loaded around the concept
      expect(graphStore.graphData.nodes.length).toBeGreaterThan(0)
    })

    it('should allow navigation back to reader from graph', async () => {
      // Given: User is viewing knowledge graph from reader
      const documentId = 'doc-123'
      const conceptId = 'concept-456'

      await router.push(`/reader/${documentId}`)
      const readerView = wrapper.findComponent(ReaderView)
      await readerView.vm.selectConcept(conceptId)
      await router.push('/knowledge-graph')

      // When: User navigates back
      await router.back()

      // Then: Should return to reader
      expect(router.currentRoute.value.name).toBe('reader')
      expect(router.currentRoute.value.params.id).toBe(documentId)

      // And: Concept selection should be preserved
      const pathwayStore = usePathwayStore()
      expect(pathwayStore.selectedConcept?.id).toBe(conceptId)
    })
  })

  describe('Search to Document Navigation', () => {
    it('should navigate from search results to document', async () => {
      // Given: User performs a search
      await router.push('/search')
      const searchView = wrapper.findComponent(SearchView)
      await searchView.vm.executeSearch('neural pathways')

      // When: User selects a search result
      const searchStore = useSearchStore()
      const result = searchStore.results[0]
      await searchView.vm.selectResult(result)

      // Then: Should navigate to reader
      expect(router.currentRoute.value.name).toBe('reader')
      expect(router.currentRoute.value.params.id).toBe(result.documentId)

      // And: Search query should be highlighted in document
      const readerView = wrapper.findComponent(ReaderView)
      await flushPromises()
      expect(readerView.vm.highlightedTerms).toContain('neural pathways')
    })

    it('should preserve search context when navigating back', async () => {
      // Given: User searches and views a result
      const searchQuery = 'neural decay'
      await router.push(`/search?q=${searchQuery}`)
      const searchView = wrapper.findComponent(SearchView)
      await flushPromises()

      const searchStore = useSearchStore()
      const result = searchStore.results[0]
      await router.push(`/reader/${result.documentId}`)

      // When: User navigates back
      await router.back()

      // Then: Search should be preserved
      expect(router.currentRoute.value.name).toBe('search')
      expect(searchStore.currentQuery).toBe(searchQuery)
      expect(searchStore.results.length).toBeGreaterThan(0)
    })
  })

  describe('Cross-Feature Navigation Breadcrumbs', () => {
    it('should maintain breadcrumb trail across features', async () => {
      // Given: User navigates through multiple features
      await router.push('/')
      await router.push('/library')
      await router.push('/reader/doc-123')
      await router.push('/knowledge-graph')

      // When: User checks navigation breadcrumbs
      const navStore = useNavigationStore()
      const breadcrumbs = navStore.breadcrumbs

      // Then: Breadcrumbs should show full path
      expect(breadcrumbs).toEqual([
        { name: 'Home', path: '/' },
        { name: 'Library', path: '/library' },
        { name: 'Reader', path: '/reader/doc-123' },
        { name: 'Knowledge Graph', path: '/knowledge-graph' }
      ])
    })
  })
})
```

---

## 2. Data Flow Validation Tests

### Test Suite: `tests/integration/data-flow.test.ts`

#### Test Cases

```typescript
describe('Neural Data Flow Integration', () => {
  describe('Document Loading Cascade', () => {
    it('should trigger pathway loading when document is opened', async () => {
      const documentId = 'doc-123'
      const mockPathways = createMockPathways(10)

      // Mock API
      vi.spyOn(apiClient, 'queryPathways').mockResolvedValue({
        pathways: mockPathways,
        total: 10
      })

      // When: Document is loaded in reader
      await router.push(`/reader/${documentId}`)
      await flushPromises()

      // Then: Pathways should be loaded automatically
      const pathwayStore = usePathwayStore()
      expect(pathwayStore.pathways).toEqual(mockPathways)
      expect(apiClient.queryPathways).toHaveBeenCalledWith({
        concept_id: documentId,
        max_results: 500
      })
    })

    it('should load concepts along with pathways', async () => {
      const documentId = 'doc-123'
      const mockConcepts = createMockConcepts(20)

      vi.spyOn(apiClient, 'getConcepts').mockResolvedValue(mockConcepts)

      // When: Document is loaded
      await router.push(`/reader/${documentId}`)
      await flushPromises()

      // Then: Concepts should be loaded
      const neuralStore = useNeuralContextStore()
      expect(neuralStore.concepts.size).toBe(20)
    })
  })

  describe('Store Synchronization', () => {
    it('should sync pathway selection across stores', async () => {
      const pathway = createMockPathway()

      // When: Pathway is selected in pathway store
      const pathwayStore = usePathwayStore()
      await pathwayStore.selectPathway(pathway.id)

      // Then: Selection should be reflected in neural store
      const neuralStore = useNeuralContextStore()
      expect(neuralStore.selectedPathway?.id).toBe(pathway.id)

      // And: Graph store should update
      const graphStore = useKnowledgeGraphStore()
      expect(graphStore.highlightedNodes.has(pathway.source_concept)).toBe(true)
      expect(graphStore.highlightedNodes.has(pathway.target_concept)).toBe(true)
    })

    it('should propagate concept updates across stores', async () => {
      const conceptId = 'concept-123'
      const updatedConcept = createMockConcept({ id: conceptId, label: 'Updated' })

      // When: Concept is updated
      const neuralStore = useNeuralContextStore()
      await neuralStore.updateConcept(updatedConcept)

      // Then: Pathway store should reflect update
      const pathwayStore = usePathwayStore()
      expect(pathwayStore.concepts.get(conceptId)?.label).toBe('Updated')

      // And: Graph store should reflect update
      const graphStore = useKnowledgeGraphStore()
      const node = graphStore.graphData.nodes.find(n => n.id === conceptId)
      expect(node?.label).toBe('Updated')
    })
  })

  describe('Cache Invalidation', () => {
    it('should invalidate pathway cache when document is updated', async () => {
      const documentId = 'doc-123'

      // Given: Pathways are cached
      const pathwayStore = usePathwayStore()
      await pathwayStore.loadPathwaysForDocument(documentId)
      const cachedPathways = pathwayStore.pathways

      // When: Document is updated
      const documentStore = useDocumentStore()
      await documentStore.updateDocument(documentId, { title: 'Updated' })

      // Then: Pathway cache should be invalidated
      expect(pathwayStore.pathways).not.toBe(cachedPathways)
    })

    it('should invalidate graph cache when pathway is updated', async () => {
      const pathway = createMockPathway()

      // Given: Graph is cached
      const graphStore = useKnowledgeGraphStore()
      await graphStore.loadGraph({ depth: 2 })
      const cachedGraph = graphStore.graphData

      // When: Pathway is updated
      const pathwayStore = usePathwayStore()
      await pathwayStore.updatePathway(pathway.id, { strength: 0.9 })

      // Then: Graph cache should be invalidated
      expect(graphStore.graphData).not.toBe(cachedGraph)
    })
  })
})
```

---

## 3. Real-time Update Tests

### Test Suite: `tests/integration/realtime-updates.test.ts`

```typescript
describe('WebSocket Real-time Updates', () => {
  let mockWs: MockWebSocket

  beforeEach(() => {
    mockWs = new MockWebSocket('ws://localhost:8000/ws')
  })

  it('should update pathway visualization on WebSocket update', async () => {
    const pathwayStore = usePathwayStore()
    const initialPathways = [...pathwayStore.pathways]

    const updatedPathway = createMockPathway({ strength: 0.95 })

    // When: WebSocket receives pathway update
    mockWs.simulateMessage({
      type: 'pathway_updated',
      data: updatedPathway
    })

    await flushPromises()

    // Then: Store should be updated
    const pathway = pathwayStore.pathways.find(p => p.id === updatedPathway.id)
    expect(pathway?.strength).toBe(0.95)

    // And: UI should reflect change
    const pathwayViz = wrapper.findComponent(PathwayVisualization)
    expect(pathwayViz.text()).toContain('0.95')
  })

  it('should update knowledge graph on node addition', async () => {
    const graphStore = useKnowledgeGraphStore()
    const initialNodeCount = graphStore.graphData.nodes.length

    const newNode = createMockGraphNode()

    // When: WebSocket adds new node
    mockWs.simulateMessage({
      type: 'node_added',
      data: newNode
    })

    await flushPromises()

    // Then: Node should be added to graph
    expect(graphStore.graphData.nodes.length).toBe(initialNodeCount + 1)
    const node = graphStore.graphData.nodes.find(n => n.id === newNode.id)
    expect(node).toEqual(newNode)
  })

  it('should handle multiple concurrent updates', async () => {
    const updates = [
      { type: 'pathway_updated', data: createMockPathway() },
      { type: 'concept_updated', data: createMockConcept() },
      { type: 'node_added', data: createMockGraphNode() }
    ]

    // When: Multiple updates arrive simultaneously
    updates.forEach(update => {
      mockWs.simulateMessage(update)
    })

    await flushPromises()

    // Then: All updates should be processed
    const pathwayStore = usePathwayStore()
    const neuralStore = useNeuralContextStore()
    const graphStore = useKnowledgeGraphStore()

    expect(pathwayStore.pathways.length).toBeGreaterThan(0)
    expect(neuralStore.concepts.size).toBeGreaterThan(0)
    expect(graphStore.graphData.nodes.length).toBeGreaterThan(0)
  })

  it('should reconnect on connection loss', async () => {
    const pathwayStore = usePathwayStore()

    // When: Connection is lost
    mockWs.simulateClose()

    await waitFor(() => {
      expect(pathwayStore.isConnected).toBe(false)
    })

    // Then: Should attempt reconnection
    await waitFor(() => {
      expect(mockWs.readyState).toBe(WebSocket.OPEN)
      expect(pathwayStore.isConnected).toBe(true)
    }, { timeout: 10000 })
  })
})
```

---

## 4. Performance Tests

### Test Suite: `tests/integration/performance.test.ts`

```typescript
describe('UI Integration Performance', () => {
  it('should load reader with pathways in under 2 seconds', async () => {
    const startTime = performance.now()

    // When: User navigates to reader
    await router.push('/reader/doc-123')

    // Wait for complete data loading
    await waitFor(() => {
      const pathwayStore = usePathwayStore()
      return !pathwayStore.loading && pathwayStore.pathways.length > 0
    })

    const loadTime = performance.now() - startTime

    // Then: Load time should be under 2 seconds
    expect(loadTime).toBeLessThan(2000)
  })

  it('should handle 1000+ pathways without lag', async () => {
    const pathways = createMockPathways(1000)
    const pathwayStore = usePathwayStore()

    const startTime = performance.now()

    // When: Large dataset is loaded
    await pathwayStore.loadPathways(pathways)

    const wrapper = mount(PathwayVisualization, {
      global: { plugins: [createPinia()] }
    })

    await nextTick()

    const renderTime = performance.now() - startTime

    // Then: Render time should be under 1 second
    expect(renderTime).toBeLessThan(1000)
  })

  it('should maintain 60 FPS during graph interactions', async () => {
    const graphView = mount(KnowledgeGraphExplorer, {
      global: { plugins: [createPinia()] }
    })

    // Load large graph
    const graphStore = useKnowledgeGraphStore()
    await graphStore.loadGraph({ depth: 3, limit: 500 })

    // Measure frame rate
    const frameRates: number[] = []
    let lastTime = performance.now()
    let frameCount = 0

    const measureFrameRate = () => {
      const currentTime = performance.now()
      const delta = currentTime - lastTime

      if (delta >= 1000) {
        frameRates.push((frameCount / delta) * 1000)
        frameCount = 0
        lastTime = currentTime
      }

      frameCount++

      if (frameRates.length < 10) {
        requestAnimationFrame(measureFrameRate)
      }
    }

    requestAnimationFrame(measureFrameRate)

    // Simulate intensive interactions
    for (let i = 0; i < 100; i++) {
      await graphView.vm.pan(Math.random() * 100, Math.random() * 100)
      await graphView.vm.zoom(1 + Math.random() * 0.1)
    }

    await waitFor(() => frameRates.length >= 10)

    const avgFrameRate = frameRates.reduce((a, b) => a + b) / frameRates.length

    // Then: Should maintain 60 FPS
    expect(avgFrameRate).toBeGreaterThanOrEqual(60)
  })

  it('should handle rapid route changes without memory leaks', async () => {
    const initialMemory = getMemoryUsage()

    // When: Rapidly changing routes
    for (let i = 0; i < 50; i++) {
      await router.push('/library')
      await router.push('/reader/doc-123')
      await router.push('/knowledge-graph')
      await router.push('/search')
    }

    // Force garbage collection (if available)
    if (global.gc) {
      global.gc()
    }

    const finalMemory = getMemoryUsage()
    const memoryIncrease = finalMemory - initialMemory

    // Then: Memory increase should be minimal (<20MB)
    expect(memoryIncrease).toBeLessThan(20 * 1024 * 1024)
  })
})
```

---

## 5. End-to-End User Flow Tests

### Test Suite: `tests/e2e/user-flows.spec.ts` (Playwright)

```typescript
import { test, expect } from '@playwright/test'

test.describe('Complete User Journey: Upload to Exploration', () => {
  test('should upload document and explore knowledge graph', async ({ page }) => {
    // 1. Upload document
    await page.goto('http://localhost:5173/library')
    await page.locator('[data-testid="upload-button"]').click()

    const fileInput = page.locator('input[type="file"]')
    await fileInput.setInputFiles('./test-documents/neural-pathways.txt')

    await expect(page.locator('[data-testid="upload-success"]')).toBeVisible()

    // 2. Navigate to reader
    const documentCard = page.locator('[data-testid="document-card"]').first()
    const documentTitle = await documentCard.textContent()
    await documentCard.click()

    await expect(page).toHaveURL(/\/reader\//)
    await expect(page.locator('[data-testid="reader-content"]')).toBeVisible()

    // 3. Verify pathways loaded
    await expect(page.locator('[data-testid="pathway-sidebar"]')).toBeVisible()
    const pathwayCount = await page.locator('[data-testid="pathway-count"]').textContent()
    expect(Number(pathwayCount)).toBeGreaterThan(0)

    // 4. Select a pathway
    const firstPathway = page.locator('[data-testid="pathway-item"]').first()
    await firstPathway.click()

    await expect(page.locator('[data-testid="pathway-details"]')).toBeVisible()

    // 5. Navigate to knowledge graph
    await page.locator('[data-testid="view-in-graph-button"]').click()

    await expect(page).toHaveURL(/\/knowledge-graph/)
    await expect(page.locator('[data-testid="graph-canvas"]')).toBeVisible()

    // 6. Verify concept highlighted
    const selectedNode = page.locator('[data-testid="selected-node-label"]')
    await expect(selectedNode).toBeVisible()

    // 7. Expand node
    await page.locator('[data-testid="expand-node-button"]').click()

    await expect(page.locator('[data-testid="loading-indicator"]')).toBeVisible()
    await expect(page.locator('[data-testid="loading-indicator"]')).not.toBeVisible({ timeout: 5000 })

    // 8. Verify new nodes appeared
    const nodeCountAfter = await page.locator('[data-testid="node-count"]').textContent()
    expect(Number(nodeCountAfter)).toBeGreaterThan(1)

    // 9. Search for related documents
    await page.locator('[data-testid="search-button"]').click()
    await page.locator('[data-testid="search-input"]').fill('neural')
    await page.keyboard.press('Enter')

    await expect(page).toHaveURL(/\/search/)
    await expect(page.locator('[data-testid="search-results"]')).toBeVisible()
  })

  test('should maintain context across navigation', async ({ page }) => {
    await page.goto('http://localhost:5173/library')

    // Select document
    await page.locator('[data-testid="document-card"]').first().click()

    // Scroll to middle of document
    await page.evaluate(() => window.scrollTo(0, 500))
    await page.waitForTimeout(500)

    // Navigate to knowledge graph
    await page.locator('[data-testid="nav-knowledge-graph"]').click()

    // Navigate back
    await page.goBack()

    // Verify scroll position preserved
    const scrollY = await page.evaluate(() => window.scrollY)
    expect(scrollY).toBeGreaterThan(400)
    expect(scrollY).toBeLessThan(600)
  })
})
```

---

## 6. Accessibility Tests

### Test Suite: `tests/integration/accessibility.test.ts`

```typescript
import { axe, toHaveNoViolations } from 'jest-axe'

expect.extend(toHaveNoViolations)

describe('Accessibility Compliance', () => {
  it('should have no accessibility violations on reader page', async () => {
    await router.push('/reader/doc-123')
    await flushPromises()

    const results = await axe(wrapper.element)

    expect(results).toHaveNoViolations()
  })

  it('should support keyboard navigation in knowledge graph', async () => {
    const graphView = mount(KnowledgeGraphExplorer, {
      global: { plugins: [createPinia()] }
    })

    const graphStore = useKnowledgeGraphStore()
    await graphStore.loadGraph({ depth: 2 })

    // Simulate keyboard navigation
    await graphView.trigger('keydown', { key: 'ArrowRight' })
    expect(graphView.vm.selectedNodeIndex).toBe(0)

    await graphView.trigger('keydown', { key: 'Enter' })
    expect(graphStore.selectedNode).not.toBeNull()
  })

  it('should have proper ARIA labels', async () => {
    const wrapper = mount(PathwayVisualization, {
      global: { plugins: [createPinia()] }
    })

    expect(wrapper.find('[aria-label="Pathway visualization"]').exists()).toBe(true)
    expect(wrapper.find('[role="navigation"]').exists()).toBe(true)
  })
})
```

---

## Test Execution Strategy

### Local Development

```bash
# Run all tests
npm run test

# Run specific suite
npm run test:unit
npm run test:integration
npm run test:e2e

# Watch mode
npm run test:watch

# Coverage report
npm run test:coverage
```

### CI/CD Pipeline

```yaml
# .github/workflows/test.yml
name: Test Suite

on: [push, pull_request]

jobs:
  unit-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
      - run: npm ci
      - run: npm run test:unit

  integration-tests:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:15
      neo4j:
        image: neo4j:5
      redis:
        image: redis:7
    steps:
      - uses: actions/checkout@v3
      - run: npm ci
      - run: npm run test:integration

  e2e-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - run: npm ci
      - run: npx playwright install
      - run: npm run test:e2e
```

---

## Coverage Requirements

### Minimum Coverage Thresholds

```json
{
  "jest": {
    "coverageThreshold": {
      "global": {
        "branches": 70,
        "functions": 75,
        "lines": 80,
        "statements": 80
      },
      "./src/stores/**/*.ts": {
        "branches": 85,
        "functions": 90,
        "lines": 90,
        "statements": 90
      },
      "./src/composables/**/*.ts": {
        "branches": 80,
        "functions": 85,
        "lines": 85,
        "statements": 85
      }
    }
  }
}
```

---

**Last Updated**: 2025-10-01
**Version**: 1.0.0
