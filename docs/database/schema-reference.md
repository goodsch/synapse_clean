# Database Schema Reference

## Overview

Synapse uses a multi-database architecture combining PostgreSQL (structured data), Neo4j (knowledge graph), Qdrant (vector embeddings), and Redis (caching) for comprehensive knowledge management.

This document details the PostgreSQL schema with migration history and usage examples.

---

## PostgreSQL Tables

### documents

Primary table for storing ingested content with multi-source support.

**Purpose:** Store full document content with metadata and provenance tracking

```sql
CREATE TABLE documents (
    -- Core Identity
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(500) NOT NULL,
    content TEXT NOT NULL,

    -- Source Information
    source_type VARCHAR(50) NOT NULL,        -- pdf, epub, markdown, html
    source_uri VARCHAR(2000),                 -- File path or URL

    -- Multi-Source Fields (Migration 001)
    ingestion_source VARCHAR(100),            -- calibre, readest, logseq, webclipper
    source_metadata JSONB DEFAULT '{}',       -- Flexible source-specific data
    quality_score FLOAT CHECK (
        quality_score >= 0 AND quality_score <= 1
    ),                                        -- Content quality 0.0-1.0
    hierarchical_level INTEGER,               -- Document nesting depth (0=top)

    -- Metadata
    metadata JSONB DEFAULT '{}',
    word_count INTEGER,
    language VARCHAR(50),

    -- Processing Status
    processed BOOLEAN DEFAULT FALSE,
    chunk_count INTEGER DEFAULT 0,

    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

**Indexes:**
```sql
CREATE INDEX idx_documents_source_type ON documents(source_type);
CREATE INDEX idx_documents_created_at ON documents(created_at DESC);
CREATE INDEX idx_documents_processed ON documents(processed);
CREATE INDEX idx_documents_metadata ON documents USING GIN(metadata);

-- Multi-Source Indexes (Migration 001)
CREATE INDEX idx_documents_ingestion_source ON documents(ingestion_source);
CREATE INDEX idx_documents_quality_score ON documents(quality_score);
CREATE INDEX idx_documents_source_metadata ON documents USING GIN(source_metadata);
```

**Constraints:**
- `id` - Primary key (UUID)
- `title` - NOT NULL (required)
- `content` - NOT NULL (required)
- `source_type` - NOT NULL (required)
- `quality_score` - CHECK (0.0 ≤ score ≤ 1.0)

**Example Queries:**
```sql
-- Find all Calibre books with high quality scores
SELECT id, title, quality_score, source_metadata->>'author' AS author
FROM documents
WHERE ingestion_source = 'calibre'
  AND quality_score >= 0.9
ORDER BY created_at DESC;

-- Get Readest highlights for a specific book
SELECT id, title, hierarchical_level,
       source_metadata->>'highlight_id' AS highlight_id,
       source_metadata->>'annotation' AS annotation
FROM documents
WHERE ingestion_source = 'readest'
  AND source_metadata->>'book_id' = 'urn:uuid:abc-123'
ORDER BY hierarchical_level, created_at;

-- Count documents by ingestion source
SELECT ingestion_source, COUNT(*), AVG(quality_score) AS avg_quality
FROM documents
WHERE ingestion_source IS NOT NULL
GROUP BY ingestion_source
ORDER BY COUNT(*) DESC;

-- Find unprocessed documents
SELECT id, title, source_type, created_at
FROM documents
WHERE processed = FALSE
ORDER BY created_at;
```

---

### chunks

Text chunks derived from documents for embedding and semantic search.

**Purpose:** Store document segments optimized for vector search and retrieval

```sql
CREATE TABLE chunks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,

    -- Chunk Content
    content TEXT NOT NULL,
    chunk_index INTEGER NOT NULL,
    token_count INTEGER NOT NULL DEFAULT 0,

    -- Position Tracking
    start_char INTEGER NOT NULL DEFAULT 0,
    end_char INTEGER NOT NULL,

    -- Vector Storage
    embedding_id VARCHAR(255),               -- Qdrant point ID

    -- Metadata
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    -- Constraints
    CONSTRAINT chunks_char_positions CHECK (start_char < end_char),
    CONSTRAINT chunks_index_positive CHECK (chunk_index >= 0)
);
```

**Indexes:**
```sql
CREATE INDEX idx_chunks_document_id ON chunks(document_id);
CREATE INDEX idx_chunks_chunk_index ON chunks(chunk_index);
CREATE INDEX idx_chunks_embedding_id ON chunks(embedding_id);
CREATE INDEX idx_chunks_metadata ON chunks USING GIN(metadata);
```

**Constraints:**
- `document_id` - Foreign key to documents (CASCADE delete)
- `chunk_index` - Must be ≥ 0
- `start_char` - Must be < end_char

**Example Queries:**
```sql
-- Get all chunks for a document in order
SELECT id, chunk_index, content, token_count
FROM chunks
WHERE document_id = 'uuid-here'
ORDER BY chunk_index;

