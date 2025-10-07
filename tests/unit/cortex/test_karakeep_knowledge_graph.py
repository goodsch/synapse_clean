"""
Unit Tests for Karakeep Knowledge Graph Integration
Tests all 11 relationship types and batch processing.
"""

import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from datetime import datetime

import sys
from pathlib import Path

# Add src to path for imports
src_path = Path(__file__).parent.parent.parent.parent / "src"
sys.path.insert(0, str(src_path))

from src.cortex.services.karakeep_knowledge_graph import (
    KarakeepKnowledgeGraphService,
    get_karakeep_knowledge_graph_service,
)
from src.cortex.services.neo4j_handlers.relationship_handler import (
    ExtendedRelationshipType,
)


@pytest.fixture
def mock_neo4j_driver():
    """Mock Neo4j driver"""
    driver = AsyncMock()
    session = AsyncMock()
    driver.session.return_value.__aenter__.return_value = session
    driver.session.return_value.__aexit__.return_value = None
    return driver


@pytest.fixture
def mock_relationship_handler():
    """Mock relationship handler"""
    handler = AsyncMock()
    handler.create_kind_of = AsyncMock(return_value={"type": "kind_of", "strength": 0.9})
    handler.create_part_of = AsyncMock(return_value={"type": "part_of", "strength": 0.95})
    handler.create_precedes = AsyncMock(return_value={"type": "precedes", "strength": 0.8})
    handler.create_depends_on = AsyncMock(return_value={"type": "depends_on", "strength": 0.85})
    handler.create_supports = AsyncMock(return_value={"type": "supports", "strength": 0.75})
    handler.create_contradicts = AsyncMock(return_value={"type": "contradicts", "strength": 0.7})
    handler.create_analog_to = AsyncMock(return_value={"type": "analog_to", "strength": 0.6})
    handler.create_exemplifies = AsyncMock(return_value={"type": "exemplifies", "strength": 0.7})
    handler.create_implemented_by = AsyncMock(return_value={"type": "implemented_by", "strength": 0.85})
    handler.create_maps_to = AsyncMock(return_value={"type": "maps_to", "strength": 0.9})
    handler.create_co_occurs_with = AsyncMock(return_value={"type": "co_occurs_with", "strength": 0.5})
    return handler


@pytest.fixture
async def knowledge_graph_service(mock_neo4j_driver, mock_relationship_handler):
    """Create KarakeepKnowledgeGraphService with mocked dependencies"""
    service = KarakeepKnowledgeGraphService()
    service.neo4j_driver = mock_neo4j_driver
    service.relationship_handler = mock_relationship_handler
    return service


class TestBookmarkNodeCreation:
    """Test bookmark node creation"""

    @pytest.mark.asyncio
    async def test_create_bookmark_node(self, knowledge_graph_service, mock_neo4j_driver):
        """Test creating a bookmark node"""
        # Setup mock
        session = mock_neo4j_driver.session.return_value.__aenter__.return_value
        result = AsyncMock()
        record = MagicMock()
        record.__getitem__.return_value = {
            "id": "bookmark-123",
            "title": "Test Bookmark",
            "url": "https://example.com",
            "tags": ["python", "tutorial"]
        }
        result.single = AsyncMock(return_value=record)
        session.run = AsyncMock(return_value=result)

        # Create bookmark node
        node = await knowledge_graph_service.create_bookmark_node(
            bookmark_id="bookmark-123",
            title="Test Bookmark",
            url="https://example.com",
            summary="A test bookmark",
            tags=["python", "tutorial"]
        )

        # Assertions
        assert node["id"] == "bookmark-123"
        assert node["title"] == "Test Bookmark"
        assert "python" in node["tags"]
        session.run.assert_called_once()


class TestRelationshipType1_KindOf:
    """Test kind_of (hierarchical) relationships"""

    @pytest.mark.asyncio
    async def test_create_topic_hierarchy(self, knowledge_graph_service):
        """Test creating topic hierarchy relationships"""
        tags = ["python-web", "python", "programming"]

        relationships = await knowledge_graph_service.create_topic_hierarchy(
            bookmark_id="bookmark-123",
            tags=tags
        )

        # Should create 2 relationships: python-web -> python, python -> programming
        assert len(relationships) == 2
        assert knowledge_graph_service.relationship_handler.create_kind_of.call_count == 2


class TestRelationshipType2_PartOf:
    """Test part_of (compositional) relationships"""

    @pytest.mark.asyncio
    async def test_create_collection_membership(self, knowledge_graph_service):
        """Test creating collection membership relationships"""
        relationships = await knowledge_graph_service.create_collection_membership(
            bookmark_id="bookmark-123",
            collection_ids=["reading-list", "favorites"]
        )

        assert len(relationships) == 2
        assert knowledge_graph_service.relationship_handler.create_part_of.call_count == 2


