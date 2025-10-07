# Karakeep Integration Architecture

**Date**: 2025-10-03
**Author**: System Architect (Claude)
**Status**: Design Complete - Ready for Implementation

---

## 1. SYSTEM ARCHITECTURE DIAGRAM

```
┌────────────────────────────────────────────────────────────────────────────┐
│                           EXTERNAL SYSTEMS                                  │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌─────────────────────────────────────────────────────────────────┐       │
│  │                    Karakeep API (OAuth2)                         │       │
│  │  ─────────────────────────────────────────────────────────────  │       │
│  │  • GET /bookmarks (pagination, filters)                         │       │
│  │  • GET /bookmarks/{id} (full content)                           │       │
│  │  • GET /bookmarks/search                                        │       │
│  │  • GET /tags, /lists                                            │       │
│  │  • POST /oauth/token (authorization_code, refresh_token)        │       │
│  │                                                                  │       │
│  │  Content Types:                                                 │       │
│  │    - LINK: Web pages (HTML, metadata)                          │       │
│  │    - TEXT: Plain text notes                                    │       │
│  │    - ASSET: PDFs, images (with OCR)                            │       │
│  └─────────────────────────────────────────────────────────────────┘       │
│                                    │                                         │
└────────────────────────────────────┼─────────────────────────────────────────┘
                                     │
                                     │ OAuth2 + REST API
                                     │ (aiohttp 3.9+)
                                     ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                      SYNAPSE CORTEX - API LAYER                             │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │           FastAPI Routes (api/routes/karakeep.py)                    │  │
│  │  ──────────────────────────────────────────────────────────────────  │  │
│  │  OAuth2:                                                             │  │
│  │    • GET  /api/karakeep/oauth/authorize                             │  │
│  │    • GET  /api/karakeep/oauth/callback                              │  │
│  │    • POST /api/karakeep/oauth/refresh                               │  │
│  │                                                                       │  │
│  │  Ingestion:                                                          │  │
│  │    • POST /api/karakeep/ingest/bookmark/{id}                        │  │
│  │    • POST /api/karakeep/ingest/batch                                │  │
│  │    • POST /api/karakeep/sync/incremental                            │  │
│  │    • POST /api/karakeep/sync/full                                   │  │
│  │    • GET  /api/karakeep/sync/status                                 │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                    │                                         │
└────────────────────────────────────┼─────────────────────────────────────────┘
                                     │
                                     │ Service Layer
                                     ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                    SYNAPSE CORTEX - SERVICE LAYER                           │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │        KarakeepService (services/karakeep_service.py)                │  │
│  │  ──────────────────────────────────────────────────────────────────  │  │
│  │  • Batch orchestration                                               │  │
│  │  • Sync job scheduling                                               │  │
│  │  • Error handling & retry                                            │  │
│  │  • Quality filtering                                                 │  │
│  │  • Progress tracking                                                 │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                    │                                         │
└────────────────────────────────────┼─────────────────────────────────────────┘
                                     │
                                     │ Ingestion
                                     ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                   SYNAPSE CORTEX - INGESTION LAYER                          │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │      KarakeepIngester (ingestion/sources/karakeep_ingester.py)       │  │
│  │      extends BaseIngester                                             │  │
│  │  ──────────────────────────────────────────────────────────────────  │  │
│  │  Methods:                                                             │  │
│  │    • validate_source() - Bookmark validation                         │  │
│  │    • ingest() - Full ingestion pipeline                              │  │
│  │    • sync_recent_bookmarks() - Incremental sync                      │  │
│  │    • _build_metadata() - Metadata enrichment                         │  │
│  │                                                                        │  │
│  │  Inherits from BaseIngester:                                         │  │
│  │    • validate_with_config()                                          │  │
│  │    • calculate_document_quality()                                    │  │
│  │    • enrich_metadata()                                               │  │
│  │    • create_hierarchical_chunks()                                    │  │
│  │    • ingest_with_validation()                                        │  │
│  │    • batch_ingest()                                                  │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│           │                          │                          │            │
│           ├──────────────────────────┼──────────────────────────┤            │
│           ▼                          ▼                          ▼            │
│  ┌─────────────────┐  ┌──────────────────────┐  ┌──────────────────────┐  │
│  │ KarakeepClient  │  │ OAuth2Manager        │  │ ContentProcessor     │  │
│  │ (client.py)     │  │ (auth.py)            │  │ (content_processor)  │  │
│  ├─────────────────┤  ├──────────────────────┤  ├──────────────────────┤  │
│  │• API requests   │  │• Authorization flow  │  │• LINK: HTML extract  │  │
│  │• Rate limiting  │  │• Token refresh       │  │• TEXT: Plain text    │  │
│  │• Retry logic    │  │• Redis caching       │  │• ASSET: PDF + OCR    │  │
│  │• Health checks  │  │• DB persistence      │  │• Quality scoring     │  │
│  └─────────────────┘  └──────────────────────┘  └──────────────────────┘  │
│                                                                              │
└────────────────────────────────────┬────────────────────────────────────────┘
                                     │
                                     │ Documents + Chunks
                                     ▼
┌────────────────────────────────────────────────────────────────────────────┐
│              SYNAPSE CORTEX - 15-LAYER NEURAL PIPELINE                      │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  LAYERS 1-5: Basic Processing (neural_engine.py)                           │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │ Layer 1: Ingestion      → Document intake                            │  │
│  │ Layer 2: Extraction     → Text/metadata extraction                   │  │
│  │ Layer 3: Processing     → Normalization, tokenization                │  │
│  │ Layer 4: Storage        → PostgreSQL + Qdrant                        │  │
│  │ Layer 5: Retrieval      → Semantic search                            │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                              │
│  LAYERS 6-10: Advanced Cognification (Cognee + Neo4j)                      │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │ Layer 6: Conceptualization → Domain concepts                         │  │
│  │ Layer 7: Categorization    → Logical grouping (tags)                 │  │
│  │ Layer 8: Thematization     → Overarching themes                      │  │
│  │ Layer 9: Topicalization    → Specific topics                         │  │
│  │ Layer 10: Entityization    → Named entities (URLs, authors)          │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                              │
│  LAYERS 11-15: Deep Understanding (Cognee + Pathways)                      │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │ Layer 11: Relationalization → Relationship mapping (11 types)        │  │
│  │ Layer 12: Contextualization → Context building                       │  │
│  │ Layer 13: Synthesization   → Knowledge synthesis                     │  │
│  │ Layer 14: Reasoning        → Logical reasoning                       │  │
│  │ Layer 15: Consolidation    → Memory consolidation                    │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                              │
└────────────────────────────────────┬────────────────────────────────────────┘
                                     │
                                     │ Persist
                                     ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                         DATA STORAGE LAYER                                  │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌────────────┐  ┌────────────┐  ┌────────────┐  ┌────────────┐           │
│  │PostgreSQL  │  │  Qdrant    │  │   Neo4j    │  │   Redis    │           │
│  ├────────────┤  ├────────────┤  ├────────────┤  ├────────────┤           │
│  │• Documents │  │• Chunks    │  │• Concepts  │  │• Tokens    │           │
│  │• Metadata  │  │• Vectors   │  │• Relations │  │• Cache     │           │
│  │• OAuth     │  │• Embeddings│  │• Tags      │  │• Sessions  │           │
│  │  tokens    │  │            │  │• Entities  │  │• Rate      │           │
│  │• Users     │  │            │  │            │  │  limits    │           │
│  └────────────┘  └────────────┘  └────────────┘  └────────────┘           │
│                                                                              │
└────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. MODULE DEPENDENCY GRAPH

```
┌─────────────────────────────────────────────────────────────────┐
│                      API LAYER (FastAPI)                         │
│                                                                  │
│  api/routes/karakeep.py ────────────────┐                       │
│         │                                │                       │
│         │ imports                        │ imports               │
│         ▼                                ▼                       │
│  api/models/karakeep.py          services/karakeep_service.py   │
│                                           │                      │
└───────────────────────────────────────────┼──────────────────────┘
                                            │
                                            │ uses
                                            ▼
