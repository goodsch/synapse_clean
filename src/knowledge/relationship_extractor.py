"""
Neural Relationship Extractor for Synapse Knowledge Graph
Implements all 11 relationship types with confidence scoring, bidirectional management,
and temporal relationship tracking.
"""

import re
import asyncio
import spacy
from datetime import datetime, timedelta
from typing import Dict, List, Tuple, Optional, Set, Any, Union
from dataclasses import dataclass, field
from collections import defaultdict, Counter
import logging
import numpy as np

# Import neural components
from .enhanced_graph import RelationshipType, NeuralPathway, EnhancedCogneeClient

# Try to import advanced NLP libraries
try:
    from transformers import pipeline, AutoTokenizer, AutoModelForSequenceClassification
    TRANSFORMERS_AVAILABLE = True
except ImportError:
    TRANSFORMERS_AVAILABLE = False
    logging.warning("Transformers not available - using basic NLP extraction")

try:
    import networkx as nx
    NETWORKX_AVAILABLE = True
except ImportError:
    NETWORKX_AVAILABLE = False
    logging.warning("NetworkX not available - limited graph analysis")


@dataclass
class RelationshipEvidence:
    """Evidence supporting a relationship extraction"""
    
    text_span: str
    start_pos: int
    end_pos: int
    confidence: float
    extraction_method: str
    linguistic_patterns: List[str] = field(default_factory=list)
    context_window: str = ""
    temporal_markers: List[str] = field(default_factory=list)


@dataclass
class ExtractedRelationship:
    """Relationship extracted from text with full metadata"""
    
    source_concept: str
    target_concept: str
    relationship_type: RelationshipType
    confidence: float
    evidence: List[RelationshipEvidence]
    extraction_timestamp: datetime
    source_document: Optional[str] = None
    bidirectional_score: float = 0.0
    temporal_indicators: Dict[str, Any] = field(default_factory=dict)
    context_strength: float = 0.0
    validation_status: str = "pending"  # pending, confirmed, rejected


