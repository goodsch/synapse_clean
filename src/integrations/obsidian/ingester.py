"""
Obsidian Ingester

Ingests Obsidian notes into Synapse, parsing YAML frontmatter and wikilinks.
"""

import logging
import re
from pathlib import Path
from typing import Dict, Any, Optional, List
from datetime import datetime

import yaml

from cortex.ingestion.base import BaseIngester
from cortex.models.content import Document, SourceType
from cortex.core.ingestion_sources import IngestionSource
from .models import VaultConfig
from .config import get_obsidian_config

logger = logging.getLogger(__name__)


class ObsidianIngester(BaseIngester):
    """Ingests Obsidian notes into Synapse"""

    def __init__(
        self,
        vault_config: Optional[VaultConfig] = None,
        **kwargs,
    ):
        """
        Initialize Obsidian ingester.

        Args:
            vault_config: Vault configuration
            **kwargs: Additional arguments for BaseIngester
        """
        super().__init__(**kwargs)
        self.vault_config = vault_config or get_obsidian_config()
        self.vault_path = self.vault_config.path

    async def validate_source(
        self,
        source: IngestionSource,
        data: Dict[str, Any],
    ) -> bool:
        """
        Validate Obsidian source data.

        Args:
            source: Ingestion source (should be IngestionSource.OBSIDIAN)
            data: Data containing 'file_path' or 'vault_path'

        Returns:
            True if validation passes

        Raises:
            ValueError: If validation fails
        """
        # Validate vault path exists
        if not self.vault_path.exists():
            raise ValueError(f"Obsidian vault not found: {self.vault_path}")

        if not self.vault_path.is_dir():
            raise ValueError(f"Vault path is not a directory: {self.vault_path}")

        # Validate file path if provided
        if 'file_path' in data:
            file_path = Path(data['file_path'])

            # Resolve relative to vault path
            if not file_path.is_absolute():
                file_path = self.vault_path / file_path

            if not file_path.exists():
                raise ValueError(f"Note file not found: {file_path}")

            if not file_path.suffix == '.md':
                raise ValueError(f"File is not a markdown note: {file_path}")

            # Ensure file is within vault
            try:
                file_path.relative_to(self.vault_path)
            except ValueError:
                raise ValueError(f"File is outside vault: {file_path}")

        return True

    async def ingest(
        self,
        source: IngestionSource,
        data: Dict[str, Any],
    ) -> Document:
        """
        Ingest Obsidian note into Synapse.

        Args:
            source: Ingestion source
            data: Data containing 'file_path' to note

        Returns:
            Created Document

        Raises:
            ValueError: If ingestion fails
        """
        # Get file path
        file_path = Path(data['file_path'])
        if not file_path.is_absolute():
            file_path = self.vault_path / file_path

        # Read note content
        try:
            content = file_path.read_text(encoding='utf-8')
        except Exception as e:
            raise ValueError(f"Failed to read note: {e}") from e

        # Parse frontmatter and content
        frontmatter, body = self._parse_note(content)

        # Extract metadata
        metadata = await self._extract_metadata(
            frontmatter,
            body,
            file_path,
        )

        # Get title
        title = frontmatter.get('title') or file_path.stem

        # Enrich metadata
        enriched_metadata = await self.enrich_metadata(
            source=source,
            base_metadata=metadata,
            content=body,
        )

        # Create document
        from cortex.models.content import DocumentCreate

        document_create = DocumentCreate(
            title=title,
            content=body,
            source_type=SourceType.FILE,
            source_uri=str(file_path),
            metadata=enriched_metadata,
        )

        # Create document using IngestionManager
        document = await self._create_document(document_create)

        logger.info(f"Ingested Obsidian note: {file_path} -> {document.id}")

        return document

    async def ingest_vault(
        self,
        path_pattern: str = "**/*.md",
        exclude_patterns: Optional[List[str]] = None,
    ) -> List[Document]:
        """
        Ingest multiple notes from vault.

        Args:
            path_pattern: Glob pattern for note files
            exclude_patterns: Patterns to exclude

        Returns:
            List of created Documents
        """
        exclude_patterns = exclude_patterns or [
            '**/templates/**',
            '**/.obsidian/**',
            '**/Archive/**',
        ]

        # Find notes
        note_files = list(self.vault_path.glob(path_pattern))

        # Filter excluded
        filtered_files = []
        for note_file in note_files:
            should_exclude = False
            for pattern in exclude_patterns:
                if note_file.match(pattern):
                    should_exclude = True
                    break
            if not should_exclude:
                filtered_files.append(note_file)

        logger.info(
            f"Found {len(filtered_files)} notes to ingest "
            f"({len(note_files) - len(filtered_files)} excluded)"
        )

        # Ingest notes
        documents = []
        errors = []

        for note_file in filtered_files:
            try:
                # Make path relative to vault
                relative_path = note_file.relative_to(self.vault_path)

                doc = await self.ingest_with_validation(
                    source=IngestionSource.OBSIDIAN,
                    data={'file_path': str(relative_path)},
                )
                documents.append(doc)

            except Exception as e:
                logger.error(f"Failed to ingest {note_file}: {e}")
                errors.append({'file': str(note_file), 'error': str(e)})

        logger.info(
            f"Ingested {len(documents)} notes from vault "
            f"({len(errors)} failed)"
        )

        if errors:
            logger.warning(f"Ingestion errors: {errors}")

        return documents

    def _parse_note(self, content: str) -> tuple[Dict[str, Any], str]:
        """
        Parse YAML frontmatter and body from note content.

        Args:
            content: Note content

        Returns:
            Tuple of (frontmatter_dict, body_content)
        """
        frontmatter = {}
        body = content

        # Check for frontmatter
        if content.startswith('---'):
            # Find end of frontmatter
            match = re.search(r'^---\s*\n(.*?)\n---\s*\n', content, re.DOTALL)
            if match:
                frontmatter_str = match.group(1)
                body = content[match.end():]

                # Parse YAML
                try:
                    frontmatter = yaml.safe_load(frontmatter_str) or {}
                except yaml.YAMLError as e:
                    logger.warning(f"Failed to parse YAML frontmatter: {e}")
                    frontmatter = {}

        return frontmatter, body.strip()

    async def _extract_metadata(
        self,
        frontmatter: Dict[str, Any],
        body: str,
        file_path: Path,
    ) -> Dict[str, Any]:
        """
        Extract metadata from frontmatter and content.

        Args:
            frontmatter: Parsed frontmatter
            body: Note body
            file_path: Path to note file

        Returns:
            Metadata dictionary
        """
        metadata = frontmatter.copy()

        # Add file information
        metadata['file_name'] = file_path.name
        metadata['file_path'] = str(file_path)
        metadata['vault_path'] = str(self.vault_path)

        # Extract wikilinks
        wikilinks = self._extract_wikilinks(body)
        if wikilinks:
            metadata['wikilinks'] = wikilinks

        # Extract tags from content
        content_tags = self._extract_tags(body)
        if content_tags:
            # Merge with frontmatter tags
            existing_tags = metadata.get('tags', [])
            if isinstance(existing_tags, str):
                existing_tags = [existing_tags]
            metadata['tags'] = list(set(existing_tags + content_tags))

        # Add modification time
        try:
            mtime = file_path.stat().st_mtime
            metadata['modified_at'] = datetime.fromtimestamp(mtime).isoformat()
        except Exception as e:
            logger.warning(f"Failed to get modification time: {e}")

        return metadata

    def _extract_wikilinks(self, content: str) -> List[str]:
        """
        Extract wikilinks from content.

        Args:
            content: Note content

        Returns:
            List of wikilink targets
        """
        # Match [[wikilink]] and [[wikilink|alias]]
        pattern = r'\[\[([^\]|]+)(?:\|[^\]]+)?\]\]'
        matches = re.findall(pattern, content)
        return list(set(matches))  # Deduplicate

    def _extract_tags(self, content: str) -> List[str]:
        """
        Extract hashtags from content.

        Args:
            content: Note content

        Returns:
            List of tags (without #)
        """
        # Match #tag but not inside code blocks
        # Simple version - doesn't handle code blocks
        pattern = r'(?:^|\s)#([a-zA-Z0-9_/-]+)'
        matches = re.findall(pattern, content)
        return list(set(matches))  # Deduplicate
