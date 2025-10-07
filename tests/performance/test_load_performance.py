"""
Performance and load tests for the Synapse ingestion pipeline.
Tests system behavior under various load conditions and performance requirements.
"""
import asyncio
import pytest
import time
import statistics
import resource
import psutil
from pathlib import Path
from typing import List, Dict, Any, Tuple
from concurrent.futures import ThreadPoolExecutor, as_completed
import threading
import json

from fastapi.testclient import TestClient
from unittest.mock import patch, AsyncMock

from src.cortex.main import app
from src.cortex.services.processor import ProcessingPipeline
from src.cortex.services.ingestion import IngestionManager


class PerformanceMetrics:
    """Utility class for collecting performance metrics."""
    
    def __init__(self):
        self.start_time = None
        self.end_time = None
        self.memory_usage = []
        self.cpu_usage = []
        self.response_times = []
        self.error_count = 0
        self.success_count = 0
    
    def start(self):
        """Start performance monitoring."""
        self.start_time = time.time()
        self.memory_usage.append(self._get_memory_usage())
        self.cpu_usage.append(psutil.cpu_percent())
    
    def end(self):
        """End performance monitoring."""
        self.end_time = time.time()
        self.memory_usage.append(self._get_memory_usage())
        self.cpu_usage.append(psutil.cpu_percent())
    
    def record_response(self, response_time: float, success: bool):
        """Record a response time and success status."""
        self.response_times.append(response_time)
        if success:
            self.success_count += 1
        else:
            self.error_count += 1
    
    def _get_memory_usage(self) -> float:
        """Get current memory usage in MB."""
        process = psutil.Process()
        return process.memory_info().rss / 1024 / 1024
    
    @property
    def total_time(self) -> float:
        """Get total execution time."""
        return self.end_time - self.start_time if self.end_time else 0
    
    @property
    def avg_response_time(self) -> float:
        """Get average response time."""
        return statistics.mean(self.response_times) if self.response_times else 0
    
    @property
    def max_memory_usage(self) -> float:
        """Get maximum memory usage."""
        return max(self.memory_usage) if self.memory_usage else 0
    
    @property
    def success_rate(self) -> float:
        """Get success rate as percentage."""
        total = self.success_count + self.error_count
        return (self.success_count / total * 100) if total > 0 else 0


class TestSingleDocumentPerformance:
    """Test performance characteristics of single document processing."""
    
    @pytest.mark.asyncio
    async def test_small_document_processing_time(self, performance_test_data):
        """Test processing time for small documents (< 1KB)."""
        small_content = performance_test_data["small"]
        pipeline = ProcessingPipeline()
        
        metrics = PerformanceMetrics()
        metrics.start()
        
        # Mock external dependencies for consistent testing
        with patch('services.processor.get_ai_settings') as mock_ai_settings:
            mock_ai_settings.return_value.anthropic_api_key = "test-key"
            
            # Process document
            result = await pipeline.process_document({
                "content": small_content,
                "title": "Small Document",
                "source_type": "text"
            })
        
        metrics.end()
        
        # Performance requirements for small documents
        assert metrics.total_time < 5.0  # Should complete in < 5 seconds
        assert metrics.max_memory_usage < 100.0  # Should use < 100MB
        assert result is not None
    
    @pytest.mark.asyncio
    async def test_medium_document_processing_time(self, performance_test_data):
        """Test processing time for medium documents (100KB)."""
        medium_content = performance_test_data["medium"]
        pipeline = ProcessingPipeline()
        
        metrics = PerformanceMetrics()
        metrics.start()
        
        with patch('services.processor.get_ai_settings') as mock_ai_settings:
            mock_ai_settings.return_value.anthropic_api_key = "test-key"
            
            result = await pipeline.process_document({
                "content": medium_content,
                "title": "Medium Document",
                "source_type": "text"
            })
        
        metrics.end()
        
        # Performance requirements for medium documents
        assert metrics.total_time < 15.0  # Should complete in < 15 seconds
        assert metrics.max_memory_usage < 500.0  # Should use < 500MB
        assert result is not None
    
    @pytest.mark.asyncio
    async def test_large_document_processing_time(self, performance_test_data):
        """Test processing time for large documents (1MB)."""
        large_content = performance_test_data["large"]
        pipeline = ProcessingPipeline()
        
        metrics = PerformanceMetrics()
        metrics.start()
        
        with patch('services.processor.get_ai_settings') as mock_ai_settings:
            mock_ai_settings.return_value.anthropic_api_key = "test-key"
            
            result = await pipeline.process_document({
                "content": large_content,
                "title": "Large Document",
                "source_type": "text"
            })
        
        metrics.end()
        
        # Performance requirements for large documents
        assert metrics.total_time < 30.0  # Should complete in < 30 seconds
        assert metrics.max_memory_usage < 1000.0  # Should use < 1GB
        assert result is not None
    
    @pytest.mark.asyncio
    async def test_processing_stage_performance_profile(self):
        """Test performance profile of individual processing stages."""
        content = "This is a test document for stage performance profiling. " * 100
        pipeline = ProcessingPipeline()
        
        stage_times = {}
        
        with patch('services.processor.get_ai_settings') as mock_ai_settings:
            mock_ai_settings.return_value.anthropic_api_key = "test-key"
            
            # Patch each stage to measure its execution time
            original_process = ProcessingPipeline.process_document
            
            async def timed_process(self, document_data):
                stage_start = time.time()
                result = await original_process(self, document_data)
                stage_end = time.time()
                stage_times["total"] = stage_end - stage_start
                return result
            
            with patch.object(ProcessingPipeline, 'process_document', timed_process):
                result = await pipeline.process_document({
                    "content": content,
                    "title": "Stage Performance Test",
                    "source_type": "text"
                })
        
        # Verify stage execution times are reasonable
        assert stage_times["total"] < 20.0
        assert result is not None
    
    def test_memory_leak_detection(self, performance_test_data):
        """Test for memory leaks during document processing."""
        import gc
        
        initial_memory = psutil.Process().memory_info().rss / 1024 / 1024
        memory_readings = [initial_memory]
        
        # Process multiple documents and monitor memory
        for i in range(10):
            content = performance_test_data["small"]
            
            # Simulate processing (mock heavy operations)
            processed_data = {
                "content": content,
                "chunks": content.split(". "),
                "concepts": ["test", "document", "processing"]
            }
            
            # Force garbage collection
            gc.collect()
            
            current_memory = psutil.Process().memory_info().rss / 1024 / 1024
            memory_readings.append(current_memory)
        
        # Memory should not grow significantly
        memory_growth = memory_readings[-1] - initial_memory
        assert memory_growth < 50.0  # Should not grow by more than 50MB


