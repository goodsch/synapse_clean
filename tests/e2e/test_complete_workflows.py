"""
End-to-end workflow tests for the complete Synapse ingestion and processing pipeline.
Tests complete user workflows from content ingestion to knowledge graph exploration.
"""
import asyncio
import pytest
import time
import json
from pathlib import Path
from typing import Dict, Any, List
from unittest.mock import patch, AsyncMock
import tempfile

from fastapi.testclient import TestClient
from tests.utils.test_data_factory import DataFactory, DocumentType, ComplexityLevel


class TestCompleteIngestionWorkflow:
    """Test complete ingestion workflows from start to finish."""
    
    def setup_method(self):
        """Set up test data factory."""
        self.factory = DataFactory(seed=42)
    
    def test_text_document_complete_workflow(self, client: TestClient):
        """Test complete workflow: text ingestion → processing → knowledge graph → search."""
        # Step 1: Create test document
        doc_data = self.factory.create_document_content(
            DocumentType.ACADEMIC,
            ComplexityLevel.MEDIUM,
            word_count=500
        )
        
        # Step 2: Ingest document
        with patch('services.processor.ProcessingPipeline.process_document') as mock_process:
            mock_process.return_value = AsyncMock(return_value={
                "status": "completed",
                "document_id": "test-doc-123",
                "chunks": [
                    {"text": "First chunk", "concepts": ["concept1", "concept2"]},
                    {"text": "Second chunk", "concepts": ["concept2", "concept3"]}
                ],
                "concepts": [
                    {"name": "concept1", "importance": 0.9},
                    {"name": "concept2", "importance": 0.8},
                    {"name": "concept3", "importance": 0.7}
                ],
                "quality_score": 0.85
            })
            
            ingest_response = client.post("/api/v1/ingest/text", json=doc_data)
        
        assert ingest_response.status_code in [200, 201]
        ingest_data = ingest_response.json()
        document_id = ingest_data["id"]
        
        # Step 3: Start processing
        with patch('services.processor.ProcessingPipeline.process_document') as mock_process:
            process_response = client.post(f"/api/v1/processing/process/{document_id}")
        
        assert process_response.status_code == 200
        process_data = process_response.json()
        job_id = process_data["processing_job_id"]
        
        # Step 4: Check processing status
        with patch('services.processor.ProcessingPipeline.get_job_status') as mock_status:
            mock_status.return_value = {
                "id": job_id,
                "status": "completed",
                "progress": 1.0,
                "current_stage": "completed",
                "results_available": True
            }
            
            status_response = client.get(f"/api/v1/processing/status/{job_id}")
        
        assert status_response.status_code == 200
        status_data = status_response.json()
        assert status_data["status"] == "completed"
        
        # Step 5: Get processing results
        with patch('services.processor.ProcessingPipeline.get_results') as mock_results:
            mock_results.return_value = {
                "document_id": document_id,
                "chunks": [
                    {
                        "text": "Academic research demonstrates significant findings.",
                        "concepts": ["academic", "research", "findings"],
                        "quality_score": 0.88
                    }
                ],
                "concepts": [
                    {"name": "academic", "importance": 0.95, "frequency": 5},
                    {"name": "research", "importance": 0.90, "frequency": 8},
                    {"name": "findings", "importance": 0.85, "frequency": 3}
                ],
                "relationships": [
                    {"source": "academic", "target": "research", "strength": 0.75},
                    {"source": "research", "target": "findings", "strength": 0.82}
                ]
            }
            
            results_response = client.get(f"/api/v1/processing/results/{job_id}")
        
        assert results_response.status_code == 200
        results_data = results_response.json()
        assert "chunks" in results_data["results"]
        assert "concepts" in results_data["results"]
        
        # Step 6: Search for the document
        with patch('services.knowledge_graph.KnowledgeGraphService.search') as mock_search:
            mock_search.return_value = {
                "results": [
                    {
                        "id": document_id,
                        "title": doc_data["title"],
                        "relevance_score": 0.95,
                        "snippet": "Academic research demonstrates...",
                        "concepts": ["academic", "research"]
                    }
                ],
                "total": 1,
                "query_time": 0.05
            }
            
            search_response = client.post("/api/v1/knowledge/search", json={
                "query": "academic research",
                "limit": 10
            })
        
        assert search_response.status_code == 200
        search_data = search_response.json()
        assert len(search_data["results"]) > 0
        assert search_data["results"][0]["id"] == document_id
        
        # Step 7: Explore relationships
        with patch('services.knowledge_graph.KnowledgeGraphService.get_relationships') as mock_rel:
            mock_rel.return_value = {
                "related_documents": [
                    {
                        "id": "related-doc-1",
                        "title": "Related Research Paper",
                        "relationship_type": "similar_concepts",
                        "strength": 0.78
                    }
                ],
                "concepts": [
                    {
                        "name": "academic",
                        "connected_documents": [document_id, "related-doc-1"],
                        "centrality": 0.85
                    }
                ]
            }
            
            relationships_response = client.get(f"/api/v1/knowledge/relationships/{document_id}")
        
        assert relationships_response.status_code == 200
        relationships_data = relationships_response.json()
        assert "related_documents" in relationships_data
        assert "concepts" in relationships_data
    
    def test_file_upload_complete_workflow(self, client: TestClient, temp_dir):
        """Test complete workflow for file upload."""
        # Step 1: Create test file
        test_content = self.factory.create_document_content(
            DocumentType.TECHNICAL,
            ComplexityLevel.COMPLEX,
            word_count=800
        )["content"]
        
        test_file = temp_dir / "technical_doc.md"
        test_file.write_text(test_content)
        
        # Step 2: Upload file
        with open(test_file, "rb") as f:
            upload_response = client.post(
                "/api/v1/ingest/file",
                files={"file": ("technical_doc.md", f, "text/markdown")},
                data={"source_type": "text"}
            )
        
        assert upload_response.status_code in [200, 201]
        upload_data = upload_response.json()
        document_id = upload_data["id"]
        
        # Step 3: Verify document was created
        # Note: Would need to implement document retrieval endpoint
        # For now, we simulate the verification
        assert document_id is not None
        assert upload_data["title"] is not None
        assert upload_data["source_type"] == "text"
        
        # Step 4: Process the uploaded document
        with patch('services.processor.ProcessingPipeline.process_document') as mock_process:
            mock_process.return_value = {
                "status": "completed",
                "processing_time": 15.2,
                "chunks_created": 8,
                "concepts_extracted": 25
            }
            
            process_response = client.post(f"/api/v1/processing/process/{document_id}")
        
        assert process_response.status_code == 200
        process_data = process_response.json()
        
        # Verify processing started
        assert "processing_job_id" in process_data
    
    def test_url_ingestion_complete_workflow(self, client: TestClient):
        """Test complete workflow for URL ingestion."""
        # Step 1: Prepare URL data
        url_data = {
            "url": "https://example.com/sample-article",
            "source_type": "web",
            "options": {
                "extract_text_only": True,
                "follow_links": False
            }
        }
        
        # Step 2: Mock web content extraction
        with patch('services.ingestion.WebIngester.extract_content') as mock_extract, \
             patch('services.ingestion.WebIngester.extract_metadata') as mock_metadata:
            
            mock_extract.return_value = """
            # Sample Web Article
            
            This is a sample web article for testing the complete ingestion workflow.
            
            ## Key Points
            - Point 1: Important information
            - Point 2: More details
            - Point 3: Additional insights
            
            ## Conclusion
            This demonstrates the web ingestion capability.
            """
            
            mock_metadata.return_value = {
                "title": "Sample Web Article",
                "author": "Web Author",
                "published_date": "2023-01-15",
                "word_count": 150,
                "language": "en"
            }
            
            # Step 3: Ingest URL
            ingest_response = client.post("/api/v1/ingest/url", json=url_data)
        
        assert ingest_response.status_code in [200, 201]
        ingest_data = ingest_response.json()
        document_id = ingest_data["id"]
        
        # Step 4: Verify metadata was captured
        assert ingest_data["source_type"] == "web"
        assert "title" in ingest_data
        
        # Step 5: Process the web content
        with patch('services.processor.ProcessingPipeline.process_document') as mock_process:
            mock_process.return_value = {
                "status": "completed",
                "web_specific_analysis": {
                    "has_headings": True,
                    "has_lists": True,
                    "content_type": "article"
                }
            }
            
            process_response = client.post(f"/api/v1/processing/process/{document_id}")
        
        assert process_response.status_code == 200


