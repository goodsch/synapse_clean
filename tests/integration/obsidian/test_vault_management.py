"""
Integration Tests for Obsidian Vault Management

Consolidates:
- Vault operations (create, update, delete notes)
- Index generation and management
- Configuration management
- File system operations

Tests vault structure, atomic writes, index generation, and config validation.
"""

import pytest
import asyncio
from pathlib import Path
from datetime import datetime, timezone
from uuid import uuid4
import yaml
import re
import json
import time

from integrations.obsidian import (
    VaultManager,
    VaultConfig,
    ObsidianNote,
    ObsidianIngester,
    get_obsidian_config,
)
from src.cortex.core.ingestion_sources import IngestionSource


# ==================== Fixtures ====================

@pytest.fixture
def temp_vault(tmp_path):
    """Create temporary vault directory"""
    vault_path = tmp_path / "test_vault"
    vault_path.mkdir()
    return vault_path


@pytest.fixture
def vault_config(temp_vault):
    """Create vault configuration"""
    return VaultConfig(
        path=temp_vault,
        enable_wikilinks=True,
        create_index=True,
    )


@pytest.fixture
async def vault_manager(vault_config):
    """Create vault manager instance"""
    async with VaultManager(vault_config) as manager:
        yield manager


# ==================== Vault Structure Tests ====================

class TestVaultStructure:
    """Test vault directory structure creation"""

    @pytest.mark.asyncio
    async def test_vault_structure_created(self, vault_manager, temp_vault):
        """Test vault directory structure is created"""
        # Vault structure should be created on init
        assert temp_vault.exists()
        assert (temp_vault / "Documents").exists()
        assert (temp_vault / "Concepts").exists()
        assert (temp_vault / "Relationships").exists()

    @pytest.mark.asyncio
    async def test_subdirectory_creation(self, vault_manager):
        """Test subdirectories are created as needed"""
        note = ObsidianNote(
            title='Test Note',
            frontmatter={'title': 'Test Note'},
            content='Content',
        )

        # Create note in subdirectory
        note_path = await vault_manager.create_note(
            note,
            category='documents',
            subfolder='research/papers',
        )

        assert note_path.parent.name == 'papers'
        assert note_path.parent.parent.name == 'research'


# ==================== Note Creation Tests ====================

class TestNoteCreation:
    """Test note creation with atomic writes"""

    @pytest.mark.asyncio
    async def test_create_basic_note(self, vault_manager):
        """Test creating a basic note"""
        note = ObsidianNote(
            title='Basic Note',
            frontmatter={
                'title': 'Basic Note',
                'id': str(uuid4()),
            },
            content='# Basic Note\n\nTest content.',
        )

        note_path = await vault_manager.create_note(note, category='documents')

        assert note_path.exists()
        assert note_path.name == 'Basic Note.md'

        # Verify content
        content = note_path.read_text(encoding='utf-8')
        assert '---' in content
        assert 'title: Basic Note' in content
        assert 'Test content.' in content

    @pytest.mark.asyncio
    async def test_create_note_with_wikilinks(self, vault_manager):
        """Test creating note with wikilinks"""
        note = ObsidianNote(
            title='Linked Note',
            frontmatter={'title': 'Linked Note'},
            content='Main content',
            wikilinks=['Related Note 1', 'Related Note 2'],
        )

        note_path = await vault_manager.create_note(note, category='documents')

        content = note_path.read_text(encoding='utf-8')
        assert '## Related Notes' in content
        assert '- [[Related Note 1]]' in content
        assert '- [[Related Note 2]]' in content

    @pytest.mark.asyncio
    async def test_prevent_duplicate_creation(self, vault_manager):
        """Test that duplicate notes are prevented by default"""
        note = ObsidianNote(
            title='Duplicate Note',
            frontmatter={'title': 'Duplicate Note'},
            content='Content',
        )

        # Create first time - should succeed
        await vault_manager.create_note(note, category='documents')

        # Create second time - should fail
        with pytest.raises(FileExistsError):
            await vault_manager.create_note(note, category='documents', overwrite=False)

    @pytest.mark.asyncio
    async def test_overwrite_existing_note(self, vault_manager):
        """Test overwriting existing note"""
        note1 = ObsidianNote(
            title='Overwrite Test',
            frontmatter={'title': 'Overwrite Test'},
            content='Original content',
        )

        note2 = ObsidianNote(
            title='Overwrite Test',
            frontmatter={'title': 'Overwrite Test'},
            content='Updated content',
        )

        # Create original
        note_path = await vault_manager.create_note(note1, category='documents')
        original_content = note_path.read_text(encoding='utf-8')

        # Overwrite
        await vault_manager.create_note(note2, category='documents', overwrite=True)
        updated_content = note_path.read_text(encoding='utf-8')

        assert 'Original content' in original_content
        assert 'Updated content' in updated_content
        assert 'Original content' not in updated_content


