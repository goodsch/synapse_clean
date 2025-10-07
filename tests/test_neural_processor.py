"""
Comprehensive Integration Tests for Synapse Neural Processing System

This test suite provides comprehensive coverage of the neural processing system including:
- Neural pathway creation and decay mechanisms
- Neural engine processing pipeline (6-layer architecture)
- Relationship extraction with all 11 relationship types
- Pathway activation and reinforcement logic
- Decay calculations (temporal, usage, semantic, confidence)
- Memory consolidation patterns
- Text processing accuracy and taxonomy hierarchy building

Tests follow pytest async patterns and include edge cases and error handling.
"""

import pytest
import asyncio
import json
import tempfile
from datetime import datetime, timedelta
from pathlib import Path
from typing import Dict, Any, List
from unittest.mock import AsyncMock, MagicMock, patch

# Import the neural processing components
import sys
from pathlib import Path
project_root = Path(__file__).parent.parent
sys.path.insert(0, str(project_root / "src" / "neural-processor"))

try:
    from core.neural_engine import (
        NeuralEngine, ProcessingLayer, RelationType, ProcessingContext,
        NeuralPathway, ConceptNode
    )
    from core.pathway_manager import (
        PathwayManager, PathwayDecayManager, PathwayStrengthOptimizer,
        PathwayCluster, ConsolidationPattern
    )
    from pipelines.text_pipeline import (
        TextPipeline, PipelineStage, SemanticChunk, TaxonomyClassification,
        ContextAssembly, SemanticChunker, HierarchicalTaxonomy
    )
except ImportError as e:
    # Skip this test file if neural-processor module is not available
    pytest.skip(f"Neural processor module not available: {e}", allow_module_level=True)


# Test Fixtures and Sample Data
@pytest.fixture
def sample_texts():
    """Comprehensive sample text data for neural processing tests"""
    return {
        'simple_text': "Machine learning algorithms process data to find patterns.",
        
        'academic_paper': """Abstract: This study examines the relationship between neural networks and cognitive processing. 
        Introduction: Deep learning models have shown remarkable success in pattern recognition tasks.
        Methodology: We implemented a comparative analysis using various architectures.
        Results: The transformer architecture demonstrated 95% accuracy on our test dataset.
        Conclusion: Our findings support the hypothesis that attention mechanisms improve performance.""",
        
        'technical_documentation': """# API Documentation
        
        ## Overview
        The DocumentProcessor class provides methods for analyzing text content.
        
        ### Key Features
        - Semantic chunking for optimal content division
        - Entity extraction using advanced NLP
        - Relationship mapping between concepts
        - Hierarchical taxonomy classification
        
        ## Usage Example
        ```python
        processor = DocumentProcessor(config)
        result = processor.analyze(document)
        ```
        
        ## Methods
        - `analyze()`: Main processing method
        - `extract_entities()`: Extract named entities
        - `build_taxonomy()`: Create hierarchical classification
        """,
        
        'complex_content': """The neural pathway system implements sophisticated decay mechanisms that mirror 
        biological neural networks. When concepts are frequently accessed together, their connection strength 
        increases through Hebbian learning principles. Conversely, unused pathways decay over time based on 
        temporal, usage, semantic, and confidence factors. This creates a dynamic knowledge graph that 
        adapts to usage patterns while preserving important conceptual relationships. The system supports 
        eleven relationship types: kind_of (taxonomic), part_of (compositional), precedes (temporal), 
        depends_on (prerequisite), supports (evidential), contradicts (conflictual), analog_to (metaphorical), 
        exemplifies (instantiation), implemented_by (realization), maps_to (synonymous), and co_occurs_with 
        (contextual). Memory consolidation occurs through multiple patterns including hebbian reinforcement, 
        temporal strengthening, semantic clustering, and contextual association.""",
        
        'structured_content': """# Chapter 1: Introduction to AI Systems
        
        ## 1.1 Overview
        Artificial Intelligence systems are designed to mimic human cognitive processes.
        
        ### 1.1.1 Core Components
        - Data processing modules
        - Pattern recognition algorithms  
        - Decision making frameworks
        
        ## 1.2 Neural Networks
        Neural networks form the backbone of modern AI systems.
        
        ### 1.2.1 Architecture Types
        1. Feedforward networks
        2. Recurrent networks
        3. Transformer architectures
        
        ### 1.2.2 Training Methods
        - Supervised learning
        - Unsupervised learning
        - Reinforcement learning
        
        ## 1.3 Applications
        AI systems are applied across various domains including healthcare, finance, and robotics."""
    }


@pytest.fixture
def neural_engine_config():
    """Configuration for neural engine testing"""
    return {
        'chunk_size': 256,
        'chunk_overlap': 32,
        'embedding_model': 'test-embedding',
        'llm_model': 'test-llm',
        'pathway_threshold': 0.6,
        'max_pathways_per_concept': 25,
        'consolidation_interval': 1800
    }


@pytest.fixture
def pathway_manager_config():
    """Configuration for pathway manager testing"""
    return {
        'max_pathways': 1000,
        'consolidation_interval': 1800,
        'cleanup_threshold': 0.2,
        'decay_config': {
            'base_decay_rate': 0.02,
            'usage_decay_factor': 0.3,
            'temporal_decay_factor': 0.15,
            'semantic_decay_factor': 0.1
        },
        'optimizer_config': {
            'hebbian_factor': 0.15,
            'competitive_factor': 0.08,
            'normalization_factor': 1.2
        }
    }


