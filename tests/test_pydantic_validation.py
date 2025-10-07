"""
Comprehensive Pydantic model validation tests for Synapse API.

Tests all request/response models for:
- Field validation rules
- Type coercion and conversion
- Custom validators
- Boundary conditions
- Error message format
- Serialization/deserialization
"""
import pytest
from datetime import datetime
from typing import Dict, Any
from pydantic import ValidationError

from src.api.models.neural import (
    ProcessingRequest, ProcessingResult, NeuralConcept, NeuralPathway,
    PathwayQuery, PathwayResponse, AnalysisRequest, AnalysisResult,
    TaxonomyResponse, TaxonomyLevel, ProcessingMode, PathwayType,
    RelationshipEdge, ErrorDetail, ValidationError as NeuralValidationError
)
from src.api.models.knowledge import (
    IngestionRequest, IngestionResult, KnowledgeChunk, ExtractedEntity,
    SearchRequest, SearchResponse, SearchResult, ContentSource,
    GraphVisualizationRequest, GraphVisualizationResponse, GraphNode, GraphEdge,
    SynthesisRequest, SynthesisResult, Citation, KnowledgeStats,
    ContentType, IngestionMode
)


class TestNeuralModelValidation:
    """Test validation for neural processing models."""

    def test_processing_request_valid(self):
        """Test valid ProcessingRequest creation."""
        request = ProcessingRequest(
            text="This is a valid text for processing.",
            mode=ProcessingMode.ANALYZE,
            context="Test context"
        )
        
        assert request.text == "This is a valid text for processing."
        assert request.mode == ProcessingMode.ANALYZE
        assert request.context == "Test context"
        assert request.options == {}

    def test_processing_request_text_validation(self):
        """Test text field validation in ProcessingRequest."""
        # Empty text should fail
        with pytest.raises(ValidationError) as exc_info:
            ProcessingRequest(text="", mode=ProcessingMode.ANALYZE)
        
        assert "Text cannot be empty" in str(exc_info.value)
        
        # Whitespace-only text should fail
        with pytest.raises(ValidationError) as exc_info:
            ProcessingRequest(text="   \n\t  ", mode=ProcessingMode.ANALYZE)
        
        assert "Text cannot be empty" in str(exc_info.value)
        
        # Text too long should fail
        with pytest.raises(ValidationError) as exc_info:
            ProcessingRequest(text="A" * 50001, mode=ProcessingMode.ANALYZE)
        
        assert "ensure this value has at most 50000 characters" in str(exc_info.value)

    def test_processing_request_mode_validation(self):
        """Test mode field validation in ProcessingRequest."""
        # Valid modes should work
        for mode in ProcessingMode:
            request = ProcessingRequest(text="Test text", mode=mode)
            assert request.mode == mode
        
        # Invalid mode should fail
        with pytest.raises(ValidationError):
            ProcessingRequest(text="Test text", mode="invalid_mode")

    def test_processing_request_context_validation(self):
        """Test context field validation in ProcessingRequest."""
        # Context too long should fail
        with pytest.raises(ValidationError) as exc_info:
            ProcessingRequest(
                text="Test text", 
                mode=ProcessingMode.ANALYZE,
                context="A" * 5001
            )
        
        assert "ensure this value has at most 5000 characters" in str(exc_info.value)

    def test_neural_concept_validation(self):
        """Test NeuralConcept model validation."""
        # Valid concept
        concept = NeuralConcept(
            id="test_concept",
            label="Test Label",
            confidence=0.85,
            category="test_category",
            attributes={"test_attr": "value"},
            position={"start": 0, "end": 10}
        )
        
        assert concept.confidence == 0.85
        
        # Invalid confidence bounds
        with pytest.raises(ValidationError) as exc_info:
            NeuralConcept(
                id="test", label="Test", confidence=-0.1
            )
        assert "ensure this value is greater than or equal to 0" in str(exc_info.value)
        
        with pytest.raises(ValidationError) as exc_info:
            NeuralConcept(
                id="test", label="Test", confidence=1.1
            )
        assert "ensure this value is less than or equal to 1" in str(exc_info.value)

    def test_neural_pathway_validation(self):
        """Test NeuralPathway model validation."""
        # Valid pathway
        pathway = NeuralPathway(
            id="test_pathway",
            source_concept="concept_1",
            target_concept="concept_2", 
            relationship_type="related",
            strength=0.75,
            pathway_type=PathwayType.CONCEPTUAL
        )
        
        assert pathway.strength == 0.75
        
        # Invalid strength bounds
        with pytest.raises(ValidationError):
            NeuralPathway(
                id="test", source_concept="c1", target_concept="c2",
                relationship_type="test", strength=-0.1,
                pathway_type=PathwayType.CONCEPTUAL
            )
        
        with pytest.raises(ValidationError):
            NeuralPathway(
                id="test", source_concept="c1", target_concept="c2",
                relationship_type="test", strength=1.1,
                pathway_type=PathwayType.CONCEPTUAL
            )

    def test_pathway_query_validation(self):
        """Test PathwayQuery model validation."""
        # Valid query
        query = PathwayQuery(
            concept_id="concept_1",
            relationship_type="related",
            min_strength=0.5,
            max_results=100
        )
        
        assert query.min_strength == 0.5
        assert query.max_results == 100
        
        # Invalid min_strength bounds
        with pytest.raises(ValidationError):
            PathwayQuery(min_strength=-0.1)
        
        with pytest.raises(ValidationError):
            PathwayQuery(min_strength=1.1)
        
        # Invalid max_results bounds
        with pytest.raises(ValidationError):
            PathwayQuery(max_results=0)
        
        with pytest.raises(ValidationError):
            PathwayQuery(max_results=1001)

    def test_analysis_request_validation(self):
        """Test AnalysisRequest model validation."""
        # Valid request
        request = AnalysisRequest(
            texts=["Text 1", "Text 2", "Text 3"],
            analysis_depth="medium",
            include_sentiment=True
        )
        
        assert len(request.texts) == 3
        
        # Too few texts
        with pytest.raises(ValidationError) as exc_info:
            AnalysisRequest(texts=["Single text"])
        
        assert "at least 2 items" in str(exc_info.value)
        
        # Too many texts
        with pytest.raises(ValidationError) as exc_info:
            AnalysisRequest(texts=["Text"] * 11)
        
        assert "at most 10 items" in str(exc_info.value)
        
        # Empty text in list
        with pytest.raises(ValidationError) as exc_info:
            AnalysisRequest(texts=["Valid text", "", "Another valid text"])
        
        assert "All texts must be non-empty" in str(exc_info.value)
        
        # Text too long
        with pytest.raises(ValidationError) as exc_info:
            AnalysisRequest(texts=["Valid text", "A" * 10001])
        
        assert "must be under 10,000 characters" in str(exc_info.value)
        
        # Invalid analysis depth
        with pytest.raises(ValidationError):
            AnalysisRequest(texts=["Text 1", "Text 2"], analysis_depth="invalid")

    def test_relationship_edge_validation(self):
        """Test RelationshipEdge model validation."""
        # Valid edge
        edge = RelationshipEdge(
            source_index=0,
            target_index=1,
            relationship="conceptual_overlap",
            confidence=0.85,
            evidence=["shared_concept_1", "shared_concept_2"]
        )
        
        assert edge.confidence == 0.85
        
        # Invalid confidence bounds
        with pytest.raises(ValidationError):
            RelationshipEdge(
                source_index=0, target_index=1,
                relationship="test", confidence=-0.1
            )
        
        with pytest.raises(ValidationError):
            RelationshipEdge(
                source_index=0, target_index=1,
                relationship="test", confidence=1.1
            )

    def test_taxonomy_level_validation(self):
        """Test TaxonomyLevel model validation."""
        # Valid taxonomy level
        level = TaxonomyLevel(
            level=1,
            name="Technology",
            concepts=["AI", "ML", "NLP"],
            subcategories=["Machine Learning", "Natural Language Processing"]
        )
        
        assert level.level == 1
        assert len(level.concepts) == 3

    def test_error_detail_validation(self):
        """Test ErrorDetail model validation."""
        # Valid error detail
        error = ErrorDetail(
            code="VALIDATION_ERROR",
            message="Invalid input provided",
            details={"field": "text", "issue": "too_short"}
        )
        
        assert error.code == "VALIDATION_ERROR"
        assert isinstance(error.timestamp, datetime)