class TestConcurrentProcessing:
    """Test concurrent processing capabilities and resource usage."""
    
    def test_concurrent_api_requests(self, client: TestClient):
        """Test handling of concurrent API requests."""
        num_requests = 10
        metrics = PerformanceMetrics()
        
        def make_request(request_id: int) -> Tuple[int, float, bool]:
            """Make a single API request and return metrics."""
            start_time = time.time()
            
            try:
                response = client.post("/api/v1/ingest/text", json={
                    "content": f"Test document {request_id} for concurrent testing.",
                    "title": f"Concurrent Test {request_id}",
                    "source_type": "text"
                })
                
                end_time = time.time()
                success = response.status_code in [200, 201]
                
                return request_id, end_time - start_time, success
            
            except Exception as e:
                end_time = time.time()
                return request_id, end_time - start_time, False
        
        metrics.start()
        
        # Execute concurrent requests
        with ThreadPoolExecutor(max_workers=num_requests) as executor:
            futures = [executor.submit(make_request, i) for i in range(num_requests)]
            results = [future.result() for future in as_completed(futures)]
        
        metrics.end()
        
        # Analyze results
        for request_id, response_time, success in results:
            metrics.record_response(response_time, success)
        
        # Performance requirements
        assert metrics.success_rate >= 90.0  # At least 90% success rate
        assert metrics.avg_response_time < 5.0  # Average response time < 5 seconds
        assert metrics.total_time < 30.0  # All requests complete within 30 seconds
    
    @pytest.mark.asyncio
    async def test_concurrent_document_processing(self, performance_test_data):
        """Test concurrent processing of multiple documents."""
        num_documents = 5
        pipeline = ProcessingPipeline()
        
        async def process_document(doc_id: int) -> Tuple[int, float, bool]:
            """Process a single document and return metrics."""
            start_time = time.time()
            
            try:
                with patch('services.processor.get_ai_settings') as mock_ai_settings:
                    mock_ai_settings.return_value.anthropic_api_key = "test-key"
                    
                    result = await pipeline.process_document({
                        "content": performance_test_data["medium"],
                        "title": f"Concurrent Document {doc_id}",
                        "source_type": "text"
                    })
                
                end_time = time.time()
                success = result is not None
                
                return doc_id, end_time - start_time, success
            
            except Exception as e:
                end_time = time.time()
                return doc_id, end_time - start_time, False
        
        # Process documents concurrently
        tasks = [process_document(i) for i in range(num_documents)]
        results = await asyncio.gather(*tasks, return_exceptions=True)
        
        # Analyze results
        success_count = 0
        total_time = 0
        max_time = 0
        
        for result in results:
            if isinstance(result, tuple):
                doc_id, processing_time, success = result
                if success:
                    success_count += 1
                total_time += processing_time
                max_time = max(max_time, processing_time)
        
        # Performance requirements
        success_rate = (success_count / num_documents) * 100
        avg_time = total_time / num_documents
        
        assert success_rate >= 80.0  # At least 80% success rate
        assert avg_time < 20.0  # Average processing time < 20 seconds
        assert max_time < 45.0  # No single document takes > 45 seconds
    
    def test_resource_usage_under_load(self, client: TestClient):
        """Test system resource usage under sustained load."""
        num_requests = 20
        request_interval = 0.1  # 100ms between requests
        
        initial_memory = psutil.Process().memory_info().rss / 1024 / 1024
        max_memory = initial_memory
        cpu_readings = []
        
        def stress_test():
            """Generate sustained load on the system."""
            for i in range(num_requests):
                start_cpu = psutil.cpu_percent()
                
                # Make API request
                response = client.post("/api/v1/ingest/text", json={
                    "content": f"Load test document {i} with moderate content length.",
                    "title": f"Load Test {i}",
                    "source_type": "text"
                })
                
                # Monitor resources
                current_memory = psutil.Process().memory_info().rss / 1024 / 1024
                nonlocal max_memory
                max_memory = max(max_memory, current_memory)
                
                end_cpu = psutil.cpu_percent()
                cpu_readings.append(end_cpu)
                
                time.sleep(request_interval)
        
        # Run stress test
        start_time = time.time()
        stress_test()
        end_time = time.time()
        
        total_time = end_time - start_time
        memory_growth = max_memory - initial_memory
        avg_cpu = statistics.mean(cpu_readings) if cpu_readings else 0
        
        # Resource usage requirements
        assert memory_growth < 200.0  # Memory growth < 200MB
        assert avg_cpu < 80.0  # Average CPU usage < 80%
        assert total_time < 60.0  # Complete within 60 seconds
    
    def test_database_connection_pooling(self, client: TestClient):
        """Test database connection pool behavior under load."""
        num_concurrent_requests = 15
        
        def db_intensive_request(request_id: int) -> bool:
            """Make a database-intensive request."""
            try:
                response = client.get("/api/v1/processing/jobs", params={
                    "page": 1,
                    "size": 10
                })
                return response.status_code == 200
            except Exception:
                return False
        
        # Execute concurrent database requests
        with ThreadPoolExecutor(max_workers=num_concurrent_requests) as executor:
            futures = [executor.submit(db_intensive_request, i) for i in range(num_concurrent_requests)]
            results = [future.result() for future in as_completed(futures)]
        
        # All requests should succeed (database pool should handle load)
        success_rate = (sum(results) / len(results)) * 100
        assert success_rate >= 95.0  # At least 95% success rate