@pytest.fixture
def text_pipeline_config():
    """Configuration for text pipeline testing"""
    return {
        'neural_engine': {
            'chunk_size': 512,
            'chunk_overlap': 64,
            'pathway_threshold': 0.7
        },
        'pathway_manager': {
            'max_pathways': 5000,
            'consolidation_interval': 3600
        },
        'semantic_chunker': {
            'min_chunk_size': 150,
            'max_chunk_size': 800,
            'overlap_size': 50,
            'boundary_threshold': 0.65
        },
        'hierarchical_taxonomy': {
            'taxonomy_model': 'rule_based'
        },
        'parallel_processing': True,
        'max_workers': 2,
        'quality_threshold': 0.6
    }


@pytest.fixture
async def neural_engine(neural_engine_config):
    """Create neural engine instance for testing"""
    return NeuralEngine(neural_engine_config)


@pytest.fixture
async def pathway_manager(pathway_manager_config):
    """Create pathway manager instance for testing"""
    return PathwayManager(pathway_manager_config)


@pytest.fixture
async def text_pipeline(text_pipeline_config):
    """Create text pipeline instance for testing"""
    return TextPipeline(text_pipeline_config)


@pytest.fixture
def temp_state_files():
    """Create temporary files for state persistence testing"""
    temp_dir = Path(tempfile.mkdtemp())
    yield temp_dir
    # Cleanup handled by tempfile


# Core Neural Engine Tests
class TestNeuralEngine:
    """Test the core neural engine functionality"""
    
    async def test_process_content_6_layer_architecture(self, neural_engine, sample_texts):
        """Test complete 6-layer processing architecture"""
        content = sample_texts['academic_paper']
        
        # Process content through all 6 layers
        context = await neural_engine.process_content(content, {'source': 'test_paper'})
        
        # Verify all layers were processed
        assert ProcessingLayer.INGESTION in context.layer_outputs
        assert ProcessingLayer.EXTRACTION in context.layer_outputs
        assert ProcessingLayer.PROCESSING in context.layer_outputs
        assert ProcessingLayer.STORAGE in context.layer_outputs
        assert ProcessingLayer.RETRIEVAL in context.layer_outputs
        assert ProcessingLayer.REASONING in context.layer_outputs
        
        # Verify ingestion layer output
        ingestion_data = context.layer_outputs[ProcessingLayer.INGESTION]
        assert 'content_hash' in ingestion_data
        assert 'content_length' in ingestion_data
        assert 'content_type' in ingestion_data
        assert ingestion_data['content_length'] == len(content)
        
        # Verify extraction layer output
        extraction_data = context.layer_outputs[ProcessingLayer.EXTRACTION]
        assert 'normalized_content' in extraction_data
        assert 'chunks' in extraction_data
        assert 'chunk_count' in extraction_data
        assert extraction_data['chunk_count'] > 0
        
        # Verify processing layer output
        processing_data = context.layer_outputs[ProcessingLayer.PROCESSING]
        assert 'entities' in processing_data
        assert 'concepts' in processing_data
        assert 'embeddings' in processing_data
        
        # Verify storage layer output
        storage_data = context.layer_outputs[ProcessingLayer.STORAGE]
        assert 'stored_concepts' in storage_data
        assert 'stored_entities' in storage_data
        assert 'storage_timestamp' in storage_data
        
        # Verify retrieval layer output
        retrieval_data = context.layer_outputs[ProcessingLayer.RETRIEVAL]
        assert 'search_indices' in retrieval_data
        assert 'indexing_complete' in retrieval_data
        assert retrieval_data['indexing_complete'] is True
        
        # Verify reasoning layer output
        reasoning_data = context.layer_outputs[ProcessingLayer.REASONING]
        assert 'pathways_created' in reasoning_data
        assert 'relationship_types' in reasoning_data
        assert 'reasoning_complete' in reasoning_data
        assert reasoning_data['reasoning_complete'] is True
        
        # Verify neural pathways were created
        assert len(context.neural_pathways) > 0
        
        # Verify processing time is reasonable
        assert context.processing_time.total_seconds() < 30
    
    async def test_content_type_detection(self, neural_engine, sample_texts):
        """Test content type detection accuracy"""
        test_cases = [
            (sample_texts['technical_documentation'], 'markdown'),
            ('def process_data():\n    return result', 'code'),
            ('<html><body>Content</body></html>', 'html'),
            (sample_texts['simple_text'], 'text')
        ]
        
        for content, expected_type in test_cases:
            detected_type = neural_engine._detect_content_type(content)
            assert detected_type == expected_type
    
    async def test_semantic_chunking(self, neural_engine, sample_texts):
        """Test semantic chunking functionality"""
        content = sample_texts['structured_content']
        
        # Process with semantic chunking
        context = await neural_engine.process_content(content)
        extraction_data = context.layer_outputs[ProcessingLayer.EXTRACTION]
        
        chunks = extraction_data['chunks']
        assert len(chunks) >= 3  # Should have multiple chunks for structured content
        
        # Verify chunk properties
        for chunk in chunks:
            assert 'content' in chunk
            assert 'size' in chunk
            assert 'chunk_id' in chunk
            assert len(chunk['content']) > 0
            assert chunk['size'] == len(chunk['content'])
    
    async def test_concept_extraction(self, neural_engine, sample_texts):
        """Test concept extraction from various content types"""
        content = sample_texts['complex_content']
        
        context = await neural_engine.process_content(content)
        processing_data = context.layer_outputs[ProcessingLayer.PROCESSING]
        
        concepts = processing_data['concepts']
        assert len(concepts) > 0
        
        # Verify concept structure
        for concept in concepts:
            assert 'id' in concept
            assert 'name' in concept
            assert 'type' in concept
            assert 'content' in concept
            assert 'taxonomy_path' in concept
    
    async def test_entity_extraction(self, neural_engine, sample_texts):
        """Test entity extraction functionality"""
        content = sample_texts['academic_paper']
        
        context = await neural_engine.process_content(content)
        processing_data = context.layer_outputs[ProcessingLayer.PROCESSING]
        
        entities = processing_data['entities']
        assert len(entities) > 0
        
        # Verify entity structure
        for entity in entities:
            assert 'name' in entity
            assert 'type' in entity
            assert 'confidence' in entity
            assert isinstance(entity['confidence'], float)
    
    async def test_parallel_processing(self, neural_engine, sample_texts):
        """Test parallel chunk processing"""
        content = sample_texts['structured_content']
        
        # Measure processing time with parallel processing
        start_time = datetime.utcnow()
        context = await neural_engine.process_content(content)
        processing_time = (datetime.utcnow() - start_time).total_seconds()
        
        # Verify processing completed successfully
        assert ProcessingLayer.PROCESSING in context.layer_outputs
        processing_data = context.layer_outputs[ProcessingLayer.PROCESSING]
        assert 'chunk_results' in processing_data
        
        # Verify reasonable processing time (parallel should be faster)
        assert processing_time < 15  # Should complete quickly for test content