class TestKnowledgeModelValidation:
    """Test validation for knowledge management models."""

    def test_ingestion_request_valid(self):
        """Test valid IngestionRequest creation."""
        request = IngestionRequest(
            content="This is test content for ingestion.",
            content_type=ContentType.TEXT,
            mode=IngestionMode.COMPREHENSIVE,
            source=ContentSource(title="Test Document"),
            tags={"ai", "test"},
            extract_entities=True,
            generate_embeddings=True
        )
        
        assert request.content == "This is test content for ingestion."
        assert request.content_type == ContentType.TEXT
        assert request.mode == IngestionMode.COMPREHENSIVE
        assert "ai" in request.tags

    def test_ingestion_request_content_validation(self):
        """Test content field validation in IngestionRequest."""
        # Empty content should fail
        with pytest.raises(ValidationError) as exc_info:
            IngestionRequest(content="", content_type=ContentType.TEXT)
        
        assert "Content cannot be empty" in str(exc_info.value)
        
        # Content too long should fail
        with pytest.raises(ValidationError) as exc_info:
            IngestionRequest(content="A" * 100001, content_type=ContentType.TEXT)
        
        assert "ensure this value has at most 100000 characters" in str(exc_info.value)

    def test_ingestion_request_tags_validation(self):
        """Test tags field validation in IngestionRequest."""
        # Too many tags should fail
        with pytest.raises(ValidationError) as exc_info:
            IngestionRequest(
                content="Test content",
                content_type=ContentType.TEXT,
                tags={f"tag_{i}" for i in range(21)}
            )
        
        assert "Maximum 20 tags allowed" in str(exc_info.value)
        
        # Tag too long should fail
        with pytest.raises(ValidationError) as exc_info:
            IngestionRequest(
                content="Test content",
                content_type=ContentType.TEXT,
                tags={"A" * 51}
            )
        
        assert "must be under 50 characters" in str(exc_info.value)

    def test_knowledge_chunk_validation(self):
        """Test KnowledgeChunk model validation."""
        # Valid chunk
        chunk = KnowledgeChunk(
            id="chunk_1",
            content="This is chunk content.",
            start_position=0,
            end_position=22,
            importance_score=0.75,
            chunk_type="text"
        )
        
        assert chunk.importance_score == 0.75
        
        # Invalid importance score bounds
        with pytest.raises(ValidationError):
            KnowledgeChunk(
                id="test", content="test", start_position=0,
                end_position=4, importance_score=-0.1
            )
        
        with pytest.raises(ValidationError):
            KnowledgeChunk(
                id="test", content="test", start_position=0,
                end_position=4, importance_score=1.1
            )

    def test_extracted_entity_validation(self):
        """Test ExtractedEntity model validation."""
        # Valid entity
        entity = ExtractedEntity(
            text="Machine Learning",
            label="TECHNOLOGY",
            start_pos=0,
            end_pos=16,
            confidence=0.95,
            entity_id="entity_1"
        )
        
        assert entity.confidence == 0.95
        
        # Invalid confidence bounds
        with pytest.raises(ValidationError):
            ExtractedEntity(
                text="test", label="TEST", start_pos=0,
                end_pos=4, confidence=-0.1
            )
        
        with pytest.raises(ValidationError):
            ExtractedEntity(
                text="test", label="TEST", start_pos=0,
                end_pos=4, confidence=1.1
            )

    def test_search_request_validation(self):
        """Test SearchRequest model validation."""
        # Valid request
        request = SearchRequest(
            query="machine learning AI",
            max_results=20,
            similarity_threshold=0.7,
            include_context=True,
            context_window=200
        )
        
        assert request.max_results == 20
        assert request.similarity_threshold == 0.7
        
        # Empty query should fail
        with pytest.raises(ValidationError) as exc_info:
            SearchRequest(query="")
        
        assert "Query cannot be empty" in str(exc_info.value)
        
        # Query too long should fail
        with pytest.raises(ValidationError):
            SearchRequest(query="A" * 501)
        
        # Invalid max_results bounds
        with pytest.raises(ValidationError):
            SearchRequest(query="test", max_results=0)
        
        with pytest.raises(ValidationError):
            SearchRequest(query="test", max_results=101)
        
        # Invalid similarity_threshold bounds
        with pytest.raises(ValidationError):
            SearchRequest(query="test", similarity_threshold=-0.1)
        
        with pytest.raises(ValidationError):
            SearchRequest(query="test", similarity_threshold=1.1)
        
        # Invalid context_window bounds
        with pytest.raises(ValidationError):
            SearchRequest(query="test", context_window=49)
        
        with pytest.raises(ValidationError):
            SearchRequest(query="test", context_window=501)

    def test_search_result_validation(self):
        """Test SearchResult model validation."""
        # Valid result
        result = SearchResult(
            content_id="content_1",
            chunk_id="chunk_1",
            text="Result text",
            similarity_score=0.85,
            context_before="Before context",
            context_after="After context",
            tags={"ai", "ml"}
        )
        
        assert result.similarity_score == 0.85
        
        # Invalid similarity score bounds
        with pytest.raises(ValidationError):
            SearchResult(
                content_id="test", chunk_id="test",
                text="test", similarity_score=-0.1
            )
        
        with pytest.raises(ValidationError):
            SearchResult(
                content_id="test", chunk_id="test",
                text="test", similarity_score=1.1
            )

    def test_graph_node_validation(self):
        """Test GraphNode model validation."""
        # Valid node
        node = GraphNode(
            id="node_1",
            label="Test Node",
            node_type="concept",
            size=2.5,
            color="#ff0000",
            properties={"category": "test"}
        )
        
        assert node.size == 2.5
        
        # Invalid size bounds
        with pytest.raises(ValidationError):
            GraphNode(
                id="test", label="test", node_type="test", size=0.05
            )
        
        with pytest.raises(ValidationError):
            GraphNode(
                id="test", label="test", node_type="test", size=11.0
            )

    def test_graph_edge_validation(self):
        """Test GraphEdge model validation."""
        # Valid edge
        edge = GraphEdge(
            source="node_1",
            target="node_2",
            relationship="related",
            weight=1.5,
            color="#cccccc"
        )
        
        assert edge.weight == 1.5
        
        # Invalid weight bounds  
        with pytest.raises(ValidationError):
            GraphEdge(
                source="n1", target="n2", relationship="test", weight=-0.1
            )
        
        with pytest.raises(ValidationError):
            GraphEdge(
                source="n1", target="n2", relationship="test", weight=10.1
            )

    def test_graph_visualization_request_validation(self):
        """Test GraphVisualizationRequest model validation."""
        # Valid request
        request = GraphVisualizationRequest(
            center_concept="machine learning",
            max_nodes=50,
            max_depth=2,
            min_edge_weight=0.1
        )
        
        assert request.max_nodes == 50
        
        # Invalid max_nodes bounds
        with pytest.raises(ValidationError):
            GraphVisualizationRequest(max_nodes=4)
        
        with pytest.raises(ValidationError):
            GraphVisualizationRequest(max_nodes=201)
        
        # Invalid max_depth bounds
        with pytest.raises(ValidationError):
            GraphVisualizationRequest(max_depth=0)
        
        with pytest.raises(ValidationError):
            GraphVisualizationRequest(max_depth=5)
        
        # Invalid min_edge_weight bounds
        with pytest.raises(ValidationError):
            GraphVisualizationRequest(min_edge_weight=-0.1)
        
        with pytest.raises(ValidationError):
            GraphVisualizationRequest(min_edge_weight=1.1)

    def test_synthesis_request_validation(self):
        """Test SynthesisRequest model validation."""
        # Valid request
        request = SynthesisRequest(
            topic="artificial intelligence",
            synthesis_type="summary",
            max_length=1000,
            include_citations=True
        )
        
        assert request.topic == "artificial intelligence"
        assert request.synthesis_type == "summary"
        
        # Empty topic should fail
        with pytest.raises(ValidationError) as exc_info:
            SynthesisRequest(topic="")
        
        assert "Topic cannot be empty" in str(exc_info.value)
        
        # Topic too long should fail
        with pytest.raises(ValidationError):
            SynthesisRequest(topic="A" * 201)
        
        # Invalid synthesis type should fail
        with pytest.raises(ValidationError):
            SynthesisRequest(topic="test", synthesis_type="invalid_type")
        
        # Invalid max_length bounds
        with pytest.raises(ValidationError):
            SynthesisRequest(topic="test", max_length=99)
        
        with pytest.raises(ValidationError):
            SynthesisRequest(topic="test", max_length=5001)

    def test_citation_validation(self):
        """Test Citation model validation."""
        # Valid citation
        citation = Citation(
            content_id="content_1",
            chunk_id="chunk_1",
            relevance_score=0.85,
            excerpt="This is an excerpt from the source.",
            source=ContentSource(title="Source Document")
        )
        
        assert citation.relevance_score == 0.85
        
        # Invalid relevance score bounds
        with pytest.raises(ValidationError):
            Citation(
                content_id="test", chunk_id="test",
                relevance_score=-0.1, excerpt="test"
            )
        
        with pytest.raises(ValidationError):
            Citation(
                content_id="test", chunk_id="test",
                relevance_score=1.1, excerpt="test"
            )

    def test_content_source_validation(self):
        """Test ContentSource model validation."""
        # Valid source with URL
        source = ContentSource(
            url="https://example.com/article",
            title="Example Article",
            author="Test Author",
            publication_date=datetime.now(),
            domain="example.com"
        )
        
        assert str(source.url) == "https://example.com/article"
        
        # Invalid URL should fail
        with pytest.raises(ValidationError):
            ContentSource(url="not-a-valid-url")

    def test_knowledge_stats_validation(self):
        """Test KnowledgeStats model validation."""
        # Valid stats
        stats = KnowledgeStats(
            total_documents=100,
            total_chunks=500,
            total_entities=200,
            content_type_distribution={
                ContentType.TEXT: 80,
                ContentType.PDF: 15,
                ContentType.HTML: 5
            },
            last_updated=datetime.now(),
            storage_size_mb=250.5
        )
        
        assert stats.total_documents == 100
        assert stats.storage_size_mb == 250.5


