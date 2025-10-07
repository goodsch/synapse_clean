# NeuroGarden Quick Reference

Fast lookup guide for developers working with NeuroGarden neural UI integration.

## Component Locations

### Search Feature
```
src/neurogarden/src/
├── components/Search/
│   ├── SearchBar.vue           # Main search input with autocomplete
│   ├── SearchResults.vue       # Results display (list/grid views)
│   └── SearchFilters.vue       # Advanced filtering controls
├── stores/search.ts            # Search state management
└── views/SearchView.vue        # Container view
```

### Knowledge Graph Feature
```
src/neurogarden/src/
├── components/KnowledgeGraph/
│   ├── KnowledgeGraphExplorer.vue  # Main container
│   ├── GraphVisualization.vue      # Cytoscape.js visualization
│   ├── GraphControls.vue           # Layout and filter controls
│   ├── NodeDetails.vue             # Selected node information
│   └── QueryBuilder.vue            # Advanced graph queries
├── stores/knowledgeGraph.ts        # Graph state management
└── views/KnowledgeGraphView.vue    # Container view
```

### Pathway Visualization
```
src/neurogarden/src/
├── components/Pathways/
│   ├── PathwayVisualization.vue    # Main container
│   ├── PathwayGraph.vue            # D3.js force-directed graph
│   ├── PathwayControls.vue         # Filter controls
│   ├── PathwayLegend.vue           # Visual legend
│   └── PathwayDetails.vue          # Selected pathway details
├── stores/pathways.ts              # Pathway state management
└── views/PathwaysView.vue          # Container view
```

### Reader Feature
```
src/neurogarden/src/
├── components/Reader/
│   ├── ReaderView.vue              # Main reader container
│   ├── ReaderHeader.vue            # Navigation and controls
│   ├── TableOfContents.vue         # Document navigation
│   ├── AnnotationsList.vue         # User annotations panel
│   ├── MetadataPanel.vue           # Document metadata
│   ├── PathwayConnections.vue      # Neural pathway viz
│   ├── KnowledgeGraphMini.vue      # Compact graph view
│   └── ChatInterface.vue           # AI chat (placeholder)
└── stores/content.js               # Content state management
```

### Shared Infrastructure
```
src/neurogarden/src/
├── composables/
│   └── useFeatureNavigation.ts     # Cross-feature navigation
├── stores/
│   └── navigation.ts               # Navigation state & context
├── router/
│   └── index.ts                    # Vue Router configuration
└── services/
    └── api.js                      # Axios API client
```

---

## Key APIs

### Search API
```bash
# Base URL
POST http://localhost:8000/api/search/text

# Full-text search
POST /api/search/text
{
  "query": "neural pathways",
  "filters": {
    "types": ["pdf", "epub"],
    "date_from": "2024-01-01"
  },
  "page": 1,
  "page_size": 20
}

# Autocomplete
GET /api/search/autocomplete?q=neural&limit=5
```

### Knowledge Graph API
```bash
# Base URL
http://localhost:8000/api/knowledge-graph

# Fetch full graph
GET /api/knowledge-graph/graph?depth=2&node_types=concept,entity

# Get node details
GET /api/knowledge-graph/node/{node_id}

# Get node neighbors
GET /api/knowledge-graph/neighbors/{node_id}?hops=2

# Advanced query
POST /api/knowledge-graph/query
{
  "query": "MATCH (n:Concept) RETURN n LIMIT 100"
}

# Find paths
GET /api/knowledge-graph/paths?from={id}&to={id}&max_length=5

# Graph statistics
GET /api/knowledge-graph/statistics

# Health check
GET /api/knowledge-graph/health
```

### Content API
```bash
# Base URL
http://localhost:8000/api/content

# Get document
GET /api/content/{document_id}

# Get pathways
GET /api/content/{document_id}/pathways

# Get relationships
GET /api/content/{document_id}/relationships

# Create annotation
POST /api/content/{document_id}/annotations
{
  "text": "highlighted text",
  "note": "my annotation",
  "position": { "start": 100, "end": 200 }
}

# List annotations
GET /api/content/{document_id}/annotations
```

