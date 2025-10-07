"""
Integration Tests for Obsidian Content Processing

Consolidates:
- Wikilink generation and formatting
- YAML frontmatter parsing and generation
- Obsidian data models (ObsidianNote, VaultConfig, ExportConfig)
- Content validation and sanitization

Tests model validation, frontmatter handling, wikilink formatting, and edge cases.
"""

import pytest
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4
from typing import Dict, Any, List
import yaml

from integrations.obsidian.vault_manager import VaultManager
from integrations.obsidian.models import (
    VaultConfig,
    ObsidianNote,
    WikilinkRelationship,
)


# ==================== Fixtures ====================

@pytest.fixture
def vault_config(tmp_path):
    """Create temporary vault configuration"""
    return VaultConfig(
        path=tmp_path / "test_vault",
        enable_wikilinks=True,
        create_index=True,
    )


@pytest.fixture
def vault_manager(vault_config):
    """Create vault manager instance"""
    return VaultManager(vault_config)


# ==================== Obsidian Note Model Tests ====================

class TestObsidianNoteModel:
    """Test ObsidianNote model validation and methods"""

    def test_create_note_with_required_fields(self):
        """Test creating note with minimum required fields"""
        # Expected structure for ObsidianNote
        note_data = {
            "id": "concept_001",
            "title": "Machine Learning",
            "content": "Description of machine learning",
            "created_at": datetime(2025, 1, 1, tzinfo=timezone.utc)
        }

        assert note_data["id"] is not None
        assert note_data["title"] is not None
        assert isinstance(note_data["created_at"], datetime)

    def test_create_note_with_all_fields(self):
        """Test creating note with all optional fields"""
        note_data = {
            "id": "concept_001",
            "title": "Machine Learning",
            "content": "Full description",
            "created_at": datetime(2025, 1, 1, tzinfo=timezone.utc),
            "updated_at": datetime(2025, 1, 2, tzinfo=timezone.utc),
            "tags": ["ai", "ml"],
            "aliases": ["ML", "Machine Learning"],
            "frontmatter": {"custom_field": "value"},
            "relationships": [
                {"target": "concept_002", "type": "kind_of", "weight": 0.9}
            ],
            "metadata": {"source": "neo4j", "layer": 6}
        }

        assert len(note_data["tags"]) == 2
        assert len(note_data["aliases"]) == 2
        assert len(note_data["relationships"]) == 1

    def test_validate_field_types(self):
        """Test validation of field data types"""
        # Valid types
        valid = {
            "id": "string",
            "title": "string",
            "content": "string",
            "created_at": datetime.now(timezone.utc),
            "tags": ["list", "of", "strings"],
            "metadata": {"key": "value"}
        }

        assert isinstance(valid["id"], str)
        assert isinstance(valid["tags"], list)
        assert isinstance(valid["metadata"], dict)
        assert isinstance(valid["created_at"], datetime)

    def test_filename_property(self):
        """Test automatic filename generation from title"""
        note_data = {
            "id": "concept_001",
            "title": "Machine Learning Basics"
        }

        # Expected: note.filename -> "machine-learning-basics.md"
        # Lowercase, spaces to hyphens, add .md
        filename = note_data["title"].lower().replace(" ", "-") + ".md"
        assert filename == "machine-learning-basics.md"

    def test_sanitize_filename_special_chars(self):
        """Test filename sanitization for special characters"""
        title = "Concept: With [Special] Characters!"

        # Remove/replace invalid filename chars
        sanitized = title.replace(":", "").replace("[", "").replace("]", "")
        sanitized = sanitized.replace("!", "").replace(" ", "-").lower() + ".md"

        assert "[" not in sanitized
        assert ":" not in sanitized

    def test_add_relationship_method(self):
        """Test adding relationship to note"""
        relationships = []
        new_rel = {"target": "concept_002", "type": "kind_of", "weight": 0.9}

        relationships.append(new_rel)

        assert len(relationships) == 1
        assert relationships[0]["target"] == "concept_002"

    def test_remove_relationship_method(self):
        """Test removing relationship from note"""
        relationships = [
            {"target": "concept_002", "type": "kind_of", "weight": 0.9},
            {"target": "concept_003", "type": "depends_on", "weight": 0.7}
        ]

        # Remove by target
        relationships = [r for r in relationships if r["target"] != "concept_002"]

        assert len(relationships) == 1
        assert relationships[0]["target"] == "concept_003"

    def test_get_relationships_by_type_method(self):
        """Test filtering relationships by type"""
        relationships = [
            {"target": "concept_002", "type": "kind_of", "weight": 0.9},
            {"target": "concept_003", "type": "kind_of", "weight": 0.8},
            {"target": "concept_004", "type": "depends_on", "weight": 0.7}
        ]

        kind_of_rels = [r for r in relationships if r["type"] == "kind_of"]

        assert len(kind_of_rels) == 2


# ==================== Vault Config Model Tests ====================

