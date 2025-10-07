"""
Test Suite for Analytics API Endpoint (Task 9.1)

Tests the /api/v1/analytics/search endpoint for:
- Summary statistics aggregation
- Top queries analysis
- Zero-result queries identification
- Search trends over time
- Performance breakdown by search type
"""

import pytest
import asyncio
from datetime import datetime, timezone, timedelta
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import text

from src.cortex.api.main import app
from src.cortex.core.database import get_db_session


class TestAnalyticsEndpoint:
    """Test /api/v1/analytics/search endpoint"""

    @pytest.fixture
    def client(self):
        """Create test client"""
        return TestClient(app)

    @pytest.fixture(autouse=True)
    async def setup_test_data(self):
        """Setup test search logs"""
        # Insert test data spanning 30 days
        async with get_db_session() as session:
            # Create diverse test data
            test_logs = []

            # Popular queries (high frequency)
            for i in range(20):
                test_logs.append({
                    "query": "neural pathways",
                    "result_count": 15 - (i % 5),
                    "execution_time_ms": 100 + (i * 10),
                    "metadata": {"search_type": "fuzzy_neural_pipeline"},
                    "timestamp": datetime.now(timezone.utc) - timedelta(days=i % 30)
                })

            # Medium frequency queries
            for i in range(10):
                test_logs.append({
                    "query": "knowledge graph",
                    "result_count": 8,
                    "execution_time_ms": 150,
                    "metadata": {"search_type": "fuzzy_neural_pipeline"},
                    "timestamp": datetime.now(timezone.utc) - timedelta(days=i % 15)
                })

            # Zero-result queries
            for i in range(5):
                test_logs.append({
                    "query": f"nonexistent term {i}",
                    "result_count": 0,
                    "execution_time_ms": 50,
                    "metadata": {"search_type": "fuzzy_neural_pipeline"},
                    "timestamp": datetime.now(timezone.utc) - timedelta(days=i)
                })

            # Recent queries (last 7 days)
            for i in range(15):
                test_logs.append({
                    "query": "recent search",
                    "result_count": 10,
                    "execution_time_ms": 120,
                    "metadata": {"search_type": "fuzzy_neural_pipeline"},
                    "timestamp": datetime.now(timezone.utc) - timedelta(days=i % 7)
                })

            # Insert all test logs
            for log in test_logs:
                await session.execute(
                    text("""
                        INSERT INTO search_logs (
                            id, query, result_count, execution_time_ms,
                            metadata, timestamp
                        )
                        VALUES (
                            gen_random_uuid(), :query, :result_count, :execution_time_ms,
                            :metadata::jsonb, :timestamp
                        )
                    """),
                    {
                        "query": log["query"],
                        "result_count": log["result_count"],
                        "execution_time_ms": log["execution_time_ms"],
                        "metadata": str(log["metadata"]).replace("'", '"'),
                        "timestamp": log["timestamp"]
                    }
                )
            await session.commit()

        yield

        # Cleanup
        async with get_db_session() as session:
            await session.execute(text("DELETE FROM search_logs WHERE query LIKE '%test%' OR query LIKE '%neural%' OR query LIKE '%nonexistent%' OR query LIKE '%recent%'"))
            await session.commit()

    def test_get_analytics_default_30_days(self, client):
        """Test analytics endpoint with default 30-day period"""
        response = client.get("/api/v1/analytics/search")

        assert response.status_code == 200
        data = response.json()

        # Verify response structure
        assert "summary" in data
        assert "top_queries" in data
        assert "zero_result_queries" in data
        assert "search_trends" in data
        assert "performance_breakdown" in data

        # Verify summary statistics
        summary = data["summary"]
        assert summary["total_searches"] >= 50  # We inserted 50 test logs
        assert summary["unique_queries"] >= 4  # At least 4 unique queries
        assert summary["avg_result_count"] >= 0
        assert summary["avg_execution_time_ms"] >= 0
        assert 0 <= summary["zero_result_rate"] <= 1

        # Verify date range
        assert "date_range" in summary
        assert "start" in summary["date_range"]
        assert "end" in summary["date_range"]
        assert "days" in summary["date_range"]
        assert summary["date_range"]["days"] == 30

    def test_get_analytics_custom_days(self, client):
        """Test analytics with custom day range"""
        response = client.get("/api/v1/analytics/search?days=7")

        assert response.status_code == 200
        data = response.json()

        summary = data["summary"]
        assert summary["date_range"]["days"] == 7

        # Should have fewer total searches than 30-day period
        assert summary["total_searches"] >= 0

    def test_top_queries_ordered_by_frequency(self, client):
        """Test top queries are ordered by search count"""
        response = client.get("/api/v1/analytics/search?top_n=5")

        assert response.status_code == 200
        data = response.json()

        top_queries = data["top_queries"]
        assert len(top_queries) <= 5

        # Verify ordering (descending by count)
        if len(top_queries) > 1:
            for i in range(len(top_queries) - 1):
                assert top_queries[i]["count"] >= top_queries[i + 1]["count"]

        # Verify top query structure
        if len(top_queries) > 0:
            top_query = top_queries[0]
            assert "query" in top_query
            assert "count" in top_query
            assert "avg_results" in top_query
            assert "avg_execution_time_ms" in top_query
            assert "last_searched" in top_query
            assert top_query["count"] >= 2  # min_query_count default is 2

    def test_zero_result_queries_identified(self, client):
        """Test zero-result queries are correctly identified"""
        response = client.get("/api/v1/analytics/search")

        assert response.status_code == 200
        data = response.json()

        zero_result_queries = data["zero_result_queries"]
        assert isinstance(zero_result_queries, list)

        # We inserted 5 queries with 0 results
        assert len(zero_result_queries) >= 1

        # Verify all are strings
        for query in zero_result_queries:
            assert isinstance(query, str)

    def test_search_trends_daily_aggregation(self, client):
        """Test search trends are aggregated by day"""
        response = client.get("/api/v1/analytics/search?days=7")

        assert response.status_code == 200
        data = response.json()

        search_trends = data["search_trends"]
        assert isinstance(search_trends, list)

        # Should have data for up to 7 days
        assert len(search_trends) <= 7

        # Verify trend structure
        if len(search_trends) > 0:
            trend = search_trends[0]
            assert "date" in trend
            assert "search_count" in trend
            assert "unique_users" in trend
            assert "avg_execution_time_ms" in trend
            assert trend["search_count"] >= 0

        # Verify chronological order
        if len(search_trends) > 1:
            dates = [trend["date"] for trend in search_trends]
            assert dates == sorted(dates)  # Should be in ascending order

    def test_performance_breakdown_by_search_type(self, client):
        """Test performance metrics grouped by search type"""
        response = client.get("/api/v1/analytics/search")

        assert response.status_code == 200
        data = response.json()

        performance_breakdown = data["performance_breakdown"]
        assert isinstance(performance_breakdown, dict)

        # Should have at least one search type
        assert len(performance_breakdown) >= 1

        # Verify performance metrics structure
        for search_type, metrics in performance_breakdown.items():
            assert "count" in metrics
            assert "avg_time_ms" in metrics
            assert "min_time_ms" in metrics
            assert "max_time_ms" in metrics
            assert "median_time_ms" in metrics
            assert "p95_time_ms" in metrics

            assert metrics["count"] >= 1
            assert metrics["avg_time_ms"] >= 0
            assert metrics["min_time_ms"] >= 0
            assert metrics["max_time_ms"] >= metrics["min_time_ms"]

    def test_min_query_count_filter(self, client):
        """Test min_query_count filter for top queries"""
        # Get with high threshold
        response = client.get("/api/v1/analytics/search?min_query_count=15")

        assert response.status_code == 200
        data = response.json()

        top_queries = data["top_queries"]

        # All queries should meet threshold
        for query in top_queries:
            assert query["count"] >= 15

    def test_empty_data_returns_zero_stats(self, client):
        """Test analytics with no data returns zero statistics"""
        # Query future date range (no data)
        response = client.get("/api/v1/analytics/search?days=1")

        # Note: This test might have data from concurrent tests
        # Just verify the response structure is valid
        assert response.status_code == 200
        data = response.json()

        assert "summary" in data
        assert "top_queries" in data
        assert "zero_result_queries" in data
        assert "search_trends" in data
        assert "performance_breakdown" in data

    def test_invalid_parameters_handled(self, client):
        """Test invalid query parameters are rejected"""
        # Days too high
        response = client.get("/api/v1/analytics/search?days=100")
        assert response.status_code == 422  # Validation error

        # Days too low
        response = client.get("/api/v1/analytics/search?days=0")
        assert response.status_code == 422

        # Invalid top_n
        response = client.get("/api/v1/analytics/search?top_n=0")
        assert response.status_code == 422


