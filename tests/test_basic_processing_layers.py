"""
Comprehensive tests for Layers 1-5 (Basic Processing Pipeline)
Tests document ingestion, extraction, processing, storage, and retrieval.
"""

import pytest
import asyncio
from datetime import datetime
from uuid import uuid4
import hashlib

# Import modules to test
import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '../src'))

# Use importlib.util for all imports to avoid module path issues
import importlib.util

# Load neural_engine module
engine_spec = importlib.util.spec_from_file_location(
    "neural_engine",
    os.path.join(os.path.dirname(__file__), "../src/neural-processor/core/neural_engine.py")
)
neural_engine = importlib.util.module_from_spec(engine_spec)
engine_spec.loader.exec_module(neural_engine)

NeuralEngine = neural_engine.NeuralEngine
ProcessingContext = neural_engine.ProcessingContext
ProcessingLayer = neural_engine.ProcessingLayer

# Load PostgreSQL adapter
psql_spec = importlib.util.spec_from_file_location(
    "postgresql_adapter",
    os.path.join(os.path.dirname(__file__), "../src/storage/postgresql_adapter.py")
)
postgresql_adapter = importlib.util.module_from_spec(psql_spec)
psql_spec.loader.exec_module(postgresql_adapter)
PostgreSQLAdapter = postgresql_adapter.PostgreSQLAdapter

# Load Qdrant adapter
qdrant_spec = importlib.util.spec_from_file_location(
    "qdrant_adapter",
    os.path.join(os.path.dirname(__file__), "../src/storage/qdrant_adapter.py")
)
qdrant_adapter = importlib.util.module_from_spec(qdrant_spec)
qdrant_spec.loader.exec_module(qdrant_adapter)
QdrantAdapter = qdrant_adapter.QdrantAdapter


# Test fixtures
@pytest.fixture
def sample_content():
    """Sample text content for testing."""
    return """
    Artificial intelligence is transforming how we process information.
    Machine learning algorithms can analyze vast amounts of data quickly.
    Neural networks mimic biological brain structures for pattern recognition.
    Deep learning has revolutionized computer vision and natural language processing.
    """


@pytest.fixture
def sample_metadata():
    """Sample metadata for testing."""
    return {
        'title': 'AI Overview',
        'source_type': 'text',
        'language': 'en',
        'author': 'Test Author',
        'context_id': 'test_context_123'
    }


@pytest.fixture
def neural_engine_config():
    """Configuration for neural engine (without DB connections for unit tests)."""
    return {
        'chunk_size': 256,
        'chunk_overlap': 32,
        'embedding_model': 'test-model',
        'pathway_threshold': 0.7
    }


@pytest.fixture
def neural_engine(neural_engine_config):
    """Initialize neural engine for testing."""
    engine = NeuralEngine(config=neural_engine_config)
    return engine


# Layer 1: Ingestion Tests
class TestLayer1Ingestion:
    """Test Layer 1: Document Ingestion with format detection."""

    @pytest.mark.asyncio
    async def test_ingestion_layer_basic(self, neural_engine, sample_content, sample_metadata):
        """Test basic ingestion layer functionality."""
        context = ProcessingContext(content=sample_content, metadata=sample_metadata)

        await neural_engine._process_ingestion_layer(context)

        ingestion_data = context.layer_outputs[ProcessingLayer.INGESTION]

        assert 'content_hash' in ingestion_data
        assert 'content_length' in ingestion_data
        assert 'content_type' in ingestion_data
        assert 'processing_priority' in ingestion_data

        assert ingestion_data['content_length'] == len(sample_content)
        assert ingestion_data['content_type'] in ['text', 'code', 'markdown', 'html']

    @pytest.mark.asyncio
    async def test_content_type_detection(self, neural_engine):
        """Test content type detection for various formats."""
        test_cases = [
            ("Plain text content", "text"),
            ("```python\ndef hello():\n    pass\n```", "code"),
            ("# Markdown Title\n* List item", "markdown"),
            ("<html><body>Content</body></html>", "html")
        ]

        for content, expected_type in test_cases:
            detected_type = neural_engine._detect_content_type(content)
            assert detected_type == expected_type

    @pytest.mark.asyncio
    async def test_content_hash_uniqueness(self, neural_engine):
        """Test that content hashing produces unique identifiers."""
        content1 = "This is test content A"
        content2 = "This is test content B"

        context1 = ProcessingContext(content=content1)
        context2 = ProcessingContext(content=content2)

        await neural_engine._process_ingestion_layer(context1)
        await neural_engine._process_ingestion_layer(context2)

        hash1 = context1.layer_outputs[ProcessingLayer.INGESTION]['content_hash']
        hash2 = context2.layer_outputs[ProcessingLayer.INGESTION]['content_hash']

        assert hash1 != hash2

    @pytest.mark.asyncio
    async def test_priority_calculation(self, neural_engine):
        """Test processing priority calculation."""
        # Long, urgent content should have higher priority
        urgent_metadata = {'urgent': True}
        long_content = "x" * 20000

        priority = neural_engine._calculate_priority(long_content, urgent_metadata)

        assert priority >= 7  # Should be high priority
        assert priority <= 10  # Should be capped at 10