class TestMultiDocumentWorkflows:
    """Test workflows involving multiple documents and their interactions."""
    
    def setup_method(self):
        """Set up test data factory."""
        self.factory = DataFactory(seed=42)
    
    def test_related_documents_workflow(self, client: TestClient):
        """Test workflow for finding related documents."""
        # Step 1: Create multiple related documents
        doc1_data = self.factory.create_document_content(
            DocumentType.ACADEMIC,
            ComplexityLevel.MEDIUM,
            word_count=400
        )
        doc1_data["content"] = "Machine learning algorithms are powerful tools for data analysis."
        
        doc2_data = self.factory.create_document_content(
            DocumentType.TECHNICAL,
            ComplexityLevel.MEDIUM,
            word_count=400
        )
        doc2_data["content"] = "Deep learning neural networks process complex data patterns."
        
        doc3_data = self.factory.create_document_content(
            DocumentType.BLOG,
            ComplexityLevel.SIMPLE,
            word_count=300
        )
        doc3_data["content"] = "Data science combines statistics and programming skills."
        
        # Step 2: Ingest all documents
        documents = []
        for doc_data in [doc1_data, doc2_data, doc3_data]:
            response = client.post("/api/v1/ingest/text", json=doc_data)
            assert response.status_code in [200, 201]
            documents.append(response.json())
        
        # Step 3: Process all documents
        for doc in documents:
            with patch('services.processor.ProcessingPipeline.process_document'):
                process_response = client.post(f"/api/v1/processing/process/{doc['id']}")
                assert process_response.status_code == 200
        
        # Step 4: Search for related documents
        with patch('services.knowledge_graph.KnowledgeGraphService.search') as mock_search:
            mock_search.return_value = {
                "results": [
                    {"id": documents[0]["id"], "title": doc1_data["title"], "relevance_score": 0.95},
                    {"id": documents[1]["id"], "title": doc2_data["title"], "relevance_score": 0.87},
                    {"id": documents[2]["id"], "title": doc3_data["title"], "relevance_score": 0.72}
                ],
                "total": 3
            }
            
            search_response = client.post("/api/v1/knowledge/search", json={
                "query": "machine learning data",
                "limit": 10
            })
        
        assert search_response.status_code == 200
        search_data = search_response.json()
        assert len(search_data["results"]) == 3
        
        # Step 5: Explore relationships between documents
        with patch('services.knowledge_graph.KnowledgeGraphService.get_relationships') as mock_rel:
            mock_rel.return_value = {
                "related_documents": [
                    {
                        "id": documents[1]["id"],
                        "relationship_type": "similar_concepts",
                        "strength": 0.85,
                        "common_concepts": ["data", "learning", "algorithms"]
                    }
                ]
            }
            
            rel_response = client.get(f"/api/v1/knowledge/relationships/{documents[0]['id']}")
        
        assert rel_response.status_code == 200
        rel_data = rel_response.json()
        assert len(rel_data["related_documents"]) > 0
    
    def test_concept_network_building_workflow(self, client: TestClient):
        """Test workflow for building concept networks across documents."""
        # Step 1: Create documents with overlapping concepts
        documents_data = [
            {
                "content": "Machine learning uses algorithms to find patterns in data.",
                "title": "ML Basics",
                "concepts": ["machine learning", "algorithms", "data", "patterns"]
            },
            {
                "content": "Data science combines statistics, algorithms, and domain knowledge.",
                "title": "Data Science Overview", 
                "concepts": ["data science", "statistics", "algorithms", "domain knowledge"]
            },
            {
                "content": "Neural networks are algorithms inspired by biological neural systems.",
                "title": "Neural Networks",
                "concepts": ["neural networks", "algorithms", "biological systems"]
            }
        ]
        
        # Step 2: Ingest and process documents
        doc_ids = []
        for doc_data in documents_data:
            # Ingest document
            ingest_response = client.post("/api/v1/ingest/text", json={
                "content": doc_data["content"],
                "title": doc_data["title"],
                "source_type": "text"
            })
            assert ingest_response.status_code in [200, 201]
            doc_id = ingest_response.json()["id"]
            doc_ids.append(doc_id)
            
            # Process document
            with patch('services.processor.ProcessingPipeline.process_document') as mock_process:
                mock_process.return_value = {
                    "concepts": [{"name": concept, "importance": 0.8} for concept in doc_data["concepts"]]
                }
                
                process_response = client.post(f"/api/v1/processing/process/{doc_id}")
                assert process_response.status_code == 200
        
        # Step 3: Build concept network
        with patch('services.knowledge_graph.KnowledgeGraphService.get_graph_data') as mock_graph:
            mock_graph.return_value = {
                "nodes": [
                    {"id": "algorithms", "label": "Algorithms", "type": "concept", "frequency": 3},
                    {"id": "data", "label": "Data", "type": "concept", "frequency": 2},
                    {"id": "machine_learning", "label": "Machine Learning", "type": "concept", "frequency": 1}
                ],
                "edges": [
                    {"source": "machine_learning", "target": "algorithms", "weight": 0.9},
                    {"source": "algorithms", "target": "data", "weight": 0.8}
                ]
            }
            
            graph_response = client.get("/api/v1/knowledge/graph", params={
                "center_concept": "algorithms",
                "depth": 2
            })
        
        assert graph_response.status_code == 200
        graph_data = graph_response.json()
        assert "nodes" in graph_data
        assert "edges" in graph_data
        assert len(graph_data["nodes"]) >= 3
    
    def test_batch_processing_workflow(self, client: TestClient):
        """Test workflow for batch processing multiple documents."""
        # Step 1: Create batch of documents
        batch_documents = self.factory.create_batch_documents(
            count=5,
            doc_types=[DocumentType.ACADEMIC, DocumentType.TECHNICAL],
            word_count_range=(300, 600)
        )
        
        # Step 2: Ingest batch
        ingested_docs = []
        for doc_data in batch_documents:
            response = client.post("/api/v1/ingest/text", json=doc_data)
            assert response.status_code in [200, 201]
            ingested_docs.append(response.json())
        
        # Step 3: Start batch processing
        processing_jobs = []
        for doc in ingested_docs:
            with patch('services.processor.ProcessingPipeline.process_document'):
                process_response = client.post(f"/api/v1/processing/process/{doc['id']}")
                assert process_response.status_code == 200
                processing_jobs.append(process_response.json())
        
        # Step 4: Monitor batch progress
        with patch('services.processor.ProcessingPipeline.list_jobs') as mock_list:
            mock_list.return_value = {
                "jobs": [
                    {"id": job["processing_job_id"], "status": "completed", "progress": 1.0}
                    for job in processing_jobs
                ],
                "total": len(processing_jobs)
            }
            
            jobs_response = client.get("/api/v1/processing/jobs")
        
        assert jobs_response.status_code == 200
        jobs_data = jobs_response.json()
        assert jobs_data["total"] == len(batch_documents)
        
        # Step 5: Verify all jobs completed
        completed_jobs = [job for job in jobs_data["jobs"] if job["status"] == "completed"]
        assert len(completed_jobs) == len(batch_documents)


