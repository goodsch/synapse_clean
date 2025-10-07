"""
Integration Tests - Enhanced Cognee Processor
Tests 15-layer processing pipeline with Cognee integration.
"""
import pytest
import asyncio
from uuid import uuid4
from datetime import datetime

from src.cortex.services.cognee_integration import (
    EnhancedCogneeProcessor,
    ProcessingLayer,
    get_enhanced_cognee_processor
)
from src.cortex.models.content import Document, SourceType, ConceptType


@pytest.fixture
async def cognee_processor():
    """Get enhanced Cognee processor instance"""
    processor = await get_enhanced_cognee_processor()
    return processor


@pytest.fixture
def sample_document():
    """Create sample document for testing"""
    return Document(
        id=uuid4(),
        title="Machine Learning Fundamentals",
        content="""
        Machine learning is a subset of artificial intelligence that focuses on
        building systems that learn from data. Deep learning is a specialized
        form of machine learning using neural networks. These technologies
        depend on large datasets and computational power. Supervised learning
        requires labeled data, while unsupervised learning finds patterns
        without labels.
        """,
        source_type=SourceType.TEXT,
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow()
    )


class TestEnhancedCogneeProcessor:
    """Test suite for Enhanced Cognee Processor"""

    @pytest.mark.asyncio
    async def test_processor_initialization(self, cognee_processor):
        """Test processor initializes correctly"""
        assert cognee_processor is not None
        assert cognee_processor._initialized
        assert len(cognee_processor.layer_processors) == 10  # Layers 6-15

    @pytest.mark.asyncio
    async def test_layer_6_conceptualization(self, cognee_processor, sample_document):
        """Test layer 6: Domain concept extraction"""
        context = {
            "layer_outputs": {},
            "base_processing": {}
        }

        result = await cognee_processor._process_conceptualization(
            sample_document,
            context
        )

        assert "concepts" in result
        assert "concept_count" in result
        assert result["processing_method"] == "cognee_domain_extraction"

    @pytest.mark.asyncio
    async def test_layer_7_categorization(self, cognee_processor, sample_document):
        """Test layer 7: Concept categorization"""
        # Setup context with layer 6 output
        context = {
            "layer_outputs": {
                "layer_6": {
                    "concepts": [
                        {"name": "Machine Learning", "type": ConceptType.DOMAIN, "confidence": 0.9},
                        {"name": "Deep Learning", "type": ConceptType.DOMAIN, "confidence": 0.8},
                        {"name": "Neural Networks", "type": ConceptType.DOMAIN, "confidence": 0.85}
                    ]
                }
            }
        }

        result = await cognee_processor._process_categorization(
            sample_document,
            context
        )

        assert "categories" in result
        assert "category_count" in result

    @pytest.mark.asyncio
    async def test_layer_8_thematization(self, cognee_processor, sample_document):
        """Test layer 8: Theme extraction"""
        context = {
            "layer_outputs": {
                "layer_7": {
                    "categories": [
                        {"name": "AI Technologies", "type": ConceptType.CATEGORY, "confidence": 0.9},
                        {"name": "Learning Methods", "type": ConceptType.CATEGORY, "confidence": 0.8}
                    ]
                }
            }
        }

        result = await cognee_processor._process_thematization(
            sample_document,
            context
        )

        assert "themes" in result
        assert "theme_count" in result

    @pytest.mark.asyncio
    async def test_layer_9_topicalization(self, cognee_processor, sample_document):
        """Test layer 9: Topic definition"""
        context = {
            "layer_outputs": {
                "layer_8": {
                    "themes": [
                        {"name": "Artificial Intelligence", "confidence": 0.9},
                        {"name": "Data Processing", "confidence": 0.85}
                    ]
                }
            }
        }

        result = await cognee_processor._process_topicalization(
            sample_document,
            context
        )

        assert "topics" in result
        assert "topic_count" in result

    @pytest.mark.asyncio
    async def test_layer_10_entityization(self, cognee_processor, sample_document):
        """Test layer 10: Entity extraction"""
        context = {"layer_outputs": {}}

        result = await cognee_processor._process_entityization(
            sample_document,
            context
        )

        assert "entities" in result
        assert "entity_count" in result
        assert result["processing_method"] == "cognee_entity_extraction"

    @pytest.mark.asyncio
    async def test_layer_11_relationalization(self, cognee_processor, sample_document):
        """Test layer 11: Relationship extraction"""
        context = {
            "layer_outputs": {
                "layer_6": {"concepts": [{"name": "Machine Learning"}, {"name": "Deep Learning"}]},
                "layer_7": {"categories": [{"name": "AI"}]},
                "layer_8": {"themes": []},
                "layer_9": {"topics": []},
                "layer_10": {"entities": []}
            }
        }

        result = await cognee_processor._process_relationalization(
            sample_document,
            context
        )

        assert "relationships" in result
        assert "relationship_count" in result

    @pytest.mark.asyncio
    async def test_full_pipeline_processing(self, cognee_processor, sample_document):
        """Test complete pipeline processing (layers 6-15)"""
        result = await cognee_processor.process_all_layers(
            sample_document,
            start_layer=6,
            end_layer=15
        )

        # Verify result structure
        assert "document_id" in result
        assert "layers_processed" in result
        assert "layer_outputs" in result
        assert "processing_time" in result
        assert "errors" in result

        # Verify layers were processed
        assert len(result["layers_processed"]) > 0

        # Verify layer outputs exist
        assert "base_processing" in result
        for layer in result["layers_processed"]:
            assert f"layer_{layer}" in result["layer_outputs"]

    @pytest.mark.asyncio
    async def test_partial_layer_processing(self, cognee_processor, sample_document):
        """Test processing subset of layers"""
        result = await cognee_processor.process_all_layers(
            sample_document,
            start_layer=6,
            end_layer=8  # Only layers 6, 7, 8
        )

        assert len(result["layers_processed"]) <= 3
        assert all(layer in [6, 7, 8] for layer in result["layers_processed"])

    @pytest.mark.asyncio
    async def test_error_handling(self, cognee_processor):
        """Test error handling with invalid document"""
        invalid_doc = Document(
            id=uuid4(),
            title="",
            content="",
            source_type=SourceType.TEXT,
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow()
        )

        result = await cognee_processor.process_all_layers(invalid_doc)

        # Should handle errors gracefully
        assert "errors" in result
        # May have errors but should still return result structure
        assert "document_id" in result

    @pytest.mark.asyncio
    async def test_layer_processing_time_tracking(self, cognee_processor, sample_document):
        """Test that processing time is tracked per layer"""
        result = await cognee_processor.process_all_layers(sample_document)

        assert "processing_time" in result
        for layer in result["layers_processed"]:
            assert f"layer_{layer}" in result["processing_time"]
            assert isinstance(result["processing_time"][f"layer_{layer}"], float)

    @pytest.mark.asyncio
    async def test_entity_type_classification(self, cognee_processor):
        """Test entity type classification logic"""
        assert cognee_processor._classify_entity_type("Dr. Smith") == "PERSON"
        assert cognee_processor._classify_entity_type("Google Inc.") == "ORGANIZATION"
        assert cognee_processor._classify_entity_type("New York City") == "LOCATION"
        assert cognee_processor._classify_entity_type("January 2024") == "DATE"
        assert cognee_processor._classify_entity_type("Something Random") == "GENERAL"


