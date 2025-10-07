"""
Cognification Pipeline - Layers 6-15 Knowledge Graph Integration
Converts processed data to knowledge graph format with Neo4j storage.
"""
import asyncio
import logging
from typing import Dict, Any, List, Optional
from uuid import UUID
from datetime import datetime

from .enhanced_cognee_processor import EnhancedCogneeProcessor, ProcessingLayer
from ..neo4j_handlers.relationship_handler import (
    Neo4jRelationshipHandler,
    ExtendedRelationshipType
)
from src.cortex.models.content import Document, Concept, ConceptType
from src.cortex.services.knowledge_graph import KnowledgeGraphService

logger = logging.getLogger(__name__)


class CognificationPipeline:
    """
    Complete cognification pipeline integrating Cognee and Neo4j.
    Processes layers 6-15 and stores results in knowledge graph.
    """

    def __init__(self):
        self.cognee_processor = None
        self.relationship_handler = None
        self.knowledge_graph_service = None
        self._initialized = False

    async def initialize(self):
        """Initialize all services"""
        if self._initialized:
            return

        # Initialize Cognee processor
        from .enhanced_cognee_processor import get_enhanced_cognee_processor
        self.cognee_processor = await get_enhanced_cognee_processor()

        # Initialize Neo4j relationship handler
        from ..neo4j_handlers.relationship_handler import get_relationship_handler
        self.relationship_handler = await get_relationship_handler()

        # Initialize knowledge graph service
        self.knowledge_graph_service = KnowledgeGraphService()
        await self.knowledge_graph_service.initialize()

        self._initialized = True
        logger.info("Cognification pipeline initialized")

    async def process_document(
        self,
        document: Document,
        options: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """
        Process document through complete cognification pipeline.

        Workflow:
        1. Run Cognee processing (layers 6-15)
        2. Extract concepts, categories, themes, topics, entities
        3. Store concepts in Neo4j
        4. Create relationships with appropriate types
        5. Apply initial strength and decay settings
        6. Return processing results

        Args:
            document: Document to process
            options: Processing options (layer range, etc.)

        Returns:
            Processing results with Neo4j storage confirmation
        """
        if not self._initialized:
            await self.initialize()

        options = options or {}
        start_layer = options.get('start_layer', 6)
        end_layer = options.get('end_layer', 15)

        results = {
            "document_id": str(document.id),
            "processing_start": datetime.utcnow().isoformat(),
            "cognee_results": {},
            "neo4j_results": {},
            "concepts_created": 0,
            "relationships_created": 0,
            "errors": []
        }

        try:
            # Step 1: Run Cognee processing
            logger.info(f"Starting Cognee processing for document {document.id}")
            cognee_results = await self.cognee_processor.process_all_layers(
                document,
                start_layer=start_layer,
                end_layer=end_layer
            )
            results["cognee_results"] = cognee_results

            # Step 2: Extract and categorize all concepts
            all_concepts = await self._extract_all_concepts(cognee_results)
            logger.info(f"Extracted {len(all_concepts)} concepts from Cognee results")

            # Step 3: Store concepts in Neo4j
            concept_nodes = await self._store_concepts_in_neo4j(all_concepts, document.id)
            results["concepts_created"] = len(concept_nodes)
            results["neo4j_results"]["concepts"] = concept_nodes

            # Step 4: Create relationships
            relationships = await self._create_relationships(
                cognee_results,
                concept_nodes,
                document.id
            )
            results["relationships_created"] = len(relationships)
            results["neo4j_results"]["relationships"] = relationships

            # Step 5: Apply neural decay settings
            await self._configure_decay_mechanisms(relationships)

            results["processing_end"] = datetime.utcnow().isoformat()
            results["status"] = "success"

            logger.info(
                f"Cognification complete: {results['concepts_created']} concepts, "
                f"{results['relationships_created']} relationships"
            )

        except Exception as e:
            error_msg = f"Cognification pipeline error: {str(e)}"
            results["errors"].append(error_msg)
            results["status"] = "failed"
            logger.error(error_msg)

        return results

    async def _extract_all_concepts(
        self,
        cognee_results: Dict[str, Any]
    ) -> List[Dict[str, Any]]:
        """
        Extract all concepts from Cognee layer outputs.

        Combines:
        - Layer 6: Domain concepts
        - Layer 7: Categories
        - Layer 8: Themes
        - Layer 9: Topics
        - Layer 10: Entities
        """
        all_concepts = []

        # Extract from each layer
        layer_outputs = cognee_results.get("layer_outputs", {})

        for layer_key, output in layer_outputs.items():
            # Layer 6: Concepts
            if "concepts" in output:
                for concept in output["concepts"]:
                    concept["source_layer"] = layer_key
                    all_concepts.append(concept)

            # Layer 7: Categories
            if "categories" in output:
                for category in output["categories"]:
                    category["source_layer"] = layer_key
                    all_concepts.append(category)

            # Layer 8: Themes
            if "themes" in output:
                for theme in output["themes"]:
                    theme["source_layer"] = layer_key
                    all_concepts.append(theme)

            # Layer 9: Topics
            if "topics" in output:
                for topic in output["topics"]:
                    topic["source_layer"] = layer_key
                    all_concepts.append(topic)

            # Layer 10: Entities
            if "entities" in output:
                for entity in output["entities"]:
                    entity["source_layer"] = layer_key
                    all_concepts.append(entity)

        return all_concepts

    async def _store_concepts_in_neo4j(
        self,
        concepts: List[Dict[str, Any]],
        document_id: UUID
    ) -> List[Dict[str, Any]]:
        """
        Store concepts as Neo4j nodes.

        Args:
            concepts: List of concept dictionaries
            document_id: Parent document ID

        Returns:
            List of created node data
        """
        created_nodes = []

        for concept_data in concepts:
            try:
                # Create Concept model
                concept = Concept(
                    label=concept_data["name"],
                    concept_type=self._map_concept_type(concept_data.get("type")),
                    confidence=concept_data.get("confidence", 0.7),
                    metadata={
                        "source_layer": concept_data.get("source_layer"),
                        "layer_number": concept_data.get("layer"),
                        "document_id": str(document_id),
                        "cognee_metadata": concept_data.get("metadata", {})
                    }
                )

                # Store in Neo4j
                node = await self.knowledge_graph_service.create_concept_node(concept)
                created_nodes.append({
                    "concept_id": concept.id,
                    "label": concept.label,
                    "type": concept.concept_type.value,
                    "neo4j_node": node
                })

            except Exception as e:
                logger.error(f"Failed to store concept {concept_data.get('name')}: {e}")

        return created_nodes

    async def _create_relationships(
        self,
        cognee_results: Dict[str, Any],
        concept_nodes: List[Dict[str, Any]],
        document_id: UUID
    ) -> List[Dict[str, Any]]:
        """
        Create relationships between concepts based on Cognee analysis.

        Relationship mapping:
        - Hierarchy: KIND_OF, PART_OF
        - Sequence: PRECEDES
        - Dependencies: DEPENDS_ON
        - Evidence: SUPPORTS, CONTRADICTS
        - Analogies: ANALOG_TO, EXEMPLIFIES
        - Implementation: IMPLEMENTED_BY, MAPS_TO
        - Statistical: CO_OCCURS_WITH
        """
        created_relationships = []

        # Get relationship data from layer 11
        layer_11 = cognee_results.get("layer_outputs", {}).get("layer_11", {})
        relationships = layer_11.get("relationships", [])

        # Create concept ID map for quick lookup
        concept_map = {node["label"]: node["concept_id"] for node in concept_nodes}

        for rel_data in relationships:
            try:
                source_name = rel_data.get("source", "")
                target_name = rel_data.get("target", "")

                if source_name not in concept_map or target_name not in concept_map:
                    continue

                source_id = str(concept_map[source_name])
                target_id = str(concept_map[target_name])

                # Map relationship type
                relationship_type = self._map_relationship_type(rel_data.get("type", "related_to"))

                # Create relationship
                relationship = await self.relationship_handler.create_relationship(
                    source_id=source_id,
                    target_id=target_id,
                    relationship_type=relationship_type,
                    confidence=rel_data.get("confidence", 0.7),
                    metadata={
                        "document_id": str(document_id),
                        "source_layer": "layer_11",
                        "cognee_type": rel_data.get("type")
                    }
                )

                created_relationships.append({
                    "source": source_name,
                    "target": target_name,
                    "type": relationship_type.value,
                    "neo4j_relationship": relationship
                })

            except Exception as e:
                logger.error(f"Failed to create relationship {rel_data}: {e}")

        return created_relationships

    async def _configure_decay_mechanisms(
        self,
        relationships: List[Dict[str, Any]]
    ):
        """
        Configure neural decay mechanisms for relationships.

        Applies:
        - Temporal decay (time-based weakening)
        - Usage-based decay (strengthen with use)
        - Semantic decay (relevance-based)
        - Confidence decay (uncertainty handling)
        """
        for relationship in relationships:
            try:
                # Decay settings are already configured in relationship_handler
                # during creation based on relationship type
                logger.debug(f"Decay configured for {relationship['type']}")

            except Exception as e:
                logger.error(f"Failed to configure decay: {e}")

    def _map_concept_type(self, cognee_type: Any) -> ConceptType:
        """Map Cognee concept type to Synapse ConceptType"""
        if isinstance(cognee_type, ConceptType):
            return cognee_type

        type_mapping = {
            "domain": ConceptType.DOMAIN,
            "category": ConceptType.CATEGORY,
            "topic": ConceptType.TOPIC,
            "entity": ConceptType.ENTITY,
        }

        type_str = str(cognee_type).lower() if cognee_type else "entity"
        return type_mapping.get(type_str, ConceptType.ENTITY)

    def _map_relationship_type(self, cognee_type: str) -> ExtendedRelationshipType:
        """
        Map Cognee relationship type to ExtendedRelationshipType.

        Uses intelligent mapping based on relationship semantics.
        """
        type_lower = cognee_type.lower()

        # Direct mappings
        type_mapping = {
            "kind_of": ExtendedRelationshipType.KIND_OF,
            "part_of": ExtendedRelationshipType.PART_OF,
            "precedes": ExtendedRelationshipType.PRECEDES,
            "depends_on": ExtendedRelationshipType.DEPENDS_ON,
            "supports": ExtendedRelationshipType.SUPPORTS,
            "contradicts": ExtendedRelationshipType.CONTRADICTS,
            "analog_to": ExtendedRelationshipType.ANALOG_TO,
            "exemplifies": ExtendedRelationshipType.EXEMPLIFIES,
            "implemented_by": ExtendedRelationshipType.IMPLEMENTED_BY,
            "maps_to": ExtendedRelationshipType.MAPS_TO,
            "co_occurs_with": ExtendedRelationshipType.CO_OCCURS_WITH,
        }

        # Check direct match
        if type_lower in type_mapping:
            return type_mapping[type_lower]

        # Semantic matching
        if any(keyword in type_lower for keyword in ["is", "type", "category"]):
            return ExtendedRelationshipType.KIND_OF
        elif any(keyword in type_lower for keyword in ["has", "contains", "includes"]):
            return ExtendedRelationshipType.PART_OF
        elif any(keyword in type_lower for keyword in ["before", "after", "then"]):
            return ExtendedRelationshipType.PRECEDES
        elif any(keyword in type_lower for keyword in ["requires", "needs", "prerequisite"]):
            return ExtendedRelationshipType.DEPENDS_ON
        elif any(keyword in type_lower for keyword in ["proves", "evidence", "validates"]):
            return ExtendedRelationshipType.SUPPORTS
        elif any(keyword in type_lower for keyword in ["conflicts", "opposes", "refutes"]):
            return ExtendedRelationshipType.CONTRADICTS
        elif any(keyword in type_lower for keyword in ["similar", "like", "metaphor"]):
            return ExtendedRelationshipType.ANALOG_TO
        elif any(keyword in type_lower for keyword in ["example", "instance", "case"]):
            return ExtendedRelationshipType.EXEMPLIFIES
        elif any(keyword in type_lower for keyword in ["code", "implements", "realizes"]):
            return ExtendedRelationshipType.IMPLEMENTED_BY
        elif any(keyword in type_lower for keyword in ["synonym", "alias", "equals"]):
            return ExtendedRelationshipType.MAPS_TO
        else:
            # Default to co-occurrence for unknown types
            return ExtendedRelationshipType.CO_OCCURS_WITH


# Global pipeline instance
cognification_pipeline = CognificationPipeline()


async def get_cognification_pipeline() -> CognificationPipeline:
    """Get cognification pipeline instance"""
    if not cognification_pipeline._initialized:
        await cognification_pipeline.initialize()
    return cognification_pipeline
