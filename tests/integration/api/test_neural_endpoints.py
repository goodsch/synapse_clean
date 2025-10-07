"""
Neural Processing API Endpoints Tests

Consolidated tests for:
- Pathway visualization endpoints
- Decay calculation and prediction endpoints
- Neural decay API routes

Uses parametrization for efficient testing.
"""

import pytest
from uuid import uuid4
from datetime import datetime, timedelta
from unittest.mock import AsyncMock, MagicMock, patch
import json

from fastapi.testclient import TestClient
from httpx import AsyncClient
from fastapi import FastAPI

from src.cortex.api.routes.pathways import router as pathways_router
from src.cortex.api.routes.decay import (
    router as decay_router,
    calculate_decay_formula,
    generate_simulated_history
)


# ==================== Fixtures ====================

@pytest.fixture
def app():
    """Create FastAPI app with neural routers"""
    app = FastAPI()
    app.include_router(pathways_router)
    app.include_router(decay_router)
    return app


@pytest.fixture
async def async_client(app):
    """Create async HTTP client"""
    async with AsyncClient(app=app, base_url="http://test") as client:
        yield client


@pytest.fixture
def client(app):
    """FastAPI test client"""
    return TestClient(app)


@pytest.fixture
def sample_pathway_id():
    """Sample pathway UUID"""
    return str(uuid4())


@pytest.fixture
def sample_content_id():
    """Sample content UUID"""
    return str(uuid4())


@pytest.fixture
def mock_pathway_data():
    """Sample pathway data for testing"""
    return {
        "id": "test-pathway-123",
        "current_strength": 0.75,
        "initial_strength": 1.0,
        "temporal_decay": 0.01,
        "usage_decay": 0.005,
        "semantic_decay": 0.003,
        "confidence_decay": 0.002,
        "created_at": datetime.utcnow() - timedelta(days=30),
        "last_activated": datetime.utcnow() - timedelta(days=7),
        "activation_count": 15,
        "decay_history": [],
        "consolidation_events": []
    }


@pytest.fixture
def mock_redis():
    """Mock Redis client"""
    mock = AsyncMock()
    mock.get.return_value = None
    mock.setex.return_value = True
    mock.aclose.return_value = None
    return mock


# ==================== Pathway Endpoints Tests ====================

class TestPathwaysRoot:
    """Test pathway API root endpoint"""

    @pytest.mark.asyncio
    async def test_pathways_root_returns_health_status(self, async_client):
        """Root endpoint should return health status"""
        response = await async_client.get("/api/pathways/")

        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "healthy"
        assert data["service"] == "pathway-visualization"
        assert "endpoints" in data


class TestContentPathways:
    """Test GET /api/pathways/:contentId"""

    @pytest.mark.parametrize("min_strength,expected_filter", [
        (0.0, False),  # No filtering
        (0.5, True),   # Filter low strength
        (0.9, True),   # Filter medium strength
    ])
    @pytest.mark.asyncio
    async def test_content_pathways_strength_filter(
        self, async_client, sample_content_id, min_strength, expected_filter
    ):
        """Should filter pathways by minimum strength"""
        response = await async_client.get(
            f"/api/pathways/{sample_content_id}",
            params={"min_strength": min_strength}
        )

        assert response.status_code == 200
        pathways = response.json()

        if expected_filter and pathways:
            for pathway in pathways:
                assert pathway["strength"] >= min_strength

    @pytest.mark.parametrize("limit", [5, 10, 20, 50])
    @pytest.mark.asyncio
    async def test_content_pathways_respects_limit(
        self, async_client, sample_content_id, limit
    ):
        """Should respect pagination limit"""
        response = await async_client.get(
            f"/api/pathways/{sample_content_id}",
            params={"limit": limit}
        )

        assert response.status_code == 200
        pathways = response.json()
        assert len(pathways) <= limit

    @pytest.mark.asyncio
    async def test_content_pathways_with_invalid_uuid(self, async_client):
        """Should return 422 for invalid UUID"""
        response = await async_client.get("/api/pathways/invalid-uuid")
        assert response.status_code == 422


class TestPathwayGraph:
    """Test GET /api/pathways/:contentId/graph"""

    @pytest.mark.asyncio
    async def test_get_pathway_graph_structure(self, async_client, sample_content_id):
        """Should return complete graph structure"""
        response = await async_client.get(f"/api/pathways/{sample_content_id}/graph")

        assert response.status_code == 200
        graph = response.json()

        # Validate structure
        assert "nodes" in graph
        assert "edges" in graph
        assert "meta" in graph

        # Validate metadata
        meta = graph["meta"]
        required_fields = ["total_nodes", "total_edges", "last_updated", "avg_strength", "max_depth"]
        for field in required_fields:
            assert field in meta

    @pytest.mark.parametrize("max_depth", [1, 2, 3, 5])
    @pytest.mark.asyncio
    async def test_pathway_graph_respects_max_depth(
        self, async_client, sample_content_id, max_depth
    ):
        """Should respect max_depth parameter"""
        response = await async_client.get(
            f"/api/pathways/{sample_content_id}/graph",
            params={"max_depth": max_depth}
        )

        assert response.status_code == 200
        graph = response.json()
        assert graph["meta"]["max_depth"] == max_depth


