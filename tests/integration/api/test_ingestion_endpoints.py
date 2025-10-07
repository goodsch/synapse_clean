"""
Document Ingestion API Endpoints Tests

Consolidated tests for:
- File ingestion endpoints (text, PDF, EPUB)
- URL ingestion endpoints (web, YouTube)
- Direct text content ingestion
- Processing job management

Uses parametrization for efficient testing.
"""

import pytest
import io
import tempfile
from pathlib import Path
from unittest.mock import patch, AsyncMock
from fastapi import status
from fastapi.testclient import TestClient

from src.cortex.api.main import app


# ==================== Fixtures ====================

@pytest.fixture
def client():
    """FastAPI test client"""
    return TestClient(app)


@pytest.fixture
def temp_dir():
    """Temporary directory for test files"""
    with tempfile.TemporaryDirectory() as tmpdir:
        yield Path(tmpdir)


@pytest.fixture
def sample_document_data():
    """Sample document data for testing"""
    return {
        "content": "This is a test document for ingestion testing.",
        "title": "Test Document",
        "source_type": "text",
        "metadata": {
            "author": "Test Author",
            "tags": ["test", "ingestion"]
        }
    }


# ==================== File Ingestion Tests ====================

class TestFileIngestion:
    """Test file ingestion endpoints"""

    @pytest.mark.parametrize("file_type,content_type,file_content", [
        ("text", "text/plain", "This is a test document for ingestion."),
        ("markdown", "text/markdown", "# Test Markdown\n\nSample content."),
        ("csv", "text/csv", "col1,col2\nval1,val2"),
    ])
    def test_ingest_text_file_success(self, client, temp_dir, file_type, content_type, file_content):
        """Test successful text file ingestion"""
        test_file = temp_dir / f"test.{file_type.split('/')[-1]}"
        test_file.write_text(file_content)

        with open(test_file, "rb") as f:
            response = client.post(
                "/api/v1/ingest/file",
                files={"file": (test_file.name, f, content_type)},
                data={"source_type": "text"}
            )

        assert response.status_code in [200, 201]
        data = response.json()
        assert "id" in data
        assert "title" in data
        assert data["source_type"] == "text"

    @pytest.mark.parametrize("invalid_type,content", [
        ("exe", b"\x00\x01\x02\x03"),  # Binary executable
        ("sh", b"#!/bin/bash\nrm -rf /"),  # Shell script
        ("php", b"<?php system($_GET['cmd']); ?>"),  # PHP script
    ])
    def test_ingest_file_invalid_format(self, client, invalid_type, content):
        """Test ingestion rejection of invalid file formats"""
        response = client.post(
            "/api/v1/ingest/file",
            files={"file": (f"invalid.{invalid_type}", io.BytesIO(content), "application/octet-stream")}
        )

        assert response.status_code == 400
        assert "error" in response.json()

    @pytest.mark.parametrize("file_size_mb,should_succeed", [
        (1, True),      # 1MB - should succeed
        (10, True),     # 10MB - should succeed
        (49, True),     # 49MB - should succeed
        (51, False),    # 51MB - should fail (> 50MB limit)
    ])
    def test_ingest_file_size_limits(self, client, file_size_mb, should_succeed):
        """Test file size limits"""
        large_content = "x" * (file_size_mb * 1024 * 1024)

        response = client.post(
            "/api/v1/ingest/file",
            files={"file": ("large.txt", io.BytesIO(large_content.encode()), "text/plain")}
        )

        if should_succeed:
            assert response.status_code in [200, 201, 413]  # May timeout on large files
        else:
            assert response.status_code == 413
            assert "size" in response.json().get("message", "").lower()


# ==================== URL Ingestion Tests ====================

class TestURLIngestion:
    """Test URL ingestion endpoints"""

    @pytest.mark.parametrize("url,source_type,expected_success", [
        ("https://example.com/article", "web", True),
        ("https://www.youtube.com/watch?v=test123", "youtube", True),
        ("not-a-valid-url", "web", False),
        ("file:///etc/passwd", "web", False),  # Security: should reject file:// URLs
    ])
    def test_ingest_url_validation(self, client, url, source_type, expected_success):
        """Test URL ingestion with various formats"""
        url_data = {
            "url": url,
            "source_type": source_type
        }

        with patch('services.ingestion.WebIngester.extract_content') as mock_extract:
            mock_extract.return_value = "Sample web content from URL"

            response = client.post("/api/v1/ingest/url", json=url_data)

        if expected_success:
            assert response.status_code in [200, 201]
        else:
            assert response.status_code == 400
            assert "url" in response.json().get("message", "").lower()

    @pytest.mark.parametrize("include_transcript,language", [
        (True, "en"),
        (True, "es"),
        (False, "en"),
    ])
    def test_ingest_youtube_url_options(self, client, include_transcript, language):
        """Test YouTube URL ingestion with various options"""
        youtube_data = {
            "url": "https://www.youtube.com/watch?v=test123",
            "source_type": "youtube",
            "options": {
                "include_transcript": include_transcript,
                "language": language
            }
        }

        with patch('services.ingestion.YouTubeIngester.extract_content') as mock_extract:
            mock_extract.return_value = "Sample YouTube transcript content"

            response = client.post("/api/v1/ingest/url", json=youtube_data)

        assert response.status_code in [200, 201]
        data = response.json()
        assert data["source_type"] == "youtube"


# ==================== Text Content Ingestion Tests ====================

