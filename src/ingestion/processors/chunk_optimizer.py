"""
Intelligent Chunk Optimizer
Optimizes text chunking strategies based on content type, structure, and semantic coherence.
"""

import asyncio
import logging
import re
import math
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple, Union, Any
from enum import Enum
import statistics

import numpy as np
from nltk.tokenize import sent_tokenize, word_tokenize, paragraph_tokenize
from nltk.corpus import stopwords
import nltk
from sentence_transformers import SentenceTransformer
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.cluster import AgglomerativeClustering
import spacy
from textstat import flesch_reading_ease


class ChunkingStrategy(Enum):
    """Available chunking strategies."""
    FIXED_SIZE = "fixed_size"
    SENTENCE_BOUNDARY = "sentence_boundary"
    PARAGRAPH_BOUNDARY = "paragraph_boundary"
    SEMANTIC_SIMILARITY = "semantic_similarity"
    TOPIC_SEGMENTATION = "topic_segmentation"
    STRUCTURAL_ELEMENTS = "structural_elements"
    ADAPTIVE_HYBRID = "adaptive_hybrid"


class ContentType(Enum):
    """Content types for optimized chunking."""
    ACADEMIC_PAPER = "academic_paper"
    TECHNICAL_DOC = "technical_doc"
    BLOG_POST = "blog_post"
    NEWS_ARTICLE = "news_article"
    LEGAL_DOCUMENT = "legal_document"
    NARRATIVE_TEXT = "narrative_text"
    REFERENCE_MANUAL = "reference_manual"
    CONVERSATIONAL = "conversational"
    UNKNOWN = "unknown"


@dataclass
class ChunkMetadata:
    """Metadata for a text chunk."""
    chunk_id: str
    start_position: int
    end_position: int
    sentence_count: int
    word_count: int
    character_count: int
    semantic_density: float
    coherence_score: float
    complexity_score: float
    topic_keywords: List[str] = field(default_factory=list)
    structural_markers: List[str] = field(default_factory=list)


@dataclass
class OptimizedChunk:
    """An optimized text chunk with metadata."""
    content: str
    metadata: ChunkMetadata
    embedding: Optional[List[float]] = None
    quality_score: float = 0.0


@dataclass
class ChunkingConfig:
    """Configuration for chunk optimization."""
    strategy: ChunkingStrategy = ChunkingStrategy.ADAPTIVE_HYBRID
    target_chunk_size: int = 512
    min_chunk_size: int = 100
    max_chunk_size: int = 1000
    overlap_percentage: float = 0.1
    preserve_sentence_boundaries: bool = True
    preserve_paragraph_boundaries: bool = True
    semantic_similarity_threshold: float = 0.7
    enable_quality_filtering: bool = True
    min_quality_score: float = 0.3
    content_type: ContentType = ContentType.UNKNOWN


class ChunkingStrategy(ABC):
    """Abstract base class for chunking strategies."""
    
    @abstractmethod
    async def chunk_text(self, text: str, config: ChunkingConfig) -> List[OptimizedChunk]:
        """Chunk text according to strategy."""
        pass
    
    @abstractmethod
    def get_strategy_name(self) -> str:
        """Get strategy name."""
        pass