### Pathways API
```bash
# Base URL
http://localhost:8000/api/pathways

# List all pathways
GET /api/pathways?limit=100&offset=0

# Get pathway details
GET /api/pathways/{pathway_id}

# Get document pathways
GET /api/pathways/document/{document_id}

# Get concept pathways
GET /api/pathways/concept/{concept_id}

# Decay statistics
GET /api/pathways/decay
```

---

## Common Tasks

### Add a New Search Filter

1. **Update SearchFilters.vue**:
```vue
<template>
  <div class="new-filter">
    <label>My Filter</label>
    <select v-model="localFilters.myFilter" @change="emitChange">
      <option value="">All</option>
      <option value="value1">Value 1</option>
    </select>
  </div>
</template>
```

2. **Update search store**:
```typescript
// stores/search.ts
interface SearchFilters {
  myFilter?: string  // Add new filter
  // ... existing filters
}
```

3. **Update backend**:
```python
# routes/search.py
@router.post("/text")
async def search_text(
    query: str,
    my_filter: Optional[str] = None,  # Add parameter
    # ... existing params
):
    # Apply filter in query
    pass
```

### Add a New Graph Layout

1. **Update GraphControls.vue**:
```vue
<template>
  <select v-model="currentLayout" @change="changeLayout">
    <option value="force-directed">Force Directed</option>
    <option value="my-layout">My Layout</option>
  </select>
</template>
```

2. **Update GraphVisualization.vue**:
```javascript
function applyLayout(layoutType) {
  const layouts = {
    'force-directed': { name: 'cose' },
    'my-layout': {
      name: 'grid',  // Or custom layout
      // layout options
    }
  }

  cy.layout(layouts[layoutType]).run()
}
```

### Navigate Between Features

```typescript
import { useFeatureNavigation } from '@/composables/useFeatureNavigation'

const { viewInGraph, searchForNode, openDocument } = useFeatureNavigation()

// From Search to Graph
viewInGraph({
  nodeId: 'concept-123',
  nodeLabel: 'Machine Learning',
  searchQuery: currentQuery,
  highlightNodes: ['concept-123', 'concept-456']
})

// From Graph to Search
searchForNode({
  nodeLabel: selectedNode.label,
  nodeId: selectedNode.id,
  nodeType: selectedNode.type
})

// To Reader
openDocument({
  documentId: 'doc-123',
  highlight: 'search term',
  page: 5,
  offset: 100
})
```

### Create a New Backend Route

```python
# routes/my_feature.py
from fastapi import APIRouter, Depends, HTTPException
from typing import List, Optional

router = APIRouter(prefix="/my-feature", tags=["my-feature"])

@router.get("/data")
async def get_data(
    limit: int = 100,
    offset: int = 0,
    db = Depends(get_db)
):
    """Get feature data"""
    try:
        results = await db.query(MyModel)\
            .limit(limit)\
            .offset(offset)\
            .all()
        return {"data": results}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
```

Register in main.py:
```python
from routes import my_feature

app.include_router(my_feature.router)
```

### Add Real-Time Updates

**Frontend (store)**:
```typescript
let ws: WebSocket | null = null

function connectWebSocket() {
  ws = new WebSocket('ws://localhost:8000/ws/my-feature')

  ws.onopen = () => {
    console.log('WebSocket connected')
    isConnected.value = true
  }

  ws.onmessage = (event) => {
    const update = JSON.parse(event.data)
    handleUpdate(update)
  }

  ws.onerror = (error) => {
    console.error('WebSocket error:', error)
    isConnected.value = false
  }

  ws.onclose = () => {
    isConnected.value = false
    // Reconnect after delay
    setTimeout(connectWebSocket, 5000)
  }
}

function disconnectWebSocket() {
  if (ws) {
    ws.close()
    ws = null
  }
}
```

**Backend**:
```python
from fastapi import WebSocket, WebSocketDisconnect

@router.websocket("/ws/my-feature")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    try:
        while True:
            # Send updates
            data = await get_updates()
            await websocket.send_json(data)
            await asyncio.sleep(1)
    except WebSocketDisconnect:
        pass
```

---

## Troubleshooting

### Search Not Working

**Symptoms**: No results, errors in console

