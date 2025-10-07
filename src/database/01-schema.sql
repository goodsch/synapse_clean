-- ============================================================================
-- Synapse Neural Text Processing System - PostgreSQL Database Schema
-- ============================================================================
-- Version: 1.0.0
-- Created: 2025-09-29
-- Description: Comprehensive schema for neural pathway tracking, document
--              processing, knowledge graph relationships, and vector embeddings
-- ============================================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";      -- UUID generation
CREATE EXTENSION IF NOT EXISTS "pg_trgm";        -- Trigram similarity for fuzzy search
CREATE EXTENSION IF NOT EXISTS "btree_gin";      -- GIN indexes on btree types
CREATE EXTENSION IF NOT EXISTS "vector";         -- pgvector for embeddings (if available)

-- ============================================================================
-- ENUM TYPES
-- ============================================================================

-- Document types supported by the system
CREATE TYPE document_type AS ENUM (
    'text',
    'pdf',
    'epub',
    'html',
    'markdown',
    'url',
    'youtube',
    'audio',
    'video'
);

-- Processing status for documents and jobs
CREATE TYPE processing_status AS ENUM (
    'pending',
    'queued',
    'processing',
    'complete',
    'failed',
    'cancelled',
    'retry'
);

-- Neural decay types (biological-inspired memory decay)
CREATE TYPE decay_type AS ENUM (
    'temporal',         -- Time-based decay (0.01/day)
    'usage_based',      -- Decay based on access patterns
    'semantic',         -- Decay based on semantic drift
    'confidence_based'  -- Decay based on confidence scores
);

-- Relationship types (11 types from neural design spec)
CREATE TYPE relationship_type AS ENUM (
    'causal',              -- Cause-effect relationships
    'definitional',        -- Definitions and explanations
    'temporal',            -- Time-based sequences
    'comparative',         -- Comparisons and contrasts
    'hierarchical',        -- Parent-child relationships
    'associative',         -- General associations
    'contradictory',       -- Conflicting information
    'exemplifies',         -- Examples and instances
    'prerequisite',        -- Dependencies and requirements
    'elaborates',          -- Detailed explanations
    'references'           -- Citations and references
);

-- Processing pipeline stages
CREATE TYPE pipeline_stage AS ENUM (
    'ingest',
    'normalize',
    'parse',
    'chunk',
    'embed',
    'enrich',
    'understand',
    'index',
    'complete'
);

-- ============================================================================
-- CORE TABLES
-- ============================================================================

-- Documents: Core content storage with metadata
CREATE TABLE documents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- Content identification
    title VARCHAR(500) NOT NULL,
    content_hash VARCHAR(64) UNIQUE NOT NULL,  -- SHA-256 for deduplication
    source_type document_type NOT NULL,
    source_url TEXT,
    source_path TEXT,
    file_size_bytes BIGINT,

    -- Processing metadata
    status processing_status DEFAULT 'pending',
    processing_started_at TIMESTAMPTZ,
    processing_completed_at TIMESTAMPTZ,
    processing_error TEXT,
    retry_count INTEGER DEFAULT 0,

    -- Content metadata
    language VARCHAR(10) DEFAULT 'en',
    author VARCHAR(255),
    published_date DATE,
    word_count INTEGER,
    character_count INTEGER,

    -- Neural pathway metadata
    initial_strength DECIMAL(5,4) DEFAULT 0.5000,
    current_strength DECIMAL(5,4) DEFAULT 0.5000,
    decay_rate DECIMAL(6,5) DEFAULT 0.01000,
    decay_type decay_type DEFAULT 'temporal',
    last_accessed_at TIMESTAMPTZ DEFAULT NOW(),
    access_count INTEGER DEFAULT 0,

    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,

    -- Constraints
    CONSTRAINT valid_strength CHECK (initial_strength >= 0 AND initial_strength <= 1),
    CONSTRAINT valid_current_strength CHECK (current_strength >= 0 AND current_strength <= 1),
    CONSTRAINT valid_decay_rate CHECK (decay_rate >= 0 AND decay_rate <= 1),
    CONSTRAINT valid_retry_count CHECK (retry_count >= 0),
    CONSTRAINT valid_word_count CHECK (word_count >= 0),
    CONSTRAINT processing_time_order CHECK (
        processing_started_at IS NULL OR
        processing_completed_at IS NULL OR
        processing_completed_at >= processing_started_at
    )
);

