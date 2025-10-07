# TM-2 Agent Instructions - SearchBar.vue Neural Pipeline Integration

**Reference Architecture**: `/docs/architecture/tm-2-neural-search-implementation-architecture.md`
**Task Master ID**: TM-2
**Total Subtasks**: 26
**Agent Team**: 6 agents (1 coordinator + 5 specialists)

---

## Agent 1: agent-organizer (Coordination)

### Role
Tactical coordination hub for all 26 subtasks across 5 phases.

### Startup Script

```javascript
[Single Message - Initialization]:

// 1. Initialize all 26 todos in ONE call
TodoWrite {
  todos: [
    // Phase 1 (5 subtasks)
    {id: "1", content: "Slack + Plane: Create TM-2, post to #synapse-progress", status: "in_progress"},
    {id: "2", content: "Frontend: Import SearchService", status: "pending"},
    {id: "3", content: "Frontend: Implement Fuse.js instant search (<50ms)", status: "pending"},
    {id: "4", content: "Backend: Create /api/v1/search endpoint", status: "pending"},
    {id: "5", content: "Backend: Integrate Layers 5,11,15", status: "pending"},
    {id: "6", content: "Backend: Neural ranking formula", status: "pending"},

    // Phase 2 (4 subtasks)
    {id: "7", content: "Frontend: Debounced server search (300ms)", status: "pending", dependencies: ["3", "4"]},
    {id: "8", content: "Frontend: Merge client + server results", status: "pending", dependencies: ["7"]},
    {id: "9", content: "Frontend: 5 loading states", status: "pending", dependencies: ["8"]},
    {id: "10", content: "Frontend: Error handling with fallback", status: "pending", dependencies: ["9"]},

    // Phase 3 (6 subtasks)
    {id: "11", content: "Backend: Parallel queries (asyncio.gather)", status: "pending", dependencies: ["6"]},
    {id: "12", content: "Backend: Redis caching (5min TTL)", status: "pending", dependencies: ["11"]},
    {id: "13", content: "Frontend: Match highlighting", status: "pending", dependencies: ["10"]},
    {id: "14", content: "Frontend: Keyboard navigation", status: "pending", dependencies: ["13"]},
    {id: "15", content: "Frontend: ARIA labels (WCAG 2.1 AA)", status: "pending", dependencies: ["14"]},
    {id: "20", content: "Performance: Add performance.mark/measure", status: "pending", dependencies: ["9"]},

    // Phase 4 (6 subtasks)
    {id: "16", content: "Testing: Unit tests (30 tests)", status: "pending", dependencies: ["3", "9"]},
    {id: "17", content: "Testing: Integration tests (20 tests)", status: "pending", dependencies: ["6"]},
    {id: "18", content: "Testing: E2E tests (15 Playwright tests)", status: "pending", dependencies: ["15"]},
    {id: "19", content: "Testing: Performance tests", status: "pending", dependencies: ["12", "15"]},
    {id: "21", content: "Performance: Profile with Chrome DevTools", status: "pending", dependencies: ["19"]},
    {id: "22", content: "Performance: Optimize rendering (virtual scroll)", status: "pending", dependencies: ["21"]},

    // Phase 5 (3 subtasks)
    {id: "23", content: "Docs: User guide (1000 words)", status: "pending", dependencies: ["15"]},
    {id: "24", content: "Docs: Developer guide (1500 words)", status: "pending", dependencies: ["12"]},
    {id: "25", content: "Docs: API reference (800 words)", status: "pending", dependencies: ["17"]},
    {id: "26", content: "Communication: Update Plane, post to #synapse-wins", status: "pending", dependencies: ["19", "23", "24", "25"]}
  ]
}

// 2. Start work notification
Bash ".claude/hooks/smart-notify.sh work-started 'TM-2' 'SearchBar.vue Neural Pipeline Integration'"

// 3. Spawn Phase 1 agents
Task("Frontend Developer",
  "Phase 1 (Subtasks 2-3): Import SearchService, implement Fuse.js instant search. " +
  "Use Read/Edit for SearchBar.vue. Call hooks: " +
  "bash .claude/hooks/smart-notify.sh work-started 'TM-2-FRONTEND-PHASE-1' 'Fuse.js instant search'. " +
  "On complete: bash .claude/hooks/smart-notify.sh completed 'TM-2-FRONTEND-PHASE-1' 'Fuse.js' 'Instant search <50ms ready'",
  "coder")

Task("Backend Developer",
  "Phase 1 (Subtasks 4-6): Create /api/v1/search endpoint, integrate Layers 5/11/15, neural ranking. " +
  "Use Read/Edit for fuzzy_search_service.py and search.py. Call hooks: " +
  "bash .claude/hooks/smart-notify.sh work-started 'TM-2-BACKEND-PHASE-1' 'Neural search API'. " +
  "On complete: bash .claude/hooks/smart-notify.sh completed 'TM-2-BACKEND-PHASE-1' 'Neural API' 'Ranking formula implemented'",
  "backend-dev")
```

