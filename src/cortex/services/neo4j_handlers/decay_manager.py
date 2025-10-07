"""
Neural Decay Manager for Neo4j Knowledge Graph
Manages biological-inspired decay mechanisms for all 11 relationship types.
"""
import logging
from typing import Dict, List, Any, Optional
from datetime import datetime, timedelta
from uuid import UUID

from src.cortex.core.database import get_neo4j_driver
from .relationship_handler import ExtendedRelationshipType

logger = logging.getLogger(__name__)


class DecayManager:
    """
    Manages neural decay for all relationship types.
    Implements 4 decay mechanisms:
    1. Temporal decay (time-based weakening)
    2. Usage-based strengthening (Hebbian learning)
    3. Semantic decay (relevance-based)
    4. Confidence decay (uncertainty-based)
    """

    # Decay rates by relationship type (per day)
    DECAY_RATES = {
        ExtendedRelationshipType.KIND_OF: 0.005,          # Slow decay
        ExtendedRelationshipType.PART_OF: 0.005,
        ExtendedRelationshipType.PRECEDES: 0.01,          # Medium decay
        ExtendedRelationshipType.DEPENDS_ON: 0.01,
        ExtendedRelationshipType.SUPPORTS: 0.01,
        ExtendedRelationshipType.CONTRADICTS: 0.01,
        ExtendedRelationshipType.ANALOG_TO: 0.02,         # Fast decay
        ExtendedRelationshipType.EXEMPLIFIES: 0.02,
        ExtendedRelationshipType.IMPLEMENTED_BY: 0.005,   # Slow decay
        ExtendedRelationshipType.MAPS_TO: 0.005,
        ExtendedRelationshipType.CO_OCCURS_WITH: 0.03,    # Very fast decay
    }

    # Minimum strength threshold (below this, relationship is considered weak)
    MIN_STRENGTH = 0.1

    # Hebbian learning boost amount
    DEFAULT_BOOST = 0.1

    def __init__(self):
        self.driver = None

    async def initialize(self):
        """Initialize Neo4j driver"""
        self.driver = get_neo4j_driver()

    # ==================== Temporal Decay ====================

    async def apply_temporal_decay_batch(
        self,
        batch_size: int = 1000,
        min_days_inactive: int = 1
    ) -> Dict[str, int]:
        """
        Apply temporal decay to all relationships in batches.

        Performance target: <2s for 10k relationships

        Args:
            batch_size: Number of relationships to process per transaction
            min_days_inactive: Minimum days of inactivity before applying decay

        Returns:
            Dictionary mapping relationship types to update counts
        """
        query = """
        MATCH ()-[r]->()
        WHERE r.last_activated < datetime() - duration({days: $min_days_inactive})
        WITH r,
             type(r) AS rel_type,
             duration.between(datetime(r.last_activated), datetime()).days AS days_inactive
        WHERE days_inactive > 0

        // Calculate decay based on relationship type
        WITH r, rel_type, days_inactive,
             CASE type(r)
                WHEN 'KIND_OF' THEN 0.005
                WHEN 'PART_OF' THEN 0.005
                WHEN 'PRECEDES' THEN 0.01
                WHEN 'DEPENDS_ON' THEN 0.01
                WHEN 'SUPPORTS' THEN 0.01
                WHEN 'CONTRADICTS' THEN 0.01
                WHEN 'ANALOG_TO' THEN 0.02
                WHEN 'EXEMPLIFIES' THEN 0.02
                WHEN 'IMPLEMENTED_BY' THEN 0.005
                WHEN 'MAPS_TO' THEN 0.005
                WHEN 'CO_OCCURS_WITH' THEN 0.03
                ELSE 0.01
             END AS decay_rate

        // Apply decay (minimum strength: 0.1)
        SET r.strength = CASE
            WHEN r.strength - (decay_rate * days_inactive) > $min_strength
            THEN r.strength - (decay_rate * days_inactive)
            ELSE $min_strength
        END,
        r.last_decay_applied = datetime()

        RETURN type(r) AS relationship_type, count(r) AS updated_count
        """

        async with self.driver.session() as session:
            result = await session.run(
                query,
                min_days_inactive=min_days_inactive,
                min_strength=self.MIN_STRENGTH
            )

            decay_stats = {}
            async for record in result:
                rel_type = record["relationship_type"]
                count = record["updated_count"]
                decay_stats[rel_type] = count
                logger.info(f"Applied decay to {count} {rel_type} relationships")

            total_updated = sum(decay_stats.values())
            logger.info(f"Temporal decay complete: {total_updated} relationships updated")

            return decay_stats

    async def apply_decay_to_concept_relationships(
        self,
        concept_id: str,
        days_inactive: int = 7
    ) -> Dict[str, Any]:
        """
        Apply decay to all relationships connected to a specific concept.

        Args:
            concept_id: Concept ID
            days_inactive: Days of inactivity threshold

        Returns:
            Decay statistics
        """
        query = """
        MATCH (c:Concept {id: $concept_id})-[r]-(other)
        WHERE r.last_activated < datetime() - duration({days: $days_inactive})
        WITH r, type(r) AS rel_type,
             duration.between(datetime(r.last_activated), datetime()).days AS days_elapsed,
             CASE type(r)
                WHEN 'KIND_OF' THEN 0.005
                WHEN 'PART_OF' THEN 0.005
                WHEN 'PRECEDES' THEN 0.01
                WHEN 'DEPENDS_ON' THEN 0.01
                WHEN 'SUPPORTS' THEN 0.01
                WHEN 'CONTRADICTS' THEN 0.01
                WHEN 'ANALOG_TO' THEN 0.02
                WHEN 'EXEMPLIFIES' THEN 0.02
                WHEN 'IMPLEMENTED_BY' THEN 0.005
                WHEN 'MAPS_TO' THEN 0.005
                WHEN 'CO_OCCURS_WITH' THEN 0.03
                ELSE 0.01
             END AS decay_rate

        SET r.strength = CASE
            WHEN r.strength - (decay_rate * days_elapsed) > $min_strength
            THEN r.strength - (decay_rate * days_elapsed)
            ELSE $min_strength
        END,
        r.last_decay_applied = datetime()

        RETURN count(r) AS updated_count,
               avg(r.strength) AS avg_strength,
               min(r.strength) AS min_strength
        """

        async with self.driver.session() as session:
            result = await session.run(
                query,
                concept_id=concept_id,
                days_inactive=days_inactive,
                min_strength=self.MIN_STRENGTH
            )

            record = await result.single()
            if record:
                return {
                    "updated_count": record["updated_count"],
                    "avg_strength": round(record["avg_strength"], 4) if record["avg_strength"] else 0.0,
                    "min_strength": round(record["min_strength"], 4) if record["min_strength"] else 0.0
                }

            return {"updated_count": 0, "avg_strength": 0.0, "min_strength": 0.0}

    # ==================== Hebbian Learning (Usage-Based Strengthening) ====================

    async def strengthen_on_access(
        self,
        relationship_id: str,
        boost: float = None
    ) -> float:
        """
        Hebbian learning: strengthen pathway when accessed.
        "Neurons that fire together, wire together"

        Performance target: <50ms

        Args:
            relationship_id: Relationship ID
            boost: Strength boost amount (default: 0.1)

        Returns:
            New strength value
        """
        boost = boost if boost is not None else self.DEFAULT_BOOST

        query = """
        MATCH ()-[r]->()
        WHERE id(r) = $rel_id

        // Apply strength boost (max: 1.0)
        SET r.strength = CASE
            WHEN r.strength + $boost <= 1.0
            THEN r.strength + $boost
            ELSE 1.0
        END,
        r.activation_count = r.activation_count + 1,
        r.last_activated = datetime()

        RETURN r.strength AS new_strength, type(r) AS rel_type
        """

        async with self.driver.session() as session:
            result = await session.run(query, rel_id=relationship_id, boost=boost)
            record = await result.single()

            if record:
                new_strength = record["new_strength"]
                rel_type = record["rel_type"]
                logger.debug(
                    f"Strengthened {rel_type} relationship: "
                    f"id={relationship_id}, new_strength={new_strength:.3f}"
                )
                return new_strength

            logger.warning(f"Relationship not found for strengthening: {relationship_id}")
            return 0.0

    async def strengthen_path(
        self,
        start_id: str,
        end_id: str,
        boost: float = None
    ) -> int:
        """
        Strengthen all relationships along a path (e.g., after successful query).

        Args:
            start_id: Start concept ID
            end_id: End concept ID
            boost: Strength boost per relationship

        Returns:
            Number of relationships strengthened
        """
        boost = boost if boost is not None else self.DEFAULT_BOOST

        query = """
        MATCH path = shortestPath((start:Concept {id: $start_id})-[*..5]-(end:Concept {id: $end_id}))
        UNWIND relationships(path) AS r

        SET r.strength = CASE
            WHEN r.strength + $boost <= 1.0
            THEN r.strength + $boost
            ELSE 1.0
        END,
        r.activation_count = r.activation_count + 1,
        r.last_activated = datetime()

        RETURN count(r) AS strengthened_count
        """

        async with self.driver.session() as session:
            result = await session.run(
                query,
                start_id=start_id,
                end_id=end_id,
                boost=boost
            )

            record = await result.single()
            count = record["strengthened_count"] if record else 0

            if count > 0:
                logger.info(
                    f"Strengthened path: {start_id} → {end_id}, "
                    f"{count} relationships boosted"
                )

            return count

    # ==================== Semantic Decay ====================

    async def apply_semantic_decay(
        self,
        concept_id: str,
        semantic_threshold: float = 0.5
    ) -> Dict[str, Any]:
        """
        Weaken relationships with low semantic relevance.
        Uses Qdrant similarity scores to determine relevance.

        Args:
            concept_id: Concept ID
            semantic_threshold: Minimum similarity threshold (0-1)

        Returns:
            Decay statistics
        """
        # This requires Qdrant integration
        # Placeholder implementation showing the pattern
        query = """
        MATCH (c:Concept {id: $concept_id})-[r]-(related)
        WHERE r.semantic_similarity IS NOT NULL
          AND r.semantic_similarity < $threshold

        // Apply semantic decay (more aggressive than temporal)
        SET r.strength = CASE
            WHEN r.strength * r.semantic_similarity > $min_strength
            THEN r.strength * r.semantic_similarity
            ELSE $min_strength
        END,
        r.last_decay_applied = datetime(),
        r.decay_reason = 'semantic_drift'

        RETURN count(r) AS updated_count,
               avg(r.strength) AS avg_strength
        """

        async with self.driver.session() as session:
            result = await session.run(
                query,
                concept_id=concept_id,
                threshold=semantic_threshold,
                min_strength=self.MIN_STRENGTH
            )

            record = await result.single()
            if record:
                return {
                    "updated_count": record["updated_count"],
                    "avg_strength": round(record["avg_strength"], 4) if record["avg_strength"] else 0.0
                }

            return {"updated_count": 0, "avg_strength": 0.0}

    # ==================== Confidence Decay ====================

    async def apply_confidence_decay(
        self,
        min_confidence: float = 0.3
    ) -> Dict[str, int]:
        """
        Decay relationships with low confidence scores.
        Low-confidence relationships decay faster.

        Args:
            min_confidence: Confidence threshold

        Returns:
            Statistics by relationship type
        """
        query = """
        MATCH ()-[r]->()
        WHERE r.confidence < $min_confidence

        // Apply confidence-based decay multiplier
        WITH r, type(r) AS rel_type,
             (1.0 - r.confidence) AS confidence_penalty

        SET r.strength = CASE
            WHEN r.strength * (1.0 - confidence_penalty * 0.5) > $min_strength
            THEN r.strength * (1.0 - confidence_penalty * 0.5)
            ELSE $min_strength
        END,
        r.last_decay_applied = datetime(),
        r.decay_reason = 'low_confidence'

        RETURN type(r) AS relationship_type, count(r) AS updated_count
        """

        async with self.driver.session() as session:
            result = await session.run(
                query,
                min_confidence=min_confidence,
                min_strength=self.MIN_STRENGTH
            )

            decay_stats = {}
            async for record in result:
                decay_stats[record["relationship_type"]] = record["updated_count"]

            return decay_stats

    # ==================== Maintenance ====================

    async def prune_weak_relationships(
        self,
        strength_threshold: float = 0.2,
        min_age_days: int = 30
    ) -> int:
        """
        Remove relationships that have decayed below threshold.

        Args:
            strength_threshold: Minimum strength to keep
            min_age_days: Minimum age before pruning

        Returns:
            Number of relationships pruned
        """
        query = """
        MATCH ()-[r]->()
        WHERE r.strength < $threshold
          AND r.created_at < datetime() - duration({days: $min_age_days})

        WITH r, type(r) AS rel_type, id(r) AS rel_id
        DELETE r

        RETURN count(rel_id) AS pruned_count
        """

        async with self.driver.session() as session:
            result = await session.run(
                query,
                threshold=strength_threshold,
                min_age_days=min_age_days
            )

            record = await result.single()
            pruned = record["pruned_count"] if record else 0

            if pruned > 0:
                logger.warning(
                    f"Pruned {pruned} weak relationships "
                    f"(strength < {strength_threshold}, age > {min_age_days} days)"
                )

            return pruned

    async def get_decay_statistics(self) -> Dict[str, Any]:
        """
        Get comprehensive decay statistics for monitoring.

        Returns:
            Statistics including strength distribution, decay rates, etc.
        """
        query = """
        // Overall statistics
        MATCH ()-[r]->()
        WITH
            count(r) AS total_relationships,
            avg(r.strength) AS avg_strength,
            min(r.strength) AS min_strength,
            max(r.strength) AS max_strength,
            collect(type(r)) AS all_types

        // Strength distribution
        UNWIND all_types AS rel_type
        MATCH ()-[r]->()
        WHERE type(r) = rel_type

        RETURN {
            total_relationships: total_relationships,
            avg_strength: avg_strength,
            min_strength: min_strength,
            max_strength: max_strength,
            by_type: collect({
                type: rel_type,
                count: count(r),
                avg_strength: avg(r.strength),
                weak_count: sum(CASE WHEN r.strength < 0.3 THEN 1 ELSE 0 END)
            })
        } AS statistics
        """

        async with self.driver.session() as session:
            result = await session.run(query)
            record = await result.single()

            if record:
                stats = record["statistics"]
                return {
                    "total_relationships": stats["total_relationships"],
                    "avg_strength": round(stats["avg_strength"], 4),
                    "min_strength": round(stats["min_strength"], 4),
                    "max_strength": round(stats["max_strength"], 4),
                    "by_type": stats["by_type"],
                    "health_status": self._calculate_health_status(stats["avg_strength"])
                }

            return {}

    def _calculate_health_status(self, avg_strength: float) -> str:
        """Calculate overall graph health based on average strength"""
        if avg_strength >= 0.6:
            return "healthy"
        elif avg_strength >= 0.4:
            return "degrading"
        else:
            return "critical"

    # ==================== Batch Operations ====================

    async def apply_all_decay_mechanisms(
        self,
        temporal: bool = True,
        semantic: bool = False,
        confidence: bool = True
    ) -> Dict[str, Any]:
        """
        Apply all decay mechanisms in a single batch operation.

        Args:
            temporal: Apply temporal decay
            semantic: Apply semantic decay (requires Qdrant)
            confidence: Apply confidence decay

        Returns:
            Comprehensive decay statistics
        """
        results = {}

        if temporal:
            logger.info("Applying temporal decay...")
            results["temporal"] = await self.apply_temporal_decay_batch()

        if confidence:
            logger.info("Applying confidence decay...")
            results["confidence"] = await self.apply_confidence_decay()

        if semantic:
            logger.info("Applying semantic decay...")
            # Would require Qdrant integration
            results["semantic"] = {"message": "Requires Qdrant integration"}

        # Get final statistics
        results["statistics"] = await self.get_decay_statistics()

        return results


# Global decay manager instance
decay_manager = DecayManager()


async def get_decay_manager() -> DecayManager:
    """Get initialized decay manager instance"""
    if not decay_manager.driver:
        await decay_manager.initialize()
    return decay_manager
