"""
Neo4j Relationship Handler - Complete 11-Relationship Type System
Implements all relationship types with storage, retrieval, and decay mechanisms.
"""
import logging
from typing import Dict, Any, List, Optional, Tuple
from uuid import UUID
from datetime import datetime, timedelta
from enum import Enum

from src.cortex.core.database import get_neo4j_driver
from src.cortex.models.content import RelationshipType

logger = logging.getLogger(__name__)

# Note: ExtendedRelationshipType is defined below, these dicts will be populated after class definition
DECAY_RATES = {}
INITIAL_STRENGTHS = {}


class ExtendedRelationshipType(str, Enum):
    """
    Extended 11-relationship type system for comprehensive knowledge mapping.
    Maps to biological-inspired neural pathway connections.
    """
    # Hierarchical relationships
    KIND_OF = "kind_of"                    # Taxonomy/is-a relationship
    PART_OF = "part_of"                    # Compositional/has-a relationship

    # Sequential relationships
    PRECEDES = "precedes"                  # Temporal/order relationship

    # Dependency relationships
    DEPENDS_ON = "depends_on"              # Prerequisite/requirement relationship

    # Evidential relationships
    SUPPORTS = "supports"                  # Positive evidence relationship
    CONTRADICTS = "contradicts"            # Negative/conflicting relationship

    # Analogical relationships
    ANALOG_TO = "analog_to"                # Metaphor/similarity relationship
    EXEMPLIFIES = "exemplifies"            # Example/instance relationship

    # Implementation relationships
    IMPLEMENTED_BY = "implemented_by"      # Code/pattern implementation
    MAPS_TO = "maps_to"                    # Synonym/alias relationship

    # Statistical relationships
    CO_OCCURS_WITH = "co_occurs_with"      # Frequent proximity relationship


# Populate decay rates after ExtendedRelationshipType is defined
DECAY_RATES = {
    ExtendedRelationshipType.KIND_OF: 0.005,
    ExtendedRelationshipType.PART_OF: 0.005,
    ExtendedRelationshipType.PRECEDES: 0.01,
    ExtendedRelationshipType.DEPENDS_ON: 0.01,
    ExtendedRelationshipType.SUPPORTS: 0.01,
    ExtendedRelationshipType.CONTRADICTS: 0.01,
    ExtendedRelationshipType.ANALOG_TO: 0.02,
    ExtendedRelationshipType.EXEMPLIFIES: 0.02,
    ExtendedRelationshipType.IMPLEMENTED_BY: 0.005,
    ExtendedRelationshipType.MAPS_TO: 0.005,
    ExtendedRelationshipType.CO_OCCURS_WITH: 0.03,
}

# Populate initial strengths after ExtendedRelationshipType is defined
INITIAL_STRENGTHS = {
    ExtendedRelationshipType.KIND_OF: 0.9,
    ExtendedRelationshipType.PART_OF: 0.9,
    ExtendedRelationshipType.PRECEDES: 0.8,
    ExtendedRelationshipType.DEPENDS_ON: 0.8,
    ExtendedRelationshipType.SUPPORTS: 0.7,
    ExtendedRelationshipType.CONTRADICTS: 0.7,
    ExtendedRelationshipType.ANALOG_TO: 0.6,
    ExtendedRelationshipType.EXEMPLIFIES: 0.6,
    ExtendedRelationshipType.IMPLEMENTED_BY: 0.8,
    ExtendedRelationshipType.MAPS_TO: 0.8,
    ExtendedRelationshipType.CO_OCCURS_WITH: 0.5,
}


