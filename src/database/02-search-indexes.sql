-- ============================================================================
-- Search Optimization Migration - SYNAP-57
-- ============================================================================
-- Adds full-text search capabilities with tsvector columns and GIN indexes
-- for optimal search performance
-- ============================================================================

-- Enable required extensions (if not already enabled)
CREATE EXTENSION IF NOT EXISTS pg_trgm;  -- Trigram similarity for fuzzy search
CREATE EXTENSION IF NOT EXISTS btree_gin;  -- GIN indexes on btree types

-- ============================================================================
-- ADD TSVECTOR COLUMNS FOR FULL-TEXT SEARCH
-- ============================================================================

-- Add tsvector column to documents for title search
ALTER TABLE documents
ADD COLUMN IF NOT EXISTS title_tsv tsvector
GENERATED ALWAYS AS (to_tsvector('english', coalesce(title, ''))) STORED;

COMMENT ON COLUMN documents.title_tsv IS 'Full-text search vector for document titles';

-- Add tsvector column to chunks for content search
ALTER TABLE chunks
ADD COLUMN IF NOT EXISTS content_tsv tsvector
GENERATED ALWAYS AS (to_tsvector('english', coalesce(content, ''))) STORED;

COMMENT ON COLUMN chunks.content_tsv IS 'Full-text search vector for chunk content';

-- Add tsvector column to concepts for name and description search
ALTER TABLE concepts
ADD COLUMN IF NOT EXISTS search_tsv tsvector
GENERATED ALWAYS AS (
    to_tsvector('english', coalesce(name, '') || ' ' || coalesce(description, ''))
) STORED;

COMMENT ON COLUMN concepts.search_tsv IS 'Full-text search vector for concept names and descriptions';

-- ============================================================================
-- CREATE GIN INDEXES FOR FAST FULL-TEXT SEARCH
-- ============================================================================

-- Index for document title search
CREATE INDEX IF NOT EXISTS idx_documents_title_tsv
ON documents USING gin(title_tsv);

COMMENT ON INDEX idx_documents_title_tsv IS 'GIN index for fast full-text search on document titles';

-- Index for chunk content search
CREATE INDEX IF NOT EXISTS idx_chunks_content_tsv
ON chunks USING gin(content_tsv);

COMMENT ON INDEX idx_chunks_content_tsv IS 'GIN index for fast full-text search on chunk content';

-- Index for concept search
CREATE INDEX IF NOT EXISTS idx_concepts_search_tsv
ON concepts USING gin(search_tsv);

COMMENT ON INDEX idx_concepts_search_tsv IS 'GIN index for fast full-text search on concepts';

-- ============================================================================
-- ADDITIONAL TRIGRAM INDEXES FOR FUZZY SEARCH
-- ============================================================================

-- These already exist in the base schema, but included here for completeness

-- Trigram index for fuzzy document title search
CREATE INDEX IF NOT EXISTS idx_documents_title_trgm
ON documents USING gin(title gin_trgm_ops)
WHERE deleted_at IS NULL;

-- Trigram index for fuzzy chunk content search
CREATE INDEX IF NOT EXISTS idx_chunks_content_trgm
ON chunks USING gin(content gin_trgm_ops);

-- Trigram index for fuzzy concept name search
CREATE INDEX IF NOT EXISTS idx_concepts_name_trgm
ON concepts USING gin(name gin_trgm_ops);

-- ============================================================================
-- CREATE COMPOSITE INDEXES FOR COMMON SEARCH PATTERNS
-- ============================================================================

-- Index for filtered document searches (by source type and status)
CREATE INDEX IF NOT EXISTS idx_documents_search_filtered
ON documents(source_type, status, current_strength DESC)
WHERE deleted_at IS NULL;

COMMENT ON INDEX idx_documents_search_filtered IS 'Composite index for filtered document searches';

-- Index for chunk searches with document join
CREATE INDEX IF NOT EXISTS idx_chunks_search_with_doc
ON chunks(document_id, activation_level DESC);

COMMENT ON INDEX idx_chunks_search_with_doc IS 'Composite index for chunk searches with document joins';

-- ============================================================================
-- CREATE HELPER FUNCTIONS FOR SEARCH
-- ============================================================================

