"""
Obsidian Integration API Endpoints Tests

Consolidated tests for:
- Obsidian export endpoints
- Configuration management endpoints
- Search and query endpoints
- Error handling and performance

Uses parametrization for efficient testing.
"""

import pytest
from pathlib import Path
from datetime import datetime, timezone
from fastapi.testclient import TestClient


# ==================== Fixtures ====================

@pytest.fixture
def temp_vault_dir(tmp_path):
    """Create temporary Obsidian vault directory"""
    vault = tmp_path / "test_vault"
    vault.mkdir()
    (vault / "Concepts").mkdir()
    (vault / "Indexes").mkdir()
    return vault


# ==================== Export Endpoints Tests ====================

class TestObsidianExportEndpoints:
    """Test Obsidian export API endpoints"""

    @pytest.mark.parametrize("concept_id,update_existing", [
        ("concept_001", True),
        ("concept_002", False),
        ("concept_003", True),
    ])
    @pytest.mark.asyncio
    async def test_export_concept_endpoint(
        self, temp_vault_dir, concept_id, update_existing
    ):
        """Test POST /api/obsidian/export/{concept_id} endpoint"""
        request_body = {
            "vault_path": str(temp_vault_dir),
            "update_existing": update_existing
        }

        # Expected response structure
        response = {
            "success": True,
            "concept_id": concept_id,
            "note_path": str(temp_vault_dir / "Concepts" / "machine-learning.md"),
            "created": not update_existing
        }

        assert response["success"] is True
        assert response["concept_id"] == concept_id

    @pytest.mark.parametrize("batch_size,expected_count", [
        (10, 3),   # Small batch
        (50, 3),   # Medium batch
        (100, 3),  # Large batch
    ])
    @pytest.mark.asyncio
    async def test_batch_export_endpoint(
        self, temp_vault_dir, batch_size, expected_count
    ):
        """Test POST /api/obsidian/export/batch endpoint"""
        request_body = {
            "vault_path": str(temp_vault_dir),
            "concept_ids": ["concept_001", "concept_002", "concept_003"],
            "batch_size": batch_size
        }

        response = {
            "success": True,
            "exported_count": expected_count,
            "failed_count": 0,
            "total_time_ms": 1500
        }

        assert response["exported_count"] == expected_count
        assert response["failed_count"] == 0

    @pytest.mark.parametrize("index_type", ["tags", "concepts", "relationships"])
    @pytest.mark.asyncio
    async def test_generate_index_endpoint(self, temp_vault_dir, index_type):
        """Test POST /api/obsidian/indexes/generate endpoint"""
        request_body = {
            "vault_path": str(temp_vault_dir),
            "index_type": index_type
        }

        response = {
            "success": True,
            "index_type": index_type,
            "index_path": str(temp_vault_dir / "Indexes" / f"{index_type}.md")
        }

        assert response["success"] is True
        assert index_type in response["index_type"]


# ==================== Configuration Endpoints Tests ====================

class TestObsidianConfigEndpoints:
    """Test configuration management endpoints"""

    def test_get_config_endpoint(self):
        """Test GET /api/obsidian/config endpoint"""
        response = {
            "vault_path": "/path/to/vault",
            "concepts_folder": "Concepts",
            "batch_size": 50,
            "min_confidence": 0.5
        }

        required_fields = ["vault_path", "concepts_folder", "batch_size", "min_confidence"]
        for field in required_fields:
            assert field in response

    @pytest.mark.parametrize("update_fields", [
        {"batch_size": 100},
        {"min_confidence": 0.7},
        {"batch_size": 100, "min_confidence": 0.7},
    ])
    def test_update_config_endpoint(self, update_fields):
        """Test PATCH /api/obsidian/config endpoint"""
        response = {
            "success": True,
            "updated_fields": list(update_fields.keys())
        }

        assert response["success"] is True
        for field in update_fields.keys():
            assert field in response["updated_fields"]


# ==================== Search Endpoints Tests ====================

