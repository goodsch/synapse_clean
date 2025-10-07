#!/usr/bin/env python3
"""
Database Schema Initialization Script for Synapse Cortex

Creates all PostgreSQL tables needed for the application using asyncpg.
Schema matches the Pydantic models in src/cortex/models/content.py
"""

import asyncio
import asyncpg
import os
import sys
from datetime import datetime
from typing import List, Dict

# Database configuration
DB_CONFIG = {
    "host": os.getenv("POSTGRES_HOST", "localhost"),
    "port": int(os.getenv("POSTGRES_PORT", "5432")),
    "database": os.getenv("POSTGRES_DB", "synapse"),
    "user": os.getenv("POSTGRES_USER", "cortex"),
    "password": os.getenv("DB_PASSWORD", "cortex_secure_2024"),
}

# SQL schema definitions
SCHEMA_DEFINITIONS = """
-- Documents table
CREATE TABLE IF NOT EXISTS documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(500) NOT NULL,
    content TEXT NOT NULL,
    source_type VARCHAR(50) NOT NULL,
    source_uri VARCHAR(2000),
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    processed BOOLEAN DEFAULT FALSE,
    chunk_count INTEGER DEFAULT 0,
    word_count INTEGER,
    language VARCHAR(50)
);

-- Chunks table
CREATE TABLE IF NOT EXISTS chunks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    chunk_index INTEGER NOT NULL,
    token_count INTEGER NOT NULL DEFAULT 0,
    start_char INTEGER NOT NULL DEFAULT 0,
    end_char INTEGER NOT NULL,
    embedding_id VARCHAR(255),
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chunks_char_positions CHECK (start_char < end_char),
    CONSTRAINT chunks_index_positive CHECK (chunk_index >= 0)
);

-- Concepts table
CREATE TABLE IF NOT EXISTS concepts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    label VARCHAR(200) NOT NULL,
    concept_type VARCHAR(50) NOT NULL,
    level INTEGER NOT NULL DEFAULT 0,
    confidence NUMERIC(5,4) NOT NULL,
    frequency INTEGER DEFAULT 1,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT concepts_level_range CHECK (level >= 0 AND level <= 10),
    CONSTRAINT concepts_confidence_range CHECK (confidence >= 0 AND confidence <= 1),
    CONSTRAINT concepts_frequency_positive CHECK (frequency >= 1)
);

-- Relationships table
CREATE TABLE IF NOT EXISTS relationships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_id UUID NOT NULL REFERENCES concepts(id) ON DELETE CASCADE,
    target_id UUID NOT NULL REFERENCES concepts(id) ON DELETE CASCADE,
    relationship_type VARCHAR(50) NOT NULL,
    strength NUMERIC(5,4) NOT NULL,
    confidence NUMERIC(5,4) NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT relationships_different_nodes CHECK (source_id != target_id),
    CONSTRAINT relationships_strength_range CHECK (strength >= 0 AND strength <= 1),
    CONSTRAINT relationships_confidence_range CHECK (confidence >= 0 AND confidence <= 1)
);

-- Processing jobs table
CREATE TABLE IF NOT EXISTS processing_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    status VARCHAR(50) NOT NULL DEFAULT 'pending',
    progress NUMERIC(5,2) DEFAULT 0.0,
    error_message TEXT,
    current_stage VARCHAR(255),
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    CONSTRAINT processing_jobs_progress_range CHECK (progress >= 0 AND progress <= 100)
);
"""

# Index definitions for performance
INDEX_DEFINITIONS = """
-- Documents indexes
CREATE INDEX IF NOT EXISTS idx_documents_source_type ON documents(source_type);
CREATE INDEX IF NOT EXISTS idx_documents_created_at ON documents(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_documents_processed ON documents(processed);
CREATE INDEX IF NOT EXISTS idx_documents_metadata ON documents USING GIN(metadata);

-- Chunks indexes
CREATE INDEX IF NOT EXISTS idx_chunks_document_id ON chunks(document_id);
CREATE INDEX IF NOT EXISTS idx_chunks_chunk_index ON chunks(chunk_index);
CREATE INDEX IF NOT EXISTS idx_chunks_embedding_id ON chunks(embedding_id);
CREATE INDEX IF NOT EXISTS idx_chunks_metadata ON chunks USING GIN(metadata);

-- Concepts indexes
CREATE INDEX IF NOT EXISTS idx_concepts_label ON concepts(label);
CREATE INDEX IF NOT EXISTS idx_concepts_type ON concepts(concept_type);
CREATE INDEX IF NOT EXISTS idx_concepts_level ON concepts(level);
CREATE INDEX IF NOT EXISTS idx_concepts_confidence ON concepts(confidence);
CREATE INDEX IF NOT EXISTS idx_concepts_metadata ON concepts USING GIN(metadata);

-- Relationships indexes
CREATE INDEX IF NOT EXISTS idx_relationships_source_id ON relationships(source_id);
CREATE INDEX IF NOT EXISTS idx_relationships_target_id ON relationships(target_id);
CREATE INDEX IF NOT EXISTS idx_relationships_type ON relationships(relationship_type);
CREATE INDEX IF NOT EXISTS idx_relationships_strength ON relationships(strength);
CREATE INDEX IF NOT EXISTS idx_relationships_metadata ON relationships USING GIN(metadata);

-- Processing jobs indexes
CREATE INDEX IF NOT EXISTS idx_processing_jobs_document_id ON processing_jobs(document_id);
CREATE INDEX IF NOT EXISTS idx_processing_jobs_status ON processing_jobs(status);
CREATE INDEX IF NOT EXISTS idx_processing_jobs_created_at ON processing_jobs(created_at DESC);
"""