class FixedSizeChunker(ChunkingStrategy):
    """Fixed-size chunking with optional boundary preservation."""
    
    async def chunk_text(self, text: str, config: ChunkingConfig) -> List[OptimizedChunk]:
        """Chunk text into fixed-size chunks."""
        chunks = []
        
        if config.preserve_sentence_boundaries:
            sentences = sent_tokenize(text)
            current_chunk = ""
            sentence_start = 0
            chunk_id = 0
            
            for i, sentence in enumerate(sentences):
                test_chunk = current_chunk + " " + sentence if current_chunk else sentence
                
                if len(test_chunk.split()) <= config.target_chunk_size or not current_chunk:
                    current_chunk = test_chunk
                else:
                    # Finalize current chunk
                    if current_chunk:
                        chunk = await self._create_chunk(
                            current_chunk, chunk_id, sentence_start, i-1, config
                        )
                        chunks.append(chunk)
                        chunk_id += 1
                    
                    # Start new chunk
                    current_chunk = sentence
                    sentence_start = i
            
            # Add final chunk
            if current_chunk:
                chunk = await self._create_chunk(
                    current_chunk, chunk_id, sentence_start, len(sentences)-1, config
                )
                chunks.append(chunk)
        
        else:
            # Simple word-based chunking
            words = text.split()
            chunk_size = config.target_chunk_size
            overlap = int(chunk_size * config.overlap_percentage)
            
            for i in range(0, len(words), chunk_size - overlap):
                chunk_words = words[i:i + chunk_size]
                chunk_text = " ".join(chunk_words)
                
                metadata = ChunkMetadata(
                    chunk_id=f"chunk_{i//chunk_size}",
                    start_position=i,
                    end_position=i + len(chunk_words),
                    sentence_count=len(sent_tokenize(chunk_text)),
                    word_count=len(chunk_words),
                    character_count=len(chunk_text),
                    semantic_density=0.0,
                    coherence_score=0.0,
                    complexity_score=0.0
                )
                
                chunk = OptimizedChunk(
                    content=chunk_text,
                    metadata=metadata,
                    quality_score=0.5
                )
                chunks.append(chunk)
        
        return chunks
    
    async def _create_chunk(self, content: str, chunk_id: int, 
                          start_sentence: int, end_sentence: int, 
                          config: ChunkingConfig) -> OptimizedChunk:
        """Create a chunk with metadata."""
        sentences = sent_tokenize(content)
        words = word_tokenize(content)
        
        # Calculate semantic density
        content_words = [w.lower() for w in words if w.isalpha() and w.lower() not in stopwords.words('english')]
        semantic_density = len(set(content_words)) / len(words) if words else 0.0
        
        # Calculate complexity score
        complexity_score = flesch_reading_ease(content) / 100 if len(content) > 10 else 0.5
        
        metadata = ChunkMetadata(
            chunk_id=f"chunk_{chunk_id}",
            start_position=start_sentence,
            end_position=end_sentence,
            sentence_count=len(sentences),
            word_count=len(words),
            character_count=len(content),
            semantic_density=semantic_density,
            coherence_score=0.0,
            complexity_score=complexity_score
        )
        
        return OptimizedChunk(
            content=content,
            metadata=metadata,
            quality_score=semantic_density * complexity_score
        )
    
    def get_strategy_name(self) -> str:
        return "fixed_size"


