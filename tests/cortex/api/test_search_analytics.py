"""
Test Suite for Search Analytics Logging (Task 8)

Tests analytics integration in search endpoints:
- Task 8.1: Logging integration in /fuzzy endpoint
- Task 8.2: Asynchronous logging system
- Task 8.3: Performance and load testing
"""

import pytest
import asyncio
from datetime import datetime, timezone, timedelta
from uuid import uuid4
from unittest.mock import patch, MagicMock, AsyncMock

from fastapi.testclient import TestClient
from sqlalchemy import text

from src.cortex.api.routes.search import router, log_search_async
from src.cortex.models.search_log import SearchLogCreate
from src.cortex.core.database import get_db_session


class TestSearchAnalyticsLogging:
    """Test analytics logging integration (Task 8.1)"""

    @pytest.mark.asyncio
    async def test_log_search_async_creates_entry(self):
        """Verify log_search_async creates database entry"""
        query = "test search query"
        result_count = 5
        execution_time_ms = 123.45
        metadata = {"search_type": "fuzzy", "test": "data"}

        # Execute async logging
        await log_search_async(
            query=query,
            result_count=result_count,
            execution_time_ms=execution_time_ms,
            metadata=metadata
        )

        # Verify entry was created
        async with get_db_session() as session:
            result = await session.execute(
                text("SELECT * FROM search_logs WHERE query = :query ORDER BY timestamp DESC LIMIT 1"),
                {"query": query}
            )
            log_entry = result.fetchone()

        assert log_entry is not None
        assert log_entry.query == query
        assert log_entry.result_count == result_count
        assert log_entry.execution_time_ms == int(execution_time_ms)
        assert log_entry.metadata['search_type'] == metadata['search_type']
        assert log_entry.metadata['test'] == metadata['test']

    @pytest.mark.asyncio
    async def test_log_search_async_with_user_session(self):
        """Verify logging includes user_id and session_id"""
        user_id = uuid4()
        session_id = uuid4()
        query = "user session test"

        await log_search_async(
            query=query,
            result_count=3,
            execution_time_ms=100.0,
            metadata={},
            user_id=user_id,
            session_id=session_id
        )

        async with get_db_session() as session:
            result = await session.execute(
                text("SELECT * FROM search_logs WHERE query = :query"),
                {"query": query}
            )
            log_entry = result.fetchone()

        assert log_entry.user_id == user_id
        assert log_entry.session_id == session_id

    @pytest.mark.asyncio
    async def test_log_search_async_handles_errors_gracefully(self):
        """Verify logging errors don't crash the application"""
        # Test with invalid data (should not raise exception)
        try:
            await log_search_async(
                query="",  # Empty query should fail validation
                result_count=-1,  # Negative count should fail
                execution_time_ms=50.0,
                metadata={}
            )
            # Should complete without exception (error is logged, not raised)
            assert True
        except Exception as e:
            pytest.fail(f"Logging error should not propagate: {e}")


class TestAsynchronousLogging:
    """Test asynchronous logging system (Task 8.2)"""

    @pytest.mark.asyncio
    async def test_logging_is_non_blocking(self):
        """Verify logging doesn't block search requests"""
        # Mock database session with delay
        original_get_db_session = get_db_session

        async def slow_db_session():
            await asyncio.sleep(0.5)  # Simulate slow DB
            async with original_get_db_session() as session:
                yield session

        with patch('cortex.api.routes.search.get_db_session', slow_db_session):
            # Create background task
            start_time = asyncio.get_event_loop().time()
            task = asyncio.create_task(
                log_search_async(
                    query="non-blocking test",
                    result_count=1,
                    execution_time_ms=100.0,
                    metadata={}
                )
            )

            # Verify task is created immediately (non-blocking)
            immediate_time = asyncio.get_event_loop().time()
            assert immediate_time - start_time < 0.1  # Should return in <100ms

            # Wait for task to complete
            await task

    @pytest.mark.asyncio
    async def test_concurrent_logging_requests(self):
        """Verify multiple concurrent logging requests work correctly"""
        queries = [f"concurrent query {i}" for i in range(10)]

        # Create 10 concurrent logging tasks
        tasks = [
            log_search_async(
                query=query,
                result_count=i,
                execution_time_ms=100.0 + i,
                metadata={"index": i}
            )
            for i, query in enumerate(queries)
        ]

        # Execute concurrently
        await asyncio.gather(*tasks)

        # Verify all entries were created
        async with get_db_session() as session:
            for i, query in enumerate(queries):
                result = await session.execute(
                    text("SELECT * FROM search_logs WHERE query = :query"),
                    {"query": query}
                )
                log_entry = result.fetchone()
                assert log_entry is not None
                assert log_entry.result_count == i
                assert log_entry.metadata['index'] == i

    @pytest.mark.asyncio
    async def test_logging_failure_doesnt_affect_search(self):
        """Verify search continues even if logging fails"""
        # Mock database session to raise error
        async def failing_db_session():
            raise Exception("Database connection failed")

        with patch('cortex.api.routes.search.get_db_session', failing_db_session):
            # Should not raise exception (error is caught and logged)
            await log_search_async(
                query="failing db test",
                result_count=0,
                execution_time_ms=50.0,
                metadata={}
            )


