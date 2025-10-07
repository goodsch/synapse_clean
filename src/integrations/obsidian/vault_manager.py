"""
Obsidian Vault Manager

Manages file operations for Obsidian vault with atomic writes and index management.
"""

import logging
import tempfile
from datetime import datetime
from pathlib import Path
from typing import Dict, Any, List, Optional
import yaml

from .models import ObsidianNote, VaultConfig
from .config import get_export_path, EXPORT_STRUCTURE

logger = logging.getLogger(__name__)


class VaultManager:
    """Manages Obsidian vault file operations"""

    def __init__(self, config: VaultConfig):
        """
        Initialize vault manager.

        Args:
            config: Vault configuration
        """
        self.config = config
        self.vault_path = config.path
        self._ensure_vault_structure()

    async def __aenter__(self) -> 'VaultManager':
        """Async context manager entry"""
        return self

    async def __aexit__(self, exc_type, exc_val, exc_tb):
        """Async context manager exit"""
        pass

    def _ensure_vault_structure(self) -> None:
        """Ensure vault directory structure exists"""
        # Create main vault directory
        self.vault_path.mkdir(parents=True, exist_ok=True)

        # Create category directories
        for category_dir in EXPORT_STRUCTURE.values():
            category_path = self.vault_path / category_dir
            category_path.mkdir(exist_ok=True)

        # Create templates directory if configured
        if self.config.template_dir:
            self.config.template_dir.mkdir(parents=True, exist_ok=True)

        logger.info(f"Vault structure ensured at {self.vault_path}")

    async def create_note(
        self,
        note: ObsidianNote,
        category: str = 'documents',
        subfolder: Optional[str] = None,
        overwrite: bool = False,
    ) -> Path:
        """
        Create a note in the vault with atomic write.

        Args:
            note: Note to create
            category: Category for the note
            subfolder: Optional subfolder
            overwrite: Whether to overwrite existing file

        Returns:
            Path to created note

        Raises:
            FileExistsError: If file exists and overwrite is False
            OSError: If write operation fails
        """
        # Get export path
        export_dir = get_export_path(self.config, category, subfolder)
        export_dir.mkdir(parents=True, exist_ok=True)

        # Generate filename
        filename = f"{note.title}.md"
        note_path = export_dir / filename

        # Check if file exists
        if note_path.exists() and not overwrite:
            raise FileExistsError(f"Note already exists: {note_path}")

        # Generate markdown content
        content = note.to_markdown()

        # Atomic write using temp file
        try:
            # Create temp file in same directory for atomic rename
            with tempfile.NamedTemporaryFile(
                mode='w',
                dir=export_dir,
                delete=False,
                suffix='.tmp',
                encoding='utf-8',
            ) as tmp_file:
                tmp_file.write(content)
                tmp_path = Path(tmp_file.name)

            # Atomic rename
            tmp_path.replace(note_path)

            logger.info(f"Created note: {note_path}")
            return note_path

        except Exception as e:
            # Clean up temp file if it exists
            if 'tmp_path' in locals() and tmp_path.exists():
                tmp_path.unlink()
            logger.error(f"Failed to create note {note_path}: {e}")
            raise OSError(f"Failed to create note: {e}") from e

    async def update_note(
        self,
        note_path: Path,
        note: ObsidianNote,
    ) -> Path:
        """
        Update existing note.

        Args:
            note_path: Path to note
            note: Updated note content

        Returns:
            Path to updated note
        """
        if not note_path.exists():
            raise FileNotFoundError(f"Note not found: {note_path}")

        # Use atomic write
        content = note.to_markdown()

        try:
            with tempfile.NamedTemporaryFile(
                mode='w',
                dir=note_path.parent,
                delete=False,
                suffix='.tmp',
                encoding='utf-8',
            ) as tmp_file:
                tmp_file.write(content)
                tmp_path = Path(tmp_file.name)

            tmp_path.replace(note_path)

            logger.info(f"Updated note: {note_path}")
            return note_path

        except Exception as e:
            if 'tmp_path' in locals() and tmp_path.exists():
                tmp_path.unlink()
            logger.error(f"Failed to update note {note_path}: {e}")
            raise OSError(f"Failed to update note: {e}") from e

    async def delete_note(self, note_path: Path) -> None:
        """
        Delete a note from vault.

        Args:
            note_path: Path to note
        """
        if not note_path.exists():
            logger.warning(f"Note not found for deletion: {note_path}")
            return

        try:
            note_path.unlink()
            logger.info(f"Deleted note: {note_path}")
        except Exception as e:
            logger.error(f"Failed to delete note {note_path}: {e}")
            raise

    def generate_frontmatter(
        self,
        metadata: Dict[str, Any],
        include_synapse_fields: bool = True,
    ) -> Dict[str, Any]:
        """
        Generate YAML frontmatter from metadata.

        Args:
            metadata: Metadata dictionary
            include_synapse_fields: Include Synapse-specific fields

        Returns:
            Frontmatter dictionary
        """
        frontmatter = {}

        # Add core fields
        if 'id' in metadata:
            frontmatter['id'] = str(metadata['id'])

        if 'title' in metadata:
            frontmatter['title'] = metadata['title']

        # Add Synapse-specific fields
        if include_synapse_fields:
            frontmatter['source'] = 'synapse'
            frontmatter['ingested_at'] = datetime.utcnow().isoformat()

            if 'quality_score' in metadata:
                frontmatter['quality_score'] = round(metadata['quality_score'], 3)

        # Add tags
        if 'tags' in metadata:
            frontmatter['tags'] = metadata['tags']

        # Add concepts
        if 'concepts' in metadata:
            frontmatter['concepts'] = metadata['concepts']

        # Add custom metadata fields
        for key, value in metadata.items():
            if key not in frontmatter and key not in ['id', 'title', 'tags', 'concepts']:
                frontmatter[key] = value

        return frontmatter

    def generate_wikilinks(
        self,
        relationships: List[Dict[str, Any]],
    ) -> List[str]:
        """
        Generate wikilinks from relationships.

        Args:
            relationships: List of relationship dictionaries

        Returns:
            List of formatted wikilinks
        """
        wikilinks = []

        for rel in relationships:
            target_name = rel.get('target_name', rel.get('target_title', ''))
            rel_type = rel.get('type', rel.get('relationship_type', ''))
            strength = rel.get('strength', rel.get('weight'))

            if not target_name:
                continue

            if strength is not None:
                wikilink = f"{target_name} ({rel_type}: {strength:.2f})"
            else:
                wikilink = f"{target_name} ({rel_type})"

            wikilinks.append(wikilink)

        return wikilinks

    async def update_index(
        self,
        notes: List[str],
        category: str = 'documents',
    ) -> Path:
        """
        Update or create index note with list of exported notes.

        Args:
            notes: List of note titles
            category: Category for index

        Returns:
            Path to index note
        """
        index_name = self.config.index_note_name
        index_path = self.vault_path / f"{index_name}.md"

        # Read existing index if present
        existing_notes = set()
        if index_path.exists():
            try:
                content = index_path.read_text(encoding='utf-8')
                # Parse existing notes from content
                for line in content.split('\n'):
                    if line.strip().startswith('- [['):
                        note_name = line.split('[[')[1].split(']]')[0]
                        existing_notes.add(note_name)
            except Exception as e:
                logger.warning(f"Failed to parse existing index: {e}")

        # Combine with new notes
        all_notes = sorted(existing_notes.union(set(notes)))

        # Generate index content
        lines = [
            '---',
            'title: Synapse Export Index',
            'source: synapse',
            f'updated: {datetime.utcnow().isoformat()}',
            '---',
            '',
            '# Synapse Export Index',
            '',
            f'Total notes: {len(all_notes)}',
            f'Last updated: {datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")}',
            '',
            f'## {category.capitalize()}',
            '',
        ]

        # Add note links
        for note in all_notes:
            lines.append(f'- [[{note}]]')

        content = '\n'.join(lines)

        # Write index using atomic operation
        try:
            with tempfile.NamedTemporaryFile(
                mode='w',
                dir=self.vault_path,
                delete=False,
                suffix='.tmp',
                encoding='utf-8',
            ) as tmp_file:
                tmp_file.write(content)
                tmp_path = Path(tmp_file.name)

            tmp_path.replace(index_path)

            logger.info(f"Updated index: {index_path}")
            return index_path

        except Exception as e:
            if 'tmp_path' in locals() and tmp_path.exists():
                tmp_path.unlink()
            logger.error(f"Failed to update index: {e}")
            raise

    def get_note_path(
        self,
        title: str,
        category: str = 'documents',
        subfolder: Optional[str] = None,
    ) -> Path:
        """
        Get path for a note by title.

        Args:
            title: Note title
            category: Category
            subfolder: Optional subfolder

        Returns:
            Path to note
        """
        export_dir = get_export_path(self.config, category, subfolder)
        return export_dir / f"{title}.md"

    def note_exists(
        self,
        title: str,
        category: str = 'documents',
        subfolder: Optional[str] = None,
    ) -> bool:
        """
        Check if note exists.

        Args:
            title: Note title
            category: Category
            subfolder: Optional subfolder

        Returns:
            True if note exists
        """
        note_path = self.get_note_path(title, category, subfolder)
        return note_path.exists()
