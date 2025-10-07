"""
Text Processing Pipeline - Complete orchestration flow integrating semantic chunking,
hierarchical taxonomy layers, and context assembly with neural pathways.
"""

import asyncio
import logging
from datetime import datetime, timedelta
from typing import Dict, Any, List, Optional, Tuple, Union, Callable
from dataclasses import dataclass, field
from enum import Enum
import json
import hashlib
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor, as_completed

from ..core.neural_engine import NeuralEngine, ProcessingLayer, RelationType, ProcessingContext
from ..core.pathway_manager import PathwayManager

logger = logging.getLogger(__name__)


class PipelineStage(Enum):
    """Pipeline stages for comprehensive text processing"""
    INTAKE = "intake"                      # Document ingestion and metadata extraction
    SEMANTIC_CHUNKING = "semantic_chunking" # Intelligent content segmentation  
    HIERARCHICAL_TAXONOMY = "hierarchical_taxonomy"  # Multi-layer classification
    ENTITY_RELATIONSHIP = "entity_relationship"      # Entity extraction and linking
    NEURAL_PATHWAY = "neural_pathway"      # Pathway creation and activation
    CONTEXT_ASSEMBLY = "context_assembly"  # Context preparation and optimization
    VALIDATION = "validation"              # Quality assurance and verification


@dataclass
class PipelineMetrics:
    """Comprehensive metrics for pipeline performance tracking"""
    processing_time: timedelta = field(default_factory=lambda: timedelta(0))
    content_length: int = 0
    chunks_created: int = 0
    concepts_extracted: int = 0
    entities_extracted: int = 0
    pathways_created: int = 0
    pathways_activated: int = 0
    taxonomy_levels: int = 0
    context_vectors: int = 0
    error_count: int = 0
    quality_score: float = 0.0
    
    def to_dict(self) -> Dict[str, Any]:
        return {
            'processing_time_seconds': self.processing_time.total_seconds(),
            'content_length': self.content_length,
            'chunks_created': self.chunks_created,
            'concepts_extracted': self.concepts_extracted,
            'entities_extracted': self.entities_extracted,
            'pathways_created': self.pathways_created,
            'pathways_activated': self.pathways_activated,
            'taxonomy_levels': self.taxonomy_levels,
            'context_vectors': self.context_vectors,
            'error_count': self.error_count,
            'quality_score': self.quality_score
        }


@dataclass
class SemanticChunk:
    """Enhanced semantic chunk with hierarchical context"""
    chunk_id: str
    content: str
    chunk_type: str = "paragraph"  # paragraph, section, chapter, code_block, table
    hierarchy_level: int = 0
    parent_chunk_id: Optional[str] = None
    child_chunk_ids: List[str] = field(default_factory=list)
    semantic_boundary_score: float = 0.0
    concepts: List[str] = field(default_factory=list)
    entities: List[str] = field(default_factory=list)
    embedding: Optional[List[float]] = None
    metadata: Dict[str, Any] = field(default_factory=dict)
    
    @property
    def token_count(self) -> int:
        return len(self.content.split())
    
    @property
    def is_leaf_chunk(self) -> bool:
        return len(self.child_chunk_ids) == 0


@dataclass
class TaxonomyClassification:
    """Multi-layer hierarchical taxonomy classification"""
    topic: List[str] = field(default_factory=list)          # broad areas
    theme: List[str] = field(default_factory=list)          # sub-angles/perspectives
    concept: List[str] = field(default_factory=list)        # crisp ideas
    term: List[str] = field(default_factory=list)           # glossary entries
    idea: List[str] = field(default_factory=list)           # author-specific framing
    pattern: List[str] = field(default_factory=list)        # reusable schema/method
    method: List[str] = field(default_factory=list)         # research/clinical/engineering
    evidence_level: str = "anecdote"                         # anecdote, case, observational, RCT, meta
    modality: List[str] = field(default_factory=lambda: ["text"])  # text, code, math, video, audio
    
    @property
    def all_classifications(self) -> Dict[str, List[str]]:
        return {
            'topic': self.topic,
            'theme': self.theme,
            'concept': self.concept,
            'term': self.term,
            'idea': self.idea,
            'pattern': self.pattern,
            'method': self.method,
            'evidence_level': [self.evidence_level],
            'modality': self.modality
        }