┌─────────────────────────────────────────────────────────────────┐
│                    INGESTION LAYER                               │
│                                                                  │
│  ingestion/sources/karakeep_ingester.py                         │
│         │                                                        │
│         │ extends                                                │
│         ▼                                                        │
│  ingestion/base.py (BaseIngester)                               │
│         │                                                        │
│         │ extends                                                │
│         ▼                                                        │
│  services/ingestion.py (IngestionManager)                       │
│         │                                                        │
│         │ uses                                                   │
│         ├────────────────────────────────────────┐              │
│         │                                        │              │
│         ▼                                        ▼              │
│  core/ingestion_sources.py              models/content.py       │
│  (SourceConfig, QualityMetrics)        (Document, Chunk)       │
│                                                                  │
└───────────────────────────────────────┬─────────────────────────┘
                                        │
                                        │ depends on
                                        ▼
┌─────────────────────────────────────────────────────────────────┐
│                  KARAKEEP INTEGRATION LAYER                      │
│                                                                  │
│  integrations/karakeep/                                         │
│         │                                                        │
│         ├─── client.py (KarakeepClient)                         │
│         │         │                                              │
│         │         │ uses                                         │
│         │         ▼                                              │
│         │    models.py (KarakeepBookmark, BookmarkType)         │
│         │                                                        │
│         ├─── auth.py (OAuth2Manager)                            │
│         │         │                                              │
│         │         │ uses                                         │
│         │         ├─────────────┐                                │
│         │         ▼             ▼                                │
│         │    core/database  Redis                               │
│         │                                                        │
│         └─── content_processor.py (ContentProcessor)            │
│                   │                                              │
│                   │ uses                                         │
│                   ├─────────────┬──────────────┐                │
│                   ▼             ▼              ▼                │
│               pypdf         httpx          BeautifulSoup        │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## 3. DATA FLOW DIAGRAM