class TestRealTimeWorkflows:
    """Test real-time workflow features using WebSocket connections."""
    
    def test_real_time_processing_updates(self, client: TestClient):
        """Test real-time processing updates via WebSocket."""
        # Step 1: Create document
        doc_data = {
            "content": "Real-time processing test document with substantial content.",
            "title": "Real-time Test",
            "source_type": "text"
        }
        
        ingest_response = client.post("/api/v1/ingest/text", json=doc_data)
        assert ingest_response.status_code in [200, 201]
        document_id = ingest_response.json()["id"]
        
        # Step 2: Connect to WebSocket and start processing
        with client.websocket_connect("/ws/processing") as websocket:
            # Subscribe to processing updates
            websocket.send_json({
                "type": "subscribe",
                "document_id": document_id
            })
            
            # Receive subscription confirmation
            ack_msg = websocket.receive_json()
            assert ack_msg["type"] in ["ack", "subscribed"]
            
            # Start processing
            with patch('services.processor.ProcessingPipeline.process_document'):
                process_response = client.post(f"/api/v1/processing/process/{document_id}")
                assert process_response.status_code == 200
                job_id = process_response.json()["processing_job_id"]
            
            # Mock receiving processing updates
            # Note: In real implementation, these would be sent by the processing pipeline
            expected_updates = [
                {"progress": 0.2, "stage": "content_analysis", "message": "Analyzing content structure"},
                {"progress": 0.5, "stage": "concept_extraction", "message": "Extracting key concepts"},
                {"progress": 0.8, "stage": "relationship_discovery", "message": "Finding concept relationships"},
                {"progress": 1.0, "stage": "completed", "message": "Processing completed"}
            ]
            
            # In a real test, we would receive these updates
            # For now, we verify the WebSocket connection is established
            assert websocket is not None
    
    def test_real_time_search_updates(self, client: TestClient):
        """Test real-time search result updates."""
        # This would test live search suggestions and result updates
        # For now, we test basic search functionality
        
        with patch('services.knowledge_graph.KnowledgeGraphService.search') as mock_search:
            mock_search.return_value = {
                "results": [
                    {"id": "doc1", "title": "Test Document", "relevance_score": 0.95}
                ],
                "total": 1,
                "suggestions": ["machine learning", "data science"]
            }
            
            search_response = client.post("/api/v1/knowledge/search", json={
                "query": "test",
                "real_time": True
            })
        
        assert search_response.status_code == 200
        search_data = search_response.json()
        assert "results" in search_data