class SemanticChunker(ChunkingStrategy):
    """Semantic similarity-based chunking."""
    
    def __init__(self, model_name: str = "all-MiniLM-L6-v2"):
        self.embedding_model = SentenceTransformer(model_name)
    
    async def chunk_text(self, text: str, config: ChunkingConfig) -> List[OptimizedChunk]:
        """Chunk text based on semantic similarity."""
        sentences = sent_tokenize(text)
        
        if len(sentences) < 2:
            # Single sentence or empty text
            metadata = ChunkMetadata(
                chunk_id="chunk_0",
                start_position=0,
                end_position=0,
                sentence_count=len(sentences),
                word_count=len(word_tokenize(text)),
                character_count=len(text),
                semantic_density=0.5,
                coherence_score=1.0,
                complexity_score=0.5
            )
            
            return [OptimizedChunk(
                content=text,
                metadata=metadata,
                quality_score=0.5
            )]
        
        # Generate embeddings for sentences
        embeddings = await self._generate_embeddings(sentences)
        
        # Calculate similarity matrix
        similarity_matrix = cosine_similarity(embeddings)
        
        # Find chunk boundaries based on similarity drops
        boundaries = await self._find_semantic_boundaries(
            sentences, similarity_matrix, config
        )
        
        # Create chunks
        chunks = []
        for i, (start, end) in enumerate(boundaries):
            chunk_sentences = sentences[start:end+1]
            chunk_content = " ".join(chunk_sentences)
            
            # Calculate chunk metrics
            chunk_embeddings = embeddings[start:end+1]
            coherence_score = await self._calculate_coherence(chunk_embeddings)
            
            metadata = ChunkMetadata(
                chunk_id=f"semantic_chunk_{i}",
                start_position=start,
                end_position=end,
                sentence_count=len(chunk_sentences),
                word_count=len(word_tokenize(chunk_content)),
                character_count=len(chunk_content),
                semantic_density=await self._calculate_semantic_density(chunk_content),
                coherence_score=coherence_score,
                complexity_score=flesch_reading_ease(chunk_content) / 100
            )
            
            chunk = OptimizedChunk(
                content=chunk_content,
                metadata=metadata,
                embedding=np.mean(chunk_embeddings, axis=0).tolist(),
                quality_score=coherence_score * metadata.semantic_density
            )
            chunks.append(chunk)
        
        return chunks
    
    async def _generate_embeddings(self, sentences: List[str]) -> np.ndarray:
        """Generate embeddings for sentences."""
        loop = asyncio.get_event_loop()
        embeddings = await loop.run_in_executor(
            None, self.embedding_model.encode, sentences
        )
        return embeddings
    
    async def _find_semantic_boundaries(self, sentences: List[str], 
                                      similarity_matrix: np.ndarray, 
                                      config: ChunkingConfig) -> List[Tuple[int, int]]:
        """Find chunk boundaries based on semantic similarity."""
        boundaries = []
        current_start = 0
        
        # Calculate average similarity for each sentence with its neighbors
        avg_similarities = []
        for i in range(len(sentences)):
            neighbors = []
            if i > 0:
                neighbors.append(similarity_matrix[i][i-1])
            if i < len(sentences) - 1:
                neighbors.append(similarity_matrix[i][i+1])
            
            avg_similarities.append(np.mean(neighbors) if neighbors else 1.0)
        
        # Find low similarity points as potential boundaries
        for i in range(1, len(sentences)):
            current_size = len(word_tokenize(" ".join(sentences[current_start:i+1])))
            
            # Check for semantic boundary or size limit
            if (avg_similarities[i] < config.semantic_similarity_threshold or 
                current_size >= config.max_chunk_size):
                
                boundaries.append((current_start, i-1))
                current_start = i
        
        # Add final boundary
        boundaries.append((current_start, len(sentences)-1))
        
        return boundaries
    
    async def _calculate_coherence(self, embeddings: np.ndarray) -> float:
        """Calculate coherence score for chunk embeddings."""
        if len(embeddings) < 2:
            return 1.0
        
        similarities = []
        for i in range(len(embeddings) - 1):
            sim = cosine_similarity([embeddings[i]], [embeddings[i+1]])[0][0]
            similarities.append(sim)
        
        return np.mean(similarities)
    
    async def _calculate_semantic_density(self, text: str) -> float:
        """Calculate semantic density of text."""
        words = word_tokenize(text.lower())
        content_words = [w for w in words if w.isalpha() and w not in stopwords.words('english')]
        
        if not words:
            return 0.0
        
        return len(set(content_words)) / len(words)
    
    def get_strategy_name(self) -> str:
        return "semantic_similarity"