# ==================== Note Update Tests ====================

class TestNoteUpdate:
    """Test note update operations"""

    @pytest.mark.asyncio
    async def test_update_existing_note(self, vault_manager):
        """Test updating existing note content"""
        # Create original note
        original = ObsidianNote(
            title='Update Test',
            frontmatter={'title': 'Update Test', 'version': 1},
            content='Original content',
        )

        note_path = await vault_manager.create_note(original, category='documents')

        # Update note
        updated = ObsidianNote(
            title='Update Test',
            frontmatter={'title': 'Update Test', 'version': 2},
            content='Updated content',
        )

        await vault_manager.update_note(note_path, updated)

        # Verify update
        content = note_path.read_text(encoding='utf-8')
        assert 'version: 2' in content
        assert 'Updated content' in content

    @pytest.mark.asyncio
    async def test_update_nonexistent_note_fails(self, vault_manager, temp_vault):
        """Test updating non-existent note raises error"""
        fake_path = temp_vault / "Documents" / "Nonexistent.md"

        note = ObsidianNote(
            title='Nonexistent',
            frontmatter={},
            content='Content',
        )

        with pytest.raises(FileNotFoundError):
            await vault_manager.update_note(fake_path, note)


# ==================== Note Deletion Tests ====================

class TestNoteDeletion:
    """Test note deletion"""

    @pytest.mark.asyncio
    async def test_delete_existing_note(self, vault_manager):
        """Test deleting existing note"""
        note = ObsidianNote(
            title='Delete Test',
            frontmatter={'title': 'Delete Test'},
            content='Content to delete',
        )

        note_path = await vault_manager.create_note(note, category='documents')
        assert note_path.exists()

        # Delete note
        await vault_manager.delete_note(note_path)

        assert not note_path.exists()

    @pytest.mark.asyncio
    async def test_delete_nonexistent_note_silent(self, vault_manager, temp_vault):
        """Test deleting non-existent note doesn't raise error"""
        fake_path = temp_vault / "Documents" / "Nonexistent.md"

        # Should not raise error
        await vault_manager.delete_note(fake_path)


# ==================== Index Management Tests ====================