### 3.1 OAuth2 Authentication Flow

```
┌──────────┐                                    ┌──────────────┐
│  User    │                                    │  Karakeep    │
│ (Browser)│                                    │  OAuth2      │
└────┬─────┘                                    └──────┬───────┘
     │                                                 │
     │ 1. Click "Connect Karakeep"                    │
     ▼                                                 │
┌─────────────────────────────┐                      │
│ GET /api/karakeep/oauth/    │                      │
│     authorize               │                      │
│                             │                      │
│ OAuth2Manager.              │                      │
│ get_authorization_url()     │                      │
└────┬────────────────────────┘                      │
     │                                                 │
     │ 2. Redirect to Karakeep                        │
     ├────────────────────────────────────────────────►
     │    with client_id, redirect_uri, scope         │
     │                                                 │
     │ 3. User authorizes                             │
     │                                                 │
     │ 4. Redirect to callback with code              │
     ◄────────────────────────────────────────────────┤
     │                                                 │
     │ 5. GET /api/karakeep/oauth/callback?code=XXX   │
     ▼                                                 │
┌─────────────────────────────┐                      │
│ OAuth2Manager.              │ 6. Exchange code     │
│ exchange_code_for_token()   ├──────────────────────►
│                             │    for access token  │
│                             │◄─────────────────────┤
│                             │ 7. Return tokens     │
└────┬────────────────────────┘                      │
     │                                                 │
     │ 8. Store tokens                                │
     ├─────────────┬──────────────┐                  │
     ▼             ▼              ▼                   │
┌─────────┐  ┌─────────┐  ┌─────────────┐           │
│PostgreSQL│  │ Redis   │  │ Return      │           │
│(persist) │  │(cache)  │  │ success     │           │
└──────────┘  └─────────┘  └─────────────┘           │
```

### 3.2 Bookmark Ingestion Flow

