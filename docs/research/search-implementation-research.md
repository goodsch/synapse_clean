# Search Functionality Research - SYNAP-57

**Research Date**: 2025-09-30
**Researcher**: Research Specialist Agent
**Task**: Analyze search implementations, patterns, and requirements for full-text + semantic search

## Executive Summary

**Current Status**: Synapse has partial search infrastructure in place but no integrated full-text + semantic search functionality. The system has:
- ✅ PostgreSQL with trigram indexes (pg_trgm) ready for full-text search
- ✅ Qdrant vector database with operational client for semantic search
- ✅ Existing search endpoints in Python API (knowledge.py) with vector embeddings
- ✅ Frontend SearchView component (stub implementation)
- ❌ No integrated search across documents table
- ❌ No unified search API combining both approaches

**Recommendation**: Implement a two-tier search system that combines PostgreSQL full-text search (fast, keyword-based) with Qdrant semantic search (contextual, meaning-based) for optimal results.

---

## 1. Existing Infrastructure Analysis

### 1.1 Database Schema (PostgreSQL)

**File**: `src/database/01-schema.sql`

The schema is **well-prepared** for full-text search:

```sql
-- Documents table with tsvector-ready columns
CREATE TABLE documents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(500) NOT NULL,
    content TEXT,
    status processing_status DEFAULT 'pending',
    -- Existing indexes:
    CREATE INDEX idx_documents_title_trgm ON documents USING gin(title gin_trgm_ops);
    CREATE INDEX idx_documents_status ON documents(status) WHERE deleted_at IS NULL;
    CREATE INDEX idx_documents_source_type ON documents(source_type) WHERE deleted_at IS NULL;
    CREATE INDEX idx_documents_content_hash ON documents(content_hash);
);

-- Chunks table with full-text search indexes
CREATE TABLE chunks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    chunk_index INTEGER NOT NULL,
    content TEXT NOT NULL,
    embedding_vector VECTOR(1536),  -- OpenAI ada-002 dimensions
    topics TEXT[],
    entities TEXT[],
    -- Existing indexes:
    CREATE INDEX idx_chunks_content_trgm ON chunks USING gin(content gin_trgm_ops);
    CREATE INDEX idx_chunks_topics ON chunks USING gin(topics);
    CREATE INDEX idx_chunks_entities ON chunks USING gin(entities);
);

-- Concepts table (knowledge graph)
CREATE TABLE concepts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    normalized_name VARCHAR(255) NOT NULL,
    concept_type VARCHAR(50) NOT NULL,
    description TEXT,
    embedding_vector VECTOR(1536),
    -- Existing indexes:
    CREATE INDEX idx_concepts_name_trgm ON concepts USING gin(name gin_trgm_ops);
    CREATE INDEX idx_concepts_desc_trgm ON concepts USING gin(description gin_trgm_ops);
);
```

**Key Findings**:
- ✅ PostgreSQL extension `pg_trgm` already enabled for trigram similarity
- ✅ GIN indexes on title, content, topics, entities, descriptions
- ✅ Support for vector embeddings (pgvector extension)
- ⚠️ No tsvector columns or indexes yet (need to add for advanced full-text search)
- ⚠️ No full-text search helper functions defined

**Recommended Schema Additions**:
```sql
-- Add tsvector columns for better full-text search
ALTER TABLE documents ADD COLUMN tsv_title tsvector;
ALTER TABLE documents ADD COLUMN tsv_content tsvector;
ALTER TABLE chunks ADD COLUMN tsv_content tsvector;

-- Create GIN indexes on tsvector columns (much faster than trigram for large text)
CREATE INDEX idx_documents_tsv_title ON documents USING gin(tsv_title);
CREATE INDEX idx_documents_tsv_content ON documents USING gin(tsv_content);
CREATE INDEX idx_chunks_tsv_content ON chunks USING gin(tsv_content);

-- Create triggers to automatically update tsvector on insert/update
CREATE TRIGGER tsvectorupdate_documents_title BEFORE INSERT OR UPDATE
ON documents FOR EACH ROW EXECUTE FUNCTION
tsvector_update_trigger(tsv_title, 'pg_catalog.english', title);

CREATE TRIGGER tsvectorupdate_documents_content BEFORE INSERT OR UPDATE
ON documents FOR EACH ROW EXECUTE FUNCTION
tsvector_update_trigger(tsv_content, 'pg_catalog.english', content);

CREATE TRIGGER tsvectorupdate_chunks_content BEFORE INSERT OR UPDATE
ON chunks FOR EACH ROW EXECUTE FUNCTION
tsvector_update_trigger(tsv_content, 'pg_catalog.english', content);
```

### 1.2 Qdrant Vector Database

**File**: `src/database/pools/qdrant-pool.js`

**Status**: ✅ **Fully Operational**

```javascript
class QdrantPool extends EventEmitter {
  constructor(config = {}) {
    this.config = {
      url: process.env.QDRANT_URL || 'http://localhost:6335',
      collection: process.env.QDRANT_COLLECTION || 'synapse_embeddings',
      vectorSize: parseInt(process.env.QDRANT_VECTOR_SIZE) || 768,
      distance: 'Cosine',
    };
  }

  /**
   * Search for similar vectors
   */
  async search(vector, options = {}) {
    const response = await this.client.search(this.config.collection, {
      vector,
      limit: options.limit || 10,
      score_threshold: options.scoreThreshold || 0.7,
      with_payload: options.withPayload !== undefined ? options.withPayload : true,
      with_vector: options.withVector !== undefined ? options.withVector : false,
      filter: options.filter,
    });
    return response;
  }
}
```

**Key Capabilities**:
- ✅ Connection pooling with health checks
- ✅ Vector similarity search (cosine distance)
- ✅ Configurable score thresholds
- ✅ Payload filtering support
- ✅ Upsert, delete, scroll operations
- ✅ Collection management

**Current Configuration**:
- Vector size: 768 (configurable)
- Collection: `synapse_embeddings`
- Distance metric: Cosine similarity
- Default score threshold: 0.7

### 1.3 Existing Search Implementations

#### A. Python API - Knowledge Search

**File**: `src/cortex/api/routes/knowledge.py` (Lines 244-306)

```python
async def search_knowledge(self, request: SearchRequest) -> SearchResponse:
    """Perform semantic search across knowledge base."""
    start_time = time.time()

    # Generate query embedding
    query_embedding = await self._generate_embedding(request.query)

    # Find similar chunks
    similar_chunks = []
    for chunk_id, chunk in self.chunk_database.items():
        if chunk.embedding_vector:
            similarity = self._calculate_similarity(query_embedding, chunk.embedding_vector)
            if similarity >= request.similarity_threshold:
                similar_chunks.append((chunk, similarity))

    # Sort by similarity and limit results
    similar_chunks.sort(key=lambda x: x[1], reverse=True)
    limited_chunks = similar_chunks[:request.max_results]

    # Build search results with context
    results = []
    for chunk, similarity in limited_chunks:
        content_info = self._find_content_for_chunk(chunk.id)

        # Generate context if requested
        context_before, context_after = None, None
        if request.include_context and content_info:
            context_before, context_after = self._get_context(
                content_info["content"],
                chunk.start_position,
                chunk.end_position,
                request.context_window
            )

        result = SearchResult(
            content_id=content_info["content_id"],
            chunk_id=chunk.id,
            text=chunk.content,
            similarity_score=similarity,
            context_before=context_before,
            context_after=context_after,
            highlight_positions=self._find_query_positions(chunk.content, request.query)
        )
        results.append(result)
```

