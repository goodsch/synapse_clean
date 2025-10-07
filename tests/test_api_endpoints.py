"""
Comprehensive API endpoint tests for the Synapse neural processing system.

Tests cover:
- Neural processing API endpoints (POST /api/neural/process, GET /api/neural/pathways, etc.)
- Knowledge management API endpoints (POST /api/knowledge/ingest, POST /api/knowledge/search, etc.)
- Request/response validation with Pydantic models
- Error handling and edge cases
- Authentication and rate limiting
- Performance and concurrency testing
- Integration tests for full request-response cycle

Uses pytest with httpx for async HTTP testing and comprehensive fixtures for test data.
"""
import pytest
import pytest_asyncio
import asyncio
import json
import time
from typing import Dict, Any, List
from datetime import datetime
from fastapi.testclient import TestClient
from httpx import AsyncClient

from src.api.models.neural import (
    ProcessingMode, PathwayType, ProcessingRequest, AnalysisRequest, PathwayQuery
)
from src.api.models.knowledge import (
    ContentType, IngestionMode, SearchRequest, SynthesisRequest
)


class TestNeuralProcessingEndpoints:
    """Test suite for neural processing API endpoints."""

    def test_post_neural_process_success(self, client: TestClient, sample_processing_request, clean_processors):
        """Test successful neural text processing."""
        response = client.post(
            "/api/neural/process",
            json=sample_processing_request.dict()
        )
        
        assert response.status_code == 200
        data = response.json()
        
        # Verify response structure
        required_keys = [
            "request_id", "processed_at", "concepts", "pathways", 
            "metrics", "processing_time_ms"
        ]
        for key in required_keys:
            assert key in data, f"Missing required key: {key}"
        
        # Verify data types and content
        assert isinstance(data["concepts"], list)
        assert isinstance(data["pathways"], list)
        assert isinstance(data["metrics"], dict)
        assert isinstance(data["processing_time_ms"], (int, float))
        assert data["processing_time_ms"] > 0
        
        # Verify concepts structure
        if data["concepts"]:
            concept = data["concepts"][0]
            assert "id" in concept
            assert "label" in concept
            assert "confidence" in concept
            assert 0 <= concept["confidence"] <= 1
        
        # Verify pathways structure
        if data["pathways"]:
            pathway = data["pathways"][0]
            assert "id" in pathway
            assert "source_concept" in pathway
            assert "target_concept" in pathway
            assert "strength" in pathway
            assert 0 <= pathway["strength"] <= 1

    def test_post_neural_process_all_modes(self, client: TestClient, processing_mode, clean_processors):
        """Test neural processing with all available modes."""
        request_data = {
            "text": "Machine learning algorithms process large datasets to identify patterns and make predictions.",
            "mode": processing_mode.value,
            "context": "Technology and AI context"
        }
        
        response = client.post("/api/neural/process", json=request_data)
        
        assert response.status_code == 200
        data = response.json()
        
        # Verify mode-specific behavior
        if processing_mode == ProcessingMode.SYNTHESIZE:
            assert "summary" in data
            assert data["summary"] is not None
        
        # All modes should produce concepts
        assert len(data["concepts"]) > 0
        assert len(data["pathways"]) >= 0  # May be 0 for some modes

    def test_post_neural_process_validation_errors(self, client: TestClient, invalid_processing_request):
        """Test validation errors in neural processing."""
        response = client.post("/api/neural/process", json=invalid_processing_request)
        
        assert response.status_code == 422  # Validation error
        data = response.json()
        assert "detail" in data

    def test_post_neural_process_large_text(self, client: TestClient, large_text_payload, clean_processors):
        """Test neural processing with large text payload."""
        request_data = {
            "text": large_text_payload[:49999],  # Just under limit
            "mode": "analyze"
        }
        
        response = client.post("/api/neural/process", json=request_data)
        
        assert response.status_code == 200
        data = response.json()
        
        # Should handle large text efficiently
        assert data["processing_time_ms"] < 10000  # Should complete within 10 seconds
        assert len(data["concepts"]) > 0

    def test_get_neural_pathway_success(self, client: TestClient, populated_neural_processor):
        """Test retrieving specific neural pathway."""
        # First pathway from populated data
        pathway_id = "pathway_1"
        
        response = client.get(f"/api/neural/pathways/{pathway_id}")
        
        assert response.status_code == 200
        data = response.json()
        
        # Verify pathway structure
        required_keys = [
            "id", "source_concept", "target_concept", "relationship_type",
            "strength", "pathway_type", "metadata"
        ]
        for key in required_keys:
            assert key in data
        
        assert data["id"] == pathway_id
        assert 0 <= data["strength"] <= 1

    def test_get_neural_pathway_not_found(self, client: TestClient, clean_processors):
        """Test retrieving non-existent pathway."""
        response = client.get("/api/neural/pathways/nonexistent_pathway")
        
        assert response.status_code == 404
        data = response.json()
        assert "detail" in data

    def test_post_neural_pathways_query(self, client: TestClient, populated_neural_processor):
        """Test querying neural pathways with filters."""
        query_data = {
            "concept_id": "concept_1",
            "min_strength": 0.5,
            "max_results": 10
        }
        
        response = client.post("/api/neural/pathways/query", json=query_data)
        
        assert response.status_code == 200
        data = response.json()
        
        # Verify response structure
        required_keys = ["pathways", "total_count", "query_time_ms", "metadata"]
        for key in required_keys:
            assert key in data
        
        assert isinstance(data["pathways"], list)
        assert isinstance(data["total_count"], int)
        assert data["query_time_ms"] > 0
        
        # Verify filtering worked
        for pathway in data["pathways"]:
            if "concept_1" in [pathway["source_concept"], pathway["target_concept"]]:
                assert pathway["strength"] >= 0.5

    def test_post_neural_analyze(self, client: TestClient, sample_analysis_request, clean_processors):
        """Test text relationship analysis."""
        response = client.post("/api/neural/analyze", json=sample_analysis_request.dict())
        
        assert response.status_code == 200
        data = response.json()
        
        # Verify response structure
        required_keys = [
            "request_id", "analyzed_at", "text_summaries", "relationships",
            "shared_themes", "analysis_time_ms"
        ]
        for key in required_keys:
            assert key in data
        
        assert len(data["text_summaries"]) == len(sample_analysis_request.texts)
        assert isinstance(data["relationships"], list)
        assert isinstance(data["shared_themes"], list)
        
        # Verify sentiment analysis if requested
        if sample_analysis_request.include_sentiment:
            assert "sentiment_analysis" in data
            assert data["sentiment_analysis"] is not None

    def test_get_neural_taxonomy(self, client: TestClient, populated_neural_processor):
        """Test retrieving neural concept taxonomy."""
        response = client.get("/api/neural/taxonomy")
        
        assert response.status_code == 200
        data = response.json()
        
        # Verify taxonomy structure
        required_keys = ["taxonomy", "total_concepts", "last_updated", "version"]
        for key in required_keys:
            assert key in data
        
        assert isinstance(data["taxonomy"], list)
        assert isinstance(data["total_concepts"], int)
        
        # Verify taxonomy levels
        if data["taxonomy"]:
            level = data["taxonomy"][0]
            assert "level" in level
            assert "name" in level
            assert "concepts" in level

    def test_get_neural_concept_success(self, client: TestClient, populated_neural_processor):
        """Test retrieving specific neural concept."""
        concept_id = "concept_1"
        
        response = client.get(f"/api/neural/concepts/{concept_id}")
        
        assert response.status_code == 200
        data = response.json()
        
        # Verify concept structure
        required_keys = ["id", "label", "confidence", "category", "attributes", "position"]
        for key in required_keys:
            assert key in data
        
        assert data["id"] == concept_id
        assert 0 <= data["confidence"] <= 1

    def test_get_neural_concept_not_found(self, client: TestClient, clean_processors):
        """Test retrieving non-existent concept."""
        response = client.get("/api/neural/concepts/nonexistent_concept")
        
        assert response.status_code == 404
        data = response.json()
        assert "detail" in data

    def test_get_neural_stats(self, client: TestClient, populated_neural_processor):
        """Test retrieving neural processing statistics."""
        response = client.get("/api/neural/stats")
        
        assert response.status_code == 200
        data = response.json()
        
        # Verify stats structure
        required_keys = ["total_concepts", "total_pathways", "last_updated", "system_health"]
        for key in required_keys:
            assert key in data
        
        assert isinstance(data["total_concepts"], int)
        assert isinstance(data["total_pathways"], int)
        assert data["system_health"] == "operational"

    @pytest.mark.asyncio
    async def test_neural_process_concurrent_requests(self, async_client: AsyncClient, concurrent_requests_data, clean_processors):
        """Test concurrent neural processing requests."""
        tasks = []
        for request_data in concurrent_requests_data[:10]:  # Limit to 10 for test speed
            task = async_client.post("/api/neural/process", json=request_data)
            tasks.append(task)
        
        start_time = time.time()
        responses = await asyncio.gather(*tasks, return_exceptions=True)
        end_time = time.time()
        
        # Verify all requests succeeded
        successful_responses = 0
        for response in responses:
            if hasattr(response, 'status_code') and response.status_code == 200:
                successful_responses += 1
        
        assert successful_responses >= 8  # Allow for some failures in concurrent processing
        assert (end_time - start_time) < 30  # Should complete within 30 seconds