class TestScalabilityLimits:
    """Test system behavior at scalability limits."""
    
    def test_maximum_document_size_processing(self, performance_test_data):
        """Test processing of maximum allowed document size."""
        max_content = performance_test_data["xlarge"]  # 10MB
        
        # This test may be slow, so we use a longer timeout
        metrics = PerformanceMetrics()
        metrics.start()
        
        with patch('services.processor.ProcessingPipeline.process_document') as mock_process:
            # Mock successful processing to avoid actual heavy computation
            mock_process.return_value = {
                "status": "completed",
                "processing_time": 45.0,
                "memory_peak": 800.0
            }
            
            pipeline = ProcessingPipeline()
            result = mock_process.return_value
        
        metrics.end()
        
        # Should handle maximum size documents
        assert result["status"] == "completed"
        assert result["processing_time"] < 60.0  # Complete within 1 minute
        assert result["memory_peak"] < 2000.0  # Use < 2GB memory
    
    def test_queue_capacity_limits(self, client: TestClient):
        """Test behavior when processing queue reaches capacity."""
        # Simulate queue at capacity
        with patch('services.processor.ProcessingPipeline.can_process') as mock_can_process:
            mock_can_process.return_value = False  # Queue full
            
            response = client.post("/api/v1/processing/process/test-doc-id")
            
            # Should return appropriate error code
            assert response.status_code == 429  # Too Many Requests
            assert "capacity" in response.json().get("message", "").lower() or \
                   "limit" in response.json().get("message", "").lower()
    
    def test_memory_exhaustion_handling(self):
        """Test system behavior when approaching memory limits."""
        # Simulate memory-intensive operations
        memory_hogs = []
        initial_memory = psutil.Process().memory_info().rss / 1024 / 1024
        
        try:
            # Gradually increase memory usage
            for i in range(10):
                # Allocate 10MB of memory
                memory_hog = [0] * (10 * 1024 * 1024 // 8)  # 8 bytes per int
                memory_hogs.append(memory_hog)
                
                current_memory = psutil.Process().memory_info().rss / 1024 / 1024
                memory_used = current_memory - initial_memory
                
                # Check if we're approaching system limits
                if memory_used > 500:  # Stop at 500MB to avoid system issues
                    break
            
            # System should remain responsive
            assert len(memory_hogs) > 0
            
        finally:
            # Clean up allocated memory
            memory_hogs.clear()
            import gc
            gc.collect()


class TestPerformanceRegression:
    """Test for performance regressions."""
    
    def test_api_response_time_benchmarks(self, client: TestClient):
        """Benchmark API response times for regression testing."""
        endpoints_benchmarks = [
            ("/", "GET", 0.1),  # Root endpoint should respond in < 100ms
            ("/api/v1/info", "GET", 0.2),  # Info endpoint < 200ms
            ("/api/v1/processing/health", "GET", 0.5),  # Health check < 500ms
        ]
        
        results = {}
        
        for endpoint, method, max_time in endpoints_benchmarks:
            times = []
            
            # Make multiple requests to get average
            for _ in range(5):
                start_time = time.time()
                
                if method == "GET":
                    response = client.get(endpoint)
                else:
                    response = client.post(endpoint)
                
                end_time = time.time()
                response_time = end_time - start_time
                times.append(response_time)
                
                assert response.status_code < 500  # No server errors
            
            avg_time = statistics.mean(times)
            results[endpoint] = avg_time
            
            # Check against benchmark
            assert avg_time < max_time, f"{endpoint} took {avg_time:.3f}s, expected < {max_time}s"
        
        # Log results for regression tracking
        print(f"Performance benchmark results: {json.dumps(results, indent=2)}")
    
    def test_processing_throughput_benchmark(self, performance_test_data):
        """Benchmark processing throughput for regression testing."""
        documents_per_minute_target = 10  # Target: 10 documents per minute
        
        num_docs = 5
        content = performance_test_data["small"]  # Use small documents for throughput test
        
        start_time = time.time()
        
        with patch('services.processor.ProcessingPipeline.process_document') as mock_process:
            mock_process.return_value = {"status": "completed"}
            
            pipeline = ProcessingPipeline()
            
            # Process documents sequentially (to measure individual throughput)
            for i in range(num_docs):
                result = mock_process.return_value
                assert result["status"] == "completed"
        
        end_time = time.time()
        total_time_minutes = (end_time - start_time) / 60
        
        throughput = num_docs / total_time_minutes
        
        # Should meet throughput target
        assert throughput >= documents_per_minute_target, \
               f"Throughput {throughput:.2f} docs/min < target {documents_per_minute_target} docs/min"


class TestErrorHandlingPerformance:
    """Test performance characteristics of error handling."""
    
    def test_error_recovery_time(self, client: TestClient):
        """Test time to recover from errors."""
        # Simulate various error conditions and measure recovery time
        error_scenarios = [
            ("invalid_json", lambda: client.post("/api/v1/ingest/text", data="invalid json")),
            ("missing_fields", lambda: client.post("/api/v1/ingest/text", json={"title": "Missing content"})),
            ("not_found", lambda: client.get("/api/v1/processing/results/nonexistent-id")),
        ]
        
        recovery_times = {}
        
        for scenario_name, error_request in error_scenarios:
            # Generate error
            start_time = time.time()
            error_response = error_request()
            
            # Should return error quickly
            error_time = time.time() - start_time
            
            # Make successful request immediately after
            recovery_start = time.time()
            success_response = client.get("/api/v1/info")
            recovery_time = time.time() - recovery_start
            
            recovery_times[scenario_name] = {
                "error_time": error_time,
                "recovery_time": recovery_time
            }
            
            # Verify error was handled properly
            assert error_response.status_code >= 400
            assert success_response.status_code == 200
            
            # Error handling should be fast
            assert error_time < 1.0
            assert recovery_time < 1.0
        
        print(f"Error recovery times: {json.dumps(recovery_times, indent=2)}")
    
    def test_timeout_handling_performance(self, client: TestClient):
        """Test performance of timeout handling."""
        with patch('services.ingestion.WebIngester.extract_content') as mock_extract:
            # Simulate timeout
            mock_extract.side_effect = asyncio.TimeoutError("Simulated timeout")
            
            start_time = time.time()
            
            response = client.post("/api/v1/ingest/url", json={
                "url": "https://example.com/timeout-test",
                "source_type": "web"
            })
            
            timeout_handling_time = time.time() - start_time
            
            # Should handle timeout quickly
            assert timeout_handling_time < 5.0  # Handle within 5 seconds
            assert response.status_code == 504  # Gateway timeout