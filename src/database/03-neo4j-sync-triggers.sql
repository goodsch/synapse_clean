-- ============================================================================
-- Neo4j Synchronization Triggers - Bidirectional Sync
-- ============================================================================
-- Manages PostgreSQL ↔ Neo4j synchronization for concepts and relationships
-- Implements async queue-based sync for reliability and performance
-- ============================================================================

-- ============================================================================
-- SYNC QUEUE TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS neo4j_sync_queue (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- Operation details
    operation VARCHAR(50) NOT NULL,      -- CREATE_CONCEPT, UPDATE_CONCEPT, CREATE_RELATIONSHIP, etc.
    entity_type VARCHAR(50) NOT NULL,    -- concept, relationship, document, chunk
    entity_id UUID NOT NULL,

    -- Sync data
    data JSONB NOT NULL,                 -- Entity data to sync
    priority INTEGER DEFAULT 5,          -- 1=high, 5=normal, 10=low

    -- Status tracking
    status VARCHAR(20) DEFAULT 'pending',  -- pending, processing, completed, failed
    created_at TIMESTAMPTZ DEFAULT NOW(),
    processing_started_at TIMESTAMPTZ,
    processed_at TIMESTAMPTZ,

    -- Error handling
    error TEXT,
    retry_count INTEGER DEFAULT 0,
    max_retries INTEGER DEFAULT 3,
    retry_after TIMESTAMPTZ,

    -- Constraints
    CONSTRAINT valid_priority CHECK (priority >= 1 AND priority <= 10),
    CONSTRAINT valid_retry_count CHECK (retry_count >= 0)
);

COMMENT ON TABLE neo4j_sync_queue IS 'Queue for asynchronous PostgreSQL→Neo4j synchronization';

-- Indexes for sync queue
CREATE INDEX idx_sync_queue_unprocessed
ON neo4j_sync_queue(priority ASC, created_at ASC)
WHERE status = 'pending';

CREATE INDEX idx_sync_queue_retry
ON neo4j_sync_queue(retry_after)
WHERE status = 'pending' AND retry_after IS NOT NULL;

CREATE INDEX idx_sync_queue_entity
ON neo4j_sync_queue(entity_type, entity_id);

-- ============================================================================
-- CONCEPT SYNCHRONIZATION TRIGGERS
-- ============================================================================

-- Function to sync concept creation to Neo4j
CREATE OR REPLACE FUNCTION sync_concept_to_neo4j()
RETURNS TRIGGER AS $$
BEGIN
    -- Insert into Neo4j sync queue with concept data
    INSERT INTO neo4j_sync_queue (
        operation,
        entity_type,
        entity_id,
        priority,
        data
    ) VALUES (
        CASE
            WHEN TG_OP = 'INSERT' THEN 'CREATE_CONCEPT'
            WHEN TG_OP = 'UPDATE' THEN 'UPDATE_CONCEPT'
        END,
        'concept',
        NEW.id,
        2,  -- High priority for concept operations
        jsonb_build_object(
            'id', NEW.id::text,
            'name', NEW.name,
            'normalized_name', NEW.normalized_name,
            'concept_type', NEW.concept_type,
            'level', NEW.level,
            'path', NEW.path,
            'description', NEW.description,
            'definition', NEW.definition,
            'importance_score', NEW.importance_score,
            'confidence_score', NEW.confidence_score,
            'mention_count', NEW.mention_count,
            'document_count', NEW.document_count,
            'relationship_count', NEW.relationship_count,
            'created_at', NEW.created_at,
            'updated_at', NEW.updated_at
        )
    );

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for concept INSERT
CREATE TRIGGER concept_insert_to_neo4j
AFTER INSERT ON concepts
FOR EACH ROW
EXECUTE FUNCTION sync_concept_to_neo4j();

-- Trigger for concept UPDATE (only if significant fields changed)
CREATE TRIGGER concept_update_to_neo4j
AFTER UPDATE ON concepts
FOR EACH ROW
WHEN (
    NEW.name IS DISTINCT FROM OLD.name OR
    NEW.importance_score IS DISTINCT FROM OLD.importance_score OR
    NEW.confidence_score IS DISTINCT FROM OLD.confidence_score OR
    NEW.relationship_count IS DISTINCT FROM OLD.relationship_count
)
EXECUTE FUNCTION sync_concept_to_neo4j();