-- Function to search documents with highlighting
CREATE OR REPLACE FUNCTION search_documents_with_highlight(
    search_query TEXT,
    max_results INTEGER DEFAULT 20
)
RETURNS TABLE (
    document_id UUID,
    title VARCHAR,
    headline TEXT,
    rank REAL,
    source_type document_type,
    created_at TIMESTAMPTZ
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        d.id,
        d.title,
        ts_headline(
            'english',
            d.title,
            plainto_tsquery('english', search_query),
            'MaxWords=50, MinWords=25'
        ) as headline,
        ts_rank(d.title_tsv, plainto_tsquery('english', search_query)) as rank,
        d.source_type,
        d.created_at
    FROM documents d
    WHERE
        d.deleted_at IS NULL
        AND d.title_tsv @@ plainto_tsquery('english', search_query)
    ORDER BY rank DESC, d.created_at DESC
    LIMIT max_results;
END;
$$ LANGUAGE plpgsql STABLE;

COMMENT ON FUNCTION search_documents_with_highlight IS 'Search documents with result highlighting';

-- Function to search chunks with context
CREATE OR REPLACE FUNCTION search_chunks_with_context(
    search_query TEXT,
    max_results INTEGER DEFAULT 20,
    min_rank REAL DEFAULT 0.1
)
RETURNS TABLE (
    chunk_id UUID,
    document_id UUID,
    document_title VARCHAR,
    content_excerpt TEXT,
    rank REAL,
    chunk_index INTEGER
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        c.id,
        c.document_id,
        d.title,
        ts_headline(
            'english',
            c.content,
            plainto_tsquery('english', search_query),
            'MaxWords=50, MinWords=25, StartSel=<b>, StopSel=</b>'
        ) as content_excerpt,
        ts_rank(c.content_tsv, plainto_tsquery('english', search_query)) as rank,
        c.chunk_index
    FROM chunks c
    JOIN documents d ON c.document_id = d.id
    WHERE
        d.deleted_at IS NULL
        AND c.content_tsv @@ plainto_tsquery('english', search_query)
        AND ts_rank(c.content_tsv, plainto_tsquery('english', search_query)) >= min_rank
    ORDER BY rank DESC, d.created_at DESC, c.chunk_index ASC
    LIMIT max_results;
END;
$$ LANGUAGE plpgsql STABLE;

COMMENT ON FUNCTION search_chunks_with_context IS 'Search chunks with highlighted excerpts and context';

-- Function for combined document and chunk search
CREATE OR REPLACE FUNCTION search_all_content(
    search_query TEXT,
    max_results INTEGER DEFAULT 20
)
RETURNS TABLE (
    result_type VARCHAR,
    result_id UUID,
    document_id UUID,
    title VARCHAR,
    excerpt TEXT,
    rank REAL,
    created_at TIMESTAMPTZ
) AS $$
BEGIN
    RETURN QUERY
    -- Search documents
    SELECT
        'document'::VARCHAR as result_type,
        d.id as result_id,
        d.id as document_id,
        d.title,
        LEFT(d.title, 200) as excerpt,
        ts_rank(d.title_tsv, plainto_tsquery('english', search_query)) as rank,
        d.created_at
    FROM documents d
    WHERE
        d.deleted_at IS NULL
        AND d.title_tsv @@ plainto_tsquery('english', search_query)

    UNION ALL

    -- Search chunks
    SELECT
        'chunk'::VARCHAR as result_type,
        c.id as result_id,
        c.document_id,
        d.title,
        ts_headline(
            'english',
            c.content,
            plainto_tsquery('english', search_query),
            'MaxWords=50, MinWords=25'
        ) as excerpt,
        ts_rank(c.content_tsv, plainto_tsquery('english', search_query)) as rank,
        d.created_at
    FROM chunks c
    JOIN documents d ON c.document_id = d.id
    WHERE
        d.deleted_at IS NULL
        AND c.content_tsv @@ plainto_tsquery('english', search_query)

    ORDER BY rank DESC, created_at DESC
    LIMIT max_results;
END;
$$ LANGUAGE plpgsql STABLE;

COMMENT ON FUNCTION search_all_content IS 'Combined search across documents and chunks';

-- ============================================================================
-- CREATE VIEW FOR SEARCH STATISTICS
-- ============================================================================

CREATE OR REPLACE VIEW search_statistics AS
SELECT
    'documents_with_tsv'::VARCHAR as metric,
    COUNT(*) as count
FROM documents
WHERE title_tsv IS NOT NULL AND deleted_at IS NULL

UNION ALL

SELECT
    'chunks_with_tsv'::VARCHAR as metric,
    COUNT(*) as count
FROM chunks
WHERE content_tsv IS NOT NULL

UNION ALL

SELECT
    'concepts_with_tsv'::VARCHAR as metric,
    COUNT(*) as count
FROM concepts
WHERE search_tsv IS NOT NULL;

COMMENT ON VIEW search_statistics IS 'Statistics about searchable content';

-- ============================================================================
-- VERIFY INDEXES CREATED
-- ============================================================================

DO $$
DECLARE
    index_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO index_count
    FROM pg_indexes
    WHERE schemaname = 'public'
    AND indexname LIKE '%_tsv' OR indexname LIKE '%_trgm';

    IF index_count >= 6 THEN
        RAISE NOTICE 'Search indexes created successfully: % indexes', index_count;
    ELSE
        RAISE WARNING 'Search index creation incomplete: Only % indexes created', index_count;
    END IF;
END $$;

-- ============================================================================
-- END OF SEARCH MIGRATION
-- ============================================================================