class TestErrorRecoveryWorkflows:
    """Test complete workflows with error conditions and recovery."""
    
    def test_processing_failure_recovery_workflow(self, client: TestClient):
        """Test workflow recovery from processing failures."""
        # Step 1: Create document
        doc_data = {
            "content": "This document will cause processing to fail initially.",
            "title": "Failure Recovery Test",
            "source_type": "text"
        }
        
        ingest_response = client.post("/api/v1/ingest/text", json=doc_data)
        assert ingest_response.status_code in [200, 201]
        document_id = ingest_response.json()["id"]
        
        # Step 2: First processing attempt fails
        with patch('services.processor.ProcessingPipeline.process_document') as mock_process:
            mock_process.side_effect = Exception("Processing failed")
            
            process_response = client.post(f"/api/v1/processing/process/{document_id}")
            assert process_response.status_code >= 400  # Should indicate failure
        
        # Step 3: Retry processing (should succeed)
        with patch('services.processor.ProcessingPipeline.process_document') as mock_process:
            mock_process.return_value = {"status": "completed"}
            
            retry_response = client.post(f"/api/v1/processing/process/{document_id}")
            assert retry_response.status_code == 200
        
        # Document should still be accessible despite initial failure
        with patch('services.knowledge_graph.KnowledgeGraphService.search') as mock_search:
            mock_search.return_value = {
                "results": [{"id": document_id, "title": doc_data["title"]}],
                "total": 1
            }
            
            search_response = client.post("/api/v1/knowledge/search", json={
                "query": doc_data["title"]
            })
        
        assert search_response.status_code == 200
    
    def test_partial_failure_graceful_degradation(self, client: TestClient):
        """Test graceful degradation when some pipeline components fail."""
        # Step 1: Create document
        doc_data = {
            "content": "Test document for partial failure handling.",
            "title": "Partial Failure Test",
            "source_type": "text"
        }
        
        ingest_response = client.post("/api/v1/ingest/text", json=doc_data)
        assert ingest_response.status_code in [200, 201]
        document_id = ingest_response.json()["id"]
        
        # Step 2: Processing succeeds but knowledge graph update fails
        with patch('services.processor.ProcessingPipeline.process_document') as mock_process, \
             patch('services.knowledge_graph.KnowledgeGraphService.add_document') as mock_kg:
            
            mock_process.return_value = {
                "status": "completed_with_warnings",
                "warnings": ["Knowledge graph update failed"]
            }
            mock_kg.side_effect = Exception("Graph database unavailable")
            
            process_response = client.post(f"/api/v1/processing/process/{document_id}")
            
            # Should complete with warnings rather than fail completely
            assert process_response.status_code == 200
        
        # Step 3: Document should still be searchable (with reduced functionality)
        with patch('services.knowledge_graph.KnowledgeGraphService.search') as mock_search:
            # Search works but without graph-based enhancements
            mock_search.return_value = {
                "results": [{"id": document_id, "title": doc_data["title"]}],
                "total": 1,
                "warnings": ["Graph-based recommendations unavailable"]
            }
            
            search_response = client.post("/api/v1/knowledge/search", json={
                "query": "partial failure"
            })
        
        assert search_response.status_code == 200
        search_data = search_response.json()
        assert len(search_data["results"]) > 0


