"""
Add multi-source ingestion support to documents table

Revision ID: 002_multi_source
Revises: 001_search_logs
Create Date: 2025-10-03 13:15:00

This migration adds columns to support multiple ingestion sources:
- ingestion_source: VARCHAR(100) - Identifies the source system (calibre, notion, obsidian, etc.)
- source_metadata: JSONB - Stores source-specific metadata (tags, properties, etc.)
- quality_score: FLOAT - Document quality assessment (0.0-1.0)
- hierarchical_level: INTEGER - Nesting level for hierarchical content (0+)

All columns are nullable or have defaults for backward compatibility.
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB


# Revision identifiers
revision = '002_multi_source'
down_revision = '001_search_logs'
branch_labels = None
depends_on = None


def upgrade():
    """
    Add multi-source ingestion columns to documents table.

    This enables the system to:
    1. Track which ingestion source created each document
    2. Store source-specific metadata (tags, properties, hierarchies)
    3. Assess document quality for filtering/ranking
    4. Handle hierarchical content (nested pages, sections)
    """

    # Add ingestion source column
    op.add_column(
        'documents',
        sa.Column(
            'ingestion_source',
            sa.VARCHAR(100),
            nullable=True,
            comment='Source system that ingested this document (calibre, notion, obsidian, etc.)'
        )
    )

    # Add source-specific metadata column
    op.add_column(
        'documents',
        sa.Column(
            'source_metadata',
            JSONB(),
            nullable=False,
            server_default="'{}'::jsonb",
            comment='Source-specific metadata (tags, properties, hierarchy info)'
        )
    )

    # Add quality score column
    op.add_column(
        'documents',
        sa.Column(
            'quality_score',
            sa.FLOAT(),
            nullable=True,
            comment='Document quality assessment score (0.0-1.0)'
        )
    )

    # Add hierarchical level column
    op.add_column(
        'documents',
        sa.Column(
            'hierarchical_level',
            sa.INTEGER(),
            nullable=False,
            server_default='0',
            comment='Nesting level for hierarchical content (0 = root, 1+ = nested)'
        )
    )

    # Add check constraint for quality_score range
    op.create_check_constraint(
        'documents_quality_score_range',
        'documents',
        'quality_score IS NULL OR (quality_score >= 0 AND quality_score <= 1)'
    )

    # Add check constraint for hierarchical_level
    op.create_check_constraint(
        'documents_hierarchical_level_positive',
        'documents',
        'hierarchical_level >= 0'
    )

    # Create indexes for efficient querying

    # Index for filtering by ingestion source
    op.create_index(
        'idx_documents_ingestion_source',
        'documents',
        ['ingestion_source'],
        postgresql_using='btree'
    )

    # Index for quality-based filtering and ranking
    op.create_index(
        'idx_documents_quality_score',
        'documents',
        ['quality_score'],
        postgresql_using='btree',
        postgresql_where=sa.text('quality_score IS NOT NULL')
    )

    # Index for hierarchical queries
    op.create_index(
        'idx_documents_hierarchical_level',
        'documents',
        ['hierarchical_level'],
        postgresql_using='btree'
    )

    # GIN index for source_metadata JSONB queries
    op.create_index(
        'idx_documents_source_metadata',
        'documents',
        ['source_metadata'],
        postgresql_using='gin'
    )

    # Composite index for source + quality filtering
    op.create_index(
        'idx_documents_source_quality',
        'documents',
        ['ingestion_source', 'quality_score'],
        postgresql_using='btree'
    )

    # Composite index for hierarchical navigation
    op.create_index(
        'idx_documents_source_hierarchy',
        'documents',
        ['ingestion_source', 'hierarchical_level'],
        postgresql_using='btree'
    )


def downgrade():
    """
    Remove multi-source ingestion columns from documents table.

    WARNING: This will delete all multi-source metadata.
    Ensure you have backups before running this downgrade.
    """

    # Drop indexes first
    op.drop_index('idx_documents_source_hierarchy', 'documents')
    op.drop_index('idx_documents_source_quality', 'documents')
    op.drop_index('idx_documents_source_metadata', 'documents')
    op.drop_index('idx_documents_hierarchical_level', 'documents')
    op.drop_index('idx_documents_quality_score', 'documents')
    op.drop_index('idx_documents_ingestion_source', 'documents')

    # Drop check constraints
    op.drop_constraint('documents_hierarchical_level_positive', 'documents', type_='check')
    op.drop_constraint('documents_quality_score_range', 'documents', type_='check')

    # Drop columns
    op.drop_column('documents', 'hierarchical_level')
    op.drop_column('documents', 'quality_score')
    op.drop_column('documents', 'source_metadata')
    op.drop_column('documents', 'ingestion_source')
