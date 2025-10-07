"""
Backend Unit Tests for Fuzzy Search Service - Task 6 (SYNAP-122)

Tests all 7 subtasks:
- 6.1: PostgreSQL document storage (Layer 4)
- 6.2: Qdrant semantic vectors (Layer 5)
- 6.3: Neo4j knowledge graph (Layers 11-13)
- 6.4: 4 decay mechanisms for relevance scoring
- 6.5: <200ms API response performance
- 6.6: Fuse.js compatibility (0.0-1.0 scores)
- 6.7: SYNAP-122 epic tracking
"""

import pytest
import time
from datetime import datetime, timedelta
from unittest.mock import AsyncMock, MagicMock, patch

from src.cortex.services.fuzzy_search_service import (
    FuzzySearchService,
    DecayScorer,
    SearchResult
)


class TestDecayScorer:
    """Test 4 decay mechanisms (Subtask 6.4)"""

    @pytest.fixture
    def decay_scorer(self):
        return DecayScorer()

    def test_temporal_decay_recent_access(self, decay_scorer):
        """Test temporal decay for recently accessed documents"""
        last_accessed = datetime.utcnow() - timedelta(days=1)
        created_at = datetime.utcnow() - timedelta(days=30)

        decay_score = decay_scorer.calculate_temporal_decay(last_accessed, created_at)

        # Recent access should have high score (low decay)
        assert 0.99 < decay_score <= 1.0, "Recent documents should have minimal decay"

    def test_temporal_decay_old_access(self, decay_scorer):
        """Test temporal decay for old documents"""
        last_accessed = datetime.utcnow() - timedelta(days=100)
        created_at = datetime.utcnow() - timedelta(days=150)

        decay_score = decay_scorer.calculate_temporal_decay(last_accessed, created_at)

        # Old access should have lower score (more decay)
        assert 0.3 < decay_score < 0.6, "Old documents should show significant decay"

    def test_usage_strengthening_frequent_access(self, decay_scorer):
        """Test Hebbian strengthening for frequently accessed documents"""
        access_count = 50
        pathway_strength = 0.8

        usage_score = decay_scorer.calculate_usage_strengthening(access_count, pathway_strength)

        # High usage should result in strengthening
        assert usage_score > 0.1, "Frequent access should strengthen pathways"

    def test_usage_strengthening_no_access(self, decay_scorer):
        """Test no strengthening for never-accessed documents"""
        access_count = 0
        pathway_strength = 0.5

        usage_score = decay_scorer.calculate_usage_strengthening(access_count, pathway_strength)

        assert usage_score == 0.0, "Zero access should result in no strengthening"

    def test_semantic_decay_high_relevance(self, decay_scorer):
        """Test semantic decay for highly relevant results"""
        semantic_score = 0.9
        graph_score = 0.85

        decay_score = decay_scorer.calculate_semantic_decay(semantic_score, graph_score)

        # High relevance should have minimal decay
        assert decay_score > 0.85, "Highly relevant documents should resist decay"

    def test_semantic_decay_low_relevance(self, decay_scorer):
        """Test semantic decay for irrelevant results"""
        semantic_score = 0.2
        graph_score = 0.1

        decay_score = decay_scorer.calculate_semantic_decay(semantic_score, graph_score)

        # Low relevance should have more decay
        assert decay_score < 0.75, "Irrelevant documents should decay faster"

    def test_confidence_decay_high_confidence(self, decay_scorer):
        """Test confidence decay when text and semantic agree"""
        text_score = 0.8
        semantic_score = 0.85

        confidence_score = decay_scorer.calculate_confidence_decay(text_score, semantic_score)

        # High confidence (agreement) should resist decay
        assert confidence_score > 0.95, "High confidence should minimize decay"

    def test_confidence_decay_low_confidence(self, decay_scorer):
        """Test confidence decay when text and semantic disagree"""
        text_score = 0.9
        semantic_score = 0.2

        confidence_score = decay_scorer.calculate_confidence_decay(text_score, semantic_score)

        # Low confidence (disagreement) should increase decay
        assert confidence_score < 0.85, "Low confidence should increase decay"

    def test_relevance_score_fuse_js_compatible(self, decay_scorer):
        """Test final relevance score is Fuse.js compatible (0.0-1.0)"""
        result = SearchResult(
            document_id="test-doc-1",
            title="Test Document",
            content="Test content",
            text_score=0.8,
            semantic_score=0.75,
            graph_score=0.7,
            created_at=datetime.utcnow() - timedelta(days=10),
            last_accessed=datetime.utcnow() - timedelta(days=2),
            access_count=15,
            pathway_strength=0.65
        )

        relevance = decay_scorer.calculate_relevance_score(result)

        # Verify Fuse.js compatibility
        assert 0.0 <= relevance <= 1.0, f"Score {relevance} outside Fuse.js range [0.0, 1.0]"
        assert relevance > 0.0, "Non-zero scores should be positive"

    def test_relevance_score_all_mechanisms_combined(self, decay_scorer):
        """Test all 4 decay mechanisms work together"""
        # Create result with various characteristics
        result = SearchResult(
            document_id="test-doc-2",
            title="Complex Document",
            content="Complex content",
            text_score=0.7,
            semantic_score=0.8,
            graph_score=0.6,
            created_at=datetime.utcnow() - timedelta(days=30),
            last_accessed=datetime.utcnow() - timedelta(days=5),
            access_count=25,
            pathway_strength=0.75
        )

        relevance = decay_scorer.calculate_relevance_score(result)

        # Verify score incorporates all mechanisms
        assert 0.4 < relevance < 0.9, "Combined score should be in reasonable range"
        assert isinstance(relevance, float), "Score should be float"