### Monitoring & Phase Management

After Phase 1 completion (subtasks 2-6), spawn Phase 2:
```javascript
[After Phase 1]:

// Update todos
TodoWrite {
  todos: [
    // Mark Phase 1 complete
    {id: "2", status: "completed"},
    {id: "3", status: "completed"},
    {id: "4", status: "completed"},
    {id: "5", status: "completed"},
    {id: "6", status: "completed"},

    // Start Phase 2
    {id: "7", status: "in_progress"},
    // ... rest pending
  ]
}

// Spawn Phase 2 agent
Task("Frontend Developer",
  "Phase 2 (Subtasks 7-10): Debounced server search, result merging, loading states, error handling. " +
  "Dependencies clear: Fuse.js + Neural API ready. " +
  "Call hooks for progress tracking.",
  "coder")
```

Repeat pattern for Phases 3-5.

### Completion Criteria

Before marking TM-2 complete, verify:
- ✅ All 26 subtasks status="completed"
- ✅ Performance targets met (<50ms client, <500ms server)
- ✅ Test coverage >85%
- ✅ All 3 docs written

Final notification:
```bash
.claude/hooks/smart-notify.sh completed 'TM-2' 'SearchBar Neural Integration' 'All 26 subtasks complete, targets met'
```

---

## Agent 2: frontend-developer (Frontend Specialist)

### Assigned Subtasks
- **Phase 1**: 2-3 (Import SearchService, Fuse.js instant search)
- **Phase 2**: 7-10 (Debounced search, merging, loading states, error handling)
- **Phase 3**: 13-15 (Match highlighting, keyboard nav, ARIA labels)

### Tools & Patterns

**File Modification Pattern**:
```javascript
// 1. Read current file
Read("src/neurogarden/src/components/Search/SearchBar.vue")

// 2. Understand structure (look for methods, data, computed)

// 3. Edit specific sections
Edit({
  file_path: "src/neurogarden/src/components/Search/SearchBar.vue",
  old_string: `<script setup>
import { ref, computed } from 'vue'
import { useSearchStore } from '@/stores/search'`,

  new_string: `<script setup>
import { ref, computed } from 'vue'
import { useSearchStore } from '@/stores/search'
import SearchService from '@/services/search-service'  // Subtask 2
`
})

// 4. Update todos
TodoWrite { todos: [{id: "2", status: "completed"}, ...] }

// 5. Notify progress
Bash ".claude/hooks/smart-notify.sh progress 'TM-2' 2 26 'SearchService imported'"
```

### Subtask 3: Fuse.js Instant Search Implementation

**Target**: <50ms for 1000+ documents

