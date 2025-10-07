"""
Unit Tests for Analytics Cleanup Service

Tests retention policy implementation, cleanup operations, and statistics.
"""

import pytest
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, MagicMock, patch
from uuid import uuid4

from src.cortex.services.analytics_cleanup import (
    AnalyticsCleanupService,
    cleanup_expired_logs,
    get_retention_statistics,
)


class TestAnalyticsCleanupService:
    """Tests for AnalyticsCleanupService"""

    @pytest.fixture
    def cleanup_service(self):
        """Create cleanup service instance"""
        return AnalyticsCleanupService(retention_days=30)

    @pytest.fixture
    def mock_db_session(self):
        """Create mock database session"""
        session = MagicMock()
        session.execute = AsyncMock()
        session.commit = AsyncMock()
        session.__aenter__ = AsyncMock(return_value=session)
        session.__aexit__ = AsyncMock()
        return session

    def test_service_initialization(self):
        """Test service initialization with custom retention period"""
        service = AnalyticsCleanupService(retention_days=14)
        assert service.retention_days == 14

    def test_service_default_retention(self):
        """Test service uses default 30-day retention"""
        service = AnalyticsCleanupService()
        assert service.retention_days == 30

    @pytest.mark.asyncio
    async def test_cleanup_dry_run_no_deletion(self, cleanup_service, mock_db_session):
        """Test dry run mode counts logs but doesn't delete"""
        # Mock count query result
        mock_result = MagicMock()
        mock_result.scalar.return_value = 100
        mock_db_session.execute.return_value = mock_result

        with patch('src.cortex.services.analytics_cleanup.get_db_session') as mock_get_session:
            mock_get_session.return_value.__aenter__.return_value = mock_db_session

            stats = await cleanup_service.cleanup_old_logs(dry_run=True)

        assert stats["dry_run"] is True
        assert stats["total_to_delete"] == 100
        assert stats["deleted_count"] == 0
        assert stats["batches_processed"] == 0

    @pytest.mark.asyncio
    async def test_cleanup_no_expired_logs(self, cleanup_service, mock_db_session):
        """Test cleanup when no logs need deletion"""
        # Mock count query returning 0
        mock_result = MagicMock()
        mock_result.scalar.return_value = 0
        mock_db_session.execute.return_value = mock_result

        with patch('src.cortex.services.analytics_cleanup.get_db_session') as mock_get_session:
            mock_get_session.return_value.__aenter__.return_value = mock_db_session

            stats = await cleanup_service.cleanup_old_logs(dry_run=False)

        assert stats["total_to_delete"] == 0
        assert stats["deleted_count"] == 0

    @pytest.mark.asyncio
    async def test_cleanup_batch_deletion(self, cleanup_service, mock_db_session):
        """Test batch deletion of expired logs"""
        # Mock count query (2500 logs to delete)
        count_result = MagicMock()
        count_result.scalar.return_value = 2500

        # Mock delete query results (3 batches: 1000, 1000, 500)
        delete_result_1 = MagicMock()
        delete_result_1.rowcount = 1000

        delete_result_2 = MagicMock()
        delete_result_2.rowcount = 1000

        delete_result_3 = MagicMock()
        delete_result_3.rowcount = 500

        delete_result_4 = MagicMock()
        delete_result_4.rowcount = 0

        # Set up execute to return different results
        mock_db_session.execute.side_effect = [
            count_result,
            delete_result_1,
            delete_result_2,
            delete_result_3,
            delete_result_4,
        ]

        with patch('src.cortex.services.analytics_cleanup.get_db_session') as mock_get_session:
            mock_get_session.return_value.__aenter__.return_value = mock_db_session

            stats = await cleanup_service.cleanup_old_logs(dry_run=False)

        assert stats["total_to_delete"] == 2500
        assert stats["deleted_count"] == 2500
        assert stats["batches_processed"] == 3
        assert mock_db_session.commit.call_count == 3

    @pytest.mark.asyncio
    async def test_cleanup_cutoff_date_calculation(self, cleanup_service):
        """Test cutoff date is correctly calculated"""
        with patch('src.cortex.services.analytics_cleanup.get_db_session') as mock_get_session:
            mock_session = MagicMock()
            mock_result = MagicMock()
            mock_result.scalar.return_value = 0
            mock_session.execute = AsyncMock(return_value=mock_result)
            mock_session.commit = AsyncMock()
            mock_get_session.return_value.__aenter__.return_value = mock_session

            stats = await cleanup_service.cleanup_old_logs(dry_run=True)

        # Verify cutoff date is approximately 30 days ago
        cutoff_date = datetime.fromisoformat(stats["cutoff_date"])
        expected_cutoff = datetime.now(timezone.utc) - timedelta(days=30)

        # Allow 1 minute tolerance for test execution time
        assert abs((cutoff_date - expected_cutoff).total_seconds()) < 60

    @pytest.mark.asyncio
    async def test_cleanup_error_handling(self, cleanup_service):
        """Test error handling during cleanup"""
        with patch('src.cortex.services.analytics_cleanup.get_db_session') as mock_get_session:
            mock_session = MagicMock()
            mock_session.execute = AsyncMock(side_effect=Exception("Database error"))
            mock_get_session.return_value.__aenter__.return_value = mock_session

            with pytest.raises(Exception) as exc_info:
                await cleanup_service.cleanup_old_logs(dry_run=False)

            assert "Database error" in str(exc_info.value)

    @pytest.mark.asyncio
    async def test_get_retention_stats(self, cleanup_service, mock_db_session):
        """Test getting retention statistics"""
        now = datetime.now(timezone.utc)
        old_date = now - timedelta(days=60)

        # Mock query results
        results = [
            MagicMock(scalar=lambda: 1000),  # total_logs
            MagicMock(scalar=lambda: 700),   # retained_logs
            MagicMock(scalar=lambda: 300),   # expired_logs
            MagicMock(scalar=lambda: old_date),  # oldest_log
            MagicMock(scalar=lambda: now),   # newest_log
            MagicMock(scalar=lambda: 52428800),  # size (50 MB)
        ]

        mock_db_session.execute.side_effect = results

        with patch('src.cortex.services.analytics_cleanup.get_db_session') as mock_get_session:
            mock_get_session.return_value.__aenter__.return_value = mock_db_session

            stats = await cleanup_service.get_retention_stats()

        assert stats["total_logs"] == 1000
        assert stats["retained_logs"] == 700
        assert stats["expired_logs"] == 300
        assert stats["oldest_log"] == old_date.isoformat()
        assert stats["newest_log"] == now.isoformat()
        assert stats["storage_size_bytes"] == 52428800
        assert stats["storage_size_mb"] == 50.0

    @pytest.mark.asyncio
    async def test_get_retention_stats_no_logs(self, cleanup_service, mock_db_session):
        """Test retention stats with empty table"""
        # Mock query results for empty table
        results = [
            MagicMock(scalar=lambda: 0),     # total_logs
            MagicMock(scalar=lambda: 0),     # retained_logs
            MagicMock(scalar=lambda: 0),     # expired_logs
            MagicMock(scalar=lambda: None),  # oldest_log
            MagicMock(scalar=lambda: None),  # newest_log
            MagicMock(scalar=lambda: 0),     # size
        ]

        mock_db_session.execute.side_effect = results

        with patch('src.cortex.services.analytics_cleanup.get_db_session') as mock_get_session:
            mock_get_session.return_value.__aenter__.return_value = mock_db_session

            stats = await cleanup_service.get_retention_stats()

        assert stats["total_logs"] == 0
        assert stats["oldest_log"] is None
        assert stats["newest_log"] is None
        assert stats["storage_size_mb"] == 0.0

    @pytest.mark.asyncio
    async def test_vacuum_table(self, cleanup_service, mock_db_session):
        """Test VACUUM operation on search_logs table"""
        # Mock size queries (before: 100 MB, after: 75 MB)
        size_before = MagicMock(scalar=lambda: 104857600)  # 100 MB
        size_after = MagicMock(scalar=lambda: 78643200)    # 75 MB

        mock_db_session.execute.side_effect = [
            size_before,
            None,  # VACUUM command
            size_after,
        ]

        with patch('src.cortex.services.analytics_cleanup.get_db_session') as mock_get_session:
            mock_get_session.return_value.__aenter__.return_value = mock_db_session

            stats = await cleanup_service.vacuum_table()

        assert stats["success"] is True
        assert stats["size_before_mb"] == 100.0
        assert stats["size_after_mb"] == 75.0
        assert stats["reclaimed_mb"] == 25.0
        assert stats["error"] is None

    @pytest.mark.asyncio
    async def test_vacuum_error_handling(self, cleanup_service):
        """Test error handling during VACUUM"""
        with patch('src.cortex.services.analytics_cleanup.get_db_session') as mock_get_session:
            mock_session = MagicMock()
            mock_session.execute = AsyncMock(side_effect=Exception("VACUUM error"))
            mock_get_session.return_value.__aenter__.return_value = mock_session

            with pytest.raises(Exception) as exc_info:
                await cleanup_service.vacuum_table()

            assert "VACUUM error" in str(exc_info.value)


class TestConvenienceFunctions:
    """Tests for module-level convenience functions"""

    @pytest.mark.asyncio
    async def test_cleanup_expired_logs_function(self):
        """Test cleanup_expired_logs convenience function"""
        with patch.object(AnalyticsCleanupService, 'cleanup_old_logs') as mock_cleanup:
            mock_cleanup.return_value = {"deleted_count": 100}

            result = await cleanup_expired_logs(retention_days=14, dry_run=True)

        assert result["deleted_count"] == 100
        mock_cleanup.assert_called_once_with(dry_run=True)

    @pytest.mark.asyncio
    async def test_get_retention_statistics_function(self):
        """Test get_retention_statistics convenience function"""
        with patch.object(AnalyticsCleanupService, 'get_retention_stats') as mock_stats:
            mock_stats.return_value = {"total_logs": 500}

            result = await get_retention_statistics(retention_days=7)

        assert result["total_logs"] == 500
        mock_stats.assert_called_once()
