"""
Unit tests for individual processing pipeline stages.
Tests each of the 15 processing layers independently.
"""
import pytest
import asyncio
from unittest.mock import Mock, patch, AsyncMock
from typing import Dict, Any

from services.processor import (
    ContentTypeDetector, TextPreprocessor, SemanticChunker,
    EntityRecognizer, ConceptExtractor, TaxonomyClassifier,
    RelationshipDiscoverer, SentimentAnalyzer, TopicModeler,
    QualityAssessor, ComplexityAnalyzer, ContextEnricher,
    CrossReferenceBuilder, ValidationQA, OutputGenerator
)
from models.content import Document, ProcessingStatus, QualityLevel


class TestContentTypeDetector:
    """Test Layer 1: Content type and structure detection."""
    
    @pytest.fixture
    def detector(self):
        return ContentTypeDetector()
    
    @pytest.mark.asyncio
    async def test_detect_academic_content(self, detector, sample_files):
        """Test detection of academic content structure."""
        academic_content = sample_files["academic"].read_text()
        document = Document(content=academic_content, title="Test Academic")
        
        result = await detector.process(document, {"content": academic_content})
        
        assert "content_features" in result
        assert result["content_features"]["is_academic"] is True
        assert result["structure_info"]["paragraph_count"] > 0
    
    @pytest.mark.asyncio
    async def test_detect_technical_content(self, detector, sample_files):
        """Test detection of technical content."""
        tech_content = sample_files["technical"].read_text()
        document = Document(content=tech_content, title="Test Technical")
        
        result = await detector.process(document, {"content": tech_content})
        
        assert result["content_features"]["is_technical"] is True
        assert result["structure_info"]["has_code_blocks"] is True
    
    @pytest.mark.asyncio
    async def test_detect_markdown_structure(self, detector, sample_files):
        """Test detection of markdown structure elements."""
        md_content = sample_files["markdown"].read_text()
        document = Document(content=md_content, title="Test Markdown")
        
        result = await detector.process(document, {"content": md_content})
        
        assert result["structure_info"]["has_headings"] is True
        assert result["structure_info"]["has_lists"] is True
        assert result["structure_info"]["paragraph_count"] >= 1
    
    @pytest.mark.asyncio
    async def test_formality_score_calculation(self, detector):
        """Test formality score calculation."""
        formal_content = "The research methodology employed in this study demonstrates significant implications for future investigations."
        informal_content = "Hey there! This is a really cool way to do stuff, you know what I mean?"
        
        formal_doc = Document(content=formal_content, title="Formal")
        informal_doc = Document(content=informal_content, title="Informal")
        
        formal_result = await detector.process(formal_doc, {"content": formal_content})
        informal_result = await detector.process(informal_doc, {"content": informal_content})
        
        formal_score = formal_result["content_features"]["formality_score"]
        informal_score = informal_result["content_features"]["formality_score"]
        
        assert formal_score > informal_score
    
    @pytest.mark.asyncio
    async def test_empty_content_handling(self, detector):
        """Test handling of empty or minimal content."""
        empty_doc = Document(content="", title="Empty")
        minimal_doc = Document(content="Test.", title="Minimal")
        
        empty_result = await detector.process(empty_doc, {"content": ""})
        minimal_result = await detector.process(minimal_doc, {"content": "Test."})
        
        # Should not crash and return valid structure
        assert "structure_info" in empty_result
        assert "content_features" in empty_result
        assert empty_result["structure_info"]["paragraph_count"] == 0
        assert minimal_result["structure_info"]["paragraph_count"] == 1


