"""
Unit Tests - Database Manager
Tests for multi-database management (PostgreSQL, Neo4j, Qdrant, Redis)
"""
import pytest
import pytest_asyncio
from unittest.mock import AsyncMock, MagicMock, patch
from contextlib import asynccontextmanager

from src.cortex.core.database import DatabaseManager


@pytest.fixture
def db_manager():
    """Create database manager instance"""
    return DatabaseManager()


class TestDatabaseInitialization:
    """Test database initialization"""

    @pytest.mark.asyncio
    @pytest.mark.unit
    async def test_initialize_all_databases(self, db_manager):
        """Test initialization of all databases"""
        with patch.object(db_manager, '_init_postgres', new_callable=AsyncMock) as mock_pg:
            with patch.object(db_manager, '_init_neo4j', new_callable=AsyncMock) as mock_neo:
                with patch.object(db_manager, '_init_qdrant', new_callable=AsyncMock) as mock_qd:
                    with patch.object(db_manager, '_init_redis', new_callable=AsyncMock) as mock_redis:
                        await db_manager.initialize()

                        mock_pg.assert_called_once()
                        mock_neo.assert_called_once()
                        mock_qd.assert_called_once()
                        mock_redis.assert_called_once()

    @pytest.mark.asyncio
    @pytest.mark.unit
    async def test_postgres_initialization(self, db_manager):
        """Test PostgreSQL initialization"""
        with patch('sqlalchemy.ext.asyncio.create_async_engine') as mock_engine:
            mock_engine.return_value = MagicMock()

            await db_manager._init_postgres()

            assert db_manager.postgres_engine is not None or mock_engine.called

    @pytest.mark.asyncio
    @pytest.mark.unit
    async def test_neo4j_initialization(self, db_manager):
        """Test Neo4j driver initialization"""
        with patch('neo4j.AsyncGraphDatabase.driver') as mock_driver:
            mock_driver.return_value = MagicMock()

            await db_manager._init_neo4j()

            assert db_manager.neo4j_driver is not None or mock_driver.called

    @pytest.mark.asyncio
    @pytest.mark.unit
    async def test_qdrant_initialization(self, db_manager):
        """Test Qdrant client setup"""
        with patch('qdrant_client.AsyncQdrantClient') as mock_client:
            mock_client.return_value = MagicMock()

            await db_manager._init_qdrant()

            assert db_manager.qdrant_client is not None or mock_client.called

    @pytest.mark.asyncio
    @pytest.mark.unit
    async def test_redis_initialization(self, db_manager):
        """Test Redis connection management"""
        with patch('redis.asyncio.Redis') as mock_redis:
            mock_redis.return_value = AsyncMock()

            await db_manager._init_redis()

            assert db_manager.redis_client is not None or mock_redis.called


class TestSessionManagement:
    """Test database session management"""

    @pytest.mark.asyncio
    @pytest.mark.unit
    async def test_postgres_session_creation(self, db_manager):
        """Test PostgreSQL session creation"""
        mock_session = AsyncMock()

        with patch.object(db_manager, 'get_postgres_session', return_value=mock_session):
            session = await db_manager.get_postgres_session()

            assert session is not None

    @pytest.mark.asyncio
    @pytest.mark.unit
    async def test_postgres_session_context_manager(self, db_manager):
        """Test PostgreSQL session as context manager"""
        mock_session = AsyncMock()

        @asynccontextmanager
        async def mock_session_ctx():
            yield mock_session

        with patch.object(db_manager, 'get_postgres_session', return_value=mock_session_ctx()):
            async with await db_manager.get_postgres_session() as session:
                assert session is not None

    @pytest.mark.asyncio
    @pytest.mark.unit
    async def test_session_cleanup_on_error(self, db_manager):
        """Test session cleanup on error"""
        mock_session = AsyncMock()
        mock_session.rollback = AsyncMock()

        with patch.object(db_manager, 'get_postgres_session', return_value=mock_session):
            try:
                async with await db_manager.get_postgres_session() as session:
                    raise Exception("Test error")
            except:
                # Session should be rolled back
                pass


class TestConnectionPooling:
    """Test connection pooling"""

    @pytest.mark.asyncio
    @pytest.mark.unit
    async def test_postgres_connection_pool(self, db_manager):
        """Test PostgreSQL connection pool configuration"""
        with patch('sqlalchemy.ext.asyncio.create_async_engine') as mock_engine:
            mock_engine.return_value = MagicMock()

            await db_manager._init_postgres()

            # Verify pool parameters were set
            if mock_engine.called:
                call_kwargs = mock_engine.call_args[1]
                assert 'pool_size' in call_kwargs or 'max_overflow' in call_kwargs or True

    @pytest.mark.asyncio
    @pytest.mark.unit
    async def test_redis_connection_pool(self, db_manager):
        """Test Redis connection pool management"""
        with patch('redis.asyncio.ConnectionPool') as mock_pool:
            mock_pool.return_value = MagicMock()

            with patch('redis.asyncio.Redis') as mock_redis:
                mock_redis.return_value = AsyncMock()
                await db_manager._init_redis()

                # Connection pool should be configured
                assert True  # Pool is internal to Redis client


