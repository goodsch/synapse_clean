"""
Sample test data and fixtures for Obsidian integration tests.

Provides mock vault structures, documents, concepts, and expected outputs.
"""

import pytest
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, Any, List
from unittest.mock import AsyncMock, MagicMock
import tempfile
import shutil


# ==================== Sample Document Data ====================

@pytest.fixture
def sample_concept_simple():
    """Simple concept for basic testing."""
    return {
        "id": "concept_001",
        "name": "Machine Learning",
        "description": "AI technique where systems learn from data",
        "created_at": datetime(2025, 1, 1, 12, 0, 0, tzinfo=timezone.utc),
        "updated_at": datetime(2025, 1, 2, 14, 30, 0, tzinfo=timezone.utc),
        "tags": ["ai", "ml", "technology"],
        "metadata": {
            "source": "neo4j",
            "confidence": 0.95,
            "layer": 6  # Conceptualization layer
        },
        "relationships": [
            {"target": "concept_002", "type": "kind_of", "weight": 0.9},
            {"target": "concept_003", "type": "depends_on", "weight": 0.7}
        ]
    }


@pytest.fixture
def sample_concept_complex():
    """Complex concept with rich metadata."""
    return {
        "id": "concept_002",
        "name": "Deep Neural Networks",
        "description": "Multi-layered artificial neural networks for complex pattern recognition",
        "created_at": datetime(2025, 1, 1, 10, 0, 0, tzinfo=timezone.utc),
        "updated_at": datetime(2025, 1, 3, 9, 15, 0, tzinfo=timezone.utc),
        "tags": ["deep-learning", "neural-networks", "ai"],
        "aliases": ["DNN", "Deep Learning Networks"],
        "metadata": {
            "source": "neo4j",
            "confidence": 0.98,
            "layer": 6,
            "quality_score": 0.92,
            "citations": 15,
            "references": ["concept_001", "concept_004"]
        },
        "relationships": [
            {"target": "concept_001", "type": "part_of", "weight": 0.95},
            {"target": "concept_005", "type": "implemented_by", "weight": 0.85},
            {"target": "concept_006", "type": "analog_to", "weight": 0.6}
        ],
        "properties": {
            "architecture": "feedforward",
            "activation": "ReLU",
            "layers": "multiple"
        }
    }


@pytest.fixture
def sample_concepts_batch():
    """Batch of concepts for bulk operations."""
    return [
        {
            "id": f"concept_{i:03d}",
            "name": f"Concept {i}",
            "description": f"Description for concept {i}",
            "created_at": datetime(2025, 1, 1, 12, i % 60, 0, tzinfo=timezone.utc),
            "updated_at": datetime(2025, 1, 2, 14, i % 60, 0, tzinfo=timezone.utc),
            "tags": [f"tag{i % 3}", "test"],
            "metadata": {
                "source": "neo4j",
                "confidence": 0.8 + (i % 20) / 100,
                "layer": 6 + (i % 5)
            },
            "relationships": [
                {"target": f"concept_{(i+1):03d}", "type": "precedes", "weight": 0.7}
            ] if i < 9 else []
        }
        for i in range(10)
    ]


# ==================== Expected Output Data ====================

@pytest.fixture
def expected_frontmatter_simple():
    """Expected frontmatter for simple concept."""
    return """---
id: concept_001
name: Machine Learning
tags:
  - ai
  - ml
  - technology
created: 2025-01-01T12:00:00+00:00
updated: 2025-01-02T14:30:00+00:00
source: neo4j
confidence: 0.95
layer: 6
---"""


@pytest.fixture
def expected_frontmatter_complex():
    """Expected frontmatter for complex concept."""
    return """---
id: concept_002
name: Deep Neural Networks
aliases:
  - DNN
  - Deep Learning Networks
tags:
  - deep-learning
  - neural-networks
  - ai
created: 2025-01-01T10:00:00+00:00
updated: 2025-01-03T09:15:00+00:00
source: neo4j
confidence: 0.98
layer: 6
quality_score: 0.92
citations: 15
properties:
  architecture: feedforward
  activation: ReLU
  layers: multiple
---"""


@pytest.fixture
def expected_wikilinks_simple():
    """Expected wikilinks for simple concept."""
    return [
        "[[concept_002|kind_of]]",
        "[[concept_003|depends_on]]"
    ]


@pytest.fixture
def expected_wikilinks_complex():
    """Expected wikilinks for complex concept."""
    return [
        "[[concept_001|part_of]]",
        "[[concept_005|implemented_by]]",
        "[[concept_006|analog_to]]"
    ]


# ==================== Vault Fixtures ====================

@pytest.fixture
def temp_vault_dir():
    """Create temporary vault directory for testing."""
    vault_dir = tempfile.mkdtemp(prefix="obsidian_test_")
    yield Path(vault_dir)
    # Cleanup
    shutil.rmtree(vault_dir, ignore_errors=True)


@pytest.fixture
def mock_vault_structure(temp_vault_dir):
    """Create mock Obsidian vault structure."""
    # Create standard Obsidian directories
    (temp_vault_dir / ".obsidian").mkdir()
    (temp_vault_dir / "Concepts").mkdir()
    (temp_vault_dir / "Indexes").mkdir()
    (temp_vault_dir / "Daily Notes").mkdir()

    # Create .obsidian config files
    config_dir = temp_vault_dir / ".obsidian"
    (config_dir / "app.json").write_text('{"theme": "obsidian"}')
    (config_dir / "workspace").write_text('{"active": "main"}')

    return temp_vault_dir


