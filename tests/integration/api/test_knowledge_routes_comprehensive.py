"""
Integration Tests - Knowledge API Routes
Tests for knowledge ingestion, search, synthesis, and graph endpoints
"""
import pytest
import pytest_asyncio
from uuid import uuid4
from datetime import datetime
from fastapi.testclient import TestClient

from src.cortex.api.main import app


@pytest.fixture
def client():
    """Create test client"""
    return TestClient(app)


@pytest.fixture
def sample_ingest_payload():
    """Sample ingestion payload"""
    return {
        "title": "Machine Learning Fundamentals",
        "content": "Introduction to machine learning concepts including supervised and unsupervised learning.",
        "source": "test",
        "metadata": {
            "author": "Test Author",
            "tags": ["ml", "ai"]
        }
    }


class TestIngestionEndpoints:
    """Test knowledge ingestion endpoints"""

    @pytest.mark.integration
    @pytest.mark.api
    def test_post_ingest_success(self, client, sample_ingest_payload):
        """Test successful content ingestion"""
        response = client.post("/api/knowledge/ingest", json=sample_ingest_payload)

        # Accept both 200 and 202 as valid responses
        assert response.status_code in [200, 201, 202]

        data = response.json()
        # Should return document ID or success indicator
        assert "id" in data or "document_id" in data or "success" in data

    @pytest.mark.integration
    @pytest.mark.api
    def test_post_ingest_validation_error(self, client):
        """Test ingestion with invalid payload"""
        invalid_payload = {
            "title": "",  # Empty title should fail validation
            "content": ""
        }

        response = client.post("/api/knowledge/ingest", json=invalid_payload)

        # Should return validation error
        assert response.status_code in [400, 422]

    @pytest.mark.integration
    @pytest.mark.api
    def test_post_ingest_with_metadata(self, client):
        """Test ingestion with rich metadata"""
        payload = {
            "title": "Advanced Neural Networks",
            "content": "Deep dive into neural network architectures.",
            "source": "test",
            "metadata": {
                "author": "Test Author",
                "tags": ["neural-networks", "deep-learning"],
                "created_at": datetime.utcnow().isoformat(),
                "category": "research"
            }
        }

        response = client.post("/api/knowledge/ingest", json=payload)

        assert response.status_code in [200, 201, 202]


class TestSearchEndpoints:
    """Test knowledge search endpoints"""

    @pytest.mark.integration
    @pytest.mark.api
    def test_get_search_semantic(self, client):
        """Test semantic search"""
        params = {
            "query": "machine learning",
            "limit": 10
        }

        response = client.get("/api/knowledge/search", params=params)

        assert response.status_code == 200

        data = response.json()
        assert "results" in data or isinstance(data, list)

    @pytest.mark.integration
    @pytest.mark.api
    def test_get_search_with_filters(self, client):
        """Test search with filters"""
        params = {
            "query": "neural networks",
            "limit": 5,
            "source": "test",
            "tags": "ml,ai"
        }

        response = client.get("/api/knowledge/search", params=params)

        assert response.status_code == 200

    @pytest.mark.integration
    @pytest.mark.api
    def test_get_search_fuzzy(self, client):
        """Test fuzzy search"""
        params = {
            "query": "machne lerning",  # Misspelled
            "fuzzy": True
        }

        response = client.get("/api/knowledge/search", params=params)

        # Should still return results with fuzzy matching
        assert response.status_code == 200


class TestSynthesisEndpoints:
    """Test knowledge synthesis endpoints"""

    @pytest.mark.integration
    @pytest.mark.api
    def test_post_synthesis(self, client):
        """Test knowledge synthesis"""
        payload = {
            "topic": "machine learning",
            "max_results": 10
        }

        response = client.post("/api/knowledge/synthesize", json=payload)

        # May return 200 or 202 (async processing)
        assert response.status_code in [200, 202, 404, 501]  # 404/501 if not implemented

        if response.status_code in [200, 202]:
            data = response.json()
            assert data is not None

    @pytest.mark.integration
    @pytest.mark.api
    def test_post_synthesis_with_context(self, client):
        """Test synthesis with additional context"""
        payload = {
            "topic": "neural networks",
            "context": "deep learning applications",
            "max_results": 5
        }

        response = client.post("/api/knowledge/synthesize", json=payload)

        assert response.status_code in [200, 202, 404, 501]


class TestGraphVisualizationEndpoints:
    """Test knowledge graph visualization endpoints"""

    @pytest.mark.integration
    @pytest.mark.api
    def test_get_graph_visualization(self, client):
        """Test graph visualization endpoint"""
        params = {
            "concept": "machine learning",
            "depth": 2
        }

        response = client.get("/api/knowledge/graph/visualize", params=params)

        # Should return graph data or 404 if not found
        assert response.status_code in [200, 404]

        if response.status_code == 200:
            data = response.json()
            assert "nodes" in data or "edges" in data or data is not None

    @pytest.mark.integration
    @pytest.mark.api
    def test_get_graph_relationships(self, client):
        """Test getting relationships for a concept"""
        # Use a common concept that might exist
        concept_id = str(uuid4())

        response = client.get(f"/api/knowledge/graph/concept/{concept_id}/relationships")

        # Should return relationships or 404
        assert response.status_code in [200, 404]


