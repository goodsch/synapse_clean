"""
Obsidian Concept Exporter

Exports concepts from Neo4j knowledge graph to Obsidian notes with relationship wikilinks.
"""

import logging
from typing import Dict, Any, List, Optional
from uuid import UUID

from .models import ObsidianNote, WikilinkRelationship, ExportConfig
from .vault_manager import VaultManager

logger = logging.getLogger(__name__)


class ConceptExporter:
    """Exports concepts from Neo4j to Obsidian notes"""

    def __init__(
        self,
        vault_manager: VaultManager,
        neo4j_service: Any,  # Neo4j service instance
        export_config: Optional[ExportConfig] = None,
    ):
        """
        Initialize concept exporter.

        Args:
            vault_manager: Vault manager instance
            neo4j_service: Neo4j service for querying graph
            export_config: Export configuration
        """
        self.vault_manager = vault_manager
        self.neo4j_service = neo4j_service
        self.export_config = export_config or ExportConfig()

    async def export_concept(
        self,
        concept_id: UUID,
        include_relationships: bool = True,
    ) -> ObsidianNote:
        """
        Export single concept to Obsidian note.

        Args:
            concept_id: Concept UUID
            include_relationships: Include relationships as wikilinks

        Returns:
            Created ObsidianNote

        Raises:
            ValueError: If concept not found
        """
        # Fetch concept data
        concept_data = await self._fetch_concept(concept_id)
        if not concept_data:
            raise ValueError(f"Concept not found: {concept_id}")

        # Build frontmatter
        frontmatter = self.vault_manager.generate_frontmatter(
            metadata={
                'id': concept_id,
                'title': concept_data.get('name'),
                'type': concept_data.get('type'),
                'quality_score': concept_data.get('quality_score'),
                'tags': concept_data.get('tags', []),
            },
            include_synapse_fields=True,
        )

        # Build content
        content_parts = []
        content_parts.append(f"# {concept_data.get('name')}")
        content_parts.append('')

        # Add description if present
        if concept_data.get('description'):
            content_parts.append(concept_data['description'])
            content_parts.append('')

        # Add properties
        if concept_data.get('properties'):
            content_parts.append('## Properties')
            content_parts.append('')
            for key, value in concept_data['properties'].items():
                content_parts.append(f'- **{key}**: {value}')
            content_parts.append('')

        content = '\n'.join(content_parts)

        # Build wikilinks from relationships
        wikilinks = []
        if include_relationships and self.export_config.export_relationships:
            relationships = await self.fetch_concept_relationships(
                concept_id,
                max_depth=self.export_config.max_depth,
            )
            wikilinks = [self._format_relationship_wikilink(rel) for rel in relationships]

        # Create note
        note = ObsidianNote(
            title=concept_data.get('name'),
            frontmatter=frontmatter,
            content=content,
            wikilinks=wikilinks,
            tags=concept_data.get('tags', []),
        )

        return note

    async def export_concepts_to_notes(
        self,
        concept_ids: List[UUID],
    ) -> List[ObsidianNote]:
        """
        Export multiple concepts to Obsidian notes.

        Args:
            concept_ids: List of concept UUIDs

        Returns:
            List of created ObsidianNotes
        """
        notes = []
        errors = []

        for concept_id in concept_ids:
            try:
                note = await self.export_concept(concept_id)
                notes.append(note)

                # Write note to vault
                if self.export_config.export_concepts:
                    await self.vault_manager.create_note(
                        note,
                        category='concepts',
                        subfolder=self.export_config.subfolder,
                        overwrite=self.export_config.overwrite_existing,
                    )

            except Exception as e:
                logger.error(f"Failed to export concept {concept_id}: {e}")
                errors.append({'concept_id': str(concept_id), 'error': str(e)})

        logger.info(
            f"Exported {len(notes)} concepts to Obsidian "
            f"({len(errors)} failed)"
        )

        if errors:
            logger.warning(f"Export errors: {errors}")

        return notes

    async def fetch_concept_relationships(
        self,
        concept_id: UUID,
        max_depth: int = 2,
    ) -> List[Dict[str, Any]]:
        """
        Fetch concept relationships from Neo4j.

        Args:
            concept_id: Concept UUID
            max_depth: Maximum relationship depth to traverse

        Returns:
            List of relationship dictionaries
        """
        try:
            # Query Neo4j for relationships
            # This is a placeholder - actual implementation depends on Neo4j service
            query = """
            MATCH (c:Concept {id: $concept_id})-[r]-(related:Concept)
            RETURN
                related.name as target_name,
                type(r) as relationship_type,
                r.weight as strength,
                r.bidirectional as bidirectional
            LIMIT 50
            """

            params = {'concept_id': str(concept_id)}

            # Execute query through Neo4j service
            if hasattr(self.neo4j_service, 'execute_query'):
                results = await self.neo4j_service.execute_query(query, params)
            else:
                # Fallback to mock data
                logger.warning(
                    "Neo4j service not properly configured, using mock relationships"
                )
                return []

            relationships = []
            for record in results:
                relationships.append({
                    'target_name': record.get('target_name'),
                    'relationship_type': record.get('relationship_type', 'related_to'),
                    'strength': record.get('strength'),
                    'bidirectional': record.get('bidirectional', False),
                })

            return relationships

        except Exception as e:
            logger.error(f"Failed to fetch relationships for {concept_id}: {e}")
            return []

    def format_as_wikilinks(
        self,
        relationships: List[Dict[str, Any]],
    ) -> List[str]:
        """
        Format relationships as wikilinks.

        Args:
            relationships: List of relationship dictionaries

        Returns:
            List of formatted wikilink strings
        """
        wikilinks = []

        # Group by relationship type
        grouped = {}
        for rel in relationships:
            rel_type = rel.get('relationship_type', 'related')
            if rel_type not in grouped:
                grouped[rel_type] = []
            grouped[rel_type].append(rel)

        # Format each group
        for rel_type, rels in sorted(grouped.items()):
            for rel in rels:
                wikilink = WikilinkRelationship(
                    target_title=rel.get('target_name'),
                    relationship_type=rel_type,
                    strength=rel.get('strength'),
                    bidirectional=rel.get('bidirectional', False),
                )
                wikilinks.append(wikilink.to_wikilink())

        return wikilinks

    def _format_relationship_wikilink(self, rel: Dict[str, Any]) -> str:
        """Format single relationship as wikilink"""
        target = rel.get('target_name', '')
        rel_type = rel.get('relationship_type', 'related')
        strength = rel.get('strength')

        if strength is not None:
            return f"{target} ({rel_type}: {strength:.2f})"
        return f"{target} ({rel_type})"

    async def _fetch_concept(self, concept_id: UUID) -> Optional[Dict[str, Any]]:
        """
        Fetch concept data from Neo4j.

        Args:
            concept_id: Concept UUID

        Returns:
            Concept data dictionary or None if not found
        """
        try:
            query = """
            MATCH (c:Concept {id: $concept_id})
            RETURN c
            """

            params = {'concept_id': str(concept_id)}

            if hasattr(self.neo4j_service, 'execute_query'):
                results = await self.neo4j_service.execute_query(query, params)
                if results:
                    concept_node = results[0].get('c')
                    return dict(concept_node) if concept_node else None

            # Fallback to mock data
            logger.warning("Using mock concept data")
            return {
                'id': str(concept_id),
                'name': f'Concept {concept_id}',
                'type': 'entity',
                'description': 'Mock concept for testing',
                'tags': ['test'],
                'quality_score': 0.8,
                'properties': {},
            }

        except Exception as e:
            logger.error(f"Failed to fetch concept {concept_id}: {e}")
            return None

    async def export_document_concepts(
        self,
        document_id: UUID,
    ) -> List[ObsidianNote]:
        """
        Export all concepts related to a document.

        Args:
            document_id: Document UUID

        Returns:
            List of exported notes
        """
        try:
            # Fetch concepts related to document
            query = """
            MATCH (d:Document {id: $document_id})-[:CONTAINS]->(c:Concept)
            RETURN c.id as concept_id
            """

            params = {'document_id': str(document_id)}

            if hasattr(self.neo4j_service, 'execute_query'):
                results = await self.neo4j_service.execute_query(query, params)
                concept_ids = [UUID(r['concept_id']) for r in results]
            else:
                logger.warning("Neo4j service not configured, no concepts exported")
                return []

            # Export concepts
            return await self.export_concepts_to_notes(concept_ids)

        except Exception as e:
            logger.error(f"Failed to export concepts for document {document_id}: {e}")
            return []