# Pathway Manager Tests  
class TestPathwayManager:
    """Test neural pathway management functionality"""
    
    async def test_pathway_creation_and_indexing(self, pathway_manager):
        """Test pathway creation with proper indexing"""
        # Create multiple pathways
        pathway_id1 = await pathway_manager.create_pathway(
            source_concept="machine_learning",
            target_concept="pattern_recognition", 
            relation_type=RelationType.SUPPORTS,
            strength=0.8,
            confidence=0.9
        )
        
        pathway_id2 = await pathway_manager.create_pathway(
            source_concept="deep_learning",
            target_concept="machine_learning",
            relation_type=RelationType.KIND_OF,
            strength=0.9,
            confidence=0.95
        )
        
        # Verify pathways were created
        assert pathway_id1 in pathway_manager.pathways
        assert pathway_id2 in pathway_manager.pathways
        
        # Verify indexing
        assert "machine_learning" in pathway_manager.concept_to_pathways
        assert pathway_id1 in pathway_manager.concept_to_pathways["machine_learning"]
        assert pathway_id2 in pathway_manager.concept_to_pathways["machine_learning"]
        
        # Verify relation type indexing
        assert RelationType.SUPPORTS in pathway_manager.relation_type_index
        assert pathway_id1 in pathway_manager.relation_type_index[RelationType.SUPPORTS]
        
        # Verify strength indexing
        strength_bucket = round(0.8, 1)
        assert pathway_id1 in pathway_manager.strength_index[strength_bucket]
    
    async def test_pathway_activation_and_strengthening(self, pathway_manager):
        """Test pathway activation and strength reinforcement"""
        # Create pathway
        pathway_id = await pathway_manager.create_pathway(
            source_concept="neural_networks",
            target_concept="backpropagation",
            relation_type=RelationType.IMPLEMENTED_BY,
            strength=0.6,
            confidence=0.8
        )
        
        original_pathway = pathway_manager.pathways[pathway_id]
        original_strength = original_pathway.strength
        original_count = original_pathway.activation_count
        
        # Activate pathway multiple times
        for i in range(5):
            activated = await pathway_manager.activate_pathway(
                pathway_id, 
                {'activation_boost': 0.1, 'semantic_importance': 0.8}
            )
            assert activated is True
        
        # Verify strengthening occurred
        updated_pathway = pathway_manager.pathways[pathway_id]
        assert updated_pathway.strength > original_strength
        assert updated_pathway.activation_count == original_count + 5
        
        # Verify semantic importance boost was applied
        assert updated_pathway.strength >= original_strength + 0.05  # Additional boost from high semantic importance
    
    async def test_all_relationship_types(self, pathway_manager):
        """Test creation of all 11 relationship types"""
        relationship_tests = [
            (RelationType.KIND_OF, "dog", "animal"),
            (RelationType.PART_OF, "wheel", "car"), 
            (RelationType.PRECEDES, "training", "deployment"),
            (RelationType.DEPENDS_ON, "graduation", "coursework"),
            (RelationType.SUPPORTS, "evidence", "hypothesis"),
            (RelationType.CONTRADICTS, "theory_a", "theory_b"),
            (RelationType.ANALOG_TO, "brain", "computer"),
            (RelationType.EXEMPLIFIES, "sparrow", "bird"),
            (RelationType.IMPLEMENTED_BY, "sorting", "quicksort"),
            (RelationType.MAPS_TO, "automobile", "car"),
            (RelationType.CO_OCCURS_WITH, "thunder", "lightning")
        ]
        
        created_pathways = []
        
        for relation_type, source, target in relationship_tests:
            pathway_id = await pathway_manager.create_pathway(
                source_concept=source,
                target_concept=target,
                relation_type=relation_type,
                strength=0.7,
                confidence=0.8
            )
            created_pathways.append((pathway_id, relation_type))
        
        # Verify all pathways were created
        assert len(created_pathways) == 11
        
        # Verify each relation type is properly indexed
        for pathway_id, relation_type in created_pathways:
            assert pathway_id in pathway_manager.pathways
            assert pathway_id in pathway_manager.relation_type_index[relation_type]
            
            pathway = pathway_manager.pathways[pathway_id]
            assert pathway.relation_type == relation_type
    
    async def test_decay_calculations(self, pathway_manager):
        """Test sophisticated decay calculation mechanisms"""
        # Create pathway with known parameters
        pathway_id = await pathway_manager.create_pathway(
            source_concept="algorithm",
            target_concept="optimization",
            relation_type=RelationType.SUPPORTS,
            strength=0.9,
            confidence=0.8
        )
        
        pathway = pathway_manager.pathways[pathway_id]
        
        # Test temporal decay
        old_activation = pathway.last_activation
        pathway.last_activation = datetime.utcnow() - timedelta(days=10)
        
        temporal_context = {'semantic_importance': 0.5}
        decay_amount = pathway_manager.decay_manager.calculate_decay(pathway, temporal_context)
        
        # Verify decay factors
        assert decay_amount > 0.001  # Minimum bound
        assert decay_amount < 0.9    # Maximum bound
        
        # Apply decay and verify strength reduction
        original_strength = pathway.strength
        new_strength = pathway_manager.decay_manager.apply_decay(pathway, temporal_context)
        
        assert new_strength < original_strength
        assert new_strength >= 0.1  # Minimum strength floor
        
        # Test semantic importance effect
        high_importance_context = {'semantic_importance': 0.9}
        high_importance_decay = pathway_manager.decay_manager.calculate_decay(pathway, high_importance_context)
        
        low_importance_context = {'semantic_importance': 0.1}  
        low_importance_decay = pathway_manager.decay_manager.calculate_decay(pathway, low_importance_context)
        
        assert high_importance_decay < low_importance_decay  # High importance should decay slower
    
    async def test_hebbian_strengthening(self, pathway_manager):
        """Test Hebbian learning strengthening mechanism"""
        # Create connected pathways
        pathway_ids = []
        concepts = ["neuron_a", "neuron_b", "neuron_c"]
        
        for i in range(len(concepts)):
            for j in range(i + 1, len(concepts)):
                pathway_id = await pathway_manager.create_pathway(
                    source_concept=concepts[i],
                    target_concept=concepts[j],
                    relation_type=RelationType.CO_OCCURS_WITH,
                    strength=0.5,
                    confidence=0.7
                )
                pathway_ids.append(pathway_id)
        
        # Record original strengths
        original_strengths = {pid: pathway_manager.pathways[pid].strength for pid in pathway_ids}
        
        # Create activation pattern where all concepts are highly active
        activation_pattern = {
            "neuron_a": 0.9,
            "neuron_b": 0.8, 
            "neuron_c": 0.85
        }
        
        # Apply Hebbian strengthening
        pathways = [pathway_manager.pathways[pid] for pid in pathway_ids]
        pathway_manager.strength_optimizer.hebbian_strengthening(pathways, activation_pattern)
        
        # Verify strengthening occurred
        for pathway_id in pathway_ids:
            pathway = pathway_manager.pathways[pathway_id]
            assert pathway.strength > original_strengths[pathway_id]
            assert pathway.strength <= 1.0  # Respect upper bound
    
    async def test_competitive_normalization(self, pathway_manager):
        """Test competitive normalization to prevent runaway strengthening"""
        concept_id = "central_concept"
        
        # Create multiple strong pathways from one concept
        pathway_ids = []
        for i in range(5):
            pathway_id = await pathway_manager.create_pathway(
                source_concept=concept_id,
                target_concept=f"connected_concept_{i}",
                relation_type=RelationType.SUPPORTS,
                strength=0.9,  # Very high strength
                confidence=0.8
            )
            pathway_ids.append(pathway_id)
        
        # Record total strength before normalization
        total_strength_before = sum(
            pathway_manager.pathways[pid].strength for pid in pathway_ids
        )
        
        # Apply competitive normalization
        pathways = list(pathway_manager.pathways.values())
        pathway_manager.strength_optimizer.competitive_normalization(pathways, concept_id)
        
        # Verify normalization occurred
        total_strength_after = sum(
            pathway_manager.pathways[pid].strength for pid in pathway_ids
        )
        
        assert total_strength_after <= pathway_manager.strength_optimizer.normalization_factor
        assert total_strength_after < total_strength_before
        
        # Verify individual strengths are still positive
        for pathway_id in pathway_ids:
            assert pathway_manager.pathways[pathway_id].strength > 0
    
    async def test_temporal_strengthening(self, pathway_manager):
        """Test temporal strengthening based on activation patterns"""
        # Create pathways with recent activations
        pathway_ids = []
        concepts = ["concept_x", "concept_y", "concept_z"]
        
        for i in range(len(concepts)):
            for j in range(i + 1, len(concepts)):
                pathway_id = await pathway_manager.create_pathway(
                    source_concept=concepts[i],
                    target_concept=concepts[j],
                    relation_type=RelationType.CO_OCCURS_WITH,
                    strength=0.6
                )
                
                # Activate pathways recently
                await pathway_manager.activate_pathway(pathway_id)
                pathway_ids.append(pathway_id)
        
        # Record original strengths
        original_strengths = {pid: pathway_manager.pathways[pid].strength for pid in pathway_ids}
        
        # Apply temporal strengthening
        temporal_window = timedelta(hours=1)
        pathways = list(pathway_manager.pathways.values())
        pathway_manager.strength_optimizer.temporal_strengthening(pathways, temporal_window)
        
        # Verify strengthening occurred for co-activated pathways
        strengthened_count = 0
        for pathway_id in pathway_ids:
            current_strength = pathway_manager.pathways[pathway_id].strength
            if current_strength > original_strengths[pathway_id]:
                strengthened_count += 1
        
        assert strengthened_count > 0  # At least some pathways should be strengthened
    
    async def test_pathway_clustering(self, pathway_manager):
        """Test pathway clustering functionality"""
        # Create clusters of related pathways
        cluster_concepts = [
            ("ai", "machine_learning"), ("ai", "deep_learning"),
            ("machine_learning", "algorithms"), ("machine_learning", "data_science"),
            ("deep_learning", "neural_networks"), ("deep_learning", "backpropagation")
        ]
        
        for source, target in cluster_concepts:
            await pathway_manager.create_pathway(
                source_concept=source,
                target_concept=target,
                relation_type=RelationType.KIND_OF,
                strength=0.8
            )
        
        # Find clusters
        clusters = await pathway_manager.find_pathway_clusters(min_cluster_size=2)
        
        assert len(clusters) > 0
        
        # Verify cluster properties
        for cluster in clusters:
            assert len(cluster.pathways) >= 2
            assert cluster.cluster_strength > 0
            assert cluster.average_strength > 0
            assert isinstance(cluster.cluster_id, str)
    
    async def test_memory_consolidation(self, pathway_manager):
        """Test comprehensive memory consolidation process"""
        # Create diverse pathways with different strengths and usage patterns
        pathways_data = [
            ("active_concept_1", "active_concept_2", 0.9, 5),  # High strength, high usage
            ("unused_concept_1", "unused_concept_2", 0.3, 0),  # Low strength, no usage
            ("medium_concept_1", "medium_concept_2", 0.6, 2),  # Medium strength, some usage
        ]
        
        pathway_ids = []
        for source, target, strength, activation_count in pathways_data:
            pathway_id = await pathway_manager.create_pathway(
                source_concept=source,
                target_concept=target,
                relation_type=RelationType.SUPPORTS,
                strength=strength
            )
            
            # Simulate activation history
            pathway = pathway_manager.pathways[pathway_id]
            pathway.activation_count = activation_count
            if activation_count > 0:
                pathway.last_activation = datetime.utcnow() - timedelta(hours=1)
            else:
                pathway.last_activation = datetime.utcnow() - timedelta(days=30)
            
            pathway_ids.append(pathway_id)
        
        initial_count = len(pathway_manager.pathways)
        
        # Run consolidation
        consolidation_stats = await pathway_manager.consolidate_pathways("adaptive")
        
        # Verify consolidation results
        assert 'strengthened' in consolidation_stats
        assert 'weakened' in consolidation_stats
        assert 'removed' in consolidation_stats
        assert 'clustered' in consolidation_stats
        assert 'consolidation_time' in consolidation_stats
        assert 'total_pathways' in consolidation_stats
        
        # Verify some pathways were processed
        total_processed = (consolidation_stats['strengthened'] + 
                         consolidation_stats['weakened'] + 
                         consolidation_stats['removed'])
        assert total_processed > 0
        
        # Verify very weak pathways were likely removed
        final_count = len(pathway_manager.pathways)
        if consolidation_stats['removed'] > 0:
            assert final_count < initial_count
    
    async def test_state_persistence(self, pathway_manager, temp_state_files):
        """Test pathway manager state saving and loading"""
        # Create some pathways and concept nodes
        pathway_id = await pathway_manager.create_pathway(
            source_concept="persistence_test_a",
            target_concept="persistence_test_b",
            relation_type=RelationType.DEPENDS_ON,
            strength=0.85,
            confidence=0.9,
            provenance=["test_source"]
        )
        
        # Add a concept node
        concept_node = ConceptNode(
            id="test_concept",
            name="Test Concept",
            node_type="concept",
            content="Test concept for persistence",
            taxonomy_path=["test", "persistence"],
            attributes={"test_attr": "value"}
        )
        pathway_manager.concept_nodes["test_concept"] = concept_node
        
        # Save state
        save_path = temp_state_files / "test_state.json"
        await pathway_manager.save_state(save_path)
        
        assert save_path.exists()
        
        # Create new pathway manager and load state
        new_manager = PathwayManager()
        await new_manager.load_state(save_path)
        
        # Verify state was restored
        assert pathway_id in new_manager.pathways
        assert "test_concept" in new_manager.concept_nodes
        
        restored_pathway = new_manager.pathways[pathway_id]
        assert restored_pathway.source_concept == "persistence_test_a"
        assert restored_pathway.target_concept == "persistence_test_b"
        assert restored_pathway.relation_type == RelationType.DEPENDS_ON
        assert restored_pathway.strength == 0.85
        assert restored_pathway.confidence == 0.9
        
        restored_concept = new_manager.concept_nodes["test_concept"]
        assert restored_concept.name == "Test Concept"
        assert restored_concept.node_type == "concept"
        assert restored_concept.taxonomy_path == ["test", "persistence"]


