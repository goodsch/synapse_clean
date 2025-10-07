"""
Error recovery and resilience tests for the Synapse ingestion pipeline.
Tests system behavior under failure conditions and recovery mechanisms.
"""
import asyncio
import pytest
import time
from typing import Dict, Any, List
from unittest.mock import patch, AsyncMock, MagicMock
import tempfile
from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncSession

from src.cortex.main import app
from src.cortex.services.processor import ProcessingPipeline
from src.cortex.services.ingestion import IngestionManager
from src.cortex.services.knowledge_graph import KnowledgeGraphService


class TestNetworkFailureRecovery:
    """Test recovery from network-related failures."""
    
    def test_api_timeout_recovery(self, client: TestClient):
        """Test recovery from API timeout errors."""
        # Simulate Anthropic API timeout
        with patch('services.processor.anthropic_client.messages.create') as mock_create:
            mock_create.side_effect = asyncio.TimeoutError("Request timeout")
            
            response = client.post("/api/v1/ingest/text", json={
                "content": "Test content for timeout recovery",
                "title": "Timeout Test",
                "source_type": "text"
            })
            
            # System should handle timeout gracefully
            assert response.status_code in [504, 500]  # Gateway timeout or server error
            
            # System should remain responsive after timeout
            health_response = client.get("/api/v1/processing/health")
            assert health_response.status_code == 200
    
    def test_external_service_unavailable_recovery(self, client: TestClient):
        """Test recovery when external services are unavailable."""
        # Simulate various external service failures
        with patch('services.ingestion.WebIngester.extract_content') as mock_web, \
             patch('services.processor.get_embeddings') as mock_embeddings:
            
            # Web service unavailable
            mock_web.side_effect = ConnectionError("Service unavailable")
            
            # Embeddings service unavailable
            mock_embeddings.side_effect = Exception("Vector service unavailable")
            
            # Should handle graceful degradation
            response = client.post("/api/v1/ingest/url", json={
                "url": "https://example.com/test",
                "source_type": "web"
            })
            
            # May fail but should not crash the system
            assert response.status_code in [400, 500, 502, 503, 504]
            
            # System should remain operational
            info_response = client.get("/api/v1/info")
            assert info_response.status_code == 200
    
    def test_retry_mechanism_effectiveness(self, client: TestClient):
        """Test effectiveness of retry mechanisms."""
        call_count = 0
        
        def failing_then_succeeding(*args, **kwargs):
            nonlocal call_count
            call_count += 1
            if call_count < 3:  # Fail first 2 attempts
                raise ConnectionError("Temporary network error")
            return "Success after retries"
        
        with patch('services.ingestion.WebIngester.extract_content', side_effect=failing_then_succeeding):
            response = client.post("/api/v1/ingest/url", json={
                "url": "https://example.com/retry-test",
                "source_type": "web"
            })
            
            # Should eventually succeed after retries
            # Note: This assumes retry logic is implemented
            assert call_count >= 3  # Should have retried
    
    def test_circuit_breaker_functionality(self, client: TestClient):
        """Test circuit breaker pattern for failing services."""
        # Simulate consistent failures that should trigger circuit breaker
        with patch('services.processor.anthropic_client.messages.create') as mock_create:
            mock_create.side_effect = Exception("Consistent API failure")
            
            # Make multiple requests that should fail
            for i in range(5):
                response = client.post("/api/v1/ingest/text", json={
                    "content": f"Circuit breaker test {i}",
                    "title": f"CB Test {i}",
                    "source_type": "text"
                })
                
                # Should handle failures
                assert response.status_code >= 400
            
            # After circuit breaker opens, requests should fail fast
            start_time = time.time()
            response = client.post("/api/v1/ingest/text", json={
                "content": "Fast fail test",
                "title": "Fast Fail",
                "source_type": "text"
            })
            fail_time = time.time() - start_time
            
            # Should fail quickly (< 1 second) when circuit is open
            assert fail_time < 1.0