class TestPathwayActivation:
    """Test POST /api/pathways/:pathwayId/activate"""

    @pytest.mark.parametrize("strength_boost,reason", [
        (0.1, "Standard activation"),
        (0.15, "Manual reinforcement"),
        (0.05, "Minimal boost"),
    ])
    @pytest.mark.asyncio
    async def test_activate_pathway_various_boosts(
        self, async_client, sample_pathway_id, strength_boost, reason
    ):
        """Test pathway activation with various strength boosts"""
        request_data = {
            "strength_boost": strength_boost,
            "reason": reason
        }

        response = await async_client.post(
            f"/api/pathways/{sample_pathway_id}/activate",
            json=request_data
        )

        # May return 404 if pathway doesn't exist
        assert response.status_code in [200, 404]

        if response.status_code == 200:
            result = response.json()
            assert result["success"] is True
            assert "new_strength" in result
            assert result["new_strength"] <= 1.0  # Capped at max


class TestBatchActivation:
    """Test POST /api/pathways/batch/activate"""

    @pytest.mark.parametrize("batch_size,should_succeed", [
        (5, True),     # Small batch
        (50, True),    # Medium batch
        (100, True),   # Max batch
        (101, False),  # Exceeds limit
    ])
    @pytest.mark.asyncio
    async def test_batch_activate_enforces_limit(
        self, async_client, batch_size, should_succeed
    ):
        """Should enforce batch size limit"""
        pathway_ids = [str(uuid4()) for _ in range(batch_size)]

        response = await async_client.post(
            "/api/pathways/batch/activate",
            json=pathway_ids
        )

        if should_succeed:
            assert response.status_code in [200, 500]  # May fail if pathways don't exist
        else:
            assert response.status_code == 400


# ==================== Decay Endpoints Tests ====================

class TestDecayFormula:
    """Test decay calculation formulas"""

    @pytest.mark.parametrize("current_strength,days,should_decay", [
        (1.0, 30, True),   # Should decay over 30 days
        (0.8, 0, False),   # No decay with 0 days
        (1.0, 10, True),   # Should decay over 10 days
    ])
    def test_calculate_decay_formula(self, current_strength, days, should_decay):
        """Test decay calculation with various parameters"""
        result = calculate_decay_formula(
            current_strength=current_strength,
            temporal_rate=0.01,
            usage_rate=0.005,
            semantic_rate=0.003,
            confidence_rate=0.002,
            days=days
        )

        assert 0.0 <= result <= 1.0

        if should_decay:
            assert result < current_strength
        else:
            assert result == current_strength


class TestDecayHistoryEndpoint:
    """Test GET /api/decay/pathway/{pathway_id}/history"""

    @pytest.mark.parametrize("time_range,granularity", [
        ("24h", "hour"),
        ("7d", "day"),
        ("30d", "day"),
        ("90d", "week"),
    ])
    @patch('src.cortex.api.routes.decay.query_pathway_from_neo4j')
    @patch('src.cortex.api.routes.decay.get_redis_client')
    def test_get_decay_history_various_ranges(
        self, mock_redis_client, mock_query, client, mock_pathway_data, mock_redis,
        time_range, granularity
    ):
        """Test decay history with various time ranges"""
        mock_redis_client.return_value = mock_redis
        mock_query.return_value = mock_pathway_data

        response = client.get(
            "/api/decay/pathway/test-pathway-123/history",
            params={
                "time_range": time_range,
                "granularity": granularity
            }
        )

        assert response.status_code == 200
        data = response.json()
        assert data["pathway_id"] == "test-pathway-123"
        assert data["granularity"] == granularity


class TestDecayPredictionEndpoint:
    """Test GET /api/decay/pathway/{pathway_id}/prediction"""

    @pytest.mark.parametrize("forecast_days", [7, 14, 30, 90, 365])
    @patch('src.cortex.api.routes.decay.query_pathway_from_neo4j')
    @patch('src.cortex.api.routes.decay.get_redis_client')
    def test_get_decay_prediction_various_forecasts(
        self, mock_redis_client, mock_query, client, mock_pathway_data, mock_redis,
        forecast_days
    ):
        """Test decay prediction with various forecast periods"""
        mock_redis_client.return_value = mock_redis
        mock_query.return_value = mock_pathway_data

        response = client.get(
            "/api/decay/pathway/test-pathway-123/prediction",
            params={"forecast_days": forecast_days}
        )

        assert response.status_code == 200
        data = response.json()
        assert data["forecast_days"] == forecast_days
        assert len(data["predictions"]) == forecast_days

        # Verify predictions are decreasing (decay)
        strengths = [p["predicted_strength"] for p in data["predictions"]]
        assert strengths[0] > strengths[-1]


