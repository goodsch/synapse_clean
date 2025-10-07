"""
Neural text processing API routes.
Provides endpoints for neural pathway analysis, text processing, and taxonomy operations.
"""
import asyncio
import time
from typing import Dict, Any, List, Optional
from datetime import datetime
from uuid import uuid4

from fastapi import APIRouter, HTTPException, Depends, Request, BackgroundTasks
from fastapi.responses import JSONResponse

from src.cortex.api.models.neural import (
    ProcessingRequest, ProcessingResult, NeuralConcept, NeuralPathway,
    PathwayQuery, PathwayResponse, AnalysisRequest, AnalysisResult,
    TaxonomyResponse, TaxonomyLevel, ProcessingMode, PathwayType,
    RelationshipEdge, ErrorDetail
)

# Initialize router
router = APIRouter(prefix="/neural", tags=["Neural Processing"])


class NeuralProcessor:
    """Core neural text processing engine."""
    
    def __init__(self):
        self.processing_cache: Dict[str, Any] = {}
        self.pathway_database: Dict[str, NeuralPathway] = {}
        self.concept_database: Dict[str, NeuralConcept] = {}
        self.taxonomy_cache: Optional[TaxonomyResponse] = None
    
    async def process_text(self, request: ProcessingRequest) -> ProcessingResult:
        """Process text through neural pipeline."""
        start_time = time.time()
        request_id = str(uuid4())
        
        try:
            # Simulate neural processing based on mode
            concepts = await self._extract_concepts(request.text, request.mode)
            pathways = await self._generate_pathways(concepts, request.mode)
            summary = await self._generate_summary(request.text, concepts) if request.mode == ProcessingMode.SYNTHESIZE else None
            
            # Calculate processing metrics
            processing_time_ms = (time.time() - start_time) * 1000
            metrics = {
                "concept_count": len(concepts),
                "pathway_count": len(pathways),
                "text_length": len(request.text),
                "processing_complexity": self._calculate_complexity(request.text)
            }
            
            # Store results in cache
            result = ProcessingResult(
                request_id=request_id,
                processed_at=datetime.now(),
                concepts=concepts,
                pathways=pathways,
                summary=summary,
                metrics=metrics,
                processing_time_ms=processing_time_ms
            )
            
            # Update internal databases
            for concept in concepts:
                self.concept_database[concept.id] = concept
            for pathway in pathways:
                self.pathway_database[pathway.id] = pathway
            
            return result
            
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"Neural processing failed: {str(e)}"
            )
    
    async def _extract_concepts(self, text: str, mode: ProcessingMode) -> List[NeuralConcept]:
        """Extract neural concepts from text."""
        # Enhanced concept extraction with better filtering
        concepts = []

        # Common stop words to filter out
        stop_words = {
            'the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by',
            'from', 'that', 'this', 'these', 'those', 'was', 'were', 'been', 'being',
            'have', 'has', 'had', 'will', 'would', 'could', 'should', 'may', 'might',
            'can', 'are', 'was', 'were', 'been', 'being', 'have', 'has', 'had',
            'about', 'into', 'through', 'during', 'before', 'after', 'above', 'below',
            'under', 'between', 'among', 'while', 'where', 'when', 'which', 'who',
            'what', 'whose', 'whom', 'their', 'there', 'they', 'them', 'then', 'than',
            'also', 'very', 'more', 'most', 'some', 'such', 'only', 'just', 'even',
            'other', 'another', 'much', 'many', 'each', 'every', 'both', 'either'
        }

        # Extract words and clean them
        words = text.lower().split()

        # Count word frequencies
        word_freq = {}
        for word in words:
            # Remove punctuation
            clean_word = ''.join(c for c in word if c.isalnum())
            if clean_word and len(clean_word) > 3 and clean_word not in stop_words:
                word_freq[clean_word] = word_freq.get(clean_word, 0) + 1

        # Sort by frequency and take top concepts
        sorted_words = sorted(word_freq.items(), key=lambda x: x[1], reverse=True)
        top_concepts = sorted_words[:50]  # Extract more concepts (50 instead of 20)

        for word, frequency in top_concepts:
            # Higher confidence for more frequent words
            confidence = min(0.95, 0.4 + (frequency / (len(words) / 100)))

            concept = NeuralConcept(
                id=f"concept_{uuid4().hex[:8]}",
                label=word.capitalize(),
                confidence=confidence,
                category=self._classify_word(word),
                attributes={
                    "frequency": frequency,
                    "relative_frequency": frequency / len(words),
                    "length": len(word),
                    "position_first": text.lower().find(word)
                },
                position={"start": text.lower().find(word), "end": text.lower().find(word) + len(word)}
            )
            concepts.append(concept)

        return concepts
    
    async def _generate_pathways(self, concepts: List[NeuralConcept], mode: ProcessingMode) -> List[NeuralPathway]:
        """Generate neural pathways between concepts."""
        pathways = []
        
        # Create pathways between concepts based on proximity and semantic similarity
        for i, concept1 in enumerate(concepts):
            for j, concept2 in enumerate(concepts[i+1:], i+1):
                if j - i <= 3:  # Only connect nearby concepts
                    pathway = NeuralPathway(
                        id=f"pathway_{uuid4().hex[:8]}",
                        source_concept=concept1.id,
                        target_concept=concept2.id,
                        relationship_type=self._determine_relationship(concept1, concept2),
                        strength=max(0.1, min(0.9, (concept1.confidence + concept2.confidence) / 2)),
                        pathway_type=self._determine_pathway_type(concept1, concept2),
                        metadata={
                            "distance": j - i,
                            "created_at": datetime.now().isoformat()
                        }
                    )
                    pathways.append(pathway)
        
        return pathways
    
    async def _generate_summary(self, text: str, concepts: List[NeuralConcept]) -> str:
        """Generate a summary based on extracted concepts."""
        key_concepts = [c.label for c in sorted(concepts, key=lambda x: x.confidence, reverse=True)[:5]]
        return f"Text analysis identified key concepts: {', '.join(key_concepts)}. " \
               f"Neural processing revealed {len(concepts)} total concepts with interconnected pathways."
    
    def _classify_word(self, word: str) -> str:
        """Enhanced word classification with domain-specific categories."""
        # Scientific/technical terms
        science_indicators = ['neuro', 'brain', 'cognitive', 'psych', 'bio', 'cell', 'molecular', 'chemical']
        if any(ind in word for ind in science_indicators):
            return "scientific"

        # Process/action words
        if word.endswith("ing") or word.endswith("tion") or word.endswith("ment"):
            return "process"

        # Descriptive modifiers
        if word.endswith("ly") or word.endswith("ive") or word.endswith("ful"):
            return "modifier"

        # Abstract concepts (longer words often represent concepts)
        if len(word) > 10:
            return "abstract_concept"

        # Default to entity
        return "entity"
    
    def _determine_relationship(self, concept1: NeuralConcept, concept2: NeuralConcept) -> str:
        """Determine relationship type between concepts."""
        # Simple heuristic-based relationship determination
        if concept1.category == concept2.category:
            return "similar"
        elif concept1.category == "action" and concept2.category == "concept":
            return "acts_on"
        elif concept1.category == "modifier" and concept2.category in ["concept", "action"]:
            return "modifies"
        else:
            return "related"
    
    def _determine_pathway_type(self, concept1: NeuralConcept, concept2: NeuralConcept) -> PathwayType:
        """Determine pathway type between concepts."""
        distance = abs(concept1.position["start"] - concept2.position["start"])
        
        if distance < 50:
            return PathwayType.ASSOCIATIVE
        elif concept1.category == concept2.category:
            return PathwayType.HIERARCHICAL
        else:
            return PathwayType.CONCEPTUAL
    
    def _calculate_complexity(self, text: str) -> float:
        """Calculate text processing complexity."""
        return min(1.0, (len(text) + len(text.split())) / 1000)
    
    async def get_pathways(self, query: PathwayQuery) -> PathwayResponse:
        """Retrieve neural pathways based on query parameters."""
        start_time = time.time()
        
        # Filter pathways based on query
        filtered_pathways = []
        for pathway in self.pathway_database.values():
            if self._matches_query(pathway, query):
                filtered_pathways.append(pathway)
        
        # Sort by strength and limit results
        filtered_pathways.sort(key=lambda p: p.strength, reverse=True)
        limited_pathways = filtered_pathways[:query.max_results]
        
        query_time_ms = (time.time() - start_time) * 1000
        
        return PathwayResponse(
            pathways=limited_pathways,
            total_count=len(filtered_pathways),
            query_time_ms=query_time_ms,
            metadata={
                "query_parameters": query.dict(),
                "timestamp": datetime.now().isoformat()
            }
        )
    
    def _matches_query(self, pathway: NeuralPathway, query: PathwayQuery) -> bool:
        """Check if pathway matches query parameters."""
        if query.concept_id and query.concept_id not in [pathway.source_concept, pathway.target_concept]:
            return False
        
        if query.relationship_type and pathway.relationship_type != query.relationship_type:
            return False
        
        if query.pathway_type and pathway.pathway_type != query.pathway_type:
            return False
        
        if pathway.strength < query.min_strength:
            return False
        
        return True
    
    async def analyze_relationships(self, request: AnalysisRequest) -> AnalysisResult:
        """Analyze relationships between multiple texts."""
        start_time = time.time()
        request_id = str(uuid4())
        
        try:
            # Process each text individually first
            text_concepts = []
            for text in request.texts:
                concepts = await self._extract_concepts(text, ProcessingMode.ANALYZE)
                text_concepts.append(concepts)
            
            # Generate summaries
            summaries = []
            for i, text in enumerate(request.texts):
                key_concepts = [c.label for c in text_concepts[i][:3]]
                summary = f"Text {i+1}: Key concepts - {', '.join(key_concepts)}"
                summaries.append(summary)
            
            # Find relationships between texts
            relationships = []
            for i in range(len(request.texts)):
                for j in range(i+1, len(request.texts)):
                    relationship = await self._find_text_relationship(
                        text_concepts[i], text_concepts[j], i, j
                    )
                    if relationship:
                        relationships.append(relationship)
            
            # Extract shared themes
            shared_themes = await self._extract_shared_themes(text_concepts)
            
            # Sentiment analysis if requested
            sentiment_analysis = None
            if request.include_sentiment:
                sentiment_analysis = await self._analyze_sentiment(request.texts)
            
            analysis_time_ms = (time.time() - start_time) * 1000
            
            return AnalysisResult(
                request_id=request_id,
                analyzed_at=datetime.now(),
                text_summaries=summaries,
                relationships=relationships,
                shared_themes=shared_themes,
                sentiment_analysis=sentiment_analysis,
                analysis_time_ms=analysis_time_ms
            )
            
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"Relationship analysis failed: {str(e)}"
            )
    
    async def _find_text_relationship(
        self, 
        concepts1: List[NeuralConcept], 
        concepts2: List[NeuralConcept],
        index1: int,
        index2: int
    ) -> Optional[RelationshipEdge]:
        """Find relationship between two sets of concepts."""
        # Simple overlap-based relationship detection
        labels1 = {c.label.lower() for c in concepts1}
        labels2 = {c.label.lower() for c in concepts2}
        
        overlap = labels1.intersection(labels2)
        if len(overlap) > 0:
            confidence = len(overlap) / max(len(labels1), len(labels2))
            return RelationshipEdge(
                source_index=index1,
                target_index=index2,
                relationship="conceptual_overlap",
                confidence=confidence,
                evidence=list(overlap)[:5]  # Limit evidence
            )
        
        return None
    
    async def _extract_shared_themes(self, text_concepts: List[List[NeuralConcept]]) -> List[str]:
        """Extract themes shared across texts."""
        all_labels = []
        for concepts in text_concepts:
            all_labels.extend([c.label.lower() for c in concepts])
        
        # Find labels that appear in multiple texts
        label_counts = {}
        for label in all_labels:
            label_counts[label] = label_counts.get(label, 0) + 1
        
        shared_themes = [label for label, count in label_counts.items() if count > 1]
        return shared_themes[:10]  # Limit to top 10
    
    async def _analyze_sentiment(self, texts: List[str]) -> Dict[str, Any]:
        """Simple sentiment analysis."""
        positive_words = {"good", "great", "excellent", "positive", "amazing", "wonderful", "fantastic"}
        negative_words = {"bad", "terrible", "awful", "negative", "horrible", "disappointing"}
        
        sentiments = []
        for text in texts:
            words = text.lower().split()
            positive_count = sum(1 for word in words if word in positive_words)
            negative_count = sum(1 for word in words if word in negative_words)
            
            if positive_count > negative_count:
                sentiment = "positive"
                score = positive_count / len(words)
            elif negative_count > positive_count:
                sentiment = "negative"
                score = negative_count / len(words)
            else:
                sentiment = "neutral"
                score = 0.5
            
            sentiments.append({"sentiment": sentiment, "score": score})
        
        overall_sentiment = max(sentiments, key=lambda x: abs(x["score"] - 0.5))
        
        return {
            "individual_sentiments": sentiments,
            "overall_sentiment": overall_sentiment["sentiment"],
            "overall_score": overall_sentiment["score"]
        }
    
    async def get_taxonomy(self) -> TaxonomyResponse:
        """Get hierarchical taxonomy of neural concepts."""
        if self.taxonomy_cache:
            return self.taxonomy_cache
        
        # Build taxonomy from current concept database
        categories = {}
        for concept in self.concept_database.values():
            category = concept.category or "uncategorized"
            if category not in categories:
                categories[category] = []
            categories[category].append(concept.label)
        
        taxonomy_levels = []
        for level, (category, concepts) in enumerate(categories.items()):
            taxonomy_level = TaxonomyLevel(
                level=level,
                name=category.replace("_", " ").title(),
                concepts=concepts[:20],  # Limit concepts per category
                subcategories=[]
            )
            taxonomy_levels.append(taxonomy_level)
        
        self.taxonomy_cache = TaxonomyResponse(
            taxonomy=taxonomy_levels,
            total_concepts=len(self.concept_database),
            last_updated=datetime.now(),
            version="1.0"
        )
        
        return self.taxonomy_cache


