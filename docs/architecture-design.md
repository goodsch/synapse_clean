# Synapse System Architecture Design

## System Overview

Synapse is a next-generation knowledge management and reading system built on the proven patterns from the Second Brain legacy codebases. It consists of two primary components:

- **Cortex Engine**: Backend ingestion and processing system
- **NeuroGarden UI**: Frontend reader and knowledge explorer

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    SYNAPSE ECOSYSTEM                        │
├─────────────────────────────────────────────────────────────┤
│  NeuroGarden UI (Frontend)                                  │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐           │
│  │   Reader    │ │  Explorer   │ │  Annotator  │           │
│  │   - Readest │ │  - Graph    │ │  - AI Chat  │           │
│  │   - Themes  │ │  - Search   │ │  - Notes    │           │
│  │   - Sync    │ │  - Filter   │ │  - Drawing  │           │
│  └─────────────┘ └─────────────┘ └─────────────┘           │
├─────────────────────────────────────────────────────────────┤
│  API Gateway & Real-time Layer                             │
│  ┌─────────────────────────────────────────────────────────┐ │
│  │  GraphQL + REST + WebSocket + SSE                      │ │
│  └─────────────────────────────────────────────────────────┘ │
├─────────────────────────────────────────────────────────────┤
│  Cortex Engine (Backend)                                   │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐           │
│  │ Ingestion   │ │ Processing  │ │ Knowledge   │           │
│  │ - Calibre   │ │ - Chunking  │ │ - Neo4j     │           │
│  │ - Karakeep  │ │ - Taxonomy  │ │ - Qdrant    │           │
│  │ - YouTube   │ │ - AI Analysis│ │ - Search    │           │
│  └─────────────┘ └─────────────┘ └─────────────┘           │
├─────────────────────────────────────────────────────────────┤
│  Infrastructure & Integration Layer                        │
│  ┌─────────────────────────────────────────────────────────┐ │
│  │  Redis • PostgreSQL • Claude-Flow • External APIs     │ │
│  └─────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

## Cortex Engine Architecture

### Core Components

#### 1. Ingestion System
```
cortex/ingestion/
├── core/
│   ├── base_ingester.py          # Abstract ingester interface
│   ├── pipeline_manager.py       # Orchestration and routing
│   ├── validation_engine.py      # Content validation
│   └── metadata_extractor.py     # Universal metadata extraction
├── ingesters/
│   ├── calibre_ingester.py       # Calibre/ebook integration
│   ├── karakeep_ingester.py      # Karakeep bookmark processing
│   ├── youtube_ingester.py       # YouTube/podcast transcription
│   ├── epub_ingester.py          # Direct EPUB processing
│   ├── pdf_ingester.py           # Advanced PDF processing
│   ├── web_ingester.py           # Web content extraction
│   └── logseq_ingester.py        # LogSeq integration
└── adapters/
    ├── calibre_adapter.py        # Calibre API wrapper
    ├── whisper_adapter.py        # Audio transcription
    └── firecrawl_adapter.py      # Web scraping adapter
```

**Key Features:**
- **Polymorphic Design**: Easy addition of new content types
- **Calibre Integration**: Full library management and conversion
- **Audio Processing**: YouTube/podcast transcription via Whisper
- **Rich Metadata**: Comprehensive content analysis and tagging
- **Validation Pipeline**: Content quality assessment and filtering

#### 2. Processing Engine
```
cortex/processing/
├── chunking/
│   ├── semantic_chunker.py       # AI-driven text segmentation
│   ├── structure_detector.py     # Document structure analysis
│   └── boundary_optimizer.py     # Chunk boundary refinement
├── taxonomy/
│   ├── classifier.py             # 15-layer content classification
│   ├── concept_extractor.py      # Entity and concept detection
│   ├── relationship_mapper.py    # Knowledge relationship discovery
│   └── quality_scorer.py         # Content quality assessment
├── ai/
│   ├── cognee_processor.py       # Neural knowledge processing
│   ├── embedding_generator.py    # Vector embeddings
│   ├── summary_generator.py      # AI-powered summarization
│   └── qa_generator.py           # Question-answer generation
└── pipeline/
    ├── stage_manager.py          # Processing stage coordination
    ├── parallel_processor.py     # Concurrent processing
    └── performance_monitor.py    # Real-time metrics
```

**Processing Capabilities:**
- **15-Layer Taxonomy**: Comprehensive content categorization
- **Semantic Chunking**: Intelligent boundary detection (85% coherence)
- **Parallel Processing**: 1000+ tokens/second throughput
- **AI Integration**: Cognee neural processing + custom models
- **Real-time Monitoring**: Performance metrics and optimization