class TestModelSerialization:
    """Test model serialization and deserialization."""

    def test_processing_request_serialization(self):
        """Test ProcessingRequest serialization/deserialization."""
        original = ProcessingRequest(
            text="Test serialization",
            mode=ProcessingMode.ANALYZE,
            context="Test context",
            options={"test_option": True}
        )
        
        # Serialize to dict
        data = original.dict()
        assert data["text"] == "Test serialization"
        assert data["mode"] == "analyze"
        
        # Deserialize from dict
        reconstructed = ProcessingRequest(**data)
        assert reconstructed.text == original.text
        assert reconstructed.mode == original.mode
        
        # JSON serialization
        json_data = original.json()
        assert isinstance(json_data, str)
        
        # JSON deserialization
        from_json = ProcessingRequest.parse_raw(json_data)
        assert from_json.text == original.text

    def test_neural_concept_serialization(self):
        """Test NeuralConcept serialization/deserialization."""
        original = NeuralConcept(
            id="concept_1",
            label="Test Concept",
            confidence=0.85,
            category="test",
            attributes={"attr1": "value1", "attr2": 42},
            position={"start": 0, "end": 12}
        )
        
        # Test dict conversion
        data = original.dict()
        reconstructed = NeuralConcept(**data)
        assert reconstructed.id == original.id
        assert reconstructed.confidence == original.confidence

    def test_ingestion_request_serialization(self):
        """Test IngestionRequest serialization/deserialization."""
        original = IngestionRequest(
            content="Test content for serialization",
            content_type=ContentType.TEXT,
            mode=IngestionMode.COMPREHENSIVE,
            tags={"test", "serialization"},
            extract_entities=True
        )
        
        # Test JSON serialization handles sets properly
        json_data = original.json()
        from_json = IngestionRequest.parse_raw(json_data)
        
        assert from_json.content == original.content
        assert from_json.tags == original.tags

    def test_datetime_serialization(self):
        """Test datetime field serialization."""
        source = ContentSource(
            title="Test Document",
            publication_date=datetime(2023, 12, 1, 10, 30, 0)
        )
        
        # Should serialize datetime to ISO format
        data = source.dict()
        assert isinstance(data["publication_date"], datetime)
        
        # JSON should serialize to string
        json_data = source.json()
        assert "2023-12-01T10:30:00" in json_data