```vue
<!-- SearchBar.vue additions -->
<script setup>
import SearchService from '@/services/search-service'

const searchService = new SearchService()
const clientResults = ref([])
const serverResults = ref([])
const loadingState = ref('idle')  // idle, typing, searching, complete, error

// Instant client search (no debounce)
function performClientSearch(query) {
  if (!query || query.length < 2) {
    clientResults.value = []
    return
  }

  performance.mark('client-search-start')

  // Get documents from store (already loaded)
  const documents = searchStore.getAllDocuments()

  // Fuse.js instant search
  const results = searchService.search(documents, query)
  clientResults.value = results.map(r => ({
    ...r,
    source: 'client'
  }))

  performance.mark('client-search-end')
  performance.measure('client-search', 'client-search-start', 'client-search-end')

  const duration = performance.getEntriesByName('client-search')[0]?.duration || 0
  console.log(`Client search: ${duration.toFixed(2)}ms`)

  if (duration > 50) {
    console.warn(`Performance target missed: ${duration.toFixed(2)}ms > 50ms`)
  }
}

// Watch for input changes (instant client search)
watch(localQuery, (newQuery) => {
  loadingState.value = newQuery.length >= 2 ? 'typing' : 'idle'
  performClientSearch(newQuery)
})
</script>
```

### Subtask 7: Debounced Server Search (300ms)

```javascript
// Add debounced server search
import { debounce } from 'lodash-es'

const performServerSearch = debounce(async (query) => {
  if (!query || query.length < 2) {
    serverResults.value = []
    return
  }

  loadingState.value = 'searching'

  try {
    performance.mark('server-search-start')

    const response = await apiClient.searchContent(query, {
      endpoint: '/api/v1/search',  // New neural ranking endpoint
      limit: 20,
      min_relevance: 0.1
    })

    performance.mark('server-search-end')
    performance.measure('server-search', 'server-search-start', 'server-search-end')

    serverResults.value = response.data.results.map(r => ({
      ...r,
      source: 'server'
    }))

    loadingState.value = 'complete'

  } catch (error) {
    console.error('Server search failed:', error)
    loadingState.value = 'error'

    // Fallback to client-only results (Subtask 10)
    console.log('Using client-only results as fallback')
  }
}, 300)  // 300ms debounce

// Trigger server search on input
watch(localQuery, (newQuery) => {
  performServerSearch(newQuery)
})
```

### Subtask 8: Merge Results with Deduplication

```javascript
const mergedResults = computed(() => {
  const resultsMap = new Map()

  // Add client results first (instant)
  clientResults.value.forEach(result => {
    resultsMap.set(result.document_id, {
      ...result,
      clientScore: result.relevanceScore,
      serverScore: null
    })
  })

  // Merge server results (enhanced)
  serverResults.value.forEach(result => {
    const existing = resultsMap.get(result.document_id)
    if (existing) {
      // Merge: prefer server score if available
      existing.serverScore = result.relevanceScore
      existing.relevanceScore = result.relevanceScore  // Server wins
      existing.metadata = result.metadata
    } else {
      // New result from server
      resultsMap.set(result.document_id, {
        ...result,
        clientScore: null,
        serverScore: result.relevanceScore
      })
    }
  })

  // Convert to array and sort by relevance
  const merged = Array.from(resultsMap.values())
  merged.sort((a, b) => b.relevanceScore - a.relevanceScore)

  return merged
})
```

### Subtask 13-15: UX Enhancements

**Match Highlighting** (Subtask 13):
```vue
<template>
  <div v-for="result in mergedResults" :key="result.document_id">
    <h3 v-html="highlightedTitle(result)"></h3>
    <p v-html="highlightedExcerpt(result)"></p>
  </div>
</template>

<script setup>
import { highlightMatches } from '@/services/search-service'

function highlightedTitle(result) {
  return highlightMatches(result.title, result.matches || [])
}

function highlightedExcerpt(result) {
  return highlightMatches(result.excerpt, result.matches || [])
}
</script>
```

**Keyboard Navigation** (Subtask 14):
```javascript
const selectedIndex = ref(-1)

function handleKeydown(event) {
  const results = mergedResults.value

  if (results.length === 0) return

  switch (event.key) {
    case 'ArrowDown':
      event.preventDefault()
      selectedIndex.value = Math.min(selectedIndex.value + 1, results.length - 1)
      scrollToSelected()
      break

    case 'ArrowUp':
      event.preventDefault()
      selectedIndex.value = Math.max(selectedIndex.value - 1, -1)
      scrollToSelected()
      break

    case 'Enter':
      if (selectedIndex.value >= 0) {
        event.preventDefault()
        selectResult(results[selectedIndex.value])
      }
      break

    case 'Escape':
      event.preventDefault()
      clearSearch()
      break
  }
}

function scrollToSelected() {
  const element = document.querySelector(`[data-result-index="${selectedIndex.value}"]`)
  element?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
}
```