-- Find large chunks (>500 tokens)
SELECT c.id, d.title, c.chunk_index, c.token_count
FROM chunks c
JOIN documents d ON c.document_id = d.id
WHERE c.token_count > 500
ORDER BY c.token_count DESC;

-- Get chunks with embeddings
SELECT document_id, COUNT(*) AS embedded_chunks
FROM chunks
WHERE embedding_id IS NOT NULL
GROUP BY document_id;
```

---

### concepts

Extracted conceptual entities from documents (Layers 6-10 of pipeline).

**Purpose:** Store domain concepts for knowledge graph construction

```sql
CREATE TABLE concepts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Concept Identity
    label VARCHAR(200) NOT NULL,
    concept_type VARCHAR(50) NOT NULL,       -- entity, theme, category, topic

    -- Hierarchy
    level INTEGER NOT NULL DEFAULT 0,        -- Conceptualization layer (6-10)

    -- Quality Metrics
    confidence NUMERIC(5,4) NOT NULL,        -- 0.0000-1.0000
    frequency INTEGER DEFAULT 1,             -- Occurrence count

    -- Metadata
    metadata JSONB DEFAULT '{}',

    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    -- Constraints
    CONSTRAINT concepts_level_range CHECK (level >= 0 AND level <= 10),
    CONSTRAINT concepts_confidence_range CHECK (confidence >= 0 AND confidence <= 1),
    CONSTRAINT concepts_frequency_positive CHECK (frequency >= 1)
);
```

**Indexes:**
```sql
CREATE INDEX idx_concepts_label ON concepts(label);
CREATE INDEX idx_concepts_type ON concepts(concept_type);
CREATE INDEX idx_concepts_level ON concepts(level);
CREATE INDEX idx_concepts_confidence ON concepts(confidence);
CREATE INDEX idx_concepts_metadata ON concepts USING GIN(metadata);
```

**Constraints:**
- `level` - Range [0, 10]
- `confidence` - Range [0.0, 1.0]
- `frequency` - Must be ≥ 1

**Example Queries:**
```sql
-- Find high-confidence concepts
SELECT label, concept_type, level, confidence, frequency
FROM concepts
WHERE confidence >= 0.8
ORDER BY frequency DESC
LIMIT 20;

-- Get concepts by type and level
SELECT label, level, confidence
FROM concepts
WHERE concept_type = 'entity'
  AND level = 6
ORDER BY confidence DESC;

-- Find frequently occurring themes
SELECT label, frequency, confidence
FROM concepts
WHERE concept_type = 'theme'
  AND frequency >= 10
ORDER BY frequency DESC;
```

---

### relationships

Typed relationships between concepts (Layer 11 - 11 relationship types).

**Purpose:** Store semantic relationships for knowledge graph traversal

```sql
CREATE TABLE relationships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Relationship Endpoints
    source_id UUID NOT NULL REFERENCES concepts(id) ON DELETE CASCADE,
    target_id UUID NOT NULL REFERENCES concepts(id) ON DELETE CASCADE,

    -- Relationship Type (11 types)
    relationship_type VARCHAR(50) NOT NULL,  -- kind_of, part_of, precedes, etc.

    -- Quality Metrics
    strength NUMERIC(5,4) NOT NULL,          -- 0.0000-1.0000
    confidence NUMERIC(5,4) NOT NULL,        -- 0.0000-1.0000

    -- Metadata
    metadata JSONB DEFAULT '{}',

    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    -- Constraints
    CONSTRAINT relationships_different_nodes CHECK (source_id != target_id),
    CONSTRAINT relationships_strength_range CHECK (strength >= 0 AND strength <= 1),
    CONSTRAINT relationships_confidence_range CHECK (confidence >= 0 AND confidence <= 1)
);
```

**11 Relationship Types:**
1. **kind_of** - Hierarchical (taxonomy)
2. **part_of** - Hierarchical (composition)
3. **precedes** - Sequential (temporal)
4. **depends_on** - Dependency (prerequisite)
5. **supports** - Evidential (positive)
6. **contradicts** - Evidential (negative)
7. **analog_to** - Analogical (similarity)
8. **exemplifies** - Analogical (example)
9. **implemented_by** - Implementation (realization)
10. **maps_to** - Implementation (synonym)
11. **co_occurs_with** - Statistical (proximity)

**Indexes:**
```sql
CREATE INDEX idx_relationships_source_id ON relationships(source_id);
CREATE INDEX idx_relationships_target_id ON relationships(target_id);
CREATE INDEX idx_relationships_type ON relationships(relationship_type);
CREATE INDEX idx_relationships_strength ON relationships(strength);
CREATE INDEX idx_relationships_metadata ON relationships USING GIN(metadata);
```

**Constraints:**
- `source_id` ≠ `target_id` (no self-loops)
- `strength` - Range [0.0, 1.0]
- `confidence` - Range [0.0, 1.0]

**Example Queries:**
```sql
-- Find all relationships for a concept
SELECT r.relationship_type,
       s.label AS source_label,
       t.label AS target_label,
       r.strength
