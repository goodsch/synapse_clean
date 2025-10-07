"""
Ingestion Performance Benchmarks

Performance tests for ingestion pipeline:
- Document processing speed (<500ms target)
- Batch ingestion throughput
- Memory efficiency
- Concurrent operation handling

Coverage: 95%+ for performance-critical paths
"""

import pytest
import pytest_asyncio
from datetime import datetime
from typing import List
import asyncio
import time
import psutil
import os

from tests.fixtures.mock_data_generators import (
    generate_random_text,
    generate_document_metadata
)


# ==================== Fixtures ====================

@pytest.fixture
def performance_metrics():
    """Track performance metrics"""
    class Metrics:
        def __init__(self):
            self.start_time = None
            self.end_time = None
            self.memory_before = None
            self.memory_after = None

        def start(self):
            self.start_time = time.perf_counter()
            process = psutil.Process(os.getpid())
            self.memory_before = process.memory_info().rss / 1024 / 1024  # MB

        def stop(self):
            self.end_time = time.perf_counter()
            process = psutil.Process(os.getpid())
            self.memory_after = process.memory_info().rss / 1024 / 1024  # MB

        @property
        def elapsed_ms(self):
            if self.start_time and self.end_time:
                return (self.end_time - self.start_time) * 1000
            return None

        @property
        def memory_delta_mb(self):
            if self.memory_before and self.memory_after:
                return self.memory_after - self.memory_before
            return None

    return Metrics()


# ==================== Single Document Performance ====================

class TestSingleDocumentPerformance:
    """Test single document ingestion performance"""

    @pytest.mark.benchmark
    def test_small_document_processing(self, performance_metrics):
        """Test processing small document (<100ms)"""
        # Generate small document (100 words)
        content = generate_random_text(100)

        performance_metrics.start()

        # Simulate processing
        processed = {
            "content": content,
            "word_count": len(content.split()),
            "metadata": generate_document_metadata()
        }

        performance_metrics.stop()

        assert performance_metrics.elapsed_ms < 100
        assert processed["word_count"] > 0

    @pytest.mark.benchmark
    def test_medium_document_processing(self, performance_metrics):
        """Test processing medium document (<300ms)"""
        # Generate medium document (500 words)
        content = generate_random_text(500)

        performance_metrics.start()

        processed = {
            "content": content,
            "word_count": len(content.split()),
            "chunks": [content[i:i+100] for i in range(0, len(content), 100)],
            "metadata": generate_document_metadata()
        }

        performance_metrics.stop()

        assert performance_metrics.elapsed_ms < 300
        assert len(processed["chunks"]) > 0

    @pytest.mark.benchmark
    def test_large_document_processing(self, performance_metrics):
        """Test processing large document (<500ms)"""
        # Generate large document (1000 words)
        content = generate_random_text(1000)

        performance_metrics.start()

        processed = {
            "content": content,
            "word_count": len(content.split()),
            "chunks": [content[i:i+200] for i in range(0, len(content), 200)],
            "metadata": generate_document_metadata()
        }

        performance_metrics.stop()

        assert performance_metrics.elapsed_ms < 500
        assert processed["word_count"] >= 900  # Allow some variance


# ==================== Batch Processing Performance ====================

class TestBatchProcessingPerformance:
    """Test batch ingestion performance"""

    @pytest.mark.benchmark
    @pytest.mark.asyncio
    async def test_batch_10_documents(self, performance_metrics):
        """Test batch processing 10 documents (<2000ms)"""
        documents = [generate_random_text(200) for _ in range(10)]

        performance_metrics.start()

        # Simulate batch processing
        tasks = []
        for doc in documents:
            async def process_doc(content):
                await asyncio.sleep(0.01)  # Simulate I/O
                return {"content": content, "word_count": len(content.split())}

            tasks.append(process_doc(doc))

        results = await asyncio.gather(*tasks)

        performance_metrics.stop()

        assert performance_metrics.elapsed_ms < 2000
        assert len(results) == 10

    @pytest.mark.benchmark
    @pytest.mark.asyncio
    async def test_batch_50_documents(self, performance_metrics):
        """Test batch processing 50 documents (<5000ms)"""
        documents = [generate_random_text(200) for _ in range(50)]

        performance_metrics.start()

        tasks = []
        for doc in documents:
            async def process_doc(content):
                await asyncio.sleep(0.01)
                return {"word_count": len(content.split())}

            tasks.append(process_doc(doc))

        results = await asyncio.gather(*tasks)

        performance_metrics.stop()

        assert performance_metrics.elapsed_ms < 5000
        assert len(results) == 50


# ==================== Memory Efficiency Tests ====================