class RelationshipPatternMatcher:
    """Pattern-based relationship extraction using linguistic cues"""
    
    def __init__(self):
        self.patterns = self._initialize_patterns()
        self.temporal_patterns = self._initialize_temporal_patterns()
        self.bidirectional_indicators = self._initialize_bidirectional_patterns()
    
    def _initialize_patterns(self) -> Dict[RelationshipType, List[Dict[str, Any]]]:
        """Initialize linguistic patterns for each relationship type"""
        
        return {
            RelationshipType.CAUSAL: [
                {
                    "pattern": r"(.+?)\s+(?:causes?|leads?\s+to|results?\s+in|brings?\s+about|triggers?)\s+(.+)",
                    "confidence": 0.85,
                    "groups": ["source", "target"]
                },
                {
                    "pattern": r"(.+?)\s+(?:because\s+of|due\s+to|owing\s+to|as\s+a\s+result\s+of)\s+(.+)",
                    "confidence": 0.8,
                    "groups": ["target", "source"]
                },
                {
                    "pattern": r"(.+?)\s+(?:influences?|affects?|impacts?)\s+(.+)",
                    "confidence": 0.75,
                    "groups": ["source", "target"]
                }
            ],
            
            RelationshipType.HIERARCHICAL: [
                {
                    "pattern": r"(.+?)\s+(?:contains?|includes?|encompasses?|comprises?)\s+(.+)",
                    "confidence": 0.9,
                    "groups": ["source", "target"]
                },
                {
                    "pattern": r"(.+?)\s+(?:is\s+part\s+of|belongs\s+to|is\s+within|is\s+under)\s+(.+)",
                    "confidence": 0.85,
                    "groups": ["target", "source"]
                },
                {
                    "pattern": r"(.+?)\s+(?:subsumes?|categorizes?|classifies?)\s+(.+)",
                    "confidence": 0.8,
                    "groups": ["source", "target"]
                }
            ],
            
            RelationshipType.SEMANTIC: [
                {
                    "pattern": r"(.+?)\s+(?:is\s+similar\s+to|resembles?|is\s+like|relates\s+to)\s+(.+)",
                    "confidence": 0.75,
                    "groups": ["source", "target"],
                    "bidirectional": True
                },
                {
                    "pattern": r"(.+?)\s+(?:means?|signifies?|represents?|symbolizes?)\s+(.+)",
                    "confidence": 0.8,
                    "groups": ["source", "target"]
                },
                {
                    "pattern": r"(.+?)\s+(?:contextualizes?|frames?|situates?)\s+(.+)",
                    "confidence": 0.7,
                    "groups": ["source", "target"]
                }
            ],
            
            RelationshipType.TEMPORAL: [
                {
                    "pattern": r"(.+?)\s+(?:before|prior\s+to|precedes?|earlier\s+than)\s+(.+)",
                    "confidence": 0.9,
                    "groups": ["source", "target"]
                },
                {
                    "pattern": r"(.+?)\s+(?:after|following|succeeds?|later\s+than)\s+(.+)",
                    "confidence": 0.9,
                    "groups": ["target", "source"]
                },
                {
                    "pattern": r"(.+?)\s+(?:during|while|concurrent\s+with|simultaneous\s+with)\s+(.+)",
                    "confidence": 0.85,
                    "groups": ["source", "target"],
                    "bidirectional": True
                }
            ],
            
            RelationshipType.SPATIAL: [
                {
                    "pattern": r"(.+?)\s+(?:located\s+in|situated\s+in|placed\s+in|positioned\s+in)\s+(.+)",
                    "confidence": 0.85,
                    "groups": ["source", "target"]
                },
                {
                    "pattern": r"(.+?)\s+(?:adjacent\s+to|next\s+to|beside|near|close\s+to)\s+(.+)",
                    "confidence": 0.8,
                    "groups": ["source", "target"],
                    "bidirectional": True
                },
                {
                    "pattern": r"(.+?)\s+(?:surrounds?|encompasses?|encircles?)\s+(.+)",
                    "confidence": 0.85,
                    "groups": ["source", "target"]
                }
            ],
            
            RelationshipType.COMPOSITIONAL: [
                {
                    "pattern": r"(.+?)\s+(?:is\s+composed\s+of|consists\s+of|is\s+made\s+up\s+of|comprises?)\s+(.+)",
                    "confidence": 0.9,
                    "groups": ["source", "target"]
                },
                {
                    "pattern": r"(.+?)\s+(?:forms?|constitutes?|makes\s+up)\s+(.+)",
                    "confidence": 0.8,
                    "groups": ["target", "source"]
                }
            ],
            
            RelationshipType.COMPARATIVE: [
                {
                    "pattern": r"(.+?)\s+(?:is\s+greater\s+than|exceeds?|is\s+larger\s+than|is\s+more\s+than)\s+(.+)",
                    "confidence": 0.85,
                    "groups": ["source", "target"]
                },
                {
                    "pattern": r"(.+?)\s+(?:contrasts?\s+with|differs?\s+from|is\s+unlike|is\s+opposite\s+to)\s+(.+)",
                    "confidence": 0.8,
                    "groups": ["source", "target"],
                    "bidirectional": True
                },
                {
                    "pattern": r"(.+?)\s+(?:compared\s+to|relative\s+to|in\s+contrast\s+to)\s+(.+)",
                    "confidence": 0.75,
                    "groups": ["source", "target"]
                }
            ],
            
            RelationshipType.FUNCTIONAL: [
                {
                    "pattern": r"(.+?)\s+(?:enables?|facilitates?|supports?|helps?)\s+(.+)",
                    "confidence": 0.85,
                    "groups": ["source", "target"]
                },
                {
                    "pattern": r"(.+?)\s+(?:serves?|functions?\s+as|acts?\s+as|works?\s+as)\s+(.+)",
                    "confidence": 0.8,
                    "groups": ["source", "target"]
                },
                {
                    "pattern": r"(.+?)\s+(?:depends\s+on|relies\s+on|requires?)\s+(.+)",
                    "confidence": 0.85,
                    "groups": ["source", "target"]
                }
            ],
            
            RelationshipType.EVIDENTIAL: [
                {
                    "pattern": r"(.+?)\s+(?:supports?|confirms?|validates?|proves?)\s+(.+)",
                    "confidence": 0.9,
                    "groups": ["source", "target"]
                },
                {
                    "pattern": r"(.+?)\s+(?:contradicts?|refutes?|disproves?|challenges?)\s+(.+)",
                    "confidence": 0.85,
                    "groups": ["source", "target"]
                },
                {
                    "pattern": r"(.+?)\s+(?:exemplifies?|illustrates?|demonstrates?|shows?)\s+(.+)",
                    "confidence": 0.8,
                    "groups": ["source", "target"]
                }
            ],
            
            RelationshipType.ASSOCIATIVE: [
                {
                    "pattern": r"(.+?)\s+(?:is\s+associated\s+with|is\s+linked\s+to|is\s+connected\s+to|co-occurs\s+with)\s+(.+)",
                    "confidence": 0.6,
                    "groups": ["source", "target"],
                    "bidirectional": True
                },
                {
                    "pattern": r"(.+?)\s+(?:mentioned\s+with|appears\s+with|alongside)\s+(.+)",
                    "confidence": 0.5,
                    "groups": ["source", "target"],
                    "bidirectional": True
                }
            ],
            
            RelationshipType.DEFINITIONAL: [
                {
                    "pattern": r"(.+?)\s+(?:is\s+defined\s+as|means?|is\s+equivalent\s+to|equals?)\s+(.+)",
                    "confidence": 0.95,
                    "groups": ["source", "target"],
                    "bidirectional": True
                },
                {
                    "pattern": r"(.+?)\s+(?:defines?|specifies?|characterizes?)\s+(.+)",
                    "confidence": 0.9,
                    "groups": ["source", "target"]
                }
            ]
        }
    
    def _initialize_temporal_patterns(self) -> List[Dict[str, Any]]:
        """Initialize patterns for temporal relationship indicators"""
        
        return [
            {"pattern": r"\b(yesterday|today|tomorrow|now|currently|recently|previously)\b", "type": "relative"},
            {"pattern": r"\b(\d{4}|\d{1,2}/\d{1,2}/\d{4}|\d{1,2}-\d{1,2}-\d{4})\b", "type": "absolute"},
            {"pattern": r"\b(before|after|during|while|when|since|until|by)\b", "type": "relational"},
            {"pattern": r"\b(first|then|next|finally|subsequently|meanwhile|simultaneously)\b", "type": "sequential"}
        ]
    
    def _initialize_bidirectional_patterns(self) -> List[str]:
        """Initialize patterns that indicate bidirectional relationships"""
        
        return [
            r"\bboth\s+.+?\s+and\s+.+?\b",
            r"\bmutually\b",
            r"\breciprocal\b",
            r"\btwo-way\b",
            r"\bbidirectional\b",
            r"\binteract\s+with\b",
            r"\bcorrelat\w+\s+with\b"
        ]
    
    def extract_patterns(self, text: str) -> List[ExtractedRelationship]:
        """Extract relationships using pattern matching"""
        
        extracted = []
        
        for rel_type, patterns in self.patterns.items():
            for pattern_info in patterns:
                pattern = pattern_info["pattern"]
                confidence = pattern_info["confidence"]
                groups = pattern_info["groups"]
                is_bidirectional = pattern_info.get("bidirectional", False)
                
                for match in re.finditer(pattern, text, re.IGNORECASE):
                    # Extract concepts from groups
                    if len(match.groups()) >= 2:
                        if groups[0] == "source":
                            source = match.group(1).strip()
                            target = match.group(2).strip()
                        else:
                            source = match.group(2).strip()
                            target = match.group(1).strip()
                        
                        # Create evidence
                        evidence = RelationshipEvidence(
                            text_span=match.group(0),
                            start_pos=match.start(),
                            end_pos=match.end(),
                            confidence=confidence,
                            extraction_method="pattern_matching",
                            linguistic_patterns=[pattern],
                            context_window=self._extract_context(text, match.start(), match.end())
                        )
                        
                        # Check for temporal indicators
                        temporal_indicators = self._extract_temporal_indicators(text, match.start(), match.end())
                        evidence.temporal_markers = temporal_indicators
                        
                        # Calculate bidirectional score
                        bidirectional_score = 0.0
                        if is_bidirectional:
                            bidirectional_score = self._calculate_bidirectional_score(text, match.start(), match.end())
                        
                        # Create extracted relationship
                        relationship = ExtractedRelationship(
                            source_concept=source,
                            target_concept=target,
                            relationship_type=rel_type,
                            confidence=confidence,
                            evidence=[evidence],
                            extraction_timestamp=datetime.now(),
                            bidirectional_score=bidirectional_score,
                            temporal_indicators={"markers": temporal_indicators},
                            context_strength=self._calculate_context_strength(evidence.context_window)
                        )
                        
                        extracted.append(relationship)
        
        return extracted
    
    def _extract_context(self, text: str, start: int, end: int, window_size: int = 100) -> str:
        """Extract context window around the match"""
        
        context_start = max(0, start - window_size)
        context_end = min(len(text), end + window_size)
        return text[context_start:context_end].strip()
    
    def _extract_temporal_indicators(self, text: str, start: int, end: int, window_size: int = 50) -> List[str]:
        """Extract temporal indicators around the relationship"""
        
        context = self._extract_context(text, start, end, window_size)
        indicators = []
        
        for temporal_pattern in self.temporal_patterns:
            matches = re.findall(temporal_pattern["pattern"], context, re.IGNORECASE)
            indicators.extend(matches)
        
        return list(set(indicators))  # Remove duplicates
    
    def _calculate_bidirectional_score(self, text: str, start: int, end: int) -> float:
        """Calculate likelihood that relationship is bidirectional"""
        
        context = self._extract_context(text, start, end, 200)
        score = 0.0
        
        for pattern in self.bidirectional_indicators:
            if re.search(pattern, context, re.IGNORECASE):
                score += 0.2
        
        return min(1.0, score)
    
    def _calculate_context_strength(self, context: str) -> float:
        """Calculate strength of contextual evidence"""
        
        # Simple heuristic based on context length and content
        base_strength = min(1.0, len(context) / 200)  # Normalize by expected length
        
        # Boost for specific indicators
        strength_indicators = [
            "specifically", "particularly", "especially", "notably", 
            "important", "significant", "crucial", "key", "primary"
        ]
        
        for indicator in strength_indicators:
            if indicator.lower() in context.lower():
                base_strength += 0.1
        
        return min(1.0, base_strength)