COMMENT ON TABLE documents IS 'Core content storage with neural pathway metadata and processing status';
COMMENT ON COLUMN documents.content_hash IS 'SHA-256 hash for deduplication and integrity verification';
COMMENT ON COLUMN documents.current_strength IS 'Neural pathway strength, decays over time without access';
COMMENT ON COLUMN documents.decay_rate IS 'Rate of neural pathway decay per day (default 0.01)';

-- Chunks: Text segmentation with embeddings
CREATE TABLE chunks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,

    -- Chunk identification
    chunk_index INTEGER NOT NULL,  -- Position in document
    content TEXT NOT NULL,
    content_hash VARCHAR(64) NOT NULL,  -- For deduplication

    -- Chunk metadata
    word_count INTEGER NOT NULL,
    character_count INTEGER NOT NULL,
    start_position INTEGER,  -- Character offset in original document
    end_position INTEGER,

    -- Semantic metadata
    embedding_vector VECTOR(1536),  -- OpenAI ada-002 dimensions
    embedding_model VARCHAR(100) DEFAULT 'text-embedding-ada-002',
    topics TEXT[],  -- Array of detected topics
    entities TEXT[],  -- Array of named entities

    -- Neural pathway metadata
    activation_level DECIMAL(5,4) DEFAULT 0.5000,
    relevance_score DECIMAL(5,4),

    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    -- Constraints
    CONSTRAINT valid_chunk_index CHECK (chunk_index >= 0),
    CONSTRAINT valid_word_count CHECK (word_count >= 0),
    CONSTRAINT valid_position_order CHECK (
        start_position IS NULL OR
        end_position IS NULL OR
        end_position > start_position
    ),
    CONSTRAINT valid_activation CHECK (activation_level >= 0 AND activation_level <= 1),
    CONSTRAINT valid_relevance CHECK (relevance_score IS NULL OR (relevance_score >= 0 AND relevance_score <= 1)),
    CONSTRAINT unique_document_chunk UNIQUE (document_id, chunk_index)
);

COMMENT ON TABLE chunks IS 'Text segments with embeddings for semantic search and neural activation';
COMMENT ON COLUMN chunks.embedding_vector IS 'Vector embedding for semantic similarity search';
COMMENT ON COLUMN chunks.activation_level IS 'Neural activation level, increases with relevant queries';

-- Processing Jobs: Pipeline tracking and metrics
CREATE TABLE processing_jobs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,

    -- Job identification
    job_type VARCHAR(50) NOT NULL,  -- 'ingest', 'process', 'enrich', etc.
    current_stage pipeline_stage DEFAULT 'ingest',
    status processing_status DEFAULT 'pending',

    -- Progress tracking
    progress_percentage DECIMAL(5,2) DEFAULT 0.00,
    stages_completed TEXT[],
    stages_failed TEXT[],

    -- Performance metrics
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    duration_seconds DECIMAL(10,3),

    -- Resource usage
    memory_used_mb INTEGER,
    tokens_processed INTEGER,
    api_calls_made INTEGER,

    -- Error handling
    error_message TEXT,
    error_stacktrace TEXT,
    retry_after TIMESTAMPTZ,

    -- Metadata
    config JSONB,  -- Job-specific configuration
    results JSONB,  -- Processing results

    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    -- Constraints
    CONSTRAINT valid_progress CHECK (progress_percentage >= 0 AND progress_percentage <= 100),
    CONSTRAINT valid_duration CHECK (duration_seconds IS NULL OR duration_seconds >= 0),
    CONSTRAINT job_time_order CHECK (
        started_at IS NULL OR
        completed_at IS NULL OR
        completed_at >= started_at
    )
);

COMMENT ON TABLE processing_jobs IS 'Track processing pipeline execution with metrics and error handling';
COMMENT ON COLUMN processing_jobs.config IS 'JSON configuration parameters for the processing job';
COMMENT ON COLUMN processing_jobs.results IS 'JSON results and artifacts from processing';

