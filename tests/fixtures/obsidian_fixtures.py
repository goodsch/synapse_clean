"""
Obsidian Test Fixtures

Provides fixtures for Obsidian integration testing:
- Temporary vault creation
- Sample notes and concepts
- Frontmatter parsing
- Concept export testing
"""

import pytest
import tempfile
import shutil
from pathlib import Path
from datetime import datetime
from typing import Dict, Any, List
from uuid import uuid4


# ==================== Vault Fixtures ====================

@pytest.fixture
def temp_vault_dir():
    """Create temporary Obsidian vault directory with standard structure."""
    vault_dir = tempfile.mkdtemp(prefix="obsidian_test_vault_")
    vault_path = Path(vault_dir)

    # Create standard Obsidian structure
    (vault_path / ".obsidian").mkdir()
    (vault_path / "Concepts").mkdir()
    (vault_path / "Indexes").mkdir()
    (vault_path / "Daily Notes").mkdir()

    # Create .obsidian config
    config_file = vault_path / ".obsidian" / "app.json"
    config_file.write_text('{"vimMode": false}')

    yield vault_path

    # Cleanup
    shutil.rmtree(vault_dir, ignore_errors=True)


@pytest.fixture
def vault_config():
    """Standard Obsidian vault configuration."""
    return {
        "vault_path": "/test/vault",
        "concepts_folder": "Concepts",
        "indexes_folder": "Indexes",
        "daily_notes_folder": "Daily Notes",
        "templates_folder": "Templates",
        "default_template": "concept_template.md"
    }


# ==================== Sample Notes ====================

@pytest.fixture
def sample_obsidian_note():
    """Sample Obsidian note with frontmatter."""
    return {
        "filename": "test_concept.md",
        "frontmatter": {
            "id": "concept_001",
            "name": "Test Concept",
            "tags": ["test", "concept"],
            "created": datetime(2025, 1, 1, 12, 0, 0),
            "updated": datetime(2025, 1, 2, 14, 30, 0),
            "aliases": ["TestConcept", "TC"]
        },
        "content": """# Test Concept

## Description
This is a test concept for demonstration purposes.

## Related Concepts
- [[Related Concept 1]]
- [[Related Concept 2]]

## References
- Source: Test Document
- Author: Test Author
"""
    }


@pytest.fixture
def sample_concept_note():
    """Sample concept note for Neo4j export."""
    return {
        "id": "concept_001",
        "name": "Neural Networks",
        "description": "Computational models inspired by biological neural networks",
        "type": "technology",
        "tags": ["ai", "ml", "deep-learning"],
        "created_at": datetime(2025, 1, 1).isoformat(),
        "updated_at": datetime(2025, 1, 2).isoformat(),
        "relationships": [
            {
                "target": "concept_002",
                "type": "kind_of",
                "name": "Deep Learning"
            },
            {
                "target": "concept_003",
                "type": "depends_on",
                "name": "Linear Algebra"
            }
        ],
        "metadata": {
            "confidence": 0.9,
            "sources": ["textbook_ai", "research_paper_nn"]
        }
    }


@pytest.fixture
def sample_note_with_links():
    """Sample note with internal links."""
    return {
        "filename": "linked_note.md",
        "content": """# Linked Note

This note references [[Concept A]] and [[Concept B]].

It also mentions [[Another Concept|with an alias]].

## Backlinks
This concept is referenced by:
- [[Reference 1]]
- [[Reference 2]]
"""
    }


# ==================== Concept Batch Data ====================

@pytest.fixture
def sample_concept_batch():
    """Sample batch of concepts for testing."""
    concepts = []
    for i in range(5):
        concepts.append({
            "id": f"concept_{i:03d}",
            "name": f"Test Concept {i}",
            "description": f"Description for concept {i}",
            "type": "technology",
            "tags": ["test", f"category_{i % 3}"],
            "created_at": datetime.now().isoformat(),
            "relationships": []
        })
    return concepts


@pytest.fixture
def sample_index_structure():
    """Sample index structure for Obsidian."""
    return {
        "name": "Technology Index",
        "sections": [
            {
                "title": "AI & Machine Learning",
                "concepts": ["Neural Networks", "Deep Learning", "Reinforcement Learning"]
            },
            {
                "title": "Data Science",
                "concepts": ["Statistics", "Data Visualization", "Feature Engineering"]
            },
            {
                "title": "Software Engineering",
                "concepts": ["Design Patterns", "Testing", "CI/CD"]
            }
        ]
    }


# ==================== Frontmatter Data ====================

@pytest.fixture
def sample_frontmatter():
    """Sample YAML frontmatter for Obsidian notes."""
    return {
        "id": f"note_{uuid4().hex[:8]}",
        "title": "Test Note",
        "tags": ["test", "sample"],
        "aliases": ["TestNote"],
        "created": datetime.now().isoformat(),
        "updated": datetime.now().isoformat(),
        "type": "concept",
        "status": "active"
    }


@pytest.fixture
def sample_concept_frontmatter():
    """Sample frontmatter for concept notes."""
    return {
        "id": "concept_001",
        "name": "Test Concept",
        "type": "technology",
        "tags": ["ai", "ml"],
        "confidence": 0.9,
        "created": datetime.now().isoformat(),
        "updated": datetime.now().isoformat(),
        "relationships": [
            {"target": "concept_002", "type": "kind_of"}
        ]
    }


# ==================== Export Test Data ====================

@pytest.fixture
def sample_export_result():
    """Sample export result structure."""
    return {
        "exported_count": 10,
        "failed_count": 0,
        "skipped_count": 2,
        "exported_files": [
            "Concepts/neural_networks.md",
            "Concepts/deep_learning.md"
        ],
        "failed_files": [],
        "errors": []
    }


@pytest.fixture
def sample_vault_statistics():
    """Sample vault statistics."""
    return {
        "total_notes": 150,
        "total_concepts": 45,
        "total_links": 320,
        "orphaned_notes": 5,
        "most_linked": [
            {"name": "Neural Networks", "links": 25},
            {"name": "Deep Learning", "links": 20}
        ],
        "recent_updates": [
            {"name": "Test Concept", "updated": datetime.now().isoformat()}
        ]
    }


# ==================== File Content Samples ====================

@pytest.fixture
def sample_markdown_with_frontmatter():
    """Complete markdown file with frontmatter."""
    return """---
id: concept_001
name: Test Concept
tags: [test, concept]
created: 2025-01-01T12:00:00
updated: 2025-01-02T14:30:00
---

# Test Concept

## Overview
This is a comprehensive test concept.

## Details
- Property 1: Value 1
- Property 2: Value 2

## Related
- [[Related Concept 1]]
- [[Related Concept 2]]
"""


@pytest.fixture
def sample_daily_note():
    """Sample daily note structure."""
    return {
        "filename": "2025-01-04.md",
        "frontmatter": {
            "date": "2025-01-04",
            "type": "daily",
            "tags": ["journal", "daily"]
        },
        "content": """# 2025-01-04

## Tasks
- [ ] Task 1
- [x] Task 2

## Notes
Today I learned about [[Concept X]].

## References
- [[Meeting Notes - Project Y]]
"""
    }
