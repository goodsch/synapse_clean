"""
Integration Tests - Complete Processing Pipeline
Tests the full 15-layer neural processing pipeline end-to-end
"""
import pytest
import pytest_asyncio
from uuid import uuid4
from datetime import datetime

from src.cortex.services.processor import (
    ContentTypeDetector,
    LanguageDetector,
    SemanticChunker
)
from src.cortex.models.content import Document, SourceType


@pytest.fixture
def sample_academic_document():
    """Create sample academic document"""
    return Document(
        id=uuid4(),
        title="Neural Network Research Paper",
        content="""
        Abstract

        This paper presents a novel approach to optimizing deep learning architectures.
        We introduce a methodology for improving neural network performance through
        advanced optimization techniques. Our results demonstrate significant improvements
        over baseline methods using et al. research approaches.

        Introduction

        Neural networks have revolutionized machine learning. Previous research by
        Smith et al. has shown that architecture optimization is critical. Our work
        builds upon these findings to develop new techniques.

        Methodology

        We conducted experiments using PyTorch and TensorFlow frameworks. The dataset
        consisted of 10,000 samples across various domains.

        Results

        Our approach achieved 95% accuracy on the test dataset, representing a
        10% improvement over state-of-the-art methods.

        Conclusion

        This research contributes to the field by providing novel optimization
        techniques that can be applied across various neural network architectures.

        References

        [1] Smith et al. (2023). Deep Learning Fundamentals.
        [2] Johnson et al. (2024). Neural Architecture Search.
        """,
        source_type=SourceType.TEXT,
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow()
    )


class TestLayer1ContentTypeDetection:
    """Test Layer 1: Content Type Detection"""

    @pytest.mark.asyncio
    @pytest.mark.integration
    async def test_detect_academic_paper(self, sample_academic_document):
        """Test detection of academic paper content"""
        detector = ContentTypeDetector()
        context = {"content": sample_academic_document.content}

        result = await detector.process(sample_academic_document, context)

        # Verify structure detection
        assert "structure_info" in result
        assert "content_features" in result

        # Should detect academic features
        assert result["content_features"]["is_academic"] is True

        # Should detect structural elements
        structure = result["structure_info"]
        assert structure["paragraph_count"] > 5
        assert structure["average_paragraph_length"] > 0

    @pytest.mark.asyncio
    @pytest.mark.integration
    async def test_detect_code_documentation(self):
        """Test detection of technical/code documentation"""
        doc = Document(
            id=uuid4(),
            title="API Documentation",
            content="""
            # Authentication API

            ## Login Endpoint

            ```python
            def login(username, password):
                return authenticate(username, password)
            ```

            ### Parameters
            - username: string (required)
            - password: string (required)

            ### Return Value
            Returns JWT token or raises authentication error.

            ## User Class

            The User class represents an authenticated user:

            ```python
            class User:
                def __init__(self, id, username):
                    self.id = id
                    self.username = username
            ```
            """,
            source_type=SourceType.TEXT,
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow()
        )

        detector = ContentTypeDetector()
        context = {"content": doc.content}

        result = await detector.process(doc, context)

        # Should detect technical content
        assert result["content_features"]["is_technical"] is True

        # Should detect structural elements
        assert result["structure_info"]["has_headings"] is True
        assert result["structure_info"]["has_code_blocks"] is True


class TestLayer2LanguageDetection:
    """Test Layer 2: Language Detection"""

    @pytest.mark.asyncio
    @pytest.mark.integration
    async def test_detect_english_language(self, sample_academic_document):
        """Test English language detection"""
        detector = LanguageDetector()
        context = {"content": sample_academic_document.content}

        result = await detector.process(sample_academic_document, context)

        assert "language" in result
        assert result["language"] == "en"

        assert "linguistic_features" in result
        assert result["linguistic_features"]["sentence_count"] > 0

    @pytest.mark.asyncio
    @pytest.mark.integration
    async def test_analyze_linguistic_features(self):
        """Test linguistic feature analysis"""
        doc = Document(
            id=uuid4(),
            title="Complex Text",
            content="""
            This is a simple sentence. However, this is a complex sentence which
            contains multiple clauses that are connected by subordinating conjunctions.
            The passive voice was used in this sentence. Furthermore, this demonstrates
            formal language usage.
            """,
            source_type=SourceType.TEXT,
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow()
        )

        detector = LanguageDetector()
        context = {"content": doc.content}

        result = await detector.process(doc, context)

        features = result["linguistic_features"]
        assert features["sentence_count"] > 0
        assert features["complex_sentences"] > 0
        assert features["average_sentence_length"] > 0