class NeuralRelationshipExtractor:
    """Advanced relationship extraction using neural networks and spaCy"""
    
    def __init__(self, model_name: str = "en_core_web_sm"):
        self.nlp = None
        self.model_name = model_name
        self.relationship_classifier = None
        self.confidence_threshold = 0.5
        self.logger = logging.getLogger(__name__)
        
        self._initialize_models()
    
    def _initialize_models(self):
        """Initialize spaCy and transformer models"""
        
        try:
            self.nlp = spacy.load(self.model_name)
            self.logger.info(f"Loaded spaCy model: {self.model_name}")
        except OSError:
            self.logger.warning(f"spaCy model {self.model_name} not found. Using basic processing.")
            try:
                self.nlp = spacy.load("en_core_web_sm")
            except OSError:
                self.logger.error("No spaCy models available. Neural extraction disabled.")
        
        # Initialize transformer-based classifier if available
        if TRANSFORMERS_AVAILABLE:
            try:
                # Use a general-purpose text classification model
                self.relationship_classifier = pipeline(
                    "zero-shot-classification",
                    model="facebook/bart-large-mnli",
                    device=-1  # Use CPU
                )
                self.logger.info("Initialized transformer-based relationship classifier")
            except Exception as e:
                self.logger.warning(f"Failed to initialize transformer model: {e}")
    
    async def extract_neural_relationships(self, text: str) -> List[ExtractedRelationship]:
        """Extract relationships using neural processing"""
        
        if not self.nlp:
            return []
        
        extracted = []
        doc = self.nlp(text)
        
        # Extract entities and their relationships through dependency parsing
        entities = [(ent.text, ent.label_, ent.start_char, ent.end_char) for ent in doc.ents]
        
        # Find potential relationships between entities
        for i, (ent1_text, ent1_label, ent1_start, ent1_end) in enumerate(entities):
            for j, (ent2_text, ent2_label, ent2_start, ent2_end) in enumerate(entities):
                if i != j and abs(ent1_start - ent2_start) < 200:  # Within reasonable distance
                    
                    # Extract the sentence containing both entities
                    sentence_text = self._get_sentence_containing_entities(doc, ent1_start, ent2_start)
                    
                    if sentence_text:
                        # Classify relationship type using neural model
                        relationship_info = await self._classify_relationship_neural(
                            sentence_text, ent1_text, ent2_text
                        )
                        
                        if relationship_info and relationship_info["confidence"] > self.confidence_threshold:
                            
                            evidence = RelationshipEvidence(
                                text_span=sentence_text,
                                start_pos=min(ent1_start, ent2_start),
                                end_pos=max(ent1_end, ent2_end),
                                confidence=relationship_info["confidence"],
                                extraction_method="neural_classification",
                                context_window=sentence_text
                            )
                            
                            relationship = ExtractedRelationship(
                                source_concept=ent1_text,
                                target_concept=ent2_text,
                                relationship_type=RelationshipType(relationship_info["type"]),
                                confidence=relationship_info["confidence"],
                                evidence=[evidence],
                                extraction_timestamp=datetime.now(),
                                context_strength=relationship_info.get("context_strength", 0.5)
                            )
                            
                            extracted.append(relationship)
        
        return extracted
    
    def _get_sentence_containing_entities(self, doc, start1: int, start2: int) -> Optional[str]:
        """Get the sentence that contains both entity positions"""
        
        for sent in doc.sents:
            if sent.start_char <= start1 <= sent.end_char and sent.start_char <= start2 <= sent.end_char:
                return sent.text.strip()
        
        return None
    
    async def _classify_relationship_neural(self, text: str, ent1: str, ent2: str) -> Optional[Dict[str, Any]]:
        """Classify relationship type using neural models"""
        
        if not self.relationship_classifier:
            return None
        
        try:
            # Prepare candidate labels (relationship types)
            candidate_labels = [rel_type.value for rel_type in RelationshipType]
            
            # Create a focused text for classification
            focused_text = f"{ent1} and {ent2} in context: {text}"
            
            # Classify using zero-shot classification
            result = self.relationship_classifier(focused_text, candidate_labels)
            
            if result and result["scores"]:
                top_label = result["labels"][0]
                top_score = result["scores"][0]
                
                # Only return if confidence is reasonable
                if top_score > 0.3:
                    return {
                        "type": top_label,
                        "confidence": float(top_score),
                        "context_strength": min(1.0, len(text) / 100)
                    }
        
        except Exception as e:
            self.logger.warning(f"Neural classification failed: {e}")
        
        return None