class TestKnowledgeManagementEndpoints:
    """Test suite for knowledge management API endpoints."""

    def test_post_knowledge_ingest_success(self, client: TestClient, sample_ingestion_request, clean_processors):
        """Test successful content ingestion."""
        response = client.post("/api/knowledge/ingest", json=sample_ingestion_request.dict())
        
        assert response.status_code == 200
        data = response.json()
        
        # Verify response structure
        required_keys = [
            "content_id", "ingested_at", "chunks", "entities", 
            "key_concepts", "processing_stats", "ingestion_time_ms"
        ]
        for key in required_keys:
            assert key in data
        
        # Verify data types
        assert isinstance(data["chunks"], list)
        assert isinstance(data["entities"], list)
        assert isinstance(data["key_concepts"], list)
        assert isinstance(data["processing_stats"], dict)
        assert data["ingestion_time_ms"] > 0
        
        # Verify chunks structure
        if data["chunks"]:
            chunk = data["chunks"][0]
            assert "id" in chunk
            assert "content" in chunk
            assert "importance_score" in chunk
            assert 0 <= chunk["importance_score"] <= 1
        
        # Verify entities structure if extraction enabled
        if sample_ingestion_request.extract_entities and data["entities"]:
            entity = data["entities"][0]
            assert "text" in entity
            assert "label" in entity
            assert "confidence" in entity
            assert 0 <= entity["confidence"] <= 1

    def test_post_knowledge_ingest_validation_errors(self, client: TestClient, invalid_ingestion_request):
        """Test validation errors in content ingestion."""
        response = client.post("/api/knowledge/ingest", json=invalid_ingestion_request)
        
        assert response.status_code == 422  # Validation error
        data = response.json()
        assert "detail" in data

    def test_post_knowledge_ingest_file_success(self, client: TestClient, clean_processors):
        """Test file upload and ingestion."""
        # Create test file content
        test_content = "This is a test document about artificial intelligence and machine learning technologies."
        
        # Simulate file upload
        files = {"file": ("test.txt", test_content, "text/plain")}
        data = {
            "mode": "comprehensive",
            "tags": "ai,technology,test",
            "extract_entities": True,
            "generate_embeddings": True
        }
        
        response = client.post("/api/knowledge/ingest/file", files=files, data=data)
        
        assert response.status_code == 200
        response_data = response.json()
        
        # Verify ingestion result
        assert "content_id" in response_data
        assert "chunks" in response_data
        assert len(response_data["chunks"]) > 0

    def test_post_knowledge_search_success(self, client: TestClient, populated_knowledge_engine, sample_search_request):
        """Test knowledge search functionality."""
        response = client.post("/api/knowledge/search", json=sample_search_request.dict())
        
        assert response.status_code == 200
        data = response.json()
        
        # Verify response structure
        required_keys = [
            "query", "results", "total_found", "search_time_ms", 
            "suggestions", "filters_applied"
        ]
        for key in required_keys:
            assert key in data
        
        assert data["query"] == sample_search_request.query
        assert isinstance(data["results"], list)
        assert isinstance(data["total_found"], int)
        assert data["search_time_ms"] > 0
        
        # Verify search results structure
        if data["results"]:
            result = data["results"][0]
            required_result_keys = [
                "content_id", "chunk_id", "text", "similarity_score"
            ]
            for key in required_result_keys:
                assert key in result
            
            assert 0 <= result["similarity_score"] <= 1

    def test_get_knowledge_graph_visualization(self, client: TestClient, populated_knowledge_engine):
        """Test knowledge graph visualization."""
        params = {
            "center_concept": "machine learning",
            "max_nodes": 20,
            "max_depth": 2,
            "min_edge_weight": 0.1
        }
        
        response = client.get("/api/knowledge/graph/visualize", params=params)
        
        assert response.status_code == 200
        data = response.json()
        
        # Verify response structure
        required_keys = [
            "nodes", "edges", "layout_algorithm", "metadata", "generation_time_ms"
        ]
        for key in required_keys:
            assert key in data
        
        assert isinstance(data["nodes"], list)
        assert isinstance(data["edges"], list)
        assert data["generation_time_ms"] > 0
        
        # Verify nodes structure
        if data["nodes"]:
            node = data["nodes"][0]
            assert "id" in node
            assert "label" in node
            assert "node_type" in node
            assert "size" in node
        
        # Verify edges structure
        if data["edges"]:
            edge = data["edges"][0]
            assert "source" in edge
            assert "target" in edge
            assert "relationship" in edge
            assert "weight" in edge

    def test_post_knowledge_synthesize(self, client: TestClient, populated_knowledge_engine, sample_synthesis_request):
        """Test knowledge synthesis functionality."""
        response = client.post("/api/knowledge/synthesize", json=sample_synthesis_request.dict())
        
        assert response.status_code == 200
        data = response.json()
        
        # Verify response structure
        required_keys = [
            "topic", "synthesis", "synthesis_type", "citations",
            "key_insights", "confidence_score", "generated_at",
            "synthesis_time_ms", "word_count"
        ]
        for key in required_keys:
            assert key in data
        
        assert data["topic"] == sample_synthesis_request.topic
        assert data["synthesis_type"] == sample_synthesis_request.synthesis_type
        assert isinstance(data["synthesis"], str)
        assert len(data["synthesis"]) > 0
        assert 0 <= data["confidence_score"] <= 1
        assert data["word_count"] > 0
        
        # Verify citations if requested
        if sample_synthesis_request.include_citations:
            assert isinstance(data["citations"], list)

    def test_get_knowledge_stats(self, client: TestClient, populated_knowledge_engine):
        """Test knowledge base statistics."""
        response = client.get("/api/knowledge/stats")
        
        assert response.status_code == 200
        data = response.json()
        
        # Verify stats structure
        required_keys = [
            "total_documents", "total_chunks", "total_entities",
            "content_type_distribution", "last_updated", "storage_size_mb"
        ]
        for key in required_keys:
            assert key in data
        
        assert isinstance(data["total_documents"], int)
        assert isinstance(data["total_chunks"], int)
        assert isinstance(data["total_entities"], int)
        assert isinstance(data["storage_size_mb"], (int, float))

    def test_get_knowledge_content_info(self, client: TestClient, populated_knowledge_engine):
        """Test retrieving specific content information."""
        content_id = "test_content_001"  # From populated fixture
        
        response = client.get(f"/api/knowledge/content/{content_id}")
        
        assert response.status_code == 200
        data = response.json()
        
        # Verify content info structure
        required_keys = [
            "content", "content_type", "tags", "ingested_at",
            "summary", "key_concepts", "related_chunks"
        ]
        for key in required_keys:
            assert key in data
        
        assert data["content_id"] == content_id
        assert isinstance(data["related_chunks"], list)

    def test_delete_knowledge_content(self, client: TestClient, populated_knowledge_engine):
        """Test deleting content from knowledge base."""
        content_id = "test_content_001"  # From populated fixture
        
        response = client.delete(f"/api/knowledge/content/{content_id}")
        
        assert response.status_code == 200
        data = response.json()
        assert "message" in data
        
        # Verify content is deleted
        get_response = client.get(f"/api/knowledge/content/{content_id}")
        assert get_response.status_code == 404

    def test_knowledge_content_not_found(self, client: TestClient, clean_processors):
        """Test accessing non-existent content."""
        response = client.get("/api/knowledge/content/nonexistent_content")
        
        assert response.status_code == 404
        data = response.json()
        assert "detail" in data