-- Concepts: Knowledge entities from the knowledge graph
CREATE TABLE concepts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- Concept identification
    name VARCHAR(255) NOT NULL,
    normalized_name VARCHAR(255) NOT NULL,  -- Lowercase, no special chars
    concept_type VARCHAR(50) NOT NULL,  -- 'topic', 'entity', 'term', 'theme'

    -- Hierarchical structure
    parent_concept_id UUID REFERENCES concepts(id) ON DELETE SET NULL,
    level INTEGER DEFAULT 0,  -- 0=root, 1=topic, 2=theme, 3=concept, 4=term
    path TEXT,  -- Materialized path for hierarchy (e.g., '/1/5/12/')

    -- Semantic metadata
    description TEXT,
    definition TEXT,
    embedding_vector VECTOR(1536),

    -- Statistics
    mention_count INTEGER DEFAULT 0,
    document_count INTEGER DEFAULT 0,
    relationship_count INTEGER DEFAULT 0,

    -- Neural pathway metadata
    importance_score DECIMAL(5,4) DEFAULT 0.5000,
    confidence_score DECIMAL(5,4) DEFAULT 0.5000,
    last_mentioned_at TIMESTAMPTZ,

    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    -- Constraints
    CONSTRAINT valid_level CHECK (level >= 0 AND level <= 4),
    CONSTRAINT valid_importance CHECK (importance_score >= 0 AND importance_score <= 1),
    CONSTRAINT valid_confidence CHECK (confidence_score >= 0 AND confidence_score <= 1),
    CONSTRAINT unique_normalized_name UNIQUE (normalized_name, concept_type)
);

COMMENT ON TABLE concepts IS 'Knowledge entities with hierarchical structure and neural importance scores';
COMMENT ON COLUMN concepts.path IS 'Materialized path for efficient hierarchy queries';
COMMENT ON COLUMN concepts.importance_score IS 'Neural importance based on mentions and connections';

-- Relationships: Concept connections with typed relationships
CREATE TABLE relationships (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- Relationship definition
    source_concept_id UUID NOT NULL REFERENCES concepts(id) ON DELETE CASCADE,
    target_concept_id UUID NOT NULL REFERENCES concepts(id) ON DELETE CASCADE,
    relationship_type relationship_type NOT NULL,

    -- Context and evidence
    context TEXT,  -- Surrounding text that established the relationship
    source_chunk_id UUID REFERENCES chunks(id) ON DELETE SET NULL,
    evidence_count INTEGER DEFAULT 1,

    -- Neural pathway metadata
    strength DECIMAL(5,4) DEFAULT 0.5000,
    confidence DECIMAL(5,4) DEFAULT 0.5000,
    decay_rate DECIMAL(6,5) DEFAULT 0.01000,

    -- Usage tracking
    last_activated_at TIMESTAMPTZ DEFAULT NOW(),
    activation_count INTEGER DEFAULT 0,

    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    -- Constraints
    CONSTRAINT valid_strength CHECK (strength >= 0 AND strength <= 1),
    CONSTRAINT valid_confidence CHECK (confidence >= 0 AND confidence <= 1),
    CONSTRAINT valid_decay_rate CHECK (decay_rate >= 0 AND decay_rate <= 1),
    CONSTRAINT valid_evidence_count CHECK (evidence_count > 0),
    CONSTRAINT no_self_reference CHECK (source_concept_id != target_concept_id),
    CONSTRAINT unique_relationship UNIQUE (source_concept_id, target_concept_id, relationship_type)
);

COMMENT ON TABLE relationships IS 'Typed relationships between concepts with neural strength and decay';
COMMENT ON COLUMN relationships.strength IS 'Neural pathway strength, increases with evidence';
COMMENT ON COLUMN relationships.evidence_count IS 'Number of times relationship observed in corpus';

-- Embeddings: Vector representations catalog
CREATE TABLE embeddings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- Source identification
    entity_type VARCHAR(50) NOT NULL,  -- 'document', 'chunk', 'concept', 'relationship'
    entity_id UUID NOT NULL,

    -- Embedding data
    vector VECTOR(1536) NOT NULL,
    model_name VARCHAR(100) NOT NULL DEFAULT 'text-embedding-ada-002',
    model_version VARCHAR(50),

    -- Metadata
    input_text TEXT,  -- Text that was embedded
    input_tokens INTEGER,

    -- Quality metrics
    confidence_score DECIMAL(5,4),

    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    -- Constraints
    CONSTRAINT valid_confidence CHECK (confidence_score IS NULL OR (confidence_score >= 0 AND confidence_score <= 1)),
    CONSTRAINT unique_entity_embedding UNIQUE (entity_type, entity_id, model_name)
);

