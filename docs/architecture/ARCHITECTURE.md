# Synapse - Consolidated Architecture Documentation

**Version:** 1.0
**Last Updated:** 2025-10-02
**Status:** Production Architecture

---

## Table of Contents

1. [System Overview](#system-overview)
2. [15-Layer Neural Processing Pipeline](#15-layer-neural-processing-pipeline)
3. [Multi-Database Architecture](#multi-database-architecture)
4. [Component Architecture](#component-architecture)
5. [Integration Patterns](#integration-patterns)
6. [Deployment Architecture](#deployment-architecture)
7. [Performance & Scaling](#performance--scaling)

---

## System Overview

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Synapse System                           │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────┐              ┌──────────────────┐           │
│  │  NeuroGarden │◄────REST────►│      Cortex      │           │
│  │  (Frontend)  │   WebSocket  │   (Processing)   │           │
│  │              │              │                  │           │
│  │ - Readest UI │              │ - Neural Engine  │           │
│  │ - Logseq     │              │ - 15 Layers      │           │
│  │ - Explorer   │              │ - API Server     │           │
│  └──────────────┘              └────────┬─────────┘           │
│                                          │                      │
│                         ┌────────────────┴────────────────┐    │
│                         │      Storage Layer               │    │
│                         ├──────────────────────────────────┤    │
│                         │ PostgreSQL  Neo4j  Qdrant  Redis │    │
│                         └──────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────┘
```

### Core Design Principles

1. **Biological Inspiration** - Memory decay and strengthening like the human brain
2. **Multi-Database Strategy** - Right tool for each data type
3. **Layered Processing** - 15 stages from ingestion to consolidation
4. **Async-First** - Non-blocking I/O throughout the stack
5. **Type Safety** - TypeScript frontend, type hints in Python backend
6. **Test-Driven** - 80%+ coverage target across all components

---

## 15-Layer Neural Processing Pipeline

### Layer Groups & Responsibilities

#### **Layers 1-5: Basic Processing** (PostgreSQL + Qdrant)

**Layer 1: Ingestion**
- Document intake and format detection
- SHA-256 content hashing for deduplication
- Priority calculation (1-10 scale based on content)
- Source metadata extraction

**Layer 2: Extraction**
- Text normalization and cleanup
- Semantic boundary-based chunking (512 tokens, 64 overlap)
- Paragraph-aware splitting for coherence
- Chunk ID generation (MD5 hashing)

**Layer 3: Processing**
- Parallel NLP processing across chunks
- Entity extraction (pattern-based)
- Concept extraction from sentences
- Embedding generation (vector representations)

**Layer 4: Storage**
- Document storage in PostgreSQL with metadata
- Chunk storage with parent references
- Concept storage for knowledge graph
- Batch embedding storage in Qdrant
- Status tracking (pending → processing → complete/failed)

**Layer 5: Retrieval**
- In-memory search index creation
- Multi-algorithm support (cosine, BM25, hybrid, neural)
- Processing result caching
- Search capability verification

#### **Layers 6-10: Advanced Cognification** (Cognee + Neo4j)

**Layer 6: Conceptualization**
- Domain concept identification
- Concept taxonomy building
- Confidence scoring

**Layer 7: Categorization**
- Logical grouping of concepts
- Category hierarchy creation
- Cross-domain categorization

**Layer 8: Thematization**
- Overarching theme identification
- Theme relationship mapping
- Thematic coherence analysis

**Layer 9: Topicalization**
- Specific topic extraction
- Topic clustering
- Topic evolution tracking

**Layer 10: Entityization**
- Named entity recognition
- Entity disambiguation
- Entity property extraction

#### **Layers 11-15: Deep Understanding** (Cognee + Neural Pathways)

**Layer 11: Relationalization**
- 11 relationship types with biological decay
- Relationship confidence scoring
- Temporal relationship tracking
- Hierarchical relationship mapping

**Layer 12: Contextualization**
- Context window building
- Multi-document context linking
- Temporal context preservation

**Layer 13: Synthesization**
- Cross-document knowledge synthesis
- Contradiction detection and resolution
- Knowledge gap identification

**Layer 14: Reasoning**
- Logical inference chains
- Analogical reasoning
- Causal relationship extraction

**Layer 15: Consolidation**
- Memory consolidation (like sleep)
- Pathway strength normalization
- Long-term memory formation
- Pruning of weak connections

### Layer Data Flow

```
Document Input
     ↓
[L1: Ingest] → content_hash, priority, metadata
     ↓
[L2: Extract] → normalized_text, chunks[]
     ↓
[L3: Process] → entities[], concepts[], embeddings[]
     ↓
[L4: Store] → document_id, chunk_ids[], concept_ids[]
     ↓
[L5: Retrieve] → search_indices, ranking_algorithms
     ↓
[L6: Conceptualize] → domain_concepts[]
     ↓
[L7: Categorize] → categories[], taxonomy
     ↓
[L8: Thematize] → themes[], theme_relationships[]
     ↓
[L9: Topicalize] → topics[], topic_clusters[]
     ↓
[L10: Entityize] → named_entities[], entity_properties[]
     ↓
[L11: Relationalize] → relationships[], decay_rates[]
     ↓
[L12: Contextualize] → context_windows[], temporal_links[]
     ↓
[L13: Synthesize] → synthesized_knowledge[], contradictions[]
     ↓
[L14: Reason] → inference_chains[], causal_relationships[]
     ↓
[L15: Consolidate] → long_term_memory[], pruned_pathways[]
```

---

## Multi-Database Architecture

### Database Selection Rationale

| Database | Purpose | Data Type | Why This Database |
|----------|---------|-----------|-------------------|
| **PostgreSQL** | Structured data | Documents, chunks, metadata | ACID compliance, JSON support, full-text search |
| **Neo4j** | Knowledge graph | Entities, relationships | Native graph queries, relationship traversal, Cypher |
| **Qdrant** | Vector search | Embeddings | Fast cosine similarity, HNSW indexing, metadata filtering |
| **Redis** | Caching | Session state, hot data | Sub-millisecond latency, pub/sub, expiration |

### PostgreSQL Schema

**Core Tables:**
```sql
-- Documents table (core content)
CREATE TABLE documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(500),
  content TEXT,
  content_hash VARCHAR(64) UNIQUE,  -- SHA-256 for deduplication
  content_type VARCHAR(100),
  status VARCHAR(50),  -- pending, processing, complete, failed
  metadata JSONB,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Chunks table (semantic segments)
CREATE TABLE chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID REFERENCES documents(id) ON DELETE CASCADE,
  content TEXT,
  chunk_index INTEGER,
  size INTEGER,
  metadata JSONB,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Concepts table (extracted ideas)
CREATE TABLE concepts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID REFERENCES documents(id) ON DELETE CASCADE,
  name VARCHAR(500),
  type VARCHAR(100),
  content TEXT,
  taxonomy_path TEXT[],  -- Array: [topic, theme, category, concept]
  attributes JSONB,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Neural pathways table (connections with decay)
CREATE TABLE neural.pathways (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pathway_type VARCHAR(50),  -- semantic, temporal, usage, confidence
  from_entity_id UUID,
  to_entity_id UUID,
  strength FLOAT,
  decay_rate FLOAT,
  last_activation TIMESTAMP,
  activation_count INTEGER DEFAULT 0,
  properties JSONB,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Pathway activation history
CREATE TABLE neural.pathway_activations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pathway_id UUID REFERENCES neural.pathways(id) ON DELETE CASCADE,
  activated_at TIMESTAMP DEFAULT NOW(),
  activation_source VARCHAR(100),
  strength_before FLOAT,
  strength_after FLOAT
);
```

**Indexes:**
```sql
-- Performance indexes
CREATE INDEX idx_documents_hash ON documents(content_hash);
CREATE INDEX idx_documents_status ON documents(status);
CREATE INDEX idx_chunks_document ON chunks(document_id, chunk_index);
CREATE INDEX idx_concepts_document ON concepts(document_id);
CREATE INDEX idx_pathways_entities ON neural.pathways(from_entity_id, to_entity_id);
CREATE INDEX idx_pathways_strength ON neural.pathways(strength) WHERE strength >= 0.1;
CREATE INDEX idx_pathway_activations ON neural.pathway_activations(pathway_id, activated_at DESC);
```

### Neo4j Knowledge Graph

**Node Labels:**
- `Entity` - Named entities (person, organization, location, etc.)
- `Concept` - Abstract concepts
- `Topic` - Specific topics
- `Theme` - Overarching themes
- `Category` - Logical categories
- `Document` - Document nodes for linking

**Relationship Types (11 Types with Decay):**

```cypher
// Hierarchical relationships (slow decay: 0.005)
(:Concept)-[:KIND_OF]->(:Concept)
(:Concept)-[:PART_OF]->(:Concept)

// Sequential relationships (medium decay: 0.01)
(:Event)-[:PRECEDES]->(:Event)
(:Concept)-[:DEPENDS_ON]->(:Concept)

// Evidential relationships (medium decay: 0.01)
(:Concept)-[:SUPPORTS]->(:Concept)
(:Concept)-[:CONTRADICTS]->(:Concept)

// Analogical relationships (fast decay: 0.02)
(:Concept)-[:ANALOG_TO]->(:Concept)
(:Concept)-[:EXEMPLIFIES]->(:Concept)

// Implementation relationships (slow decay: 0.005)
(:Concept)-[:IMPLEMENTED_BY]->(:Code)
(:Concept)-[:MAPS_TO]->(:Concept)

// Statistical relationships (very fast decay: 0.03)
(:Concept)-[:CO_OCCURS_WITH]->(:Concept)
```

**Relationship Properties:**
```cypher
{
  weight: FLOAT,              // Relationship strength (0-1)
  confidence: FLOAT,          // Confidence score (0-1)
  decay_rate: FLOAT,          // Biological decay rate
  last_accessed: TIMESTAMP,   // Last activation time
  access_count: INTEGER,      // Number of accesses
  created_at: TIMESTAMP,      // Creation timestamp
  metadata: MAP               // Additional properties
}
```

### Qdrant Vector Database

**Collection Configuration:**
```python
{
  "collection_name": "synapse_embeddings",
  "vector_size": 384,  # Configurable based on embedding model
  "distance": "Cosine",  # Cosine similarity metric
  "hnsw_config": {
    "m": 16,  # Number of connections per layer
    "ef_construct": 100  # Size of dynamic candidate list
  }
}
```

**Vector Metadata:**
```python
{
  "document_id": UUID,
  "chunk_id": UUID,
  "content_type": str,
  "chunk_index": int,
  "created_at": timestamp
}
```

**Search Capabilities:**
- Cosine similarity search
- Metadata filtering
- Batch embedding storage
- Hybrid search (vector + filter)

### Redis Caching Strategy

**Cache Keys:**
```
documents:{document_id}:content       # TTL: 5 minutes
documents:{document_id}:pathways      # TTL: 2 minutes
documents:{document_id}:relationships # TTL: 3 minutes
sessions:{session_id}:state          # TTL: 30 minutes
processing:{document_id}:status      # TTL: 1 hour
```

**Pub/Sub Channels:**
```
processing:updates    # Real-time processing status
pathways:activations  # Pathway activation events
knowledge:updates     # Knowledge graph changes
```

---

## Component Architecture

### Backend Components

#### **Neural Engine** (`src/neural-processor/core/neural_engine.py`)

**Responsibilities:**
- Orchestrate 15-layer processing pipeline
- Manage ProcessingContext state
- Coordinate storage adapters
- Handle errors and fallbacks

**Key Methods:**
```python
async def process_content(content: str, metadata: dict) -> ProcessingContext
async def search_content(query: str, search_type: str) -> List[SearchResult]
async def initialize_storage() -> None
```

#### **Storage Adapters**

**PostgreSQL Adapter** (`src/storage/postgresql_adapter.py`)
```python
class PostgreSQLAdapter:
    async def store_document(content, metadata) -> UUID
    async def store_chunks(chunks, document_id) -> List[UUID]
    async def store_concepts(concepts, document_id) -> List[UUID]
    async def update_neural_strength(pathway_id, delta) -> None
    async def search_documents(query, filters) -> List[Document]
```

**Qdrant Adapter** (`src/storage/qdrant_adapter.py`)
```python
class QdrantAdapter:
    async def store_chunk_embeddings_batch(embeddings, metadata) -> int
    async def search_similar(query_vector, limit, threshold) -> List[SearchResult]
    async def delete_document_embeddings(document_id) -> int
```

#### **API Layer** (`src/cortex/api/routes/`)

**Document Endpoints:**
```javascript
GET  /api/ui/documents/:id/content       // Content retrieval
GET  /api/ui/documents/:id/pathways      // Neural pathways
GET  /api/ui/documents/:id/relationships // Knowledge graph
```

**Neural Processing Endpoints:**
```python
POST /process        # Process text through engine
POST /analyze        # Deep text analysis
GET  /pathways       # List pathways
POST /pathways/query # Query specific pathway
POST /knowledge/query # Knowledge graph query
GET  /stats          # System statistics
```

### Frontend Components (NeuroGarden)

#### **Service Layer** (`src/neurogarden/src/services/api.ts`)

**NeuralAPIService:**
```typescript
class NeuralAPIService {
  // REST methods
  async healthCheck(): Promise<HealthStatus>
  async processText(text: string): Promise<ProcessResponse>
  async analyzeText(text: string): Promise<AnalysisResponse>
  async queryPathway(pathwayId: string): Promise<Pathway>
  async listPathways(filters?: PathwayFilters): Promise<Pathway[]>
  async queryKnowledge(query: string): Promise<KnowledgeResult[]>

  // WebSocket methods
  connectWebSocket(): void
  subscribeToPathway(pathwayId: string): void
  onProcessingUpdate(callback: (update: ProcessingUpdate) => void): void
}
```

#### **Vue Composables** (`src/neurogarden/src/composables/`)

**useNeuralAPI:**
```typescript
const {
  isProcessing,      // Reactive boolean
  isConnected,       // WebSocket status
  currentProgress,   // 0-100 progress
  currentStatus,     // Status message
  lastError,         // Error string
  processedResults,  // Last results
  processText,       // Process function
  analyzeText,       // Analyze function
  connectWS,         // Connect WebSocket
  disconnectWS       // Disconnect WebSocket
} = useNeuralAPI({ autoConnect: true })
```

#### **UI Components** (`src/neurogarden/src/components/`)

**Core Components:**
- `ProcessingStatus.vue` - Processing state display
- `NeuralPipelineVisualizer.vue` - 15-stage pipeline visualization
- `KnowledgeGraphExplorer.vue` - Interactive graph exploration
- `MemoryDecayVisualizer.vue` - Neural pathway decay simulation
- `DocumentProcessingDashboard.vue` - Status tracking

---

## Integration Patterns

### REST API Communication

```typescript
// Frontend to Backend
const response = await apiService.processText(documentText)

// Backend Processing
1. Validate input
2. Create ProcessingContext
3. Execute layers 1-15 sequentially
4. Store results in databases
5. Return response with document_id

// Response Format
{
  "success": true,
  "data": {
    "document_id": "uuid",
    "processing_time_ms": 2450,
    "layers_completed": 15,
    "pathways_created": 127,
    "entities_extracted": 45
  }
}
```

### WebSocket Real-Time Updates

```typescript
// Frontend Subscription
apiService.connectWebSocket()
apiService.onProcessingUpdate((update) => {
  console.log(`Layer ${update.layer} - ${update.status}`)
  updateProgress(update.percentage)
})

// Backend Emission
// Layer completion
socket.emit('processing:update', {
  layer: 3,
  status: 'Processing NLP',
  percentage: 20,
  timestamp: Date.now()
})
```

### Database Integration Pattern

```python
# Parallel storage across databases
async def store_processing_results(context: ProcessingContext):
    # PostgreSQL: Structured data
    doc_id = await pg.store_document(context.content, context.metadata)
    chunk_ids = await pg.store_chunks(context.chunks, doc_id)

    # Qdrant: Vector embeddings
    await qdrant.store_embeddings_batch(context.embeddings, doc_id)

    # Neo4j: Knowledge graph
    await neo4j.create_entities(context.entities)
    await neo4j.create_relationships(context.relationships)

    # Redis: Cache hot data
    await redis.set(f"doc:{doc_id}:status", "complete", ex=300)
```

---

## Deployment Architecture

### Development Environment

```
Port 8080  - Main Node.js server (Express)
Port 8001  - Neural API server (FastAPI)
Port 5173  - NeuroGarden UI (Vite dev server)
Port 5432  - PostgreSQL database
Port 7474  - Neo4j browser interface
Port 7687  - Neo4j Bolt protocol
Port 6333  - Qdrant HTTP API
Port 6379  - Redis server
```

### Production Deployment (Docker)

```yaml
services:
  cortex-api:
    image: synapse/cortex:latest
    ports: ["8080:8080"]
    environment:
      - DATABASE_URL=postgres://...
      - NEO4J_URI=bolt://neo4j:7687
      - QDRANT_URL=http://qdrant:6333
      - REDIS_URL=redis://redis:6379
    depends_on: [postgres, neo4j, qdrant, redis]

  neural-api:
    image: synapse/neural:latest
    ports: ["8001:8001"]
    environment:
      - DATABASE_URL=postgres://...
      - QDRANT_URL=http://qdrant:6333
    depends_on: [postgres, qdrant]

  neurogarden-ui:
    image: synapse/neurogarden:latest
    ports: ["80:80"]
    environment:
      - VITE_NEURAL_API_URL=http://neural-api:8001
      - VITE_CORTEX_API_URL=http://cortex-api:8080

  postgres:
    image: postgres:15
    volumes: ["postgres-data:/var/lib/postgresql/data"]

  neo4j:
    image: neo4j:5
    volumes: ["neo4j-data:/data"]

  qdrant:
    image: qdrant/qdrant:latest
    volumes: ["qdrant-data:/qdrant/storage"]

  redis:
    image: redis:7-alpine
    volumes: ["redis-data:/data"]
```

### Health Monitoring

```bash
# Health check endpoints
GET /health                    # Overall system health
GET /health/databases          # Database connectivity
GET /health/neural-engine      # Neural processing status
GET /health/storage            # Storage adapter status

# Response format
{
  "status": "healthy",
  "timestamp": "2025-10-02T10:30:00Z",
  "services": {
    "postgresql": "healthy",
    "neo4j": "healthy",
    "qdrant": "healthy",
    "redis": "healthy",
    "neural_engine": "healthy"
  },
  "metrics": {
    "documents_processed": 1542,
    "active_pathways": 12847,
    "cache_hit_rate": 0.87
  }
}
```

---

## Performance & Scaling

### Performance Targets

| Metric | Target | Actual | Status |
|--------|--------|--------|--------|
| Document processing (10 pages) | <30s | ~25s | ✅ Met |
| API response time | <500ms | ~350ms | ✅ Met |
| Vector search (100 results) | <200ms | ~180ms | ✅ Met |
| Memory per session | <50MB | ~45MB | ✅ Met |
| Concurrent pathways | 1000+ | 1500+ | ✅ Exceeded |

### Optimization Strategies

**Connection Pooling:**
```python
# PostgreSQL
pg_pool = asyncpg.create_pool(
    min_size=5,
    max_size=20,
    max_inactive_connection_lifetime=300
)

# Qdrant
qdrant_client = QdrantClient(
    host="localhost",
    port=6333,
    timeout=30
)
```

**Parallel Processing:**
```python
# Process chunks in parallel
async def process_chunks_parallel(chunks: List[str]):
    tasks = [process_chunk(chunk) for chunk in chunks]
    results = await asyncio.gather(*tasks)
    return results
```

**Caching Strategy:**
```python
# Cache frequently accessed data
@cache(ttl=300)  # 5 minutes
async def get_document_pathways(doc_id: UUID):
    return await db.query_pathways(doc_id)
```

**Batch Operations:**
```python
# Batch embedding storage
await qdrant.store_embeddings_batch(
    embeddings,  # List of vectors
    metadata,    # List of metadata dicts
    batch_size=100
)
```

### Horizontal Scaling

**Stateless Services:**
- Neural API server (FastAPI) - Scale to N instances
- Main API server (Express) - Scale to N instances
- Load balancer: NGINX or HAProxy

**Database Scaling:**
- PostgreSQL: Read replicas for queries
- Neo4j: Causal clustering for HA
- Qdrant: Distributed collections
- Redis: Cluster mode with sharding

---

## Architecture Decision Records (ADRs)

### ADR-001: Multi-Database Architecture

**Decision:** Use specialized databases (PostgreSQL, Neo4j, Qdrant, Redis) instead of single database

**Rationale:**
- PostgreSQL: Excellent for structured data, ACID compliance, JSON support
- Neo4j: Native graph queries, relationship traversal is core feature
- Qdrant: Purpose-built for vector similarity, HNSW indexing
- Redis: Sub-millisecond caching, pub/sub for real-time

**Consequences:**
- (+) Optimal performance for each data type
- (+) Can scale each database independently
- (-) Increased operational complexity
- (-) Data consistency requires coordination

### ADR-002: 15-Layer Processing Pipeline

**Decision:** Implement comprehensive 15-layer pipeline vs simple extraction

**Rationale:**
- Proven M2 pipeline from second-brain implementation
- Separates concerns clearly (ingestion → understanding → consolidation)
- Enables progressive processing and early failures
- Provides hooks for monitoring and optimization

**Consequences:**
- (+) Clear separation of responsibilities
- (+) Easy to test individual layers
- (+) Can optimize specific layers independently
- (-) More complex than simple processing
- (-) Higher initial development time

### ADR-003: Biological Decay Mechanisms

**Decision:** Implement 4 decay types (temporal, usage, semantic, confidence) vs static relationships

**Rationale:**
- Mimics human memory behavior
- Pathways strengthen with use (Hebbian learning)
- Unused connections naturally decay
- More realistic knowledge representation

**Consequences:**
- (+) Dynamic, living knowledge graph
- (+) Automatic pruning of irrelevant connections
- (+) Reflects real-world knowledge evolution
- (-) Requires background decay calculations
- (-) More complex than static graph

---

## Conclusion

Synapse's architecture is designed for:
1. **Biological Realism** - Memory behavior like the human brain
2. **High Performance** - <30s processing, <500ms API responses
3. **Scalability** - Horizontal scaling of stateless services
4. **Maintainability** - Clear separation of concerns, 80%+ test coverage
5. **Extensibility** - Plugin-based processors, configurable layers

**Status:** Production-ready architecture supporting 15-layer neural processing with multi-database storage and comprehensive frontend integration.

---

*Consolidated Architecture Documentation*
*Project: Synapse Neural Coordination System*
*Date: 2025-10-02*
*Version: 1.0.0*