**Strengths**:
- ✅ Semantic search with embeddings
- ✅ Context window support (surrounding text)
- ✅ Configurable similarity threshold
- ✅ Query position highlighting
- ✅ Search suggestions generation

**Limitations**:
- ❌ In-memory only (not using Qdrant)
- ❌ Doesn't search documents table
- ❌ No full-text search fallback
- ❌ No ranking/relevance scoring beyond similarity
- ❌ No search history or analytics

#### B. Node.js API - Document Search

**File**: `src/cortex/api/routes/documents.js` (Lines 66-67)

```javascript
router.get('/',
  validate([
    query('search').optional().isLength({ min: 2 }).withMessage('Search query must be at least 2 characters'),
  ]),
  async (req, res, next) => {
    const { search } = req.query;
    const filters = { search };
    const result = await dbService.getDocuments(filters, req.pagination);
    res.paginated(result.documents, result.total);
  }
);
```

**Current Implementation**: The `search` parameter is passed but **implementation is missing** in `dbService.getDocuments()`. This is a stub that needs to be implemented.

#### C. Frontend - SearchView Component

**File**: `src/neurogarden/src/views/SearchView.vue`

```vue
<template>
  <div class="search-view p-6">
    <div class="max-w-4xl mx-auto">
      <header class="mb-8">
        <h1 class="text-3xl font-bold text-gray-900 mb-4">Search</h1>
        <div class="relative">
          <input
            v-model="searchQuery"
            @keydown.enter="performSearch"
            type="text"
            placeholder="Search your content..."
          />
        </div>
      </header>

      <div v-if="hasSearched" class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <p class="text-gray-600 mb-6">Search functionality will be connected to the Cortex backend</p>
        <div class="text-center text-gray-500">
          <p>No results found for "{{ searchQuery }}"</p>
        </div>
      </div>
    </div>
  </div>
</template>
```

**Status**: ❌ **Stub Implementation** - UI exists but no backend integration

### 1.4 API Client Methods

**File**: `src/neurogarden/src/services/cortex-api.ts` (Lines 272-279)

```typescript
/**
 * Search documents
 */
async searchDocuments(query: string, limit = 20): Promise<Document[]> {
  const response = await this.client.get(API_ENDPOINTS.cortex.documentsSearch, {
    params: { query, limit }
  })
  return response.data.data
}
```

**Status**: ✅ Client method exists but endpoint not implemented

---

## 2. Search Requirements Analysis

### 2.1 Functional Requirements

#### FR1: Full-Text Search
- **Requirement**: Users can search documents by title, content, and metadata using keywords
- **Priority**: HIGH
- **Use Cases**:
  - Quick keyword lookup ("find documents mentioning 'neural pathways'")
  - Title-based search ("documents with 'introduction' in title")
  - Author search ("documents by John Doe")
  - Exact phrase matching ("documents with exact phrase 'knowledge graph'")

**Technical Approach**:
- Use PostgreSQL `tsvector` with English language dictionary
- Support for ranking with `ts_rank` or `ts_rank_cd`
- Highlight matching terms in results
- Support for phrase queries with `phraseto_tsquery`
- Support for boolean operators (AND, OR, NOT)

#### FR2: Semantic Search
- **Requirement**: Users can find conceptually related content even without exact keyword matches
- **Priority**: HIGH
- **Use Cases**:
  - Concept-based search ("documents about machine learning" → finds "AI", "neural networks", "deep learning")
  - Question answering ("how do neural pathways decay?" → finds relevant explanations)
  - Cross-lingual search (future: search in English, find results in other languages)

**Technical Approach**:
- Use Qdrant for vector similarity search
- Generate embeddings with OpenAI ada-002 or similar
- Combine with keyword search for hybrid results
- Apply minimum similarity threshold (0.7 default)

#### FR3: Hybrid Search (Combined)
- **Requirement**: Intelligently combine full-text and semantic search for best results
- **Priority**: HIGH
- **Algorithm**: Reciprocal Rank Fusion (RRF) or weighted scoring

**Example**:
```
Query: "neural decay mechanisms"

Full-text results (keyword matching):
1. Document A (score: 0.95) - exact phrase match
2. Document C (score: 0.82) - contains "neural" and "decay"

Semantic results (vector similarity):
1. Document B (score: 0.88) - discusses "synaptic degradation"
2. Document A (score: 0.85) - discusses "neural pathway weakening"

Hybrid results (combined):
1. Document A - high in both (best overall match)
2. Document B - high semantic relevance
3. Document C - good keyword match
```

#### FR4: Search Filters
- **Requirement**: Users can filter search results by various criteria
- **Priority**: MEDIUM
- **Filters**:
  - Content type (text, pdf, epub, etc.)
  - Date range (created_at, updated_at)
  - Processing status (completed, pending, failed)
  - Tags/metadata
  - Author
  - Document size

#### FR5: Search Highlighting
- **Requirement**: Matching terms are highlighted in search results
- **Priority**: MEDIUM
- **Implementation**:
  - PostgreSQL: `ts_headline()` function for snippet generation
  - Return character offsets for frontend highlighting
  - Show context window (100-200 chars before/after match)

#### FR6: Search Result Ranking
- **Requirement**: Results are ranked by relevance
- **Priority**: HIGH
- **Ranking Factors**:
  - Text similarity score (ts_rank for full-text, cosine for semantic)
  - Recency (boost recent documents)
  - Neural pathway strength (boost frequently accessed docs)
  - Access count (boost popular documents)
  - Quality score (metadata-based)

**Ranking Formula**:
```
final_score = (text_score * 0.4) +
              (semantic_score * 0.4) +
              (recency_boost * 0.1) +
              (pathway_strength * 0.1)
```

#### FR7: Search Pagination
- **Requirement**: Handle large result sets with pagination
- **Priority**: HIGH
- **Implementation**:
  - Default: 20 results per page
  - Maximum: 100 results per page
  - Cursor-based pagination for consistent results

#### FR8: Search History & Analytics
- **Requirement**: Track search queries for analytics and improvements
- **Priority**: LOW
- **Metrics**:
  - Popular search terms
  - Zero-result queries (for improvement)
  - Average results per query
  - Click-through rate

### 2.2 Non-Functional Requirements

#### NFR1: Performance
- **Requirement**: Search results returned within 500ms for 95th percentile
- **Constraints**:
  - Up to 100,000 documents
  - Up to 1,000,000 chunks
  - Up to 10,000 concurrent users

**Optimization Strategies**:
- Database query optimization (proper indexes)
- Qdrant query optimization (vector index tuning)
- Result caching for popular queries (Redis)
- Asynchronous processing for expensive operations