@dataclass
class ContextAssembly:
    """Assembled context for reasoning and response generation"""
    context_id: str
    primary_content: str
    supporting_chunks: List[SemanticChunk] = field(default_factory=list)
    activated_pathways: List[str] = field(default_factory=list)
    concept_network: Dict[str, Any] = field(default_factory=dict)
    taxonomy_context: TaxonomyClassification = field(default_factory=TaxonomyClassification)
    context_strength: float = 0.0
    relevance_scores: Dict[str, float] = field(default_factory=dict)
    assembly_metadata: Dict[str, Any] = field(default_factory=dict)
    
    def add_chunk(self, chunk: SemanticChunk, relevance: float = 1.0):
        """Add supporting chunk with relevance scoring"""
        self.supporting_chunks.append(chunk)
        self.relevance_scores[chunk.chunk_id] = relevance
    
    def calculate_context_strength(self):
        """Calculate overall context strength based on components"""
        if not self.supporting_chunks:
            self.context_strength = 0.0
            return
        
        chunk_strength = sum(self.relevance_scores.values()) / len(self.supporting_chunks)
        pathway_strength = len(self.activated_pathways) * 0.1
        concept_strength = len(self.concept_network) * 0.05
        
        self.context_strength = min(1.0, chunk_strength + pathway_strength + concept_strength)


class SemanticChunker:
    """Advanced semantic chunking with hierarchical boundary detection"""
    
    def __init__(self, config: Dict[str, Any] = None):
        self.config = config or {}
        self.min_chunk_size = self.config.get('min_chunk_size', 200)
        self.max_chunk_size = self.config.get('max_chunk_size', 1000)
        self.overlap_size = self.config.get('overlap_size', 50)
        self.boundary_threshold = self.config.get('boundary_threshold', 0.6)
        
    async def chunk_content(self, content: str, metadata: Dict[str, Any] = None) -> List[SemanticChunk]:
        """Create semantic chunks with hierarchical structure"""
        metadata = metadata or {}
        
        # Detect content structure
        structure = self._analyze_content_structure(content)
        
        # Create hierarchical chunks
        chunks = []
        
        if structure['type'] == 'structured':
            chunks = await self._chunk_structured_content(content, structure)
        else:
            chunks = await self._chunk_unstructured_content(content)
        
        # Apply overlap where beneficial
        chunks = self._apply_intelligent_overlap(chunks)
        
        # Calculate semantic boundaries
        await self._calculate_semantic_boundaries(chunks)
        
        return chunks
    
    def _analyze_content_structure(self, content: str) -> Dict[str, Any]:
        """Analyze content to detect structure patterns"""
        lines = content.split('\n')
        
        # Detect markdown/heading structure
        heading_pattern = 0
        list_pattern = 0
        code_pattern = 0
        
        for line in lines:
            line = line.strip()
            if line.startswith('#'):
                heading_pattern += 1
            elif line.startswith(('- ', '* ', '1. ')):
                list_pattern += 1
            elif line.startswith('```') or line.startswith('    '):
                code_pattern += 1
        
        total_lines = len([l for l in lines if l.strip()])
        
        structure_type = "unstructured"
        if heading_pattern > total_lines * 0.05:
            structure_type = "structured"
        
        return {
            'type': structure_type,
            'heading_ratio': heading_pattern / max(1, total_lines),
            'list_ratio': list_pattern / max(1, total_lines),
            'code_ratio': code_pattern / max(1, total_lines),
            'total_lines': total_lines
        }
    
    async def _chunk_structured_content(self, content: str, structure: Dict[str, Any]) -> List[SemanticChunk]:
        """Chunk structured content using hierarchical boundaries"""
        chunks = []
        lines = content.split('\n')
        
        current_chunk = []
        current_level = 0
        chunk_counter = 0
        
        for line in lines:
            line_stripped = line.strip()
            
            # Detect heading levels
            if line_stripped.startswith('#'):
                # Start new chunk at heading boundaries
                if current_chunk and len(' '.join(current_chunk)) > self.min_chunk_size:
                    chunk = self._create_chunk_from_lines(current_chunk, chunk_counter, current_level)
                    chunks.append(chunk)
                    chunk_counter += 1
                    current_chunk = []
                
                current_level = len(line_stripped.split()[0])  # Count # symbols
            
            current_chunk.append(line)
            
            # Check max chunk size
            if len(' '.join(current_chunk)) > self.max_chunk_size:
                chunk = self._create_chunk_from_lines(current_chunk, chunk_counter, current_level)
                chunks.append(chunk)
                chunk_counter += 1
                current_chunk = []
        
        # Add final chunk
        if current_chunk:
            chunk = self._create_chunk_from_lines(current_chunk, chunk_counter, current_level)
            chunks.append(chunk)
        
        return chunks
    
    async def _chunk_unstructured_content(self, content: str) -> List[SemanticChunk]:
        """Chunk unstructured content using sentence and paragraph boundaries"""
        chunks = []
        paragraphs = content.split('\n\n')
        
        current_chunk = []
        chunk_counter = 0
        
        for paragraph in paragraphs:
            paragraph = paragraph.strip()
            if not paragraph:
                continue
            
            # Check if adding paragraph exceeds max size
            current_size = len(' '.join(current_chunk))
            paragraph_size = len(paragraph)
            
            if current_size + paragraph_size > self.max_chunk_size and current_chunk:
                # Create chunk from current content
                chunk = self._create_chunk_from_paragraphs(current_chunk, chunk_counter)
                chunks.append(chunk)
                chunk_counter += 1
                current_chunk = [paragraph]
            else:
                current_chunk.append(paragraph)
        
        # Add final chunk
        if current_chunk:
            chunk = self._create_chunk_from_paragraphs(current_chunk, chunk_counter)
            chunks.append(chunk)
        
        return chunks
    
    def _create_chunk_from_lines(self, lines: List[str], chunk_id: int, hierarchy_level: int) -> SemanticChunk:
        """Create semantic chunk from lines with hierarchy"""
        content = '\n'.join(lines)
        
        return SemanticChunk(
            chunk_id=f"chunk_{chunk_id}",
            content=content,
            chunk_type="structured_section",
            hierarchy_level=hierarchy_level,
            metadata={'line_count': len(lines)}
        )
    
    def _create_chunk_from_paragraphs(self, paragraphs: List[str], chunk_id: int) -> SemanticChunk:
        """Create semantic chunk from paragraphs"""
        content = '\n\n'.join(paragraphs)
        
        return SemanticChunk(
            chunk_id=f"chunk_{chunk_id}",
            content=content,
            chunk_type="paragraph_group",
            hierarchy_level=0,
            metadata={'paragraph_count': len(paragraphs)}
        )
    
    def _apply_intelligent_overlap(self, chunks: List[SemanticChunk]) -> List[SemanticChunk]:
        """Apply overlap between chunks where semantically beneficial"""
        if len(chunks) < 2:
            return chunks
        
        for i in range(len(chunks) - 1):
            current_chunk = chunks[i]
            next_chunk = chunks[i + 1]
            
            # Calculate if overlap would be beneficial
            if self._should_overlap(current_chunk, next_chunk):
                overlap_content = self._create_overlap_content(current_chunk, next_chunk)
                next_chunk.content = overlap_content + '\n\n' + next_chunk.content
        
        return chunks
    
    def _should_overlap(self, chunk1: SemanticChunk, chunk2: SemanticChunk) -> bool:
        """Determine if chunks should overlap based on semantic continuity"""
        # Simple heuristic: overlap if chunks are in same hierarchy level
        return chunk1.hierarchy_level == chunk2.hierarchy_level
    
    def _create_overlap_content(self, chunk1: SemanticChunk, chunk2: SemanticChunk) -> str:
        """Create overlap content between two chunks"""
        # Take last portion of first chunk
        sentences = chunk1.content.split('. ')
        if len(sentences) >= 2:
            return '. '.join(sentences[-2:])
        return sentences[-1] if sentences else ""
    
    async def _calculate_semantic_boundaries(self, chunks: List[SemanticChunk]):
        """Calculate semantic boundary scores for chunks"""
        for i, chunk in enumerate(chunks):
            boundary_score = self._calculate_boundary_score(chunk, i, chunks)
            chunk.semantic_boundary_score = boundary_score
    
    def _calculate_boundary_score(self, chunk: SemanticChunk, index: int, all_chunks: List[SemanticChunk]) -> float:
        """Calculate semantic boundary score for a chunk"""
        score = 0.5  # Base score
        
        # Boost score for hierarchical boundaries
        if chunk.chunk_type == "structured_section":
            score += 0.2
        
        # Boost for size appropriateness
        token_count = chunk.token_count
        if self.min_chunk_size <= token_count <= self.max_chunk_size:
            score += 0.1
        
        # Boost for content completeness (ends with sentence)
        if chunk.content.rstrip().endswith(('.', '!', '?')):
            score += 0.1
        
        return min(1.0, score)


