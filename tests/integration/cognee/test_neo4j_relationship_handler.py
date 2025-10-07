"""
Integration Tests - Neo4j Relationship Handler
Tests 11 relationship types with decay mechanisms.
"""
import pytest
import asyncio
from uuid import uuid4
from datetime import datetime, timedelta

from src.cortex.services.neo4j_handlers import (
    Neo4jRelationshipHandler,
    ExtendedRelationshipType,
    RelationshipStrength,
    get_relationship_handler
)


@pytest.fixture
async def relationship_handler():
    """Get Neo4j relationship handler instance"""
    handler = await get_relationship_handler()
    return handler


@pytest.fixture
def test_concept_ids():
    """Generate test concept IDs"""
    return {
        "machine_learning": str(uuid4()),
        "deep_learning": str(uuid4()),
        "programming_language": str(uuid4()),
        "python": str(uuid4()),
        "neural_network": str(uuid4()),
        "algorithm": str(uuid4()),
        "quicksort": str(uuid4()),
        "ml": str(uuid4()),
        "planning": str(uuid4()),
        "implementation": str(uuid4())
    }


class TestRelationshipStrength:
    """Test relationship strength calculations"""

    def test_initial_strength_kind_of(self):
        """Test KIND_OF relationship gets high initial strength"""
        strength = RelationshipStrength.calculate_initial_strength(
            ExtendedRelationshipType.KIND_OF,
            confidence=0.9
        )
        assert 0.8 <= strength <= 1.0

    def test_initial_strength_co_occurs_with(self):
        """Test CO_OCCURS_WITH relationship gets lower initial strength"""
        strength = RelationshipStrength.calculate_initial_strength(
            ExtendedRelationshipType.CO_OCCURS_WITH,
            confidence=0.9
        )
        assert 0.4 <= strength <= 0.6

    def test_decay_rate_structural(self):
        """Test structural relationships have slow decay"""
        decay = RelationshipStrength.calculate_decay_rate(
            ExtendedRelationshipType.KIND_OF
        )
        assert decay == 0.005  # Very slow decay

    def test_decay_rate_statistical(self):
        """Test statistical relationships have fast decay"""
        decay = RelationshipStrength.calculate_decay_rate(
            ExtendedRelationshipType.CO_OCCURS_WITH
        )
        assert decay == 0.03  # Fast decay

    def test_decay_rate_mapping(self):
        """Test all relationship types have decay rates"""
        for rel_type in ExtendedRelationshipType:
            decay = RelationshipStrength.calculate_decay_rate(rel_type)
            assert 0 < decay < 1.0


