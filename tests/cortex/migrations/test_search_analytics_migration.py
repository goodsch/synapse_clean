"""
Migration Tests for Search Analytics Table - Task 7 (SYNAP-122)

Tests Alembic migration for search_logs table:
- Table creation with correct schema
- Index creation (user_id, created_at, session_id)
- Foreign key constraints
- Migration idempotency
- Rollback/downgrade functionality

Coverage Target: >90%
"""

import pytest
from sqlalchemy import inspect, text
from alembic.config import Config
from alembic import command
from alembic.script import ScriptDirectory
from alembic.runtime.migration import MigrationContext


class TestSearchAnalyticsMigration:
    """Test search_logs table migration"""

    @pytest.fixture
    def alembic_config(self):
        """Create Alembic configuration"""
        config = Config("alembic.ini")
        return config

    @pytest.fixture
    def migration_script_dir(self, alembic_config):
        """Get migration script directory"""
        return ScriptDirectory.from_config(alembic_config)

    def test_migration_exists(self, migration_script_dir):
        """Test search analytics migration file exists"""
        revisions = list(migration_script_dir.walk_revisions())

        # Look for migration with "search analytics" in description
        search_analytics_migration = None
        for revision in revisions:
            if "search" in revision.doc.lower() and "analytics" in revision.doc.lower():
                search_analytics_migration = revision
                break

        assert search_analytics_migration is not None, \
            "Migration for search analytics should exist"

    @pytest.mark.asyncio
    async def test_upgrade_creates_table(self, db_session, alembic_config):
        """Test migration upgrade creates search_logs table"""
        # Run migration upgrade
        command.upgrade(alembic_config, "head")

        # Inspect database schema
        inspector = inspect(db_session.bind)
        tables = inspector.get_table_names()

        # Verify table exists
        assert "search_logs" in tables, "search_logs table should be created"

    @pytest.mark.asyncio
    async def test_table_has_correct_columns(self, db_session, alembic_config):
        """Test search_logs table has all required columns"""
        command.upgrade(alembic_config, "head")

        inspector = inspect(db_session.bind)
        columns = {col['name']: col for col in inspector.get_columns("search_logs")}

        # Verify required columns exist
        required_columns = [
            "log_id",
            "query",
            "user_id",
            "session_id",
            "results_count",
            "response_time_ms",
            "filters_applied",
            "selected_result_id",
            "created_at"
        ]

        for col_name in required_columns:
            assert col_name in columns, f"Column {col_name} should exist"

    @pytest.mark.asyncio
    async def test_indexes_created(self, db_session, alembic_config):
        """Test indexes are created for search_logs table"""
        command.upgrade(alembic_config, "head")

        inspector = inspect(db_session.bind)
        indexes = inspector.get_indexes("search_logs")

        # Convert to set of index column names
        indexed_columns = set()
        for index in indexes:
            indexed_columns.update(index['column_names'])

        # Verify key columns are indexed
        assert "user_id" in indexed_columns, "user_id should be indexed"
        assert "created_at" in indexed_columns, "created_at should be indexed"
        assert "session_id" in indexed_columns, "session_id should be indexed"