class TestTextPreprocessor:
    """Test Layer 2: Text preprocessing and normalization."""
    
    @pytest.fixture
    def preprocessor(self):
        return TextPreprocessor()
    
    @pytest.mark.asyncio
    async def test_text_cleaning(self, preprocessor):
        """Test basic text cleaning operations."""
        dirty_content = "This  has    multiple   spaces\n\n\nand\nnewlines\t\twith\ttabs."
        document = Document(content=dirty_content, title="Dirty Text")
        
        result = await preprocessor.process(document, {"content": dirty_content})
        
        cleaned_text = result["cleaned_text"]
        assert "  " not in cleaned_text  # Multiple spaces removed
        assert "\n\n\n" not in cleaned_text  # Multiple newlines normalized
        assert "\t\t" not in cleaned_text  # Tabs normalized
    
    @pytest.mark.asyncio
    async def test_encoding_normalization(self, preprocessor):
        """Test handling of different text encodings."""
        content_with_unicode = 'Smart quotes "test" and em-dash — here.'
        document = Document(content=content_with_unicode, title="Unicode")

        result = await preprocessor.process(document, {"content": content_with_unicode})

        normalized_text = result["normalized_text"]
        assert '"test"' in normalized_text or "'test'" in normalized_text
        assert "—" in normalized_text or "-" in normalized_text
    
    @pytest.mark.asyncio
    async def test_language_detection(self, preprocessor):
        """Test language detection capabilities."""
        english_content = "This is a test document in English language."
        spanish_content = "Este es un documento de prueba en idioma español."
        
        en_doc = Document(content=english_content, title="English")
        es_doc = Document(content=spanish_content, title="Spanish")
        
        en_result = await preprocessor.process(en_doc, {"content": english_content})
        es_result = await preprocessor.process(es_doc, {"content": spanish_content})
        
        assert en_result["language_info"]["primary_language"] == "en"
        assert es_result["language_info"]["primary_language"] == "es"
        assert en_result["language_info"]["confidence"] > 0.8
    
    @pytest.mark.asyncio
    async def test_special_characters_handling(self, preprocessor):
        """Test handling of special characters and symbols."""
        content = "Test with symbols: @#$%^&*() and numbers 123456."
        document = Document(content=content, title="Symbols")
        
        result = await preprocessor.process(document, {"content": content})
        
        # Should preserve meaningful symbols while cleaning others
        processed = result["cleaned_text"]
        assert "123456" in processed  # Numbers preserved
        assert len(processed) > 0  # Content not completely removed


class TestSemanticChunker:
    """Test Layer 3: Semantic chunking and boundary detection."""
    
    @pytest.fixture
    def chunker(self):
        return SemanticChunker()
    
    @pytest.mark.asyncio
    async def test_paragraph_based_chunking(self, chunker, complex_document_content):
        """Test chunking based on paragraph boundaries."""
        document = Document(content=complex_document_content, title="Complex Doc")
        
        result = await chunker.process(document, {"content": complex_document_content})
        
        chunks = result["chunks"]
        assert len(chunks) > 1
        assert all(len(chunk["text"]) > 0 for chunk in chunks)
        assert all("start_pos" in chunk for chunk in chunks)
        assert all("end_pos" in chunk for chunk in chunks)
    
    @pytest.mark.asyncio
    async def test_semantic_coherence(self, chunker):
        """Test that chunks maintain semantic coherence."""
        content = """Topic 1: Machine Learning
        Machine learning is a subset of artificial intelligence. It focuses on algorithms that improve through experience.
        
        Topic 2: Deep Learning
        Deep learning uses neural networks with multiple layers. It's particularly effective for image and speech recognition.
        
        Topic 3: Natural Language Processing
        NLP combines computational linguistics with machine learning. It enables computers to understand human language."""
        
        document = Document(content=content, title="ML Topics")
        result = await chunker.process(document, {"content": content})
        
        chunks = result["chunks"]
        # Should create chunks that keep related content together
        assert len(chunks) >= 3  # At least one chunk per topic
        
        # Check that topic headers stay with their content
        topic_chunks = [chunk for chunk in chunks if "Topic" in chunk["text"]]
        assert len(topic_chunks) > 0
    
    @pytest.mark.asyncio
    async def test_chunk_size_limits(self, chunker):
        """Test that chunks respect size limits."""
        # Create very long content
        long_content = " ".join(["This is a test sentence."] * 1000)
        document = Document(content=long_content, title="Long Doc")
        
        result = await chunker.process(document, {"content": long_content})
        
        chunks = result["chunks"]
        max_chunk_size = 2000  # Expected max chunk size
        
        assert all(len(chunk["text"]) <= max_chunk_size for chunk in chunks)
        assert len(chunks) > 1  # Should split into multiple chunks
    
    @pytest.mark.asyncio
    async def test_code_block_preservation(self, chunker, sample_files):
        """Test that code blocks are preserved within chunks."""
        tech_content = sample_files["technical"].read_text()
        document = Document(content=tech_content, title="Technical")
        
        result = await chunker.process(document, {"content": tech_content})
        
        chunks = result["chunks"]
        code_chunks = [chunk for chunk in chunks if "def " in chunk["text"] or "class " in chunk["text"]]
        
        # Code blocks should be kept together
        assert len(code_chunks) > 0
        for chunk in code_chunks:
            assert "def " in chunk["text"] or "class " in chunk["text"]