class TestLayer3SemanticChunking:
    """Test Layer 3: Semantic Chunking"""

    @pytest.mark.asyncio
    @pytest.mark.integration
    async def test_semantic_chunking_paragraphs(self, sample_academic_document):
        """Test semantic chunking preserves paragraphs"""
        chunker = SemanticChunker()
        context = {"content": sample_academic_document.content}

        result = await chunker.process(sample_academic_document, context)

        assert "chunks" in result
        assert len(result["chunks"]) > 0

        # Each chunk should have required properties
        for chunk in result["chunks"]:
            assert "text" in chunk or "content" in chunk

    @pytest.mark.asyncio
    @pytest.mark.integration
    async def test_chunking_respects_size_limits(self):
        """Test that chunking respects maximum size limits"""
        # Create very long content
        long_content = " ".join([f"Sentence number {i}." for i in range(500)])

        doc = Document(
            id=uuid4(),
            title="Long Document",
            content=long_content,
            source_type=SourceType.TEXT,
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow()
        )

        chunker = SemanticChunker()
        context = {"content": doc.content}

        result = await chunker.process(doc, context)

        # Should create multiple chunks
        assert len(result["chunks"]) > 1

        # No chunk should be excessively large
        for chunk in result["chunks"]:
            chunk_text = chunk.get("text") or chunk.get("content", "")
            assert len(chunk_text) < 100000  # Reasonable upper bound


class TestEndToEndPipeline:
    """Test complete end-to-end processing pipeline"""

    @pytest.mark.asyncio
    @pytest.mark.integration
    async def test_full_pipeline_layers_1_to_3(self, sample_academic_document):
        """Test full pipeline through layers 1-3"""
        context = {"content": sample_academic_document.content}

        # Layer 1: Content Type Detection
        detector = ContentTypeDetector()
        layer1_result = await detector.process(sample_academic_document, context)
        context["layer_1"] = layer1_result

        # Layer 2: Language Detection
        lang_detector = LanguageDetector()
        layer2_result = await lang_detector.process(sample_academic_document, context)
        context["layer_2"] = layer2_result

        # Layer 3: Semantic Chunking
        chunker = SemanticChunker()
        layer3_result = await chunker.process(sample_academic_document, context)
        context["layer_3"] = layer3_result

        # Verify all layers completed successfully
        assert layer1_result is not None
        assert layer2_result is not None
        assert layer3_result is not None

        # Verify context propagation
        assert "layer_1" in context
        assert "layer_2" in context
        assert "layer_3" in context

        # Verify final result contains chunks
        assert "chunks" in layer3_result
        assert len(layer3_result["chunks"]) > 0

    @pytest.mark.asyncio
    @pytest.mark.integration
    async def test_pipeline_with_various_content_types(self):
        """Test pipeline with different content types"""
        test_cases = [
            {
                "title": "Technical Manual",
                "content": "API documentation with code examples. Use the function() method.",
                "expected_technical": True
            },
            {
                "title": "Story",
                "content": "Once upon a time, he said to her, suddenly everything changed.",
                "expected_narrative": True
            },
            {
                "title": "Research Abstract",
                "content": "Abstract: This paper presents methodology. Results show significance. References cited.",
                "expected_academic": True
            }
        ]

        detector = ContentTypeDetector()

        for test_case in test_cases:
            doc = Document(
                id=uuid4(),
                title=test_case["title"],
                content=test_case["content"],
                source_type=SourceType.TEXT,
                created_at=datetime.utcnow(),
                updated_at=datetime.utcnow()
            )

            context = {"content": doc.content}
            result = await detector.process(doc, context)

            features = result["content_features"]

            if test_case.get("expected_technical"):
                assert features["is_technical"] is True
            if test_case.get("expected_narrative"):
                assert features["is_narrative"] is True
            if test_case.get("expected_academic"):
                assert features["is_academic"] is True

    @pytest.mark.asyncio
    @pytest.mark.integration
    async def test_pipeline_error_handling(self):
        """Test pipeline handles errors gracefully"""
        # Test with empty content
        empty_doc = Document(
            id=uuid4(),
            title="Empty Document",
            content="",
            source_type=SourceType.TEXT,
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow()
        )

        detector = ContentTypeDetector()
        context = {"content": empty_doc.content}

        # Should handle empty content without crashing
        result = await detector.process(empty_doc, context)

        assert result is not None
        assert "structure_info" in result


class TestPerformanceMetrics:
    """Test performance characteristics of pipeline"""

    @pytest.mark.asyncio
    @pytest.mark.integration
    async def test_processing_speed(self, sample_academic_document):
        """Test processing completes within reasonable time"""
        import time

        detector = ContentTypeDetector()
        context = {"content": sample_academic_document.content}

        start_time = time.time()
        result = await detector.process(sample_academic_document, context)
        end_time = time.time()

        processing_time = end_time - start_time

        # Should complete within 5 seconds for simple detection
        assert processing_time < 5.0
        assert result is not None

    @pytest.mark.asyncio
    @pytest.mark.integration
    async def test_concurrent_processing(self):
        """Test multiple documents can be processed concurrently"""
        import asyncio

        # Create multiple documents
        docs = [
            Document(
                id=uuid4(),
                title=f"Document {i}",
                content=f"Test content {i} with multiple sentences. This is another sentence.",
                source_type=SourceType.TEXT,
                created_at=datetime.utcnow(),
                updated_at=datetime.utcnow()
            )
            for i in range(5)
        ]

        detector = ContentTypeDetector()

        # Process all concurrently
        tasks = [
            detector.process(doc, {"content": doc.content})
            for doc in docs
        ]

        results = await asyncio.gather(*tasks)

        # All should complete successfully
        assert len(results) == 5
        assert all(result is not None for result in results)
        assert all("structure_info" in result for result in results)