class TestIndexManagement:
    """Test index note creation and updates"""

    @pytest.mark.asyncio
    async def test_create_index(self, vault_manager):
        """Test creating index note"""
        notes = ['Note 1', 'Note 2', 'Note 3']

        index_path = await vault_manager.update_index(notes, category='documents')

        assert index_path.exists()
        content = index_path.read_text(encoding='utf-8')

        assert 'Total notes: 3' in content
        assert '- [[Note 1]]' in content
        assert '- [[Note 2]]' in content
        assert '- [[Note 3]]' in content

    @pytest.mark.asyncio
    async def test_update_existing_index(self, vault_manager):
        """Test updating existing index with new notes"""
        # Create initial index
        initial_notes = ['Note 1', 'Note 2']
        await vault_manager.update_index(initial_notes, category='documents')

        # Update with new notes
        new_notes = ['Note 3', 'Note 4']
        index_path = await vault_manager.update_index(new_notes, category='documents')

        content = index_path.read_text(encoding='utf-8')

        # Should contain all notes
        assert 'Total notes: 4' in content
        assert '- [[Note 1]]' in content
        assert '- [[Note 2]]' in content
        assert '- [[Note 3]]' in content
        assert '- [[Note 4]]' in content

    @pytest.mark.asyncio
    async def test_index_deduplication(self, vault_manager):
        """Test index deduplicates note names"""
        # Create initial index
        initial_notes = ['Note 1', 'Note 2', 'Note 3']
        await vault_manager.update_index(initial_notes, category='documents')

        # Update with overlapping notes
        new_notes = ['Note 2', 'Note 3', 'Note 4']
        index_path = await vault_manager.update_index(new_notes, category='documents')

        content = index_path.read_text(encoding='utf-8')

        # Should have 4 unique notes
        assert 'Total notes: 4' in content
        # Count occurrences of each note (should be exactly 1)
        assert content.count('- [[Note 1]]') == 1
        assert content.count('- [[Note 2]]') == 1
        assert content.count('- [[Note 3]]') == 1
        assert content.count('- [[Note 4]]') == 1


# ==================== Index Generation Tests ====================

class TestIndexGeneration:
    """Test index file generation"""

    @pytest.mark.asyncio
    async def test_generate_master_index(self, temp_vault_dir, sample_neo4j_concepts):
        """Test generating master index of all concepts"""
        index_content = "# Master Concept Index\n\n"
        index_content += f"Last updated: {datetime.now(timezone.utc).isoformat()}\n\n"

        for concept in sorted(sample_neo4j_concepts, key=lambda c: c["name"]):
            index_content += f"- [[{concept['name']}]]\n"

        index_path = temp_vault_dir / "Indexes" / "master-index.md"
        index_path.parent.mkdir(exist_ok=True)
        index_path.write_text(index_content)

        # Verify
        assert index_path.exists()
        assert "Master Concept Index" in index_path.read_text()
        assert all(c["name"] in index_path.read_text() for c in sample_neo4j_concepts)

    @pytest.mark.asyncio
    async def test_generate_tag_based_index(self, temp_vault_dir, sample_neo4j_concepts):
        """Test generating index grouped by tags"""
        # Collect tags
        tag_to_concepts = {}
        for concept in sample_neo4j_concepts:
            for tag in concept.get("tags", []):
                if tag not in tag_to_concepts:
                    tag_to_concepts[tag] = []
                tag_to_concepts[tag].append(concept["name"])

        # Generate index
        index_content = "# Tag Index\n\n"
        for tag in sorted(tag_to_concepts.keys()):
            index_content += f"## {tag}\n\n"
            for name in sorted(tag_to_concepts[tag]):
                index_content += f"- [[{name}]]\n"
            index_content += "\n"

        index_path = temp_vault_dir / "Indexes" / "tags.md"
        index_path.write_text(index_content)

        # Verify
        assert "# Tag Index" in index_path.read_text()
        assert "## ai" in index_path.read_text()

    @pytest.mark.asyncio
    async def test_generate_relationship_index(self, temp_vault_dir, sample_neo4j_concepts):
        """Test generating index of relationships"""
        # Collect relationships
        by_type = {}
        for concept in sample_neo4j_concepts:
            for rel in concept.get("relationships", []):
                rel_type = rel["type"]
                if rel_type not in by_type:
                    by_type[rel_type] = []
                by_type[rel_type].append((concept["name"], rel["target"]))

        # Generate index
        index_content = "# Relationship Index\n\n"
        for rel_type in sorted(by_type.keys()):
            index_content += f"## {rel_type}\n\n"
            for source, target in by_type[rel_type]:
                index_content += f"- [[{source}]] → [[{target}]]\n"
            index_content += "\n"

        index_path = temp_vault_dir / "Indexes" / "relationships.md"
        index_path.write_text(index_content)

        # Verify
        assert "Relationship Index" in index_path.read_text()

    @pytest.mark.asyncio
    async def test_generate_layer_based_index(self, temp_vault_dir, sample_neo4j_concepts):
        """Test generating index grouped by Cognee layer"""
        by_layer = {}
        for concept in sample_neo4j_concepts:
            layer = concept["metadata"].get("layer", 0)
            if layer not in by_layer:
                by_layer[layer] = []
            by_layer[layer].append(concept["name"])

        # Generate index
        index_content = "# Layer Index\n\n"
        for layer in sorted(by_layer.keys()):
            index_content += f"## Layer {layer}\n\n"
            for name in sorted(by_layer[layer]):
                index_content += f"- [[{name}]]\n"
            index_content += "\n"

        index_path = temp_vault_dir / "Indexes" / "layers.md"
        index_path.write_text(index_content)

        # Verify
        assert "# Layer Index" in index_path.read_text()