# Trigger for updated_at timestamp
TRIGGER_DEFINITIONS = """
-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers for updated_at
DROP TRIGGER IF EXISTS update_documents_updated_at ON documents;
CREATE TRIGGER update_documents_updated_at
    BEFORE UPDATE ON documents
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_concepts_updated_at ON concepts;
CREATE TRIGGER update_concepts_updated_at
    BEFORE UPDATE ON concepts
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_relationships_updated_at ON relationships;
CREATE TRIGGER update_relationships_updated_at
    BEFORE UPDATE ON relationships
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_processing_jobs_updated_at ON processing_jobs;
CREATE TRIGGER update_processing_jobs_updated_at
    BEFORE UPDATE ON processing_jobs
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
"""


async def check_table_exists(conn: asyncpg.Connection, table_name: str) -> bool:
    """Check if a table exists in the database"""
    result = await conn.fetchval(
        """
        SELECT EXISTS (
            SELECT FROM information_schema.tables
            WHERE table_schema = 'public'
            AND table_name = $1
        );
        """,
        table_name
    )
    return result


async def get_table_info(conn: asyncpg.Connection, table_name: str) -> Dict:
    """Get detailed information about a table"""
    columns = await conn.fetch(
        """
        SELECT
            column_name,
            data_type,
            is_nullable,
            column_default
        FROM information_schema.columns
        WHERE table_schema = 'public'
        AND table_name = $1
        ORDER BY ordinal_position;
        """,
        table_name
    )

    row_count = await conn.fetchval(
        f"SELECT COUNT(*) FROM {table_name}"
    )

    return {
        "name": table_name,
        "columns": len(columns),
        "rows": row_count,
        "column_details": [
            {
                "name": col["column_name"],
                "type": col["data_type"],
                "nullable": col["is_nullable"] == "YES",
                "default": col["column_default"]
            }
            for col in columns
        ]
    }


async def init_schema():
    """Initialize the database schema"""
    print(f"🔧 Initializing database schema for Synapse Cortex")
    print(f"📍 Connection: {DB_CONFIG['user']}@{DB_CONFIG['host']}:{DB_CONFIG['port']}/{DB_CONFIG['database']}")
    print()

    try:
        # Connect to database
        print("⏳ Connecting to PostgreSQL...")
        conn = await asyncpg.connect(**DB_CONFIG)
        print("✅ Connected successfully")
        print()

        # Check existing tables
        existing_tables = []
        table_names = ["documents", "chunks", "concepts", "relationships", "processing_jobs"]

        print("🔍 Checking existing tables...")
        for table_name in table_names:
            exists = await check_table_exists(conn, table_name)
            if exists:
                existing_tables.append(table_name)
                print(f"   ✓ {table_name} - exists")
            else:
                print(f"   ✗ {table_name} - not found")
        print()

        # Create schema
        print("🏗️  Creating tables...")
        await conn.execute(SCHEMA_DEFINITIONS)
        print("✅ Tables created successfully")
        print()

        # Create indexes
        print("⚡ Creating indexes...")
        await conn.execute(INDEX_DEFINITIONS)
        print("✅ Indexes created successfully")
        print()

        # Create triggers
        print("🔄 Creating triggers...")
        await conn.execute(TRIGGER_DEFINITIONS)
        print("✅ Triggers created successfully")
        print()

        # Verify schema
        print("📊 Verifying schema...")
        all_tables_info = []
        for table_name in table_names:
            info = await get_table_info(conn, table_name)
            all_tables_info.append(info)
            print(f"   ✓ {table_name}: {info['columns']} columns, {info['rows']} rows")
        print()

        # Summary
        print("=" * 60)
        print("✨ SCHEMA INITIALIZATION COMPLETE")
        print("=" * 60)
        print(f"📅 Timestamp: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
        print(f"🗄️  Tables created: {len(table_names)}")
        print(f"⚡ Indexes created: Multiple (see logs)")
        print(f"🔄 Triggers created: 4 (updated_at auto-update)")
        print()

        print("📋 Schema Summary:")
        for info in all_tables_info:
            status = "✅ NEW" if info['name'] not in existing_tables else "🔄 UPDATED"
            print(f"   {status} {info['name']:<20} {info['columns']:>2} columns   {info['rows']:>6} rows")
        print()

        print("🎯 Next Steps:")
        print("   1. Run seed script: python scripts/seed-database.py")
        print("   2. Verify data: psql -U cortex -d synapse -c 'SELECT * FROM documents;'")
        print("   3. Start application: npm start")
        print()

        # Close connection
        await conn.close()
        print("✅ Database connection closed")

        return 0

    except asyncpg.PostgresError as e:
        print(f"❌ PostgreSQL Error: {e}")
        print(f"   Error Code: {e.sqlstate if hasattr(e, 'sqlstate') else 'N/A'}")
        return 1
    except Exception as e:
        print(f"❌ Unexpected Error: {e}")
        import traceback
        traceback.print_exc()
        return 1


async def main():
    """Main entry point"""
    exit_code = await init_schema()
    sys.exit(exit_code)


if __name__ == "__main__":
    # Run initialization
    asyncio.run(main())