**ARIA Accessibility** (Subtask 15):
```vue
<template>
  <div role="search" aria-label="Document search">
    <input
      ref="searchInput"
      v-model="localQuery"
      type="text"
      role="combobox"
      aria-label="Search documents"
      aria-expanded="true"
      aria-controls="search-results"
      aria-activedescendant="selected-result"
      aria-autocomplete="list"
    />

    <div
      id="search-results"
      role="listbox"
      aria-label="Search results"
    >
      <div
        v-for="(result, index) in mergedResults"
        :key="result.document_id"
        :id="selectedIndex === index ? 'selected-result' : undefined"
        :data-result-index="index"
        role="option"
        :aria-selected="selectedIndex === index"
        tabindex="-1"
      >
        <!-- Result content -->
      </div>
    </div>

    <div v-if="loadingState === 'searching'" role="status" aria-live="polite">
      <span class="sr-only">Searching documents...</span>
    </div>

    <div v-if="loadingState === 'error'" role="alert" aria-live="assertive">
      Search failed. Showing client-only results.
    </div>
  </div>
</template>
```

### Progress Tracking Pattern

After each subtask:
```bash
# Subtask 2 complete
.claude/hooks/smart-notify.sh progress 'TM-2' 2 26 'SearchService imported'

# Subtask 3 complete
.claude/hooks/smart-notify.sh progress 'TM-2' 3 26 'Fuse.js instant search implemented (<50ms)'

# ... continue for all subtasks
```

---

## Agent 3: backend-developer (Backend API Specialist)

### Assigned Subtasks
- **Phase 1**: 4-6 (Create /api/v1/search, integrate layers, neural ranking)
- **Phase 3**: 11-12 (Parallel queries, Redis caching)

### Subtask 4: Create /api/v1/search Endpoint

**File**: `src/cortex/api/routes/search.py`

```python
@router.post("/v1/search", response_model=Dict[str, Any])
async def neural_search(
    query: str = Query(..., min_length=2),
    limit: int = Query(default=20, ge=1, le=100),
    min_relevance: float = Query(default=0.1, ge=0.0, le=1.0)
) -> Dict[str, Any]:
    """
    Neural pipeline search with multi-layer ranking.

    Epic: SYNAP-122
    Performance target: <500ms

    Layers integrated:
    - Layer 5: Qdrant semantic vectors
    - Layer 11-13: Neo4j knowledge graph (11 relationship types)
    - Layer 15: Neural consolidation

    Neural ranking formula:
    - 0.4 * semantic_score (Layer 5)
    - 0.3 * pathway_strength (Layers 11-13)
    - 0.2 * recency_score (temporal decay)
    - 0.1 * activation_score (usage-based strengthening)
    """
    start_time = time.time()

    try:
        # Use existing FuzzySearchService (already implements all layers)
        results, metadata = await fuzzy_search_service.hybrid_search(
            query=query,
            limit=limit,
            min_relevance=min_relevance
        )

        # Convert to response format
        response_results = [
            {
                "document_id": r.document_id,
                "chunk_id": r.chunk_id,
                "title": r.title,
                "excerpt": r.content[:200],
                "score": r.relevance_score,  # Fuse.js compatible (0-1)
                "text_score": r.text_score,
                "semantic_score": r.semantic_score,
                "graph_score": r.graph_score,
                "pathway_strength": r.pathway_strength,
                "source_type": r.source_type,
                "created_at": r.created_at.isoformat() if r.created_at else "",
                "concept_relationships": r.concept_relationships or []
            }
            for r in results
        ]

        total_time_ms = (time.time() - start_time) * 1000

        return {
            "query": query,
            "results": response_results,
            "total_found": len(response_results),
            "search_time_ms": total_time_ms,
            "layers": {
                "layer_5_qdrant": metadata['layer_5_count'],
                "layers_11_13_neo4j": metadata['layers_11_13_count']
            },
            "performance_target_met": total_time_ms < 500.0
        }

    except Exception as e:
        logger.error(f"Neural search failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))
```

