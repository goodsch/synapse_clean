"""
Model Tests for SearchLog Analytics - Task 7 (SYNAP-122)

Tests all SearchLog model functionality:
- UUID primary key generation
- Field validation and constraints
- Foreign key relationships
- Timestamp auto-generation
- Model serialization/deserialization
- Query validation
- Session tracking

Coverage Target: >90%
"""

import pytest
from datetime import datetime, timedelta
from uuid import UUID, uuid4

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from src.cortex.models.search_log import (
    SearchLogBase,
    SearchLogCreate,
    SearchLog,
    SearchLogFilter,
    SearchLogAnalytics,
)


class TestSearchLogModel:
    """Test SearchLog SQLAlchemy model"""

    @pytest.fixture
    def db_session(self):
        """Create test database session"""
        # This will be provided by pytest-postgresql
        from src.cortex.database import get_db_session
        with get_db_session() as session:
            yield session
            session.rollback()

    @pytest.fixture
    def valid_search_log_data(self):
        """Valid search log data for testing"""
        return {
            "query": "neural networks deep learning",
            "user_id": str(uuid4()),
            "session_id": f"session-{uuid4()}",
            "results_count": 15,
            "response_time_ms": 145.7,
            "filters_applied": {"date_range": "last_month", "source_type": "pdf"},
            "selected_result_id": str(uuid4())
        }

    def test_create_search_log_with_all_fields(self, db_session, valid_search_log_data):
        """Test creating SearchLog with all fields populated"""
        search_log = SearchLog(**valid_search_log_data)
        db_session.add(search_log)
        db_session.commit()

        # Verify all fields
        assert search_log.log_id is not None
        assert isinstance(search_log.log_id, UUID)
        assert search_log.query == valid_search_log_data["query"]
        assert search_log.user_id == valid_search_log_data["user_id"]
        assert search_log.session_id == valid_search_log_data["session_id"]
        assert search_log.results_count == valid_search_log_data["results_count"]
        assert search_log.response_time_ms == valid_search_log_data["response_time_ms"]
        assert search_log.filters_applied == valid_search_log_data["filters_applied"]
        assert search_log.selected_result_id == valid_search_log_data["selected_result_id"]
        assert isinstance(search_log.created_at, datetime)

    def test_uuid_primary_key_auto_generation(self, db_session, valid_search_log_data):
        """Test UUID primary key is automatically generated"""
        search_log = SearchLog(**valid_search_log_data)
        db_session.add(search_log)
        db_session.commit()

        # Verify UUID was generated
        assert search_log.log_id is not None
        assert isinstance(search_log.log_id, UUID)
        assert len(str(search_log.log_id)) == 36  # UUID format: xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx

    def test_timestamp_auto_generation(self, db_session, valid_search_log_data):
        """Test created_at timestamp is automatically set"""
        before_create = datetime.utcnow()

        search_log = SearchLog(**valid_search_log_data)
        db_session.add(search_log)
        db_session.commit()

        after_create = datetime.utcnow()

        # Verify timestamp is set and within expected range
        assert search_log.created_at is not None
        assert isinstance(search_log.created_at, datetime)
        assert before_create <= search_log.created_at <= after_create

    def test_query_not_null_constraint(self, db_session):
        """Test query field cannot be null"""
        search_log = SearchLog(
            user_id=str(uuid4()),
            query=None  # Should fail
        )

        db_session.add(search_log)

        with pytest.raises(IntegrityError):
            db_session.commit()

    def test_query_max_length_validation(self, db_session):
        """Test query field respects max length (1000 chars)"""
        long_query = "a" * 1001  # Exceeds max length

        search_log = SearchLog(
            query=long_query,
            user_id=str(uuid4())
        )

        db_session.add(search_log)

        with pytest.raises(IntegrityError):
            db_session.commit()

    def test_query_max_length_boundary(self, db_session):
        """Test query field accepts exactly 1000 characters"""
        exact_max_query = "a" * 1000

        search_log = SearchLog(
            query=exact_max_query,
            user_id=str(uuid4())
        )

        db_session.add(search_log)
        db_session.commit()

        assert search_log.query == exact_max_query
        assert len(search_log.query) == 1000

    def test_user_id_foreign_key(self, db_session):
        """Test user_id foreign key relationship"""
        user_id = str(uuid4())

        search_log = SearchLog(
            query="test query",
            user_id=user_id
        )

        db_session.add(search_log)
        db_session.commit()

        # Verify foreign key is stored correctly
        assert search_log.user_id == user_id

    def test_selected_result_id_foreign_key(self, db_session, valid_search_log_data):
        """Test selected_result_id foreign key relationship"""
        selected_result_id = str(uuid4())
        valid_search_log_data["selected_result_id"] = selected_result_id

        search_log = SearchLog(**valid_search_log_data)
        db_session.add(search_log)
        db_session.commit()

        # Verify foreign key is stored correctly
        assert search_log.selected_result_id == selected_result_id

    def test_selected_result_id_nullable(self, db_session, valid_search_log_data):
        """Test selected_result_id can be null (user didn't select a result)"""
        valid_search_log_data["selected_result_id"] = None

        search_log = SearchLog(**valid_search_log_data)
        db_session.add(search_log)
        db_session.commit()

        assert search_log.selected_result_id is None

    def test_session_id_tracking(self, db_session, valid_search_log_data):
        """Test session_id properly tracks user sessions"""
        session_id = f"session-{uuid4()}"
        valid_search_log_data["session_id"] = session_id

        search_log = SearchLog(**valid_search_log_data)
        db_session.add(search_log)
        db_session.commit()

        # Verify session tracking
        assert search_log.session_id == session_id
        assert search_log.session_id.startswith("session-")

    def test_results_count_validation(self, db_session, valid_search_log_data):
        """Test results_count accepts positive integers"""
        valid_search_log_data["results_count"] = 42

        search_log = SearchLog(**valid_search_log_data)
        db_session.add(search_log)
        db_session.commit()

        assert search_log.results_count == 42
        assert isinstance(search_log.results_count, int)

    def test_results_count_zero_valid(self, db_session, valid_search_log_data):
        """Test results_count can be zero (no results found)"""
        valid_search_log_data["results_count"] = 0

        search_log = SearchLog(**valid_search_log_data)
        db_session.add(search_log)
        db_session.commit()

        assert search_log.results_count == 0

    def test_response_time_ms_precision(self, db_session, valid_search_log_data):
        """Test response_time_ms supports decimal precision"""
        valid_search_log_data["response_time_ms"] = 123.456

        search_log = SearchLog(**valid_search_log_data)
        db_session.add(search_log)
        db_session.commit()

        assert search_log.response_time_ms == 123.456
        assert isinstance(search_log.response_time_ms, float)

    def test_filters_applied_json_serialization(self, db_session, valid_search_log_data):
        """Test filters_applied JSON field serialization"""
        complex_filters = {
            "date_range": "last_month",
            "source_type": ["pdf", "epub"],
            "tags": ["machine-learning", "ai"],
            "min_score": 0.7
        }
        valid_search_log_data["filters_applied"] = complex_filters

        search_log = SearchLog(**valid_search_log_data)
        db_session.add(search_log)
        db_session.commit()

        # Verify JSON serialization/deserialization
        assert search_log.filters_applied == complex_filters
        assert isinstance(search_log.filters_applied, dict)
        assert search_log.filters_applied["source_type"] == ["pdf", "epub"]

    def test_filters_applied_nullable(self, db_session, valid_search_log_data):
        """Test filters_applied can be null (no filters)"""
        valid_search_log_data["filters_applied"] = None

        search_log = SearchLog(**valid_search_log_data)
        db_session.add(search_log)
        db_session.commit()

        assert search_log.filters_applied is None

    def test_model_repr(self, db_session, valid_search_log_data):
        """Test model __repr__ method"""
        search_log = SearchLog(**valid_search_log_data)
        db_session.add(search_log)
        db_session.commit()

        repr_str = repr(search_log)

        assert "SearchLog" in repr_str
        assert str(search_log.log_id) in repr_str
        assert search_log.query in repr_str

    def test_unique_log_ids(self, db_session, valid_search_log_data):
        """Test each search log gets unique UUID"""
        search_log1 = SearchLog(**valid_search_log_data)
        db_session.add(search_log1)
        db_session.commit()

        search_log2 = SearchLog(**valid_search_log_data)
        db_session.add(search_log2)
        db_session.commit()

        assert search_log1.log_id != search_log2.log_id