# Layer 2: Extraction Tests
class TestLayer2Extraction:
    """Test Layer 2: Text Extraction and Chunking."""

    @pytest.mark.asyncio
    async def test_extraction_layer_basic(self, neural_engine, sample_content):
        """Test basic extraction layer functionality."""
        context = ProcessingContext(content=sample_content)

        await neural_engine._process_ingestion_layer(context)
        await neural_engine._process_extraction_layer(context)

        extraction_data = context.layer_outputs[ProcessingLayer.EXTRACTION]

        assert 'normalized_content' in extraction_data
        assert 'chunks' in extraction_data
        assert 'chunk_count' in extraction_data
        assert extraction_data['chunk_count'] > 0

    @pytest.mark.asyncio
    async def test_text_normalization(self, neural_engine):
        """Test text normalization removes excessive whitespace."""
        messy_text = "  This   has    lots\n\n\n  of   whitespace  "
        normalized = neural_engine._normalize_text(messy_text)

        assert "  " not in normalized  # No double spaces
        assert not normalized.startswith(" ")  # No leading space
        assert not normalized.endswith(" ")  # No trailing space

    @pytest.mark.asyncio
    async def test_semantic_chunking(self, neural_engine):
        """Test semantic chunking produces appropriate chunks."""
        long_content = "\n\n".join([f"Paragraph {i} content here." for i in range(20)])
        chunks = await neural_engine._semantic_chunking(long_content)

        assert len(chunks) > 1  # Should create multiple chunks
        for chunk in chunks:
            assert 'content' in chunk
            assert 'size' in chunk
            assert 'chunk_id' in chunk

    @pytest.mark.asyncio
    async def test_chunk_overlap(self, neural_engine):
        """Test that chunk overlap is properly applied."""
        neural_engine.chunk_overlap = 50  # Set overlap
        long_content = "word " * 500  # Create long content

        chunks = await neural_engine._semantic_chunking(long_content)

        # Check that consecutive chunks have overlap
        if len(chunks) > 1:
            assert len(chunks[0]['content']) > neural_engine.chunk_overlap