# Text Pipeline Tests
class TestTextPipeline:
    """Test the complete text processing pipeline"""
    
    async def test_complete_pipeline_processing(self, text_pipeline, sample_texts):
        """Test complete text pipeline with all stages"""
        content = sample_texts['complex_content']
        metadata = {'source': 'test_document', 'author': 'test_author'}
        
        # Run complete pipeline
        results = await text_pipeline.process_text(content, metadata)
        
        # Verify all stages completed
        expected_stages = list(PipelineStage)
        assert all(stage in results['stages_completed'] for stage in expected_stages)
        
        # Verify core results structure
        assert 'content' in results
        assert 'metadata' in results
        assert 'chunks' in results
        assert 'taxonomy' in results
        assert 'neural_pathways' in results
        assert 'context_assembly' in results
        assert 'metrics' in results
        assert 'errors' in results
        
        # Verify metrics
        metrics = results['metrics']
        assert metrics.content_length == len(content)
        assert metrics.chunks_created > 0
        assert metrics.concepts_extracted > 0
        assert metrics.pathways_created > 0
        assert metrics.quality_score > 0
        
        # Verify no errors occurred
        assert len(results['errors']) == 0
    
    async def test_semantic_chunking_accuracy(self, text_pipeline, sample_texts):
        """Test semantic chunking with various content types"""
        test_cases = [
            (sample_texts['structured_content'], 6),  # Should create multiple chunks for structured content
            (sample_texts['simple_text'], 1),         # Single sentence should be one chunk
            (sample_texts['academic_paper'], 3),      # Academic paper should have multiple sections
        ]
        
        for content, expected_min_chunks in test_cases:
            results = await text_pipeline.process_text(
                content, 
                stages=[PipelineStage.INTAKE, PipelineStage.SEMANTIC_CHUNKING]
            )
            
            chunks = results['chunks']
            assert len(chunks) >= expected_min_chunks
            
            # Verify chunk quality
            for chunk in chunks:
                assert isinstance(chunk, SemanticChunk)
                assert len(chunk.content) > 0
                assert chunk.token_count > 0
                assert 0.0 <= chunk.semantic_boundary_score <= 1.0
    
    async def test_hierarchical_taxonomy_classification(self, text_pipeline, sample_texts):
        """Test taxonomic classification across hierarchy levels"""
        content = sample_texts['technical_documentation']
        
        results = await text_pipeline.process_text(
            content,
            stages=[
                PipelineStage.INTAKE,
                PipelineStage.SEMANTIC_CHUNKING, 
                PipelineStage.HIERARCHICAL_TAXONOMY
            ]
        )
        
        taxonomy = results['taxonomy']
        assert isinstance(taxonomy, TaxonomyClassification)
        
        # Verify taxonomy levels are populated
        classifications = taxonomy.all_classifications
        assert len(classifications['topic']) > 0
        assert len(classifications['concept']) > 0
        assert taxonomy.evidence_level in ['anecdote', 'case', 'observational', 'RCT', 'meta']
        assert 'text' in taxonomy.modality
        
        # Technical content should be classified appropriately
        topics = [topic.lower() for topic in taxonomy.topic]
        assert any('technology' in topic or 'software' in topic for topic in topics)
    
    async def test_neural_pathway_creation_accuracy(self, text_pipeline, sample_texts):
        """Test accurate neural pathway creation from content"""
        content = sample_texts['complex_content']
        
        results = await text_pipeline.process_text(content)
        
        # Verify pathways were created
        assert results['metrics'].pathways_created > 0
        assert results['metrics'].pathways_activated > 0
        
        # Check pathway manager state
        pathway_manager = text_pipeline.pathway_manager
        assert len(pathway_manager.pathways) > 0
        
        # Verify relationship types are diverse
        relation_types = set()
        for pathway in pathway_manager.pathways.values():
            relation_types.add(pathway.relation_type)
        
        assert len(relation_types) > 1  # Should have multiple relationship types
        
        # Verify some pathways have reasonable strengths
        pathway_strengths = [p.strength for p in pathway_manager.pathways.values()]
        assert max(pathway_strengths) > 0.5
        assert min(pathway_strengths) > 0.0
    
    async def test_context_assembly_quality(self, text_pipeline, sample_texts):
        """Test context assembly for reasoning"""
        content = sample_texts['academic_paper']
        
        results = await text_pipeline.process_text(content)
        
        context_assembly = results['context_assembly']
        assert isinstance(context_assembly, ContextAssembly)
        
        # Verify context components
        assert context_assembly.primary_content == content
        assert len(context_assembly.supporting_chunks) > 0
        assert context_assembly.context_strength > 0
        assert len(context_assembly.relevance_scores) > 0
        
        # Verify relevance scores are reasonable
        for score in context_assembly.relevance_scores.values():
            assert 0.0 <= score <= 1.0
        
        # Verify taxonomy context is present
        assert isinstance(context_assembly.taxonomy_context, TaxonomyClassification)
    
    async def test_parallel_vs_sequential_processing(self, text_pipeline, sample_texts):
        """Test parallel processing performance vs sequential"""
        content = sample_texts['structured_content']
        
        # Test with parallel processing enabled
        text_pipeline.parallel_processing = True
        start_time = datetime.utcnow()
        parallel_results = await text_pipeline.process_text(content)
        parallel_time = (datetime.utcnow() - start_time).total_seconds()
        
        # Test with parallel processing disabled
        text_pipeline.parallel_processing = False
        start_time = datetime.utcnow()
        sequential_results = await text_pipeline.process_text(content)
        sequential_time = (datetime.utcnow() - start_time).total_seconds()
        
        # Verify results are comparable
        assert len(parallel_results['chunks']) == len(sequential_results['chunks'])
        assert parallel_results['metrics'].concepts_extracted == sequential_results['metrics'].concepts_extracted
        
        # Parallel should not be significantly slower (may not always be faster due to overhead in small tests)
        assert parallel_time < sequential_time * 2
    
    async def test_quality_validation(self, text_pipeline, sample_texts):
        """Test pipeline quality validation and scoring"""
        content = sample_texts['complex_content']
        
        results = await text_pipeline.process_text(content)
        
        # Verify validation was performed
        assert 'validation' in results
        validation = results['validation']
        
        assert 'passed' in validation
        assert 'quality_score' in validation
        assert 'quality_factors' in validation
        assert 'error_penalty' in validation
        
        # Quality score should be reasonable for good content
        quality_score = validation['quality_score']
        assert 0.0 <= quality_score <= 1.0
        
        # For complex content, quality should be decent
        assert quality_score >= 0.3
        
        # Verify quality factors contribute appropriately
        quality_factors = validation['quality_factors']
        assert len(quality_factors) > 0
        assert all(isinstance(factor, float) for factor in quality_factors)
    
    async def test_pipeline_state_persistence(self, text_pipeline, temp_state_files):
        """Test pipeline state saving and loading"""
        # Process some content to create state
        content = "Test content for state persistence"
        await text_pipeline.process_text(content)
        
        # Save pipeline state
        save_path = temp_state_files / "pipeline_state.json"
        await text_pipeline.save_pipeline_state(save_path)
        
        assert save_path.exists()
        
        # Verify pathway manager state was also saved
        pathway_state_path = temp_state_files / "pipeline_state_pathways.json"
        assert pathway_state_path.exists()
        
        # Load state into new pipeline
        new_pipeline = TextPipeline(text_pipeline.config)
        await new_pipeline.load_pipeline_state(save_path)
        
        # Verify processing history was restored
        assert len(new_pipeline.processing_history) > 0
        
        # Verify pathway manager state was restored
        assert len(new_pipeline.pathway_manager.pathways) > 0