#### NFR2: Scalability
- **Requirement**: System handles growing document corpus without performance degradation
- **Approach**:
  - Horizontal scaling of Qdrant (sharding)
  - PostgreSQL read replicas for search queries
  - Caching layer (Redis) for hot queries

#### NFR3: Accuracy
- **Requirement**: Semantic search returns contextually relevant results
- **Metrics**:
  - Precision@10 > 0.8
  - Mean Average Precision (MAP) > 0.7
  - User satisfaction (qualitative feedback)

---

## 3. Best Practices & Patterns

### 3.1 PostgreSQL Full-Text Search

#### Pattern 1: tsvector with GIN Index

**Best Practice**: Use `tsvector` columns with automatic triggers for optimal performance

```sql
-- Add tsvector column
ALTER TABLE documents ADD COLUMN tsv_search tsvector;

-- Create automatic trigger
CREATE TRIGGER tsvectorupdate BEFORE INSERT OR UPDATE
ON documents FOR EACH ROW EXECUTE FUNCTION
tsvector_update_trigger(tsv_search, 'pg_catalog.english', title, content);

-- Create GIN index
CREATE INDEX idx_documents_tsv_search ON documents USING gin(tsv_search);

-- Search query
SELECT
    id,
    title,
    ts_rank(tsv_search, query) as rank,
    ts_headline('english', content, query, 'MaxWords=50, MinWords=25') as snippet
FROM documents, to_tsquery('english', 'neural & pathway') query
WHERE tsv_search @@ query
ORDER BY rank DESC
LIMIT 20;
```

#### Pattern 2: Weighted Search (Title > Content)

```sql
-- Create weighted tsvector
ALTER TABLE documents ADD COLUMN tsv_search tsvector
  GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(content, '')), 'B')
  ) STORED;

-- A = highest weight (title)
-- B = medium weight (content)
-- C = lower weight (could be tags)
-- D = lowest weight (could be metadata)
```

#### Pattern 3: Fuzzy Matching with Trigrams

```sql
-- Combine tsvector for exact match with trigram for fuzzy match
SELECT
    d.id,
    d.title,
    ts_rank(d.tsv_search, query) as exact_rank,
    similarity(d.title, 'neural pathwys') as fuzzy_rank,
    (ts_rank(d.tsv_search, query) * 0.7) + (similarity(d.title, 'neural pathwys') * 0.3) as combined_rank
FROM documents d, to_tsquery('english', 'neural & pathway') query
WHERE d.tsv_search @@ query
   OR similarity(d.title, 'neural pathwys') > 0.3
ORDER BY combined_rank DESC
LIMIT 20;
```

### 3.2 Qdrant Semantic Search

#### Pattern 1: Basic Vector Search

```javascript
// Generate query embedding (OpenAI or local model)
const queryEmbedding = await generateEmbedding(query);

// Search Qdrant
const results = await qdrantClient.search('synapse_embeddings', {
  vector: queryEmbedding,
  limit: 20,
  score_threshold: 0.7,
  with_payload: true
});

// Results include:
// - id: chunk/document ID
// - score: similarity score (0-1)
// - payload: metadata (document_id, title, content, etc.)
```

#### Pattern 2: Filtered Search

```javascript
// Search with metadata filters
const results = await qdrantClient.search('synapse_embeddings', {
  vector: queryEmbedding,
  limit: 20,
  filter: {
    must: [
      { key: 'content_type', match: { value: 'pdf' } },
      { key: 'created_at', range: { gte: '2024-01-01' } }
    ],
    should: [
      { key: 'tags', match: { any: ['machine-learning', 'ai'] } }
    ]
  }
});
```

#### Pattern 3: Multi-Vector Search (Chunks + Documents)

```javascript
// Search both chunk embeddings and document embeddings
const [chunkResults, docResults] = await Promise.all([
  qdrantClient.search('synapse_chunks', {
    vector: queryEmbedding,
    limit: 20,
    score_threshold: 0.7
  }),
  qdrantClient.search('synapse_documents', {
    vector: queryEmbedding,
    limit: 10,
    score_threshold: 0.75
  })
]);

// Merge and deduplicate results
const mergedResults = mergeByDocumentId(chunkResults, docResults);
```

### 3.3 Hybrid Search Implementation

#### Reciprocal Rank Fusion (RRF)

**Algorithm**: Combine rankings from multiple search methods

```javascript
function reciprocalRankFusion(results, k = 60) {
  const scores = {};

  for (const [source, sourceResults] of Object.entries(results)) {
    sourceResults.forEach((result, rank) => {
      const rrf_score = 1 / (k + rank + 1);
      scores[result.id] = (scores[result.id] || 0) + rrf_score;
    });
  }

  return Object.entries(scores)
    .map(([id, score]) => ({ id, score }))
    .sort((a, b) => b.score - a.score);
}

// Usage:
const fullTextResults = await postgresSearch(query);
const semanticResults = await qdrantSearch(query);

const hybridResults = reciprocalRankFusion({
  fulltext: fullTextResults,
  semantic: semanticResults
});
```

#### Weighted Score Combination

```javascript
function weightedCombination(results, weights = { fulltext: 0.4, semantic: 0.4, recency: 0.2 }) {
  const combined = {};

  for (const result of results) {
    const score =
      (result.fulltext_score * weights.fulltext) +
      (result.semantic_score * weights.semantic) +
      (result.recency_score * weights.recency);

    combined[result.id] = { ...result, final_score: score };
  }

  return Object.values(combined).sort((a, b) => b.final_score - a.final_score);
}
```

### 3.4 Search Result Highlighting

#### PostgreSQL `ts_headline` Function

```sql
SELECT
    id,
    title,
    ts_headline(
        'english',                    -- language
        content,                      -- text to highlight
        query,                        -- search query
        'MaxWords=50,               -- max snippet length
         MinWords=25,                -- min snippet length
         ShortWord=3,                -- ignore words shorter than this
         HighlightAll=false,         -- highlight all matches or just first
         MaxFragments=3,             -- number of snippets
         FragmentDelimiter=" ... "   -- delimiter between snippets
        '
    ) as snippet
FROM documents, to_tsquery('english', 'neural & pathway') query
WHERE tsv_search @@ query;
```

#### Client-Side Highlighting

```javascript
function highlightMatches(text, query, contextWindow = 100) {
  const words = query.toLowerCase().split(/\s+/);
  const regex = new RegExp(`\\b(${words.join('|')})\\b`, 'gi');

  // Find match positions
  const matches = [];
  let match;
  while ((match = regex.exec(text)) !== null) {
    matches.push({
      start: match.index,
      end: match.index + match[0].length,
      text: match[0]
    });
  }

  // Extract context windows
  const snippets = matches.map(match => {
    const start = Math.max(0, match.start - contextWindow);
    const end = Math.min(text.length, match.end + contextWindow);
    return {
      text: text.substring(start, end),
      highlight: { start: match.start - start, end: match.end - start }
    };
  });

  return snippets;
}
```

---

## 4. Integration Points

### 4.1 Document Viewer Integration

**Requirement**: Clicking on search result opens document at matching position