COMMENT ON TABLE embeddings IS 'Catalog of all vector embeddings with model tracking';
COMMENT ON COLUMN embeddings.vector IS 'Vector embedding for similarity search';

-- ============================================================================
-- SUPPORTING TABLES
-- ============================================================================

-- Document Chunks Junction: Explicit many-to-many (though chunks already have document_id)
-- This table supports future features like chunks spanning multiple documents
CREATE TABLE document_chunks (
    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    chunk_id UUID NOT NULL REFERENCES chunks(id) ON DELETE CASCADE,
    sequence_number INTEGER NOT NULL,

    created_at TIMESTAMPTZ DEFAULT NOW(),

    PRIMARY KEY (document_id, chunk_id),
    CONSTRAINT valid_sequence CHECK (sequence_number >= 0)
);

COMMENT ON TABLE document_chunks IS 'Junction table for document-chunk relationships with ordering';

-- Concept Mentions: Track where concepts appear in chunks
CREATE TABLE concept_mentions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    chunk_id UUID NOT NULL REFERENCES chunks(id) ON DELETE CASCADE,
    concept_id UUID NOT NULL REFERENCES concepts(id) ON DELETE CASCADE,

    -- Position information
    start_offset INTEGER,
    end_offset INTEGER,
    mention_text TEXT,

    -- Context
    context_before TEXT,
    context_after TEXT,

    -- Metadata
    confidence DECIMAL(5,4) DEFAULT 0.5000,
    extraction_method VARCHAR(50),  -- 'ner', 'pattern', 'llm', etc.

    created_at TIMESTAMPTZ DEFAULT NOW(),

    CONSTRAINT valid_confidence CHECK (confidence >= 0 AND confidence <= 1),
    CONSTRAINT valid_offsets CHECK (
        start_offset IS NULL OR
        end_offset IS NULL OR
        end_offset > start_offset
    )
);

COMMENT ON TABLE concept_mentions IS 'Track specific locations where concepts appear in text';

-- Neural Pathway Events: Audit trail for pathway strength changes
CREATE TABLE pathway_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- Event target
    entity_type VARCHAR(50) NOT NULL,  -- 'document', 'concept', 'relationship'
    entity_id UUID NOT NULL,

    -- Event details
    event_type VARCHAR(50) NOT NULL,  -- 'access', 'decay', 'strengthen', 'create', 'consolidate'
    old_strength DECIMAL(5,4),
    new_strength DECIMAL(5,4),

    -- Cause
    triggered_by VARCHAR(100),  -- 'user_query', 'auto_decay', 'consolidation', etc.
    metadata JSONB,

    created_at TIMESTAMPTZ DEFAULT NOW(),

    CONSTRAINT valid_old_strength CHECK (old_strength IS NULL OR (old_strength >= 0 AND old_strength <= 1)),
    CONSTRAINT valid_new_strength CHECK (new_strength IS NULL OR (new_strength >= 0 AND new_strength <= 1))
);

COMMENT ON TABLE pathway_events IS 'Audit trail for neural pathway strength changes';

-- Processing Metrics: System-wide performance metrics
CREATE TABLE processing_metrics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- Metric identification
    metric_name VARCHAR(100) NOT NULL,
    metric_category VARCHAR(50) NOT NULL,  -- 'performance', 'quality', 'usage', etc.

    -- Metric values
    value_numeric DECIMAL(15,4),
    value_text TEXT,
    value_json JSONB,

    -- Context
    job_id UUID REFERENCES processing_jobs(id) ON DELETE SET NULL,
    document_id UUID REFERENCES documents(id) ON DELETE SET NULL,

    -- Timestamps
    measured_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE processing_metrics IS 'System-wide performance and quality metrics';

-- ============================================================================
-- INDEXES FOR PERFORMANCE
-- ============================================================================