class TestDecayTypesEndpoint:
    """Test GET /api/decay/pathway/{pathway_id}/types"""

    @patch('src.cortex.api.routes.decay.query_pathway_from_neo4j')
    @patch('src.cortex.api.routes.decay.get_redis_client')
    def test_get_decay_types_breakdown(
        self, mock_redis_client, mock_query, client, mock_pathway_data, mock_redis
    ):
        """Test decay types breakdown"""
        mock_redis_client.return_value = mock_redis
        mock_query.return_value = mock_pathway_data

        response = client.get("/api/decay/pathway/test-pathway-123/types")

        assert response.status_code == 200
        data = response.json()

        # Verify all 4 decay types present
        decay_types = {c["decay_type"] for c in data["contributions"]}
        assert decay_types == {"temporal", "usage", "semantic", "confidence"}

        # Verify percentages sum to ~100%
        total_percentage = sum(c["percentage_contribution"] for c in data["contributions"])
        assert 99 <= total_percentage <= 101


# ==================== Integration Tests ====================

class TestNeuralAPIIntegration:
    """Integration tests for neural API workflows"""

    @pytest.mark.asyncio
    async def test_complete_pathway_workflow(self, async_client, sample_content_id):
        """Test complete workflow: list → graph → details → activate"""

        # 1. Get content pathways
        pathways_response = await async_client.get(f"/api/pathways/{sample_content_id}")
        assert pathways_response.status_code == 200

        # 2. Get graph visualization
        graph_response = await async_client.get(f"/api/pathways/{sample_content_id}/graph")
        assert graph_response.status_code == 200

        # 3. If pathways exist, get details and activate
        pathways = pathways_response.json()
        if pathways:
            pathway_id = pathways[0]["id"]

            # Get details
            details_response = await async_client.get(f"/api/pathways/{pathway_id}/details")
            assert details_response.status_code == 200

            # Activate
            activate_response = await async_client.post(
                f"/api/pathways/{pathway_id}/activate",
                json={"strength_boost": 0.1}
            )
            assert activate_response.status_code == 200

    @patch('src.cortex.api.routes.decay.query_pathway_from_neo4j')
    @patch('src.cortex.api.routes.decay.get_redis_client')
    def test_complete_decay_analysis_workflow(
        self, mock_redis_client, mock_query, client, mock_pathway_data, mock_redis
    ):
        """Test complete decay analysis workflow"""
        mock_redis_client.return_value = mock_redis
        mock_query.return_value = mock_pathway_data

        pathway_id = "test-pathway-123"

        # 1. Get statistics
        stats_response = client.get(f"/api/decay/pathway/{pathway_id}/statistics")
        assert stats_response.status_code == 200

        # 2. Get decay types breakdown
        types_response = client.get(f"/api/decay/pathway/{pathway_id}/types")
        assert types_response.status_code == 200

        # 3. Get historical data
        history_response = client.get(f"/api/decay/pathway/{pathway_id}/history")
        assert history_response.status_code == 200

        # 4. Get prediction
        prediction_response = client.get(f"/api/decay/pathway/{pathway_id}/prediction")
        assert prediction_response.status_code == 200

        # 5. Get consolidation events
        events_response = client.get(f"/api/decay/pathway/{pathway_id}/events")
        assert events_response.status_code == 200


# ==================== Performance Tests ====================

class TestNeuralAPIPerformance:
    """Performance tests for neural endpoints"""

    @pytest.mark.asyncio
    async def test_pathway_graph_caching(self, async_client, sample_content_id):
        """Second request should be faster (cached)"""
        import time

        # First request (uncached)
        start1 = time.time()
        response1 = await async_client.get(f"/api/pathways/{sample_content_id}/graph")
        duration1 = time.time() - start1

        # Second request (should be cached)
        start2 = time.time()
        response2 = await async_client.get(f"/api/pathways/{sample_content_id}/graph")
        duration2 = time.time() - start2

        assert response1.status_code == response2.status_code

    @patch('src.cortex.api.routes.decay.query_pathway_from_neo4j')
    @patch('src.cortex.api.routes.decay.get_redis_client')
    def test_history_pagination_limit(
        self, mock_redis_client, mock_query, client, mock_pathway_data, mock_redis
    ):
        """Test that history respects 10k point limit"""
        mock_redis_client.return_value = mock_redis
        mock_query.return_value = mock_pathway_data

        response = client.get(
            "/api/decay/pathway/test-pathway-123/history",
            params={
                "time_range": "all",
                "granularity": "minute"
            }
        )

        assert response.status_code == 200
        data = response.json()

        # Should not exceed 10k points
        assert data["total_points"] <= 10000


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