**Check**:
```bash
# 1. Backend running?
curl http://localhost:8000/api/health

# 2. Database migrations applied?
psql -d synapse -c "SELECT * FROM pg_indexes WHERE tablename='documents'"

# 3. Documents indexed?
psql -d synapse -c "SELECT COUNT(*) FROM documents"

# 4. Redis running?
redis-cli ping
```

**Fix**:
```bash
# Apply migrations
psql -d synapse -f src/database/02-search-indexes.sql

# Restart backend
./scripts/start-all.sh
```

### Knowledge Graph Empty

**Symptoms**: "No nodes to display"

**Check**:
```bash
# 1. Neo4j running?
curl http://localhost:7474

# 2. Documents processed?
psql -d synapse -c "SELECT COUNT(*) FROM processing_status WHERE status='completed'"

# 3. Graph populated?
cypher-shell -u neo4j -p password "MATCH (n) RETURN COUNT(n)"
```

**Fix**:
```bash
# Process documents
curl -X POST http://localhost:8000/api/content/process

# Restart Neo4j
docker restart neo4j
```

### Slow Performance

**Symptoms**: UI freezes, slow API responses

**Diagnose**:
```bash
# Check API response times
curl -w "@curl-format.txt" http://localhost:8000/api/search/text

# Check database query times
psql -d synapse -c "SELECT query, mean_exec_time FROM pg_stat_statements ORDER BY mean_exec_time DESC LIMIT 10"

# Check Redis
redis-cli info stats
```

**Fix**:
```bash
# Clear cache
curl -X POST http://localhost:8000/api/knowledge-graph/cache/clear

# Restart Redis
docker restart redis

# Apply filters to reduce graph size
# In UI: Filter by node type, adjust depth
```

### Navigation Context Lost

**Symptoms**: "Back" doesn't work, context missing

**Check**:
```typescript
// In browser console
import { useNavigationStore } from '@/stores/navigation'
const nav = useNavigationStore()
console.log(nav.context)
console.log(nav.history)
```

**Fix**:
```typescript
// Ensure setContext called before navigation
navigationStore.setContext({
  from: {
    name: currentRoute.name,
    path: currentRoute.fullPath
  },
  data: { /* context data */ }
})

router.push({ name: 'target-view' })
```

### WebSocket Connection Fails

**Symptoms**: Real-time updates not working

**Check**:
```bash
# Test WebSocket
wscat -c ws://localhost:8000/ws/graph

# Check server logs
tail -f logs/backend.log
```

**Fix**:
```python
# Ensure CORS configured for WebSocket
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Configure properly for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

---

## Performance Tuning

### Frontend Optimization

**Lazy Load Components**:
```typescript
const HeavyComponent = defineAsyncComponent(() =>
  import('./HeavyComponent.vue')
)
```

**Debounce User Input**:
```typescript
import { debounce } from 'lodash-es'

const debouncedSearch = debounce((query: string) => {
  performSearch(query)
}, 300)
```

**Virtual Scrolling**:
```vue
<RecycleScroller
  :items="largeList"
  :item-size="80"
  key-field="id"
>
  <template #default="{ item }">
    <ListItem :item="item" />
  </template>
</RecycleScroller>
```

**Memoize Expensive Computations**:
```typescript
const expensiveResult = computed(() => {
  // Cached automatically
  return complexCalculation(data.value)
})
```

### Backend Optimization

**Add Database Index**:
```sql
CREATE INDEX idx_documents_type ON documents(type);
CREATE INDEX idx_documents_created ON documents(created_at);
```

**Enable Query Caching**:
```python
from functools import lru_cache

@lru_cache(maxsize=1000)
def get_cached_data(key: str):
    return expensive_query(key)
```

**Connection Pooling**:
```python
engine = create_engine(
    DATABASE_URL,
    pool_size=20,
    max_overflow=40,
    pool_pre_ping=True
)
```

**Redis Caching**:
```python
async def get_with_cache(key: str):
    cached = await redis.get(key)
    if cached:
        return json.loads(cached)

    result = await fetch_from_db(key)
    await redis.setex(key, 300, json.dumps(result))
    return result