#### 3. Knowledge Graph Engine
```
cortex/knowledge/
├── graph/
│   ├── neo4j_manager.py          # Graph database operations
│   ├── relationship_builder.py   # Automatic link discovery
│   ├── graph_optimizer.py        # Performance optimization
│   └── query_engine.py           # Advanced graph queries
├── search/
│   ├── vector_search.py          # Qdrant vector operations
│   ├── semantic_search.py        # AI-powered search
│   ├── faceted_search.py         # Multi-dimensional filtering
│   └── search_optimizer.py       # Query optimization
├── synthesis/
│   ├── concept_synthesizer.py    # Knowledge synthesis
│   ├── insight_generator.py      # AI-driven insights
│   └── connection_finder.py      # Relationship discovery
└── export/
    ├── epub_generator.py         # Enhanced EPUB creation
    ├── overlay_generator.py      # Annotation overlays
    └── graph_exporter.py         # Knowledge graph export
```

**Knowledge Features:**
- **Graph-First Design**: Neo4j for complex relationships
- **Vector Search**: Qdrant for semantic similarity
- **AI Synthesis**: Automated insight generation
- **EPUB Overlays**: Enhanced reading with annotations
- **Export Capabilities**: Multiple output formats

### API Design

#### RESTful Endpoints
```python
# Content Ingestion
POST   /api/v1/ingest/calibre     # Calibre library sync
POST   /api/v1/ingest/karakeep    # Bookmark processing
POST   /api/v1/ingest/youtube     # Audio/video transcription
POST   /api/v1/ingest/file        # Direct file upload

# Knowledge Operations
GET    /api/v1/knowledge/search   # Multi-modal search
GET    /api/v1/knowledge/graph    # Graph data
POST   /api/v1/knowledge/synthesize # AI synthesis
GET    /api/v1/knowledge/insights # Generated insights

# Processing Status
GET    /api/v1/processing/status  # Pipeline status
GET    /api/v1/processing/metrics # Performance metrics
POST   /api/v1/processing/retry   # Retry failed jobs

# Export Operations
POST   /api/v1/export/epub        # Generate enhanced EPUB
POST   /api/v1/export/overlay     # Create annotation overlay
GET    /api/v1/export/graph       # Export knowledge graph
```

#### GraphQL Schema
```graphql
type Document {
  id: ID!
  title: String!
  author: String
  content: [Chunk!]!
  metadata: DocumentMetadata!
  concepts: [Concept!]!
  relationships: [Relationship!]!
}

type Chunk {
  id: ID!
  content: String!
  semanticScore: Float!
  concepts: [Concept!]!
  annotations: [Annotation!]!
}

type Concept {
  id: ID!
  name: String!
  type: ConceptType!
  confidence: Float!
  relatedConcepts: [Concept!]!
}

type Query {
  searchDocuments(query: String!, filters: SearchFilters): [Document!]!
  getKnowledgeGraph(concepts: [String!]): GraphData!
  getInsights(documentId: ID!): [Insight!]!
}

type Mutation {
  ingestDocument(input: IngestInput!): IngestionResult!
  addAnnotation(input: AnnotationInput!): Annotation!
  synthesizeKnowledge(concepts: [String!]): SynthesisResult!
}

type Subscription {
  processingUpdates(documentId: ID!): ProcessingUpdate!
  knowledgeUpdates: KnowledgeUpdate!
}
```

#### Real-time Capabilities
```python
# WebSocket Events
{
  "type": "processing_update",
  "data": {
    "document_id": "doc_123",
    "stage": "semantic_chunking", 
    "progress": 75,
    "estimated_completion": "2024-01-15T10:30:00Z"
  }
}

{
  "type": "knowledge_update",
  "data": {
    "type": "concept_discovered",
    "concept": "Machine Learning",
    "confidence": 0.92,
    "related_documents": ["doc_123", "doc_456"]
  }
}

{
  "type": "annotation_sync",
  "data": {
    "document_id": "doc_123",
    "annotation": {
      "text": "Important insight",
      "position": {"page": 42, "offset": 1250},
      "type": "highlight"
    }
  }
}
```

## NeuroGarden UI Architecture

### Frontend Technology Stack
- **Framework**: Vue.js 3 + Composition API + TypeScript
- **Build Tool**: Vite for fast development and optimized builds
- **UI Library**: Headless UI + TailwindCSS for design system
- **State Management**: Pinia for reactive state management
- **Router**: Vue Router 4 for client-side navigation
- **Real-time**: WebSocket + Server-Sent Events integration

### Component Architecture