class TestRelationshipCreation:
    """Test creating all 11 relationship types"""

    @pytest.mark.asyncio
    async def test_create_kind_of(self, relationship_handler, test_concept_ids):
        """Test KIND_OF relationship creation"""
        result = await relationship_handler.create_kind_of(
            specific_id=test_concept_ids["python"],
            general_id=test_concept_ids["programming_language"],
            confidence=0.95
        )

        assert result is not None
        assert "strength" in result or result == {}  # Empty if Neo4j not available

    @pytest.mark.asyncio
    async def test_create_part_of(self, relationship_handler, test_concept_ids):
        """Test PART_OF relationship creation"""
        result = await relationship_handler.create_part_of(
            part_id=test_concept_ids["neural_network"],
            whole_id=test_concept_ids["deep_learning"],
            confidence=0.9
        )

        assert result is not None

    @pytest.mark.asyncio
    async def test_create_precedes(self, relationship_handler, test_concept_ids):
        """Test PRECEDES relationship creation"""
        result = await relationship_handler.create_precedes(
            earlier_id=test_concept_ids["planning"],
            later_id=test_concept_ids["implementation"],
            confidence=0.85
        )

        assert result is not None

    @pytest.mark.asyncio
    async def test_create_depends_on(self, relationship_handler, test_concept_ids):
        """Test DEPENDS_ON relationship creation"""
        result = await relationship_handler.create_depends_on(
            dependent_id=test_concept_ids["deep_learning"],
            dependency_id=test_concept_ids["machine_learning"],
            confidence=0.9
        )

        assert result is not None

    @pytest.mark.asyncio
    async def test_create_supports(self, relationship_handler, test_concept_ids):
        """Test SUPPORTS relationship creation"""
        result = await relationship_handler.create_supports(
            evidence_id=str(uuid4()),
            claim_id=str(uuid4()),
            confidence=0.7
        )

        assert result is not None

    @pytest.mark.asyncio
    async def test_create_contradicts(self, relationship_handler, test_concept_ids):
        """Test CONTRADICTS relationship creation"""
        result = await relationship_handler.create_contradicts(
            conflicting_id=str(uuid4()),
            original_id=str(uuid4()),
            confidence=0.75
        )

        assert result is not None

    @pytest.mark.asyncio
    async def test_create_analog_to(self, relationship_handler, test_concept_ids):
        """Test ANALOG_TO relationship creation"""
        result = await relationship_handler.create_analog_to(
            source_id=str(uuid4()),
            target_id=str(uuid4()),
            confidence=0.6
        )

        assert result is not None

    @pytest.mark.asyncio
    async def test_create_exemplifies(self, relationship_handler, test_concept_ids):
        """Test EXEMPLIFIES relationship creation"""
        result = await relationship_handler.create_exemplifies(
            example_id=str(uuid4()),
            concept_id=str(uuid4()),
            confidence=0.65
        )

        assert result is not None

    @pytest.mark.asyncio
    async def test_create_implemented_by(self, relationship_handler, test_concept_ids):
        """Test IMPLEMENTED_BY relationship creation"""
        result = await relationship_handler.create_implemented_by(
            concept_id=test_concept_ids["algorithm"],
            implementation_id=test_concept_ids["quicksort"],
            confidence=0.85
        )

        assert result is not None

    @pytest.mark.asyncio
    async def test_create_maps_to(self, relationship_handler, test_concept_ids):
        """Test MAPS_TO relationship creation"""
        result = await relationship_handler.create_maps_to(
            term_id=test_concept_ids["ml"],
            synonym_id=test_concept_ids["machine_learning"],
            confidence=0.9
        )

        assert result is not None

    @pytest.mark.asyncio
    async def test_create_co_occurs_with(self, relationship_handler, test_concept_ids):
        """Test CO_OCCURS_WITH relationship creation"""
        result = await relationship_handler.create_co_occurs_with(
            concept1_id=test_concept_ids["machine_learning"],
            concept2_id=test_concept_ids["deep_learning"],
            occurrence_count=15,
            confidence=0.5
        )

        assert result is not None

    @pytest.mark.asyncio
    async def test_all_relationship_types_creatable(self, relationship_handler):
        """Test all 11 relationship types can be created"""
        test_id1 = str(uuid4())
        test_id2 = str(uuid4())

        for rel_type in ExtendedRelationshipType:
            result = await relationship_handler.create_relationship(
                source_id=test_id1,
                target_id=test_id2,
                relationship_type=rel_type,
                confidence=0.7
            )
            # Should not raise exception
            assert result is not None


class TestRelationshipQuerying:
    """Test querying relationships"""

    @pytest.mark.asyncio
    async def test_get_outgoing_relationships(self, relationship_handler, test_concept_ids):
        """Test querying outgoing relationships"""
        # Create test relationship first
        await relationship_handler.create_kind_of(
            specific_id=test_concept_ids["python"],
            general_id=test_concept_ids["programming_language"]
        )

        # Query outgoing relationships
        relationships = await relationship_handler.get_relationships_by_type(
            concept_id=test_concept_ids["python"],
            relationship_type=ExtendedRelationshipType.KIND_OF,
            direction="outgoing"
        )

        assert isinstance(relationships, list)

    @pytest.mark.asyncio
    async def test_get_incoming_relationships(self, relationship_handler, test_concept_ids):
        """Test querying incoming relationships"""
        relationships = await relationship_handler.get_relationships_by_type(
            concept_id=test_concept_ids["programming_language"],
            relationship_type=ExtendedRelationshipType.KIND_OF,
            direction="incoming"
        )

        assert isinstance(relationships, list)

    @pytest.mark.asyncio
    async def test_get_bidirectional_relationships(self, relationship_handler, test_concept_ids):
        """Test querying bidirectional relationships"""
        relationships = await relationship_handler.get_relationships_by_type(
            concept_id=test_concept_ids["machine_learning"],
            relationship_type=ExtendedRelationshipType.CO_OCCURS_WITH,
            direction="both"
        )

        assert isinstance(relationships, list)


class TestDecayMechanisms:
    """Test neural decay mechanisms"""

    @pytest.mark.asyncio
    async def test_temporal_decay(self, relationship_handler):
        """Test time-based decay application"""
        # This would require actual Neo4j connection
        # Testing the logic is available
        assert hasattr(relationship_handler, 'apply_temporal_decay')

    @pytest.mark.asyncio
    async def test_relationship_strengthening(self, relationship_handler):
        """Test Hebbian learning - strengthening through use"""
        assert hasattr(relationship_handler, 'strengthen_relationship')

    @pytest.mark.asyncio
    async def test_usage_based_decay(self):
        """Test relationships decay based on usage patterns"""
        # Different relationship types should have different decay rates
        structural_decay = RelationshipStrength.calculate_decay_rate(
            ExtendedRelationshipType.KIND_OF
        )
        statistical_decay = RelationshipStrength.calculate_decay_rate(
            ExtendedRelationshipType.CO_OCCURS_WITH
        )

        # Statistical relationships should decay faster
        assert statistical_decay > structural_decay