# Initialize neural processor
neural_processor = NeuralProcessor()


@router.post("/process", response_model=ProcessingResult)
async def process_text(
    request: ProcessingRequest,
    background_tasks: BackgroundTasks,
    http_request: Request
) -> ProcessingResult:
    """
    Process text through the neural pipeline.
    
    This endpoint analyzes text using various neural processing modes:
    - **analyze**: Extract concepts and relationships
    - **extract**: Focus on entity and concept extraction  
    - **synthesize**: Generate summaries and insights
    - **transform**: Restructure and enhance content
    """
    try:
        result = await neural_processor.process_text(request)
        
        # Add background task for additional processing if needed
        if request.mode == ProcessingMode.SYNTHESIZE:
            background_tasks.add_task(
                _update_neural_patterns,
                result.concepts,
                result.pathways
            )
        
        return result
        
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Text processing failed: {str(e)}"
        )


@router.get("/pathways/{pathway_id}", response_model=NeuralPathway)
async def get_pathway(pathway_id: str) -> NeuralPathway:
    """
    Retrieve specific neural pathway information.
    
    Returns detailed information about a neural pathway including:
    - Source and target concepts
    - Relationship type and strength
    - Pathway metadata
    """
    if pathway_id not in neural_processor.pathway_database:
        raise HTTPException(
            status_code=404,
            detail=f"Pathway {pathway_id} not found"
        )
    
    return neural_processor.pathway_database[pathway_id]