class StructuralChunker(ChunkingStrategy):
    """Chunking based on document structure (headers, paragraphs, etc.)."""
    
    async def chunk_text(self, text: str, config: ChunkingConfig) -> List[OptimizedChunk]:
        """Chunk text based on structural elements."""
        chunks = []
        
        # Detect structure patterns
        structure_patterns = await self._detect_structure_patterns(text)
        
        if structure_patterns['has_headers']:
            chunks = await self._chunk_by_headers(text, config)
        elif structure_patterns['has_clear_paragraphs']:
            chunks = await self._chunk_by_paragraphs(text, config)
        else:
            # Fall back to sentence-based chunking
            chunks = await self._chunk_by_sentences(text, config)
        
        return chunks
    
    async def _detect_structure_patterns(self, text: str) -> Dict[str, bool]:
        """Detect structural patterns in text."""
        patterns = {
            'has_headers': bool(re.search(r'^#+\s+', text, re.MULTILINE)),  # Markdown headers
            'has_numbered_sections': bool(re.search(r'^\d+\.\s+', text, re.MULTILINE)),
            'has_clear_paragraphs': len([p for p in text.split('\n\n') if p.strip()]) > 2,
            'has_lists': bool(re.search(r'^\s*[-*+]\s+', text, re.MULTILINE)),
            'has_bullet_points': bool(re.search(r'^\s*[•▪▫‣⁃]\s+', text, re.MULTILINE))
        }
        return patterns
    
    async def _chunk_by_headers(self, text: str, config: ChunkingConfig) -> List[OptimizedChunk]:
        """Chunk text by header sections."""
        chunks = []
        
        # Find header patterns
        header_pattern = re.compile(r'^(#+)\s+(.+)$', re.MULTILINE)
        matches = list(header_pattern.finditer(text))
        
        if not matches:
            return await self._chunk_by_sentences(text, config)
        
        sections = []
        for i, match in enumerate(matches):
            start_pos = match.start()
            end_pos = matches[i+1].start() if i+1 < len(matches) else len(text)
            
            section_text = text[start_pos:end_pos].strip()
            level = len(match.group(1))
            title = match.group(2)
            
            sections.append({
                'level': level,
                'title': title,
                'content': section_text,
                'start_pos': start_pos,
                'end_pos': end_pos
            })
        
        # Create chunks from sections
        for i, section in enumerate(sections):
            # Split large sections
            section_chunks = await self._split_large_section(
                section['content'], config, section['title']
            )
            
            for j, chunk_content in enumerate(section_chunks):
                metadata = ChunkMetadata(
                    chunk_id=f"section_{i}_{j}",
                    start_position=section['start_pos'],
                    end_position=section['end_pos'],
                    sentence_count=len(sent_tokenize(chunk_content)),
                    word_count=len(word_tokenize(chunk_content)),
                    character_count=len(chunk_content),
                    semantic_density=await self._calculate_semantic_density(chunk_content),
                    coherence_score=0.8,  # Structural chunks assumed coherent
                    complexity_score=flesch_reading_ease(chunk_content) / 100,
                    structural_markers=[f"header_level_{section['level']}", section['title']]
                )
                
                chunk = OptimizedChunk(
                    content=chunk_content,
                    metadata=metadata,
                    quality_score=0.8
                )
                chunks.append(chunk)
        
        return chunks
    
    async def _chunk_by_paragraphs(self, text: str, config: ChunkingConfig) -> List[OptimizedChunk]:
        """Chunk text by paragraph boundaries."""
        paragraphs = [p.strip() for p in text.split('\n\n') if p.strip()]
        chunks = []
        
        current_chunk = ""
        chunk_paragraphs = []
        chunk_id = 0
        
        for i, paragraph in enumerate(paragraphs):
            test_chunk = current_chunk + "\n\n" + paragraph if current_chunk else paragraph
            
            if len(word_tokenize(test_chunk)) <= config.target_chunk_size or not current_chunk:
                current_chunk = test_chunk
                chunk_paragraphs.append(i)
            else:
                # Finalize current chunk
                if current_chunk:
                    chunk = await self._create_structural_chunk(
                        current_chunk, chunk_id, chunk_paragraphs, "paragraph"
                    )
                    chunks.append(chunk)
                    chunk_id += 1
                
                # Start new chunk
                current_chunk = paragraph
                chunk_paragraphs = [i]
        
        # Add final chunk
        if current_chunk:
            chunk = await self._create_structural_chunk(
                current_chunk, chunk_id, chunk_paragraphs, "paragraph"
            )
            chunks.append(chunk)
        
        return chunks
    
    async def _chunk_by_sentences(self, text: str, config: ChunkingConfig) -> List[OptimizedChunk]:
        """Chunk text by sentence boundaries with size limits."""
        sentences = sent_tokenize(text)
        chunks = []
        
        current_chunk = ""
        sentence_indices = []
        chunk_id = 0
        
        for i, sentence in enumerate(sentences):
            test_chunk = current_chunk + " " + sentence if current_chunk else sentence
            
            if len(word_tokenize(test_chunk)) <= config.target_chunk_size or not current_chunk:
                current_chunk = test_chunk
                sentence_indices.append(i)
            else:
                # Finalize current chunk
                if current_chunk:
                    chunk = await self._create_structural_chunk(
                        current_chunk, chunk_id, sentence_indices, "sentence"
                    )
                    chunks.append(chunk)
                    chunk_id += 1
                
                # Start new chunk
                current_chunk = sentence
                sentence_indices = [i]
        
        # Add final chunk
        if current_chunk:
            chunk = await self._create_structural_chunk(
                current_chunk, chunk_id, sentence_indices, "sentence"
            )
            chunks.append(chunk)
        
        return chunks
    
    async def _split_large_section(self, content: str, config: ChunkingConfig, 
                                 title: str) -> List[str]:
        """Split large sections into manageable chunks."""
        words = word_tokenize(content)
        
        if len(words) <= config.max_chunk_size:
            return [content]
        
        # Split by sentences first
        sentences = sent_tokenize(content)
        chunks = []
        current_chunk = ""
        
        for sentence in sentences:
            test_chunk = current_chunk + " " + sentence if current_chunk else sentence
            
            if len(word_tokenize(test_chunk)) <= config.target_chunk_size:
                current_chunk = test_chunk
            else:
                if current_chunk:
                    chunks.append(current_chunk)
                current_chunk = sentence
        
        if current_chunk:
            chunks.append(current_chunk)
        
        return chunks
    
    async def _create_structural_chunk(self, content: str, chunk_id: int, 
                                     indices: List[int], 
                                     structure_type: str) -> OptimizedChunk:
        """Create a structural chunk with metadata."""
        metadata = ChunkMetadata(
            chunk_id=f"{structure_type}_{chunk_id}",
            start_position=min(indices) if indices else 0,
            end_position=max(indices) if indices else 0,
            sentence_count=len(sent_tokenize(content)),
            word_count=len(word_tokenize(content)),
            character_count=len(content),
            semantic_density=await self._calculate_semantic_density(content),
            coherence_score=0.7,
            complexity_score=flesch_reading_ease(content) / 100,
            structural_markers=[structure_type]
        )
        
        return OptimizedChunk(
            content=content,
            metadata=metadata,
            quality_score=metadata.coherence_score * metadata.semantic_density
        )
    
    async def _calculate_semantic_density(self, text: str) -> float:
        """Calculate semantic density of text."""
        words = word_tokenize(text.lower())
        content_words = [w for w in words if w.isalpha() and w not in stopwords.words('english')]
        
        if not words:
            return 0.0
        
        return len(set(content_words)) / len(words)
    
    def get_strategy_name(self) -> str:
        return "structural_elements"


