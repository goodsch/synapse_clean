"""
Alembic Migration: Create search_logs table

Revision ID: 001_search_logs
Create Date: 2025-10-03 12:00:00
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID, JSONB, TIMESTAMP


# Revision identifiers
revision = '001_search_logs'
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    """Create search_logs table with indexes and constraints"""

    # Enable UUID extension if not already enabled
    op.execute('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"')

    # Create search_logs table
    op.create_table(
        'search_logs',
        sa.Column('id', UUID(as_uuid=True), primary_key=True, server_default=sa.text('uuid_generate_v4()')),
        sa.Column('query', sa.Text(), nullable=False, comment='Search query text'),
        sa.Column('result_count', sa.Integer(), nullable=False, comment='Number of results returned'),
        sa.Column('selected_result_id', UUID(as_uuid=True), nullable=True, comment='ID of selected result'),
        sa.Column('user_id', UUID(as_uuid=True), nullable=True, comment='User who performed search'),
        sa.Column('session_id', UUID(as_uuid=True), nullable=True, comment='Session identifier'),
        sa.Column('execution_time_ms', sa.Integer(), nullable=True, comment='Query execution time in milliseconds'),
        sa.Column('metadata', JSONB(), nullable=False, server_default='{}', comment='Additional search metadata'),
        sa.Column('timestamp', TIMESTAMP(timezone=True), nullable=False, server_default=sa.func.now(), comment='When search was performed'),
    )

    # Create indexes for performance
    op.create_index('ix_search_logs_timestamp', 'search_logs', ['timestamp'], postgresql_using='btree')
    op.create_index('ix_search_logs_user_id', 'search_logs', ['user_id'], postgresql_using='btree')
    op.create_index('ix_search_logs_session_id', 'search_logs', ['session_id'], postgresql_using='btree')
    op.create_index('ix_search_logs_query', 'search_logs', ['query'], postgresql_using='gin', postgresql_ops={'query': 'gin_trgm_ops'})

    # Create GIN index for JSONB metadata (requires pg_trgm extension for text search)
    op.execute('CREATE EXTENSION IF NOT EXISTS pg_trgm')
    op.create_index('ix_search_logs_metadata', 'search_logs', ['metadata'], postgresql_using='gin')

    # Create composite index for time-based user queries
    op.create_index('ix_search_logs_user_timestamp', 'search_logs', ['user_id', 'timestamp'], postgresql_using='btree')

    # Add foreign key constraint for selected_result_id (assumes documents table exists)
    # Note: This is optional and depends on your schema. Uncomment if documents table exists.
    # op.create_foreign_key(
    #     'fk_search_logs_selected_result',
    #     'search_logs', 'documents',
    #     ['selected_result_id'], ['id'],
    #     ondelete='SET NULL'
    # )

    # Add foreign key constraint for user_id (assumes users table exists)
    # Note: This is optional and depends on your schema. Uncomment if users table exists.
    # op.create_foreign_key(
    #     'fk_search_logs_user',
    #     'search_logs', 'users',
    #     ['user_id'], ['id'],
    #     ondelete='SET NULL'
    # )

    # Create partial index for queries with zero results (for improvement tracking)
    op.execute(
        'CREATE INDEX ix_search_logs_zero_results ON search_logs (query, timestamp) '
        'WHERE result_count = 0'
    )

    # Create partial index for searches with selections (for click-through rate analysis)
    op.execute(
        'CREATE INDEX ix_search_logs_with_selection ON search_logs (query, timestamp) '
        'WHERE selected_result_id IS NOT NULL'
    )


def downgrade():
    """Drop search_logs table and all associated indexes"""

    # Drop table (indexes are automatically dropped with table)
    op.drop_table('search_logs')