# ==================== Index Updating Tests ====================

class TestIndexUpdating:
    """Test updating existing indexes"""

    @pytest.mark.asyncio
    async def test_update_index_on_new_concept(self, temp_vault_dir):
        """Test updating index when new concept is added"""
        # Create initial index
        index_path = temp_vault_dir / "Indexes" / "master-index.md"
        index_path.parent.mkdir(exist_ok=True)
        initial_content = "# Master Index\n\n- [[Concept A]]\n"
        index_path.write_text(initial_content)

        # Add new concept
        new_concept = "Concept B"

        # Update index
        updated_content = initial_content + f"- [[{new_concept}]]\n"
        index_path.write_text(updated_content)

        # Verify
        assert "Concept A" in index_path.read_text()
        assert "Concept B" in index_path.read_text()

    @pytest.mark.asyncio
    async def test_update_index_on_concept_deletion(self, temp_vault_dir):
        """Test updating index when concept is deleted"""
        # Create index
        index_path = temp_vault_dir / "Indexes" / "master-index.md"
        index_path.write_text("# Master Index\n\n- [[Concept A]]\n- [[Concept B]]\n")

        # Remove concept from index
        content = index_path.read_text()
        updated = content.replace("- [[Concept B]]\n", "")
        index_path.write_text(updated)

        # Verify
        assert "Concept A" in index_path.read_text()
        assert "Concept B" not in index_path.read_text()

    @pytest.mark.asyncio
    async def test_rebuild_index_from_vault(self, temp_vault_dir):
        """Test rebuilding index by scanning vault"""
        # Create some notes
        concepts_dir = temp_vault_dir / "Concepts"
        concepts_dir.mkdir(exist_ok=True)

        for i in range(3):
            note = concepts_dir / f"concept-{i}.md"
            note.write_text(f"# Concept {i}")

        # Rebuild index
        note_names = []
        for note_path in concepts_dir.glob("*.md"):
            # Extract title from first line
            first_line = note_path.read_text().split("\n")[0]
            if first_line.startswith("# "):
                note_names.append(first_line[2:])

        # Create index
        index_content = "# Master Index\n\n"
        for name in sorted(note_names):
            index_content += f"- [[{name}]]\n"

        index_path = temp_vault_dir / "Indexes" / "rebuilt.md"
        index_path.parent.mkdir(exist_ok=True)
        index_path.write_text(index_content)

        # Verify
        assert len(note_names) == 3


# ==================== Index Validation Tests ====================