```
┌──────────┐
│  Client  │
└────┬─────┘
     │
     │ POST /api/karakeep/ingest/bookmark/{id}
     ▼
┌─────────────────────────────────────────┐
│ KarakeepService.ingest_bookmark()       │
│                                          │
│ 1. Get OAuth token from Redis/DB        │
│ 2. Create KarakeepIngester instance     │
└────┬────────────────────────────────────┘
     │
     │ 3. Call ingest_with_validation()
     ▼
┌─────────────────────────────────────────┐
│ KarakeepIngester.ingest()               │
│                                          │
│ Step 1: Fetch bookmark via API          │
└────┬────────────────────────────────────┘
     │
     │ 4. API call
     ▼
┌─────────────────────────────────────────┐
│ KarakeepClient.get_bookmark_by_id()     │
│                                          │
│ - Check Redis cache                     │
│ - Rate limit check                      │
│ - HTTP GET with OAuth token             │
│ - Parse response                        │
└────┬────────────────────────────────────┘
     │
     │ 5. Return KarakeepBookmark
     ▼
┌─────────────────────────────────────────┐
│ ContentProcessor.extract_content()      │
│                                          │
│ Based on bookmark_type:                 │
│   - LINK: Extract HTML content          │
│   - TEXT: Get plain text                │
│   - ASSET: Download PDF, extract text   │
└────┬────────────────────────────────────┘
     │
     │ 6. Return processed content
     ▼
┌─────────────────────────────────────────┐
│ KarakeepIngester._build_metadata()      │
│                                          │
│ - Karakeep IDs                          │
│ - Tags (AI + human)                     │
│ - AI summary                            │
│ - Assets metadata                       │
│ - Quality indicators                    │
└────┬────────────────────────────────────┘
     │
     │ 7. Metadata dict
     ▼
┌─────────────────────────────────────────┐
│ BaseIngester.enrich_metadata()          │
│                                          │
│ - Quality score calculation             │
│ - Hierarchy path building               │
│ - Content hash (deduplication)          │
│ - Word count                            │
└────┬────────────────────────────────────┘
     │
     │ 8. Create Document
     ▼
┌─────────────────────────────────────────┐
│ IngestionManager._create_document()     │
│                                          │
│ - Insert into PostgreSQL                │
│ - Generate document UUID                │
└────┬────────────────────────────────────┘
     │
     │ 9. Document created
     ▼
┌─────────────────────────────────────────┐
│ BaseIngester.create_hierarchical_chunks()│
│                                          │
│ - Parent chunks (1024 tokens)           │
│ - Child chunks (256 tokens)             │
│ - Store in PostgreSQL                   │
└────┬────────────────────────────────────┘
     │
     │ 10. Chunks created
     ▼
┌─────────────────────────────────────────┐
│ 15-Layer Neural Pipeline                │
│                                          │
│ Layers 1-5:  Basic processing           │
│ Layers 6-10: Cognee cognification       │
│ Layers 11-15: Deep understanding        │
│                                          │
│ - Generate embeddings (Qdrant)          │
│ - Extract concepts (Neo4j)              │
│ - Create relationships (Neo4j)          │
└────┬────────────────────────────────────┘
     │
     │ 11. Processing complete
     ▼
┌─────────────────────────────────────────┐
│ Return Document to client               │
└─────────────────────────────────────────┘
```

---

## 4. NEO4J RELATIONSHIP SCHEMA

### 4.1 Karakeep-Specific Relationships

```
┌─────────────────────────────────────────────────────────────────┐
│                    NEO4J KNOWLEDGE GRAPH                         │
│                                                                  │
│  NODES:                                                          │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐       │
│  │Document  │  │   Tag    │  │  List    │  │ Concept  │       │
│  │(Bookmark)│  │          │  │          │  │          │       │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘       │
│                                                                  │
│  RELATIONSHIPS (with Decay Rates):                              │
│                                                                  │
│  1. kind_of (Hierarchical) - Decay: 0.005                      │
│     ┌──────────┐                ┌──────────┐                   │
│     │   Tag    │───kind_of────→ │  Parent  │                   │
│     │"ML/NLP"  │                │   Tag    │                   │
│     └──────────┘                └──────────┘                   │
│     Example: "Machine Learning" kind_of "AI"                   │
│                                                                  │
│  2. part_of (Hierarchical) - Decay: 0.005                      │
│     ┌──────────┐                ┌──────────┐                   │
│     │Bookmark  │───part_of────→ │   List   │                   │
│     └──────────┘                └──────────┘                   │
│     Example: Bookmark part_of "Reading List 2025"              │
│                                                                  │
│  3. supports (Evidential) - Decay: 0.01                        │
│     ┌──────────┐                ┌──────────┐                   │
│     │AI Summary│───supports───→ │Bookmark  │                   │
│     └──────────┘                └──────────┘                   │
│     Example: AI summary supports bookmark content              │
│                                                                  │
│  4. exemplifies (Analogical) - Decay: 0.02                     │
│     ┌──────────┐                ┌──────────┐                   │
│     │Bookmark  │─exemplifies─→  │ Concept  │                   │
│     └──────────┘                └──────────┘                   │
│     Example: Tutorial exemplifies "Python Best Practices"      │
│                                                                  │
│  5. maps_to (Implementation) - Decay: 0.005                    │
│     ┌──────────┐                ┌──────────┐                   │
│     │  URL A   │───maps_to────→ │  URL B   │                   │
│     └──────────┘                └──────────┘                   │
│     Example: Short URL maps_to canonical URL                   │
│                                                                  │
│  6. co_occurs_with (Statistical) - Decay: 0.03                 │
│     ┌──────────┐                ┌──────────┐                   │
│     │  Tag A   │─co_occurs_with─│  Tag B   │                   │
│     └──────────┘                └──────────┘                   │
│     Example: "python" co_occurs_with "data-science"            │
│     Properties: {count: 42, last_seen: "2025-10-03"}           │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### 4.2 Example Knowledge Graph

```
                    ┌───────────────┐
                    │   List:       │
                    │ "AI Research" │
                    └───────┬───────┘
                            │
                            │ part_of
                            ▼