#### 1. Reader Interface
```
neurogarden/reader/
├── components/
│   ├── ReaderCore.vue            # Main reading interface
│   ├── ReadestRenderer.vue       # Readest integration
│   ├── ThemeSelector.vue         # Reading themes
│   ├── ProgressTracker.vue       # Reading progress
│   └── AnnotationToolbar.vue     # Annotation tools
├── composables/
│   ├── useReader.ts              # Reader state management
│   ├── useAnnotations.ts         # Annotation system
│   ├── useSync.ts                # Real-time synchronization
│   └── useHandwriting.ts         # Handwriting support
└── services/
    ├── readest-service.ts        # Readest API wrapper
    ├── annotation-service.ts     # Annotation persistence
    └── sync-service.ts           # LogSeq synchronization
```

**Reader Features:**
- **Readest Integration**: Advanced EPUB rendering
- **Multi-theme Support**: Light, sepia, dark themes
- **Touch/Mouse Support**: Cross-platform interaction
- **Real-time Sync**: Live LogSeq synchronization
- **Handwriting Support**: Digital ink annotations
- **Offline Capability**: Service worker caching

#### 2. Knowledge Explorer
```
neurogarden/explorer/
├── components/
│   ├── GraphVisualization.vue    # Interactive knowledge graph
│   ├── ConceptBrowser.vue        # Hierarchical concept navigation
│   ├── SearchInterface.vue       # Advanced search UI
│   ├── FilterPanel.vue           # Multi-dimensional filtering
│   └── InsightCards.vue          # AI-generated insights
├── composables/
│   ├── useGraph.ts               # Graph state and operations
│   ├── useSearch.ts              # Search functionality
│   ├── useFilters.ts             # Filter management
│   └── useInsights.ts            # Insight generation
└── services/
    ├── graph-service.ts          # Graph data operations
    ├── search-service.ts         # Search API integration
    └── insight-service.ts        # AI insight generation
```

**Explorer Features:**
- **Interactive Graph**: D3.js-powered knowledge visualization
- **Faceted Search**: Multi-dimensional content filtering
- **AI Insights**: Generated connections and patterns
- **Concept Navigation**: Hierarchical knowledge browsing
- **Export Tools**: Multiple format export options

#### 3. AI Assistant
```
neurogarden/assistant/
├── components/
│   ├── ChatInterface.vue         # Conversational AI
│   ├── QuestionSuggestions.vue   # Smart question prompts
│   ├── ContextualHelp.vue        # Context-aware assistance
│   └── KnowledgeCards.vue        # Related knowledge display
├── composables/
│   ├── useChat.ts                # Chat state management
│   ├── useContext.ts             # Reading context
│   └── useKnowledge.ts           # Knowledge integration
└── services/
    ├── ai-service.ts             # AI API integration
    ├── context-service.ts        # Context management
    └── knowledge-service.ts      # Knowledge retrieval
```

**AI Features:**
- **Contextual Chat**: Reading-aware AI conversations
- **Smart Suggestions**: AI-generated questions and topics
- **Knowledge Integration**: Seamless access to processed content
- **Multi-modal Input**: Text, voice, and handwriting support

### State Management Architecture

#### Pinia Store Structure
```typescript
// Reader Store
export const useReaderStore = defineStore('reader', () => {
  const currentDocument = ref<Document | null>(null)
  const readingPosition = ref<ReadingPosition>({ page: 1, offset: 0 })
  const annotations = ref<Annotation[]>([])
  const theme = ref<ReaderTheme>('light')
  
  const openDocument = async (documentId: string) => { /* ... */ }
  const addAnnotation = async (annotation: AnnotationInput) => { /* ... */ }
  const syncWithLogseq = async () => { /* ... */ }
  
  return {
    currentDocument,
    readingPosition,
    annotations,
    theme,
    openDocument,
    addAnnotation,
    syncWithLogseq
  }
})

// Knowledge Store
export const useKnowledgeStore = defineStore('knowledge', () => {
  const graph = ref<GraphData | null>(null)
  const searchResults = ref<SearchResult[]>([])
  const insights = ref<Insight[]>([])
  const activeFilters = ref<SearchFilters>({})
  
  const searchKnowledge = async (query: string) => { /* ... */ }
  const loadGraph = async (concepts: string[]) => { /* ... */ }
  const generateInsights = async () => { /* ... */ }
  
  return {
    graph,
    searchResults,
    insights,
    activeFilters,
    searchKnowledge,
    loadGraph,
    generateInsights
  }
})
```

### Real-time Integration