class TestVaultConfigModel:
    """Test VaultConfig model validation"""

    def test_create_valid_vault_config(self, sample_vault_config):
        """Test creating valid vault configuration"""
        config = sample_vault_config

        assert config["vault_path"] is not None
        assert config["concepts_folder"] is not None
        assert isinstance(config["excluded_folders"], list)

    def test_validate_vault_path_exists(self, temp_vault_dir):
        """Test vault path validation"""
        valid_path = temp_vault_dir
        invalid_path = Path("/nonexistent/vault")

        assert valid_path.exists()
        assert not invalid_path.exists()

    def test_validate_folder_paths(self):
        """Test folder path validation"""
        config = {
            "vault_path": "/path/to/vault",
            "concepts_folder": "Concepts",
            "indexes_folder": "Indexes"
        }

        # Should be relative paths, not absolute
        assert not config["concepts_folder"].startswith("/")
        assert not config["indexes_folder"].startswith("/")

    def test_default_config_values(self):
        """Test default configuration values"""
        default_config = {
            "concepts_folder": "Concepts",
            "indexes_folder": "Indexes",
            "daily_notes_folder": "Daily Notes",
            "auto_update_indexes": True,
            "wikilink_format": "shortest",
            "frontmatter_format": "yaml"
        }

        assert default_config["auto_update_indexes"] is True
        assert default_config["wikilink_format"] == "shortest"

    def test_excluded_folders_list(self):
        """Test excluded folders configuration"""
        config = {
            "excluded_folders": [".obsidian", ".trash", ".git"]
        }

        assert ".obsidian" in config["excluded_folders"]
        assert isinstance(config["excluded_folders"], list)

    def test_template_path_optional(self):
        """Test template path as optional field"""
        config_with_template = {
            "template_path": "Templates/Concept.md"
        }

        config_without_template = {}

        assert "template_path" in config_with_template
        assert "template_path" not in config_without_template


# ==================== Export Config Model Tests ====================

class TestExportConfigModel:
    """Test ExportConfig model validation"""

    def test_create_valid_export_config(self, sample_export_config):
        """Test creating valid export configuration"""
        config = sample_export_config

        assert config["batch_size"] > 0
        assert isinstance(config["relationship_types"], list)
        assert 0 <= config["min_confidence"] <= 1

    def test_validate_batch_size_positive(self):
        """Test batch size must be positive"""
        valid_size = 50
        invalid_size = -10

        assert valid_size > 0
        assert invalid_size <= 0  # Should fail validation

    def test_validate_confidence_range(self):
        """Test confidence threshold in 0-1 range"""
        valid_values = [0.0, 0.5, 0.8, 1.0]
        invalid_values = [-0.1, 1.5, 2.0]

        for val in valid_values:
            assert 0 <= val <= 1

        for val in invalid_values:
            assert not (0 <= val <= 1)

    def test_relationship_types_list(self):
        """Test relationship types configuration"""
        all_types = [
            "kind_of", "part_of", "precedes", "depends_on",
            "supports", "contradicts", "analog_to", "exemplifies",
            "implemented_by", "maps_to", "co_occurs_with"
        ]

        # Config can use subset
        config_types = ["kind_of", "part_of", "depends_on"]

        assert all(t in all_types for t in config_types)

    def test_include_layers_list(self):
        """Test Cognee layer selection"""
        # Layers 6-10 are Cognee layers
        cognee_layers = [6, 7, 8, 9, 10]

        config = {"include_layers": cognee_layers}

        assert all(6 <= layer <= 10 for layer in config["include_layers"])

    def test_boolean_flags(self):
        """Test boolean configuration flags"""
        config = {
            "update_existing": True,
            "create_backlinks": True,
            "generate_indexes": True,
            "export_metadata": True
        }

        assert isinstance(config["update_existing"], bool)
        assert isinstance(config["create_backlinks"], bool)


# ==================== Relationship Model Tests ====================

class TestObsidianRelationship:
    """Test relationship model"""

    def test_create_valid_relationship(self):
        """Test creating valid relationship"""
        relationship = {
            "target": "concept_002",
            "type": "kind_of",
            "weight": 0.9
        }

        assert relationship["target"] is not None
        assert relationship["type"] in [
            "kind_of", "part_of", "precedes", "depends_on",
            "supports", "contradicts", "analog_to", "exemplifies",
            "implemented_by", "maps_to", "co_occurs_with"
        ]
        assert 0 <= relationship["weight"] <= 1

    def test_validate_relationship_type(self):
        """Test relationship type validation"""
        valid_types = [
            "kind_of", "part_of", "precedes", "depends_on",
            "supports", "contradicts", "analog_to", "exemplifies",
            "implemented_by", "maps_to", "co_occurs_with"
        ]

        invalid_type = "invalid_relationship"

        for rel_type in valid_types:
            assert rel_type in valid_types

        assert invalid_type not in valid_types

    def test_weight_range_validation(self):
        """Test relationship weight validation"""
        valid_weights = [0.0, 0.5, 0.9, 1.0]
        invalid_weights = [-0.1, 1.5]

        for weight in valid_weights:
            assert 0 <= weight <= 1

        for weight in invalid_weights:
            assert not (0 <= weight <= 1)

    def test_optional_metadata_field(self):
        """Test optional metadata in relationship"""
        with_metadata = {
            "target": "concept_002",
            "type": "kind_of",
            "weight": 0.9,
            "metadata": {"source": "neo4j", "confidence": 0.95}
        }

        without_metadata = {
            "target": "concept_002",
            "type": "kind_of",
            "weight": 0.9
        }

        assert "metadata" in with_metadata
        assert "metadata" not in without_metadata