┌──────────┐         ┌─────────────┐         ┌──────────┐
│  Tag:    │kind_of  │  Bookmark:  │kind_of  │  Tag:    │
│"Machine  │◄────────│  "GPT-4     │────────►│"Language │
│Learning" │         │   Paper"    │         │ Models"  │
└──────────┘         └─────┬───────┘         └──────────┘
      │                    │                        │
      │co_occurs_with      │supports                │co_occurs_with
      │                    ▼                        │
      │              ┌─────────────┐               │
      └─────────────►│ AI Summary: │◄──────────────┘
                     │"Novel arch..│
                     └─────────────┘
                            │
                            │exemplifies
                            ▼
                     ┌─────────────┐
                     │  Concept:   │
                     │"Transformer │
                     │Architecture"│
                     └─────────────┘
```

---

## 5. CONFIGURATION REFERENCE

### 5.1 Environment Variables

```bash
# Karakeep API
KARAKEEP_API_URL=https://karakeep.instance.com/api/v1

# OAuth2 Credentials
KARAKEEP_CLIENT_ID=your_client_id
KARAKEEP_CLIENT_SECRET=your_client_secret
KARAKEEP_REDIRECT_URI=https://synapse.instance.com/api/karakeep/oauth/callback

# OAuth2 URLs
KARAKEEP_AUTH_URL=https://karakeep.instance.com/oauth/authorize
KARAKEEP_TOKEN_URL=https://karakeep.instance.com/oauth/token

# Rate Limiting
KARAKEEP_RATE_LIMIT_MAX=100
KARAKEEP_RATE_LIMIT_BURST=20

# Content Processing
KARAKEEP_ENABLE_PDF_EXTRACTION=true
KARAKEEP_ENABLE_OCR=true
KARAKEEP_MAX_ASSET_SIZE=52428800

# Quality Thresholds
KARAKEEP_MIN_QUALITY=0.5
KARAKEEP_PREFER_AI_SUMMARY=true

# Sync Settings
KARAKEEP_SYNC_ENABLED=true
KARAKEEP_SYNC_INTERVAL_MINUTES=60
KARAKEEP_SYNC_BATCH_SIZE=50
```

### 5.2 Database Schema Extensions

```sql
-- OAuth2 Credentials Table
CREATE TABLE karakeep_oauth_credentials (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    access_token TEXT NOT NULL,
    refresh_token TEXT NOT NULL,
    token_type VARCHAR(50) DEFAULT 'Bearer',
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    scope TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id)
);

-- Sync State Tracking
CREATE TABLE karakeep_sync_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    job_type VARCHAR(50) NOT NULL, -- 'incremental', 'full'
    status VARCHAR(50) NOT NULL, -- 'pending', 'running', 'completed', 'failed'
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    bookmarks_processed INTEGER DEFAULT 0,
    bookmarks_failed INTEGER DEFAULT 0,
    last_sync_timestamp TIMESTAMP WITH TIME ZONE,
    error_message TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indices
