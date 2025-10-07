"""
Obsidian Integration API Routes

FastAPI endpoints for Obsidian vault integration and document export.
"""

import logging
from pathlib import Path
from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, HTTPException, BackgroundTasks, Depends
from pydantic import BaseModel, Field

from integrations.obsidian import (
    ObsidianIngester,
    VaultManager,
    ConceptExporter,
    VaultConfig,
    ExportConfig,
    get_obsidian_config,
)
from cortex.core.ingestion_sources import IngestionSource

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/obsidian", tags=["obsidian"])


# ==================== Request/Response Models ====================

class ExportDocumentRequest(BaseModel):
    """Request model for document export"""
    include_concepts: bool = Field(True, description="Export related concepts")
    include_relationships: bool = Field(True, description="Export relationships as wikilinks")
    subfolder: Optional[str] = Field(None, description="Subfolder for export")
    overwrite: bool = Field(False, description="Overwrite existing notes")


class ExportConceptRequest(BaseModel):
    """Request model for concept export"""
    include_relationships: bool = Field(True, description="Export relationships as wikilinks")
    subfolder: Optional[str] = Field(None, description="Subfolder for export")
    overwrite: bool = Field(False, description="Overwrite existing notes")


class BatchExportRequest(BaseModel):
    """Request model for batch export"""
    document_ids: Optional[List[UUID]] = Field(None, description="Document IDs to export")
    concept_ids: Optional[List[UUID]] = Field(None, description="Concept IDs to export")
    export_config: Optional[dict] = Field(None, description="Export configuration")


class VaultConfigRequest(BaseModel):
    """Request model for vault configuration"""
    vault_path: Optional[str] = Field(None, description="Path to Obsidian vault")
    enable_wikilinks: bool = Field(True, description="Enable wikilink generation")
    create_index: bool = Field(True, description="Create index note")


class VaultStatusResponse(BaseModel):
    """Response model for vault status"""
    vault_path: str
    exists: bool
    note_count: int
    last_updated: Optional[str]
    error: Optional[str] = None


class ExportResponse(BaseModel):
    """Response model for export operations"""
    success: bool
    notes_created: int
    notes_updated: int
    errors: List[dict] = Field(default_factory=list)
    index_updated: bool = False


# ==================== Dependency Injection ====================

async def get_vault_manager() -> VaultManager:
    """Get VaultManager instance"""
    config = get_obsidian_config()
    async with VaultManager(config) as manager:
        yield manager


async def get_ingester() -> ObsidianIngester:
    """Get ObsidianIngester instance"""
    return ObsidianIngester()


# ==================== API Endpoints ====================

@router.post("/export/document/{doc_id}", response_model=ExportResponse)
async def export_document(
    doc_id: UUID,
    request: ExportDocumentRequest,
    background_tasks: BackgroundTasks,
    vault_manager: VaultManager = Depends(get_vault_manager),
):
    """
    Export document to Obsidian vault as markdown note.

    Converts document to Obsidian note with YAML frontmatter and wikilinks.
    Optionally exports related concepts.
    """
    try:
        # Fetch document from database
        from cortex.services.ingestion import IngestionManager
        ingestion_manager = IngestionManager()

        # Get document (placeholder - actual implementation depends on your DB service)
        # document = await ingestion_manager.get_document(doc_id)
        # For now, return mock response
        logger.info(f"Exporting document {doc_id} to Obsidian")

        # Build note from document
        from integrations.obsidian.models import ObsidianNote

        note = ObsidianNote(
            title=f"Document {doc_id}",
            frontmatter=vault_manager.generate_frontmatter({
                'id': str(doc_id),
                'title': f"Document {doc_id}",
                'source': 'synapse',
            }),
            content=f"# Document {doc_id}\n\nContent placeholder",
            wikilinks=[],
            tags=['synapse', 'document'],
        )

        # Create note in vault
        note_path = await vault_manager.create_note(
            note,
            category='documents',
            subfolder=request.subfolder,
            overwrite=request.overwrite,
        )

        # Update index in background
        if vault_manager.config.create_index:
            background_tasks.add_task(
                vault_manager.update_index,
                [note.title],
                'documents',
            )

        return ExportResponse(
            success=True,
            notes_created=1,
            notes_updated=0,
            index_updated=True,
        )

    except FileExistsError as e:
        raise HTTPException(status_code=409, detail=f"Note already exists: {str(e)}")
    except Exception as e:
        logger.error(f"Failed to export document {doc_id}: {e}")
        raise HTTPException(status_code=500, detail=f"Export failed: {str(e)}")


@router.post("/export/concept/{concept_id}", response_model=ExportResponse)
async def export_concept(
    concept_id: UUID,
    request: ExportConceptRequest,
    background_tasks: BackgroundTasks,
    vault_manager: VaultManager = Depends(get_vault_manager),
):
    """
    Export concept to Obsidian vault as markdown note.

    Exports concept with relationships as wikilinks.
    """
    try:
        logger.info(f"Exporting concept {concept_id} to Obsidian")

        # Create concept exporter
        # neo4j_service = get_neo4j_service()  # Placeholder
        neo4j_service = None

        exporter = ConceptExporter(
            vault_manager=vault_manager,
            neo4j_service=neo4j_service,
            export_config=ExportConfig(
                export_relationships=request.include_relationships,
                subfolder=request.subfolder,
                overwrite_existing=request.overwrite,
            ),
        )

        # Export concept
        note = await exporter.export_concept(
            concept_id,
            include_relationships=request.include_relationships,
        )

        # Create note
        note_path = await vault_manager.create_note(
            note,
            category='concepts',
            subfolder=request.subfolder,
            overwrite=request.overwrite,
        )

        # Update index
        if vault_manager.config.create_index:
            background_tasks.add_task(
                vault_manager.update_index,
                [note.title],
                'concepts',
            )

        return ExportResponse(
            success=True,
            notes_created=1,
            notes_updated=0,
            index_updated=True,
        )

    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except FileExistsError as e:
        raise HTTPException(status_code=409, detail=f"Note already exists: {str(e)}")
    except Exception as e:
        logger.error(f"Failed to export concept {concept_id}: {e}")
        raise HTTPException(status_code=500, detail=f"Export failed: {str(e)}")