FROM relationships r
JOIN concepts s ON r.source_id = s.id
JOIN concepts t ON r.target_id = t.id
WHERE r.source_id = 'concept-uuid'
   OR r.target_id = 'concept-uuid'
ORDER BY r.strength DESC;

-- Get hierarchical relationships (kind_of, part_of)
SELECT s.label AS child, t.label AS parent, r.relationship_type
FROM relationships r
JOIN concepts s ON r.source_id = s.id
JOIN concepts t ON r.target_id = t.id
WHERE r.relationship_type IN ('kind_of', 'part_of')
  AND r.strength >= 0.7;

-- Find contradictions
SELECT s.label, t.label, r.confidence
FROM relationships r
JOIN concepts s ON r.source_id = s.id
JOIN concepts t ON r.target_id = t.id
WHERE r.relationship_type = 'contradicts'
ORDER BY r.confidence DESC;
```

---

### processing_jobs

Track document processing status through the 15-layer pipeline.

**Purpose:** Monitor ingestion and processing workflows

```sql
CREATE TABLE processing_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,

    -- Status Tracking
    status VARCHAR(50) NOT NULL DEFAULT 'pending',  -- pending, processing, completed, failed
    progress NUMERIC(5,2) DEFAULT 0.0,              -- 0.00-100.00
    current_stage VARCHAR(255),                      -- Current layer (e.g., "Layer 6: Conceptualization")

    -- Error Handling
    error_message TEXT,

    -- Metadata
    metadata JSONB DEFAULT '{}',

    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,

    -- Constraints
    CONSTRAINT processing_jobs_progress_range CHECK (progress >= 0 AND progress <= 100)
);
```

**Indexes:**
```sql
CREATE INDEX idx_processing_jobs_document_id ON processing_jobs(document_id);
CREATE INDEX idx_processing_jobs_status ON processing_jobs(status);
CREATE INDEX idx_processing_jobs_created_at ON processing_jobs(created_at DESC);
```

**Constraints:**
- `progress` - Range [0.0, 100.0]

**Example Queries:**
```sql
-- Get active processing jobs
SELECT j.id, d.title, j.status, j.progress, j.current_stage
FROM processing_jobs j
JOIN documents d ON j.document_id = d.id
WHERE j.status = 'processing'
ORDER BY j.created_at;

-- Find failed jobs
SELECT j.id, d.title, j.error_message, j.created_at
FROM processing_jobs j
JOIN documents d ON j.document_id = d.id
WHERE j.status = 'failed'
ORDER BY j.created_at DESC;

-- Calculate average processing time
SELECT
    AVG(EXTRACT(EPOCH FROM (completed_at - started_at))) AS avg_seconds,
    COUNT(*) AS completed_jobs
FROM processing_jobs
WHERE status = 'completed'
  AND started_at IS NOT NULL
  AND completed_at IS NOT NULL;
```

---

## Triggers

### Updated Timestamps

Automatically update `updated_at` column on row modification.

```sql
-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers for each table
CREATE TRIGGER update_documents_updated_at
    BEFORE UPDATE ON documents
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_concepts_updated_at
    BEFORE UPDATE ON concepts
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_relationships_updated_at
    BEFORE UPDATE ON relationships
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_processing_jobs_updated_at
    BEFORE UPDATE ON processing_jobs
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
```

---

## Migration History

### Migration 001: Multi-Source Support (2025-10-03)

**Added Columns:**
- `documents.ingestion_source` - Source system identifier
- `documents.source_metadata` - Flexible JSONB metadata
- `documents.quality_score` - Content quality metric (0.0-1.0)
- `documents.hierarchical_level` - Document nesting depth

**Added Indexes:**
- `idx_documents_ingestion_source`
- `idx_documents_quality_score`
- `idx_documents_source_metadata` (GIN)

**Backward Compatibility:** All new columns are nullable

---

## Common Query Patterns

### 1. Full Document Hierarchy

```sql
-- Get document with all chunks
SELECT
    d.id AS document_id,
    d.title,
    d.quality_score,
    json_agg(
        json_build_object(
            'chunk_id', c.id,
            'chunk_index', c.chunk_index,
            'content', c.content,
            'token_count', c.token_count
        ) ORDER BY c.chunk_index
    ) AS chunks