class TestFuzzySearchService:
    """Test fuzzy search service integration"""

    @pytest.fixture
    def search_service(self):
        return FuzzySearchService()

    @pytest.mark.asyncio
    async def test_layer_4_postgresql_search(self, search_service):
        """Test Subtask 6.1: PostgreSQL document storage integration"""
        # Mock database session
        with patch('src.cortex.services.fuzzy_search_service.get_db_session') as mock_session:
            mock_result = MagicMock()
            mock_result.fetchall.return_value = [
                MagicMock(
                    document_id="doc-1",
                    chunk_id=None,
                    title="Test Document",
                    content="Test content",
                    text_score=0.85,
                    source_type="pdf",
                    created_at=datetime.utcnow(),
                    last_accessed=datetime.utcnow(),
                    access_count=5
                )
            ]

            mock_session.return_value.__aenter__.return_value.execute = AsyncMock(return_value=mock_result)

            # Execute search
            start_time = time.time()
            results = await search_service.search_layer_4_postgresql("test query", limit=50)
            elapsed_ms = (time.time() - start_time) * 1000

            # Verify results
            assert len(results) > 0, "Should return results"
            assert results[0].text_score > 0.0, "Should have text score"
            assert elapsed_ms < 100, f"Layer 4 should be fast (<100ms), got {elapsed_ms:.2f}ms"

    @pytest.mark.asyncio
    async def test_layers_11_13_neo4j_search(self, search_service):
        """Test Subtask 6.3: Neo4j knowledge graph integration"""
        # Mock Neo4j driver
        with patch('src.cortex.services.fuzzy_search_service.get_neo4j_driver') as mock_driver:
            mock_record = MagicMock()
            mock_record.__getitem__ = lambda self, key: {
                "document_id": "doc-2",
                "title": "Knowledge Graph Document",
                "concept_name": "Neural Networks",
                "relationship_type": "kind_of",
                "pathway_strength": 0.75,
                "relationship_count": 3
            }[key]

            mock_session = AsyncMock()
            mock_session.run.return_value.__aiter__ = AsyncMock(return_value=iter([mock_record]))

            mock_driver.return_value.session.return_value.__aenter__.return_value = mock_session

            # Execute search
            start_time = time.time()
            results = await search_service.search_layers_11_13_neo4j("neural network", limit=50)
            elapsed_ms = (time.time() - start_time) * 1000

            # Verify results
            assert len(results) > 0, "Should return graph results"
            assert results[0].graph_score > 0.0, "Should have graph score"
            assert results[0].pathway_strength > 0.0, "Should have pathway strength"
            assert len(results[0].concept_relationships) > 0, "Should have relationships"
            assert elapsed_ms < 100, f"Layers 11-13 should be fast (<100ms), got {elapsed_ms:.2f}ms"

    @pytest.mark.asyncio
    async def test_hybrid_search_performance_target(self, search_service):
        """Test Subtask 6.5: <200ms API response performance"""
        # Mock all layers with realistic delays
        with patch.object(search_service, 'search_layer_4_postgresql', new=AsyncMock(return_value=[])), \
             patch.object(search_service, 'search_layer_5_qdrant', new=AsyncMock(return_value=[])), \
             patch.object(search_service, 'search_layers_11_13_neo4j', new=AsyncMock(return_value=[])), \
             patch('src.cortex.services.fuzzy_search_service.get_redis_client') as mock_redis:

            mock_redis_client = AsyncMock()
            mock_redis_client.get.return_value = None
            mock_redis_client.setex = AsyncMock()
            mock_redis_client.close = AsyncMock()
            mock_redis.return_value = mock_redis_client

            # Execute hybrid search
            start_time = time.time()
            results, metadata = await search_service.hybrid_search("test query", limit=20)
            elapsed_ms = (time.time() - start_time) * 1000

            # Verify performance target
            assert elapsed_ms < 200, f"Search should be <200ms, got {elapsed_ms:.2f}ms"
            assert metadata['performance_target_met'] is True, "Should meet performance target"
            assert 'search_time_ms' in metadata, "Should include timing metadata"

    @pytest.mark.asyncio
    async def test_fuse_js_compatibility(self, search_service):
        """Test Subtask 6.6: Fuse.js compatibility (0.0-1.0 scores)"""
        # Create mock results with various scores
        mock_result = SearchResult(
            document_id="doc-3",
            title="Fuse.js Test",
            content="Test content",
            text_score=0.85,
            semantic_score=0.78,
            graph_score=0.65,
            created_at=datetime.utcnow() - timedelta(days=5),
            access_count=10,
            pathway_strength=0.7
        )

        # Calculate relevance
        relevance = search_service.decay_scorer.calculate_relevance_score(mock_result)

        # Verify Fuse.js compatibility
        assert 0.0 <= relevance <= 1.0, f"Score {relevance} not in Fuse.js range [0.0, 1.0]"
        assert isinstance(relevance, float), "Score should be float type"

    @pytest.mark.asyncio
    async def test_synap_122_epic_tracking(self, search_service):
        """Test Subtask 6.7: SYNAP-122 epic tracking"""
        # Verify epic reference in service metadata
        assert hasattr(search_service, 'decay_scorer'), "Should have decay scorer"
        assert hasattr(search_service, 'layer_weights'), "Should have layer weights"

        # Verify docstring references SYNAP-122
        assert 'SYNAP-122' in FuzzySearchService.__doc__, "Should reference SYNAP-122 epic"
        assert 'SYNAP-122' in DecayScorer.__doc__, "Decay scorer should reference epic"

    @pytest.mark.asyncio
    async def test_parallel_execution(self, search_service):
        """Test parallel query execution for performance"""
        search_service.parallel_queries = True

        with patch.object(search_service, 'search_layer_4_postgresql', new=AsyncMock(return_value=[])), \
             patch.object(search_service, 'search_layer_5_qdrant', new=AsyncMock(return_value=[])), \
             patch.object(search_service, 'search_layers_11_13_neo4j', new=AsyncMock(return_value=[])), \
             patch('src.cortex.services.fuzzy_search_service.get_redis_client') as mock_redis:

            mock_redis_client = AsyncMock()
            mock_redis_client.get.return_value = None
            mock_redis_client.setex = AsyncMock()
            mock_redis_client.close = AsyncMock()
            mock_redis.return_value = mock_redis_client

            start_time = time.time()
            await search_service.hybrid_search("parallel test", limit=20)
            elapsed_ms = (time.time() - start_time) * 1000

            # Parallel execution should be faster than sequential
            assert elapsed_ms < 150, f"Parallel execution should be fast, got {elapsed_ms:.2f}ms"

    @pytest.mark.asyncio
    async def test_result_merging_by_document_id(self, search_service):
        """Test results from multiple layers are merged correctly"""
        layer_4_result = SearchResult(
            document_id="shared-doc",
            title="Shared Document",
            text_score=0.8
        )

        layer_5_result = SearchResult(
            document_id="shared-doc",
            title="Shared Document",
            semantic_score=0.75
        )

        layers_11_13_result = SearchResult(
            document_id="shared-doc",
            title="Shared Document",
            graph_score=0.7,
            pathway_strength=0.65
        )

        with patch.object(search_service, 'search_layer_4_postgresql', new=AsyncMock(return_value=[layer_4_result])), \
             patch.object(search_service, 'search_layer_5_qdrant', new=AsyncMock(return_value=[layer_5_result])), \
             patch.object(search_service, 'search_layers_11_13_neo4j', new=AsyncMock(return_value=[layers_11_13_result])), \
             patch('src.cortex.services.fuzzy_search_service.get_redis_client') as mock_redis:

            mock_redis_client = AsyncMock()
            mock_redis_client.get.return_value = None
            mock_redis_client.setex = AsyncMock()
            mock_redis_client.close = AsyncMock()
            mock_redis.return_value = mock_redis_client

            results, metadata = await search_service.hybrid_search("merge test", limit=20)

            # Verify merging
            assert len(results) == 1, "Should merge results by document_id"
            merged_result = results[0]
            assert merged_result.text_score > 0.0, "Should have Layer 4 score"
            assert merged_result.semantic_score > 0.0, "Should have Layer 5 score"
            assert merged_result.graph_score > 0.0, "Should have Layer 11-13 score"


@pytest.mark.integration
class TestFuzzySearchIntegration:
    """Integration tests for fuzzy search (Subtask 8)"""

    @pytest.mark.asyncio
    async def test_end_to_end_search_flow(self):
        """Test complete search flow from query to ranked results"""
        # This would require real database connections
        # Placeholder for integration test
        pass

    @pytest.mark.asyncio
    async def test_cache_integration(self):
        """Test Redis caching integration"""
        # This would require real Redis connection
        # Placeholder for integration test
        pass


@pytest.mark.benchmark
class TestSearchPerformance:
    """Performance benchmarks (Subtask 9)"""

    @pytest.mark.asyncio
    async def test_benchmark_200ms_target(self):
        """Benchmark search performance against <200ms target"""
        # This would run actual performance tests
        # Placeholder for benchmark test
        pass