**Implementation**:
1. Search API returns:
   ```json
   {
     "results": [
       {
         "document_id": "uuid",
         "chunk_id": "uuid",
         "chunk_index": 5,
         "start_position": 1200,
         "end_position": 1450,
         "highlight_positions": [
           { "start": 1250, "end": 1270 }
         ]
       }
     ]
   }
   ```

2. Frontend navigation:
   ```javascript
   // Navigate to document with highlight
   router.push({
     name: 'reader',
     params: { documentId },
     query: {
       chunk: chunkIndex,
       highlight: JSON.stringify(highlightPositions)
     }
   });
   ```

3. Reader component:
   ```vue
   <script setup>
   const route = useRoute();

   onMounted(() => {
     const chunk = parseInt(route.query.chunk);
     const highlights = JSON.parse(route.query.highlight || '[]');

     // Scroll to chunk
     scrollToChunk(chunk);

     // Apply highlights
     applyHighlights(highlights);
   });
   </script>
   ```

### 4.2 Search Bar Placement

**Global Search** (Navbar):
```vue
<template>
  <nav class="navbar">
    <div class="search-container">
      <input
        v-model="searchQuery"
        @keydown.enter="handleSearch"
        placeholder="Search documents..."
        class="global-search"
      />
    </div>
  </nav>
</template>
```

**Contextual Search** (Library View):
```vue
<template>
  <div class="library-view">
    <div class="search-filters">
      <input
        v-model="localSearch"
        placeholder="Search in library..."
        class="contextual-search"
      />
      <select v-model="contentTypeFilter">
        <option value="">All types</option>
        <option value="pdf">PDFs</option>
        <option value="epub">EPUBs</option>
      </select>
    </div>
  </div>
</template>
```

### 4.3 Search History & Suggestions

**Store recent searches**:
```javascript
// src/neurogarden/src/stores/search.js
import { defineStore } from 'pinia';

export const useSearchStore = defineStore('search', {
  state: () => ({
    history: [],
    suggestions: [],
    recentQueries: []
  }),

  actions: {
    async performSearch(query) {
      // Add to history
      this.addToHistory(query);

      // Perform search
      const results = await apiClient.search(query);

      // Update suggestions based on results
      this.updateSuggestions(results);

      return results;
    },

    addToHistory(query) {
      this.history = [
        query,
        ...this.history.filter(q => q !== query)
      ].slice(0, 10);

      // Persist to localStorage
      localStorage.setItem('search-history', JSON.stringify(this.history));
    },

    getSuggestions(query) {
      // Combine history and query suggestions
      return [
        ...this.history.filter(h => h.includes(query)),
        ...this.suggestions.filter(s => s.includes(query))
      ].slice(0, 5);
    }
  }
});
```

### 4.4 Search Analytics

**Track search metrics**:
```javascript
// Send to backend analytics endpoint
async function trackSearch(query, resultsCount, clickedResultId = null) {
  await apiClient.post('/api/analytics/search', {
    query,
    results_count: resultsCount,
    clicked_result_id: clickedResultId,
    timestamp: new Date().toISOString(),
    user_agent: navigator.userAgent
  });
}
```

**Analytics schema**:
```sql
CREATE TABLE search_analytics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    query TEXT NOT NULL,
    results_count INTEGER,
    clicked_result_id UUID,
    user_id UUID,
    timestamp TIMESTAMPTZ DEFAULT NOW(),
    response_time_ms INTEGER,
    search_type VARCHAR(20), -- 'fulltext', 'semantic', 'hybrid'
    INDEX idx_search_analytics_query ON search_analytics USING gin(to_tsvector('english', query)),
    INDEX idx_search_analytics_timestamp ON search_analytics(timestamp DESC)
);
```

---

## 5. Architecture Recommendations

### 5.1 Recommended System Design

```
┌─────────────────────────────────────────────────────────────┐
│                      Frontend (Vue.js)                       │
│  ┌───────────────┐  ┌───────────────┐  ┌───────────────┐  │
│  │  SearchView   │  │ GlobalSearch  │  │ SearchResults │  │
│  └───────┬───────┘  └───────┬───────┘  └───────┬───────┘  │
│          │                   │                   │           │
│          └───────────────────┴───────────────────┘           │
│                              │                                │
└──────────────────────────────┼────────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                   API Layer (Node.js/FastAPI)                │
│  ┌──────────────────────────────────────────────────────┐  │
│  │             Search Controller/Router                  │  │
│  │  - Parse query                                        │  │
│  │  - Determine search strategy (fulltext/semantic/both) │  │
│  │  - Coordinate searches                                │  │
│  │  - Merge & rank results                               │  │
│  │  - Format response                                    │  │
│  └──────────────┬───────────────────────────┬────────────┘  │
│                 │                           │                │
└─────────────────┼───────────────────────────┼────────────────┘
                  │                           │
         ┌────────┴────────┐         ┌───────┴───────┐
         ▼                 ▼         ▼               ▼
┌─────────────────┐ ┌──────────────────┐  ┌─────────────────┐
│   PostgreSQL    │ │     Qdrant       │  │  Redis Cache    │
│                 │ │                  │  │                 │
│ - Full-text     │ │ - Vector search  │  │ - Query cache   │
│   search        │ │ - Semantic       │  │ - Result cache  │
│ - tsvector      │ │   similarity     │  │ - Suggestions   │
│ - ts_rank       │ │ - Embeddings     │  │                 │
│ - Filters       │ │   (1536 dims)    │  │                 │
│                 │ │ - Metadata       │  │                 │
└─────────────────┘ └──────────────────┘  └─────────────────┘
```

### 5.2 API Endpoint Design

#### Endpoint 1: Unified Search

**Route**: `GET /api/search`

**Query Parameters**:
```typescript
interface SearchQuery {
  q: string;                    // Search query (required)
  search_type?: 'fulltext' | 'semantic' | 'hybrid';  // Default: hybrid
  limit?: number;               // Max results (default: 20, max: 100)
  offset?: number;              // Pagination offset (default: 0)

  // Filters
  content_type?: string[];      // Filter by content type
  date_from?: string;           // Filter by date range (ISO 8601)
  date_to?: string;
  tags?: string[];              // Filter by tags
  status?: string[];            // Filter by processing status

  // Search options
  include_snippets?: boolean;   // Include highlighted snippets (default: true)
  include_context?: boolean;    // Include surrounding context (default: false)
  context_window?: number;      // Context window size (default: 100)
  min_score?: number;           // Minimum relevance score (default: 0.3)

  // Advanced options
  semantic_threshold?: number;  // Qdrant score threshold (default: 0.7)
  boost_recent?: boolean;       // Boost recent documents (default: true)
  boost_pathways?: boolean;     // Boost by neural pathway strength (default: true)
}
```