# Edge Cases and Error Handling Tests
class TestEdgeCasesAndErrors:
    """Test edge cases and error handling"""
    
    async def test_empty_content_handling(self, text_pipeline):
        """Test handling of empty or minimal content"""
        edge_cases = [
            "",           # Empty string
            " ",          # Single space
            "\n\n",       # Only newlines
            "A",          # Single character
            "Short.",     # Very short content
        ]
        
        for content in edge_cases:
            results = await text_pipeline.process_text(content)
            
            # Should complete without errors (though may produce minimal results)
            assert 'errors' in results
            assert results['metrics'].content_length == len(content)
            
            # Quality score may be low but should not error
            assert 0.0 <= results['metrics'].quality_score <= 1.0
    
    async def test_very_large_content_handling(self, text_pipeline):
        """Test handling of very large content"""
        # Generate large content
        large_content = "This is a test sentence. " * 1000  # ~25KB
        
        results = await text_pipeline.process_text(large_content)
        
        # Should complete successfully
        assert len(results['errors']) == 0
        assert results['metrics'].content_length == len(large_content)
        assert results['metrics'].chunks_created > 10  # Should create many chunks
        
        # Processing time should be reasonable
        assert results['metrics'].processing_time.total_seconds() < 60
    
    async def test_malformed_content_handling(self, text_pipeline):
        """Test handling of malformed or problematic content"""
        problematic_cases = [
            "🚀🌟💫⭐🔥" * 100,  # Emoji-heavy content
            "A" * 10000,           # Repetitive content
            "\x00\x01\x02",       # Control characters
            "Mixed\tcontent\nwith\rvarious\fwhitespace",  # Mixed whitespace
        ]
        
        for content in problematic_cases:
            results = await text_pipeline.process_text(content)
            
            # Should handle gracefully without crashing
            assert 'metrics' in results
            assert isinstance(results['metrics'].quality_score, float)
    
    async def test_pathway_capacity_limits(self, pathway_manager_config):
        """Test pathway manager capacity management"""
        # Create manager with low capacity
        config = pathway_manager_config.copy()
        config['max_pathways'] = 10
        
        manager = PathwayManager(config)
        
        # Create pathways beyond capacity
        pathway_ids = []
        for i in range(15):
            pathway_id = await manager.create_pathway(
                source_concept=f"concept_{i}",
                target_concept=f"target_{i}",
                relation_type=RelationType.CO_OCCURS_WITH,
                strength=0.5 + (i * 0.01)  # Varying strengths
            )
            pathway_ids.append(pathway_id)
        
        # Verify capacity management
        assert len(manager.pathways) <= config['max_pathways']
        
        # Stronger pathways should be retained
        remaining_pathways = list(manager.pathways.values())
        if len(remaining_pathways) < 15:
            avg_strength = sum(p.strength for p in remaining_pathways) / len(remaining_pathways)
            assert avg_strength > 0.55  # Should keep stronger pathways
    
    async def test_concurrent_pathway_operations(self, pathway_manager):
        """Test concurrent pathway operations for thread safety"""
        # Create multiple concurrent operations
        tasks = []
        
        # Concurrent pathway creation
        for i in range(20):
            task = pathway_manager.create_pathway(
                source_concept=f"concurrent_source_{i}",
                target_concept=f"concurrent_target_{i}",
                relation_type=RelationType.SUPPORTS,
                strength=0.7
            )
            tasks.append(task)
        
        # Execute concurrently
        pathway_ids = await asyncio.gather(*tasks, return_exceptions=True)
        
        # Verify all operations completed
        successful_ids = [pid for pid in pathway_ids if isinstance(pid, str)]
        assert len(successful_ids) == 20
        
        # Verify all pathways exist
        for pathway_id in successful_ids:
            assert pathway_id in pathway_manager.pathways
    
    async def test_memory_consolidation_with_no_pathways(self, pathway_manager):
        """Test consolidation when no pathways exist"""
        # Run consolidation on empty manager
        stats = await pathway_manager.consolidate_pathways()
        
        # Should complete without error
        assert 'consolidation_time' in stats
        assert stats['total_pathways'] == 0
        assert stats['strengthened'] == 0
        assert stats['weakened'] == 0
        assert stats['removed'] == 0
    
    @pytest.mark.parametrize("invalid_relation", ["invalid_relation", None, 123])
    async def test_invalid_relationship_types(self, pathway_manager, invalid_relation):
        """Test handling of invalid relationship types"""
        with pytest.raises((ValueError, TypeError, AttributeError)):
            await pathway_manager.create_pathway(
                source_concept="test_source",
                target_concept="test_target",
                relation_type=invalid_relation,
                strength=0.5
            )
    
    async def test_decay_calculation_edge_cases(self, pathway_manager):
        """Test decay calculations with edge case values"""
        # Create pathway
        pathway_id = await pathway_manager.create_pathway(
            source_concept="edge_case_source",
            target_concept="edge_case_target",
            relation_type=RelationType.SUPPORTS,
            strength=0.1,  # Minimum strength
            confidence=1.0  # Maximum confidence
        )
        
        pathway = pathway_manager.pathways[pathway_id]
        
        # Test with extreme contexts
        edge_contexts = [
            {'semantic_importance': 0.0},  # Minimum importance
            {'semantic_importance': 1.0},  # Maximum importance  
            {},                            # Empty context
            {'semantic_importance': -0.5}, # Invalid negative (should be handled gracefully)
            {'semantic_importance': 1.5},  # Invalid high value (should be handled gracefully)
        ]
        
        for context in edge_contexts:
            # Should not crash and should return bounded values
            decay = pathway_manager.decay_manager.calculate_decay(pathway, context)
            assert 0.001 <= decay <= 0.9  # Within expected bounds
            
            # Apply decay should also be bounded
            new_strength = pathway_manager.decay_manager.apply_decay(pathway, context)
            assert 0.1 <= new_strength <= 1.0  # Within strength bounds