class TestSearchLogPydanticSchemas:
    """Test Pydantic schemas for request/response validation"""

    def test_search_log_create_schema(self):
        """Test SearchLogCreate validation schema"""
        data = {
            "query": "test query",
            "user_id": str(uuid4()),
            "results_count": 10,
            "response_time_ms": 150.5
        }

        schema = SearchLogCreate(**data)

        assert schema.query == data["query"]
        assert schema.user_id == data["user_id"]
        assert schema.results_count == data["results_count"]
        assert schema.response_time_ms == data["response_time_ms"]

    def test_search_log_create_optional_fields(self):
        """Test SearchLogCreate with optional fields"""
        data = {
            "query": "test query",
            "user_id": str(uuid4())
        }

        schema = SearchLogCreate(**data)

        assert schema.session_id is None
        assert schema.results_count is None
        assert schema.filters_applied is None

    def test_search_log_response_schema(self):
        """Test SearchLogResponse schema includes all fields"""
        log_id = uuid4()
        created_at = datetime.utcnow()

        data = {
            "log_id": log_id,
            "query": "test query",
            "user_id": str(uuid4()),
            "created_at": created_at,
            "results_count": 5,
            "response_time_ms": 100.0
        }

        schema = SearchLogResponse(**data)

        assert schema.log_id == log_id
        assert schema.created_at == created_at
        assert isinstance(schema.log_id, UUID)
        assert isinstance(schema.created_at, datetime)

    def test_search_log_query_validation(self):
        """Test query field validation in Pydantic schema"""
        with pytest.raises(ValueError):
            SearchLogCreate(
                query="",  # Empty query should fail
                user_id=str(uuid4())
            )

    def test_search_log_max_length_validation(self):
        """Test Pydantic validates max query length"""
        long_query = "a" * 1001

        with pytest.raises(ValueError):
            SearchLogCreate(
                query=long_query,
                user_id=str(uuid4())
            )