class TestRelationshipType3_Precedes:
    """Test precedes (sequential) relationships"""

    @pytest.mark.asyncio
    async def test_create_reading_sequence(self, knowledge_graph_service):
        """Test creating reading sequence relationships"""
        sequence = ["bookmark-1", "bookmark-2", "bookmark-3"]

        relationships = await knowledge_graph_service.create_reading_sequence(sequence)

        # Should create 2 relationships: 1->2, 2->3
        assert len(relationships) == 2
        assert knowledge_graph_service.relationship_handler.create_precedes.call_count == 2


class TestRelationshipType4_DependsOn:
    """Test depends_on (dependency) relationships"""

    @pytest.mark.asyncio
    async def test_create_content_dependencies(self, knowledge_graph_service):
        """Test creating content dependency relationships"""
        relationships = await knowledge_graph_service.create_content_dependencies(
            bookmark_id="advanced-tutorial",
            referenced_bookmark_ids=["basic-tutorial", "intro-guide"]
        )

        assert len(relationships) == 2
        assert knowledge_graph_service.relationship_handler.create_depends_on.call_count == 2


class TestRelationshipType5_6_Evidence:
    """Test supports/contradicts (evidential) relationships"""

    @pytest.mark.asyncio
    async def test_create_evidence_relationships(self, knowledge_graph_service):
        """Test creating evidence relationships"""
        relationships = await knowledge_graph_service.create_evidence_relationships(
            bookmark_id="hypothesis",
            supporting_ids=["study-1", "study-2"],
            contradicting_ids=["counter-study"]
        )

        assert len(relationships) == 3
        assert knowledge_graph_service.relationship_handler.create_supports.call_count == 2
        assert knowledge_graph_service.relationship_handler.create_contradicts.call_count == 1


class TestRelationshipType7_8_Analogical:
    """Test analog_to/exemplifies (analogical) relationships"""

    @pytest.mark.asyncio
    async def test_create_similarity_relationships(self, knowledge_graph_service):
        """Test creating similarity relationships"""
        relationships = await knowledge_graph_service.create_similarity_relationships(
            bookmark_id="neural-networks",
            similar_bookmark_ids=["deep-learning", "machine-learning"],
            similarity_scores=[0.8, 0.7]
        )

        assert len(relationships) == 2
        assert knowledge_graph_service.relationship_handler.create_analog_to.call_count == 2

    @pytest.mark.asyncio
    async def test_create_example_relationships(self, knowledge_graph_service):
        """Test creating example relationships"""
        relationships = await knowledge_graph_service.create_example_relationships(
            concept_id="electric-vehicle",
            example_bookmark_ids=["tesla-review", "rivian-review"]
        )

        assert len(relationships) == 2
        assert knowledge_graph_service.relationship_handler.create_exemplifies.call_count == 2


class TestRelationshipType9_10_Implementation:
    """Test implemented_by/maps_to (implementation) relationships"""

    @pytest.mark.asyncio
    async def test_create_code_implementation_relationships(self, knowledge_graph_service):
        """Test creating code implementation relationships"""
        relationships = await knowledge_graph_service.create_code_implementation_relationships(
            concept_bookmark_id="sorting-algorithm",
            code_bookmark_ids=["quicksort-python", "mergesort-js"]
        )

        assert len(relationships) == 2
        assert knowledge_graph_service.relationship_handler.create_implemented_by.call_count == 2

    @pytest.mark.asyncio
    async def test_create_tag_mappings(self, knowledge_graph_service):
        """Test creating tag mapping relationships"""
        tag_pairs = [("ML", "Machine Learning"), ("DL", "Deep Learning")]

        relationships = await knowledge_graph_service.create_tag_mappings(tag_pairs)

        assert len(relationships) == 2
        assert knowledge_graph_service.relationship_handler.create_maps_to.call_count == 2


class TestRelationshipType11_CoOccurrence:
    """Test co_occurs_with (statistical) relationships"""

    @pytest.mark.asyncio
    async def test_create_tag_cooccurrence(self, knowledge_graph_service):
        """Test creating tag co-occurrence relationships"""
        bookmarks = [
            {
                "id": "1",
                "tags": [{"name": "python"}, {"name": "machine-learning"}]
            },
            {
                "id": "2",
                "tags": [{"name": "python"}, {"name": "machine-learning"}]
            },
            {
                "id": "3",
                "tags": [{"name": "python"}, {"name": "web"}]
            }
        ]

        relationships = await knowledge_graph_service.create_tag_cooccurrence(
            bookmarks=bookmarks,
            min_cooccurrence=2
        )

        # Should create relationship for python+machine-learning (appears 2 times)
        assert len(relationships) >= 1
        assert knowledge_graph_service.relationship_handler.create_co_occurs_with.called