**Response Format**:
```typescript
interface SearchResponse {
  query: {
    original: string;
    normalized: string;
    search_type: string;
  };

  results: Array<{
    id: string;
    document_id: string;
    title: string;
    content_type: string;

    // Score components
    score: {
      overall: number;          // Final combined score (0-1)
      fulltext: number;         // Full-text search score
      semantic: number;         // Semantic similarity score
      recency: number;          // Recency boost
      pathway: number;          // Neural pathway boost
    };

    // Snippet with highlights
    snippet?: {
      text: string;
      highlights: Array<{ start: number; end: number; text: string }>;
    };

    // Context (if requested)
    context?: {
      before: string;
      after: string;
    };

    // Navigation
    chunk_index?: number;
    start_position?: number;
    end_position?: number;

    // Metadata
    created_at: string;
    updated_at: string;
    author?: string;
    tags?: string[];
  }>;

  // Metadata
  meta: {
    total: number;
    limit: number;
    offset: number;
    search_time_ms: number;
    search_type: string;
  };

  // Suggestions
  suggestions?: string[];

  // Filters applied
  filters?: {
    content_type?: string[];
    date_range?: { from: string; to: string };
    tags?: string[];
    status?: string[];
  };
}
```

#### Endpoint 2: Search Suggestions

**Route**: `GET /api/search/suggestions`

**Query Parameters**:
```typescript
interface SuggestionsQuery {
  q: string;          // Partial query
  limit?: number;     // Max suggestions (default: 5)
}
```

**Response**:
```typescript
interface SuggestionsResponse {
  suggestions: Array<{
    text: string;
    type: 'history' | 'popular' | 'autocomplete';
    score: number;
  }>;
}
```

### 5.3 Database Schema Additions

```sql
-- Add full-text search support to documents
ALTER TABLE documents ADD COLUMN tsv_search tsvector
  GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(content, '')), 'B')
  ) STORED;

CREATE INDEX idx_documents_tsv_search ON documents USING gin(tsv_search);

-- Add full-text search support to chunks
ALTER TABLE chunks ADD COLUMN tsv_content tsvector
  GENERATED ALWAYS AS (
    to_tsvector('english', coalesce(content, ''))
  ) STORED;

CREATE INDEX idx_chunks_tsv_content ON chunks USING gin(tsv_content);

-- Create search analytics table
CREATE TABLE search_analytics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    query TEXT NOT NULL,
    normalized_query TEXT,
    search_type VARCHAR(20) NOT NULL, -- 'fulltext', 'semantic', 'hybrid'
    results_count INTEGER NOT NULL,
    clicked_result_id UUID,
    response_time_ms INTEGER,
    user_id UUID,
    session_id VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_search_analytics_query ON search_analytics USING gin(to_tsvector('english', query));
CREATE INDEX idx_search_analytics_created ON search_analytics(created_at DESC);
CREATE INDEX idx_search_analytics_user ON search_analytics(user_id);

-- Create popular searches materialized view
CREATE MATERIALIZED VIEW popular_searches AS
SELECT
    normalized_query,
    COUNT(*) as search_count,
    AVG(results_count) as avg_results,
    MAX(created_at) as last_searched
FROM search_analytics
WHERE created_at > NOW() - INTERVAL '30 days'
GROUP BY normalized_query
HAVING COUNT(*) > 5
ORDER BY search_count DESC
LIMIT 100;

CREATE INDEX idx_popular_searches_count ON popular_searches(search_count DESC);
```

---

## 6. Performance Optimization Strategies

### 6.1 Indexing Strategy

**Priority 1: Essential Indexes** (Add immediately)
```sql
-- Full-text search indexes
CREATE INDEX idx_documents_tsv_search ON documents USING gin(tsv_search);
CREATE INDEX idx_chunks_tsv_content ON chunks USING gin(tsv_content);

-- Filter indexes
CREATE INDEX idx_documents_status_type ON documents(status, source_type) WHERE deleted_at IS NULL;
CREATE INDEX idx_documents_created ON documents(created_at DESC) WHERE deleted_at IS NULL;

-- Join optimization
CREATE INDEX idx_chunks_document_id_idx ON chunks(document_id, chunk_index);
```

**Priority 2: Performance Indexes** (Add after load testing)
```sql
-- Composite indexes for common filters
CREATE INDEX idx_documents_status_created ON documents(status, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_documents_type_created ON documents(source_type, created_at DESC) WHERE deleted_at IS NULL;

-- Covering indexes for common queries
CREATE INDEX idx_documents_search_covering ON documents(id, title, content_type, created_at, tsv_search) WHERE deleted_at IS NULL;
```

### 6.2 Query Optimization

**Optimization 1: Limit Sub-Query Depth**
```sql
-- Bad: Nested sub-queries
SELECT * FROM (
  SELECT * FROM documents WHERE tsv_search @@ to_tsquery('neural')
) d WHERE d.status = 'completed';

-- Good: Combined WHERE clause
SELECT * FROM documents
WHERE tsv_search @@ to_tsquery('neural')
  AND status = 'completed'
  AND deleted_at IS NULL;
```

**Optimization 2: Use CTEs for Complex Queries**
```sql
-- Common Table Expression for better planning
WITH fulltext_results AS (
  SELECT id, title, ts_rank(tsv_search, query) as rank
  FROM documents, to_tsquery('english', 'neural & pathway') query
  WHERE tsv_search @@ query
  ORDER BY rank DESC
  LIMIT 100
)
SELECT fr.*, d.content, d.created_at
FROM fulltext_results fr
JOIN documents d ON fr.id = d.id
ORDER BY fr.rank DESC
LIMIT 20;
```

**Optimization 3: Parallel Execution**
```javascript
// Execute full-text and semantic search in parallel
async function hybridSearch(query, options) {
  const [fulltextResults, semanticResults] = await Promise.all([
    postgresFullTextSearch(query, options),
    qdrantSemanticSearch(query, options)
  ]);

  return mergeResults(fulltextResults, semanticResults);
}
```

### 6.3 Caching Strategy

**Level 1: Query Result Cache** (Redis)
```javascript
async function cachedSearch(query, options) {
  const cacheKey = `search:${JSON.stringify({ query, options })}`;

  // Check cache
  const cached = await redis.get(cacheKey);
  if (cached) {
    return JSON.parse(cached);
  }

  // Perform search
  const results = await hybridSearch(query, options);

  // Cache for 5 minutes
  await redis.setex(cacheKey, 300, JSON.stringify(results));

  return results;
}
```

**Level 2: Embedding Cache** (Redis)
```javascript
async function getCachedEmbedding(text) {
  const cacheKey = `embedding:${crypto.createHash('sha256').update(text).digest('hex')}`;

  const cached = await redis.get(cacheKey);
  if (cached) {
    return JSON.parse(cached);
  }

  const embedding = await generateEmbedding(text);

  // Cache embeddings for 24 hours
  await redis.setex(cacheKey, 86400, JSON.stringify(embedding));

  return embedding;
}
```

**Level 3: Popular Query Cache** (In-Memory)
```javascript
const LRU = require('lru-cache');

const popularQueryCache = new LRU({
  max: 1000,  // Cache 1000 queries
  maxAge: 600000  // 10 minutes
});

async function getPopularQueries() {
  const cached = popularQueryCache.get('popular');
  if (cached) return cached;

  const popular = await db.query(`
    SELECT normalized_query, search_count
    FROM popular_searches
    ORDER BY search_count DESC
    LIMIT 20
  `);

  popularQueryCache.set('popular', popular);
  return popular;
}
```

### 6.4 Qdrant Optimization