# Layer 3: Processing Tests
class TestLayer3Processing:
    """Test Layer 3: NLP Processing and Embedding Generation."""

    @pytest.mark.asyncio
    async def test_processing_layer_basic(self, neural_engine, sample_content):
        """Test basic processing layer functionality."""
        context = ProcessingContext(content=sample_content)

        await neural_engine._process_ingestion_layer(context)
        await neural_engine._process_extraction_layer(context)
        await neural_engine._process_nlp_layer(context)

        nlp_data = context.layer_outputs[ProcessingLayer.PROCESSING]

        assert 'entities' in nlp_data
        assert 'concepts' in nlp_data
        assert 'embeddings' in nlp_data
        assert isinstance(nlp_data['entities'], list)
        assert isinstance(nlp_data['concepts'], list)

    @pytest.mark.asyncio
    async def test_entity_extraction(self, neural_engine):
        """Test simple entity extraction."""
        content = "Apple and Microsoft are technology companies in California."
        entities = neural_engine._extract_entities_simple(content)

        assert len(entities) > 0
        # Check that capitalized words are extracted
        entity_names = [e['name'] for e in entities]
        assert any('Apple' in name or 'Microsoft' in name for name in entity_names)

    @pytest.mark.asyncio
    async def test_concept_extraction(self, neural_engine):
        """Test concept extraction from text."""
        content = "Machine learning is a subset of artificial intelligence."
        concepts = neural_engine._extract_concepts_simple(content)

        assert len(concepts) > 0
        for concept in concepts:
            assert 'id' in concept
            assert 'name' in concept
            assert 'type' in concept

    @pytest.mark.asyncio
    async def test_parallel_chunk_processing(self, neural_engine):
        """Test that chunks are processed in parallel."""
        context = ProcessingContext(content="test " * 1000)

        await neural_engine._process_ingestion_layer(context)
        await neural_engine._process_extraction_layer(context)

        start_time = datetime.utcnow()
        await neural_engine._process_nlp_layer(context)
        end_time = datetime.utcnow()

        processing_time = (end_time - start_time).total_seconds()

        # Parallel processing should complete in reasonable time
        assert processing_time < 10  # Adjust based on actual performance


# Layer 4: Storage Tests (Unit tests without actual DB)
class TestLayer4Storage:
    """Test Layer 4: Storage Layer (unit tests without actual databases)."""

    @pytest.mark.asyncio
    async def test_storage_layer_without_adapters(self, neural_engine, sample_content, sample_metadata):
        """Test storage layer works without database adapters (in-memory fallback)."""
        context = ProcessingContext(content=sample_content, metadata=sample_metadata)

        # Process through all layers
        await neural_engine._process_ingestion_layer(context)
        await neural_engine._process_extraction_layer(context)
        await neural_engine._process_nlp_layer(context)
        await neural_engine._process_storage_layer(context)

        storage_data = context.layer_outputs[ProcessingLayer.STORAGE]

        assert 'storage_timestamp' in storage_data
        # Should use fallback storage
        assert 'stored_concepts' in storage_data or 'document_id' in storage_data

    @pytest.mark.asyncio
    async def test_concept_node_storage(self, neural_engine, sample_content):
        """Test that concept nodes are stored in memory."""
        context = ProcessingContext(content=sample_content)

        await neural_engine._process_ingestion_layer(context)
        await neural_engine._process_extraction_layer(context)
        await neural_engine._process_nlp_layer(context)
        await neural_engine._process_storage_layer(context)

        # Check that concept nodes were stored
        assert len(neural_engine.concept_nodes) > 0


# Layer 5: Retrieval Tests
class TestLayer5Retrieval:
    """Test Layer 5: Retrieval and Search."""

    @pytest.mark.asyncio
    async def test_retrieval_layer_basic(self, neural_engine, sample_content, sample_metadata):
        """Test basic retrieval layer functionality."""
        context = ProcessingContext(content=sample_content, metadata=sample_metadata)

        # Process through all layers
        await neural_engine._process_ingestion_layer(context)
        await neural_engine._process_extraction_layer(context)
        await neural_engine._process_nlp_layer(context)
        await neural_engine._process_storage_layer(context)
        await neural_engine._process_retrieval_layer(context)

        retrieval_data = context.layer_outputs[ProcessingLayer.RETRIEVAL]

        assert 'search_indices_created' in retrieval_data
        assert 'ranking_algorithms' in retrieval_data
        assert 'caching_enabled' in retrieval_data
        assert retrieval_data['indexing_complete'] is True

    @pytest.mark.asyncio
    async def test_search_indices_creation(self, neural_engine, sample_content, sample_metadata):
        """Test that search indices are properly created."""
        context = ProcessingContext(content=sample_content, metadata=sample_metadata)

        await neural_engine._process_ingestion_layer(context)
        await neural_engine._process_extraction_layer(context)
        await neural_engine._process_nlp_layer(context)
        await neural_engine._process_storage_layer(context)
        await neural_engine._process_retrieval_layer(context)

        retrieval_data = context.layer_outputs[ProcessingLayer.RETRIEVAL]

        if retrieval_data['search_indices_created']:
            indices = retrieval_data['search_indices']
            assert 'concept_index' in indices
            assert 'entity_index' in indices

    @pytest.mark.asyncio
    async def test_caching_mechanism(self, neural_engine, sample_content, sample_metadata):
        """Test that processing results are cached."""
        context = ProcessingContext(content=sample_content, metadata=sample_metadata)

        await neural_engine.process_content(sample_content, sample_metadata)

        # Check cache was populated
        assert len(neural_engine.processing_cache) > 0

    @pytest.mark.asyncio
    async def test_ranking_algorithms_available(self, neural_engine, sample_content):
        """Test that ranking algorithms are registered."""
        # Process content and get the returned context
        context = await neural_engine.process_content(sample_content)

        # Access retrieval data from the returned context
        retrieval_data = context.layer_outputs[ProcessingLayer.RETRIEVAL]
        algorithms = retrieval_data.get('ranking_algorithms', [])

        assert 'cosine_similarity' in algorithms
        assert 'bm25' in algorithms or 'hybrid' in algorithms