class AdaptiveChunker(ChunkingStrategy):
    """Adaptive chunking that selects the best strategy based on content analysis."""
    
    def __init__(self):
        self.strategies = {
            ChunkingStrategy.FIXED_SIZE: FixedSizeChunker(),
            ChunkingStrategy.SEMANTIC_SIMILARITY: SemanticChunker(),
            ChunkingStrategy.STRUCTURAL_ELEMENTS: StructuralChunker()
        }
    
    async def chunk_text(self, text: str, config: ChunkingConfig) -> List[OptimizedChunk]:
        """Adaptively select and apply the best chunking strategy."""
        # Analyze content characteristics
        content_analysis = await self._analyze_content(text)
        
        # Select optimal strategy
        selected_strategy = await self._select_strategy(content_analysis, config)
        
        # Apply selected strategy
        chunker = self.strategies[selected_strategy]
        chunks = await chunker.chunk_text(text, config)
        
        # Post-process and optimize chunks
        optimized_chunks = await self._optimize_chunks(chunks, config)
        
        return optimized_chunks
    
    async def _analyze_content(self, text: str) -> Dict[str, Any]:
        """Analyze content characteristics to inform strategy selection."""
        analysis = {}
        
        # Basic text statistics
        sentences = sent_tokenize(text)
        paragraphs = [p.strip() for p in text.split('\n\n') if p.strip()]
        words = word_tokenize(text)
        
        analysis['sentence_count'] = len(sentences)
        analysis['paragraph_count'] = len(paragraphs)
        analysis['word_count'] = len(words)
        analysis['avg_sentence_length'] = len(words) / len(sentences) if sentences else 0
        
        # Structural features
        analysis['has_headers'] = bool(re.search(r'^#+\s+', text, re.MULTILINE))
        analysis['has_lists'] = bool(re.search(r'^\s*[-*+]\s+', text, re.MULTILINE))
        analysis['has_numbered_sections'] = bool(re.search(r'^\d+\.\s+', text, re.MULTILINE))
        
        # Content type detection
        analysis['content_type'] = await self._detect_content_type(text)
        
        # Complexity metrics
        analysis['readability_score'] = flesch_reading_ease(text) if len(text) > 10 else 50
        analysis['vocabulary_diversity'] = len(set(words)) / len(words) if words else 0
        
        return analysis
    
    async def _detect_content_type(self, text: str) -> ContentType:
        """Detect content type based on linguistic patterns."""
        text_lower = text.lower()
        
        # Academic paper indicators
        academic_indicators = ['abstract', 'introduction', 'methodology', 'results', 
                             'conclusion', 'references', 'figure', 'table']
        academic_score = sum(1 for indicator in academic_indicators if indicator in text_lower)
        
        # Technical documentation indicators
        tech_indicators = ['function', 'parameter', 'returns', 'example', 'usage',
                          'api', 'configuration', 'installation']
        tech_score = sum(1 for indicator in tech_indicators if indicator in text_lower)
        
        # Legal document indicators
        legal_indicators = ['whereas', 'herein', 'thereof', 'pursuant', 'agreement',
                          'contract', 'section', 'clause']
        legal_score = sum(1 for indicator in legal_indicators if indicator in text_lower)
        
        # Blog/article indicators
        blog_indicators = ['blog', 'posted', 'author', 'share', 'comment', 'like']
        blog_score = sum(1 for indicator in blog_indicators if indicator in text_lower)
        
        # Determine content type
        scores = {
            ContentType.ACADEMIC_PAPER: academic_score,
            ContentType.TECHNICAL_DOC: tech_score,
            ContentType.LEGAL_DOCUMENT: legal_score,
            ContentType.BLOG_POST: blog_score
        }
        
        max_score_type = max(scores, key=scores.get)
        return max_score_type if scores[max_score_type] > 2 else ContentType.UNKNOWN
    
    async def _select_strategy(self, analysis: Dict[str, Any], 
                             config: ChunkingConfig) -> ChunkingStrategy:
        """Select optimal chunking strategy based on content analysis."""
        # Strategy selection rules
        
        # Prefer structural chunking for well-structured content
        if (analysis['has_headers'] or 
            analysis['has_numbered_sections'] or 
            analysis['paragraph_count'] > 5):
            return ChunkingStrategy.STRUCTURAL_ELEMENTS
        
        # Use semantic chunking for longer, complex content
        if (analysis['word_count'] > 1000 and 
            analysis['vocabulary_diversity'] > 0.4 and
            analysis['sentence_count'] > 20):
            return ChunkingStrategy.SEMANTIC_SIMILARITY
        
        # Default to fixed-size for simple or short content
        return ChunkingStrategy.FIXED_SIZE
    
    async def _optimize_chunks(self, chunks: List[OptimizedChunk], 
                             config: ChunkingConfig) -> List[OptimizedChunk]:
        """Post-process and optimize chunks."""
        optimized = []
        
        for chunk in chunks:
            # Filter by quality if enabled
            if config.enable_quality_filtering:
                if chunk.quality_score < config.min_quality_score:
                    continue
            
            # Size validation
            if chunk.metadata.word_count < config.min_chunk_size:
                # Try to merge with adjacent chunks or skip
                continue
            elif chunk.metadata.word_count > config.max_chunk_size:
                # Split oversized chunks
                sub_chunks = await self._split_oversized_chunk(chunk, config)
                optimized.extend(sub_chunks)
            else:
                optimized.append(chunk)
        
        return optimized
    
    async def _split_oversized_chunk(self, chunk: OptimizedChunk, 
                                   config: ChunkingConfig) -> List[OptimizedChunk]:
        """Split chunks that exceed maximum size."""
        # Use fixed-size splitting as fallback
        fixed_chunker = FixedSizeChunker()
        sub_chunks = await fixed_chunker.chunk_text(chunk.content, config)
        
        # Update chunk IDs to maintain hierarchy
        for i, sub_chunk in enumerate(sub_chunks):
            sub_chunk.metadata.chunk_id = f"{chunk.metadata.chunk_id}_sub_{i}"
        
        return sub_chunks
    
    def get_strategy_name(self) -> str:
        return "adaptive_hybrid"