class RelationshipStrength:
    """Manages relationship strength and decay calculations"""

    @staticmethod
    def calculate_initial_strength(
        relationship_type: ExtendedRelationshipType,
        confidence: float
    ) -> float:
        """
        Calculate initial relationship strength based on type and confidence.
        Uses centralized INITIAL_STRENGTHS from enhanced_pathway_mechanisms.

        Different relationship types have different base strengths:
        - KIND_OF, PART_OF: Strong (0.8-1.0) - structural relationships
        - PRECEDES, DEPENDS_ON: Medium-Strong (0.7-0.9) - logical relationships
        - SUPPORTS, CONTRADICTS: Medium (0.6-0.8) - evidential relationships
        - ANALOG_TO, EXEMPLIFIES: Medium-Weak (0.5-0.7) - associative relationships
        - IMPLEMENTED_BY, MAPS_TO: Strong (0.7-0.9) - direct mappings
        - CO_OCCURS_WITH: Weak (0.4-0.6) - statistical relationships
        """
        # Direct lookup using ExtendedRelationshipType as key
        base_strength = INITIAL_STRENGTHS.get(relationship_type, 0.7)
        return min(1.0, base_strength * confidence)

    @staticmethod
    def calculate_decay_rate(
        relationship_type: ExtendedRelationshipType
    ) -> float:
        """
        Calculate decay rate based on relationship type.
        Uses centralized DECAY_RATES from enhanced_pathway_mechanisms.

        Different relationship types decay at different rates:
        - Structural (KIND_OF, PART_OF): Slow decay (0.005/day)
        - Logical (PRECEDES, DEPENDS_ON): Medium decay (0.01/day)
        - Evidential (SUPPORTS, CONTRADICTS): Medium decay (0.01/day)
        - Associative (ANALOG_TO, EXEMPLIFIES): Fast decay (0.02/day)
        - Direct mappings (IMPLEMENTED_BY, MAPS_TO): Slow decay (0.005/day)
        - Statistical (CO_OCCURS_WITH): Very fast decay (0.03/day)
        """
        # Direct lookup using ExtendedRelationshipType as key
        return DECAY_RATES.get(relationship_type, 0.01)