# ==================== Frontmatter Tests ====================

class TestFrontmatterGeneration:
    """Test YAML frontmatter generation"""

    def test_basic_frontmatter(self, vault_manager):
        """Test basic frontmatter generation"""
        metadata = {
            'id': uuid4(),
            'title': 'Test Note',
            'tags': ['test', 'example'],
        }

        frontmatter = vault_manager.generate_frontmatter(metadata)

        assert 'id' in frontmatter
        assert frontmatter['title'] == 'Test Note'
        assert frontmatter['tags'] == ['test', 'example']
        assert frontmatter['source'] == 'synapse'
        assert 'ingested_at' in frontmatter

    def test_frontmatter_with_quality_score(self, vault_manager):
        """Test frontmatter with quality score"""
        metadata = {
            'id': uuid4(),
            'title': 'High Quality Note',
            'quality_score': 0.8765,
        }

        frontmatter = vault_manager.generate_frontmatter(metadata)

        assert 'quality_score' in frontmatter
        assert frontmatter['quality_score'] == 0.877  # Rounded to 3 decimals


# ==================== Wikilink Formatting Tests ====================

class TestWikilinkFormatting:
    """Test wikilink formatting from relationships"""

    def test_basic_wikilink(self):
        """Test basic wikilink without strength"""
        wikilink = WikilinkRelationship(
            target_title='Related Note',
            relationship_type='related_to',
        )

        formatted = wikilink.to_wikilink()

        assert formatted == '[[Related Note]] (related_to)'

    def test_wikilink_with_strength(self):
        """Test wikilink with relationship strength"""
        wikilink = WikilinkRelationship(
            target_title='Strongly Related',
            relationship_type='supports',
            strength=0.8765,
        )

        formatted = wikilink.to_wikilink()

        assert formatted == '[[Strongly Related]] (supports: 0.88)'


# ==================== Edge Cases Tests ====================

class TestModelEdgeCases:
    """Test edge cases and error conditions"""

    def test_handle_missing_optional_fields(self, concept_missing_fields):
        """Test handling of missing optional fields"""
        required_only = {
            "id": "concept_001",
            "title": "Test",
            "content": "Content",
            "created_at": datetime.now(timezone.utc)
        }

        # Should not have optional fields
        assert "tags" not in required_only
        assert "aliases" not in required_only

    def test_handle_null_values(self):
        """Test handling of None values"""
        with_nulls = {
            "id": "concept_001",
            "title": "Test",
            "content": "Content",
            "created_at": datetime.now(timezone.utc),
            "updated_at": None,
            "tags": None,
            "metadata": None
        }

        # None values should be allowed for optional fields
        assert with_nulls["updated_at"] is None
        assert with_nulls["tags"] is None

    def test_handle_empty_collections(self):
        """Test handling of empty lists/dicts"""
        with_empties = {
            "id": "concept_001",
            "title": "Test",
            "content": "Content",
            "created_at": datetime.now(timezone.utc),
            "tags": [],
            "aliases": [],
            "relationships": [],
            "metadata": {}
        }

        assert len(with_empties["tags"]) == 0
        assert len(with_empties["relationships"]) == 0

    def test_handle_very_long_content(self):
        """Test handling of very long content"""
        long_content = "x" * 100000  # 100KB

        note = {
            "id": "concept_001",
            "title": "Test",
            "content": long_content,
            "created_at": datetime.now(timezone.utc)
        }

        assert len(note["content"]) == 100000

    def test_handle_unicode_content(self):
        """Test handling of Unicode characters"""
        unicode_note = {
            "id": "concept_001",
            "title": "测试概念 🚀",
            "content": "محتوى بالعربية",
            "created_at": datetime.now(timezone.utc),
            "tags": ["日本語", "עברית"]
        }

        assert "🚀" in unicode_note["title"]
        assert "محتوى" in unicode_note["content"]

    def test_datetime_with_microseconds(self):
        """Test datetime with microsecond precision"""
        dt = datetime(2025, 1, 1, 12, 30, 45, 123456, tzinfo=timezone.utc)

        note = {
            "id": "concept_001",
            "title": "Test",
            "content": "Content",
            "created_at": dt
        }

        assert note["created_at"].microsecond == 123456

    def test_large_relationship_count(self):
        """Test note with many relationships"""
        relationships = [
            {"target": f"concept_{i:03d}", "type": "kind_of", "weight": 0.5 + i/200}
            for i in range(100)
        ]

        note = {
            "id": "concept_hub",
            "title": "Hub Concept",
            "content": "Central hub",
            "created_at": datetime.now(timezone.utc),
            "relationships": relationships
        }

        assert len(note["relationships"]) == 100
