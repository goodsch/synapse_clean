"""
Simple Integration Tests for Fuzzy Search - SYNAP-122 (Task 6)

Simplified integration tests that test the service layer without full FastAPI app.
"""

import pytest
from datetime import datetime, timedelta
from unittest.mock import patch, AsyncMock, Mock
from src.cortex.services.fuzzy_search_service import (
    FuzzySearchService,
    SearchResult,
    DecayScorer
)


class TestFuzzySearchServiceIntegration:
    """Integration tests for FuzzySearchService"""

    @pytest.fixture
    def search_service(self):
        """Create service instance"""
        return FuzzySearchService()

    @pytest.mark.asyncio
    async def test_end_to_end_search_flow(self, search_service):
        """Test complete search flow from query to ranked results"""
        # Mock all layer searches
        mock_pg_results = [
            SearchResult(
                document_id="doc-1",
                title="PostgreSQL Result",
                content="Test content from PostgreSQL",
                text_score=0.8,
                created_at=datetime.utcnow() - timedelta(days=5),
                access_count=10
            )
        ]

        mock_neo4j_results = [
            SearchResult(
                document_id="doc-1",  # Same document
                graph_score=0.7,
                pathway_strength=0.75,
                concept_relationships=[{"concept": "test", "relationship": "implements", "strength": 0.9}]
            )
        ]

        with patch.object(search_service, 'search_layer_4_postgresql', return_value=mock_pg_results), \
             patch.object(search_service, 'search_layer_5_qdrant', return_value=[]), \
             patch.object(search_service, 'search_layers_11_13_neo4j', return_value=mock_neo4j_results):

            # Mock Redis
            mock_redis = AsyncMock()
            mock_redis.get = AsyncMock(return_value=None)
            mock_redis.close = AsyncMock()

            with patch('src.cortex.services.fuzzy_search_service.get_redis_client', return_value=mock_redis):
                results, metadata = await search_service.hybrid_search("test query", limit=10, min_relevance=0.1)

        # Verify results
        assert len(results) > 0
        assert metadata['total_found'] > 0
        assert metadata['layer_4_count'] == 1
        assert metadata['layers_11_13_count'] == 1

        # Verify result merging (same document from multiple layers)
        result = results[0]
        assert result.document_id == "doc-1"
        assert result.text_score > 0
        assert result.graph_score > 0
        assert result.relevance_score > 0

    @pytest.mark.asyncio
    async def test_performance_target_met(self, search_service):
        """Test that <200ms performance target is met"""
        # Mock fast searches
        with patch.object(search_service, 'search_layer_4_postgresql', return_value=[]), \
             patch.object(search_service, 'search_layer_5_qdrant', return_value=[]), \
             patch.object(search_service, 'search_layers_11_13_neo4j', return_value=[]):

            mock_redis = AsyncMock()
            mock_redis.get = AsyncMock(return_value=None)
            mock_redis.close = AsyncMock()

            with patch('src.cortex.services.fuzzy_search_service.get_redis_client', return_value=mock_redis):
                start_time = time.time()
                results, metadata = await search_service.hybrid_search("test", limit=10, min_relevance=0.0)
                elapsed_ms = (time.time() - start_time) * 1000

        # Should meet performance target
        assert elapsed_ms < 200.0
        assert metadata['performance_target_met'] is True

    @pytest.mark.asyncio
    async def test_relevance_score_calculation(self, search_service):
        """Test that relevance scores are properly calculated with decay"""
        # Create results with different characteristics
        recent_popular = SearchResult(
            document_id="doc-recent",
            title="Recent Popular",
            text_score=0.8,
            semantic_score=0.75,
            graph_score=0.7,
            created_at=datetime.utcnow() - timedelta(days=1),
            last_accessed=datetime.utcnow(),
            access_count=100,
            pathway_strength=0.85
        )

        old_unused = SearchResult(
            document_id="doc-old",
            title="Old Unused",
            text_score=0.7,
            semantic_score=0.65,
            graph_score=0.6,
            created_at=datetime.utcnow() - timedelta(days=365),
            last_accessed=datetime.utcnow() - timedelta(days=300),
            access_count=1,
            pathway_strength=0.1
        )

        with patch.object(search_service, 'search_layer_4_postgresql', return_value=[recent_popular, old_unused]), \
             patch.object(search_service, 'search_layer_5_qdrant', return_value=[]), \
             patch.object(search_service, 'search_layers_11_13_neo4j', return_value=[]):

            mock_redis = AsyncMock()
            mock_redis.get = AsyncMock(return_value=None)
            mock_redis.close = AsyncMock()

            with patch('src.cortex.services.fuzzy_search_service.get_redis_client', return_value=mock_redis):
                results, metadata = await search_service.hybrid_search("test", limit=10, min_relevance=0.0)

        # Recent popular should score higher than old unused
        assert len(results) == 2
        assert results[0].document_id == "doc-recent"
        assert results[1].document_id == "doc-old"
        assert results[0].relevance_score > results[1].relevance_score

    @pytest.mark.asyncio
    async def test_fuse_js_compatibility(self, search_service):
        """Test that all scores are in Fuse.js compatible range (0.0-1.0)"""
        mock_result = SearchResult(
            document_id="doc-1",
            text_score=0.8,
            semantic_score=0.7,
            graph_score=0.6,
            created_at=datetime.utcnow()
        )

        with patch.object(search_service, 'search_layer_4_postgresql', return_value=[mock_result]), \
             patch.object(search_service, 'search_layer_5_qdrant', return_value=[]), \
             patch.object(search_service, 'search_layers_11_13_neo4j', return_value=[]):

            mock_redis = AsyncMock()
            mock_redis.get = AsyncMock(return_value=None)
            mock_redis.close = AsyncMock()

            with patch('src.cortex.services.fuzzy_search_service.get_redis_client', return_value=mock_redis):
                results, metadata = await search_service.hybrid_search("test", limit=10, min_relevance=0.0)

        # All scores must be in 0.0-1.0 range
        for result in results:
            assert 0.0 <= result.relevance_score <= 1.0
            assert 0.0 <= result.text_score <= 1.0
            assert 0.0 <= result.semantic_score <= 1.0
            assert 0.0 <= result.graph_score <= 1.0


import time