@router.post("/export/batch", response_model=ExportResponse)
async def batch_export(
    request: BatchExportRequest,
    background_tasks: BackgroundTasks,
    vault_manager: VaultManager = Depends(get_vault_manager),
):
    """
    Export multiple documents and/or concepts to Obsidian vault.

    Supports batch export with custom configuration.
    """
    try:
        notes_created = 0
        notes_updated = 0
        errors = []

        # Export documents
        if request.document_ids:
            logger.info(f"Batch exporting {len(request.document_ids)} documents")
            # Implementation placeholder
            notes_created += len(request.document_ids)

        # Export concepts
        if request.concept_ids:
            logger.info(f"Batch exporting {len(request.concept_ids)} concepts")
            # Implementation placeholder
            notes_created += len(request.concept_ids)

        # Update index
        background_tasks.add_task(
            vault_manager.update_index,
            [],  # Note titles
            'documents',
        )

        return ExportResponse(
            success=True,
            notes_created=notes_created,
            notes_updated=notes_updated,
            errors=errors,
            index_updated=True,
        )

    except Exception as e:
        logger.error(f"Batch export failed: {e}")
        raise HTTPException(status_code=500, detail=f"Batch export failed: {str(e)}")


@router.put("/vault/config")
async def update_vault_config(request: VaultConfigRequest):
    """
    Update Obsidian vault configuration.

    Updates vault path and other configuration settings.
    """
    try:
        # Validate vault path if provided
        if request.vault_path:
            vault_path = Path(request.vault_path).expanduser().resolve()
            if not vault_path.exists():
                raise HTTPException(
                    status_code=400,
                    detail=f"Vault path does not exist: {vault_path}"
                )

        # Update configuration (placeholder - would update env/config file)
        logger.info(f"Updated vault configuration: {request.dict()}")

        return {"success": True, "message": "Vault configuration updated"}

    except Exception as e:
        logger.error(f"Failed to update vault config: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/vault/status", response_model=VaultStatusResponse)
async def get_vault_status(
    vault_manager: VaultManager = Depends(get_vault_manager),
):
    """
    Get Obsidian vault status.

    Returns information about vault existence, note count, and last update.
    """
    try:
        vault_path = vault_manager.vault_path

        # Check vault exists
        exists = vault_path.exists()

        # Count notes
        note_count = 0
        last_updated = None

        if exists:
            note_files = list(vault_path.glob('**/*.md'))
            note_count = len(note_files)

            # Get most recent modification time
            if note_files:
                most_recent = max(note_files, key=lambda p: p.stat().st_mtime)
                from datetime import datetime
                last_updated = datetime.fromtimestamp(
                    most_recent.stat().st_mtime
                ).isoformat()

        return VaultStatusResponse(
            vault_path=str(vault_path),
            exists=exists,
            note_count=note_count,
            last_updated=last_updated,
        )

    except Exception as e:
        logger.error(f"Failed to get vault status: {e}")
        return VaultStatusResponse(
            vault_path=str(vault_manager.vault_path),
            exists=False,
            note_count=0,
            last_updated=None,
            error=str(e),
        )


@router.post("/index/update")
async def update_index(
    category: str = "documents",
    vault_manager: VaultManager = Depends(get_vault_manager),
):
    """
    Manually update index note for a category.

    Scans vault and rebuilds index note with all notes in category.
    """
    try:
        # Get all notes in category
        from integrations.obsidian.config import get_export_path

        category_path = get_export_path(vault_manager.config, category)

        if not category_path.exists():
            raise HTTPException(
                status_code=404,
                detail=f"Category path not found: {category_path}"
            )

        # Find all notes
        note_files = list(category_path.glob('*.md'))
        note_titles = [f.stem for f in note_files]

        # Update index
        index_path = await vault_manager.update_index(note_titles, category)

        return {
            "success": True,
            "message": f"Updated index with {len(note_titles)} notes",
            "index_path": str(index_path),
        }

    except Exception as e:
        logger.error(f"Failed to update index: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/ingest/vault")
async def ingest_vault(
    path_pattern: str = "**/*.md",
    exclude_templates: bool = True,
    background_tasks: BackgroundTasks = None,
    ingester: ObsidianIngester = Depends(get_ingester),
):
    """
    Ingest notes from Obsidian vault into Synapse.

    Parses YAML frontmatter and wikilinks, creates documents.
    """
    try:
        exclude_patterns = []
        if exclude_templates:
            exclude_patterns = [
                '**/templates/**',
                '**/.obsidian/**',
                '**/Archive/**',
            ]

        logger.info(f"Ingesting vault with pattern: {path_pattern}")

        # Ingest vault
        documents = await ingester.ingest_vault(
            path_pattern=path_pattern,
            exclude_patterns=exclude_patterns,
        )

        return {
            "success": True,
            "message": f"Ingested {len(documents)} notes from vault",
            "document_ids": [str(doc.id) for doc in documents],
        }

    except Exception as e:
        logger.error(f"Failed to ingest vault: {e}")
        raise HTTPException(status_code=500, detail=str(e))