class HierarchicalTaxonomy:
    """Multi-layer taxonomic classification system"""
    
    def __init__(self, config: Dict[str, Any] = None):
        self.config = config or {}
        self.taxonomy_model = self.config.get('taxonomy_model', 'rule_based')  # rule_based, ml_based
        
        # Load taxonomy templates
        self.taxonomy_rules = self._load_taxonomy_rules()
        
    def _load_taxonomy_rules(self) -> Dict[str, Any]:
        """Load taxonomic classification rules"""
        return {
            'topic_patterns': {
                'technology': ['AI', 'machine learning', 'software', 'programming', 'computer'],
                'science': ['research', 'study', 'analysis', 'experiment', 'hypothesis'],
                'business': ['strategy', 'management', 'marketing', 'finance', 'operations'],
                'education': ['learning', 'teaching', 'course', 'curriculum', 'instruction']
            },
            'theme_patterns': {
                'implementation': ['build', 'create', 'develop', 'implement', 'design'],
                'analysis': ['analyze', 'examine', 'evaluate', 'assess', 'review'],
                'optimization': ['improve', 'optimize', 'enhance', 'efficient', 'performance'],
                'troubleshooting': ['debug', 'fix', 'solve', 'error', 'problem']
            },
            'concept_patterns': {
                'algorithms': ['algorithm', 'sort', 'search', 'optimization', 'complexity'],
                'data_structures': ['array', 'list', 'tree', 'graph', 'hash'],
                'design_patterns': ['singleton', 'factory', 'observer', 'strategy', 'decorator']
            },
            'evidence_levels': {
                'meta': ['meta-analysis', 'systematic review', 'meta study'],
                'RCT': ['randomized', 'controlled trial', 'RCT', 'double blind'],
                'observational': ['observational', 'cohort', 'case-control', 'survey'],
                'case': ['case study', 'case report', 'single case'],
                'anecdote': ['anecdotal', 'personal experience', 'testimonial']
            }
        }
    
    async def classify_content(self, content: str, existing_concepts: List[str] = None) -> TaxonomyClassification:
        """Classify content into hierarchical taxonomy"""
        existing_concepts = existing_concepts or []
        
        classification = TaxonomyClassification()
        
        # Extract topics
        classification.topic = self._classify_topics(content)
        
        # Extract themes based on topics
        classification.theme = self._classify_themes(content, classification.topic)
        
        # Extract concepts
        classification.concept = self._classify_concepts(content, existing_concepts)
        
        # Extract terms (glossary entries)
        classification.term = self._extract_terms(content)
        
        # Identify ideas (author-specific framing)
        classification.idea = self._extract_ideas(content)
        
        # Identify patterns
        classification.pattern = self._identify_patterns(content)
        
        # Identify methods
        classification.method = self._identify_methods(content)
        
        # Determine evidence level
        classification.evidence_level = self._determine_evidence_level(content)
        
        # Determine modality
        classification.modality = self._determine_modality(content)
        
        return classification
    
    def _classify_topics(self, content: str) -> List[str]:
        """Classify high-level topics"""
        content_lower = content.lower()
        topics = []
        
        for topic, patterns in self.taxonomy_rules['topic_patterns'].items():
            if any(pattern.lower() in content_lower for pattern in patterns):
                topics.append(topic)
        
        return topics[:3]  # Limit to top 3 topics
    
    def _classify_themes(self, content: str, topics: List[str]) -> List[str]:
        """Classify themes based on content and topics"""
        content_lower = content.lower()
        themes = []
        
        for theme, patterns in self.taxonomy_rules['theme_patterns'].items():
            if any(pattern.lower() in content_lower for pattern in patterns):
                themes.append(theme)
        
        return themes[:2]  # Limit to top 2 themes
    
    def _classify_concepts(self, content: str, existing_concepts: List[str]) -> List[str]:
        """Extract and classify concepts"""
        content_lower = content.lower()
        concepts = []
        
        # Add existing concepts that appear in content
        for concept in existing_concepts:
            if concept.lower() in content_lower:
                concepts.append(concept)
        
        # Extract new concepts using patterns
        for concept_type, patterns in self.taxonomy_rules['concept_patterns'].items():
            if any(pattern.lower() in content_lower for pattern in patterns):
                concepts.append(concept_type)
        
        return list(set(concepts))[:5]  # Unique, limit to 5
    
    def _extract_terms(self, content: str) -> List[str]:
        """Extract glossary terms"""
        # Simple extraction of capitalized terms and technical terms
        words = content.split()
        terms = []
        
        for word in words:
            word = word.strip('.,!?;:"()[]{}')
            if (word.isupper() and len(word) > 2) or (word.istitle() and len(word) > 4):
                terms.append(word)
        
        return list(set(terms))[:10]  # Unique, limit to 10
    
    def _extract_ideas(self, content: str) -> List[str]:
        """Extract author-specific ideas and framing"""
        # Look for opinion markers and unique framings
        idea_markers = ['I believe', 'my view', 'in my opinion', 'I propose', 'I suggest']
        ideas = []
        
        sentences = content.split('.')
        for sentence in sentences:
            if any(marker.lower() in sentence.lower() for marker in idea_markers):
                ideas.append(sentence.strip())
        
        return ideas[:3]  # Limit to 3 ideas
    
    def _identify_patterns(self, content: str) -> List[str]:
        """Identify reusable patterns and schemas"""
        pattern_indicators = ['pattern', 'template', 'framework', 'methodology', 'approach']
        patterns = []
        
        content_lower = content.lower()
        for indicator in pattern_indicators:
            if indicator in content_lower:
                patterns.append(indicator)
        
        return patterns
    
    def _identify_methods(self, content: str) -> List[str]:
        """Identify research/clinical/engineering methods"""
        method_indicators = ['method', 'technique', 'procedure', 'protocol', 'workflow']
        methods = []
        
        content_lower = content.lower()
        for indicator in method_indicators:
            if indicator in content_lower:
                methods.append(indicator)
        
        return methods
    
    def _determine_evidence_level(self, content: str) -> str:
        """Determine the evidence level of the content"""
        content_lower = content.lower()
        
        for level, patterns in self.taxonomy_rules['evidence_levels'].items():
            if any(pattern.lower() in content_lower for pattern in patterns):
                return level
        
        return 'anecdote'  # Default
    
    def _determine_modality(self, content: str) -> List[str]:
        """Determine content modality"""
        modalities = ['text']  # Always includes text
        
        content_lower = content.lower()
        
        if any(indicator in content_lower for indicator in ['```', 'def ', 'class ', 'function']):
            modalities.append('code')
        
        if any(indicator in content_lower for indicator in ['equation', 'formula', '∑', '∫', 'theorem']):
            modalities.append('math')
        
        return modalities