FROM documents d
LEFT JOIN chunks c ON d.id = c.document_id
WHERE d.id = 'uuid-here'
GROUP BY d.id, d.title, d.quality_score;
```

### 2. Concept Network

```sql
-- Get concept with all relationships
WITH concept_rels AS (
    SELECT r.relationship_type,
           c.label AS related_concept,
           r.strength,
           'outgoing' AS direction
    FROM relationships r
    JOIN concepts c ON r.target_id = c.id
    WHERE r.source_id = 'concept-uuid'

    UNION ALL

    SELECT r.relationship_type,
           c.label AS related_concept,
           r.strength,
           'incoming' AS direction
    FROM relationships r
    JOIN concepts c ON r.source_id = c.id
    WHERE r.target_id = 'concept-uuid'
)
SELECT relationship_type, related_concept, strength, direction
FROM concept_rels
ORDER BY strength DESC;
```

### 3. Processing Pipeline Status

```sql
-- Get full processing status for recent documents
SELECT
    d.id,
    d.title,
    d.ingestion_source,
    d.quality_score,
    d.processed,
    j.status AS job_status,
    j.progress,
    j.current_stage,
    EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - j.created_at)) AS processing_time_seconds
FROM documents d
LEFT JOIN processing_jobs j ON d.id = j.document_id
WHERE d.created_at >= CURRENT_TIMESTAMP - INTERVAL '1 day'
ORDER BY d.created_at DESC;
```

### 4. Quality Distribution

```sql
-- Analyze quality score distribution by source
SELECT
    ingestion_source,
    COUNT(*) AS total_docs,
    ROUND(AVG(quality_score)::numeric, 2) AS avg_quality,
    ROUND(MIN(quality_score)::numeric, 2) AS min_quality,
    ROUND(MAX(quality_score)::numeric, 2) AS max_quality,
    COUNT(CASE WHEN quality_score >= 0.9 THEN 1 END) AS excellent_count,
    COUNT(CASE WHEN quality_score >= 0.7 AND quality_score < 0.9 THEN 1 END) AS good_count,
    COUNT(CASE WHEN quality_score < 0.7 THEN 1 END) AS medium_low_count
FROM documents
WHERE ingestion_source IS NOT NULL
GROUP BY ingestion_source
ORDER BY avg_quality DESC;
```

---

## Performance Optimization

### Index Usage

**Check index usage:**
```sql
SELECT
    schemaname,
    tablename,
    indexname,
    idx_scan AS index_scans,
    idx_tup_read AS tuples_read,
    idx_tup_fetch AS tuples_fetched
FROM pg_stat_user_indexes
WHERE schemaname = 'public'
ORDER BY idx_scan DESC;
```

**Find unused indexes:**
```sql
SELECT
    schemaname,
    tablename,
    indexname
FROM pg_stat_user_indexes
WHERE idx_scan = 0
  AND schemaname = 'public';
```

### Query Analysis

**Analyze slow queries:**
```sql
-- Enable query timing
EXPLAIN (ANALYZE, BUFFERS) <your_query>;

-- Example: Check document search performance
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, title, quality_score
FROM documents
WHERE ingestion_source = 'calibre'
  AND quality_score >= 0.9
ORDER BY created_at DESC
LIMIT 10;
```

### Vacuum and Analyze

**Maintain statistics:**
```bash
# Manual vacuum
psql -U cortex -d synapse -c "VACUUM ANALYZE documents;"

# Configure autovacuum (postgresql.conf)
autovacuum = on
autovacuum_vacuum_scale_factor = 0.1
autovacuum_analyze_scale_factor = 0.05
```

---

## Backup and Recovery

### Database Backup

```bash
# Full database backup
pg_dump -Fc -U cortex -h localhost -d synapse > synapse_backup_$(date +%Y%m%d).dump

# Schema-only backup
pg_dump -s -U cortex -h localhost -d synapse > synapse_schema_$(date +%Y%m%d).sql

# Single table backup
pg_dump -t documents -U cortex -h localhost -d synapse > documents_backup_$(date +%Y%m%d).sql
```

### Restore

```bash
# Restore full database
pg_restore -U cortex -d synapse synapse_backup_20251003.dump

# Restore schema only
psql -U cortex -d synapse < synapse_schema_20251003.sql

# Restore single table
psql -U cortex -d synapse < documents_backup_20251003.sql
```

---

## Resources

- **Migration Guide:** `/docs/database/migration-guide.md`
- **Multi-Source Ingestion:** `/docs/database/multi-source-ingestion.md`
- **15-Layer Pipeline:** `/docs/integration/cognee/README.md`
- **PostgreSQL Documentation:** https://www.postgresql.org/docs/current/
- **JSONB Indexing:** https://www.postgresql.org/docs/current/datatype-json.html#JSON-INDEXING

---

## Version History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2025-10-03 | Documentation Engineer | Initial schema reference |
| 1.1 | 2025-10-03 | Documentation Engineer | Add migration 001 details |