#### WebSocket Management
```typescript
// Real-time service
export class RealtimeService {
  private ws: WebSocket | null = null
  private eventBus = mitt<RealtimeEvents>()
  
  connect() {
    this.ws = new WebSocket(WEBSOCKET_URL)
    this.ws.onmessage = (event) => {
      const data = JSON.parse(event.data)
      this.eventBus.emit(data.type, data.payload)
    }
  }
  
  subscribe<T>(event: string, handler: (data: T) => void) {
    this.eventBus.on(event, handler)
  }
  
  sendEvent(type: string, payload: any) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type, payload }))
    }
  }
}

// Usage in components
export function useRealtime() {
  const realtimeService = inject<RealtimeService>('realtime')!
  
  const subscribeToProcessing = (documentId: string, callback: (update: ProcessingUpdate) => void) => {
    realtimeService.subscribe('processing_update', (data: ProcessingUpdate) => {
      if (data.document_id === documentId) {
        callback(data)
      }
    })
  }
  
  return {
    subscribeToProcessing,
    subscribeToAnnotations: /* ... */,
    subscribeToKnowledgeUpdates: /* ... */
  }
}
```

## Database Schema Design

### Neo4j Graph Schema
```cypher
// Document nodes
CREATE CONSTRAINT document_id FOR (d:Document) REQUIRE d.id IS UNIQUE;
CREATE INDEX document_title FOR (d:Document) ON (d.title);

// Concept nodes  
CREATE CONSTRAINT concept_name FOR (c:Concept) REQUIRE c.name IS UNIQUE;
CREATE INDEX concept_type FOR (c:Concept) ON (c.type);

// Relationships
(:Document)-[:CONTAINS]->(:Chunk)
(:Chunk)-[:MENTIONS]->(:Concept)
(:Concept)-[:RELATED_TO]->(:Concept)
(:Document)-[:AUTHORED_BY]->(:Author)
(:Document)-[:BELONGS_TO]->(:Category)
(:User)-[:ANNOTATED]->(:Chunk)
(:User)-[:HIGHLIGHTED]->(:Chunk)
```

### PostgreSQL Schema
```sql
-- Documents metadata
CREATE TABLE documents (
    id UUID PRIMARY KEY,
    title TEXT NOT NULL,
    author TEXT,
    source_type VARCHAR(50) NOT NULL,
    source_metadata JSONB,
    processing_status VARCHAR(20) DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Processing jobs
CREATE TABLE processing_jobs (
    id UUID PRIMARY KEY,
    document_id UUID REFERENCES documents(id),
    stage VARCHAR(50) NOT NULL,
    status VARCHAR(20) DEFAULT 'pending',
    progress INTEGER DEFAULT 0,
    error_message TEXT,
    started_at TIMESTAMP,
    completed_at TIMESTAMP
);

-- User annotations
CREATE TABLE annotations (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL,
    document_id UUID REFERENCES documents(id),
    chunk_id UUID,
    annotation_type VARCHAR(20) NOT NULL,
    content TEXT,
    position JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Search cache
CREATE TABLE search_cache (
    query_hash VARCHAR(64) PRIMARY KEY,
    query_text TEXT NOT NULL,
    results JSONB NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NOT NULL
);
```

## Integration Points

### LogSeq Integration
```typescript
// Bidirectional sync with LogSeq
interface LogSeqSync {
  exportAnnotations(documentId: string): Promise<LogSeqBlock[]>
  importFromLogSeq(pageId: string): Promise<void>
  subscribeToUpdates(callback: (update: LogSeqUpdate) => void): void
  createBacklinks(concepts: string[]): Promise<void>
}

// Real-time synchronization
export function useLogSeqSync() {
  const sync = async (annotation: Annotation) => {
    // Create LogSeq block
    const block = {
      content: annotation.content,
      properties: {
        'source-document': annotation.documentId,
        'source-page': annotation.position.page,
        'created-by': 'synapse-reader'
      }
    }
    
    await logseqAPI.createBlock(block)
    
    // Update knowledge graph
    await knowledgeAPI.linkAnnotation(annotation.id, block.id)
  }
  
  return { sync }
}
```

### Calibre Integration  
```python
# Calibre library management
class CalibreIntegration:
    def __init__(self, library_path: str):
        self.library_path = library_path
        self.db = LibraryDatabase(library_path)
    
    async def sync_library(self) -> List[BookMetadata]:
        """Sync entire Calibre library"""
        books = self.db.all_book_ids()
        for book_id in books:
            metadata = self.db.get_metadata(book_id)
            formats = self.db.formats(book_id)
            
            # Process each format
            for format_type in formats:
                if format_type.upper() == 'EPUB':
                    file_path = self.db.format_abspath(book_id, format_type)
                    await self.ingest_book(file_path, metadata)
    
    async def ingest_book(self, file_path: str, metadata: BookMetadata):
        """Process individual book through ingestion pipeline"""
        source = Source(
            type=SourceType.EBOOK,
            file_path=file_path,
            metadata=metadata.to_dict()
        )
        
        # Send to processing pipeline
        await ingestion_manager.process_source(source)
```