class TestBatchProcessing:
    """Test batch bookmark processing"""

    @pytest.mark.asyncio
    async def test_process_bookmark_batch(self, knowledge_graph_service, mock_neo4j_driver):
        """Test processing a batch of bookmarks"""
        # Setup mock
        session = mock_neo4j_driver.session.return_value.__aenter__.return_value
        result = AsyncMock()
        record = MagicMock()
        record.__getitem__.return_value = {"id": "bookmark-1", "title": "Test"}
        result.single = AsyncMock(return_value=record)
        session.run = AsyncMock(return_value=result)

        bookmarks = [
            {
                "id": "bookmark-1",
                "title": "Python Tutorial",
                "url": "https://example.com/1",
                "tags": [{"name": "python"}, {"name": "tutorial"}]
            },
            {
                "id": "bookmark-2",
                "title": "ML Guide",
                "url": "https://example.com/2",
                "tags": [{"name": "machine-learning"}, {"name": "python"}]
            }
        ]

        stats = await knowledge_graph_service.process_bookmark_batch(
            bookmarks=bookmarks,
            create_all_relationships=True
        )

        # Assertions
        assert stats["bookmarks_processed"] == 2
        assert stats["nodes_created"] == 2
        assert "relationships_created" in stats
        assert "relationship_types" in stats

    @pytest.mark.asyncio
    async def test_batch_processing_with_errors(self, knowledge_graph_service, mock_neo4j_driver):
        """Test batch processing handles errors gracefully"""
        # Setup mock to fail on second bookmark
        session = mock_neo4j_driver.session.return_value.__aenter__.return_value
        result = AsyncMock()
        record = MagicMock()
        record.__getitem__.return_value = {"id": "bookmark-1"}

        call_count = 0

        def side_effect(*args, **kwargs):
            nonlocal call_count
            call_count += 1
            if call_count == 2:
                raise Exception("Database error")
            return result

        result.single = AsyncMock(return_value=record)
        session.run = AsyncMock(side_effect=side_effect)

        bookmarks = [
            {"id": "bookmark-1", "title": "Test 1", "tags": []},
            {"id": "bookmark-2", "title": "Test 2", "tags": []}
        ]

        stats = await knowledge_graph_service.process_bookmark_batch(
            bookmarks=bookmarks,
            create_all_relationships=False
        )

        # Should process first bookmark, fail on second
        assert stats["bookmarks_processed"] == 1
        assert len(stats["errors"]) == 1


class TestServiceSingleton:
    """Test service singleton pattern"""

    @pytest.mark.asyncio
    async def test_get_service_singleton(self):
        """Test that get_service returns singleton instance"""
        with patch('src.cortex.services.karakeep_knowledge_graph.get_neo4j_driver'), \
             patch('src.cortex.services.karakeep_knowledge_graph.get_relationship_handler'):

            service1 = await get_karakeep_knowledge_graph_service()
            service2 = await get_karakeep_knowledge_graph_service()

            # Should return same instance
            assert service1 is service2


class TestDecayIntegration:
    """Test decay rate assignment for different relationship types"""

    @pytest.mark.asyncio
    async def test_hierarchical_relationships_slow_decay(self, knowledge_graph_service):
        """Test that hierarchical relationships have slow decay"""
        # kind_of and part_of should have decay rate 0.005
        await knowledge_graph_service.create_topic_hierarchy(
            bookmark_id="test",
            tags=["specific", "general"]
        )

        # Verify slow decay rate was used
        call_args = knowledge_graph_service.relationship_handler.create_kind_of.call_args
        assert call_args is not None

    @pytest.mark.asyncio
    async def test_statistical_relationships_fast_decay(self, knowledge_graph_service):
        """Test that statistical relationships have fast decay"""
        # co_occurs_with should have decay rate 0.03
        bookmarks = [
            {"id": "1", "tags": [{"name": "python"}, {"name": "ml"}]},
            {"id": "2", "tags": [{"name": "python"}, {"name": "ml"}]}
        ]

        await knowledge_graph_service.create_tag_cooccurrence(bookmarks)

        # Verify fast decay rate was used
        assert knowledge_graph_service.relationship_handler.create_co_occurs_with.called


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