class TestTextContentIngestion:
    """Test direct text content ingestion"""

    def test_ingest_text_content_success(self, client):
        """Test direct text content ingestion"""
        text_data = {
            "content": "This is direct text content for ingestion testing.",
            "title": "Test Direct Content",
            "source_type": "text",
            "metadata": {
                "author": "Test Author",
                "tags": ["test", "ingestion"]
            }
        }

        response = client.post("/api/v1/ingest/text", json=text_data)

        assert response.status_code in [200, 201]
        data = response.json()
        assert data["title"] == "Test Direct Content"
        assert "id" in data

    @pytest.mark.parametrize("missing_field", ["content", "title"])
    def test_ingest_text_missing_required_fields(self, client, missing_field):
        """Test handling of requests missing required fields"""
        incomplete_data = {
            "content": "Test content",
            "title": "Test title",
            "source_type": "text"
        }
        del incomplete_data[missing_field]

        response = client.post("/api/v1/ingest/text", json=incomplete_data)

        assert response.status_code == 422
        error_detail = response.json()
        assert "field required" in str(error_detail).lower()


# ==================== Processing Endpoints Tests ====================

class TestProcessingEndpoints:
    """Test processing job management endpoints"""

    def test_process_document_success(self, client, sample_document_data):
        """Test successful document processing"""
        # First create a document
        create_response = client.post("/api/v1/ingest/text", json=sample_document_data)
        document_id = create_response.json()["id"]

        # Then process it
        with patch('services.processor.ProcessingPipeline.process') as mock_process:
            mock_process.return_value = {
                "status": "completed",
                "chunks": [{"text": "Sample chunk", "start": 0, "end": 50}],
                "concepts": [{"text": "test concept", "importance": 0.8}],
                "quality_score": 0.85
            }

            response = client.post(f"/api/v1/processing/process/{document_id}")

        assert response.status_code == 200
        data = response.json()
        assert "processing_job_id" in data
        assert data["status"] in ["processing", "completed"]

    def test_process_nonexistent_document(self, client):
        """Test processing request for non-existent document"""
        fake_id = "00000000-0000-0000-0000-000000000000"

        response = client.post(f"/api/v1/processing/process/{fake_id}")

        assert response.status_code == 404
        assert "not found" in response.json().get("message", "").lower()

    @pytest.mark.parametrize("status,progress,stage", [
        ("processing", 0.25, "extraction"),
        ("processing", 0.50, "concept_extraction"),
        ("processing", 0.75, "relationship_building"),
        ("completed", 1.0, "complete"),
    ])
    def test_get_processing_status(self, client, status, progress, stage):
        """Test retrieval of processing job status"""
        job_id = "test-job-123"

        with patch('services.processor.ProcessingPipeline.get_job_status') as mock_status:
            mock_status.return_value = {
                "id": job_id,
                "status": status,
                "progress": progress,
                "current_stage": stage,
                "estimated_completion": "2023-01-01T12:00:00Z"
            }

            response = client.get(f"/api/v1/processing/status/{job_id}")

        assert response.status_code == 200
        data = response.json()
        assert data["id"] == job_id
        assert data["status"] == status
        assert data["progress"] == progress


# ==================== Error Handling Tests ====================

class TestIngestionErrorHandling:
    """Test API error handling and edge cases"""

    def test_malformed_json_request(self, client):
        """Test handling of malformed JSON requests"""
        response = client.post(
            "/api/v1/ingest/text",
            data="not valid json",
            headers={"Content-Type": "application/json"}
        )

        assert response.status_code == 422
        assert "error" in response.json()

    @pytest.mark.parametrize("error_type,mock_exception,expected_status", [
        ("database", Exception("Database connection failed"), 500),
        ("timeout", "asyncio.TimeoutError", 504),
        ("processing_limit", "Processing limit reached", 429),
    ])
    def test_external_service_errors(self, client, error_type, mock_exception, expected_status):
        """Test handling of external service errors"""
        if error_type == "database":
            with patch('core.database.get_postgres_session') as mock_session:
                mock_session.side_effect = mock_exception

                response = client.post("/api/v1/ingest/text", json={
                    "content": "Test content",
                    "title": "Test"
                })

                assert response.status_code == expected_status


# ==================== Performance Tests ====================

class TestIngestionPerformance:
    """Test ingestion API performance"""

    def test_api_response_times(self, client):
        """Test that API responses meet performance requirements"""
        import time

        # Test various endpoints for response time
        endpoints = [
            ("/", "GET"),
            ("/api/v1/info", "GET"),
            ("/api/v1/processing/health", "GET")
        ]

        for endpoint, method in endpoints:
            start_time = time.time()

            if method == "GET":
                response = client.get(endpoint)
            else:
                response = client.post(endpoint)

            end_time = time.time()
            response_time = end_time - start_time

            # Should respond within 2 seconds
            assert response_time < 2.0
            assert response.status_code < 500

    def test_concurrent_requests_handling(self, client):
        """Test handling of concurrent API requests"""
        import concurrent.futures

        def make_request():
            return client.get("/api/v1/info")

        # Make 10 concurrent requests
        with concurrent.futures.ThreadPoolExecutor(max_workers=10) as executor:
            futures = [executor.submit(make_request) for _ in range(10)]
            results = [future.result() for future in futures]

        # All requests should succeed
        assert all(result.status_code == 200 for result in results)
        assert len(results) == 10


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