@pytest.fixture
def sample_vault_config():
    """Sample vault configuration."""
    return {
        "vault_path": "/path/to/vault",
        "concepts_folder": "Concepts",
        "indexes_folder": "Indexes",
        "daily_notes_folder": "Daily Notes",
        "template_path": "Templates/Concept.md",
        "auto_update_indexes": True,
        "wikilink_format": "shortest",
        "frontmatter_format": "yaml",
        "excluded_folders": [".obsidian", ".trash"]
    }


@pytest.fixture
def sample_export_config():
    """Sample export configuration."""
    return {
        "batch_size": 50,
        "update_existing": True,
        "create_backlinks": True,
        "generate_indexes": True,
        "relationship_types": [
            "kind_of", "part_of", "precedes", "depends_on",
            "supports", "contradicts", "analog_to", "exemplifies",
            "implemented_by", "maps_to", "co_occurs_with"
        ],
        "min_confidence": 0.5,
        "include_layers": [6, 7, 8, 9, 10],  # Cognee layers only
        "export_metadata": True
    }


# ==================== Mock Services ====================

@pytest.fixture
def mock_neo4j_session():
    """Mock Neo4j database session."""
    session = AsyncMock()
    session.run = AsyncMock()
    session.close = AsyncMock()
    return session


@pytest.fixture
def mock_neo4j_driver():
    """Mock Neo4j driver."""
    driver = MagicMock()
    driver.session = MagicMock()
    driver.close = AsyncMock()
    return driver


@pytest.fixture
def mock_file_system():
    """Mock file system operations."""
    fs = AsyncMock()
    fs.read_file = AsyncMock(return_value="# Test Note\n\nContent")
    fs.write_file = AsyncMock()
    fs.delete_file = AsyncMock()
    fs.exists = AsyncMock(return_value=True)
    fs.list_files = AsyncMock(return_value=["note1.md", "note2.md"])
    return fs


# ==================== Edge Case Data ====================

@pytest.fixture
def concept_missing_fields():
    """Concept with missing optional fields."""
    return {
        "id": "concept_incomplete",
        "name": "Incomplete Concept",
        # Missing description, tags, relationships, etc.
        "created_at": datetime(2025, 1, 1, tzinfo=timezone.utc),
        "metadata": {"source": "neo4j"}
    }


@pytest.fixture
def concept_invalid_dates():
    """Concept with invalid date formats."""
    return {
        "id": "concept_bad_dates",
        "name": "Bad Dates Concept",
        "description": "Test concept",
        "created_at": "not-a-date",
        "updated_at": None,
        "tags": [],
        "metadata": {"source": "neo4j"}
    }


@pytest.fixture
def concept_circular_relationships():
    """Concepts forming circular references."""
    return [
        {
            "id": "concept_a",
            "name": "Concept A",
            "relationships": [{"target": "concept_b", "type": "depends_on", "weight": 0.8}]
        },
        {
            "id": "concept_b",
            "name": "Concept B",
            "relationships": [{"target": "concept_c", "type": "depends_on", "weight": 0.8}]
        },
        {
            "id": "concept_c",
            "name": "Concept C",
            "relationships": [{"target": "concept_a", "type": "depends_on", "weight": 0.8}]
        }
    ]


@pytest.fixture
def concept_special_characters():
    """Concept with special characters in name/content."""
    return {
        "id": "concept_special",
        "name": "Concept: With [Special] {Characters} & Symbols!",
        "description": "Description with `code`, **bold**, and [[wikilinks]]",
        "tags": ["tag-with-dash", "tag_with_underscore", "tag.with.dots"],
        "created_at": datetime(2025, 1, 1, tzinfo=timezone.utc),
        "metadata": {"source": "neo4j"}
    }


# ==================== Performance Test Data ====================

@pytest.fixture
def large_concept_batch():
    """Large batch of concepts for performance testing."""
    return [
        {
            "id": f"concept_{i:05d}",
            "name": f"Large Batch Concept {i}",
            "description": f"Description {i}" * 10,  # ~200 chars
            "created_at": datetime(2025, 1, 1, 12, 0, 0, tzinfo=timezone.utc),
            "tags": [f"tag{j}" for j in range(5)],
            "metadata": {"source": "neo4j", "confidence": 0.8},
            "relationships": [
                {"target": f"concept_{(i+j):05d}", "type": "precedes", "weight": 0.7}
                for j in range(1, 4) if i + j < 1000
            ]
        }
        for i in range(1000)
    ]


@pytest.fixture
def concept_with_many_relationships():
    """Concept with many relationships for performance testing."""
    return {
        "id": "concept_hub",
        "name": "Hub Concept",
        "description": "Central hub with many connections",
        "created_at": datetime(2025, 1, 1, tzinfo=timezone.utc),
        "tags": ["hub"],
        "metadata": {"source": "neo4j"},
        "relationships": [
            {"target": f"concept_{i:03d}", "type": "kind_of", "weight": 0.5 + i/200}
            for i in range(100)
        ]
    }