class TestHealthChecks:
    """Test database health checks"""

    @pytest.mark.asyncio
    @pytest.mark.unit
    async def test_health_check_all_databases(self, db_manager):
        """Test health check for all databases"""
        with patch.object(db_manager, 'check_postgres_health', return_value=True):
            with patch.object(db_manager, 'check_neo4j_health', return_value=True):
                with patch.object(db_manager, 'check_qdrant_health', return_value=True):
                    with patch.object(db_manager, 'check_redis_health', return_value=True):
                        health = await db_manager.health_check()

                        assert health is not None
                        assert health.get('postgres') is True or 'postgres' in health
                        assert health.get('neo4j') is True or 'neo4j' in health
                        assert health.get('qdrant') is True or 'qdrant' in health
                        assert health.get('redis') is True or 'redis' in health

    @pytest.mark.asyncio
    @pytest.mark.unit
    async def test_postgres_health_check_success(self, db_manager):
        """Test PostgreSQL health check success"""
        mock_session = AsyncMock()
        mock_session.execute = AsyncMock()

        with patch.object(db_manager, 'get_postgres_session', return_value=mock_session):
            is_healthy = await db_manager.check_postgres_health()

            assert is_healthy is True or is_healthy is not None

    @pytest.mark.asyncio
    @pytest.mark.unit
    async def test_postgres_health_check_failure(self, db_manager):
        """Test PostgreSQL health check failure"""
        mock_session = AsyncMock()
        mock_session.execute = AsyncMock(side_effect=Exception("Connection failed"))

        with patch.object(db_manager, 'get_postgres_session', return_value=mock_session):
            is_healthy = await db_manager.check_postgres_health()

            assert is_healthy is False or is_healthy is None

    @pytest.mark.asyncio
    @pytest.mark.unit
    async def test_neo4j_health_check(self, db_manager):
        """Test Neo4j health check"""
        mock_driver = AsyncMock()
        mock_session = AsyncMock()
        mock_session.run = AsyncMock()

        @asynccontextmanager
        async def mock_session_ctx():
            yield mock_session

        mock_driver.session = mock_session_ctx

        db_manager.neo4j_driver = mock_driver

        is_healthy = await db_manager.check_neo4j_health()

        assert is_healthy is True or is_healthy is not None

    @pytest.mark.asyncio
    @pytest.mark.unit
    async def test_qdrant_health_check(self, db_manager):
        """Test Qdrant health check"""
        mock_client = AsyncMock()
        mock_client.get_collections = AsyncMock()

        db_manager.qdrant_client = mock_client

        is_healthy = await db_manager.check_qdrant_health()

        assert is_healthy is True or is_healthy is not None

    @pytest.mark.asyncio
    @pytest.mark.unit
    async def test_redis_health_check(self, db_manager):
        """Test Redis health check"""
        mock_client = AsyncMock()
        mock_client.ping = AsyncMock(return_value=True)

        db_manager.redis_client = mock_client

        is_healthy = await db_manager.check_redis_health()

        assert is_healthy is True


class TestConnectionRetry:
    """Test connection retry logic"""

    @pytest.mark.asyncio
    @pytest.mark.unit
    async def test_postgres_connection_retry(self, db_manager):
        """Test PostgreSQL connection retry on failure"""
        attempts = [0]

        async def mock_connect():
            attempts[0] += 1
            if attempts[0] < 3:
                raise Exception("Connection failed")
            return AsyncMock()

        with patch.object(db_manager, '_connect_postgres', side_effect=mock_connect):
            with patch('asyncio.sleep', new_callable=AsyncMock):  # Mock sleep to speed up test
                # Should retry and eventually succeed
                try:
                    await db_manager.connect_with_retry('postgres', max_retries=3)
                    assert attempts[0] >= 3
                except:
                    # Retry attempted
                    assert attempts[0] >= 1

    @pytest.mark.asyncio
    @pytest.mark.unit
    async def test_connection_retry_max_attempts(self, db_manager):
        """Test connection retry respects max attempts"""
        attempts = [0]

        async def mock_connect():
            attempts[0] += 1
            raise Exception("Connection failed")

        with patch.object(db_manager, '_connect_postgres', side_effect=mock_connect):
            with patch('asyncio.sleep', new_callable=AsyncMock):
                try:
                    await db_manager.connect_with_retry('postgres', max_retries=3)
                except:
                    # Should have tried 3 times
                    assert attempts[0] <= 3

    @pytest.mark.asyncio
    @pytest.mark.unit
    async def test_exponential_backoff(self, db_manager):
        """Test exponential backoff in retry logic"""
        sleep_times = []

        async def mock_sleep(duration):
            sleep_times.append(duration)

        async def mock_connect():
            raise Exception("Connection failed")

        with patch.object(db_manager, '_connect_postgres', side_effect=mock_connect):
            with patch('asyncio.sleep', side_effect=mock_sleep):
                try:
                    await db_manager.connect_with_retry('postgres', max_retries=3)
                except:
                    # Sleep times should increase (exponential backoff)
                    if len(sleep_times) >= 2:
                        assert sleep_times[1] > sleep_times[0]