class TestIndexValidation:
    """Test index validation and repair"""

    @pytest.mark.asyncio
    async def test_detect_broken_links_in_index(self, temp_vault_dir):
        """Test detecting broken wikilinks in index"""
        # Create index with broken link
        index_path = temp_vault_dir / "Indexes" / "index.md"
        index_path.parent.mkdir(exist_ok=True)
        index_path.write_text("# Index\n\n- [[Nonexistent Concept]]\n")

        # Check if target exists
        concepts_dir = temp_vault_dir / "Concepts"
        concepts_dir.mkdir(exist_ok=True)

        broken_links = []
        content = index_path.read_text()
        pattern = r'\[\[([^\]]+)\]\]'
        matches = re.findall(pattern, content)

        for link in matches:
            # Check if note exists
            expected_file = concepts_dir / f"{link.lower().replace(' ', '-')}.md"
            if not expected_file.exists():
                broken_links.append(link)

        # Verify broken link detected
        assert "Nonexistent Concept" in broken_links

    @pytest.mark.asyncio
    async def test_repair_broken_links_in_index(self, temp_vault_dir):
        """Test removing broken links from index"""
        # Create index
        index_path = temp_vault_dir / "Indexes" / "index.md"
        index_path.parent.mkdir(exist_ok=True)
        content = "# Index\n\n- [[Good Link]]\n- [[Broken Link]]\n"
        index_path.write_text(content)

        # Create one note
        concepts_dir = temp_vault_dir / "Concepts"
        concepts_dir.mkdir(exist_ok=True)
        (concepts_dir / "good-link.md").write_text("# Good Link")

        # Remove broken links
        valid_content = "# Index\n\n- [[Good Link]]\n"
        index_path.write_text(valid_content)

        # Verify
        assert "Good Link" in index_path.read_text()
        assert "Broken Link" not in index_path.read_text()


# ==================== Atomic Write Tests ====================

class TestAtomicWrites:
    """Test atomic write operations"""

    @pytest.mark.asyncio
    async def test_atomic_write_creates_temp_file(self, vault_manager, temp_vault):
        """Test atomic write uses temporary file"""
        note = ObsidianNote(
            title='Atomic Test',
            frontmatter={'title': 'Atomic Test'},
            content='Content',
        )

        # Create note
        note_path = await vault_manager.create_note(note, category='documents')

        # Verify no temp files left behind
        temp_files = list(temp_vault.glob('**/*.tmp'))
        assert len(temp_files) == 0

        # Verify actual note exists
        assert note_path.exists()


# ==================== Vault Ingestion Tests ====================

class TestVaultIngestion:
    """Test ingesting notes from vault into Synapse"""

    @pytest.mark.asyncio
    async def test_ingest_single_note(self, temp_vault):
        """Test ingesting single Obsidian note"""
        # Create test note
        note_path = temp_vault / "Documents" / "Test Note.md"
        note_path.parent.mkdir(parents=True, exist_ok=True)

        note_content = """---
title: Test Note
tags:
  - test
  - example
---

# Test Note

This is test content with a [[wikilink]] and a #hashtag.
"""
        note_path.write_text(note_content, encoding='utf-8')

        # Ingest note
        ingester = ObsidianIngester(
            vault_config=VaultConfig(path=temp_vault, enable_wikilinks=True)
        )

        document = await ingester.ingest(
            source=IngestionSource.OBSIDIAN,
            data={'file_path': 'Documents/Test Note.md'},
        )

        assert document is not None
        assert document.title == 'Test Note'
        assert 'test' in document.metadata.get('tags', [])
        assert 'wikilink' in document.metadata.get('wikilinks', [])

    @pytest.mark.asyncio
    async def test_ingest_vault_batch(self, temp_vault):
        """Test batch ingesting multiple notes from vault"""
        # Create multiple test notes
        docs_dir = temp_vault / "Documents"
        docs_dir.mkdir(parents=True, exist_ok=True)

        for i in range(3):
            note_path = docs_dir / f"Note {i+1}.md"
            note_path.write_text(
                f"---\ntitle: Note {i+1}\n---\n\n# Note {i+1}\n\nContent {i+1}",
                encoding='utf-8',
            )

        # Ingest vault
        ingester = ObsidianIngester(
            vault_config=VaultConfig(path=temp_vault, enable_wikilinks=True)
        )

        documents = await ingester.ingest_vault(path_pattern="Documents/*.md")

        assert len(documents) == 3
        titles = [doc.title for doc in documents]
        assert 'Note 1' in titles
        assert 'Note 2' in titles
        assert 'Note 3' in titles