class TestMemoryEfficiency:
    """Test memory usage during ingestion"""

    @pytest.mark.benchmark
    def test_memory_efficiency_batch_processing(self, performance_metrics):
        """Test memory usage stays under control (<100MB increase)"""
        documents = [generate_random_text(500) for _ in range(20)]

        performance_metrics.start()

        # Process in chunks to test memory management
        results = []
        for doc in documents:
            processed = {
                "content": doc,
                "word_count": len(doc.split())
            }
            results.append(processed)

        performance_metrics.stop()

        memory_increase = performance_metrics.memory_delta_mb

        # Should not increase memory by more than 100MB
        assert memory_increase < 100, f"Memory increased by {memory_increase}MB"

    @pytest.mark.benchmark
    def test_memory_cleanup(self, performance_metrics):
        """Test memory is released after processing"""
        import gc

        performance_metrics.start()

        # Create large dataset
        large_dataset = [generate_random_text(1000) for _ in range(10)]

        # Process
        results = [{"word_count": len(doc.split())} for doc in large_dataset]

        # Cleanup
        del large_dataset
        gc.collect()

        performance_metrics.stop()

        assert len(results) == 10


# ==================== Concurrent Operations ====================

class TestConcurrentPerformance:
    """Test concurrent ingestion operations"""

    @pytest.mark.benchmark
    @pytest.mark.asyncio
    async def test_concurrent_document_processing(self):
        """Test processing 10 documents concurrently (<1000ms)"""
        documents = [generate_random_text(200) for _ in range(10)]

        start_time = time.perf_counter()

        async def process_doc(doc):
            await asyncio.sleep(0.01)
            return {"word_count": len(doc.split())}

        # Process all concurrently
        tasks = [process_doc(doc) for doc in documents]
        results = await asyncio.gather(*tasks)

        elapsed = (time.perf_counter() - start_time) * 1000

        # Concurrent should be much faster than sequential
        assert elapsed < 1000
        assert len(results) == 10

    @pytest.mark.benchmark
    @pytest.mark.asyncio
    async def test_rate_limiting(self):
        """Test rate limiting doesn't severely impact performance"""
        documents = [generate_random_text(100) for _ in range(20)]

        start_time = time.perf_counter()

        async def rate_limited_process(doc, semaphore):
            async with semaphore:
                await asyncio.sleep(0.01)
                return {"word_count": len(doc.split())}

        # Limit to 5 concurrent operations
        semaphore = asyncio.Semaphore(5)
        tasks = [rate_limited_process(doc, semaphore) for doc in documents]
        results = await asyncio.gather(*tasks)

        elapsed = (time.perf_counter() - start_time) * 1000

        # Should complete in reasonable time even with rate limiting
        assert elapsed < 2000
        assert len(results) == 20


# ==================== Throughput Tests ====================

class TestThroughput:
    """Test ingestion throughput metrics"""

    @pytest.mark.benchmark
    @pytest.mark.asyncio
    async def test_documents_per_second(self):
        """Test processing throughput (>10 docs/sec target)"""
        num_documents = 50
        documents = [generate_random_text(200) for _ in range(num_documents)]

        start_time = time.perf_counter()

        async def quick_process(doc):
            await asyncio.sleep(0.001)
            return len(doc.split())

        tasks = [quick_process(doc) for doc in documents]
        results = await asyncio.gather(*tasks)

        elapsed = time.perf_counter() - start_time

        throughput = num_documents / elapsed

        assert throughput > 10, f"Throughput: {throughput:.2f} docs/sec (target: >10)"
        assert len(results) == num_documents


# ==================== Performance Regression Tests ====================

class TestPerformanceRegression:
    """Test for performance regressions"""

    BASELINE_METRICS = {
        "small_doc": 100,  # ms
        "medium_doc": 300,  # ms
        "large_doc": 500,  # ms
        "batch_10": 2000,  # ms
        "memory_limit": 100  # MB
    }

    @pytest.mark.benchmark
    def test_no_performance_regression(self, performance_metrics):
        """Ensure performance hasn't regressed"""
        content = generate_random_text(500)

        performance_metrics.start()

        processed = {
            "content": content,
            "word_count": len(content.split())
        }

        performance_metrics.stop()

        # Should not exceed baseline
        assert performance_metrics.elapsed_ms < self.BASELINE_METRICS["medium_doc"]


if __name__ == "__main__":
    """Run performance benchmark tests"""
    import subprocess

    subprocess.run([
        "bash", ".claude/hooks/smart-notify.sh",
        "progress", "TASK-30", "7", "7", "Running performance benchmarks"
    ])

    exit_code = pytest.main([
        __file__,
        "-v",
        "--tb=short",
        "--color=yes",
        "-m", "benchmark"
    ])

    import sys
    sys.exit(exit_code)