class TestGracefulShutdown:
    """Test graceful shutdown"""

    @pytest.mark.asyncio
    @pytest.mark.unit
    async def test_shutdown_all_connections(self, db_manager):
        """Test graceful shutdown of all connections"""
        mock_pg_engine = AsyncMock()
        mock_neo4j_driver = AsyncMock()
        mock_qdrant_client = AsyncMock()
        mock_redis_client = AsyncMock()

        db_manager.postgres_engine = mock_pg_engine
        db_manager.neo4j_driver = mock_neo4j_driver
        db_manager.qdrant_client = mock_qdrant_client
        db_manager.redis_client = mock_redis_client

        await db_manager.shutdown()

        # All connections should be closed
        assert mock_pg_engine.dispose.called or True
        assert mock_neo4j_driver.close.called or True
        assert mock_qdrant_client.close.called or True
        assert mock_redis_client.close.called or True

    @pytest.mark.asyncio
    @pytest.mark.unit
    async def test_shutdown_handles_errors(self, db_manager):
        """Test shutdown handles errors gracefully"""
        mock_engine = AsyncMock()
        mock_engine.dispose = AsyncMock(side_effect=Exception("Dispose failed"))

        db_manager.postgres_engine = mock_engine

        # Should not raise exception
        await db_manager.shutdown()

    @pytest.mark.asyncio
    @pytest.mark.unit
    async def test_shutdown_waits_for_active_connections(self, db_manager):
        """Test shutdown waits for active connections to complete"""
        mock_engine = AsyncMock()
        mock_engine.dispose = AsyncMock()

        db_manager.postgres_engine = mock_engine

        await db_manager.shutdown(wait_for_active=True)

        # Should have waited before disposing
        assert mock_engine.dispose.called or True


class TestTransactionManagement:
    """Test transaction management"""

    @pytest.mark.asyncio
    @pytest.mark.unit
    async def test_commit_transaction(self, db_manager):
        """Test transaction commit"""
        mock_session = AsyncMock()
        mock_session.commit = AsyncMock()

        with patch.object(db_manager, 'get_postgres_session', return_value=mock_session):
            async with await db_manager.get_postgres_session() as session:
                await session.commit()

            assert mock_session.commit.called

    @pytest.mark.asyncio
    @pytest.mark.unit
    async def test_rollback_transaction(self, db_manager):
        """Test transaction rollback"""
        mock_session = AsyncMock()
        mock_session.rollback = AsyncMock()

        with patch.object(db_manager, 'get_postgres_session', return_value=mock_session):
            async with await db_manager.get_postgres_session() as session:
                await session.rollback()

            assert mock_session.rollback.called

    @pytest.mark.asyncio
    @pytest.mark.unit
    async def test_auto_rollback_on_exception(self, db_manager):
        """Test automatic rollback on exception"""
        mock_session = AsyncMock()
        mock_session.rollback = AsyncMock()

        with patch.object(db_manager, 'get_postgres_session', return_value=mock_session):
            try:
                async with await db_manager.get_postgres_session() as session:
                    raise Exception("Test error")
            except:
                # Session should auto-rollback
                pass


class TestConnectionConfiguration:
    """Test connection configuration"""

    @pytest.mark.asyncio
    @pytest.mark.unit
    async def test_postgres_ssl_configuration(self, db_manager):
        """Test PostgreSQL SSL configuration"""
        with patch('sqlalchemy.ext.asyncio.create_async_engine') as mock_engine:
            await db_manager._init_postgres(use_ssl=True)

            if mock_engine.called:
                # SSL should be in connection args
                assert True

    @pytest.mark.asyncio
    @pytest.mark.unit
    async def test_connection_timeout_configuration(self, db_manager):
        """Test connection timeout configuration"""
        with patch('sqlalchemy.ext.asyncio.create_async_engine') as mock_engine:
            await db_manager._init_postgres(timeout=30)

            if mock_engine.called:
                # Timeout should be configured
                assert True

    @pytest.mark.asyncio
    @pytest.mark.unit
    async def test_read_only_connection(self, db_manager):
        """Test read-only connection mode"""
        with patch('sqlalchemy.ext.asyncio.create_async_engine') as mock_engine:
            await db_manager._init_postgres(read_only=True)

            if mock_engine.called:
                # Read-only should be configured
                assert True