class TestLayerDependencies:
    """Test layer dependencies and data flow"""

    @pytest.mark.asyncio
    async def test_layer_7_depends_on_layer_6(self, cognee_processor, sample_document):
        """Test that layer 7 properly uses layer 6 output"""
        # Layer 7 without layer 6 should handle gracefully
        context = {"layer_outputs": {}}

        result = await cognee_processor._process_categorization(
            sample_document,
            context
        )

        assert "error" in result or "categories" in result

    @pytest.mark.asyncio
    async def test_layer_data_flow(self, cognee_processor, sample_document):
        """Test data flows correctly between layers"""
        result = await cognee_processor.process_all_layers(
            sample_document,
            start_layer=6,
            end_layer=11
        )

        # Verify each layer can access previous layer's data
        if "layer_6" in result["layer_outputs"]:
            assert "concepts" in result["layer_outputs"]["layer_6"]

        if "layer_7" in result["layer_outputs"]:
            assert "categories" in result["layer_outputs"]["layer_7"]

        if "layer_8" in result["layer_outputs"]:
            assert "themes" in result["layer_outputs"]["layer_8"]


class TestCogneeIntegration:
    """Test Cognee library integration"""

    @pytest.mark.asyncio
    async def test_cognee_availability(self):
        """Test Cognee library is available"""
        try:
            import cognee
            assert True
        except ImportError:
            pytest.skip("Cognee library not installed")

    @pytest.mark.asyncio
    async def test_cognee_configuration(self, cognee_processor):
        """Test Cognee is properly configured"""
        assert cognee_processor.ai_settings is not None
        # Configuration should be loaded
        assert hasattr(cognee_processor.ai_settings, 'cognee_enabled')


# Performance tests
class TestPerformance:
    """Test performance characteristics"""

    @pytest.mark.asyncio
    async def test_processing_speed(self, cognee_processor, sample_document):
        """Test processing completes within reasonable time"""
        import time

        start_time = time.time()
        result = await cognee_processor.process_all_layers(
            sample_document,
            start_layer=6,
            end_layer=10  # Process layers 6-10
        )
        end_time = time.time()

        processing_time = end_time - start_time

        # Should complete within 30 seconds for layers 6-10
        assert processing_time < 30.0

    @pytest.mark.asyncio
    async def test_concurrent_processing(self, cognee_processor):
        """Test multiple documents can be processed concurrently"""
        docs = [
            Document(
                id=uuid4(),
                title=f"Test Document {i}",
                content="Test content for concurrent processing.",
                source_type=SourceType.TEXT,
                created_at=datetime.utcnow(),
                updated_at=datetime.utcnow()
            )
            for i in range(3)
        ]

        # Process all documents concurrently
        tasks = [
            cognee_processor.process_all_layers(doc, start_layer=6, end_layer=8)
            for doc in docs
        ]

        results = await asyncio.gather(*tasks)

        # All should complete successfully
        assert len(results) == 3
        assert all("document_id" in result for result in results)