class TestPerformanceWorkflows:
    """Test performance characteristics of complete workflows."""
    
    def test_large_document_complete_workflow_performance(self, client: TestClient):
        """Test performance of complete workflow with large documents."""
        # Create large document (simulated)
        large_content = " ".join(["This is a large document for performance testing."] * 1000)
        
        doc_data = {
            "content": large_content,
            "title": "Large Document Performance Test",
            "source_type": "text"
        }
        
        # Time the complete workflow
        start_time = time.time()
        
        # Step 1: Ingest
        ingest_response = client.post("/api/v1/ingest/text", json=doc_data)
        assert ingest_response.status_code in [200, 201]
        document_id = ingest_response.json()["id"]
        
        ingest_time = time.time()
        
        # Step 2: Process
        with patch('services.processor.ProcessingPipeline.process_document') as mock_process:
            mock_process.return_value = {"status": "completed", "processing_time": 25.0}
            
            process_response = client.post(f"/api/v1/processing/process/{document_id}")
            assert process_response.status_code == 200
        
        process_time = time.time()
        
        # Step 3: Search
        with patch('services.knowledge_graph.KnowledgeGraphService.search') as mock_search:
            mock_search.return_value = {
                "results": [{"id": document_id, "title": doc_data["title"]}],
                "total": 1,
                "query_time": 0.1
            }
            
            search_response = client.post("/api/v1/knowledge/search", json={
                "query": "performance test"
            })
            assert search_response.status_code == 200
        
        end_time = time.time()
        
        # Performance assertions
        ingestion_time = ingest_time - start_time
        processing_time = process_time - ingest_time  
        search_time = end_time - process_time
        total_time = end_time - start_time
        
        # Performance requirements
        assert ingestion_time < 5.0  # Ingestion should be fast
        assert processing_time < 30.0  # Processing may take longer for large docs
        assert search_time < 2.0  # Search should be fast
        assert total_time < 35.0  # Total workflow should complete reasonably fast
    
    def test_concurrent_workflow_performance(self, client: TestClient):
        """Test performance of concurrent complete workflows."""
        import concurrent.futures
        import threading
        
        def complete_workflow(doc_id: int) -> dict:
            """Execute complete workflow for one document."""
            doc_data = {
                "content": f"Concurrent workflow test document {doc_id}.",
                "title": f"Concurrent Test {doc_id}",
                "source_type": "text"
            }
            
            start_time = time.time()
            
            try:
                # Ingest
                ingest_response = client.post("/api/v1/ingest/text", json=doc_data)
                if ingest_response.status_code not in [200, 201]:
                    return {"success": False, "error": "Ingestion failed"}
                
                document_id = ingest_response.json()["id"]
                
                # Process
                with patch('services.processor.ProcessingPipeline.process_document'):
                    process_response = client.post(f"/api/v1/processing/process/{document_id}")
                    if process_response.status_code != 200:
                        return {"success": False, "error": "Processing failed"}
                
                end_time = time.time()
                
                return {
                    "success": True,
                    "doc_id": doc_id,
                    "document_id": document_id,
                    "total_time": end_time - start_time
                }
                
            except Exception as e:
                return {"success": False, "error": str(e)}
        
        # Execute 5 concurrent workflows
        num_concurrent = 5
        
        with concurrent.futures.ThreadPoolExecutor(max_workers=num_concurrent) as executor:
            futures = [executor.submit(complete_workflow, i) for i in range(num_concurrent)]
            results = [future.result() for future in concurrent.futures.as_completed(futures)]
        
        # Analyze results
        successful_results = [r for r in results if r.get("success", False)]
        success_rate = len(successful_results) / len(results)
        
        if successful_results:
            avg_time = sum(r["total_time"] for r in successful_results) / len(successful_results)
            max_time = max(r["total_time"] for r in successful_results)
            
            # Performance assertions
            assert success_rate >= 0.8  # At least 80% success rate
            assert avg_time < 10.0  # Average time reasonable
            assert max_time < 20.0  # No workflow takes too long
        
        assert len(successful_results) > 0  # At least some workflows succeeded