**Optimization 1: Index Configuration**
```javascript
// Create collection with optimized configuration
await qdrantClient.createCollection('synapse_embeddings', {
  vectors: {
    size: 1536,
    distance: 'Cosine',
    hnsw_config: {
      m: 16,              // Number of edges per node
      ef_construct: 100,  // Size of dynamic candidate list
    },
  },
  optimizers_config: {
    default_segment_number: 2,
    indexing_threshold: 20000,
  },
  replication_factor: 2,
});

// Set search parameters
const searchParams = {
  hnsw_ef: 128,  // Larger ef = better accuracy, slower search
};
```

**Optimization 2: Payload Indexing**
```javascript
// Create indexes on frequently filtered fields
await qdrantClient.createPayloadIndex('synapse_embeddings', {
  field_name: 'document_id',
  field_schema: 'keyword',
});

await qdrantClient.createPayloadIndex('synapse_embeddings', {
  field_name: 'content_type',
  field_schema: 'keyword',
});

await qdrantClient.createPayloadIndex('synapse_embeddings', {
  field_name: 'created_at',
  field_schema: 'datetime',
});
```

---

## 7. UI/UX Recommendations

### 7.1 Search Interface Design

**Minimal Search Bar** (Global):
```vue
<template>
  <div class="search-bar">
    <!-- Simple input with icon -->
    <div class="search-input-container">
      <MagnifyingGlassIcon class="search-icon" />
      <input
        v-model="query"
        @input="onQueryChange"
        @keydown.enter="performSearch"
        placeholder="Search documents..."
        class="search-input"
      />
      <button
        v-if="query"
        @click="clearSearch"
        class="clear-button"
      >
        <XMarkIcon />
      </button>
    </div>

    <!-- Suggestions dropdown (appears on input) -->
    <div v-if="showSuggestions" class="suggestions-dropdown">
      <div
        v-for="suggestion in suggestions"
        :key="suggestion.text"
        @click="selectSuggestion(suggestion)"
        class="suggestion-item"
      >
        <ClockIcon v-if="suggestion.type === 'history'" class="suggestion-icon" />
        <FireIcon v-else-if="suggestion.type === 'popular'" class="suggestion-icon" />
        <span>{{ suggestion.text }}</span>
      </div>
    </div>
  </div>
</template>
```

**Advanced Search Interface**:
```vue
<template>
  <div class="advanced-search">
    <!-- Main search input -->
    <div class="search-header">
      <input
        v-model="query"
        placeholder="Search your knowledge base..."
        class="search-input-large"
      />
      <button @click="performSearch" class="search-button">
        Search
      </button>
    </div>

    <!-- Filters -->
    <div class="search-filters">
      <div class="filter-row">
        <!-- Content Type Filter -->
        <div class="filter-group">
          <label>Content Type</label>
          <select v-model="filters.contentType" multiple>
            <option value="text">Text</option>
            <option value="pdf">PDF</option>
            <option value="epub">EPUB</option>
            <option value="html">HTML</option>
          </select>
        </div>

        <!-- Date Range Filter -->
        <div class="filter-group">
          <label>Date Range</label>
          <input v-model="filters.dateFrom" type="date" />
          <span>to</span>
          <input v-model="filters.dateTo" type="date" />
        </div>

        <!-- Search Type -->
        <div class="filter-group">
          <label>Search Type</label>
          <select v-model="filters.searchType">
            <option value="hybrid">Hybrid (Recommended)</option>
            <option value="fulltext">Keyword Match</option>
            <option value="semantic">Semantic (Conceptual)</option>
          </select>
        </div>
      </div>

      <!-- Active Filters Display -->
      <div class="active-filters">
        <span
          v-for="(value, key) in activeFilters"
          :key="key"
          class="filter-tag"
        >
          {{ key }}: {{ value }}
          <button @click="removeFilter(key)">×</button>
        </span>
      </div>
    </div>
  </div>
</template>
```

### 7.2 Search Results Display

**Result Card Layout**:
```vue
<template>
  <div class="search-results">
    <!-- Results header -->
    <div class="results-header">
      <h2>Found {{ totalResults }} results in {{ searchTime }}ms</h2>
      <div class="sort-options">
        <label>Sort by:</label>
        <select v-model="sortBy">
          <option value="relevance">Relevance</option>
          <option value="date">Date</option>
          <option value="title">Title</option>
        </select>
      </div>
    </div>

    <!-- Result cards -->
    <div class="results-list">
      <div
        v-for="result in results"
        :key="result.id"
        class="result-card"
        @click="openDocument(result)"
      >
        <!-- Header with title and metadata -->
        <div class="result-header">
          <h3 class="result-title">
            <DocumentIcon :type="result.content_type" />
            {{ result.title }}
          </h3>
          <div class="result-metadata">
            <span class="result-date">{{ formatDate(result.created_at) }}</span>
            <span class="result-type">{{ result.content_type }}</span>
          </div>
        </div>

        <!-- Snippet with highlights -->
        <div class="result-snippet" v-html="result.snippet.text"></div>

        <!-- Score breakdown (optional, for debugging) -->
        <div v-if="showScores" class="result-scores">
          <div class="score-bar">
            <span>Keyword:</span>
            <div class="score-progress" :style="{ width: result.score.fulltext * 100 + '%' }"></div>
            <span>{{ (result.score.fulltext * 100).toFixed(0) }}%</span>
          </div>
          <div class="score-bar">
            <span>Semantic:</span>
            <div class="score-progress" :style="{ width: result.score.semantic * 100 + '%' }"></div>
            <span>{{ (result.score.semantic * 100).toFixed(0) }}%</span>
          </div>
        </div>

        <!-- Tags -->
        <div v-if="result.tags" class="result-tags">
          <span v-for="tag in result.tags" :key="tag" class="tag">
            {{ tag }}
          </span>
        </div>
      </div>
    </div>

    <!-- Pagination -->
    <div class="pagination">
      <button :disabled="currentPage === 1" @click="prevPage">
        Previous
      </button>
      <span>Page {{ currentPage }} of {{ totalPages }}</span>
      <button :disabled="currentPage === totalPages" @click="nextPage">
        Next
      </button>
    </div>
  </div>
</template>
```

### 7.3 Result Highlighting in Reader