@router.post("/pathways/query", response_model=PathwayResponse)
async def query_pathways(query: PathwayQuery) -> PathwayResponse:
    """
    Query neural pathways with filtering options.
    
    Supports filtering by:
    - Concept ID (pathways connected to specific concept)
    - Relationship type
    - Pathway type
    - Minimum strength threshold
    """
    return await neural_processor.get_pathways(query)


@router.post("/analyze", response_model=AnalysisResult)
async def analyze_text_relationships(request: AnalysisRequest) -> AnalysisResult:
    """
    Analyze relationships between multiple texts.
    
    Performs cross-text analysis including:
    - Conceptual overlap detection
    - Shared theme extraction
    - Sentiment analysis (optional)
    - Relationship mapping
    """
    return await neural_processor.analyze_relationships(request)


@router.get("/taxonomy", response_model=TaxonomyResponse)
async def get_neural_taxonomy() -> TaxonomyResponse:
    """
    Get hierarchical taxonomy of neural concepts.
    
    Returns organized view of all concepts grouped by:
    - Category
    - Hierarchical level
    - Subcategories
    """
    return await neural_processor.get_taxonomy()


@router.get("/concepts/{concept_id}", response_model=NeuralConcept)
async def get_concept(concept_id: str) -> NeuralConcept:
    """
    Retrieve specific neural concept information.
    
    Returns detailed concept data including:
    - Label and confidence
    - Category classification
    - Attributes and metadata
    - Position information
    """
    if concept_id not in neural_processor.concept_database:
        raise HTTPException(
            status_code=404,
            detail=f"Concept {concept_id} not found"
        )
    
    return neural_processor.concept_database[concept_id]