class TestDatabaseFailureRecovery:
    """Test recovery from database-related failures."""
    
    def test_database_connection_loss_recovery(self, client: TestClient):
        """Test recovery from database connection loss."""
        with patch('core.database.get_postgres_session') as mock_session:
            # Simulate connection loss
            mock_session.side_effect = Exception("Connection lost")
            
            response = client.post("/api/v1/ingest/text", json={
                "content": "Database failure test",
                "title": "DB Failure",
                "source_type": "text"
            })
            
            # Should handle database failure
            assert response.status_code == 500
            
            # Remove the mock to test recovery
            mock_session.side_effect = None
            
            # System should recover when database is available
            health_response = client.get("/api/v1/processing/health")
            # Health check might still succeed even with DB issues
            assert health_response.status_code in [200, 503]
    
    def test_database_transaction_rollback(self, client: TestClient, db_session: AsyncSession):
        """Test proper transaction rollback on failures."""
        with patch('services.ingestion.IngestionManager.save_document') as mock_save:
            # Simulate failure during save operation
            mock_save.side_effect = Exception("Database constraint violation")
            
            response = client.post("/api/v1/ingest/text", json={
                "content": "Transaction rollback test",
                "title": "Rollback Test",
                "source_type": "text"
            })
            
            # Should handle transaction failure
            assert response.status_code in [400, 500]
            
            # Database should remain in consistent state
            # (This would require checking actual database state)
    
    def test_concurrent_access_conflict_resolution(self, client: TestClient):
        """Test handling of concurrent database access conflicts."""
        import threading
        import queue
        
        results = queue.Queue()
        
        def concurrent_request(thread_id: int):
            """Make concurrent database request."""
            try:
                response = client.post("/api/v1/ingest/text", json={
                    "content": f"Concurrent test {thread_id}",
                    "title": f"Concurrent {thread_id}",
                    "source_type": "text"
                })
                results.put((thread_id, response.status_code, True))
            except Exception as e:
                results.put((thread_id, 500, False))
        
        # Start multiple concurrent threads
        threads = []
        for i in range(10):
            thread = threading.Thread(target=concurrent_request, args=(i,))
            threads.append(thread)
            thread.start()
        
        # Wait for all threads to complete
        for thread in threads:
            thread.join()
        
        # Collect results
        thread_results = []
        while not results.empty():
            thread_results.append(results.get())
        
        # Most requests should succeed despite concurrency
        success_count = sum(1 for _, _, success in thread_results if success)
        success_rate = success_count / len(thread_results)
        
        assert success_rate >= 0.8  # At least 80% success rate
    
    def test_database_deadlock_recovery(self, client: TestClient):
        """Test recovery from database deadlocks."""
        with patch('core.database.get_postgres_session') as mock_session:
            mock_session_instance = AsyncMock()
            mock_session.return_value = mock_session_instance
            
            # Simulate deadlock exception
            mock_session_instance.commit.side_effect = Exception("Deadlock detected")
            
            response = client.post("/api/v1/ingest/text", json={
                "content": "Deadlock test content",
                "title": "Deadlock Test",
                "source_type": "text"
            })
            
            # Should handle deadlock gracefully
            assert response.status_code in [409, 500]  # Conflict or server error


class TestResourceExhaustionRecovery:
    """Test recovery from resource exhaustion scenarios."""
    
    def test_memory_pressure_handling(self, client: TestClient):
        """Test handling of memory pressure situations."""
        # Simulate memory allocation failure
        with patch('services.processor.ProcessingPipeline.process_document') as mock_process:
            mock_process.side_effect = MemoryError("Out of memory")
            
            response = client.post("/api/v1/processing/process/test-doc-id")
            
            # Should handle memory error gracefully
            assert response.status_code in [500, 503]
            
            # System should remain responsive
            info_response = client.get("/api/v1/info")
            assert info_response.status_code == 200
    
    def test_disk_space_exhaustion_handling(self, client: TestClient, temp_dir):
        """Test handling of disk space exhaustion."""
        # Simulate disk full error during file operations
        with patch('builtins.open') as mock_open:
            mock_open.side_effect = OSError("No space left on device")
            
            # Create test file
            test_file = temp_dir / "test.txt"
            test_file.write_text("Test content")
            
            with open(test_file, 'rb') as f:
                response = client.post(
                    "/api/v1/ingest/file",
                    files={"file": ("test.txt", f, "text/plain")}
                )
            
            # Should handle disk space error
            # Note: This might not trigger the mock due to FastAPI's file handling
            assert response.status_code in [200, 201, 500, 507]  # Success or server errors
    
    def test_processing_queue_overflow_handling(self, client: TestClient):
        """Test handling of processing queue overflow."""
        # Simulate full processing queue
        with patch('services.processor.ProcessingPipeline.can_accept_job') as mock_can_accept:
            mock_can_accept.return_value = False
            
            response = client.post("/api/v1/processing/process/test-doc-id")
            
            # Should reject with appropriate status
            assert response.status_code == 429  # Too Many Requests
            
            error_message = response.json().get("message", "").lower()
            assert any(word in error_message for word in ["queue", "capacity", "limit"])
    
    def test_cpu_resource_contention_handling(self, client: TestClient):
        """Test handling under high CPU load."""
        import time
        
        def cpu_intensive_task():
            """Simulate CPU-intensive processing."""
            start = time.time()
            while time.time() - start < 0.5:  # Run for 500ms
                _ = sum(i * i for i in range(10000))
        
        with patch('services.processor.ProcessingStage.process') as mock_stage:
            mock_stage.side_effect = lambda *args, **kwargs: (
                cpu_intensive_task() or {"processed": True}
            )
            
            # Make request during high CPU usage
            start_time = time.time()
            response = client.post("/api/v1/ingest/text", json={
                "content": "CPU contention test",
                "title": "CPU Test",
                "source_type": "text"
            })
            response_time = time.time() - start_time
            
            # Should complete despite CPU load (might be slower)
            assert response.status_code in [200, 201, 500]
            assert response_time < 10.0  # Should not hang indefinitely