class ChunkOptimizer:
    """Main chunk optimizer that coordinates different chunking strategies."""
    
    def __init__(self):
        self.logger = logging.getLogger(__name__)
        self.strategies = {
            ChunkingStrategy.FIXED_SIZE: FixedSizeChunker(),
            ChunkingStrategy.SEMANTIC_SIMILARITY: SemanticChunker(),
            ChunkingStrategy.STRUCTURAL_ELEMENTS: StructuralChunker(),
            ChunkingStrategy.ADAPTIVE_HYBRID: AdaptiveChunker()
        }
        
        # Initialize NLTK resources
        self._init_nltk_resources()
    
    def _init_nltk_resources(self):
        """Download required NLTK resources."""
        resources = ['punkt', 'stopwords']
        
        for resource in resources:
            try:
                nltk.data.find(f'tokenizers/{resource}')
            except LookupError:
                try:
                    nltk.download(resource, quiet=True)
                except Exception as e:
                    self.logger.warning(f"Could not download NLTK resource {resource}: {e}")
    
    async def optimize_chunks(self, text: str, 
                            config: Optional[ChunkingConfig] = None) -> List[OptimizedChunk]:
        """Optimize text chunking based on configuration."""
        if not config:
            config = ChunkingConfig()
        
        if not text or not text.strip():
            return []
        
        try:
            # Select and apply chunking strategy
            strategy = self.strategies[config.strategy]
            chunks = await strategy.chunk_text(text, config)
            
            # Calculate embeddings if not already present
            chunks_with_embeddings = await self._add_embeddings(chunks, config.strategy)
            
            # Calculate quality scores
            chunks_with_scores = await self._calculate_quality_scores(chunks_with_embeddings)
            
            # Sort by position
            chunks_with_scores.sort(key=lambda x: x.metadata.start_position)
            
            self.logger.info(f"Created {len(chunks_with_scores)} optimized chunks using {strategy.get_strategy_name()} strategy")
            
            return chunks_with_scores
        
        except Exception as e:
            self.logger.error(f"Error in chunk optimization: {e}")
            # Fallback to simple fixed-size chunking
            return await self._fallback_chunking(text, config)
    
    async def _add_embeddings(self, chunks: List[OptimizedChunk], 
                            strategy: ChunkingStrategy) -> List[OptimizedChunk]:
        """Add embeddings to chunks that don't have them."""
        chunks_needing_embeddings = [c for c in chunks if c.embedding is None]
        
        if not chunks_needing_embeddings:
            return chunks
        
        try:
            # Generate embeddings for chunks without them
            if strategy == ChunkingStrategy.SEMANTIC_SIMILARITY:
                # Semantic chunker already has embeddings
                return chunks
            
            # Use sentence transformer for other strategies
            model = SentenceTransformer("all-MiniLM-L6-v2")
            texts = [c.content for c in chunks_needing_embeddings]
            
            loop = asyncio.get_event_loop()
            embeddings = await loop.run_in_executor(None, model.encode, texts)
            
            for chunk, embedding in zip(chunks_needing_embeddings, embeddings):
                chunk.embedding = embedding.tolist()
        
        except Exception as e:
            self.logger.warning(f"Could not generate embeddings: {e}")
        
        return chunks
    
    async def _calculate_quality_scores(self, chunks: List[OptimizedChunk]) -> List[OptimizedChunk]:
        """Calculate comprehensive quality scores for chunks."""
        for chunk in chunks:
            try:
                # Factors for quality score
                factors = []
                
                # Size factor (prefer chunks close to target size)
                size_factor = 1.0 - abs(chunk.metadata.word_count - 512) / 512
                factors.append(max(0.1, size_factor))
                
                # Semantic density
                factors.append(chunk.metadata.semantic_density)
                
                # Coherence score
                factors.append(chunk.metadata.coherence_score)
                
                # Complexity factor (readability)
                factors.append(chunk.metadata.complexity_score)
                
                # Structural factor (bonus for structural markers)
                structural_factor = 0.8 if chunk.metadata.structural_markers else 0.6
                factors.append(structural_factor)
                
                # Calculate weighted average
                weights = [0.2, 0.3, 0.3, 0.15, 0.05]
                chunk.quality_score = sum(f * w for f, w in zip(factors, weights))
                chunk.quality_score = max(0.0, min(1.0, chunk.quality_score))
            
            except Exception as e:
                self.logger.warning(f"Error calculating quality score for chunk {chunk.metadata.chunk_id}: {e}")
                chunk.quality_score = 0.5
        
        return chunks
    
    async def _fallback_chunking(self, text: str, 
                               config: ChunkingConfig) -> List[OptimizedChunk]:
        """Fallback to simple fixed-size chunking."""
        try:
            fixed_chunker = FixedSizeChunker()
            return await fixed_chunker.chunk_text(text, config)
        except Exception as e:
            self.logger.error(f"Even fallback chunking failed: {e}")
            return []
    
    def get_available_strategies(self) -> List[str]:
        """Get list of available chunking strategies."""
        return [strategy.value for strategy in ChunkingStrategy]
    
    async def analyze_text_for_optimal_strategy(self, text: str) -> Dict[str, Any]:
        """Analyze text and recommend optimal chunking strategy."""
        adaptive_chunker = AdaptiveChunker()
        analysis = await adaptive_chunker._analyze_content(text)
        
        # Add strategy recommendation
        selected_strategy = await adaptive_chunker._select_strategy(analysis, ChunkingConfig())
        analysis['recommended_strategy'] = selected_strategy.value
        
        return analysis


