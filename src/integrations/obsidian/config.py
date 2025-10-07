"""
Obsidian Integration Configuration

Environment-based configuration for Obsidian vault integration.
"""

import os
from pathlib import Path
from typing import Optional

from .models import VaultConfig, ExportConfig


# Default vault path from environment or fallback
DEFAULT_VAULT_PATH = Path(
    os.getenv('OBSIDIAN_VAULT_PATH', '~/Documents/Obsidian/Synapse')
).expanduser().resolve()

# Default template directory
DEFAULT_TEMPLATE_DIR = Path(
    os.getenv('OBSIDIAN_TEMPLATE_DIR', '')
).expanduser().resolve() if os.getenv('OBSIDIAN_TEMPLATE_DIR') else None


def get_obsidian_config(
    vault_path: Optional[Path] = None,
    template_dir: Optional[Path] = None,
    enable_wikilinks: bool = True,
    create_index: bool = True,
) -> VaultConfig:
    """
    Get Obsidian vault configuration.

    Args:
        vault_path: Custom vault path (defaults to DEFAULT_VAULT_PATH)
        template_dir: Custom template directory (defaults to DEFAULT_TEMPLATE_DIR)
        enable_wikilinks: Enable wikilink generation
        create_index: Create index note

    Returns:
        VaultConfig instance
    """
    return VaultConfig(
        path=vault_path or DEFAULT_VAULT_PATH,
        template_dir=template_dir or DEFAULT_TEMPLATE_DIR,
        enable_wikilinks=enable_wikilinks,
        create_index=create_index,
    )


def get_export_config(
    export_concepts: bool = True,
    export_relationships: bool = True,
    update_index: bool = True,
    overwrite_existing: bool = False,
    subfolder: Optional[str] = None,
    include_backlinks: bool = True,
    max_depth: int = 2,
) -> ExportConfig:
    """
    Get export configuration.

    Args:
        export_concepts: Export concepts as notes
        export_relationships: Export relationships as wikilinks
        update_index: Update index note after export
        overwrite_existing: Overwrite existing notes
        subfolder: Subfolder for exported notes
        include_backlinks: Include backlinks section
        max_depth: Maximum relationship depth

    Returns:
        ExportConfig instance
    """
    return ExportConfig(
        export_concepts=export_concepts,
        export_relationships=export_relationships,
        update_index=update_index,
        overwrite_existing=overwrite_existing,
        subfolder=subfolder,
        include_backlinks=include_backlinks,
        max_depth=max_depth,
    )


# Export directory structure
EXPORT_STRUCTURE = {
    'documents': 'Documents',
    'concepts': 'Concepts',
    'relationships': 'Relationships',
    'daily': 'Daily Notes',
}


def get_export_path(
    vault_config: VaultConfig,
    category: str,
    subfolder: Optional[str] = None,
) -> Path:
    """
    Get export path for a specific category.

    Args:
        vault_config: Vault configuration
        category: Category name ('documents', 'concepts', etc.)
        subfolder: Optional subfolder within category

    Returns:
        Full path for export
    """
    base_path = vault_config.path
    category_path = EXPORT_STRUCTURE.get(category, category)

    if subfolder:
        return base_path / category_path / subfolder
    return base_path / category_path