```

### Graph Optimization

**Limit Depth**:
```typescript
graphStore.fetchGraph({ depth: 2 })  // Don't fetch entire graph
```

**Filter Nodes**:
```typescript
graphStore.applyFilters({
  nodeTypes: ['concept'],  // Show only concepts
  minStrength: 0.5         // Hide weak connections
})
```

**Use Canvas Renderer**:
```javascript
// In Cytoscape config
const cy = cytoscape({
  container: element,
  renderer: { name: 'canvas' }  // Faster for large graphs
})
```

---

## Testing Quick Start

### Run Tests

```bash
# All tests
npm test

# Unit tests only
npm run test:unit

# Integration tests
npm run test:integration

# E2E tests
npm run test:e2e

# With coverage
npm run test:coverage

# Watch mode
npm run test:watch
```

### Write a Component Test

```javascript
import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import MyComponent from '@/components/MyComponent.vue'

describe('MyComponent', () => {
  it('renders correctly', () => {
    const wrapper = mount(MyComponent, {
      props: { title: 'Test' }
    })

    expect(wrapper.text()).toContain('Test')
  })

  it('emits event on click', async () => {
    const wrapper = mount(MyComponent)

    await wrapper.find('button').trigger('click')

    expect(wrapper.emitted('click')).toBeTruthy()
  })
})
```

### Test with Pinia Store

```javascript
import { setActivePinia, createPinia } from 'pinia'
import { useMyStore } from '@/stores/myStore'

describe('MyStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('updates state', () => {
    const store = useMyStore()

    store.updateValue('new value')

    expect(store.value).toBe('new value')
  })
})
```

---

## Deployment

### Build for Production

```bash
cd src/neurogarden
npm install
npm run build

# Output in dist/
ls -lh dist/
```

### Environment Variables

```bash
# .env.production
VITE_API_BASE_URL=https://api.production.com
VITE_WS_URL=wss://api.production.com/ws
VITE_ENABLE_ANALYTICS=true
```

### Docker Build

```bash
docker build -t neurogarden:latest .
docker run -p 80:80 neurogarden:latest
```

### Health Checks

```bash
# Frontend
curl http://localhost:80

# Backend
curl http://localhost:8000/api/health

# Knowledge Graph
curl http://localhost:8000/api/knowledge-graph/health

# Databases
psql -d synapse -c "SELECT 1"
cypher-shell -u neo4j "RETURN 1"
redis-cli ping
```

---

## Keyboard Shortcuts

### Global
- `Cmd/Ctrl+K` - Focus search
- `Esc` - Close modals, clear search

### Search
- `Enter` - Search or select suggestion
- `Arrow Down/Up` - Navigate suggestions
- `Esc` - Close autocomplete

### Knowledge Graph
- `Space` - Toggle controls
- `F` - Toggle fullscreen
- `R` - Reset view
- `Esc` - Clear selection

### Reader
- `Arrow Down/Up` - Scroll
- `Esc` - Close sidebars

---

## Useful Commands

### Development

```bash
# Start dev server
npm run dev

# Type check
npm run typecheck

# Lint
npm run lint

# Format
npm run format

# Build
npm run build

# Preview build
npm run preview
```

### Database

```bash
# Connect to PostgreSQL
psql -d synapse

# Connect to Neo4j
cypher-shell -u neo4j -p password

# Connect to Redis
redis-cli

# Backup
pg_dump synapse > backup.sql

# Restore
psql -d synapse < backup.sql
```

### Docker

```bash
# Start all services
docker-compose up -d

# Stop all services
docker-compose down

# View logs
docker-compose logs -f

# Restart service
docker-compose restart backend

# Shell into container
docker-compose exec backend bash
```

---

## Quick Links

### Documentation
- User Guide: `docs/neurogarden/USER_GUIDE.md`
- Developer Guide: `docs/neurogarden/DEVELOPER_GUIDE.md`
- Integration Summary: `docs/neurogarden/INTEGRATION_SUMMARY.md`
- API Docs: `docs/api/`

### Code Locations
- Frontend: `src/neurogarden/`
- Backend: `src/cortex/`
- Tests: `tests/`
- Docs: `docs/`

### URLs (Development)
- Frontend: http://localhost:5173
- Backend API: http://localhost:8000
- API Docs: http://localhost:8000/docs
- Neo4j Browser: http://localhost:7474
- PostgreSQL: localhost:5432

---

**Version**: 1.0.0
**Last Updated**: October 1, 2025
**Quick Reference for**: NeuroGarden Neural UI Integration
