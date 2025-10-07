-- ============================================================================
-- Logseq Sync Mappings Table
-- ============================================================================
-- Purpose: Track synchronization state between Logseq and Synapse
-- Features: Checksum-based change detection, timestamp watermarks
-- ============================================================================

CREATE TABLE IF NOT EXISTS sync_mappings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- Entity identification
    entity_type VARCHAR(50) NOT NULL,  -- 'page' or 'block'
    entity_id VARCHAR(255) NOT NULL,   -- Logseq UUID

    -- Sync state
    content_checksum VARCHAR(64) NOT NULL,  -- SHA-256 hash for change detection
    last_sync_at TIMESTAMPTZ NOT NULL,

    -- Synapse mapping
    synapse_document_id UUID REFERENCES documents(id) ON DELETE CASCADE,
    synapse_chunk_id UUID REFERENCES chunks(id) ON DELETE CASCADE,

    -- Metadata (stores content snapshot for delta encoding)
    metadata JSONB DEFAULT '{}'::jsonb,

    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    -- Constraints
    CONSTRAINT unique_entity_mapping UNIQUE (entity_type, entity_id),
    CONSTRAINT valid_entity_type CHECK (entity_type IN ('page', 'block'))
);

COMMENT ON TABLE sync_mappings IS 'Tracks Logseq sync state with checksum-based change detection';
COMMENT ON COLUMN sync_mappings.content_checksum IS 'SHA-256 hash of content for change detection';
COMMENT ON COLUMN sync_mappings.last_sync_at IS 'Timestamp watermark for incremental sync';
COMMENT ON COLUMN sync_mappings.metadata IS 'Stores content snapshot for delta encoding';

-- Indexes for performance
CREATE INDEX idx_sync_mappings_entity ON sync_mappings(entity_type, entity_id);
CREATE INDEX idx_sync_mappings_checksum ON sync_mappings(content_checksum);
CREATE INDEX idx_sync_mappings_last_sync ON sync_mappings(last_sync_at DESC);
CREATE INDEX idx_sync_mappings_synapse_doc ON sync_mappings(synapse_document_id) WHERE synapse_document_id IS NOT NULL;
CREATE INDEX idx_sync_mappings_synapse_chunk ON sync_mappings(synapse_chunk_id) WHERE synapse_chunk_id IS NOT NULL;

-- Trigger for updated_at
CREATE TRIGGER update_sync_mappings_updated_at BEFORE UPDATE ON sync_mappings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Utility function: Get sync checkpoint
CREATE OR REPLACE FUNCTION get_sync_checkpoint(
    p_entity_type VARCHAR,
    p_entity_id VARCHAR
)
RETURNS TABLE (
    content_checksum VARCHAR,
    last_sync_at TIMESTAMPTZ,
    synapse_document_id UUID,
    metadata JSONB
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        sm.content_checksum,
        sm.last_sync_at,
        sm.synapse_document_id,
        sm.metadata
    FROM sync_mappings sm
    WHERE sm.entity_type = p_entity_type
      AND sm.entity_id = p_entity_id;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION get_sync_checkpoint IS 'Retrieve sync checkpoint for an entity';

-- Utility function: Update sync checkpoint
CREATE OR REPLACE FUNCTION update_sync_checkpoint(
    p_entity_type VARCHAR,
    p_entity_id VARCHAR,
    p_content_checksum VARCHAR,
    p_synapse_document_id UUID DEFAULT NULL,
    p_synapse_chunk_id UUID DEFAULT NULL,
    p_metadata JSONB DEFAULT '{}'::jsonb
)
RETURNS UUID AS $$
DECLARE
    v_checkpoint_id UUID;
BEGIN
    INSERT INTO sync_mappings (
        entity_type,
        entity_id,
        content_checksum,
        last_sync_at,
        synapse_document_id,
        synapse_chunk_id,
        metadata
    ) VALUES (
        p_entity_type,
        p_entity_id,
        p_content_checksum,
        NOW(),
        p_synapse_document_id,
        p_synapse_chunk_id,
        p_metadata
    )
    ON CONFLICT (entity_type, entity_id)
    DO UPDATE SET
        content_checksum = p_content_checksum,
        last_sync_at = NOW(),
        synapse_document_id = COALESCE(p_synapse_document_id, sync_mappings.synapse_document_id),
        synapse_chunk_id = COALESCE(p_synapse_chunk_id, sync_mappings.synapse_chunk_id),
        metadata = p_metadata,
        updated_at = NOW()
    RETURNING id INTO v_checkpoint_id;

    RETURN v_checkpoint_id;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION update_sync_checkpoint IS 'Upsert sync checkpoint for an entity';

-- Utility function: Detect changed entities
CREATE OR REPLACE FUNCTION detect_changed_entities(
    p_entity_checksums JSONB  -- Array of {entity_type, entity_id, checksum}
)
RETURNS TABLE (
    entity_type VARCHAR,
    entity_id VARCHAR,
    status VARCHAR,  -- 'changed', 'unchanged', 'new'
    old_checksum VARCHAR,
    new_checksum VARCHAR
) AS $$
BEGIN
    RETURN QUERY
    WITH input_entities AS (
        SELECT
            (item->>'entity_type')::VARCHAR as entity_type,
            (item->>'entity_id')::VARCHAR as entity_id,
            (item->>'checksum')::VARCHAR as new_checksum
        FROM jsonb_array_elements(p_entity_checksums) as item
    )
    SELECT
        ie.entity_type,
        ie.entity_id,
        CASE
            WHEN sm.id IS NULL THEN 'new'
            WHEN sm.content_checksum != ie.new_checksum THEN 'changed'
            ELSE 'unchanged'
        END as status,
        sm.content_checksum as old_checksum,
        ie.new_checksum
    FROM input_entities ie
    LEFT JOIN sync_mappings sm
        ON sm.entity_type = ie.entity_type
        AND sm.entity_id = ie.entity_id;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION detect_changed_entities IS 'Detect changed/new/unchanged entities based on checksums';

-- Utility view: Recent sync activity
CREATE VIEW recent_sync_activity AS
SELECT
    sm.entity_type,
    sm.entity_id,
    sm.content_checksum,
    sm.last_sync_at,
    d.title as synapse_document_title,
    c.content as synapse_chunk_content,
    sm.metadata
FROM sync_mappings sm
LEFT JOIN documents d ON sm.synapse_document_id = d.id
LEFT JOIN chunks c ON sm.synapse_chunk_id = c.id
ORDER BY sm.last_sync_at DESC
LIMIT 100;

COMMENT ON VIEW recent_sync_activity IS 'Most recent 100 sync operations';

-- Validation
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_name = 'sync_mappings'
    ) THEN
        RAISE NOTICE 'Logseq sync_mappings table created successfully';
    ELSE
        RAISE WARNING 'Failed to create sync_mappings table';
    END IF;
END $$;