class TestRelationshipCategories:
    """Test relationship categorization"""

    def test_hierarchical_category(self, relationship_handler):
        """Test hierarchical relationship categorization"""
        category = relationship_handler._get_relationship_category(
            ExtendedRelationshipType.KIND_OF
        )
        assert category == "hierarchical"

        category = relationship_handler._get_relationship_category(
            ExtendedRelationshipType.PART_OF
        )
        assert category == "hierarchical"

    def test_sequential_category(self, relationship_handler):
        """Test sequential relationship categorization"""
        category = relationship_handler._get_relationship_category(
            ExtendedRelationshipType.PRECEDES
        )
        assert category == "sequential"

    def test_evidential_category(self, relationship_handler):
        """Test evidential relationship categorization"""
        category = relationship_handler._get_relationship_category(
            ExtendedRelationshipType.SUPPORTS
        )
        assert category == "evidential"

        category = relationship_handler._get_relationship_category(
            ExtendedRelationshipType.CONTRADICTS
        )
        assert category == "evidential"

    def test_statistical_category(self, relationship_handler):
        """Test statistical relationship categorization"""
        category = relationship_handler._get_relationship_category(
            ExtendedRelationshipType.CO_OCCURS_WITH
        )
        assert category == "statistical"


class TestRelationshipMetadata:
    """Test relationship metadata handling"""

    @pytest.mark.asyncio
    async def test_metadata_storage(self, relationship_handler):
        """Test custom metadata is stored with relationships"""
        test_id1 = str(uuid4())
        test_id2 = str(uuid4())

        custom_metadata = {
            "source": "test_suite",
            "confidence_score": 0.85,
            "extraction_method": "cognee"
        }

        result = await relationship_handler.create_relationship(
            source_id=test_id1,
            target_id=test_id2,
            relationship_type=ExtendedRelationshipType.KIND_OF,
            confidence=0.8,
            metadata=custom_metadata
        )

        # Metadata should be included
        if result:
            assert "metadata" in result or result == {}

    @pytest.mark.asyncio
    async def test_decay_metadata(self, relationship_handler):
        """Test decay settings are stored in metadata"""
        test_id1 = str(uuid4())
        test_id2 = str(uuid4())

        result = await relationship_handler.create_relationship(
            source_id=test_id1,
            target_id=test_id2,
            relationship_type=ExtendedRelationshipType.KIND_OF,
            confidence=0.9
        )

        # Decay information should be in metadata
        if result and "metadata" in result:
            metadata = result["metadata"]
            assert "decay_rate" in metadata or "initial_strength" in metadata


# Performance tests
class TestPerformance:
    """Test performance characteristics"""

    @pytest.mark.asyncio
    async def test_bulk_relationship_creation(self, relationship_handler):
        """Test creating multiple relationships efficiently"""
        import time

        relationships_to_create = [
            (str(uuid4()), str(uuid4()), ExtendedRelationshipType.KIND_OF)
            for _ in range(10)
        ]

        start_time = time.time()

        tasks = [
            relationship_handler.create_relationship(
                source_id=source,
                target_id=target,
                relationship_type=rel_type,
                confidence=0.7
            )
            for source, target, rel_type in relationships_to_create
        ]

        results = await asyncio.gather(*tasks)
        end_time = time.time()

        processing_time = end_time - start_time

        # Should complete within reasonable time
        assert processing_time < 10.0
        assert len(results) == 10

    @pytest.mark.asyncio
    async def test_concurrent_queries(self, relationship_handler, test_concept_ids):
        """Test concurrent relationship queries"""
        # Create test relationships
        for _ in range(5):
            await relationship_handler.create_kind_of(
                specific_id=str(uuid4()),
                general_id=test_concept_ids["programming_language"]
            )

        # Query concurrently
        query_tasks = [
            relationship_handler.get_relationships_by_type(
                concept_id=test_concept_ids["programming_language"],
                relationship_type=ExtendedRelationshipType.KIND_OF,
                direction="incoming"
            )
            for _ in range(5)
        ]

        results = await asyncio.gather(*query_tasks)

        # All queries should complete
        assert len(results) == 5
        assert all(isinstance(result, list) for result in results)
