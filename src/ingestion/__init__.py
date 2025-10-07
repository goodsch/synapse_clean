"""
Enhanced Ingestion System
A comprehensive content ingestion system with streaming, semantic analysis, and quality assessment.
"""

from .unified_ingester import (
    UnifiedIngester,
    IngestionConfig,
    ContentType,
    IngestionStatus,
    ContentMetadata,
    ContentChunk,
    ContentProcessor,
    TextProcessor,
    PDFProcessor,
    WebProcessor
)

from .manager import (
    IngestionManager,
    IngestionTask,
    IngestionResult,
    BatchIngestionRequest,
    IngestionPriority,
    TaskStatus,
    ProgressTracker,
    IngestionQueue,
    WorkerPool
)

from .processors.semantic_processor import (
    SemanticProcessor,
    SemanticAnalysis,
    EntityExtraction
)

from .processors.metadata_extractor import (
    MetadataExtractor,
    ComprehensiveMetadata,
    FileSystemMetadata,
    ContentMetadata as ExtractorContentMetadata,
    TechnicalMetadata,
    MediaMetadata,
    WebMetadata,
    DocumentStructure,
    QualityMetrics
)

from .processors.quality_assessor import (
    QualityAssessor,
    ComprehensiveQualityAssessment,
    ReadabilityMetrics,
    LanguageQuality,
    ContentStructure,
    InformationQuality,
    ContentFreshness,
    TechnicalQuality
)

from .processors.chunk_optimizer import (
    ChunkOptimizer,
    ChunkingConfig,
    ChunkingStrategy,
    OptimizedChunk,
    ChunkMetadata,
    ContentType as ChunkContentType,
    FixedSizeChunker,
    SemanticChunker,
    StructuralChunker,
    AdaptiveChunker
)

__all__ = [
    # Main classes
    'UnifiedIngester',
    'IngestionManager',
    'SemanticProcessor',
    'MetadataExtractor', 
    'QualityAssessor',
    'ChunkOptimizer',
    
    # Configuration
    'IngestionConfig',
    'ChunkingConfig',
    
    # Enums
    'ContentType',
    'IngestionStatus',
    'IngestionPriority',
    'TaskStatus',
    'ChunkingStrategy',
    
    # Data structures
    'ContentMetadata',
    'ContentChunk',
    'IngestionTask',
    'IngestionResult',
    'BatchIngestionRequest',
    'SemanticAnalysis',
    'ComprehensiveMetadata',
    'ComprehensiveQualityAssessment',
    'OptimizedChunk',
    'ChunkMetadata',
    
    # Processors
    'ContentProcessor',
    'TextProcessor',
    'PDFProcessor',
    'WebProcessor',
    'FixedSizeChunker',
    'SemanticChunker',
    'StructuralChunker',
    'AdaptiveChunker',
    
    # Management components
    'ProgressTracker',
    'IngestionQueue',
    'WorkerPool',
    
    # Metadata components
    'FileSystemMetadata',
    'TechnicalMetadata',
    'MediaMetadata',
    'WebMetadata',
    'DocumentStructure',
    'QualityMetrics',
    
    # Quality assessment components
    'ReadabilityMetrics',
    'LanguageQuality',
    'ContentStructure',
    'InformationQuality',
    'ContentFreshness',
    'TechnicalQuality',
    
    # Entity extraction
    'EntityExtraction'
]

__version__ = "1.0.0"