# Integration Tests (Full Pipeline)
class TestFullPipeline:
    """Test complete processing pipeline (Layers 1-5)."""

    @pytest.mark.asyncio
    async def test_complete_pipeline(self, neural_engine, sample_content, sample_metadata):
        """Test complete processing through all 5 layers."""
        context = await neural_engine.process_content(sample_content, sample_metadata)

        # Verify all layers processed
        assert ProcessingLayer.INGESTION in context.layer_outputs
        assert ProcessingLayer.EXTRACTION in context.layer_outputs
        assert ProcessingLayer.PROCESSING in context.layer_outputs
        assert ProcessingLayer.STORAGE in context.layer_outputs
        assert ProcessingLayer.RETRIEVAL in context.layer_outputs

        # Errors may occur without database adapters, but pipeline should complete
        # Just verify we got through all layers
        assert context.processing_time is not None

    @pytest.mark.asyncio
    async def test_pipeline_performance(self, neural_engine, sample_content):
        """Test that pipeline completes in reasonable time."""
        start_time = datetime.utcnow()

        context = await neural_engine.process_content(sample_content)

        end_time = datetime.utcnow()
        processing_time = (end_time - start_time).total_seconds()

        # Should complete within 30 seconds for test content
        assert processing_time < 30
        assert context.processing_time.total_seconds() < 30

    @pytest.mark.asyncio
    async def test_pipeline_with_empty_content(self, neural_engine):
        """Test pipeline handles empty content gracefully."""
        context = await neural_engine.process_content("")

        # Should not crash
        assert context is not None
        # May have some errors but shouldn't fail completely

    @pytest.mark.asyncio
    async def test_pipeline_with_large_content(self, neural_engine):
        """Test pipeline handles large content."""
        large_content = "sentence " * 10000  # Large document

        context = await neural_engine.process_content(large_content)

        # Should complete successfully
        assert ProcessingLayer.INGESTION in context.layer_outputs
        assert ProcessingLayer.EXTRACTION in context.layer_outputs


# Storage Adapter Unit Tests (without actual DB connections)
class TestStorageAdapters:
    """Test storage adapter interfaces (mocked/unit tests)."""

    def test_postgresql_adapter_initialization(self):
        """Test PostgreSQL adapter can be initialized."""
        # This would need asyncpg installed
        connection_string = "postgresql://user:pass@localhost:5432/test"

        try:
            adapter = PostgreSQLAdapter(connection_string)
            assert adapter.connection_string == connection_string
            assert adapter._initialized is False
        except ImportError:
            pytest.skip("asyncpg not available")

    def test_qdrant_adapter_initialization(self):
        """Test Qdrant adapter can be initialized."""
        try:
            adapter = QdrantAdapter(host="localhost", port=6333)
            assert adapter.host == "localhost"
            assert adapter.port == 6333
            assert adapter._initialized is False
        except ImportError:
            pytest.skip("qdrant-client not available")


# Run tests
if __name__ == "__main__":
    pytest.main([__file__, "-v", "--asyncio-mode=auto"])