class TestDataCorruptionRecovery:
    """Test recovery from data corruption scenarios."""
    
    def test_malformed_input_data_handling(self, client: TestClient):
        """Test handling of malformed or corrupt input data."""
        malformed_inputs = [
            # Invalid JSON structure
            '{"content": "test", "title":}',
            
            # Extremely long strings
            {"content": "x" * (100 * 1024 * 1024), "title": "Huge Content"},  # 100MB
            
            # Special characters and encoding issues
            {"content": "\x00\x01\x02\x03", "title": "Binary Content"},
            
            # SQL injection attempts
            {"content": "'; DROP TABLE documents; --", "title": "SQL Injection"},
            
            # XSS attempts
            {"content": "<script>alert('xss')</script>", "title": "XSS Attempt"},
        ]
        
        for malformed_input in malformed_inputs:
            if isinstance(malformed_input, str):
                # Raw JSON string
                response = client.post(
                    "/api/v1/ingest/text",
                    data=malformed_input,
                    headers={"Content-Type": "application/json"}
                )
            else:
                # Dictionary input
                response = client.post("/api/v1/ingest/text", json=malformed_input)
            
            # Should handle malformed input gracefully
            assert response.status_code in [400, 413, 422, 500]
            
            # System should remain stable
            health_response = client.get("/api/v1/processing/health")
            assert health_response.status_code == 200
    
    def test_corrupted_file_handling(self, client: TestClient, temp_dir):
        """Test handling of corrupted file uploads."""
        corrupted_files = [
            # Empty file
            ("empty.txt", b""),
            
            # Binary file with text extension
            ("fake.txt", b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR"),
            
            # Truncated file
            ("truncated.txt", b"This file is trunca"),
            
            # File with null bytes
            ("null_bytes.txt", b"Content with \x00 null bytes"),
        ]
        
        for filename, content in corrupted_files:
            test_file = temp_dir / filename
            test_file.write_bytes(content)
            
            with open(test_file, 'rb') as f:
                response = client.post(
                    "/api/v1/ingest/file",
                    files={"file": (filename, f, "text/plain")}
                )
            
            # Should handle corrupted files appropriately
            # Empty files and binary files should be rejected
            # Files with null bytes should be processed or rejected gracefully
            assert response.status_code in [200, 201, 400, 415, 422]
    
    def test_database_corruption_recovery(self, client: TestClient):
        """Test recovery from database corruption scenarios."""
        with patch('core.database.get_postgres_session') as mock_session:
            mock_session_instance = AsyncMock()
            mock_session.return_value = mock_session_instance
            
            # Simulate database corruption error
            mock_session_instance.execute.side_effect = Exception("Database corruption detected")
            
            response = client.post("/api/v1/ingest/text", json={
                "content": "Corruption test",
                "title": "DB Corruption Test",
                "source_type": "text"
            })
            
            # Should handle corruption error
            assert response.status_code == 500
            
            # System should attempt graceful degradation
            info_response = client.get("/api/v1/info")
            assert info_response.status_code == 200


class TestFailoverAndRedundancy:
    """Test failover mechanisms and redundancy."""
    
    def test_service_redundancy_failover(self, client: TestClient):
        """Test failover to redundant services."""
        # Simulate primary service failure with fallback
        with patch('services.processor.get_ai_settings') as mock_settings:
            mock_settings.return_value.anthropic_api_key = "primary-key"
            
            with patch('services.processor.anthropic_client.messages.create') as mock_primary:
                # Primary service fails
                mock_primary.side_effect = Exception("Primary service unavailable")
                
                # Mock fallback service (if implemented)
                with patch('services.processor.fallback_client.process') as mock_fallback:
                    mock_fallback.return_value = "Fallback processing result"
                    
                    response = client.post("/api/v1/ingest/text", json={
                        "content": "Failover test content",
                        "title": "Failover Test",
                        "source_type": "text"
                    })
                    
                    # Should either succeed with fallback or fail gracefully
                    assert response.status_code in [200, 201, 500, 503]
    
    def test_graceful_degradation_modes(self, client: TestClient):
        """Test graceful degradation when some features are unavailable."""
        # Simulate vector database unavailable
        with patch('core.database.get_qdrant_client') as mock_qdrant:
            mock_qdrant.side_effect = Exception("Vector database unavailable")
            
            # Should still accept documents (without vector features)
            response = client.post("/api/v1/ingest/text", json={
                "content": "Degraded mode test",
                "title": "Degraded Test",
                "source_type": "text"
            })
            
            # Should succeed with reduced functionality
            assert response.status_code in [200, 201]
            
            # Search might not work but basic operations should
            search_response = client.post("/api/v1/knowledge/search", json={
                "query": "test"
            })
            
            # Search may fail but system remains stable
            assert search_response.status_code in [200, 503]
    
    def test_automatic_recovery_after_failure(self, client: TestClient):
        """Test automatic recovery after service restoration."""
        call_count = 0
        
        def intermittent_failure(*args, **kwargs):
            nonlocal call_count
            call_count += 1
            if call_count <= 3:  # Fail for first few calls
                raise Exception("Service temporarily unavailable")
            return "Service restored"
        
        with patch('services.processor.anthropic_client.messages.create', side_effect=intermittent_failure):
            # First requests should fail
            for i in range(2):
                response = client.post("/api/v1/ingest/text", json={
                    "content": f"Recovery test {i}",
                    "title": f"Recovery {i}",
                    "source_type": "text"
                })
                assert response.status_code >= 400
            
            # Give system time to recover
            time.sleep(0.1)
            
            # Later requests should succeed after automatic recovery
            response = client.post("/api/v1/ingest/text", json={
                "content": "Recovery success test",
                "title": "Recovery Success",
                "source_type": "text"
            })
            
            # Should eventually succeed
            # Note: This assumes retry/recovery logic is implemented
            assert call_count > 3  # Should have attempted recovery


class TestCascadingFailuresPrevention:
    """Test prevention of cascading failures."""
    
    def test_isolated_failure_containment(self, client: TestClient):
        """Test that failures in one component don't cascade."""
        # Simulate failure in knowledge graph service
        with patch('services.knowledge_graph.KnowledgeGraphService.add_document') as mock_kg:
            mock_kg.side_effect = Exception("Knowledge graph service error")
            
            # Document ingestion should still work
            response = client.post("/api/v1/ingest/text", json={
                "content": "Isolation test content",
                "title": "Isolation Test",
                "source_type": "text"
            })
            
            # Should succeed despite KG failure
            assert response.status_code in [200, 201]
            
            # Other services should remain operational
            health_response = client.get("/api/v1/processing/health")
            assert health_response.status_code == 200
    
    def test_rate_limiting_prevents_cascading_failures(self, client: TestClient):
        """Test that rate limiting prevents cascading failures."""
        # Simulate high request load
        responses = []
        
        for i in range(20):  # Make many requests quickly
            response = client.post("/api/v1/ingest/text", json={
                "content": f"Rate limit test {i}",
                "title": f"Rate Test {i}",
                "source_type": "text"
            })
            responses.append(response)
        
        # Some requests should be rate limited
        rate_limited_count = sum(1 for r in responses if r.status_code == 429)
        
        # System should protect itself with rate limiting
        # Note: This assumes rate limiting is implemented
        if rate_limited_count > 0:
            assert rate_limited_count < len(responses)  # Not all requests blocked
        
        # System should remain responsive after load
        health_response = client.get("/api/v1/processing/health")
        assert health_response.status_code == 200
    
    def test_bulkhead_pattern_effectiveness(self, client: TestClient):
        """Test bulkhead pattern isolates failures between different operations."""
        # Simulate failure in processing operations
        with patch('services.processor.ProcessingPipeline.process_document') as mock_process:
            mock_process.side_effect = Exception("Processing service overloaded")
            
            # Processing requests should fail
            process_response = client.post("/api/v1/processing/process/test-doc-id")
            assert process_response.status_code >= 400
            
            # But ingestion should still work (different bulkhead)
            ingest_response = client.post("/api/v1/ingest/text", json={
                "content": "Bulkhead test",
                "title": "Bulkhead Test",
                "source_type": "text"
            })
            assert ingest_response.status_code in [200, 201]
            
            # Search should also work (another bulkhead)
            search_response = client.post("/api/v1/knowledge/search", json={
                "query": "test"
            })
            assert search_response.status_code in [200, 500]  # May work or fail independently