-- ============================================================================
-- RELATIONSHIP SYNCHRONIZATION TRIGGERS
-- ============================================================================

-- Function to sync relationship creation to Neo4j
CREATE OR REPLACE FUNCTION sync_relationship_to_neo4j()
RETURNS TRIGGER AS $$
DECLARE
    rel_category TEXT;
BEGIN
    -- Determine relationship category
    rel_category := CASE NEW.relationship_type
        WHEN 'kind_of', 'part_of' THEN 'hierarchical'
        WHEN 'precedes' THEN 'sequential'
        WHEN 'depends_on' THEN 'dependency'
        WHEN 'supports', 'contradicts' THEN 'evidential'
        WHEN 'analog_to', 'exemplifies' THEN 'analogical'
        WHEN 'implemented_by', 'maps_to' THEN 'implementation'
        WHEN 'co_occurs_with' THEN 'statistical'
        ELSE 'general'
    END;

    -- Insert into Neo4j sync queue with relationship data
    INSERT INTO neo4j_sync_queue (
        operation,
        entity_type,
        entity_id,
        priority,
        data
    ) VALUES (
        CASE
            WHEN TG_OP = 'INSERT' THEN 'CREATE_RELATIONSHIP'
            WHEN TG_OP = 'UPDATE' THEN 'UPDATE_RELATIONSHIP'
        END,
        'relationship',
        NEW.id,
        3,  -- Medium-high priority for relationships
        jsonb_build_object(
            'id', NEW.id::text,
            'source_concept_id', NEW.source_concept_id::text,
            'target_concept_id', NEW.target_concept_id::text,
            'relationship_type', NEW.relationship_type,
            'category', rel_category,
            'strength', NEW.strength,
            'confidence', NEW.confidence,
            'decay_rate', NEW.decay_rate,
            'evidence_count', NEW.evidence_count,
            'context', NEW.context,
            'created_at', NEW.created_at,
            'updated_at', NEW.updated_at
        )
    );

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for relationship INSERT
CREATE TRIGGER relationship_insert_to_neo4j
AFTER INSERT ON relationships
FOR EACH ROW
EXECUTE FUNCTION sync_relationship_to_neo4j();

-- Trigger for relationship UPDATE (only if significant fields changed)
CREATE TRIGGER relationship_update_to_neo4j
AFTER UPDATE ON relationships
FOR EACH ROW
WHEN (
    NEW.strength IS DISTINCT FROM OLD.strength OR
    NEW.confidence IS DISTINCT FROM OLD.confidence OR
    NEW.evidence_count IS DISTINCT FROM OLD.evidence_count
)
EXECUTE FUNCTION sync_relationship_to_neo4j();

-- ============================================================================
-- DOCUMENT/CHUNK SYNCHRONIZATION TRIGGERS
-- ============================================================================

-- Function to sync document to Neo4j
CREATE OR REPLACE FUNCTION sync_document_to_neo4j()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO neo4j_sync_queue (
        operation,
        entity_type,
        entity_id,
        priority,
        data
    ) VALUES (
        'CREATE_DOCUMENT',
        'document',
        NEW.id,
        5,  -- Normal priority for documents
        jsonb_build_object(
            'id', NEW.id::text,
            'title', NEW.title,
            'source_type', NEW.source_type,
            'source_url', NEW.source_url,
            'current_strength', NEW.current_strength,
            'decay_rate', NEW.decay_rate,
            'created_at', NEW.created_at
        )
    );

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for document INSERT
CREATE TRIGGER document_insert_to_neo4j
AFTER INSERT ON documents
FOR EACH ROW
WHERE NEW.status = 'complete'  -- Only sync completed documents
EXECUTE FUNCTION sync_document_to_neo4j();

-- ============================================================================
-- REVERSE SYNC: Neo4j → PostgreSQL
-- ============================================================================