**Highlight Matched Terms**:
```vue
<template>
  <div class="document-reader">
    <div
      v-for="(chunk, index) in documentChunks"
      :key="index"
      :ref="el => { chunkRefs[index] = el }"
      class="document-chunk"
      :class="{ 'highlight-chunk': highlightedChunk === index }"
    >
      <div v-html="renderChunkWithHighlights(chunk)"></div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRoute } from 'vue-router';

const route = useRoute();
const chunkRefs = ref({});
const highlightedChunk = ref(null);

function renderChunkWithHighlights(chunk) {
  const highlights = route.query.highlights
    ? JSON.parse(route.query.highlights)
    : [];

  let html = chunk.content;

  // Apply highlights (in reverse order to preserve positions)
  highlights
    .sort((a, b) => b.start - a.start)
    .forEach(highlight => {
      const before = html.substring(0, highlight.start);
      const match = html.substring(highlight.start, highlight.end);
      const after = html.substring(highlight.end);

      html = `${before}<mark class="search-highlight">${match}</mark>${after}`;
    });

  return html;
}

onMounted(() => {
  // Scroll to highlighted chunk
  const chunkIndex = parseInt(route.query.chunk);
  if (chunkIndex !== undefined && chunkRefs.value[chunkIndex]) {
    highlightedChunk.value = chunkIndex;
    chunkRefs.value[chunkIndex].scrollIntoView({
      behavior: 'smooth',
      block: 'center'
    });
  }
});
</script>

<style scoped>
.search-highlight {
  background-color: #ffeb3b;
  padding: 2px 4px;
  border-radius: 2px;
  font-weight: 500;
}

.highlight-chunk {
  background-color: #fff3cd;
  border-left: 4px solid #ffc107;
  padding-left: 16px;
  animation: pulse 2s ease-in-out;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.7; }
}
</style>
```

---

## 8. Potential Challenges & Blockers

### Challenge 1: Embedding Generation Performance

**Issue**: Generating embeddings for search queries adds latency (100-300ms per query)

**Solutions**:
- Cache embeddings for common queries (Redis)
- Use local embedding models (sentence-transformers) for lower latency
- Pre-generate embeddings for popular queries
- Implement query normalization to increase cache hit rate

### Challenge 2: Result Ranking Accuracy

**Issue**: Combining multiple scoring methods (full-text, semantic, recency, pathways) may produce unexpected rankings

**Solutions**:
- Implement A/B testing framework for ranking algorithms
- Collect user feedback (click-through rate, dwell time)
- Use machine learning to tune ranking weights
- Provide manual ranking override option

### Challenge 3: Database Query Performance

**Issue**: Complex hybrid search queries may be slow (>1s) for large datasets

**Solutions**:
- Use materialized views for common filters
- Implement query result pagination with cursor-based navigation
- Add database read replicas for search queries
- Consider dedicated search engine (Elasticsearch) for very large scale

### Challenge 4: Inconsistent Results Across Search Types

**Issue**: Full-text and semantic search may return completely different results

**Solutions**:
- Always show combined results (hybrid search as default)
- Provide UI toggle to switch between search types
- Display search type used for each result
- Educate users on when to use each search type

### Challenge 5: Stale Embeddings

**Issue**: Document embeddings may become stale when documents are updated

**Solutions**:
- Trigger re-embedding on document update
- Implement background job to refresh embeddings periodically
- Add "last_embedded_at" timestamp to track staleness
- Use PostgreSQL triggers to mark documents for re-embedding

---

## 9. Testing Strategy

### 9.1 Unit Tests

**Test 1: Full-Text Search Query Construction**
```javascript
describe('Full-Text Search', () => {
  test('should build correct tsquery for simple query', () => {
    const query = 'neural pathways';
    const tsquery = buildTsQuery(query);
    expect(tsquery).toBe("'neural' & 'pathways'");
  });

  test('should handle phrase queries', () => {
    const query = '"neural pathways"';
    const tsquery = buildTsQuery(query);
    expect(tsquery).toBe("'neural' <-> 'pathways'");
  });

  test('should handle boolean operators', () => {
    const query = 'neural AND (pathways OR synapses)';
    const tsquery = buildTsQuery(query);
    expect(tsquery).toBe("'neural' & ('pathways' | 'synapses')");
  });
});
```

**Test 2: Result Merging & Ranking**
```javascript
describe('Hybrid Search', () => {
  test('should merge results with RRF algorithm', () => {
    const fulltextResults = [
      { id: 'doc1', score: 0.9 },
      { id: 'doc2', score: 0.7 }
    ];
    const semanticResults = [
      { id: 'doc2', score: 0.85 },
      { id: 'doc3', score: 0.8 }
    ];

    const merged = reciprocalRankFusion({
      fulltext: fulltextResults,
      semantic: semanticResults
    });

    expect(merged[0].id).toBe('doc2'); // Appears in both
    expect(merged).toHaveLength(3);
  });
});
```

### 9.2 Integration Tests

**Test 1: End-to-End Search Flow**
```javascript
describe('Search API Integration', () => {
  test('should return results for valid query', async () => {
    const response = await request(app)
      .get('/api/search')
      .query({ q: 'neural pathways', limit: 10 });

    expect(response.status).toBe(200);
    expect(response.body.results).toBeDefined();
    expect(response.body.results.length).toBeLessThanOrEqual(10);
    expect(response.body.meta.search_time_ms).toBeLessThan(1000);
  });

  test('should apply filters correctly', async () => {
    const response = await request(app)
      .get('/api/search')
      .query({
        q: 'neural',
        content_type: 'pdf',
        date_from: '2024-01-01'
      });

    expect(response.status).toBe(200);
    response.body.results.forEach(result => {
      expect(result.content_type).toBe('pdf');
      expect(new Date(result.created_at)).toBeGreaterThanOrEqual(new Date('2024-01-01'));
    });
  });
});
```

**Test 2: Database Query Performance**
```javascript
describe('Search Performance', () => {
  test('should complete full-text search in <500ms', async () => {
    const start = Date.now();
    const results = await postgresFullTextSearch('neural pathways');
    const duration = Date.now() - start;

    expect(duration).toBeLessThan(500);
    expect(results.length).toBeGreaterThan(0);
  });

  test('should complete semantic search in <1000ms', async () => {
    const start = Date.now();
    const results = await qdrantSemanticSearch('neural pathways');
    const duration = Date.now() - start;

    expect(duration).toBeLessThan(1000);
    expect(results.length).toBeGreaterThan(0);
  });
});
```

### 9.3 User Acceptance Tests

**Test Scenarios**:

1. **Scenario 1: Keyword Search**
   - User types "introduction neural networks"
   - System returns documents containing these keywords
   - Results are ranked by relevance
   - Matching terms are highlighted

2. **Scenario 2: Semantic Search**
   - User types "how do memories fade?"
   - System returns documents about neural decay, forgetting, memory degradation
   - Results include conceptually similar content even without exact keywords

3. **Scenario 3: Filtered Search**
   - User searches "machine learning" filtered to PDFs from last month
   - System returns only PDFs created in the last 30 days
   - All results contain "machine learning" concepts

4. **Scenario 4: Zero Results**
   - User types nonsense query "asdfghjkl"
   - System shows "No results found" message
   - System provides search suggestions based on popular queries

5. **Scenario 5: Navigation from Search**
   - User clicks on search result
   - Document opens at the exact location of the match
   - Matched terms are highlighted in the document
   - User can navigate to next/previous match

---

## 10. Implementation Recommendations

### Phase 1: Foundation (Week 1-2)

**Priority**: HIGH

**Tasks**:
1. ✅ Add tsvector columns and indexes to PostgreSQL schema
2. ✅ Create search analytics table
3. ✅ Implement basic full-text search endpoint (PostgreSQL only)
4. ✅ Update frontend SearchView to call API
5. ✅ Add basic result highlighting

**Deliverables**:
- Working keyword search
- Basic result display
- Search analytics tracking

### Phase 2: Semantic Search Integration (Week 3-4)