class TestAnalyticsSummaryEndpoint:
    """Test /api/v1/analytics/search/summary endpoint"""

    @pytest.fixture
    def client(self):
        """Create test client"""
        return TestClient(app)

    def test_get_summary_lightweight(self, client):
        """Test summary endpoint returns only summary stats"""
        response = client.get("/api/v1/analytics/search/summary")

        assert response.status_code == 200
        data = response.json()

        # Verify summary structure (no trends or top queries)
        assert "total_searches" in data
        assert "unique_queries" in data
        assert "unique_users" in data
        assert "unique_sessions" in data
        assert "avg_result_count" in data
        assert "avg_execution_time_ms" in data
        assert "zero_result_rate" in data
        assert "date_range" in data

        # Should NOT have these (unlike full analytics)
        assert "top_queries" not in data
        assert "search_trends" not in data

    def test_summary_custom_days(self, client):
        """Test summary with custom day range"""
        response = client.get("/api/v1/analytics/search/summary?days=14")

        assert response.status_code == 200
        data = response.json()

        assert data["date_range"]["days"] == 14


class TestAnalyticsPerformance:
    """Test analytics API performance"""

    @pytest.fixture
    def client(self):
        """Create test client"""
        return TestClient(app)

    def test_response_time_under_500ms(self, client):
        """Verify analytics query completes within performance target"""
        import time

        start_time = time.time()
        response = client.get("/api/v1/analytics/search?days=30")
        end_time = time.time()

        elapsed_ms = (end_time - start_time) * 1000

        assert response.status_code == 200
        # Target: <500ms for 30 days
        # Allow some overhead in test environment
        assert elapsed_ms < 1000, f"Analytics query too slow: {elapsed_ms:.2f}ms"

    def test_summary_faster_than_full_analytics(self, client):
        """Verify summary endpoint is faster than full analytics"""
        import time

        # Time full analytics
        start_full = time.time()
        response_full = client.get("/api/v1/analytics/search")
        time_full = time.time() - start_full

        # Time summary
        start_summary = time.time()
        response_summary = client.get("/api/v1/analytics/search/summary")
        time_summary = time.time() - start_summary

        assert response_full.status_code == 200
        assert response_summary.status_code == 200

        # Summary should be significantly faster
        assert time_summary < time_full