-- Table to track Neo4j updates that need to sync back to PostgreSQL
CREATE TABLE IF NOT EXISTS neo4j_updates_queue (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- Update details
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID NOT NULL,
    update_type VARCHAR(50) NOT NULL,  -- strength_update, stats_update, deletion

    -- Update data
    data JSONB NOT NULL,

    -- Status tracking
    status VARCHAR(20) DEFAULT 'pending',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    processed_at TIMESTAMPTZ,
    error TEXT
);

COMMENT ON TABLE neo4j_updates_queue IS 'Queue for Neo4j→PostgreSQL synchronization (reverse sync)';

CREATE INDEX idx_neo4j_updates_unprocessed
ON neo4j_updates_queue(created_at)
WHERE status = 'pending';

-- Function to process Neo4j strength updates
CREATE OR REPLACE FUNCTION apply_neo4j_strength_update(
    p_entity_type VARCHAR,
    p_entity_id UUID,
    p_new_strength DECIMAL
)
RETURNS BOOLEAN AS $$
BEGIN
    IF p_entity_type = 'relationship' THEN
        UPDATE relationships
        SET strength = p_new_strength,
            updated_at = NOW()
        WHERE id = p_entity_id;

        RETURN FOUND;

    ELSIF p_entity_type = 'document' THEN
        UPDATE documents
        SET current_strength = p_new_strength,
            updated_at = NOW()
        WHERE id = p_entity_id;

        RETURN FOUND;

    ELSE
        RAISE EXCEPTION 'Unknown entity type: %', p_entity_type;
    END IF;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION apply_neo4j_strength_update IS 'Apply strength updates from Neo4j decay operations';

-- ============================================================================
-- SYNC MONITORING AND MAINTENANCE
-- ============================================================================

-- View for sync queue status
CREATE OR REPLACE VIEW sync_queue_status AS
SELECT
    status,
    entity_type,
    COUNT(*) AS count,
    MAX(created_at) AS latest_created,
    AVG(EXTRACT(EPOCH FROM (COALESCE(processed_at, NOW()) - created_at))) AS avg_processing_time_seconds
FROM neo4j_sync_queue
GROUP BY status, entity_type
ORDER BY status, entity_type;

COMMENT ON VIEW sync_queue_status IS 'Monitor Neo4j sync queue health';

-- View for failed sync operations
CREATE OR REPLACE VIEW failed_sync_operations AS
SELECT
    id,
    operation,
    entity_type,
    entity_id,
    error,
    retry_count,
    max_retries,
    created_at,
    retry_after
FROM neo4j_sync_queue
WHERE status = 'failed' OR (status = 'pending' AND retry_count >= max_retries)
ORDER BY created_at DESC;

COMMENT ON VIEW failed_sync_operations IS 'Track failed sync operations requiring attention';

-- Function to cleanup old sync queue entries
CREATE OR REPLACE FUNCTION cleanup_old_sync_queue(days_to_keep INTEGER DEFAULT 7)
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM neo4j_sync_queue
    WHERE status = 'completed'
      AND processed_at < NOW() - INTERVAL '1 day' * days_to_keep;

    GET DIAGNOSTICS deleted_count = ROW_COUNT;

    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION cleanup_old_sync_queue IS 'Remove old completed sync queue entries';

-- Function to retry failed sync operations
CREATE OR REPLACE FUNCTION retry_failed_sync_operations()
RETURNS INTEGER AS $$
DECLARE
    updated_count INTEGER;
BEGIN
    UPDATE neo4j_sync_queue
    SET status = 'pending',
        retry_count = retry_count + 1,
        retry_after = NOW() + INTERVAL '5 minutes' * (retry_count + 1),
        error = NULL
    WHERE status = 'failed'
      AND retry_count < max_retries
      AND (retry_after IS NULL OR retry_after < NOW());

    GET DIAGNOSTICS updated_count = ROW_COUNT;

    RETURN updated_count;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION retry_failed_sync_operations IS 'Reset failed operations for retry';

-- ============================================================================
-- SYNC STATISTICS
-- ============================================================================

CREATE OR REPLACE VIEW sync_statistics AS
SELECT
    'total_pending'::TEXT AS metric,
    COUNT(*)::BIGINT AS value