# Example usage
async def main():
    """Example usage of chunk optimizer."""
    optimizer = ChunkOptimizer()
    
    sample_text = """
    # Introduction to Machine Learning
    
    Machine learning is a subset of artificial intelligence that focuses on developing
    algorithms that can learn and make decisions from data. This field has grown
    rapidly in recent years due to advances in computing power and data availability.
    
    ## Supervised Learning
    
    Supervised learning algorithms learn from labeled training data. Common examples
    include classification and regression problems. Popular algorithms include:
    
    - Decision Trees
    - Random Forest
    - Support Vector Machines
    - Neural Networks
    
    ## Unsupervised Learning
    
    Unsupervised learning finds patterns in data without labeled examples. This
    includes clustering, dimensionality reduction, and anomaly detection.
    
    ## Deep Learning
    
    Deep learning uses neural networks with multiple layers to model complex patterns
    in data. It has been particularly successful in computer vision and natural
    language processing applications.
    """
    
    # Test different strategies
    strategies = [
        ChunkingStrategy.FIXED_SIZE,
        ChunkingStrategy.STRUCTURAL_ELEMENTS,
        ChunkingStrategy.ADAPTIVE_HYBRID
    ]
    
    for strategy in strategies:
        config = ChunkingConfig(
            strategy=strategy,
            target_chunk_size=200,
            preserve_sentence_boundaries=True
        )
        
        chunks = await optimizer.optimize_chunks(sample_text, config)
        
        print(f"\n{strategy.value.upper()} STRATEGY:")
        print(f"Generated {len(chunks)} chunks")
        
        for i, chunk in enumerate(chunks):
            print(f"\nChunk {i+1} (Quality: {chunk.quality_score:.2f}):")
            print(f"Words: {chunk.metadata.word_count}")
            print(f"Content: {chunk.content[:100]}...")


if __name__ == "__main__":
    asyncio.run(main())