class TestPerformanceAndLoadTesting:
    """Test analytics performance and load (Task 8.3)"""

    @pytest.mark.asyncio
    async def test_logging_overhead_minimal(self):
        """Verify logging adds minimal overhead (<5ms)"""
        # Measure logging execution time
        start_time = asyncio.get_event_loop().time()

        await log_search_async(
            query="performance test",
            result_count=10,
            execution_time_ms=150.0,
            metadata={"test": "performance"}
        )

        end_time = asyncio.get_event_loop().time()
        overhead_ms = (end_time - start_time) * 1000

        # Logging should complete in <5ms (target for non-blocking operation)
        assert overhead_ms < 5.0, f"Logging overhead too high: {overhead_ms:.2f}ms"

    @pytest.mark.asyncio
    async def test_high_volume_logging(self):
        """Load test: Handle 100 concurrent logging requests"""
        # Create 100 concurrent logging tasks
        tasks = [
            log_search_async(
                query=f"load test query {i}",
                result_count=i % 20,
                execution_time_ms=100.0 + (i % 50),
                metadata={"batch": "load_test", "index": i}
            )
            for i in range(100)
        ]

        start_time = asyncio.get_event_loop().time()
        await asyncio.gather(*tasks)
        end_time = asyncio.get_event_loop().time()

        total_time_s = end_time - start_time

        # 100 concurrent logs should complete in <2 seconds
        assert total_time_s < 2.0, f"Load test took too long: {total_time_s:.2f}s"

        # Verify all entries were created
        async with get_db_session() as session:
            result = await session.execute(
                text("SELECT COUNT(*) FROM search_logs WHERE metadata->>'batch' = 'load_test'")
            )
            count = result.scalar()
            assert count == 100

    @pytest.mark.asyncio
    async def test_search_endpoint_with_analytics(self):
        """Integration test: /fuzzy endpoint logs analytics"""
        from fastapi import FastAPI
        from fastapi.testclient import TestClient

        app = FastAPI()
        app.include_router(router)
        client = TestClient(app)

        # Mock fuzzy search service to avoid actual search
        with patch('cortex.api.routes.search.fuzzy_search_service') as mock_service:
            mock_service.hybrid_search = AsyncMock(return_value=(
                [],  # results
                {  # metadata
                    'total_found': 0,
                    'layer_4_count': 0,
                    'layer_5_count': 0,
                    'layers_11_13_count': 0,
                    'cache_hit': False
                }
            ))

            # Execute search request
            response = client.post(
                "/search/fuzzy",
                params={"query": "analytics test", "limit": 20}
            )

            assert response.status_code == 200

            # Give async logging time to complete
            await asyncio.sleep(0.1)

            # Verify analytics were logged
            async with get_db_session() as session:
                result = await session.execute(
                    text("SELECT * FROM search_logs WHERE query = 'analytics test'")
                )
                log_entry = result.fetchone()

            assert log_entry is not None
            assert log_entry.query == "analytics test"
            assert log_entry.metadata['search_type'] == "fuzzy_neural_pipeline"
            assert log_entry.metadata['epic'] == "SYNAP-122"

    @pytest.mark.asyncio
    async def test_database_query_performance(self):
        """Verify insert query performance with indexes"""
        # Insert 50 test logs
        for i in range(50):
            await log_search_async(
                query=f"index test query {i}",
                result_count=i,
                execution_time_ms=100.0,
                metadata={"test": "index_performance"}
            )

        # Test query performance with timestamp index
        async with get_db_session() as session:
            cutoff = datetime.now(timezone.utc) - timedelta(hours=1)

            start_time = asyncio.get_event_loop().time()
            result = await session.execute(
                text("SELECT * FROM search_logs WHERE timestamp > :cutoff ORDER BY timestamp DESC LIMIT 10"),
                {"cutoff": cutoff}
            )
            rows = result.fetchall()
            query_time_ms = (asyncio.get_event_loop().time() - start_time) * 1000

        # Query should complete in <10ms with index
        assert query_time_ms < 10.0, f"Query too slow: {query_time_ms:.2f}ms"
        assert len(rows) > 0


class TestAnalyticsRetention:
    """Test 30-day retention policy"""

    @pytest.mark.asyncio
    async def test_old_logs_identified_for_cleanup(self):
        """Verify logs older than 30 days are identified"""
        # Create old log entry (31 days ago)
        old_timestamp = datetime.now(timezone.utc) - timedelta(days=31)

        async with get_db_session() as session:
            await session.execute(
                text("""
                    INSERT INTO search_logs (id, query, result_count, timestamp)
                    VALUES (gen_random_uuid(), :query, :count, :timestamp)
                """),
                {
                    "query": "old query for cleanup",
                    "count": 1,
                    "timestamp": old_timestamp
                }
            )
            await session.commit()

        # Query for expired logs
        cutoff = datetime.now(timezone.utc) - timedelta(days=30)
        async with get_db_session() as session:
            result = await session.execute(
                text("SELECT COUNT(*) FROM search_logs WHERE timestamp < :cutoff"),
                {"cutoff": cutoff}
            )
            count = result.scalar()

        assert count > 0, "Should have at least one expired log"


# Pytest fixtures

@pytest.fixture(autouse=True)
async def setup_teardown_database():
    """Setup and teardown for each test"""
    # Setup: Ensure migration is applied
    async with get_db_session() as session:
        # Create table if not exists (simplified for testing)
        await session.execute(text("""
            CREATE TABLE IF NOT EXISTS search_logs (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                query TEXT NOT NULL,
                result_count INTEGER NOT NULL,
                selected_result_id UUID,
                user_id UUID,
                session_id UUID,
                execution_time_ms INTEGER,
                metadata JSONB DEFAULT '{}',
                timestamp TIMESTAMPTZ DEFAULT NOW()
            )
        """))
        await session.commit()

    yield

    # Teardown: Clean up test data
    async with get_db_session() as session:
        await session.execute(text("DELETE FROM search_logs WHERE query LIKE '%test%'"))
        await session.commit()