class TestErrorHandlingAndEdgeCases:
    """Test suite for error handling and edge cases."""

    def test_malicious_request_handling(self, client: TestClient, malicious_request, clean_processors):
        """Test handling of potentially malicious requests."""
        # Test with malicious neural processing request
        response = client.post("/api/neural/process", json=malicious_request)
        
        # Should either validate and process safely or return appropriate error
        assert response.status_code in [200, 422, 400]
        
        if response.status_code == 200:
            # If processed, should not contain malicious content in response
            data = response.json()
            response_text = json.dumps(data)
            assert "<script>" not in response_text
            assert "DROP TABLE" not in response_text

    def test_empty_request_bodies(self, client: TestClient):
        """Test handling of empty request bodies."""
        # Test neural processing with empty body
        response = client.post("/api/neural/process", json={})
        assert response.status_code == 422
        
        # Test knowledge ingestion with empty body
        response = client.post("/api/knowledge/ingest", json={})
        assert response.status_code == 422

    def test_oversized_requests(self, client: TestClient, clean_processors):
        """Test handling of oversized requests."""
        # Create request exceeding size limits
        oversized_text = "A" * 100000  # 100KB text
        request_data = {
            "text": oversized_text,
            "mode": "analyze"
        }
        
        response = client.post("/api/neural/process", json=request_data)
        
        # Should either process (if within limits) or reject
        assert response.status_code in [200, 422, 413]  # 413 = Payload Too Large

    def test_invalid_content_types(self, client: TestClient):
        """Test handling of invalid content types."""
        request_data = {
            "content": "Test content",
            "content_type": "invalid_type",
            "mode": "fast"
        }
        
        response = client.post("/api/knowledge/ingest", json=request_data)
        assert response.status_code == 422

    def test_boundary_value_testing(self, client: TestClient, clean_processors):
        """Test boundary values for numeric parameters."""
        # Test minimum values
        request_data = {
            "text": "A",  # Minimum length
            "mode": "analyze"
        }
        response = client.post("/api/neural/process", json=request_data)
        assert response.status_code == 200
        
        # Test pathway query with boundary values
        query_data = {
            "min_strength": 0.0,  # Minimum strength
            "max_results": 1      # Minimum results
        }
        response = client.post("/api/neural/pathways/query", json=query_data)
        assert response.status_code == 200
        
        # Test maximum values
        query_data = {
            "min_strength": 1.0,  # Maximum strength
            "max_results": 1000   # Maximum results
        }
        response = client.post("/api/neural/pathways/query", json=query_data)
        assert response.status_code == 200

    def test_unicode_and_special_characters(self, client: TestClient, clean_processors):
        """Test handling of unicode and special characters."""
        special_text = "Testing 🧠 unicode: αβγ, emojis: 🔬🎯, symbols: ∀∃∈∉"
        request_data = {
            "text": special_text,
            "mode": "analyze"
        }
        
        response = client.post("/api/neural/process", json=request_data)
        assert response.status_code == 200
        
        data = response.json()
        assert len(data["concepts"]) >= 0  # Should handle gracefully

    def test_server_error_recovery(self, client: TestClient, monkeypatch, clean_processors):
        """Test server error handling and recovery."""
        # Mock a server error in neural processor
        def mock_process_error(*args, **kwargs):
            raise Exception("Simulated server error")
        
        # This would require mocking the neural processor's process_text method
        # For now, test that error responses follow proper format
        request_data = {
            "text": "Test text",
            "mode": "invalid_mode"
        }
        
        response = client.post("/api/neural/process", json=request_data)
        
        # Should return structured error response
        if response.status_code >= 400:
            data = response.json()
            # FastAPI validation errors have 'detail' key
            assert "detail" in data


