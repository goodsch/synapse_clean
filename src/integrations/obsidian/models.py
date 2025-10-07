"""
Obsidian Integration Models

Pydantic models for Obsidian note structure, vault configuration, and export settings.
"""

from datetime import datetime
from pathlib import Path
from typing import Dict, Any, Optional, List
from uuid import UUID

from pydantic import BaseModel, Field, validator


class ObsidianNote(BaseModel):
    """Represents an Obsidian note with frontmatter and content"""

    title: str = Field(..., min_length=1, max_length=500)
    frontmatter: Dict[str, Any] = Field(default_factory=dict)
    content: str = Field(default="")
    wikilinks: List[str] = Field(default_factory=list)
    tags: List[str] = Field(default_factory=list)

    @validator('title')
    def sanitize_title(cls, v: str) -> str:
        """Sanitize title for filesystem safety"""
        # Remove or replace invalid characters
        invalid_chars = ['/', '\\', ':', '*', '?', '"', '<', '>', '|']
        sanitized = v
        for char in invalid_chars:
            sanitized = sanitized.replace(char, '-')
        return sanitized.strip()

    @validator('wikilinks')
    def validate_wikilinks(cls, v: List[str]) -> List[str]:
        """Ensure wikilinks are properly formatted"""
        return [link.strip() for link in v if link.strip()]

    @validator('tags')
    def validate_tags(cls, v: List[str]) -> List[str]:
        """Ensure tags are valid"""
        return [tag.lstrip('#').strip() for tag in v if tag.strip()]

    def to_markdown(self) -> str:
        """Convert note to Markdown format with YAML frontmatter"""
        lines = ['---']

        # Add frontmatter
        for key, value in sorted(self.frontmatter.items()):
            if isinstance(value, (list, tuple)):
                lines.append(f"{key}:")
                for item in value:
                    lines.append(f"  - {item}")
            elif isinstance(value, datetime):
                lines.append(f"{key}: {value.isoformat()}")
            elif isinstance(value, UUID):
                lines.append(f"{key}: {str(value)}")
            else:
                lines.append(f"{key}: {value}")

        lines.append('---')
        lines.append('')

        # Add main content
        lines.append(self.content)

        # Add wikilinks section if present
        if self.wikilinks:
            lines.append('')
            lines.append('## Related Notes')
            for link in self.wikilinks:
                lines.append(f'- [[{link}]]')

        return '\n'.join(lines)

    class Config:
        json_encoders = {
            datetime: lambda v: v.isoformat(),
            UUID: lambda v: str(v),
        }


class VaultConfig(BaseModel):
    """Configuration for Obsidian vault"""

    path: Path = Field(..., description="Path to Obsidian vault")
    template_dir: Optional[Path] = Field(None, description="Path to templates directory")
    enable_wikilinks: bool = Field(True, description="Enable wikilink generation")
    create_index: bool = Field(True, description="Create index note for exports")
    index_note_name: str = Field("_Synapse Index", description="Name of index note")

    @validator('path')
    def validate_path(cls, v: Path) -> Path:
        """Ensure path exists or can be created"""
        if not isinstance(v, Path):
            v = Path(v)
        return v.expanduser().resolve()

    @validator('template_dir')
    def validate_template_dir(cls, v: Optional[Path]) -> Optional[Path]:
        """Validate template directory if provided"""
        if v is None:
            return v
        if not isinstance(v, Path):
            v = Path(v)
        return v.expanduser().resolve()

    class Config:
        json_encoders = {
            Path: lambda v: str(v),
        }


class ExportConfig(BaseModel):
    """Configuration for export operations"""

    export_concepts: bool = Field(True, description="Export concepts as notes")
    export_relationships: bool = Field(True, description="Export relationships as wikilinks")
    update_index: bool = Field(True, description="Update index note after export")
    overwrite_existing: bool = Field(False, description="Overwrite existing notes")
    subfolder: Optional[str] = Field(None, description="Subfolder for exported notes")
    include_backlinks: bool = Field(True, description="Include backlinks section")
    max_depth: int = Field(2, ge=1, le=5, description="Maximum relationship depth")

    @validator('subfolder')
    def validate_subfolder(cls, v: Optional[str]) -> Optional[str]:
        """Validate subfolder name"""
        if v is None:
            return v
        # Remove leading/trailing slashes and sanitize
        invalid_chars = [':', '*', '?', '"', '<', '>', '|']
        sanitized = v.strip('/')
        for char in invalid_chars:
            sanitized = sanitized.replace(char, '-')
        return sanitized


class WikilinkRelationship(BaseModel):
    """Represents a relationship formatted as wikilink"""

    target_title: str
    relationship_type: str
    strength: Optional[float] = Field(None, ge=0.0, le=1.0)
    bidirectional: bool = Field(False)

    def to_wikilink(self) -> str:
        """Format as Obsidian wikilink with relationship type"""
        if self.strength is not None:
            return f"[[{self.target_title}]] ({self.relationship_type}: {self.strength:.2f})"
        return f"[[{self.target_title}]] ({self.relationship_type})"