class Neo4jRelationshipHandler:
    """
    Handles all 11 relationship types in Neo4j with decay mechanisms.
    Provides comprehensive storage, retrieval, and strength management.
    """

    def __init__(self):
        self.driver = None
        self.strength_calculator = RelationshipStrength()

    async def initialize(self):
        """Initialize Neo4j driver"""
        self.driver = get_neo4j_driver()

    # ==================== Relationship Creation ====================

    async def create_relationship(
        self,
        source_id: str,
        target_id: str,
        relationship_type: ExtendedRelationshipType,
        confidence: float = 0.8,
        metadata: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """
        Create relationship with appropriate strength and decay settings.

        Args:
            source_id: Source concept/entity ID
            target_id: Target concept/entity ID
            relationship_type: One of 11 relationship types
            confidence: Confidence score (0-1)
            metadata: Additional relationship metadata

        Returns:
            Created relationship properties
        """
        initial_strength = self.strength_calculator.calculate_initial_strength(
            relationship_type, confidence
        )
        decay_rate = self.strength_calculator.calculate_decay_rate(relationship_type)

        metadata = metadata or {}
        metadata.update({
            "initial_strength": initial_strength,
            "decay_rate": decay_rate,
            "relationship_type_category": self._get_relationship_category(relationship_type)
        })

        query = f"""
        MATCH (source {{id: $source_id}})
        MATCH (target {{id: $target_id}})
        CREATE (source)-[r:{relationship_type.value.upper()} {{
            strength: $strength,
            confidence: $confidence,
            decay_rate: $decay_rate,
            activation_count: 0,
            created_at: datetime($created_at),
            last_activated: datetime($last_activated),
            metadata: $metadata
        }}]->(target)
        RETURN r
        """

        async with self.driver.session() as session:
            result = await session.run(
                query,
                source_id=source_id,
                target_id=target_id,
                strength=initial_strength,
                confidence=confidence,
                decay_rate=decay_rate,
                created_at=datetime.utcnow().isoformat(),
                last_activated=datetime.utcnow().isoformat(),
                metadata=metadata
            )

            record = await result.single()
            if record:
                relationship = record["r"]
                logger.info(
                    f"Created {relationship_type.value} relationship: "
                    f"{source_id} -> {target_id} (strength: {initial_strength:.2f})"
                )
                return dict(relationship)

        return {}

    # ==================== Specific Relationship Type Creators ====================

    async def create_kind_of(
        self,
        specific_id: str,
        general_id: str,
        confidence: float = 0.9
    ) -> Dict[str, Any]:
        """
        Create taxonomy/is-a relationship.
        Example: "Python" kind_of "Programming Language"
        """
        return await self.create_relationship(
            specific_id,
            general_id,
            ExtendedRelationshipType.KIND_OF,
            confidence,
            {"category": "taxonomy", "direction": "specialization"}
        )

    async def create_part_of(
        self,
        part_id: str,
        whole_id: str,
        confidence: float = 0.9
    ) -> Dict[str, Any]:
        """
        Create compositional/has-a relationship.
        Example: "Chapter" part_of "Book"
        """
        return await self.create_relationship(
            part_id,
            whole_id,
            ExtendedRelationshipType.PART_OF,
            confidence,
            {"category": "compositional", "direction": "aggregation"}
        )

    async def create_precedes(
        self,
        earlier_id: str,
        later_id: str,
        confidence: float = 0.8
    ) -> Dict[str, Any]:
        """
        Create temporal/order relationship.
        Example: "Planning" precedes "Implementation"
        """
        return await self.create_relationship(
            earlier_id,
            later_id,
            ExtendedRelationshipType.PRECEDES,
            confidence,
            {"category": "temporal", "direction": "sequence"}
        )

    async def create_depends_on(
        self,
        dependent_id: str,
        dependency_id: str,
        confidence: float = 0.8
    ) -> Dict[str, Any]:
        """
        Create prerequisite/requirement relationship.
        Example: "Advanced Math" depends_on "Basic Math"
        """
        return await self.create_relationship(
            dependent_id,
            dependency_id,
            ExtendedRelationshipType.DEPENDS_ON,
            confidence,
            {"category": "dependency", "direction": "requirement"}
        )

    async def create_supports(
        self,
        evidence_id: str,
        claim_id: str,
        confidence: float = 0.7
    ) -> Dict[str, Any]:
        """
        Create positive evidence relationship.
        Example: "Study Results" supports "Hypothesis"
        """
        return await self.create_relationship(
            evidence_id,
            claim_id,
            ExtendedRelationshipType.SUPPORTS,
            confidence,
            {"category": "evidential", "polarity": "positive"}
        )

    async def create_contradicts(
        self,
        conflicting_id: str,
        original_id: str,
        confidence: float = 0.7
    ) -> Dict[str, Any]:
        """
        Create negative/conflicting relationship.
        Example: "New Evidence" contradicts "Old Theory"
        """
        return await self.create_relationship(
            conflicting_id,
            original_id,
            ExtendedRelationshipType.CONTRADICTS,
            confidence,
            {"category": "evidential", "polarity": "negative"}
        )

    async def create_analog_to(
        self,
        source_id: str,
        target_id: str,
        confidence: float = 0.6
    ) -> Dict[str, Any]:
        """
        Create metaphor/similarity relationship.
        Example: "Brain" analog_to "Computer"
        """
        return await self.create_relationship(
            source_id,
            target_id,
            ExtendedRelationshipType.ANALOG_TO,
            confidence,
            {"category": "analogical", "bidirectional": True}
        )

    async def create_exemplifies(
        self,
        example_id: str,
        concept_id: str,
        confidence: float = 0.6
    ) -> Dict[str, Any]:
        """
        Create example/instance relationship.
        Example: "Tesla Model 3" exemplifies "Electric Vehicle"
        """
        return await self.create_relationship(
            example_id,
            concept_id,
            ExtendedRelationshipType.EXEMPLIFIES,
            confidence,
            {"category": "exemplification", "direction": "instantiation"}
        )

    async def create_implemented_by(
        self,
        concept_id: str,
        implementation_id: str,
        confidence: float = 0.8
    ) -> Dict[str, Any]:
        """
        Create code/pattern implementation relationship.
        Example: "Sorting Algorithm" implemented_by "QuickSort Function"
        """
        return await self.create_relationship(
            concept_id,
            implementation_id,
            ExtendedRelationshipType.IMPLEMENTED_BY,
            confidence,
            {"category": "implementation", "direction": "realization"}
        )

    async def create_maps_to(
        self,
        term_id: str,
        synonym_id: str,
        confidence: float = 0.8
    ) -> Dict[str, Any]:
        """
        Create synonym/alias relationship.
        Example: "ML" maps_to "Machine Learning"
        """
        return await self.create_relationship(
            term_id,
            synonym_id,
            ExtendedRelationshipType.MAPS_TO,
            confidence,
            {"category": "mapping", "bidirectional": True}
        )

    async def create_co_occurs_with(
        self,
        concept1_id: str,
        concept2_id: str,
        occurrence_count: int = 1,
        confidence: float = 0.5
    ) -> Dict[str, Any]:
        """
        Create frequent proximity relationship.
        Example: "Machine" co_occurs_with "Learning"
        """
        return await self.create_relationship(
            concept1_id,
            concept2_id,
            ExtendedRelationshipType.CO_OCCURS_WITH,
            confidence,
            {
                "category": "statistical",
                "occurrence_count": occurrence_count,
                "bidirectional": True
            }
        )

    # ==================== Relationship Querying ====================

    async def get_relationships_by_type(
        self,
        concept_id: str,
        relationship_type: ExtendedRelationshipType,
        direction: str = "outgoing"
    ) -> List[Dict[str, Any]]:
        """
        Get all relationships of a specific type for a concept.

        Args:
            concept_id: Concept ID
            relationship_type: Relationship type to filter
            direction: "outgoing", "incoming", or "both"

        Returns:
            List of relationship data
        """
        if direction == "outgoing":
            query = f"""
            MATCH (source {{id: $concept_id}})-[r:{relationship_type.value.upper()}]->(target)
            RETURN r, target
            """
        elif direction == "incoming":
            query = f"""
            MATCH (source)-[r:{relationship_type.value.upper()}]->(target {{id: $concept_id}})
            RETURN r, source
            """
        else:  # both
            query = f"""
            MATCH (source {{id: $concept_id}})-[r:{relationship_type.value.upper()}]-(target)
            RETURN r, target
            """

        async with self.driver.session() as session:
            result = await session.run(query, concept_id=concept_id)
            relationships = []

            async for record in result:
                relationships.append({
                    "relationship": dict(record["r"]),
                    "target" if direction != "incoming" else "source": dict(record.get("target") or record.get("source"))
                })

            return relationships

    # ==================== Decay Management ====================

    async def apply_temporal_decay(self, relationship_id: str) -> float:
        """
        Apply time-based decay to relationship strength.

        Args:
            relationship_id: Relationship ID

        Returns:
            New strength value
        """
        query = """
        MATCH ()-[r]->()
        WHERE id(r) = $relationship_id
        WITH r, duration.between(datetime(r.last_activated), datetime()).days AS days_inactive
        SET r.strength = CASE
            WHEN r.strength - (r.decay_rate * days_inactive) > 0.1
            THEN r.strength - (r.decay_rate * days_inactive)
            ELSE 0.1
        END
        RETURN r.strength AS new_strength
        """

        async with self.driver.session() as session:
            result = await session.run(query, relationship_id=relationship_id)
            record = await result.single()
            return record["new_strength"] if record else 0.0

    async def strengthen_relationship(
        self,
        relationship_id: str,
        boost: float = 0.1
    ) -> float:
        """
        Strengthen relationship through usage (Hebbian learning).

        Args:
            relationship_id: Relationship ID
            boost: Strength boost amount

        Returns:
            New strength value
        """
        query = """
        MATCH ()-[r]->()
        WHERE id(r) = $relationship_id
        SET r.strength = CASE
            WHEN r.strength + $boost <= 1.0
            THEN r.strength + $boost
            ELSE 1.0
        END,
        r.activation_count = r.activation_count + 1,
        r.last_activated = datetime()
        RETURN r.strength AS new_strength
        """

        async with self.driver.session() as session:
            result = await session.run(query, relationship_id=relationship_id, boost=boost)
            record = await result.single()
            return record["new_strength"] if record else 0.0

    # ==================== Utility Methods ====================

    def _get_relationship_category(self, relationship_type: ExtendedRelationshipType) -> str:
        """Get high-level category for relationship type"""
        categories = {
            ExtendedRelationshipType.KIND_OF: "hierarchical",
            ExtendedRelationshipType.PART_OF: "hierarchical",
            ExtendedRelationshipType.PRECEDES: "sequential",
            ExtendedRelationshipType.DEPENDS_ON: "dependency",
            ExtendedRelationshipType.SUPPORTS: "evidential",
            ExtendedRelationshipType.CONTRADICTS: "evidential",
            ExtendedRelationshipType.ANALOG_TO: "analogical",
            ExtendedRelationshipType.EXEMPLIFIES: "analogical",
            ExtendedRelationshipType.IMPLEMENTED_BY: "implementation",
            ExtendedRelationshipType.MAPS_TO: "implementation",
            ExtendedRelationshipType.CO_OCCURS_WITH: "statistical",
        }
        return categories.get(relationship_type, "general")


# Global relationship handler instance
neo4j_relationship_handler = Neo4jRelationshipHandler()


async def get_relationship_handler() -> Neo4jRelationshipHandler:
    """Get Neo4j relationship handler instance"""
    if not neo4j_relationship_handler.driver:
        await neo4j_relationship_handler.initialize()
    return neo4j_relationship_handler
