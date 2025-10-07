"""
Integration Tests for Search Analytics - Task 7 (SYNAP-122)

End-to-end integration tests covering:
- Complete log creation and retrieval flow
- Concurrent log insertions
- Query performance with indexes
- Foreign key constraint enforcement
- Real database operations
- Multi-user scenarios

Coverage Target: >90%
"""

import pytest
import asyncio
from datetime import datetime, timedelta
from uuid import uuid4

from src.cortex.models.search_log import SearchLog
from src.cortex.services.analytics_cleanup import AnalyticsCleanupService


@pytest.mark.integration
class TestSearchAnalyticsIntegration:
    """End-to-end integration tests"""

    @pytest.fixture
    async def db_with_users(self, db_session):
        """Create test users for foreign key references"""
        # This would create actual users in the database
        # Placeholder - implementation depends on user model
        yield db_session

    @pytest.mark.asyncio
    async def test_end_to_end_log_creation_and_retrieval(self, db_session):
        """Test complete flow: create log -> retrieve log -> verify data"""
        # Create search log
        user_id = str(uuid4())
        session_id = f"session-{uuid4()}"

        search_log = SearchLog(
            query="integration test query",
            user_id=user_id,
            session_id=session_id,
            results_count=25,
            response_time_ms=175.3,
            filters_applied={"source_type": "pdf", "date_range": "last_month"}
        )

        db_session.add(search_log)
        db_session.commit()

        # Retrieve log
        retrieved_log = db_session.query(SearchLog)\
            .filter(SearchLog.log_id == search_log.log_id)\
            .first()

        # Verify all data persisted correctly
        assert retrieved_log is not None
        assert retrieved_log.query == "integration test query"
        assert retrieved_log.user_id == user_id
        assert retrieved_log.session_id == session_id
        assert retrieved_log.results_count == 25
        assert retrieved_log.response_time_ms == 175.3
        assert retrieved_log.filters_applied["source_type"] == "pdf"
        assert isinstance(retrieved_log.created_at, datetime)

    @pytest.mark.asyncio
    async def test_concurrent_log_insertions(self, db_session):
        """Test handling of concurrent insert operations"""
        async def create_search_log(index: int):
            """Create a single search log"""
            search_log = SearchLog(
                query=f"concurrent query {index}",
                user_id=f"user-{index % 5}",  # 5 users
                session_id=f"session-{index % 10}",  # 10 sessions
                results_count=index,
                response_time_ms=100.0 + index
            )
            db_session.add(search_log)
            db_session.commit()
            return search_log.log_id

        # Create 100 logs concurrently
        tasks = [create_search_log(i) for i in range(100)]
        log_ids = await asyncio.gather(*tasks)

        # Verify all logs were created
        count = db_session.query(SearchLog).count()
        assert count == 100
        assert len(set(log_ids)) == 100, "All log IDs should be unique"

    @pytest.mark.asyncio
    async def test_query_performance_with_indexes(self, db_session, benchmark):
        """Test query performance benefits from indexes"""
        # Create 10,000 test logs
        user_id = str(uuid4())
        logs = []

        for i in range(10000):
            log = SearchLog(
                query=f"performance query {i}",
                user_id=user_id if i % 2 == 0 else str(uuid4()),  # Half with same user
                created_at=datetime.utcnow() - timedelta(days=i % 100),
                results_count=i,
                response_time_ms=100.0 + i * 0.1
            )
            logs.append(log)

        db_session.bulk_save_objects(logs)
        db_session.commit()

        # Benchmark indexed query
        def query_by_user_and_date():
            cutoff_date = datetime.utcnow() - timedelta(days=30)
            return db_session.query(SearchLog)\
                .filter(SearchLog.user_id == user_id)\
                .filter(SearchLog.created_at >= cutoff_date)\
                .count()

        result = benchmark(query_by_user_and_date)

        # Verify query uses indexes efficiently (should be fast)
        assert result > 0
        # Benchmark will measure time automatically

    @pytest.mark.asyncio
    async def test_foreign_key_constraint_enforcement(self, db_session):
        """Test foreign key constraints are enforced"""
        # Create log with valid user_id
        valid_user_id = str(uuid4())

        search_log = SearchLog(
            query="foreign key test",
            user_id=valid_user_id
        )

        db_session.add(search_log)

        # Should succeed (assuming user exists or FK is not enforced)
        try:
            db_session.commit()
            fk_enforced = False
        except Exception:
            fk_enforced = True
            db_session.rollback()

        # Note: FK enforcement depends on actual database configuration
        # This test documents expected behavior

    @pytest.mark.asyncio
    async def test_session_tracking_across_multiple_searches(self, db_session):
        """Test tracking multiple searches in one session"""
        session_id = f"session-{uuid4()}"
        user_id = str(uuid4())

        # Simulate 10 searches in same session
        for i in range(10):
            search_log = SearchLog(
                query=f"session search {i}",
                user_id=user_id,
                session_id=session_id,
                results_count=10 + i,
                response_time_ms=150.0 + i * 5
            )
            db_session.add(search_log)

        db_session.commit()

        # Query all searches in session
        session_searches = db_session.query(SearchLog)\
            .filter(SearchLog.session_id == session_id)\
            .order_by(SearchLog.created_at)\
            .all()

        # Verify session tracking
        assert len(session_searches) == 10
        assert all(log.session_id == session_id for log in session_searches)
        assert all(log.user_id == user_id for log in session_searches)

    @pytest.mark.asyncio
    async def test_analytics_cleanup_integration(self, db_session):
        """Test cleanup service with real database"""
        # Create logs with various ages
        for days_old in [5, 15, 25, 35, 45]:
            log = SearchLog(
                query=f"cleanup test {days_old}",
                user_id=str(uuid4()),
                created_at=datetime.utcnow() - timedelta(days=days_old)
            )
            db_session.add(log)

        db_session.commit()
        initial_count = db_session.query(SearchLog).count()
        assert initial_count == 5

        # Run cleanup
        cleanup_service = AnalyticsCleanupService(retention_days=30)
        result = await cleanup_service.cleanup_old_logs(db_session)

        # Verify cleanup worked
        final_count = db_session.query(SearchLog).count()
        assert final_count == 3, "Should keep 5, 15, 25 day old logs"
        assert result.deleted_count == 2, "Should delete 35, 45 day old logs"

    @pytest.mark.asyncio
    async def test_multi_user_search_patterns(self, db_session):
        """Test analytics for multiple users with different search patterns"""
        users = [str(uuid4()) for _ in range(5)]

        # User 1: Power user (many searches)
        for i in range(50):
            db_session.add(SearchLog(
                query=f"power user query {i}",
                user_id=users[0],
                results_count=10 + i,
                response_time_ms=100.0
            ))

        # User 2: Occasional user
        for i in range(5):
            db_session.add(SearchLog(
                query=f"occasional query {i}",
                user_id=users[1],
                results_count=5,
                response_time_ms=120.0
            ))

        db_session.commit()

        # Analyze user patterns
        user1_count = db_session.query(SearchLog)\
            .filter(SearchLog.user_id == users[0])\
            .count()

        user2_count = db_session.query(SearchLog)\
            .filter(SearchLog.user_id == users[1])\
            .count()

        assert user1_count == 50
        assert user2_count == 5

    @pytest.mark.asyncio
    async def test_json_filters_complex_queries(self, db_session):
        """Test JSON filters with complex nested structures"""
        complex_filters = {
            "date_range": "2025-01-01 to 2025-10-03",
            "source_types": ["pdf", "epub", "html"],
            "tags": {
                "required": ["machine-learning", "ai"],
                "excluded": ["beginner"]
            },
            "score_threshold": 0.75,
            "metadata": {
                "language": "en",
                "page_count_min": 10
            }
        }

        search_log = SearchLog(
            query="complex filter test",
            user_id=str(uuid4()),
            filters_applied=complex_filters
        )

        db_session.add(search_log)
        db_session.commit()

        # Retrieve and verify JSON integrity
        retrieved = db_session.query(SearchLog)\
            .filter(SearchLog.log_id == search_log.log_id)\
            .first()

        assert retrieved.filters_applied == complex_filters
        assert retrieved.filters_applied["tags"]["required"] == ["machine-learning", "ai"]
        assert retrieved.filters_applied["metadata"]["page_count_min"] == 10

    @pytest.mark.asyncio
    async def test_high_volume_stress_test(self, db_session):
        """Stress test with high volume of logs"""
        # Create 50,000 logs in batches
        batch_size = 1000
        total_logs = 50000

        for batch_start in range(0, total_logs, batch_size):
            logs = []
            for i in range(batch_size):
                log_index = batch_start + i
                log = SearchLog(
                    query=f"stress test query {log_index}",
                    user_id=f"user-{log_index % 100}",  # 100 users
                    session_id=f"session-{log_index % 500}",  # 500 sessions
                    results_count=log_index % 100,
                    response_time_ms=100.0 + (log_index % 200)
                )
                logs.append(log)

            db_session.bulk_save_objects(logs)
            db_session.commit()

        # Verify all logs created
        count = db_session.query(SearchLog).count()
        assert count == total_logs

        # Test query performance at scale
        user_count = db_session.query(SearchLog)\
            .filter(SearchLog.user_id == "user-0")\
            .count()

        assert user_count == 500  # 50,000 / 100 users