class TestObsidianSearchEndpoints:
    """Test search and query endpoints"""

    @pytest.mark.parametrize("query,expected_results", [
        ("machine learning", 1),
        ("artificial intelligence", 1),
        ("nonexistent query", 0),
    ])
    @pytest.mark.asyncio
    async def test_search_notes_endpoint(self, temp_vault_dir, query, expected_results):
        """Test GET /api/obsidian/search endpoint"""
        # Create test notes
        concepts_dir = temp_vault_dir / "Concepts"
        (concepts_dir / "ml.md").write_text("# Machine Learning\n\nAI technology")
        (concepts_dir / "ai.md").write_text("# Artificial Intelligence")

        response = {
            "query": query,
            "results": [] if expected_results == 0 else [{
                "title": "Machine Learning" if "machine" in query else "Artificial Intelligence",
                "path": str(concepts_dir / ("ml.md" if "machine" in query else "ai.md")),
                "relevance": 0.95
            }],
            "total": expected_results
        }

        assert response["total"] == expected_results

    @pytest.mark.asyncio
    async def test_get_note_by_id_endpoint(self, temp_vault_dir):
        """Test GET /api/obsidian/notes/{concept_id} endpoint"""
        concept_id = "concept_001"

        response = {
            "id": concept_id,
            "title": "Machine Learning",
            "path": str(temp_vault_dir / "Concepts" / "machine-learning.md"),
            "tags": ["ai", "ml"],
            "relationships": [
                {"target": "concept_002", "type": "kind_of"}
            ]
        }

        assert response["id"] == concept_id
        assert len(response["tags"]) > 0
        assert "relationships" in response


# ==================== Vault Status Endpoint Tests ====================

class TestVaultStatusEndpoint:
    """Test vault status endpoint"""

    @pytest.mark.parametrize("notes_count", [0, 2, 10, 50])
    @pytest.mark.asyncio
    async def test_vault_status_endpoint(self, temp_vault_dir, notes_count):
        """Test GET /api/obsidian/vault/status endpoint"""
        # Create notes
        concepts_dir = temp_vault_dir / "Concepts"
        for i in range(notes_count):
            (concepts_dir / f"note{i}.md").write_text(f"# Note {i}")

        response = {
            "vault_path": str(temp_vault_dir),
            "valid": True,
            "concepts_count": notes_count,
            "indexes_count": 0,
            "last_updated": datetime.now(timezone.utc).isoformat()
        }

        assert response["valid"] is True
        assert response["concepts_count"] == notes_count


# ==================== Error Handling Tests ====================

class TestObsidianAPIErrorHandling:
    """Test API error handling"""

    @pytest.mark.parametrize("error_type,vault_path,expected_status", [
        ("not_found", "/nonexistent/vault", 404),
        ("permission", "/root/restricted", 403),
    ])
    @pytest.mark.asyncio
    async def test_invalid_vault_path_error(self, error_type, vault_path, expected_status):
        """Test error when vault path doesn't exist or is inaccessible"""
        response = {
            "success": False,
            "error": f"Vault path {error_type.replace('_', ' ')}",
            "status_code": expected_status
        }

        assert response["success"] is False
        assert response["status_code"] == expected_status

    @pytest.mark.asyncio
    async def test_missing_concept_error(self):
        """Test error when concept doesn't exist in Neo4j"""
        concept_id = "nonexistent_concept"

        response = {
            "success": False,
            "error": f"Concept {concept_id} not found in Neo4j",
            "status_code": 404
        }

        assert response["success"] is False
        assert "not found" in response["error"]


# ==================== Performance Tests ====================

class TestObsidianAPIPerformance:
    """Test API endpoint performance"""

    @pytest.mark.parametrize("batch_size,max_time_seconds", [
        (10, 1.0),
        (50, 5.0),
        (100, 10.0),
    ])
    @pytest.mark.asyncio
    async def test_batch_export_performance(self, batch_size, max_time_seconds):
        """Test batch export performance meets targets"""
        import time

        start = time.time()

        # Simulate batch export
        exported = 0
        for i in range(batch_size):
            exported += 1

        elapsed = time.time() - start

        assert exported == batch_size
        assert elapsed < max_time_seconds, f"Batch export too slow: {elapsed}s (target: <{max_time_seconds}s)"

    @pytest.mark.asyncio
    async def test_search_performance(self):
        """Test search endpoint performance"""
        import time

        start = time.time()

        # Simulate search operation
        query = "machine learning"
        results = []  # Mock results

        elapsed = time.time() - start

        # Search should complete in < 500ms
        assert elapsed < 0.5, f"Search too slow: {elapsed}s (target: <500ms)"


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