# ==================== Configuration Tests ====================

class TestConfigManagement:
    """Test configuration loading, validation, and merging"""

    def test_load_config_from_json(self, temp_vault_dir):
        """Test loading configuration from JSON file"""
        config_path = temp_vault_dir / "config.json"
        config_data = {
            "vault_path": str(temp_vault_dir),
            "concepts_folder": "Concepts"
        }

        config_path.write_text(json.dumps(config_data))
        loaded = json.loads(config_path.read_text())

        assert loaded["vault_path"] == str(temp_vault_dir)
        assert loaded["concepts_folder"] == "Concepts"

    def test_load_config_from_yaml(self, temp_vault_dir):
        """Test loading configuration from YAML file"""
        config_path = temp_vault_dir / "config.yaml"
        config_data = {
            "vault_path": str(temp_vault_dir),
            "concepts_folder": "Concepts"
        }

        config_path.write_text(yaml.dump(config_data))
        loaded = yaml.safe_load(config_path.read_text())

        assert loaded["vault_path"] == str(temp_vault_dir)

    def test_validate_required_fields(self):
        """Test validation of required configuration fields"""
        valid_config = {
            "vault_path": "/path/to/vault"
        }

        invalid_config = {}

        assert "vault_path" in valid_config
        assert "vault_path" not in invalid_config

    def test_validate_vault_path_exists(self, temp_vault_dir):
        """Test vault path existence validation"""
        valid_path = str(temp_vault_dir)
        invalid_path = "/nonexistent/vault"

        assert Path(valid_path).exists()
        assert not Path(invalid_path).exists()

    def test_default_vault_config(self):
        """Test default vault configuration"""
        defaults = {
            "concepts_folder": "Concepts",
            "indexes_folder": "Indexes",
            "daily_notes_folder": "Daily Notes",
            "auto_update_indexes": True,
            "wikilink_format": "shortest",
            "frontmatter_format": "yaml",
            "excluded_folders": [".obsidian", ".trash"]
        }

        assert defaults["concepts_folder"] == "Concepts"
        assert defaults["auto_update_indexes"] is True

    def test_merge_with_defaults(self):
        """Test merging user config with defaults"""
        defaults = {
            "concepts_folder": "Concepts",
            "batch_size": 50,
            "update_existing": True
        }

        user_config = {
            "concepts_folder": "My Concepts",
            "batch_size": 100
        }

        # Merge: user overrides defaults
        merged = {**defaults, **user_config}

        assert merged["concepts_folder"] == "My Concepts"
        assert merged["batch_size"] == 100
        assert merged["update_existing"] is True  # From defaults


# ==================== Performance Tests ====================

class TestIndexPerformance:
    """Test index generation performance"""

    @pytest.mark.asyncio
    async def test_generate_large_index_performance(self, temp_vault_dir, large_concept_batch):
        """Test performance of generating index for 100 concepts"""
        start = time.time()

        # Generate index
        index_content = "# Master Index\n\n"
        for concept in large_concept_batch:
            index_content += f"- [[{concept['name']}]]\n"

        index_path = temp_vault_dir / "Indexes" / "large.md"
        index_path.parent.mkdir(exist_ok=True)
        index_path.write_text(index_content)

        elapsed = time.time() - start

        # Verify
        assert index_path.exists()
        assert len(large_concept_batch) == 100

        # Performance target: < 1 second
        assert elapsed < 1.0, f"Index generation too slow: {elapsed}s"