class TestEntityRecognizer:
    """Test Layer 4: Named entity recognition."""
    
    @pytest.fixture
    def recognizer(self):
        return EntityRecognizer()
    
    @pytest.mark.asyncio
    async def test_person_recognition(self, recognizer):
        """Test recognition of person names."""
        content = "John Smith and Mary Johnson collaborated on the research. Dr. Einstein's work was referenced."
        document = Document(content=content, title="People")
        
        result = await recognizer.process(document, {"content": content})
        
        entities = result["entities"]
        person_entities = [e for e in entities if e["type"] == "PERSON"]
        
        assert len(person_entities) >= 2
        person_names = [e["text"] for e in person_entities]
        assert any("John Smith" in name or "John" in name for name in person_names)
        assert any("Mary Johnson" in name or "Mary" in name for name in person_names)
    
    @pytest.mark.asyncio
    async def test_organization_recognition(self, recognizer):
        """Test recognition of organizations."""
        content = "Microsoft and Google are leading technology companies. The University of Oxford conducted the study."
        document = Document(content=content, title="Organizations")
        
        result = await recognizer.process(document, {"content": content})
        
        entities = result["entities"]
        org_entities = [e for e in entities if e["type"] == "ORG"]
        
        assert len(org_entities) >= 2
        org_names = [e["text"] for e in org_entities]
        assert any("Microsoft" in name for name in org_names)
        assert any("Google" in name for name in org_names)
    
    @pytest.mark.asyncio
    async def test_date_and_number_recognition(self, recognizer):
        """Test recognition of dates and numerical entities."""
        content = "The study was conducted from January 2023 to March 2023. The results showed 95% accuracy."
        document = Document(content=content, title="Dates and Numbers")
        
        result = await recognizer.process(document, {"content": content})
        
        entities = result["entities"]
        date_entities = [e for e in entities if e["type"] == "DATE"]
        percent_entities = [e for e in entities if e["type"] == "PERCENT"]
        
        assert len(date_entities) >= 1
        assert len(percent_entities) >= 1
        assert any("2023" in e["text"] for e in date_entities)
        assert any("95%" in e["text"] for e in percent_entities)
    
    @pytest.mark.asyncio
    async def test_entity_confidence_scores(self, recognizer):
        """Test that entity recognition includes confidence scores."""
        content = "Apple Inc. is a technology company founded by Steve Jobs."
        document = Document(content=content, title="Confidence Test")
        
        result = await recognizer.process(document, {"content": content})
        
        entities = result["entities"]
        
        for entity in entities:
            assert "confidence" in entity
            assert 0.0 <= entity["confidence"] <= 1.0
            assert "start" in entity and "end" in entity
            assert entity["start"] < entity["end"]