class TestSearchLogQueries:
    """Test common query patterns"""

    @pytest.fixture
    def db_session_with_logs(self, db_session):
        """Create session with sample search logs"""
        # Create logs from different time periods
        for i in range(10):
            days_ago = i * 5  # 0, 5, 10, 15... days ago
            log = SearchLog(
                query=f"test query {i}",
                user_id=str(uuid4()),
                created_at=datetime.utcnow() - timedelta(days=days_ago),
                results_count=i,
                response_time_ms=100.0 + i * 10
            )
            db_session.add(log)

        db_session.commit()
        return db_session

    def test_query_by_user_id(self, db_session_with_logs):
        """Test querying logs by user_id"""
        user_id = str(uuid4())

        # Create specific user logs
        for _ in range(3):
            log = SearchLog(
                query="user specific query",
                user_id=user_id
            )
            db_session_with_logs.add(log)

        db_session_with_logs.commit()

        # Query by user_id
        user_logs = db_session_with_logs.query(SearchLog)\
            .filter(SearchLog.user_id == user_id)\
            .all()

        assert len(user_logs) == 3

    def test_query_by_date_range(self, db_session_with_logs):
        """Test querying logs within date range"""
        start_date = datetime.utcnow() - timedelta(days=20)
        end_date = datetime.utcnow() - timedelta(days=5)

        logs = db_session_with_logs.query(SearchLog)\
            .filter(SearchLog.created_at >= start_date)\
            .filter(SearchLog.created_at <= end_date)\
            .all()

        # Should find logs in the 20-5 day range
        assert len(logs) > 0
        for log in logs:
            assert start_date <= log.created_at <= end_date

    def test_query_by_session_id(self, db_session_with_logs):
        """Test querying all logs in a session"""
        session_id = f"session-{uuid4()}"

        # Create session logs
        for i in range(5):
            log = SearchLog(
                query=f"session query {i}",
                user_id=str(uuid4()),
                session_id=session_id
            )
            db_session_with_logs.add(log)

        db_session_with_logs.commit()

        # Query by session_id
        session_logs = db_session_with_logs.query(SearchLog)\
            .filter(SearchLog.session_id == session_id)\
            .order_by(SearchLog.created_at)\
            .all()

        assert len(session_logs) == 5

    def test_query_logs_older_than_30_days(self, db_session_with_logs):
        """Test finding logs for retention cleanup"""
        cutoff_date = datetime.utcnow() - timedelta(days=30)

        old_logs = db_session_with_logs.query(SearchLog)\
            .filter(SearchLog.created_at < cutoff_date)\
            .all()

        # Verify all returned logs are old enough for cleanup
        for log in old_logs:
            assert log.created_at < cutoff_date


@pytest.mark.benchmark
class TestSearchLogPerformance:
    """Performance tests for SearchLog operations"""

    def test_bulk_insert_performance(self, db_session, benchmark):
        """Test bulk insert performance"""
        def create_bulk_logs():
            logs = [
                SearchLog(
                    query=f"bulk query {i}",
                    user_id=str(uuid4()),
                    results_count=i,
                    response_time_ms=100.0
                )
                for i in range(1000)
            ]
            db_session.bulk_save_objects(logs)
            db_session.commit()

        # Benchmark bulk insert
        benchmark(create_bulk_logs)

    def test_query_with_indexes_performance(self, db_session, benchmark):
        """Test query performance with indexes on user_id and created_at"""
        # Create sample data
        user_id = str(uuid4())
        for i in range(100):
            log = SearchLog(
                query=f"indexed query {i}",
                user_id=user_id,
                created_at=datetime.utcnow() - timedelta(days=i)
            )
            db_session.add(log)
        db_session.commit()

        def query_with_indexes():
            return db_session.query(SearchLog)\
                .filter(SearchLog.user_id == user_id)\
                .filter(SearchLog.created_at >= datetime.utcnow() - timedelta(days=30))\
                .all()

        # Benchmark indexed query
        result = benchmark(query_with_indexes)
        assert len(result) > 0