# Performance and Load Tests
class TestPerformanceAndLoad:
    """Test performance characteristics and load handling"""
    
    @pytest.mark.asyncio
    async def test_processing_performance_benchmarks(self, text_pipeline, sample_texts):
        """Test processing performance across different content sizes"""
        performance_data = {}
        
        for content_name, content in sample_texts.items():
            start_time = datetime.utcnow()
            results = await text_pipeline.process_text(content)
            processing_time = (datetime.utcnow() - start_time).total_seconds()
            
            performance_data[content_name] = {
                'content_length': len(content),
                'processing_time': processing_time,
                'chunks_created': results['metrics'].chunks_created,
                'concepts_extracted': results['metrics'].concepts_extracted,
                'pathways_created': results['metrics'].pathways_created,
                'quality_score': results['metrics'].quality_score
            }
        
        # Verify reasonable performance
        for content_name, data in performance_data.items():
            # Processing should complete in reasonable time
            assert data['processing_time'] < 30, f"{content_name} took too long: {data['processing_time']}s"
            
            # Should produce reasonable outputs relative to input size
            if data['content_length'] > 100:
                assert data['chunks_created'] > 0
                assert data['concepts_extracted'] > 0
    
    async def test_pathway_manager_scalability(self, pathway_manager_config):
        """Test pathway manager performance with many pathways"""
        # Create manager with higher capacity
        config = pathway_manager_config.copy()
        config['max_pathways'] = 1000
        
        manager = PathwayManager(config)
        
        # Measure pathway creation performance
        creation_times = []
        for i in range(100):
            start_time = datetime.utcnow()
            await manager.create_pathway(
                source_concept=f"scale_test_source_{i}",
                target_concept=f"scale_test_target_{i}",
                relation_type=RelationType.CO_OCCURS_WITH,
                strength=0.5 + (i * 0.005)
            )
            creation_time = (datetime.utcnow() - start_time).total_seconds()
            creation_times.append(creation_time)
        
        # Verify performance doesn't degrade significantly
        avg_early = sum(creation_times[:10]) / 10
        avg_late = sum(creation_times[-10:]) / 10
        
        # Later creations should not be more than 5x slower
        assert avg_late < avg_early * 5
        
        # Test retrieval performance
        start_time = datetime.utcnow()
        pathways = await manager.get_pathways_for_concept("scale_test_source_50")
        retrieval_time = (datetime.utcnow() - start_time).total_seconds()
        
        assert retrieval_time < 1.0  # Should be very fast
        assert len(pathways) > 0
    
    async def test_memory_consolidation_performance(self, pathway_manager):
        """Test consolidation performance with many pathways"""
        # Create many pathways
        for i in range(200):
            await pathway_manager.create_pathway(
                source_concept=f"perf_source_{i}",
                target_concept=f"perf_target_{i}",
                relation_type=RelationType.SUPPORTS,
                strength=0.3 + (i * 0.002),  # Varying strengths
                confidence=0.5 + (i * 0.001)
            )
        
        # Measure consolidation performance
        start_time = datetime.utcnow()
        stats = await pathway_manager.consolidate_pathways("adaptive")
        consolidation_time = (datetime.utcnow() - start_time).total_seconds()
        
        # Should complete in reasonable time
        assert consolidation_time < 10.0
        assert stats['consolidation_time'] == consolidation_time
        
        # Should process pathways efficiently
        total_processed = (stats['strengthened'] + stats['weakened'] + stats['removed'])
        assert total_processed > 0
    
    async def test_concurrent_processing_load(self, text_pipeline, sample_texts):
        """Test concurrent processing of multiple documents"""
        # Create multiple processing tasks
        tasks = []
        content_items = list(sample_texts.values())[:3]  # Use first 3 samples
        
        for i, content in enumerate(content_items):
            task = text_pipeline.process_text(
                content, 
                {'source': f'concurrent_test_{i}'}
            )
            tasks.append(task)
        
        # Execute concurrently
        start_time = datetime.utcnow()
        results = await asyncio.gather(*tasks, return_exceptions=True)
        total_time = (datetime.utcnow() - start_time).total_seconds()
        
        # Verify all completed successfully
        successful_results = [r for r in results if not isinstance(r, Exception)]
        assert len(successful_results) == len(content_items)
        
        # Should complete in reasonable time
        assert total_time < 60
        
        # Verify each result is valid
        for result in successful_results:
            assert 'metrics' in result
            assert result['metrics'].quality_score > 0
            assert len(result['errors']) == 0


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])