@router.get("/stats", response_model=Dict[str, Any])
async def get_processing_stats() -> Dict[str, Any]:
    """
    Get neural processing statistics and system health.
    
    Returns metrics including:
    - Total concepts and pathways processed
    - Processing performance metrics
    - System resource usage
    - Cache statistics
    """
    return {
        "total_concepts": len(neural_processor.concept_database),
        "total_pathways": len(neural_processor.pathway_database),
        "taxonomy_version": neural_processor.taxonomy_cache.version if neural_processor.taxonomy_cache else None,
        "last_updated": datetime.now().isoformat(),
        "system_health": "operational"
    }


# Background task functions
async def _update_neural_patterns(concepts: List[NeuralConcept], pathways: List[NeuralPathway]):
    """Background task to update neural patterns based on processing results."""
    # This would typically update ML models or pattern databases
    pass


# Error handlers
# Note: Exception handlers should be added to the FastAPI app, not APIRouter
# @router.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    """Handle HTTP exceptions with consistent error format."""
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error": {
                "code": f"HTTP_{exc.status_code}",
                "message": exc.detail,
                "request_id": getattr(request.state, "request_id", "unknown"),
                "timestamp": datetime.now().isoformat()
            }
        }
    )


# @router.exception_handler(Exception)
async def general_exception_handler(request: Request, exc: Exception):
    """Handle general exceptions."""
    return JSONResponse(
        status_code=500,
        content={
            "error": {
                "code": "InternalServerError",
                "message": "An unexpected error occurred",
                "request_id": getattr(request.state, "request_id", "unknown"),
                "timestamp": datetime.now().isoformat()
            }
        }
    )