class ComprehensiveRelationshipExtractor:
    """
    Main relationship extractor combining pattern matching, neural processing,
    and confidence scoring with bidirectional management and temporal tracking.
    """
    
    def __init__(self, config: Optional[Dict[str, Any]] = None):
        self.config = config or {}
        self.pattern_matcher = RelationshipPatternMatcher()
        self.neural_extractor = NeuralRelationshipExtractor(
            self.config.get("spacy_model", "en_core_web_sm")
        )
        self.graph_client = EnhancedCogneeClient(config)
        
        # Configuration
        self.min_confidence = self.config.get("min_confidence", 0.5)
        self.enable_neural = self.config.get("enable_neural", True)
        self.enable_bidirectional = self.config.get("enable_bidirectional", True)
        self.temporal_window = self.config.get("temporal_window", timedelta(days=30))
        
        # Internal state
        self.extraction_history: List[ExtractedRelationship] = []
        self.confidence_calibration: Dict[str, float] = {}
        
        self.logger = logging.getLogger(__name__)
    
    async def extract_relationships(
        self, 
        text: str, 
        document_id: Optional[str] = None,
        enable_neural: Optional[bool] = None
    ) -> List[ExtractedRelationship]:
        """
        Extract relationships from text using all available methods
        
        Args:
            text: Input text to analyze
            document_id: Optional document identifier
            enable_neural: Override neural processing setting
            
        Returns:
            List of extracted relationships with confidence scores
        """
        
        all_relationships = []
        
        # 1. Pattern-based extraction
        pattern_relationships = self.pattern_matcher.extract_patterns(text)
        all_relationships.extend(pattern_relationships)
        self.logger.debug(f"Extracted {len(pattern_relationships)} relationships using patterns")
        
        # 2. Neural extraction (if enabled)
        if (enable_neural if enable_neural is not None else self.enable_neural):
            neural_relationships = await self.neural_extractor.extract_neural_relationships(text)
            all_relationships.extend(neural_relationships)
            self.logger.debug(f"Extracted {len(neural_relationships)} relationships using neural processing")
        
        # 3. Post-process and merge similar relationships
        processed_relationships = self._merge_similar_relationships(all_relationships)
        
        # 4. Apply confidence calibration
        calibrated_relationships = self._calibrate_confidence(processed_relationships)
        
        # 5. Filter by minimum confidence
        filtered_relationships = [
            rel for rel in calibrated_relationships 
            if rel.confidence >= self.min_confidence
        ]
        
        # 6. Add document information
        for rel in filtered_relationships:
            rel.source_document = document_id
        
        # 7. Store in extraction history
        self.extraction_history.extend(filtered_relationships)
        
        # 8. Create neural pathways in graph
        await self._create_neural_pathways(filtered_relationships)
        
        self.logger.info(f"Final extracted relationships: {len(filtered_relationships)}")
        return filtered_relationships
    
    def _merge_similar_relationships(self, relationships: List[ExtractedRelationship]) -> List[ExtractedRelationship]:
        """Merge similar relationships and combine evidence"""
        
        # Group by source, target, and relationship type
        grouped = defaultdict(list)
        
        for rel in relationships:
            # Normalize concepts (basic cleaning)
            source = self._normalize_concept(rel.source_concept)
            target = self._normalize_concept(rel.target_concept)
            
            key = (source, target, rel.relationship_type)
            grouped[key].append(rel)
        
        merged = []
        
        for (source, target, rel_type), group in grouped.items():
            if len(group) == 1:
                merged.append(group[0])
            else:
                # Merge multiple relationships of same type
                merged_rel = self._merge_relationship_group(group)
                merged.append(merged_rel)
        
        return merged
    
    def _normalize_concept(self, concept: str) -> str:
        """Normalize concept text for comparison"""
        
        # Basic normalization: lowercase, strip, remove extra whitespace
        normalized = re.sub(r'\s+', ' ', concept.lower().strip())
        
        # Remove common articles and determiners
        normalized = re.sub(r'\b(the|a|an|this|that|these|those)\b\s*', '', normalized)
        
        return normalized
    
    def _merge_relationship_group(self, group: List[ExtractedRelationship]) -> ExtractedRelationship:
        """Merge a group of similar relationships"""
        
        # Use the relationship with highest confidence as base
        base_rel = max(group, key=lambda r: r.confidence)
        
        # Combine evidence from all relationships
        all_evidence = []
        for rel in group:
            all_evidence.extend(rel.evidence)
        
        # Calculate merged confidence (weighted average)
        total_weight = sum(rel.confidence for rel in group)
        weighted_confidence = sum(rel.confidence * rel.confidence for rel in group) / total_weight
        
        # Merge temporal indicators
        all_temporal = {}
        for rel in group:
            for key, value in rel.temporal_indicators.items():
                if key not in all_temporal:
                    all_temporal[key] = []
                if isinstance(value, list):
                    all_temporal[key].extend(value)
                else:
                    all_temporal[key].append(value)
        
        # Create merged relationship
        merged = ExtractedRelationship(
            source_concept=base_rel.source_concept,
            target_concept=base_rel.target_concept,
            relationship_type=base_rel.relationship_type,
            confidence=weighted_confidence,
            evidence=all_evidence,
            extraction_timestamp=datetime.now(),
            source_document=base_rel.source_document,
            bidirectional_score=max(rel.bidirectional_score for rel in group),
            temporal_indicators=all_temporal,
            context_strength=sum(rel.context_strength for rel in group) / len(group)
        )
        
        return merged
    
    def _calibrate_confidence(self, relationships: List[ExtractedRelationship]) -> List[ExtractedRelationship]:
        """Apply confidence calibration based on historical performance"""
        
        calibrated = []
        
        for rel in relationships:
            # Get calibration factor for this extraction method
            method_key = rel.evidence[0].extraction_method if rel.evidence else "unknown"
            calibration_factor = self.confidence_calibration.get(method_key, 1.0)
            
            # Apply calibration
            calibrated_confidence = rel.confidence * calibration_factor
            
            # Ensure confidence stays within bounds
            calibrated_confidence = max(0.0, min(1.0, calibrated_confidence))
            
            # Create calibrated relationship
            calibrated_rel = ExtractedRelationship(
                source_concept=rel.source_concept,
                target_concept=rel.target_concept,
                relationship_type=rel.relationship_type,
                confidence=calibrated_confidence,
                evidence=rel.evidence,
                extraction_timestamp=rel.extraction_timestamp,
                source_document=rel.source_document,
                bidirectional_score=rel.bidirectional_score,
                temporal_indicators=rel.temporal_indicators,
                context_strength=rel.context_strength,
                validation_status=rel.validation_status
            )
            
            calibrated.append(calibrated_rel)
        
        return calibrated
    
    async def _create_neural_pathways(self, relationships: List[ExtractedRelationship]):
        """Create neural pathways in the enhanced graph client"""
        
        for rel in relationships:
            try:
                # Create metadata for the pathway
                metadata = {
                    "extraction_evidence": [
                        {
                            "text_span": ev.text_span,
                            "confidence": ev.confidence,
                            "method": ev.extraction_method,
                            "temporal_markers": ev.temporal_markers
                        }
                        for ev in rel.evidence
                    ],
                    "source_document": rel.source_document,
                    "temporal_indicators": rel.temporal_indicators,
                    "context_strength": rel.context_strength
                }
                
                # Create pathway
                pathway = await self.graph_client.create_neural_pathway(
                    source_concept=rel.source_concept,
                    target_concept=rel.target_concept,
                    relationship_type=rel.relationship_type,
                    confidence=rel.confidence,
                    metadata=metadata
                )
                
                # Create bidirectional pathway if score is high enough
                if rel.bidirectional_score > 0.7:
                    await self.graph_client.create_neural_pathway(
                        source_concept=rel.target_concept,
                        target_concept=rel.source_concept,
                        relationship_type=rel.relationship_type,
                        confidence=rel.confidence * rel.bidirectional_score,
                        metadata=metadata
                    )
                
            except Exception as e:
                self.logger.error(f"Failed to create neural pathway for {rel.source_concept} -> {rel.target_concept}: {e}")
    
    def get_relationship_statistics(self) -> Dict[str, Any]:
        """Get statistics about extracted relationships"""
        
        if not self.extraction_history:
            return {"total_relationships": 0}
        
        stats = {
            "total_relationships": len(self.extraction_history),
            "by_type": Counter(rel.relationship_type.value for rel in self.extraction_history),
            "avg_confidence": sum(rel.confidence for rel in self.extraction_history) / len(self.extraction_history),
            "extraction_methods": Counter(
                ev.extraction_method 
                for rel in self.extraction_history 
                for ev in rel.evidence
            ),
            "temporal_coverage": self._calculate_temporal_coverage(),
            "bidirectional_ratio": sum(1 for rel in self.extraction_history if rel.bidirectional_score > 0.5) / len(self.extraction_history)
        }
        
        return stats
    
    def _calculate_temporal_coverage(self) -> Dict[str, int]:
        """Calculate temporal coverage of extracted relationships"""
        
        temporal_counts = Counter()
        
        for rel in self.extraction_history:
            for markers in rel.temporal_indicators.values():
                if isinstance(markers, list):
                    temporal_counts.update(markers)
                else:
                    temporal_counts[str(markers)] += 1
        
        return dict(temporal_counts.most_common(10))
    
    def update_confidence_calibration(self, feedback: Dict[str, Dict[str, float]]):
        """Update confidence calibration based on user feedback"""
        
        for method, calibration_data in feedback.items():
            if "factor" in calibration_data:
                self.confidence_calibration[method] = calibration_data["factor"]
        
        self.logger.info(f"Updated confidence calibration: {self.confidence_calibration}")
    
    def validate_relationships(
        self, 
        relationships: List[ExtractedRelationship], 
        validation_data: Dict[str, str]
    ) -> List[ExtractedRelationship]:
        """Validate extracted relationships against ground truth"""
        
        validated = []
        
        for rel in relationships:
            # Check if validation data exists for this relationship
            rel_key = f"{rel.source_concept}::{rel.target_concept}::{rel.relationship_type.value}"
            
            if rel_key in validation_data:
                rel.validation_status = validation_data[rel_key]
            elif rel.confidence > 0.8:
                rel.validation_status = "high_confidence"
            else:
                rel.validation_status = "pending"
            
            validated.append(rel)
        
        return validated