**Priority**: HIGH

**Tasks**:
1. ✅ Integrate Qdrant for semantic search
2. ✅ Implement embedding generation (cache in Redis)
3. ✅ Create hybrid search endpoint (combine full-text + semantic)
4. ✅ Implement RRF algorithm for result merging
5. ✅ Add search type toggle in UI

**Deliverables**:
- Semantic search functionality
- Hybrid search with intelligent ranking
- User can choose search type

### Phase 3: Advanced Features (Week 5-6)

**Priority**: MEDIUM

**Tasks**:
1. ✅ Implement advanced filters (content type, date, tags, status)
2. ✅ Add search history and suggestions
3. ✅ Implement search result pagination
4. ✅ Add context window display
5. ✅ Implement click-to-open-document navigation

**Deliverables**:
- Comprehensive filtering
- Search suggestions
- Seamless document navigation

### Phase 4: Optimization & Polish (Week 7-8)

**Priority**: MEDIUM

**Tasks**:
1. ✅ Performance optimization (query tuning, caching)
2. ✅ UI/UX polish (animations, loading states)
3. ✅ Search analytics dashboard
4. ✅ A/B testing framework for ranking algorithms
5. ✅ Comprehensive testing (unit, integration, E2E)

**Deliverables**:
- Fast, responsive search (<500ms)
- Polished user experience
- Analytics insights
- Production-ready system

---

## 11. Next Steps for Architecture & Development Teams

### For System Architect:
1. Review and approve architectural design
2. Design API contracts for search endpoints
3. Define database schema changes
4. Plan Qdrant integration architecture
5. Review caching strategy (Redis)

**Key Decisions Needed**:
- [ ] Confirm hybrid search as default strategy
- [ ] Approve RRF algorithm for result merging
- [ ] Finalize ranking weight distribution
- [ ] Choose embedding model (OpenAI vs local)

### For Backend Developers:
1. Implement database schema migrations (tsvector columns, indexes)
2. Create search API endpoints (full-text, semantic, hybrid)
3. Integrate Qdrant client for vector search
4. Implement result merging and ranking algorithms
5. Add search analytics tracking

**Technical Specifications**:
- API endpoint design (see Section 5.2)
- Database schema additions (see Section 5.3)
- Qdrant optimization (see Section 6.4)

### For Frontend Developers:
1. Implement SearchView component with API integration
2. Create search result cards with highlighting
3. Add search suggestions dropdown
4. Implement advanced filters UI
5. Add navigation from search results to document viewer

**UI Specifications**:
- Search interface design (see Section 7.1)
- Result display layout (see Section 7.2)
- Document highlighting (see Section 7.3)

### For QA Team:
1. Create test plan based on testing strategy (Section 9)
2. Implement unit tests for search logic
3. Create integration tests for API endpoints
4. Design user acceptance test scenarios
5. Performance testing (latency, throughput)

**Test Coverage Goals**:
- Unit tests: >80% coverage
- Integration tests: All API endpoints
- Performance: <500ms p95 latency
- E2E: All user scenarios

---

## 12. Success Metrics

### Quantitative Metrics

**Performance**:
- ✅ Search latency p50 < 200ms
- ✅ Search latency p95 < 500ms
- ✅ Search latency p99 < 1000ms
- ✅ Query throughput > 100 qps

**Accuracy**:
- ✅ Precision@10 > 0.8 (80% of top 10 results are relevant)
- ✅ Recall@10 > 0.6 (60% of relevant docs appear in top 10)
- ✅ Mean Average Precision (MAP) > 0.7
- ✅ Zero-result rate < 10%

**Adoption**:
- ✅ Search usage > 50% of users
- ✅ Average searches per user per session > 2
- ✅ Click-through rate > 30%
- ✅ Bounce rate < 40%

### Qualitative Metrics

**User Satisfaction**:
- Users find relevant results quickly
- Search feels fast and responsive
- Results are easy to understand
- Navigation from search to document is seamless

**System Health**:
- No search-related outages or errors
- Database queries optimized and performant
- Qdrant cluster stable and healthy
- Cache hit rate > 40%

---

## 13. Summary & Conclusion

### Current State ✅
- PostgreSQL with trigram indexes ready
- Qdrant operational with vector search capabilities
- Basic search API structure in place (Python)
- Frontend SearchView component created (stub)

### Gaps ❌
- No tsvector full-text search implementation
- No integrated hybrid search
- No Qdrant integration in search flow
- No frontend-backend connection
- No result highlighting
- No search analytics

### Recommended Approach 🎯
1. **Implement two-tier hybrid search**: Combine PostgreSQL full-text (fast keyword) with Qdrant semantic (contextual)
2. **Use Reciprocal Rank Fusion** for result merging
3. **Add comprehensive filtering** (content type, date, status, tags)
4. **Implement search analytics** for continuous improvement
5. **Optimize for performance** (<500ms p95 latency)

### Estimated Effort 📊
- **Phase 1 (Foundation)**: 2 weeks
- **Phase 2 (Semantic Integration)**: 2 weeks
- **Phase 3 (Advanced Features)**: 2 weeks
- **Phase 4 (Optimization)**: 2 weeks
- **Total**: 8 weeks for full implementation

### Risk Assessment ⚠️
**Low Risk**:
- Database schema changes (well-tested patterns)
- API implementation (standard REST patterns)
- UI components (existing design system)

**Medium Risk**:
- Qdrant integration (new technology for team)
- Ranking algorithm tuning (requires experimentation)
- Performance at scale (requires load testing)

**Mitigation**:
- Start with simple implementations
- Iterate based on user feedback
- Comprehensive testing at each phase
- Performance monitoring from day 1

---

## 14. References & Resources

### PostgreSQL Full-Text Search
- [PostgreSQL Full-Text Search Documentation](https://www.postgresql.org/docs/current/textsearch.html)
- [Using PostgreSQL Full-Text Search Effectively](https://www.postgresql.org/docs/current/textsearch-intro.html)
- [PostgreSQL Trigram Indexes](https://www.postgresql.org/docs/current/pgtrgm.html)

### Qdrant Vector Database
- [Qdrant Documentation](https://qdrant.tech/documentation/)
- [Qdrant Node.js Client](https://github.com/qdrant/qdrant-js)
- [Vector Search Best Practices](https://qdrant.tech/documentation/guides/search/)

### Hybrid Search
- [Reciprocal Rank Fusion Paper](https://plg.uwaterloo.ca/~gvcormac/cormacksigir09-rrf.pdf)
- [Hybrid Search Patterns](https://www.elastic.co/blog/improving-search-relevance-with-hybrid-search)
- [Combining Full-Text and Vector Search](https://www.pinecone.io/learn/hybrid-search-intro/)

### Search UI/UX
- [Search Interface Best Practices](https://www.nngroup.com/articles/search-interface/)
- [Designing Search Results](https://www.smashingmagazine.com/2022/08/designing-better-search-experiences/)
- [Search Highlighting Patterns](https://ui-patterns.com/patterns/highlighting)

---

**Research completed**: 2025-09-30
**Next action**: Store findings in memory and notify coordination team

---