CREATE INDEX idx_oauth_user ON karakeep_oauth_credentials(user_id);
CREATE INDEX idx_oauth_expires ON karakeep_oauth_credentials(expires_at);
CREATE INDEX idx_sync_user ON karakeep_sync_jobs(user_id);
CREATE INDEX idx_sync_status ON karakeep_sync_jobs(status);
```

---

## 6. API ENDPOINT SPECIFICATIONS

### 6.1 OAuth2 Endpoints

#### GET /api/karakeep/oauth/authorize

**Description**: Initiate OAuth2 authorization flow

**Parameters**:
- `user_id` (query, required): User identifier
- `redirect_to` (query, optional): Post-auth redirect URL

**Response**: 302 Redirect to Karakeep authorization page

**Example**:
```http
GET /api/karakeep/oauth/authorize?user_id=user123
```

---

#### GET /api/karakeep/oauth/callback

**Description**: Handle OAuth2 callback with authorization code

**Parameters**:
- `code` (query, required): Authorization code
- `state` (query, required): State parameter

**Response**: 200 OK with token data

**Example Response**:
```json
{
  "status": "success",
  "message": "Karakeep connected successfully",
  "token_expires_at": "2025-10-03T12:00:00Z"
}
```

---

#### POST /api/karakeep/oauth/refresh

**Description**: Manually refresh access token

**Request Body**:
```json
{
  "user_id": "user123"
}
```

**Response**: 200 OK with new token data

---

### 6.2 Ingestion Endpoints

#### POST /api/karakeep/ingest/bookmark/{bookmark_id}

**Description**: Ingest single bookmark

**Path Parameters**:
- `bookmark_id` (string, required): Karakeep bookmark ID

**Request Body**:
```json
{
  "user_id": "user123",
  "include_assets": true,
  "quality_threshold": 0.5
}
```

**Response**: 200 OK with Document

**Example Response**:
```json
{
  "document_id": "doc-uuid-123",
  "title": "GPT-4 Technical Report",
  "bookmark_type": "LINK",
  "quality_score": 0.85,
  "chunks_created": 24,
  "tags": ["AI", "Machine Learning", "GPT"],
  "processing_time_ms": 3420
}
```

---

#### POST /api/karakeep/ingest/batch

**Description**: Batch ingest multiple bookmarks

**Request Body**:
```json
{
  "user_id": "user123",
  "bookmark_ids": ["bm1", "bm2", "bm3"],
  "criteria": {
    "min_content_length": 500,
    "favourited_only": false
  }
}
```

**Response**: 200 OK with batch results

---

#### POST /api/karakeep/sync/incremental

**Description**: Incremental sync since last run

**Request Body**:
```json
{
  "user_id": "user123",
  "since": "2025-10-02T00:00:00Z",
  "criteria": {
    "favourited_only": true,
    "min_content_length": 1000
  }
}
```

**Response**: 202 Accepted (background job started)

---

#### GET /api/karakeep/sync/status

**Description**: Get sync job status

**Parameters**:
- `user_id` (query, required): User identifier

**Response**: 200 OK with status

**Example Response**:
```json
{
  "job_id": "job-uuid-123",
  "status": "running",
  "progress": {
    "processed": 42,
    "failed": 2,
    "remaining": 58
  },
  "started_at": "2025-10-03T10:00:00Z",
  "estimated_completion": "2025-10-03T10:15:00Z"
}
```

---

## 7. IMPLEMENTATION CHECKLIST

### Phase 1: Core Implementation
- [ ] Port KarakeepClient to `integrations/karakeep/client.py`
- [ ] Port data models to `integrations/karakeep/models.py`
- [ ] Implement OAuth2Manager in `integrations/karakeep/auth.py`
- [ ] Create ContentProcessor in `integrations/karakeep/content_processor.py`
- [ ] Implement KarakeepIngester in `ingestion/sources/karakeep_ingester.py`
- [ ] Update `core/ingestion_sources.py` (✅ Already done)
- [ ] Add configuration to `core/config.py`

### Phase 2: Service & API Layer
- [ ] Create KarakeepService in `services/karakeep_service.py`
- [ ] Implement API routes in `api/routes/karakeep.py`
- [ ] Create API models in `api/models/karakeep.py`
- [ ] Add database migrations for OAuth tables
- [ ] Implement Redis caching layer

### Phase 3: Neo4j Integration
- [ ] Extend Neo4j relationship handlers
- [ ] Implement tag taxonomy relationships
- [ ] Add co-occurrence tracking
- [ ] Create relationship decay management

### Phase 4: Testing & Documentation
- [ ] Unit tests (OAuth, client, ingester)
- [ ] Integration tests (full pipeline)
- [ ] API endpoint tests
- [ ] Performance testing
- [ ] User documentation

---

## 8. SUCCESS CRITERIA

✅ **Functional Requirements**:
- OAuth2 authentication working end-to-end
- All 3 bookmark types ingesting correctly (LINK, TEXT, ASSET)
- PDF extraction functional
- Quality assessment accurate
- Neo4j relationships created properly

✅ **Performance Requirements**:
- Single bookmark: <5s
- Batch (50): <60s
- Token refresh: <2s
- Rate limiting: 100 req/min

✅ **Quality Requirements**:
- Test coverage: >90%
- Code quality: Passes ESLint/mypy
- Documentation: Complete API docs
- Error handling: All edge cases covered

---

**Architecture Status**: ✅ Complete and Ready for Implementation

**Stored in Serena Memory**: `karakeep-integration-architecture-2025-10-03`