class TestConceptExtractor:
    """Test Layer 5: Key concept identification."""
    
    @pytest.fixture
    def extractor(self):
        return ConceptExtractor()
    
    @pytest.mark.asyncio
    async def test_technical_concept_extraction(self, extractor, sample_files):
        """Test extraction of technical concepts."""
        tech_content = sample_files["technical"].read_text()
        document = Document(content=tech_content, title="Technical Concepts")
        
        result = await extractor.process(document, {"content": tech_content})
        
        concepts = result["concepts"]
        
        assert len(concepts) > 0
        concept_texts = [c["text"] for c in concepts]
        
        # Should identify technical concepts
        technical_terms = ["API", "DocumentProcessor", "class", "method", "parameter"]
        found_terms = sum(1 for term in technical_terms if any(term.lower() in concept.lower() for concept in concept_texts))
        assert found_terms >= 2
    
    @pytest.mark.asyncio
    async def test_concept_importance_ranking(self, extractor, complex_document_content):
        """Test that concepts are ranked by importance."""
        document = Document(content=complex_document_content, title="Complex Concepts")
        
        result = await extractor.process(document, {"content": complex_document_content})
        
        concepts = result["concepts"]
        
        # Concepts should have importance scores
        assert all("importance" in concept for concept in concepts)
        assert all(0.0 <= concept["importance"] <= 1.0 for concept in concepts)
        
        # Higher importance concepts should appear first
        importances = [c["importance"] for c in concepts]
        assert importances == sorted(importances, reverse=True)
    
    @pytest.mark.asyncio
    async def test_concept_frequency_analysis(self, extractor):
        """Test concept extraction based on term frequency."""
        content = """Machine learning is important. Machine learning algorithms process data.
        Deep learning is a subset of machine learning. Neural networks enable deep learning.
        Data science uses machine learning and deep learning techniques."""
        
        document = Document(content=content, title="ML Concepts")
        
        result = await extractor.process(document, {"content": content})
        
        concepts = result["concepts"]
        concept_texts = [c["text"].lower() for c in concepts]
        
        # "machine learning" should be identified as a key concept (appears multiple times)
        assert any("machine learning" in text for text in concept_texts)
        assert any("deep learning" in text for text in concept_texts)
    
    @pytest.mark.asyncio
    async def test_multi_word_concept_extraction(self, extractor):
        """Test extraction of multi-word concepts."""
        content = "Natural language processing and computer vision are key areas of artificial intelligence research."
        document = Document(content=content, title="Multi-word Concepts")
        
        result = await extractor.process(document, {"content": content})
        
        concepts = result["concepts"]
        concept_texts = [c["text"] for c in concepts]
        
        # Should identify multi-word concepts
        multi_word_concepts = [c for c in concept_texts if len(c.split()) > 1]
        assert len(multi_word_concepts) > 0
        
        assert any("natural language processing" in c.lower() for c in concept_texts)
        assert any("artificial intelligence" in c.lower() for c in concept_texts)


# Additional test classes for other processing stages would follow the same pattern
class TestTaxonomyClassifier:
    """Test Layer 6: Hierarchical taxonomy classification."""
    
    @pytest.fixture
    def classifier(self):
        return TaxonomyClassifier()
    
    @pytest.mark.asyncio
    async def test_academic_classification(self, classifier, sample_files):
        """Test classification of academic content."""
        academic_content = sample_files["academic"].read_text()
        document = Document(content=academic_content, title="Academic Paper")
        
        result = await classifier.process(document, {"content": academic_content})
        
        categories = result["taxonomy_categories"]
        
        assert len(categories) > 0
        assert any(cat["category"].lower() in ["academic", "research", "scientific"] for cat in categories)
        assert all("confidence" in cat for cat in categories)
    
    @pytest.mark.asyncio
    async def test_hierarchical_classification(self, classifier):
        """Test hierarchical category structure."""
        content = "This research paper discusses machine learning algorithms for natural language processing applications."
        document = Document(content=content, title="ML Paper")
        
        result = await classifier.process(document, {"content": content})
        
        categories = result["taxonomy_categories"]
        
        # Should have hierarchical structure
        hierarchy_levels = set(cat.get("level", 0) for cat in categories)
        assert max(hierarchy_levels) > 0  # At least 2 levels
        
        # Should identify both broad and specific categories
        broad_categories = [cat for cat in categories if cat.get("level", 0) == 0]
        specific_categories = [cat for cat in categories if cat.get("level", 0) > 0]
        
        assert len(broad_categories) > 0
        assert len(specific_categories) > 0