class TestCustomValidators:
    """Test custom validator functions."""

    def test_text_strip_validator(self):
        """Test that text fields are stripped of whitespace."""
        # ProcessingRequest should strip text
        request = ProcessingRequest(
            text="  Test text with whitespace  \n\t",
            mode=ProcessingMode.ANALYZE
        )
        assert request.text == "Test text with whitespace"

    def test_tag_list_validation(self):
        """Test tag validation in IngestionRequest."""
        # Should handle various tag formats
        request = IngestionRequest(
            content="Test content",
            content_type=ContentType.TEXT,
            tags={"  spaced  ", "normal", "UPPERCASE"}
        )
        
        # Tags should be cleaned but preserved as provided
        assert "  spaced  " in request.tags
        assert "normal" in request.tags
        assert "UPPERCASE" in request.tags

    def test_analysis_texts_validation(self):
        """Test custom validation for analysis texts."""
        # Should strip texts and validate
        request = AnalysisRequest(
            texts=[
                "  Text with spaces  ",
                "Normal text",
                "\tTabbed text\n"
            ]
        )
        
        # Texts should be stripped
        assert request.texts[0] == "Text with spaces"
        assert request.texts[1] == "Normal text"
        assert request.texts[2] == "Tabbed text"

    def test_query_strip_validation(self):
        """Test query field stripping in SearchRequest."""
        request = SearchRequest(
            query="  search query with spaces  \n"
        )
        
        assert request.query == "search query with spaces"

    def test_topic_strip_validation(self):
        """Test topic field stripping in SynthesisRequest."""
        request = SynthesisRequest(
            topic="  synthesis topic  \t\n"
        )
        
        assert request.topic == "synthesis topic"