class TextPipeline:
    """
    Complete text processing pipeline orchestrating all components:
    - Semantic chunking with hierarchical structure
    - Multi-layer taxonomic classification  
    - Neural pathway creation and activation
    - Context assembly for reasoning
    """
    
    def __init__(self, config: Dict[str, Any] = None):
        self.config = config or {}
        
        # Initialize core components
        self.neural_engine = NeuralEngine(self.config.get('neural_engine', {}))
        self.pathway_manager = PathwayManager(self.config.get('pathway_manager', {}))
        self.semantic_chunker = SemanticChunker(self.config.get('semantic_chunker', {}))
        self.hierarchical_taxonomy = HierarchicalTaxonomy(self.config.get('hierarchical_taxonomy', {}))
        
        # Inject pathway manager into neural engine
        self.neural_engine.pathway_manager = self.pathway_manager
        
        # Pipeline configuration
        self.parallel_processing = self.config.get('parallel_processing', True)
        self.max_workers = self.config.get('max_workers', 4)
        self.quality_threshold = self.config.get('quality_threshold', 0.7)
        
        # Metrics tracking
        self.processing_history: List[PipelineMetrics] = []
        
        logger.info("Text Pipeline initialized with all components")
    
    async def process_text(self, 
                          content: str, 
                          metadata: Dict[str, Any] = None,
                          stages: List[PipelineStage] = None) -> Dict[str, Any]:
        """
        Main text processing pipeline with configurable stages
        
        Args:
            content: Text content to process
            metadata: Optional metadata for processing context
            stages: Specific stages to run (runs all if None)
            
        Returns:
            Complete processing results with metrics
        """
        start_time = datetime.utcnow()
        metadata = metadata or {}
        stages = stages or list(PipelineStage)
        
        # Initialize metrics
        metrics = PipelineMetrics(content_length=len(content))
        
        # Initialize processing context
        results = {
            'content': content,
            'metadata': metadata,
            'stages_completed': [],
            'chunks': [],
            'taxonomy': {},
            'neural_pathways': [],
            'context_assembly': None,
            'metrics': metrics,
            'errors': []
        }
        
        try:
            # Stage 1: Intake - Document analysis and preparation
            if PipelineStage.INTAKE in stages:
                await self._run_intake_stage(results)
                results['stages_completed'].append(PipelineStage.INTAKE)
            
            # Stage 2: Semantic Chunking
            if PipelineStage.SEMANTIC_CHUNKING in stages:
                await self._run_semantic_chunking_stage(results)
                results['stages_completed'].append(PipelineStage.SEMANTIC_CHUNKING)
            
            # Stage 3: Hierarchical Taxonomy
            if PipelineStage.HIERARCHICAL_TAXONOMY in stages:
                await self._run_taxonomy_stage(results)
                results['stages_completed'].append(PipelineStage.HIERARCHICAL_TAXONOMY)
            
            # Stage 4: Entity and Relationship Extraction
            if PipelineStage.ENTITY_RELATIONSHIP in stages:
                await self._run_entity_relationship_stage(results)
                results['stages_completed'].append(PipelineStage.ENTITY_RELATIONSHIP)
            
            # Stage 5: Neural Pathway Processing
            if PipelineStage.NEURAL_PATHWAY in stages:
                await self._run_neural_pathway_stage(results)
                results['stages_completed'].append(PipelineStage.NEURAL_PATHWAY)
            
            # Stage 6: Context Assembly
            if PipelineStage.CONTEXT_ASSEMBLY in stages:
                await self._run_context_assembly_stage(results)
                results['stages_completed'].append(PipelineStage.CONTEXT_ASSEMBLY)
            
            # Stage 7: Validation
            if PipelineStage.VALIDATION in stages:
                await self._run_validation_stage(results)
                results['stages_completed'].append(PipelineStage.VALIDATION)
            
        except Exception as e:
            error_msg = f"Pipeline error: {str(e)}"
            results['errors'].append(error_msg)
            metrics.error_count += 1
            logger.error(error_msg)
        
        # Finalize metrics
        metrics.processing_time = datetime.utcnow() - start_time
        results['metrics'] = metrics
        
        # Store processing history
        self.processing_history.append(metrics)
        
        logger.info(f"Text pipeline completed in {metrics.processing_time.total_seconds():.2f}s")
        
        return results
    
    async def _run_intake_stage(self, results: Dict[str, Any]):
        """Stage 1: Document intake and analysis"""
        content = results['content']
        metadata = results['metadata']
        
        # Analyze content characteristics
        content_analysis = {
            'length': len(content),
            'word_count': len(content.split()),
            'paragraph_count': len(content.split('\n\n')),
            'estimated_reading_time': len(content.split()) / 200,  # ~200 WPM
            'content_hash': hashlib.md5(content.encode()).hexdigest(),
            'language_detected': 'en',  # Placeholder for language detection
            'content_type': self._detect_content_type(content)
        }
        
        results['intake_analysis'] = content_analysis
        logger.debug(f"Intake completed: {content_analysis['word_count']} words, {content_analysis['content_type']} type")
    
    async def _run_semantic_chunking_stage(self, results: Dict[str, Any]):
        """Stage 2: Semantic chunking with hierarchical structure"""
        content = results['content']
        metadata = results['metadata']
        
        chunks = await self.semantic_chunker.chunk_content(content, metadata)
        
        results['chunks'] = chunks
        results['metrics'].chunks_created = len(chunks)
        
        logger.debug(f"Semantic chunking completed: {len(chunks)} chunks created")
    
    async def _run_taxonomy_stage(self, results: Dict[str, Any]):
        """Stage 3: Hierarchical taxonomic classification"""
        chunks = results['chunks']
        
        # Classify each chunk
        chunk_taxonomies = []
        
        if self.parallel_processing and len(chunks) > 1:
            # Process chunks in parallel
            tasks = [
                self.hierarchical_taxonomy.classify_content(chunk.content)
                for chunk in chunks
            ]
            chunk_taxonomies = await asyncio.gather(*tasks)
        else:
            # Sequential processing
            for chunk in chunks:
                taxonomy = await self.hierarchical_taxonomy.classify_content(chunk.content)
                chunk_taxonomies.append(taxonomy)
        
        # Aggregate taxonomies
        aggregated_taxonomy = self._aggregate_taxonomies(chunk_taxonomies)
        
        results['taxonomy'] = aggregated_taxonomy
        results['chunk_taxonomies'] = chunk_taxonomies
        results['metrics'].taxonomy_levels = len(aggregated_taxonomy.all_classifications)
        
        logger.debug(f"Taxonomic classification completed: {results['metrics'].taxonomy_levels} levels")
    
    async def _run_entity_relationship_stage(self, results: Dict[str, Any]):
        """Stage 4: Entity extraction and relationship identification"""
        chunks = results['chunks']
        
        # Use neural engine for entity and concept extraction
        neural_context = await self.neural_engine.process_content(
            results['content'], 
            results['metadata']
        )
        
        # Extract entities and concepts from neural processing
        if ProcessingLayer.PROCESSING in neural_context.layer_outputs:
            nlp_data = neural_context.layer_outputs[ProcessingLayer.PROCESSING]
            
            entities = nlp_data.get('entities', [])
            concepts = nlp_data.get('concepts', [])
            
            results['entities'] = entities
            results['concepts'] = concepts
            results['metrics'].entities_extracted = len(entities)
            results['metrics'].concepts_extracted = len(concepts)
            
            logger.debug(f"Entity extraction completed: {len(entities)} entities, {len(concepts)} concepts")
    
    async def _run_neural_pathway_stage(self, results: Dict[str, Any]):
        """Stage 5: Neural pathway creation and activation"""
        concepts = results.get('concepts', [])
        entities = results.get('entities', [])
        
        pathways_created = 0
        pathways_activated = 0
        
        # Create pathways between concepts
        for i, concept_a in enumerate(concepts):
            for concept_b in concepts[i+1:]:
                # Determine relationship type based on content analysis
                relation_type = self._determine_relationship_type(concept_a, concept_b, results['content'])
                
                if relation_type:
                    pathway_id = await self.pathway_manager.create_pathway(
                        source_concept=concept_a.get('id', concept_a.get('name', f"concept_{i}")),
                        target_concept=concept_b.get('id', concept_b.get('name', f"concept_{i+1}")),
                        relation_type=relation_type,
                        provenance=[results['metadata'].get('source', 'text_pipeline')]
                    )
                    pathways_created += 1
                    
                    # Activate pathway
                    activated = await self.pathway_manager.activate_pathway(pathway_id)
                    if activated:
                        pathways_activated += 1
        
        results['metrics'].pathways_created = pathways_created
        results['metrics'].pathways_activated = pathways_activated
        
        logger.debug(f"Neural pathway processing: {pathways_created} created, {pathways_activated} activated")
    
    async def _run_context_assembly_stage(self, results: Dict[str, Any]):
        """Stage 6: Context assembly for reasoning"""
        chunks = results['chunks']
        taxonomy = results.get('taxonomy', TaxonomyClassification())
        
        # Create context assembly
        context = ContextAssembly(
            context_id=f"context_{datetime.utcnow().timestamp()}",
            primary_content=results['content'],
            taxonomy_context=taxonomy
        )
        
        # Add relevant chunks
        for chunk in chunks:
            relevance = self._calculate_chunk_relevance(chunk, taxonomy)
            if relevance > 0.3:  # Relevance threshold
                context.add_chunk(chunk, relevance)
        
        # Add activated pathways
        context.activated_pathways = results.get('activated_pathways', [])
        
        # Calculate context strength
        context.calculate_context_strength()
        
        results['context_assembly'] = context
        results['metrics'].context_vectors = len(context.supporting_chunks)
        
        logger.debug(f"Context assembly completed: strength {context.context_strength:.3f}")
    
    async def _run_validation_stage(self, results: Dict[str, Any]):
        """Stage 7: Quality validation and scoring"""
        metrics = results['metrics']
        
        # Calculate quality score based on various factors
        quality_factors = []
        
        # Content processing completeness
        if metrics.chunks_created > 0:
            quality_factors.append(0.2)
        
        if metrics.concepts_extracted > 0:
            quality_factors.append(0.2)
        
        if metrics.entities_extracted > 0:
            quality_factors.append(0.1)
        
        if metrics.pathways_created > 0:
            quality_factors.append(0.2)
        
        if metrics.taxonomy_levels > 0:
            quality_factors.append(0.1)
        
        # Error penalty
        error_penalty = min(0.5, metrics.error_count * 0.1)
        
        # Processing efficiency
        if metrics.processing_time.total_seconds() < 30:  # Under 30 seconds
            quality_factors.append(0.1)
        
        # Context strength
        context = results.get('context_assembly')
        if context and context.context_strength > 0.5:
            quality_factors.append(0.1)
        
        quality_score = sum(quality_factors) - error_penalty
        metrics.quality_score = max(0.0, min(1.0, quality_score))
        
        # Validation passed if quality meets threshold
        validation_passed = metrics.quality_score >= self.quality_threshold
        
        results['validation'] = {
            'passed': validation_passed,
            'quality_score': metrics.quality_score,
            'quality_factors': quality_factors,
            'error_penalty': error_penalty
        }
        
        logger.debug(f"Validation completed: {'PASSED' if validation_passed else 'FAILED'} (score: {metrics.quality_score:.3f})")
    
    def _detect_content_type(self, content: str) -> str:
        """Detect content type for specialized processing"""
        content_lower = content.lower()
        
        if content_lower.startswith('```') or 'def ' in content or 'class ' in content:
            return 'code'
        elif content_lower.startswith('#') or '**' in content:
            return 'markdown'
        elif '<html' in content_lower or '<div' in content_lower:
            return 'html'
        elif any(indicator in content_lower for indicator in ['abstract:', 'introduction:', 'methodology:']):
            return 'academic_paper'
        else:
            return 'text'
    
    def _aggregate_taxonomies(self, taxonomies: List[TaxonomyClassification]) -> TaxonomyClassification:
        """Aggregate multiple taxonomies into a single classification"""
        aggregated = TaxonomyClassification()
        
        all_topics = []
        all_themes = []
        all_concepts = []
        all_terms = []
        all_ideas = []
        all_patterns = []
        all_methods = []
        all_modalities = []
        evidence_levels = []
        
        for taxonomy in taxonomies:
            all_topics.extend(taxonomy.topic)
            all_themes.extend(taxonomy.theme)
            all_concepts.extend(taxonomy.concept)
            all_terms.extend(taxonomy.term)
            all_ideas.extend(taxonomy.idea)
            all_patterns.extend(taxonomy.pattern)
            all_methods.extend(taxonomy.method)
            all_modalities.extend(taxonomy.modality)
            evidence_levels.append(taxonomy.evidence_level)
        
        # Remove duplicates and limit quantities
        aggregated.topic = list(set(all_topics))[:5]
        aggregated.theme = list(set(all_themes))[:3]
        aggregated.concept = list(set(all_concepts))[:10]
        aggregated.term = list(set(all_terms))[:15]
        aggregated.idea = list(set(all_ideas))[:5]
        aggregated.pattern = list(set(all_patterns))[:5]
        aggregated.method = list(set(all_methods))[:5]
        aggregated.modality = list(set(all_modalities))
        
        # Most common evidence level
        if evidence_levels:
            evidence_counter = Counter(evidence_levels)
            aggregated.evidence_level = evidence_counter.most_common(1)[0][0]
        
        return aggregated
    
    def _determine_relationship_type(self, concept_a: Dict[str, Any], concept_b: Dict[str, Any], content: str) -> Optional[RelationType]:
        """Determine relationship type between two concepts"""
        # Simplified relationship detection
        # In a full implementation, this would use NLP and semantic analysis
        
        name_a = concept_a.get('name', '').lower()
        name_b = concept_b.get('name', '').lower()
        content_lower = content.lower()
        
        # Check for explicit relationship indicators
        if f"{name_a} is a {name_b}" in content_lower or f"{name_a} is an {name_b}" in content_lower:
            return RelationType.KIND_OF
        
        if f"{name_a} part of {name_b}" in content_lower or f"{name_a} component of {name_b}" in content_lower:
            return RelationType.PART_OF
        
        if f"{name_a} before {name_b}" in content_lower or f"{name_a} then {name_b}" in content_lower:
            return RelationType.PRECEDES
        
        if f"{name_a} requires {name_b}" in content_lower or f"{name_a} depends on {name_b}" in content_lower:
            return RelationType.DEPENDS_ON
        
        if f"{name_a} supports {name_b}" in content_lower or f"{name_a} evidence for {name_b}" in content_lower:
            return RelationType.SUPPORTS
        
        # Default to co-occurrence if concepts appear close together
        if name_a in content_lower and name_b in content_lower:
            return RelationType.CO_OCCURS_WITH
        
        return None
    
    def _calculate_chunk_relevance(self, chunk: SemanticChunk, taxonomy: TaxonomyClassification) -> float:
        """Calculate relevance score for a chunk given taxonomy context"""
        relevance = 0.0
        chunk_content = chunk.content.lower()
        
        # Check topic overlap
        for topic in taxonomy.topic:
            if topic.lower() in chunk_content:
                relevance += 0.2
        
        # Check concept overlap
        for concept in taxonomy.concept:
            if concept.lower() in chunk_content:
                relevance += 0.1
        
        # Semantic boundary score contributes
        relevance += chunk.semantic_boundary_score * 0.3
        
        # Chunk size appropriateness
        if 100 <= chunk.token_count <= 800:
            relevance += 0.1
        
        return min(1.0, relevance)
    
    def get_pipeline_stats(self) -> Dict[str, Any]:
        """Get comprehensive pipeline statistics"""
        if not self.processing_history:
            return {'total_processes': 0}
        
        recent_metrics = self.processing_history[-10:]  # Last 10 processes
        
        return {
            'total_processes': len(self.processing_history),
            'average_processing_time': sum(m.processing_time.total_seconds() for m in recent_metrics) / len(recent_metrics),
            'average_chunks_per_process': sum(m.chunks_created for m in recent_metrics) / len(recent_metrics),
            'average_concepts_per_process': sum(m.concepts_extracted for m in recent_metrics) / len(recent_metrics),
            'average_pathways_per_process': sum(m.pathways_created for m in recent_metrics) / len(recent_metrics),
            'average_quality_score': sum(m.quality_score for m in recent_metrics) / len(recent_metrics),
            'total_errors': sum(m.error_count for m in self.processing_history),
            'pathway_manager_stats': self.pathway_manager.get_stats()
        }
    
    async def save_pipeline_state(self, filepath: Path):
        """Save complete pipeline state"""
        state = {
            'pipeline_config': self.config,
            'processing_history': [m.to_dict() for m in self.processing_history],
            'pipeline_stats': self.get_pipeline_stats()
        }
        
        # Save pathway manager state
        pathway_manager_path = filepath.parent / f"{filepath.stem}_pathways.json"
        await self.pathway_manager.save_state(pathway_manager_path)
        
        # Save pipeline state
        with open(filepath, 'w') as f:
            json.dump(state, f, indent=2)
        
        logger.info(f"Pipeline state saved to {filepath}")
    
    async def load_pipeline_state(self, filepath: Path):
        """Load complete pipeline state"""
        if not filepath.exists():
            logger.warning(f"Pipeline state file {filepath} does not exist")
            return
        
        with open(filepath, 'r') as f:
            state = json.load(f)
        
        # Restore processing history
        self.processing_history = [
            PipelineMetrics(**{
                k: (timedelta(seconds=v) if k == 'processing_time' else v)
                for k, v in metrics_dict.items()
            })
            for metrics_dict in state.get('processing_history', [])
        ]
        
        # Load pathway manager state
        pathway_manager_path = filepath.parent / f"{filepath.stem}_pathways.json"
        await self.pathway_manager.load_state(pathway_manager_path)
        
        logger.info(f"Pipeline state loaded from {filepath}")