## Deployment Architecture

### Container Strategy
```dockerfile
# Cortex Engine Dockerfile
FROM python:3.11-slim

WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt

COPY src/ ./src/
COPY config/ ./config/

CMD ["uvicorn", "src.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

```dockerfile
# NeuroGarden UI Dockerfile  
FROM node:18-alpine AS builder

WORKDIR /app
COPY package*.json .
RUN npm ci

COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/nginx.conf
```

### Docker Compose Setup
```yaml
version: '3.8'

services:
  cortex:
    build: ./cortex
    ports:
      - "8000:8000"
    environment:
      - DATABASE_URL=postgresql://user:pass@postgres:5432/synapse
      - NEO4J_URI=bolt://neo4j:7687
      - REDIS_URL=redis://redis:6379
    depends_on:
      - postgres
      - neo4j
      - redis
      - qdrant
  
  neurogarden:
    build: ./neurogarden
    ports:
      - "3000:80"
    environment:
      - VITE_API_URL=http://localhost:8000
      - VITE_WS_URL=ws://localhost:8000/ws
  
  postgres:
    image: postgres:15
    environment:
      - POSTGRES_DB=synapse
      - POSTGRES_USER=user
      - POSTGRES_PASSWORD=pass
    volumes:
      - postgres_data:/var/lib/postgresql/data
  
  neo4j:
    image: neo4j:5.0
    environment:
      - NEO4J_AUTH=neo4j/password
      - NEO4J_PLUGINS=["apoc"]
    volumes:
      - neo4j_data:/data
  
  redis:
    image: redis:7-alpine
    volumes:
      - redis_data:/data
  
  qdrant:
    image: qdrant/qdrant:latest
    ports:
      - "6333:6333"
    volumes:
      - qdrant_data:/qdrant/storage

volumes:
  postgres_data:
  neo4j_data:
  redis_data:
  qdrant_data:
```

## Development Phases

### Phase 1: Foundation (Weeks 1-4)
- **Core Infrastructure**: API gateway, database setup, basic ingestion
- **Reader Prototype**: Readest integration, basic themes
- **Calibre Integration**: Library sync, EPUB processing
- **Basic Knowledge Graph**: Neo4j setup, simple relationships

### Phase 2: Processing (Weeks 5-8)
- **Semantic Chunking**: AI-driven text segmentation
- **Taxonomy System**: 15-layer content classification
- **Cognee Integration**: Neural processing pipeline
- **Search Foundation**: Vector search, basic faceting

### Phase 3: Intelligence (Weeks 9-12)
- **AI Assistant**: Contextual chat, question generation
- **Knowledge Synthesis**: Automated insight generation
- **Advanced Search**: Multi-modal, semantic search
- **Real-time Features**: WebSocket integration, live sync

### Phase 4: Integration (Weeks 13-16)
- **LogSeq Sync**: Bidirectional synchronization
- **YouTube Processing**: Audio transcription, concept extraction
- **Karakeep Integration**: Bookmark processing, web content
- **Export System**: Enhanced EPUB, overlay generation

### Phase 5: Enhancement (Weeks 17-20)
- **Mobile Optimization**: PWA features, touch interactions
- **Performance Tuning**: Caching, optimization, monitoring
- **Advanced UI**: Handwriting support, gesture recognition
- **Plugin System**: Extensible architecture

## Success Metrics

### Performance Targets
- **Processing Speed**: 1000+ tokens/second
- **Response Time**: <200ms for API calls
- **Search Latency**: <100ms for knowledge queries
- **Real-time Lag**: <50ms for sync operations

### Quality Metrics
- **Chunking Accuracy**: 85% semantic coherence
- **Concept Extraction**: 90% precision, 80% recall
- **Search Relevance**: 85% user satisfaction
- **Sync Reliability**: 99.9% consistency

### User Experience
- **Loading Time**: <2s for document opening
- **Annotation Sync**: Real-time (<1s)
- **Search Results**: <1s response time
- **Mobile Performance**: 60fps scrolling, smooth interactions

This architecture provides a solid foundation for building a next-generation knowledge management system that combines the proven patterns from the legacy codebases with modern, scalable, and user-centric design principles.