-- Documents indexes
CREATE INDEX idx_documents_status ON documents(status) WHERE deleted_at IS NULL;
CREATE INDEX idx_documents_source_type ON documents(source_type) WHERE deleted_at IS NULL;
CREATE INDEX idx_documents_content_hash ON documents(content_hash);
CREATE INDEX idx_documents_created_at ON documents(created_at DESC);
CREATE INDEX idx_documents_strength ON documents(current_strength DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_documents_last_accessed ON documents(last_accessed_at DESC) WHERE deleted_at IS NULL;

-- Full-text search on documents
CREATE INDEX idx_documents_title_trgm ON documents USING gin(title gin_trgm_ops);

-- Chunks indexes
CREATE INDEX idx_chunks_document_id ON chunks(document_id);
CREATE INDEX idx_chunks_chunk_index ON chunks(document_id, chunk_index);
CREATE INDEX idx_chunks_content_hash ON chunks(content_hash);
CREATE INDEX idx_chunks_activation ON chunks(activation_level DESC);

-- Vector similarity search (if pgvector is installed)
-- CREATE INDEX idx_chunks_embedding ON chunks USING ivfflat (embedding_vector vector_cosine_ops);

-- Full-text search on chunks
CREATE INDEX idx_chunks_content_trgm ON chunks USING gin(content gin_trgm_ops);
CREATE INDEX idx_chunks_topics ON chunks USING gin(topics);
CREATE INDEX idx_chunks_entities ON chunks USING gin(entities);

-- Processing jobs indexes
CREATE INDEX idx_jobs_document_id ON processing_jobs(document_id);
CREATE INDEX idx_jobs_status ON processing_jobs(status);
CREATE INDEX idx_jobs_job_type ON processing_jobs(job_type, status);
CREATE INDEX idx_jobs_created_at ON processing_jobs(created_at DESC);
CREATE INDEX idx_jobs_retry_after ON processing_jobs(retry_after) WHERE retry_after IS NOT NULL;

-- Concepts indexes
CREATE INDEX idx_concepts_name ON concepts(name);
CREATE INDEX idx_concepts_normalized ON concepts(normalized_name);
CREATE INDEX idx_concepts_type ON concepts(concept_type);
CREATE INDEX idx_concepts_parent ON concepts(parent_concept_id);
CREATE INDEX idx_concepts_level ON concepts(level);
CREATE INDEX idx_concepts_path ON concepts(path);
CREATE INDEX idx_concepts_importance ON concepts(importance_score DESC);

-- Full-text search on concepts
CREATE INDEX idx_concepts_name_trgm ON concepts USING gin(name gin_trgm_ops);
CREATE INDEX idx_concepts_desc_trgm ON concepts USING gin(description gin_trgm_ops);

-- Relationships indexes
CREATE INDEX idx_relationships_source ON relationships(source_concept_id);
CREATE INDEX idx_relationships_target ON relationships(target_concept_id);
CREATE INDEX idx_relationships_type ON relationships(relationship_type);
CREATE INDEX idx_relationships_strength ON relationships(strength DESC);
CREATE INDEX idx_relationships_both_concepts ON relationships(source_concept_id, target_concept_id);

-- Embeddings indexes
CREATE INDEX idx_embeddings_entity ON embeddings(entity_type, entity_id);
CREATE INDEX idx_embeddings_model ON embeddings(model_name);

-- Vector similarity search on embeddings (if pgvector is installed)
-- CREATE INDEX idx_embeddings_vector ON embeddings USING ivfflat (vector vector_cosine_ops);

-- Concept mentions indexes
CREATE INDEX idx_mentions_chunk ON concept_mentions(chunk_id);
CREATE INDEX idx_mentions_concept ON concept_mentions(concept_id);
CREATE INDEX idx_mentions_both ON concept_mentions(chunk_id, concept_id);

-- Pathway events indexes
CREATE INDEX idx_events_entity ON pathway_events(entity_type, entity_id);
CREATE INDEX idx_events_type ON pathway_events(event_type);
CREATE INDEX idx_events_created ON pathway_events(created_at DESC);

-- Processing metrics indexes
CREATE INDEX idx_metrics_name ON processing_metrics(metric_name);
CREATE INDEX idx_metrics_category ON processing_metrics(metric_category);
CREATE INDEX idx_metrics_job ON processing_metrics(job_id);
CREATE INDEX idx_metrics_measured ON processing_metrics(measured_at DESC);

-- ============================================================================
-- TRIGGERS FOR AUTOMATIC UPDATES
-- ============================================================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply updated_at trigger to all relevant tables
CREATE TRIGGER update_documents_updated_at BEFORE UPDATE ON documents
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_chunks_updated_at BEFORE UPDATE ON chunks
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_processing_jobs_updated_at BEFORE UPDATE ON processing_jobs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_concepts_updated_at BEFORE UPDATE ON concepts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_relationships_updated_at BEFORE UPDATE ON relationships
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_embeddings_updated_at BEFORE UPDATE ON embeddings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to calculate job duration on completion
CREATE OR REPLACE FUNCTION calculate_job_duration()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.completed_at IS NOT NULL AND NEW.started_at IS NOT NULL THEN
        NEW.duration_seconds = EXTRACT(EPOCH FROM (NEW.completed_at - NEW.started_at));
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER calc_processing_job_duration BEFORE UPDATE ON processing_jobs
    FOR EACH ROW EXECUTE FUNCTION calculate_job_duration();

-- Function to update concept statistics when mentions change
CREATE OR REPLACE FUNCTION update_concept_stats()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE concepts
    SET
        mention_count = (
            SELECT COUNT(*) FROM concept_mentions WHERE concept_id = NEW.concept_id
        ),
        last_mentioned_at = NOW()
    WHERE id = NEW.concept_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_concept_mention_stats AFTER INSERT ON concept_mentions
    FOR EACH ROW EXECUTE FUNCTION update_concept_stats();

-- Function to log pathway events on strength changes
CREATE OR REPLACE FUNCTION log_pathway_strength_change()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.current_strength IS DISTINCT FROM OLD.current_strength THEN
        INSERT INTO pathway_events (entity_type, entity_id, event_type, old_strength, new_strength, triggered_by)
        VALUES ('document', NEW.id, 'strength_change', OLD.current_strength, NEW.current_strength, 'system');
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER log_document_strength_change AFTER UPDATE ON documents
    FOR EACH ROW EXECUTE FUNCTION log_pathway_strength_change();

-- ============================================================================
-- UTILITY VIEWS
-- ============================================================================

-- Active documents view (exclude deleted)
CREATE VIEW active_documents AS
SELECT * FROM documents WHERE deleted_at IS NULL;

COMMENT ON VIEW active_documents IS 'All documents excluding soft-deleted ones';

-- Processing queue view (pending and queued jobs)
CREATE VIEW processing_queue AS
SELECT
    pj.*,
    d.title as document_title,
    d.source_type
FROM processing_jobs pj
JOIN documents d ON pj.document_id = d.id
WHERE pj.status IN ('pending', 'queued')
ORDER BY pj.created_at;

COMMENT ON VIEW processing_queue IS 'Jobs waiting to be processed, ordered by creation time';

-- Strong pathways view (pathways with strength > 0.7)
CREATE VIEW strong_pathways AS
SELECT
    d.id,
    d.title,
    d.current_strength,
    d.access_count,
    d.last_accessed_at,
    d.created_at
FROM documents d
WHERE d.current_strength > 0.7
  AND d.deleted_at IS NULL
ORDER BY d.current_strength DESC;

COMMENT ON VIEW strong_pathways IS 'Documents with strong neural pathway strength (>0.7)';

-- Concept hierarchy view with level information
CREATE VIEW concept_hierarchy AS
SELECT
    c.*,
    parent.name as parent_name,
    (SELECT COUNT(*) FROM concepts WHERE parent_concept_id = c.id) as child_count,
    (SELECT COUNT(*) FROM relationships WHERE source_concept_id = c.id OR target_concept_id = c.id) as total_relationships
FROM concepts c
LEFT JOIN concepts parent ON c.parent_concept_id = parent.id
ORDER BY c.path;

COMMENT ON VIEW concept_hierarchy IS 'Concept hierarchy with parent names and relationship counts';

-- ============================================================================
-- UTILITY FUNCTIONS
-- ============================================================================

-- Function to apply neural decay to document pathways
CREATE OR REPLACE FUNCTION apply_neural_decay(days_elapsed INTEGER DEFAULT 1)
RETURNS TABLE (
    documents_updated INTEGER,
    total_decay_applied DECIMAL
) AS $$
DECLARE
    affected_count INTEGER;
    total_decay DECIMAL;
BEGIN
    WITH updated AS (
        UPDATE documents
        SET
            current_strength = GREATEST(0, current_strength - (decay_rate * days_elapsed)),
            updated_at = NOW()
        WHERE deleted_at IS NULL
          AND current_strength > 0
        RETURNING id, (decay_rate * days_elapsed) as decay_amount
    )
    SELECT COUNT(*), SUM(decay_amount)
    INTO affected_count, total_decay
    FROM updated;

    RETURN QUERY SELECT affected_count, COALESCE(total_decay, 0);
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION apply_neural_decay IS 'Apply temporal decay to all document neural pathways';

-- Function to strengthen pathway on access
CREATE OR REPLACE FUNCTION strengthen_pathway(doc_id UUID, strength_increase DECIMAL DEFAULT 0.1)
RETURNS void AS $$
BEGIN
    UPDATE documents
    SET
        current_strength = LEAST(1.0, current_strength + strength_increase),
        last_accessed_at = NOW(),
        access_count = access_count + 1,
        updated_at = NOW()
    WHERE id = doc_id;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION strengthen_pathway IS 'Increase neural pathway strength when document is accessed';

-- Function to get related concepts (all relationship types)
CREATE OR REPLACE FUNCTION get_related_concepts(concept_id_param UUID, min_strength DECIMAL DEFAULT 0.3)
RETURNS TABLE (
    concept_id UUID,
    concept_name VARCHAR,
    relationship_type relationship_type,
    strength DECIMAL,
    direction VARCHAR  -- 'outgoing' or 'incoming'
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        c.id,
        c.name,
        r.relationship_type,
        r.strength,
        'outgoing'::VARCHAR as direction
    FROM relationships r
    JOIN concepts c ON r.target_concept_id = c.id
    WHERE r.source_concept_id = concept_id_param
      AND r.strength >= min_strength

    UNION ALL

    SELECT
        c.id,
        c.name,
        r.relationship_type,
        r.strength,
        'incoming'::VARCHAR as direction
    FROM relationships r
    JOIN concepts c ON r.source_concept_id = c.id
    WHERE r.target_concept_id = concept_id_param
      AND r.strength >= min_strength

    ORDER BY strength DESC;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION get_related_concepts IS 'Get all concepts related to a given concept, with minimum strength filter';

-- Function to find documents by concept
CREATE OR REPLACE FUNCTION find_documents_by_concept(concept_name_param VARCHAR)
RETURNS TABLE (
    document_id UUID,
    document_title VARCHAR,
    mention_count BIGINT,
    avg_confidence DECIMAL
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        d.id,
        d.title,
        COUNT(cm.id) as mention_count,
        AVG(cm.confidence) as avg_confidence
    FROM documents d
    JOIN chunks ch ON ch.document_id = d.id
    JOIN concept_mentions cm ON cm.chunk_id = ch.id
    JOIN concepts c ON cm.concept_id = c.id
    WHERE c.normalized_name = LOWER(concept_name_param)
      AND d.deleted_at IS NULL
    GROUP BY d.id, d.title
    ORDER BY mention_count DESC, avg_confidence DESC;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION find_documents_by_concept IS 'Find all documents that mention a specific concept';

-- ============================================================================
-- SCHEMA VALIDATION
-- ============================================================================

-- Verify all tables exist
DO $$
DECLARE
    table_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO table_count
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_type = 'BASE TABLE'
      AND table_name IN (
          'documents', 'chunks', 'processing_jobs', 'concepts',
          'relationships', 'embeddings', 'document_chunks',
          'concept_mentions', 'pathway_events', 'processing_metrics'
      );

    IF table_count = 10 THEN
        RAISE NOTICE 'Schema initialization successful: All 10 tables created';
    ELSE
        RAISE WARNING 'Schema initialization incomplete: Only % of 10 tables created', table_count;
    END IF;
END $$;

-- ============================================================================
-- END OF SCHEMA
-- ============================================================================