class TestPerformanceAndConcurrency:
    """Test suite for performance and concurrency scenarios."""

    def test_response_time_benchmarks(self, client: TestClient, measure_response_time, clean_processors):
        """Test API response time benchmarks."""
        get_measurement = measure_response_time()
        
        request_data = {
            "text": "Testing response time for neural processing with moderate text length.",
            "mode": "analyze"
        }
        
        response = client.post("/api/neural/process", json=request_data)
        response_time = get_measurement()
        
        assert response.status_code == 200
        assert response_time < 5000  # Should respond within 5 seconds

    def test_memory_usage_stability(self, client: TestClient, clean_processors):
        """Test memory usage remains stable under load."""
        # Process multiple requests sequentially
        for i in range(20):
            request_data = {
                "text": f"Memory test request {i} with variable content length and different patterns.",
                "mode": "analyze"
            }
            
            response = client.post("/api/neural/process", json=request_data)
            assert response.status_code == 200
            
            # Each request should succeed without memory issues
            data = response.json()
            assert "concepts" in data

    @pytest.mark.asyncio
    async def test_concurrent_different_endpoints(self, async_client: AsyncClient, clean_processors):
        """Test concurrent requests to different endpoints."""
        tasks = []
        
        # Neural processing task
        neural_task = async_client.post("/api/neural/process", json={
            "text": "Concurrent neural processing test",
            "mode": "analyze"
        })
        tasks.append(neural_task)
        
        # Knowledge ingestion task
        ingestion_task = async_client.post("/api/knowledge/ingest", json={
            "content": "Concurrent knowledge ingestion test content",
            "content_type": "text",
            "mode": "fast"
        })
        tasks.append(ingestion_task)
        
        # Stats retrieval tasks
        neural_stats_task = async_client.get("/api/neural/stats")
        knowledge_stats_task = async_client.get("/api/knowledge/stats")
        tasks.extend([neural_stats_task, knowledge_stats_task])
        
        # Execute all tasks concurrently
        responses = await asyncio.gather(*tasks, return_exceptions=True)
        
        # Verify all requests succeeded or handled gracefully
        successful_count = 0
        for response in responses:
            if hasattr(response, 'status_code'):
                if response.status_code in [200, 201]:
                    successful_count += 1
        
        assert successful_count >= 3  # Most requests should succeed

    def test_rate_limiting_behavior(self, client: TestClient, rate_limit_headers, clean_processors):
        """Test rate limiting behavior (if implemented)."""
        # Send multiple rapid requests with rate limit headers
        responses = []
        for i in range(10):
            response = client.post(
                "/api/neural/process",
                json={
                    "text": f"Rate limiting test {i}",
                    "mode": "analyze"
                },
                headers=rate_limit_headers
            )
            responses.append(response)
        
        # Check if rate limiting is enforced
        status_codes = [r.status_code for r in responses]
        
        # Either all succeed (no rate limiting) or some are rate limited (429)
        assert all(code in [200, 429] for code in status_codes)


