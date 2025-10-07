"""
Obsidian Vault Integration for Synapse

Provides bidirectional synchronization between Synapse knowledge graph and Obsidian vaults.
Exports documents and concepts as Obsidian notes with YAML frontmatter and wikilinks.
"""

from .ingester import ObsidianIngester
from .models import ObsidianNote, VaultConfig, ExportConfig
from .vault_manager import VaultManager
from .concept_exporter import ConceptExporter
from .config import get_obsidian_config, DEFAULT_VAULT_PATH

__all__ = [
    'ObsidianIngester',
    'ObsidianNote',
    'VaultConfig',
    'ExportConfig',
    'VaultManager',
    'ConceptExporter',
    'get_obsidian_config',
    'DEFAULT_VAULT_PATH',
]