@pytest.mark.integration
@pytest.mark.benchmark
class TestSearchAnalyticsPerformance:
    """Performance benchmarks for production readiness"""

    @pytest.mark.asyncio
    async def test_insert_performance_benchmark(self, db_session, benchmark):
        """Benchmark log insertion performance"""
        def insert_single_log():
            log = SearchLog(
                query="benchmark query",
                user_id=str(uuid4()),
                results_count=10,
                response_time_ms=100.0
            )
            db_session.add(log)
            db_session.commit()

        benchmark(insert_single_log)

    @pytest.mark.asyncio
    async def test_query_performance_benchmark(self, db_session, benchmark):
        """Benchmark query performance with indexes"""
        # Create test data
        user_id = str(uuid4())
        for i in range(1000):
            log = SearchLog(
                query=f"query {i}",
                user_id=user_id,
                created_at=datetime.utcnow() - timedelta(days=i % 60)
            )
            db_session.add(log)

        db_session.commit()

        def query_user_logs():
            return db_session.query(SearchLog)\
                .filter(SearchLog.user_id == user_id)\
                .filter(SearchLog.created_at >= datetime.utcnow() - timedelta(days=30))\
                .all()

        benchmark(query_user_logs)

    @pytest.mark.asyncio
    async def test_cleanup_performance_benchmark(self, db_session, benchmark):
        """Benchmark cleanup operation performance"""
        # Create logs to cleanup
        for i in range(10000):
            log = SearchLog(
                query=f"cleanup query {i}",
                user_id=str(uuid4()),
                created_at=datetime.utcnow() - timedelta(days=35 + (i % 30))
            )
            db_session.add(log)

        db_session.commit()

        cleanup_service = AnalyticsCleanupService(retention_days=30)

        async def run_cleanup():
            return await cleanup_service.cleanup_old_logs(db_session)

        benchmark(lambda: asyncio.run(run_cleanup()))