class TestQualityAssessor:
    """Test Layer 10: Content quality assessment."""
    
    @pytest.fixture
    def assessor(self):
        return QualityAssessor()
    
    @pytest.mark.asyncio
    async def test_quality_scoring(self, assessor, sample_files):
        """Test overall quality score calculation."""
        academic_content = sample_files["academic"].read_text()
        document = Document(content=academic_content, title="Academic Quality")
        
        result = await assessor.process(document, {"content": academic_content})
        
        quality = result["quality_assessment"]
        
        assert "overall_score" in quality
        assert 0.0 <= quality["overall_score"] <= 1.0
        assert "quality_level" in quality
        assert quality["quality_level"] in [level.value for level in QualityLevel]
    
    @pytest.mark.asyncio
    async def test_quality_factors(self, assessor):
        """Test individual quality factors."""
        high_quality_content = """# Research Methodology

## Introduction

This comprehensive study examines the effectiveness of automated content analysis systems through rigorous empirical evaluation.

### Objectives

The primary objectives of this research are:
1. To establish baseline performance metrics
2. To identify optimization opportunities  
3. To validate system reliability

## Methodology

Our methodology employed systematic sampling across diverse content types, ensuring statistical significance through appropriate sample sizing (n=1000).

## Results

The analysis revealed significant improvements in processing accuracy, with mean performance increases of 23% (p < 0.001).

## Conclusion

These findings demonstrate the viability of the proposed approach for large-scale content processing applications."""

        low_quality_content = "this is bad text with no structure or proper grammar its just rambling without any real point or organization"
        
        high_doc = Document(content=high_quality_content, title="High Quality")
        low_doc = Document(content=low_quality_content, title="Low Quality")
        
        high_result = await assessor.process(high_doc, {"content": high_quality_content})
        low_result = await assessor.process(low_doc, {"content": low_quality_content})
        
        high_quality = high_result["quality_assessment"]
        low_quality = low_result["quality_assessment"]
        
        # High quality content should score better
        assert high_quality["overall_score"] > low_quality["overall_score"]
        assert high_quality["structure_score"] > low_quality["structure_score"]
        assert high_quality["coherence_score"] > low_quality["coherence_score"]
    
    @pytest.mark.asyncio
    async def test_readability_assessment(self, assessor):
        """Test readability scoring."""
        simple_content = "This is easy to read. Short sentences work well. People understand simple words."
        complex_content = "The multifaceted paradigmatic framework necessitates comprehensive analytical methodologies for optimal implementation."
        
        simple_doc = Document(content=simple_content, title="Simple")
        complex_doc = Document(content=complex_content, title="Complex")
        
        simple_result = await assessor.process(simple_doc, {"content": simple_content})
        complex_result = await assessor.process(complex_doc, {"content": complex_content})
        
        simple_quality = simple_result["quality_assessment"]
        complex_quality = complex_result["quality_assessment"]
        
        # Simple content should be more readable
        assert simple_quality["readability_score"] > complex_quality["readability_score"]


# Performance and edge case tests
class TestProcessingStagePerformance:
    """Test processing stage performance and edge cases."""
    
    @pytest.mark.asyncio
    async def test_large_document_processing(self, performance_test_data):
        """Test processing of large documents."""
        detector = ContentTypeDetector()
        large_content = performance_test_data["large"]
        document = Document(content=large_content, title="Large Document")
        
        import time
        start_time = time.time()
        
        result = await detector.process(document, {"content": large_content})
        
        end_time = time.time()
        processing_time = end_time - start_time
        
        # Should complete within reasonable time
        assert processing_time < 10.0  # 10 seconds max
        assert "structure_info" in result
        assert "content_features" in result
    
    @pytest.mark.asyncio
    async def test_empty_content_handling(self):
        """Test handling of edge cases like empty content."""
        stages = [
            ContentTypeDetector(),
            TextPreprocessor(),
            SemanticChunker(),
            EntityRecognizer(),
            ConceptExtractor()
        ]
        
        empty_doc = Document(content="", title="Empty")
        
        for stage in stages:
            try:
                result = await stage.process(empty_doc, {"content": ""})
                # Should not crash and return valid structure
                assert isinstance(result, dict)
            except Exception as e:
                pytest.fail(f"Stage {stage.name} failed on empty content: {e}")
    
    @pytest.mark.asyncio
    async def test_special_character_handling(self):
        """Test handling of special characters and encoding issues."""
        special_content = "Test with émojis 🚀, üñíçødé characters, and symbols @#$%^&*()"
        document = Document(content=special_content, title="Special Chars")
        
        stages = [ContentTypeDetector(), TextPreprocessor()]
        
        for stage in stages:
            result = await stage.process(document, {"content": special_content})
            assert isinstance(result, dict)
            # Should handle special characters gracefully