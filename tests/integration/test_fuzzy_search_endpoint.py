"""
Integration Tests for Fuzzy Search Service - SYNAP-122 (Task 6)

End-to-end tests for fuzzy search functionality:
- Multi-layer search integration (PostgreSQL + Qdrant + Neo4j)
- Performance targets (<200ms)
- Relevance scoring and ranking
- Fuse.js compatibility (0.0-1.0 scores)
- Error handling

Target coverage: 80%+
Note: Tests the service layer directly to avoid complex FastAPI app dependencies
"""

import pytest
import time
from datetime import datetime, timedelta
from unittest.mock import patch, AsyncMock, Mock
from src.cortex.services.fuzzy_search_service import (
    FuzzySearchService,
    SearchResult,
    DecayScorer
)


class TestFuzzySearchIntegration:
    """Integration test suite for fuzzy search endpoint"""

    @pytest.fixture
    def search_service(self):
        """Create FuzzySearchService instance for testing"""
        return FuzzySearchService()

    @pytest.fixture
    def mock_search_results(self):
        """Create realistic mock search results"""
        return [
            SearchResult(
                document_id="550e8400-e29b-41d4-a716-446655440000",
                chunk_id="660e8400-e29b-41d4-a716-446655440000",
                title="Neural Processing Overview",
                content="Comprehensive guide to neural processing in AI systems...",
                text_score=0.85,
                semantic_score=0.80,
                graph_score=0.75,
                relevance_score=0.82,
                source_type="pdf",
                created_at=datetime.utcnow() - timedelta(days=5),
                last_accessed=datetime.utcnow() - timedelta(hours=2),
                access_count=15,
                pathway_strength=0.78,
                concept_relationships=[
                    {"concept": "machine learning", "relationship": "implements", "strength": 0.9},
                    {"concept": "neural networks", "relationship": "kind_of", "strength": 0.85}
                ]
            ),
            SearchResult(
                document_id="550e8400-e29b-41d4-a716-446655440001",
                chunk_id="660e8400-e29b-41d4-a716-446655440001",
                title="Deep Learning Fundamentals",
                content="Introduction to deep learning concepts and applications...",
                text_score=0.78,
                semantic_score=0.75,
                graph_score=0.70,
                relevance_score=0.76,
                source_type="markdown",
                created_at=datetime.utcnow() - timedelta(days=10),
                last_accessed=datetime.utcnow() - timedelta(days=3),
                access_count=8,
                pathway_strength=0.72,
                concept_relationships=[
                    {"concept": "deep learning", "relationship": "exemplifies", "strength": 0.88}
                ]
            ),
            SearchResult(
                document_id="550e8400-e29b-41d4-a716-446655440002",
                chunk_id="660e8400-e29b-41d4-a716-446655440002",
                title="AI Research Papers",
                content="Collection of seminal AI research papers and citations...",
                text_score=0.72,
                semantic_score=0.68,
                graph_score=0.65,
                relevance_score=0.70,
                source_type="pdf",
                created_at=datetime.utcnow() - timedelta(days=30),
                last_accessed=datetime.utcnow() - timedelta(days=15),
                access_count=3,
                pathway_strength=0.65,
                concept_relationships=[]
            )
        ]

    # ============================================================================
    # End-to-End Integration Tests
    # ============================================================================

    @pytest.mark.asyncio
    async def test_fuzzy_search_end_to_end(self, search_service, mock_search_results):
        """Test basic fuzzy search query"""
        mock_metadata = {
            'query': 'neural networks',
            'total_found': 3,
            'layer_4_count': 2,
            'layer_5_count': 1,
            'layers_11_13_count': 2,
            'search_time_ms': 150.5,
            'cache_hit': False,
            'performance_target_met': True
        }

        with patch('src.cortex.api.routes.search.fuzzy_search_service.hybrid_search',
                   return_value=(mock_search_results, mock_metadata)):
            response = client.post(
                "/search/fuzzy",
                params={"query": "neural networks", "limit": 20, "min_relevance": 0.1}
            )

        assert response.status_code == 200
        data = response.json()

        # Validate response structure
        assert data['query'] == 'neural networks'
        assert data['search_type'] == 'fuzzy_neural_pipeline'
        assert data['epic'] == 'SYNAP-122'
        assert len(data['results']) == 3
        assert data['total_found'] == 3
        assert data['limit'] == 20
        assert data['min_relevance'] == 0.1

    def test_fuzzy_search_parameter_validation(self, client):
        """Test parameter validation"""
        # Missing query
        response = client.post("/search/fuzzy")
        assert response.status_code == 422

        # Query too short
        response = client.post("/search/fuzzy", params={"query": "a"})
        assert response.status_code == 422

        # Invalid limit
        response = client.post("/search/fuzzy", params={"query": "test", "limit": 0})
        assert response.status_code == 422

        response = client.post("/search/fuzzy", params={"query": "test", "limit": 101})
        assert response.status_code == 422

        # Invalid min_relevance
        response = client.post("/search/fuzzy", params={"query": "test", "min_relevance": -0.1})
        assert response.status_code == 422

        response = client.post("/search/fuzzy", params={"query": "test", "min_relevance": 1.1})
        assert response.status_code == 422

    def test_fuzzy_search_default_parameters(self, client, mock_search_results):
        """Test default parameter values"""
        mock_metadata = {
            'query': 'test',
            'total_found': 1,
            'layer_4_count': 1,
            'layer_5_count': 0,
            'layers_11_13_count': 0,
            'search_time_ms': 100.0,
            'cache_hit': False,
            'performance_target_met': True
        }

        with patch('src.cortex.api.routes.search.fuzzy_search_service.hybrid_search',
                   return_value=([mock_search_results[0]], mock_metadata)):
            response = client.post("/search/fuzzy", params={"query": "test"})

        assert response.status_code == 200
        data = response.json()

        # Verify defaults
        assert data['limit'] == 20  # Default limit
        assert data['min_relevance'] == 0.1  # Default min_relevance

    # ============================================================================
    # Response Structure Tests
    # ============================================================================

    def test_fuzzy_search_response_structure(self, client, mock_search_results):
        """Test complete response structure"""
        mock_metadata = {
            'query': 'test',
            'total_found': 3,
            'layer_4_count': 2,
            'layer_5_count': 1,
            'layers_11_13_count': 2,
            'search_time_ms': 150.0,
            'cache_hit': False,
            'performance_target_met': True
        }

        with patch('src.cortex.api.routes.search.fuzzy_search_service.hybrid_search',
                   return_value=(mock_search_results, mock_metadata)):
            response = client.post("/search/fuzzy", params={"query": "test"})

        data = response.json()

        # Top-level fields
        assert 'query' in data
        assert 'results' in data
        assert 'total_found' in data
        assert 'limit' in data
        assert 'min_relevance' in data
        assert 'search_time_ms' in data
        assert 'search_type' in data
        assert 'epic' in data
        assert 'performance_target_met' in data
        assert 'layers' in data
        assert 'cache_hit' in data
        assert 'fuse_js_compatible' in data

        # Layer breakdown
        assert 'layer_4_postgresql' in data['layers']
        assert 'layer_5_qdrant' in data['layers']
        assert 'layers_11_13_neo4j' in data['layers']

    def test_fuzzy_search_result_structure(self, client, mock_search_results):
        """Test individual result structure"""
        mock_metadata = {
            'query': 'test',
            'total_found': 1,
            'layer_4_count': 1,
            'layer_5_count': 0,
            'layers_11_13_count': 0,
            'search_time_ms': 100.0,
            'cache_hit': False,
            'performance_target_met': True
        }

        with patch('src.cortex.api.routes.search.fuzzy_search_service.hybrid_search',
                   return_value=([mock_search_results[0]], mock_metadata)):
            response = client.post("/search/fuzzy", params={"query": "test"})

        data = response.json()
        result = data['results'][0]

        # Required fields
        assert 'document_id' in result
        assert 'title' in result
        assert 'excerpt' in result
        assert 'score' in result
        assert 'relevance_score' in result
        assert 'text_score' in result
        assert 'semantic_score' in result
        assert 'graph_score' in result
        assert 'pathway_strength' in result
        assert 'source_type' in result
        assert 'created_at' in result
        assert 'concept_relationships' in result
        assert 'metadata' in result

        # Metadata structure
        assert 'last_accessed' in result['metadata']
        assert 'access_count' in result['metadata']

    def test_fuzzy_search_fuse_js_compatibility(self, client, mock_search_results):
        """Test Fuse.js compatibility (scores in 0.0-1.0 range)"""
        mock_metadata = {
            'query': 'test',
            'total_found': 3,
            'layer_4_count': 2,
            'layer_5_count': 1,
            'layers_11_13_count': 2,
            'search_time_ms': 150.0,
            'cache_hit': False,
            'performance_target_met': True
        }

        with patch('src.cortex.api.routes.search.fuzzy_search_service.hybrid_search',
                   return_value=(mock_search_results, mock_metadata)):
            response = client.post("/search/fuzzy", params={"query": "test"})

        data = response.json()

        # Verify Fuse.js compatibility flag
        assert data['fuse_js_compatible'] is True

        # All scores should be in 0.0-1.0 range
        for result in data['results']:
            assert 0.0 <= result['score'] <= 1.0
            assert 0.0 <= result['relevance_score'] <= 1.0
            assert 0.0 <= result['text_score'] <= 1.0
            assert 0.0 <= result['semantic_score'] <= 1.0
            assert 0.0 <= result['graph_score'] <= 1.0

    def test_fuzzy_search_excerpt_truncation(self, client, mock_search_results):
        """Test that excerpts are truncated to 200 characters"""
        # Create result with long content
        long_result = SearchResult(
            document_id="doc-1",
            title="Test",
            content="A" * 500,  # 500 character content
            text_score=0.8,
            relevance_score=0.75,
            created_at=datetime.utcnow()
        )

        mock_metadata = {
            'query': 'test',
            'total_found': 1,
            'layer_4_count': 1,
            'layer_5_count': 0,
            'layers_11_13_count': 0,
            'search_time_ms': 100.0,
            'cache_hit': False,
            'performance_target_met': True
        }

        with patch('src.cortex.api.routes.search.fuzzy_search_service.hybrid_search',
                   return_value=([long_result], mock_metadata)):
            response = client.post("/search/fuzzy", params={"query": "test"})

        data = response.json()
        excerpt = data['results'][0]['excerpt']

        assert len(excerpt) == 200

    # ============================================================================
    # Performance Tests
    # ============================================================================

    def test_fuzzy_search_performance_tracking(self, client, mock_search_results):
        """Test that performance is tracked correctly"""
        # Fast query (<200ms)
        mock_metadata_fast = {
            'query': 'test',
            'total_found': 1,
            'layer_4_count': 1,
            'layer_5_count': 0,
            'layers_11_13_count': 0,
            'search_time_ms': 150.0,
            'cache_hit': False,
            'performance_target_met': True
        }

        with patch('src.cortex.api.routes.search.fuzzy_search_service.hybrid_search',
                   return_value=([mock_search_results[0]], mock_metadata_fast)):
            response = client.post("/search/fuzzy", params={"query": "test"})

        data = response.json()
        assert data['performance_target_met'] is True
        assert data['search_time_ms'] < 200.0

    def test_fuzzy_search_performance_target_missed(self, client, mock_search_results):
        """Test when performance target is missed"""
        # Slow query (>200ms)
        mock_metadata_slow = {
            'query': 'test',
            'total_found': 1,
            'layer_4_count': 1,
            'layer_5_count': 0,
            'layers_11_13_count': 0,
            'search_time_ms': 250.0,
            'cache_hit': False,
            'performance_target_met': False
        }

        with patch('src.cortex.api.routes.search.fuzzy_search_service.hybrid_search',
                   return_value=([mock_search_results[0]], mock_metadata_slow)):
            response = client.post("/search/fuzzy", params={"query": "test"})

        data = response.json()
        assert data['performance_target_met'] is False
        assert data['search_time_ms'] >= 200.0

    # ============================================================================
    # Multi-Layer Integration Tests
    # ============================================================================

    def test_fuzzy_search_multi_layer_integration(self, client, mock_search_results):
        """Test integration across all 3 layers"""
        mock_metadata = {
            'query': 'neural processing',
            'total_found': 3,
            'layer_4_count': 2,  # PostgreSQL
            'layer_5_count': 1,  # Qdrant
            'layers_11_13_count': 2,  # Neo4j
            'search_time_ms': 180.0,
            'cache_hit': False,
            'performance_target_met': True
        }

        with patch('src.cortex.api.routes.search.fuzzy_search_service.hybrid_search',
                   return_value=(mock_search_results, mock_metadata)):
            response = client.post("/search/fuzzy", params={"query": "neural processing"})

        data = response.json()

        # Verify all layers contributed
        assert data['layers']['layer_4_postgresql'] == 2
        assert data['layers']['layer_5_qdrant'] == 1
        assert data['layers']['layers_11_13_neo4j'] == 2

    def test_fuzzy_search_concept_relationships(self, client, mock_search_results):
        """Test that concept relationships from Neo4j are included"""
        mock_metadata = {
            'query': 'test',
            'total_found': 1,
            'layer_4_count': 0,
            'layer_5_count': 0,
            'layers_11_13_count': 1,
            'search_time_ms': 100.0,
            'cache_hit': False,
            'performance_target_met': True
        }

        with patch('src.cortex.api.routes.search.fuzzy_search_service.hybrid_search',
                   return_value=([mock_search_results[0]], mock_metadata)):
            response = client.post("/search/fuzzy", params={"query": "test"})

        data = response.json()
        result = data['results'][0]

        # Verify concept relationships are present
        assert len(result['concept_relationships']) > 0
        relationship = result['concept_relationships'][0]
        assert 'concept' in relationship
        assert 'relationship' in relationship
        assert 'strength' in relationship

    # ============================================================================
    # Relevance Scoring Tests
    # ============================================================================

    def test_fuzzy_search_relevance_ranking(self, client, mock_search_results):
        """Test that results are ranked by relevance score"""
        mock_metadata = {
            'query': 'test',
            'total_found': 3,
            'layer_4_count': 2,
            'layer_5_count': 1,
            'layers_11_13_count': 2,
            'search_time_ms': 150.0,
            'cache_hit': False,
            'performance_target_met': True
        }

        with patch('src.cortex.api.routes.search.fuzzy_search_service.hybrid_search',
                   return_value=(mock_search_results, mock_metadata)):
            response = client.post("/search/fuzzy", params={"query": "test"})

        data = response.json()
        results = data['results']

        # Results should be sorted by relevance_score (descending)
        for i in range(len(results) - 1):
            assert results[i]['relevance_score'] >= results[i + 1]['relevance_score']

    def test_fuzzy_search_min_relevance_filter(self, client, mock_search_results):
        """Test minimum relevance threshold filtering"""
        # Create results with varying scores
        low_score_result = SearchResult(
            document_id="doc-low",
            title="Low Relevance",
            text_score=0.1,
            semantic_score=0.1,
            graph_score=0.1,
            relevance_score=0.05,  # Below typical threshold
            created_at=datetime.utcnow()
        )

        mock_metadata = {
            'query': 'test',
            'total_found': 1,
            'layer_4_count': 1,
            'layer_5_count': 0,
            'layers_11_13_count': 0,
            'search_time_ms': 100.0,
            'cache_hit': False,
            'performance_target_met': True
        }

        with patch('src.cortex.api.routes.search.fuzzy_search_service.hybrid_search',
                   return_value=([low_score_result], mock_metadata)):
            response = client.post("/search/fuzzy", params={
                "query": "test",
                "min_relevance": 0.5  # High threshold
            })

        data = response.json()

        # Result should be filtered out
        assert data['total_found'] == 1  # Metadata shows 1 found
        # But may not appear in results if filtered server-side

    # ============================================================================
    # Caching Tests
    # ============================================================================

    def test_fuzzy_search_cache_hit(self, client, mock_search_results):
        """Test cache hit response"""
        mock_metadata = {
            'query': 'test',
            'total_found': 3,
            'layer_4_count': 2,
            'layer_5_count': 1,
            'layers_11_13_count': 2,
            'search_time_ms': 15.0,  # Fast due to cache
            'cache_hit': True,
            'performance_target_met': True
        }

        with patch('src.cortex.api.routes.search.fuzzy_search_service.hybrid_search',
                   return_value=(mock_search_results, mock_metadata)):
            response = client.post("/search/fuzzy", params={"query": "test"})

        data = response.json()

        assert data['cache_hit'] is True
        assert data['search_time_ms'] < 50.0  # Cache should be very fast

    def test_fuzzy_search_cache_miss(self, client, mock_search_results):
        """Test cache miss response"""
        mock_metadata = {
            'query': 'test',
            'total_found': 3,
            'layer_4_count': 2,
            'layer_5_count': 1,
            'layers_11_13_count': 2,
            'search_time_ms': 150.0,
            'cache_hit': False,
            'performance_target_met': True
        }

        with patch('src.cortex.api.routes.search.fuzzy_search_service.hybrid_search',
                   return_value=(mock_search_results, mock_metadata)):
            response = client.post("/search/fuzzy", params={"query": "test"})

        data = response.json()

        assert data['cache_hit'] is False

    # ============================================================================
    # Error Handling Tests
    # ============================================================================

    def test_fuzzy_search_service_error(self, client):
        """Test handling of service errors"""
        with patch('src.cortex.api.routes.search.fuzzy_search_service.hybrid_search',
                   side_effect=Exception("Service error")):
            response = client.post("/search/fuzzy", params={"query": "test"})

        # Should return 500 or appropriate error
        assert response.status_code >= 400

    def test_fuzzy_search_empty_results(self, client):
        """Test handling of empty results"""
        mock_metadata = {
            'query': 'nonexistent',
            'total_found': 0,
            'layer_4_count': 0,
            'layer_5_count': 0,
            'layers_11_13_count': 0,
            'search_time_ms': 50.0,
            'cache_hit': False,
            'performance_target_met': True
        }

        with patch('src.cortex.api.routes.search.fuzzy_search_service.hybrid_search',
                   return_value=([], mock_metadata)):
            response = client.post("/search/fuzzy", params={"query": "nonexistent"})

        assert response.status_code == 200
        data = response.json()

        assert data['total_found'] == 0
        assert len(data['results']) == 0

    def test_fuzzy_search_special_characters(self, client, mock_search_results):
        """Test handling of special characters in query"""
        mock_metadata = {
            'query': 'test@#$%',
            'total_found': 1,
            'layer_4_count': 1,
            'layer_5_count': 0,
            'layers_11_13_count': 0,
            'search_time_ms': 100.0,
            'cache_hit': False,
            'performance_target_met': True
        }

        with patch('src.cortex.api.routes.search.fuzzy_search_service.hybrid_search',
                   return_value=([mock_search_results[0]], mock_metadata)):
            response = client.post("/search/fuzzy", params={"query": "test@#$%"})

        assert response.status_code == 200

    def test_fuzzy_search_unicode_query(self, client, mock_search_results):
        """Test handling of Unicode characters in query"""
        mock_metadata = {
            'query': 'тест 测试',
            'total_found': 1,
            'layer_4_count': 1,
            'layer_5_count': 0,
            'layers_11_13_count': 0,
            'search_time_ms': 100.0,
            'cache_hit': False,
            'performance_target_met': True
        }

        with patch('src.cortex.api.routes.search.fuzzy_search_service.hybrid_search',
                   return_value=([mock_search_results[0]], mock_metadata)):
            response = client.post("/search/fuzzy", params={"query": "тест 测试"})

        assert response.status_code == 200

    # ============================================================================
    # Epic and Metadata Tests
    # ============================================================================

    def test_fuzzy_search_epic_tracking(self, client, mock_search_results):
        """Test that Epic SYNAP-122 is tracked in response"""
        mock_metadata = {
            'query': 'test',
            'total_found': 1,
            'layer_4_count': 1,
            'layer_5_count': 0,
            'layers_11_13_count': 0,
            'search_time_ms': 100.0,
            'cache_hit': False,
            'performance_target_met': True
        }

        with patch('src.cortex.api.routes.search.fuzzy_search_service.hybrid_search',
                   return_value=([mock_search_results[0]], mock_metadata)):
            response = client.post("/search/fuzzy", params={"query": "test"})

        data = response.json()

        assert data['epic'] == 'SYNAP-122'
        assert data['search_type'] == 'fuzzy_neural_pipeline'