FROM neo4j_sync_queue
WHERE status = 'pending'

UNION ALL

SELECT
    'total_failed'::TEXT AS metric,
    COUNT(*)::BIGINT AS value
FROM neo4j_sync_queue
WHERE status = 'failed'

UNION ALL

SELECT
    'total_completed_24h'::TEXT AS metric,
    COUNT(*)::BIGINT AS value
FROM neo4j_sync_queue
WHERE status = 'completed'
  AND processed_at > NOW() - INTERVAL '24 hours'

UNION ALL

SELECT
    'avg_processing_time_seconds'::TEXT AS metric,
    ROUND(AVG(EXTRACT(EPOCH FROM (processed_at - processing_started_at)))::numeric, 2)::BIGINT AS value
FROM neo4j_sync_queue
WHERE status = 'completed'
  AND processed_at > NOW() - INTERVAL '24 hours'
  AND processing_started_at IS NOT NULL;

COMMENT ON VIEW sync_statistics IS 'Real-time sync queue statistics';

-- ============================================================================
-- INITIAL SYNC HELPERS
-- ============================================================================

-- Function to queue all existing concepts for initial sync
CREATE OR REPLACE FUNCTION queue_all_concepts_for_sync()
RETURNS INTEGER AS $$
DECLARE
    queued_count INTEGER;
BEGIN
    INSERT INTO neo4j_sync_queue (operation, entity_type, entity_id, priority, data)
    SELECT
        'CREATE_CONCEPT',
        'concept',
        c.id,
        5,  -- Normal priority for bulk sync
        jsonb_build_object(
            'id', c.id::text,
            'name', c.name,
            'normalized_name', c.normalized_name,
            'concept_type', c.concept_type,
            'level', c.level,
            'path', c.path,
            'importance_score', c.importance_score,
            'confidence_score', c.confidence_score
        )
    FROM concepts c
    WHERE NOT EXISTS (
        SELECT 1 FROM neo4j_sync_queue nsq
        WHERE nsq.entity_type = 'concept'
          AND nsq.entity_id = c.id
          AND nsq.status IN ('pending', 'processing')
    );

    GET DIAGNOSTICS queued_count = ROW_COUNT;

    RETURN queued_count;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION queue_all_concepts_for_sync IS 'Queue all existing concepts for initial Neo4j sync';

-- Function to queue all existing relationships for initial sync
CREATE OR REPLACE FUNCTION queue_all_relationships_for_sync()
RETURNS INTEGER AS $$
DECLARE
    queued_count INTEGER;
BEGIN
    INSERT INTO neo4j_sync_queue (operation, entity_type, entity_id, priority, data)
    SELECT
        'CREATE_RELATIONSHIP',
        'relationship',
        r.id,
        5,
        jsonb_build_object(
            'id', r.id::text,
            'source_concept_id', r.source_concept_id::text,
            'target_concept_id', r.target_concept_id::text,
            'relationship_type', r.relationship_type,
            'strength', r.strength,
            'confidence', r.confidence,
            'decay_rate', r.decay_rate
        )
    FROM relationships r
    WHERE NOT EXISTS (
        SELECT 1 FROM neo4j_sync_queue nsq
        WHERE nsq.entity_type = 'relationship'
          AND nsq.entity_id = r.id
          AND nsq.status IN ('pending', 'processing')
    );

    GET DIAGNOSTICS queued_count = ROW_COUNT;

    RETURN queued_count;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION queue_all_relationships_for_sync IS 'Queue all existing relationships for initial Neo4j sync';

-- ============================================================================
-- VERIFICATION
-- ============================================================================

DO $$
DECLARE
    trigger_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO trigger_count
    FROM pg_trigger
    WHERE tgname LIKE '%_to_neo4j';

    IF trigger_count >= 3 THEN
        RAISE NOTICE 'Neo4j sync triggers installed successfully: % triggers', trigger_count;
    ELSE
        RAISE WARNING 'Neo4j sync trigger installation incomplete: Only % triggers found', trigger_count;
    END IF;
END $$;

-- ============================================================================
-- END OF NEO4J SYNC TRIGGERS
-- ============================================================================