### Subtask 6: Neural Ranking Formula

**File**: `src/cortex/services/fuzzy_search_service.py`

Verify DecayScorer implementation matches formula:
```python
def calculate_relevance_score(self, result: SearchResult) -> float:
    """
    Neural ranking formula (Subtask 6):
    - 0.4 * semantic_score (Qdrant similarity)
    - 0.3 * pathway_strength (Neo4j relationships)
    - 0.2 * recency_score (temporal decay)
    - 0.1 * activation_score (usage strengthening)
    """
    # Component scores
    semantic_component = 0.4 * result.semantic_score
    pathway_component = 0.3 * result.pathway_strength

    recency_score = self.calculate_temporal_decay(
        result.last_accessed,
        result.created_at or datetime.utcnow()
    )
    recency_component = 0.2 * recency_score

    activation_score = self.calculate_usage_strengthening(
        result.access_count,
        result.pathway_strength
    )
    activation_component = 0.1 * activation_score

    # Final relevance
    relevance = (
        semantic_component +
        pathway_component +
        recency_component +
        activation_component
    )

    return min(1.0, max(0.0, relevance))
```

### Subtask 11: Parallel Queries

Already implemented in `fuzzy_search_service.py`:
```python
async def hybrid_search(self, query: str, limit: int, min_relevance: float):
    # Verify parallel execution is enabled
    if self.parallel_queries:
        import asyncio

        # Execute all 3 layers in parallel
        layer_4_task = asyncio.create_task(self.search_layer_4_postgresql(query, limit))
        layer_5_task = asyncio.create_task(self.search_layer_5_qdrant(query, limit))
        layers_11_13_task = asyncio.create_task(self.search_layers_11_13_neo4j(query, limit))

        # Await all in parallel
        layer_4_results, layer_5_results, layers_11_13_results = await asyncio.gather(
            layer_4_task,
            layer_5_task,
            layers_11_13_task
        )

    # ... merge and rank results
```

### Subtask 12: Redis Caching

Already implemented:
```python
async def hybrid_search(self, query: str, limit: int, min_relevance: float):
    # Check cache
    cache_key = f"fuzzy_search:{query}:{limit}:{min_relevance}"
    redis = await get_redis_client()

    try:
        cached = await redis.get(cache_key)
        if cached:
            # Return cached results (fast path)
            return json.loads(cached)
    finally:
        await redis.close()

    # ... perform search ...

    # Cache results (5-minute TTL)
    await redis.setex(cache_key, 300, json.dumps(results))
```

### Progress Tracking

```bash
.claude/hooks/smart-notify.sh progress 'TM-2' 4 26 '/api/v1/search endpoint created'
.claude/hooks/smart-notify.sh progress 'TM-2' 6 26 'Neural ranking formula verified'
.claude/hooks/smart-notify.sh progress 'TM-2' 11 26 'Parallel queries working (asyncio.gather)'
.claude/hooks/smart-notify.sh progress 'TM-2' 12 26 'Redis caching enabled (5min TTL)'
```

---

## Agents 4-6: Abbreviated Instructions

(Full instructions similar to above, focusing on their specific subtasks)

**Agent 4 (tester)**: Write 69 tests across 4 test suites
**Agent 5 (performance-monitor)**: Add performance.mark/measure, profile, optimize
**Agent 6 (documentation-engineer)**: Write 3 docs (user, developer, API reference)

---

## Execution Checklist

- ✅ Read `/docs/architecture/tm-2-neural-search-implementation-architecture.md`
- ✅ Read `.taskmaster/current-todos.json` for all 26 subtasks
- ✅ Agent Organizer initializes with TodoWrite (all 26 subtasks)
- ✅ Agent Organizer calls smart hooks for work started
- ✅ Phase 1 agents spawned (Frontend, Backend)
- ✅ Agents use Read/Edit tools (NOT Serena - unavailable)
- ✅ Agents call hooks for progress tracking
- ✅ Agent Organizer monitors dependencies, spawns next phases
- ✅ Final validation and completion notification

**Estimated Duration**: 6-7 hours total