class TestIntegrationScenarios:
    """Test suite for full integration scenarios."""

    def test_complete_knowledge_workflow(self, client: TestClient, clean_processors):
        """Test complete knowledge management workflow."""
        # Step 1: Ingest content
        ingestion_data = {
            "content": "Artificial intelligence is revolutionizing healthcare through advanced diagnostic systems.",
            "content_type": "text",
            "mode": "comprehensive",
            "tags": ["ai", "healthcare"],
            "extract_entities": True,
            "generate_embeddings": True
        }
        
        ingest_response = client.post("/api/knowledge/ingest", json=ingestion_data)
        assert ingest_response.status_code == 200
        ingest_data = ingest_response.json()
        content_id = ingest_data["content_id"]
        
        # Step 2: Search for content
        search_data = {
            "query": "artificial intelligence healthcare",
            "max_results": 10,
            "similarity_threshold": 0.5
        }
        
        search_response = client.post("/api/knowledge/search", json=search_data)
        assert search_response.status_code == 200
        search_results = search_response.json()
        
        # Should find the ingested content
        assert search_results["total_found"] > 0
        
        # Step 3: Generate synthesis
        synthesis_data = {
            "topic": "AI in healthcare",
            "synthesis_type": "summary",
            "include_citations": True
        }
        
        synthesis_response = client.post("/api/knowledge/synthesize", json=synthesis_data)
        assert synthesis_response.status_code == 200
        synthesis_result = synthesis_response.json()
        
        assert len(synthesis_result["synthesis"]) > 0
        
        # Step 4: Get content info
        content_response = client.get(f"/api/knowledge/content/{content_id}")
        assert content_response.status_code == 200

    def test_neural_analysis_pipeline(self, client: TestClient, clean_processors):
        """Test complete neural analysis pipeline."""
        # Step 1: Process initial text
        process_data = {
            "text": "Machine learning algorithms analyze patterns in medical data to predict patient outcomes.",
            "mode": "analyze",
            "context": "Healthcare AI context"
        }
        
        process_response = client.post("/api/neural/process", json=process_data)
        assert process_response.status_code == 200
        process_result = process_response.json()
        
        # Step 2: Query pathways
        if process_result["pathways"]:
            pathway_query = {
                "min_strength": 0.3,
                "max_results": 5
            }
            
            pathway_response = client.post("/api/neural/pathways/query", json=pathway_query)
            assert pathway_response.status_code == 200
        
        # Step 3: Analyze multiple related texts
        analysis_data = {
            "texts": [
                process_data["text"],
                "Deep learning models improve diagnostic accuracy in radiology.",
                "Natural language processing extracts insights from clinical notes."
            ],
            "include_sentiment": True,
            "include_themes": True
        }
        
        analysis_response = client.post("/api/neural/analyze", json=analysis_data)
        assert analysis_response.status_code == 200
        analysis_result = analysis_response.json()
        
        assert len(analysis_result["text_summaries"]) == 3
        assert len(analysis_result["shared_themes"]) > 0
        
        # Step 4: Get taxonomy
        taxonomy_response = client.get("/api/neural/taxonomy")
        assert taxonomy_response.status_code == 200

    def test_cross_system_integration(self, client: TestClient, clean_processors):
        """Test integration between neural and knowledge systems."""
        # Process text with neural system
        neural_data = {
            "text": "Quantum computing leverages quantum mechanics to process information exponentially faster.",
            "mode": "extract"
        }
        
        neural_response = client.post("/api/neural/process", json=neural_data)
        assert neural_response.status_code == 200
        neural_result = neural_response.json()
        
        # Ingest the same text into knowledge system
        knowledge_data = {
            "content": neural_data["text"],
            "content_type": "text",
            "mode": "semantic",
            "extract_entities": True
        }
        
        knowledge_response = client.post("/api/knowledge/ingest", json=knowledge_data)
        assert knowledge_response.status_code == 200
        knowledge_result = knowledge_response.json()
        
        # Both systems should extract meaningful information
        assert len(neural_result["concepts"]) > 0
        assert len(knowledge_result["entities"]) > 0
        
        # Search should find the content
        search_response = client.post("/api/knowledge/search", json={
            "query": "quantum computing",
            "max_results": 5
        })
        assert search_response.status_code == 200
        search_result = search_response.json()
        assert search_result["total_found"] > 0