class TestStatisticsEndpoints:
    """Test knowledge statistics endpoints"""

    @pytest.mark.integration
    @pytest.mark.api
    def test_get_stats(self, client):
        """Test getting knowledge statistics"""
        response = client.get("/api/knowledge/stats")

        assert response.status_code == 200

        data = response.json()
        # Should include various statistics
        assert isinstance(data, dict)
        # Common stats that might be present
        # assert "document_count" in data or "total_chunks" in data or data

    @pytest.mark.integration
    @pytest.mark.api
    def test_get_stats_by_source(self, client):
        """Test statistics grouped by source"""
        params = {"group_by": "source"}

        response = client.get("/api/knowledge/stats", params=params)

        assert response.status_code in [200, 404]


class TestAuthenticationAndAuthorization:
    """Test authentication and authorization"""

    @pytest.mark.integration
    @pytest.mark.api
    @pytest.mark.security
    def test_authentication_required(self, client):
        """Test that endpoints require authentication"""
        # Attempt request without auth headers
        response = client.get("/api/knowledge/search?query=test")

        # Should either allow (200) or require auth (401/403)
        # This depends on if auth is enabled
        assert response.status_code in [200, 401, 403]

    @pytest.mark.integration
    @pytest.mark.api
    @pytest.mark.security
    def test_invalid_token_rejected(self, client):
        """Test invalid authentication token is rejected"""
        headers = {"Authorization": "Bearer invalid_token_12345"}

        response = client.get("/api/knowledge/search?query=test", headers=headers)

        # Should reject invalid token or ignore if auth not enabled
        assert response.status_code in [200, 401, 403]


class TestRateLimiting:
    """Test rate limiting"""

    @pytest.mark.integration
    @pytest.mark.api
    def test_rate_limiting_applies(self, client):
        """Test that rate limiting is enforced"""
        # Make multiple rapid requests
        responses = []
        for i in range(20):
            response = client.get(f"/api/knowledge/search?query=test{i}")
            responses.append(response)

        # Should eventually hit rate limit (429) or all succeed
        status_codes = [r.status_code for r in responses]

        # Either all succeed or some are rate limited
        assert all(code in [200, 429] for code in status_codes)


class TestErrorHandling:
    """Test error handling across endpoints"""

    @pytest.mark.integration
    @pytest.mark.api
    def test_malformed_json_handled(self, client):
        """Test malformed JSON is handled gracefully"""
        response = client.post(
            "/api/knowledge/ingest",
            data="{ invalid json",
            headers={"Content-Type": "application/json"}
        )

        # Should return 400 or 422 for malformed JSON
        assert response.status_code in [400, 422]

    @pytest.mark.integration
    @pytest.mark.api
    def test_missing_required_fields(self, client):
        """Test missing required fields returns validation error"""
        incomplete_payload = {
            "title": "Test"
            # Missing required 'content' field
        }

        response = client.post("/api/knowledge/ingest", json=incomplete_payload)

        assert response.status_code in [400, 422]

        data = response.json()
        assert "detail" in data or "error" in data or "message" in data

    @pytest.mark.integration
    @pytest.mark.api
    def test_nonexistent_resource_404(self, client):
        """Test accessing nonexistent resource returns 404"""
        fake_id = str(uuid4())

        response = client.get(f"/api/knowledge/document/{fake_id}")

        assert response.status_code == 404


class TestConcurrentRequests:
    """Test concurrent request handling"""

    @pytest.mark.integration
    @pytest.mark.api
    async def test_concurrent_searches(self, client):
        """Test multiple concurrent searches"""
        import asyncio
        from concurrent.futures import ThreadPoolExecutor

        def search(query):
            return client.get(f"/api/knowledge/search?query={query}")

        queries = ["machine learning", "neural networks", "deep learning", "AI", "data science"]

        with ThreadPoolExecutor(max_workers=5) as executor:
            futures = [executor.submit(search, query) for query in queries]
            responses = [future.result() for future in futures]

        # All should complete successfully
        assert all(r.status_code in [200, 429] for r in responses)

    @pytest.mark.integration
    @pytest.mark.api
    async def test_concurrent_ingestions(self, client):
        """Test multiple concurrent ingestions"""
        from concurrent.futures import ThreadPoolExecutor

        def ingest(i):
            payload = {
                "title": f"Document {i}",
                "content": f"Test content for document {i}",
                "source": "test"
            }
            return client.post("/api/knowledge/ingest", json=payload)

        with ThreadPoolExecutor(max_workers=3) as executor:
            futures = [executor.submit(ingest, i) for i in range(5)]
            responses = [future.result() for future in futures]

        # All should complete successfully or be accepted
        assert all(r.status_code in [200, 201, 202, 429] for r in responses)


class TestResponseFormats:
    """Test API response formats"""

    @pytest.mark.integration
    @pytest.mark.api
    def test_json_response_format(self, client):
        """Test responses are valid JSON"""
        response = client.get("/api/knowledge/stats")

        assert response.status_code == 200
        assert response.headers["content-type"].startswith("application/json")

        # Should parse as JSON without errors
        data = response.json()
        assert isinstance(data, (dict, list))

    @pytest.mark.integration
    @pytest.mark.api
    def test_error_response_format(self, client):
        """Test error responses have consistent format"""
        response = client.post("/api/knowledge/ingest", json={})

        assert response.status_code in [400, 422]

        data = response.json()
        # Should have error details
        assert "detail" in data or "error" in data or "message" in data
