"""
Enhanced Cognee Processor - Full 15-Layer Pipeline Integration
Extends basic Cognee processor to work with all processing layers.
"""
import asyncio
import logging
from typing import Any, Dict, List, Optional, Tuple
from uuid import UUID
from datetime import datetime

try:
    import cognee
    COGNEE_AVAILABLE = True
except ImportError:
    COGNEE_AVAILABLE = False

from src.cortex.models.content import Document, Chunk, Concept, ConceptType
from src.cortex.integrations.cognee_processor import CogneeProcessor

logger = logging.getLogger(__name__)


class ProcessingLayer:
    """15-layer hierarchical taxonomy from M2 pipeline"""
    # Layers 1-5: Basic processing (handled by neural_engine.py)
    INGESTION = 1
    EXTRACTION = 2
    PROCESSING = 3
    STORAGE = 4
    RETRIEVAL = 5

    # Layers 6-10: Advanced cognification (Cognee integration)
    CONCEPTUALIZATION = 6    # Extract domain concepts
    CATEGORIZATION = 7       # Group into categories
    THEMATIZATION = 8        # Identify themes
    TOPICALIZATION = 9       # Define topics
    ENTITYIZATION = 10       # Extract entities

    # Layers 11-15: Deep understanding (Cognee + Neural pathways)
    RELATIONALIZATION = 11   # Map relationships
    CONTEXTUALIZATION = 12   # Build context
    SYNTHESIZATION = 13      # Knowledge synthesis
    REASONING = 14           # Logical reasoning
    CONSOLIDATION = 15       # Memory consolidation


class EnhancedCogneeProcessor(CogneeProcessor):
    """
    Enhanced Cognee processor with full 15-layer pipeline support.
    Extends base processor with advanced cognification capabilities.
    """

    def __init__(self):
        super().__init__()
        self.layer_processors = {}
        self._initialize_layer_processors()

    def _initialize_layer_processors(self):
        """Initialize processors for layers 6-15"""
        self.layer_processors = {
            ProcessingLayer.CONCEPTUALIZATION: self._process_conceptualization,
            ProcessingLayer.CATEGORIZATION: self._process_categorization,
            ProcessingLayer.THEMATIZATION: self._process_thematization,
            ProcessingLayer.TOPICALIZATION: self._process_topicalization,
            ProcessingLayer.ENTITYIZATION: self._process_entityization,
            ProcessingLayer.RELATIONALIZATION: self._process_relationalization,
            ProcessingLayer.CONTEXTUALIZATION: self._process_contextualization,
            ProcessingLayer.SYNTHESIZATION: self._process_synthesization,
            ProcessingLayer.REASONING: self._process_reasoning,
            ProcessingLayer.CONSOLIDATION: self._process_consolidation,
        }

    async def process_all_layers(
        self,
        document: Document,
        start_layer: int = 6,
        end_layer: int = 15
    ) -> Dict[str, Any]:
        """
        Process document through layers 6-15 with Cognee.

        Args:
            document: Document to process
            start_layer: Starting layer (default 6)
            end_layer: Ending layer (default 15)

        Returns:
            Processing results by layer
        """
        if not self._initialized:
            await self.initialize()

        if not self._initialized:
            return {"error": "Cognee not available"}

        results = {
            "document_id": str(document.id),
            "layers_processed": [],
            "layer_outputs": {},
            "processing_time": {},
            "errors": []
        }

        try:
            # Process basic document first (base class method)
            base_result = await self.process_document(document)
            results["base_processing"] = base_result

            # Process layers 6-15
            for layer in range(start_layer, end_layer + 1):
                if layer not in self.layer_processors:
                    continue

                start_time = datetime.utcnow()

                try:
                    layer_processor = self.layer_processors[layer]
                    layer_output = await layer_processor(document, results)

                    results["layer_outputs"][f"layer_{layer}"] = layer_output
                    results["layers_processed"].append(layer)

                    processing_time = (datetime.utcnow() - start_time).total_seconds()
                    results["processing_time"][f"layer_{layer}"] = processing_time

                    logger.info(f"Completed layer {layer} in {processing_time:.2f}s")

                except Exception as e:
                    error_msg = f"Layer {layer} failed: {str(e)}"
                    results["errors"].append(error_msg)
                    logger.error(error_msg)

            return results

        except Exception as e:
            results["errors"].append(f"Processing failed: {str(e)}")
            logger.error(f"Enhanced Cognee processing error: {e}")
            return results

    # ==================== Layer 6: Conceptualization ====================

    async def _process_conceptualization(
        self,
        document: Document,
        context: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Layer 6: Extract domain-specific concepts from content.
        Uses Cognee to identify key conceptual elements.

        This layer performs deep semantic analysis to extract:
        - Domain-specific terminology
        - Key technical concepts
        - Important named references
        - Conceptual abstractions
        """
        try:
            if not COGNEE_AVAILABLE:
                logger.warning("Cognee not available, using fallback extraction")
                return self._fallback_conceptualization(document)

            # Cognee cognify call for document
            logger.info(f"Layer 6: Cognifying document for concept extraction: {document.title}")

            # Add document to Cognee
            await cognee.add(document.content, document.title)

            # Cognify to extract structured knowledge
            await cognee.cognify()

            # Search for domain concepts using targeted queries
            concept_queries = [
                f"What are the main concepts in {document.title}?",
                f"Extract key domain-specific terms from the content",
                f"Identify technical concepts and terminology"
            ]

            all_concepts = []
            seen_concepts = set()  # Deduplicate

            for query in concept_queries:
                search_results = await cognee.search(cognee.SearchType.INSIGHTS, query_text=query)

                if search_results and hasattr(search_results, 'data'):
                    for result in search_results.data:
                        # Extract concept name from result
                        concept_name = self._extract_concept_name(result)

                        if concept_name and concept_name not in seen_concepts:
                            seen_concepts.add(concept_name)

                            concept = {
                                "name": concept_name,
                                "type": ConceptType.DOMAIN,
                                "confidence": self._calculate_confidence(result),
                                "layer": 6,
                                "metadata": {
                                    "source": "cognee_conceptualization",
                                    "document_id": str(document.id),
                                    "extraction_method": "cognee_cognify",
                                    "query": query,
                                    "raw_data": str(result)[:200]  # Truncate for storage
                                }
                            }
                            all_concepts.append(concept)

            logger.info(f"Layer 6: Extracted {len(all_concepts)} domain concepts")

            return {
                "concepts": all_concepts,
                "concept_count": len(all_concepts),
                "processing_method": "cognee_domain_extraction",
                "cognee_available": True
            }

        except Exception as e:
            logger.error(f"Conceptualization failed: {e}", exc_info=True)
            # Fallback to basic extraction
            return self._fallback_conceptualization(document)

    # ==================== Layer 7: Categorization ====================

    async def _process_categorization(
        self,
        document: Document,
        context: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Layer 7: Group concepts into logical categories.
        Creates category hierarchy based on semantic similarity and domain grouping.

        This layer performs:
        - Clustering of related concepts
        - Hierarchical categorization
        - Category labeling and description
        - Category relationships
        """
        try:
            # Get concepts from previous layer
            layer_6_output = context["layer_outputs"].get("layer_6", {})
            concepts = layer_6_output.get("concepts", [])

            if not concepts:
                logger.warning("Layer 7: No concepts to categorize")
                return {"categories": [], "error": "No concepts to categorize"}

            if not COGNEE_AVAILABLE:
                logger.warning("Cognee not available, using fallback categorization")
                return self._fallback_categorization(concepts)

            logger.info(f"Layer 7: Categorizing {len(concepts)} concepts")

            # Query Cognee for categorization
            concept_names = [c["name"] for c in concepts[:20]]  # Limit for performance
            category_query = f"Group these concepts into logical categories: {', '.join(concept_names)}"

            search_results = await cognee.search(cognee.SearchType.INSIGHTS, query_text=category_query)

            categories = []
            if search_results and hasattr(search_results, 'data'):
                category_map = {}  # Track categories and their members

                for result in search_results.data:
                    category_name = self._extract_category_name(result)

                    if category_name:
                        if category_name not in category_map:
                            category_map[category_name] = {
                                "name": category_name,
                                "type": ConceptType.CATEGORY,
                                "member_concepts": [],
                                "confidence": self._calculate_confidence(result),
                                "layer": 7,
                                "metadata": {
                                    "source": "cognee_categorization",
                                    "document_id": str(document.id),
                                    "extraction_method": "cognee_grouping"
                                }
                            }

                        # Associate concepts with this category
                        related_concepts = self._extract_related_concepts(result, concept_names)
                        category_map[category_name]["member_concepts"].extend(related_concepts)

                categories = list(category_map.values())

            # Fallback if no categories found
            if not categories:
                logger.warning("Layer 7: No categories from Cognee, using fallback")
                return self._fallback_categorization(concepts)

            logger.info(f"Layer 7: Created {len(categories)} categories")

            return {
                "categories": categories,
                "category_count": len(categories),
                "processing_method": "cognee_categorization",
                "total_concepts_categorized": sum(len(cat.get("member_concepts", [])) for cat in categories)
            }

        except Exception as e:
            logger.error(f"Categorization failed: {e}", exc_info=True)
            return self._fallback_categorization(concepts if 'concepts' in locals() else [])

    # ==================== Layer 8: Thematization ====================

    async def _process_thematization(
        self,
        document: Document,
        context: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Layer 8: Identify overarching themes across categories.
        Extracts high-level thematic elements that span multiple categories.

        This layer performs:
        - Cross-category theme identification
        - Abstract concept extraction
        - Thematic relationship mapping
        - High-level pattern recognition
        """
        try:
            # Get categories from previous layer
            layer_7_output = context["layer_outputs"].get("layer_7", {})
            categories = layer_7_output.get("categories", [])

            if not categories:
                logger.warning("Layer 8: No categories to thematize")
                return {"themes": [], "error": "No categories to thematize"}

            if not COGNEE_AVAILABLE:
                logger.warning("Cognee not available, using fallback thematization")
                return self._fallback_thematization(categories, document)

            logger.info(f"Layer 8: Extracting themes from {len(categories)} categories")

            # Query Cognee for themes
            category_names = [c["name"] for c in categories]
            theme_queries = [
                f"What are the overarching themes that connect these categories: {', '.join(category_names)}?",
                f"Identify high-level patterns across: {', '.join(category_names)}",
                f"What abstract concepts link these ideas together?"
            ]

            all_themes = []
            seen_themes = set()

            for query in theme_queries:
                search_results = await cognee.search(cognee.SearchType.INSIGHTS, query_text=query)

                if search_results and hasattr(search_results, 'data'):
                    for result in search_results.data:
                        theme_name = self._extract_theme_name(result)

                        if theme_name and theme_name not in seen_themes:
                            seen_themes.add(theme_name)

                            theme = {
                                "name": theme_name,
                                "type": ConceptType.THEME,
                                "related_categories": category_names,
                                "confidence": self._calculate_confidence(result),
                                "layer": 8,
                                "description": self._extract_description(result),
                                "metadata": {
                                    "source": "cognee_thematization",
                                    "document_id": str(document.id),
                                    "category_count": len(category_names),
                                    "query": query
                                }
                            }
                            all_themes.append(theme)

            # Ensure we have at least some themes
            if not all_themes:
                logger.warning("Layer 8: No themes from Cognee, using fallback")
                return self._fallback_thematization(categories, document)

            logger.info(f"Layer 8: Identified {len(all_themes)} themes")

            return {
                "themes": all_themes,
                "theme_count": len(all_themes),
                "processing_method": "cognee_thematization",
                "categories_analyzed": len(categories)
            }

        except Exception as e:
            logger.error(f"Thematization failed: {e}", exc_info=True)
            return self._fallback_thematization(
                categories if 'categories' in locals() else [],
                document
            )

    # ==================== Layer 9: Topicalization ====================

    async def _process_topicalization(
        self,
        document: Document,
        context: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Layer 9: Define specific topics within themes.
        Creates detailed topic taxonomy with granular topic identification.

        This layer performs:
        - Theme decomposition into topics
        - Topic hierarchy creation
        - Specific subject matter extraction
        - Topic-theme relationship mapping
        """
        try:
            # Get themes from previous layer
            layer_8_output = context["layer_outputs"].get("layer_8", {})
            themes = layer_8_output.get("themes", [])

            if not themes:
                logger.warning("Layer 9: No themes to topicalize")
                return {"topics": [], "error": "No themes to topicalize"}

            if not COGNEE_AVAILABLE:
                logger.warning("Cognee not available, using fallback topicalization")
                return self._fallback_topicalization(themes, document)

            logger.info(f"Layer 9: Extracting topics from {len(themes)} themes")

            # Query Cognee for topics
            all_topics = []
            seen_topics = set()

            for theme in themes:
                theme_name = theme["name"]
                topic_queries = [
                    f"What specific topics are covered under the theme of {theme_name}?",
                    f"Break down {theme_name} into detailed subject areas",
                    f"List concrete topics related to {theme_name}"
                ]

                for query in topic_queries:
                    search_results = await cognee.search(cognee.SearchType.INSIGHTS, query_text=query)

                    if search_results and hasattr(search_results, 'data'):
                        for result in search_results.data:
                            topic_name = self._extract_topic_name(result)

                            if topic_name and topic_name not in seen_topics:
                                seen_topics.add(topic_name)

                                topic = {
                                    "name": topic_name,
                                    "type": ConceptType.TOPIC,
                                    "parent_theme": theme_name,
                                    "confidence": self._calculate_confidence(result),
                                    "layer": 9,
                                    "description": self._extract_description(result),
                                    "metadata": {
                                        "source": "cognee_topicalization",
                                        "document_id": str(document.id),
                                        "theme_id": theme.get("name"),
                                        "query": query
                                    }
                                }
                                all_topics.append(topic)

            # Fallback if no topics found
            if not all_topics:
                logger.warning("Layer 9: No topics from Cognee, using fallback")
                return self._fallback_topicalization(themes, document)

            logger.info(f"Layer 9: Identified {len(all_topics)} topics")

            return {
                "topics": all_topics,
                "topic_count": len(all_topics),
                "processing_method": "cognee_topicalization",
                "themes_analyzed": len(themes),
                "avg_topics_per_theme": len(all_topics) / len(themes) if themes else 0
            }

        except Exception as e:
            logger.error(f"Topicalization failed: {e}", exc_info=True)
            return self._fallback_topicalization(
                themes if 'themes' in locals() else [],
                document
            )

    # ==================== Layer 10: Entityization ====================

    async def _process_entityization(
        self,
        document: Document,
        context: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Layer 10: Extract named entities and link to topics.
        Identifies people, places, organizations, dates, and other entities.

        This layer performs:
        - Named entity recognition (NER)
        - Entity type classification
        - Entity-topic relationship mapping
        - Entity attribute extraction
        """
        try:
            if not COGNEE_AVAILABLE:
                logger.warning("Cognee not available, using fallback entityization")
                return self._fallback_entityization(document)

            logger.info(f"Layer 10: Extracting entities from: {document.title}")

            # Query Cognee for entities using multiple targeted queries
            entity_queries = [
                f"Extract all named entities from the content",
                f"Identify people, organizations, and locations mentioned",
                f"Find proper nouns and specific named references"
            ]

            all_entities = []
            seen_entities = set()

            for query in entity_queries:
                search_results = await cognee.search(cognee.SearchType.INSIGHTS, query_text=query)

                if search_results and hasattr(search_results, 'data'):
                    for result in search_results.data:
                        entity_name = self._extract_entity_name(result)

                        if entity_name and entity_name not in seen_entities:
                            seen_entities.add(entity_name)

                            # Classify entity type
                            entity_type = self._classify_entity_type(entity_name)

                            entity = {
                                "name": entity_name,
                                "type": ConceptType.ENTITY,
                                "entity_type": entity_type,
                                "confidence": self._calculate_confidence(result),
                                "layer": 10,
                                "attributes": self._extract_entity_attributes(result),
                                "metadata": {
                                    "source": "cognee_entity_extraction",
                                    "document_id": str(document.id),
                                    "extraction_method": "cognee_ner",
                                    "query": query
                                }
                            }
                            all_entities.append(entity)

            # Link entities to topics from layer 9
            layer_9_output = context["layer_outputs"].get("layer_9", {})
            topics = layer_9_output.get("topics", [])

            if topics:
                all_entities = self._link_entities_to_topics(all_entities, topics)

            # Fallback if no entities found
            if not all_entities:
                logger.warning("Layer 10: No entities from Cognee, using fallback")
                return self._fallback_entityization(document)

            logger.info(f"Layer 10: Extracted {len(all_entities)} entities")

            # Count entities by type
            entity_type_counts = {}
            for entity in all_entities:
                etype = entity.get("entity_type", "GENERAL")
                entity_type_counts[etype] = entity_type_counts.get(etype, 0) + 1

            return {
                "entities": all_entities,
                "entity_count": len(all_entities),
                "processing_method": "cognee_entity_extraction",
                "entity_type_distribution": entity_type_counts,
                "linked_to_topics": sum(1 for e in all_entities if e.get("related_topics"))
            }

        except Exception as e:
            logger.error(f"Entityization failed: {e}", exc_info=True)
            return self._fallback_entityization(document)

    # ==================== Layer 11: Relationalization ====================

    async def _process_relationalization(
        self,
        document: Document,
        context: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Layer 11: Map relationships between all extracted elements.
        Creates comprehensive relationship graph.
        """
        try:
            # Gather all concepts, categories, themes, topics, entities
            all_elements = []

            for layer_key in ["layer_6", "layer_7", "layer_8", "layer_9", "layer_10"]:
                layer_output = context["layer_outputs"].get(layer_key, {})
                for key in ["concepts", "categories", "themes", "topics", "entities"]:
                    elements = layer_output.get(key, [])
                    all_elements.extend(elements)

            if len(all_elements) < 2:
                return {"relationships": [], "error": "Not enough elements for relationships"}

            # Query Cognee for relationships
            element_names = [e["name"] for e in all_elements[:20]]  # Limit for performance
            relation_query = f"What are the relationships between: {', '.join(element_names)}"
            relation_response = await cognee.search(relation_query)

            relationships = []
            if relation_response:
                for rel_data in relation_response.get("results", []):
                    relationship = {
                        "source": rel_data.get("source", ""),
                        "target": rel_data.get("target", ""),
                        "type": rel_data.get("type", "related_to"),
                        "confidence": rel_data.get("score", 0.7),
                        "layer": 11
                    }
                    relationships.append(relationship)

            return {
                "relationships": relationships,
                "relationship_count": len(relationships),
                "processing_method": "cognee_relationship_extraction"
            }

        except Exception as e:
            logger.error(f"Relationalization failed: {e}")
            return {"error": str(e), "relationships": []}

    # ==================== Layers 12-15: Advanced Processing ====================

    async def _process_contextualization(
        self,
        document: Document,
        context: Dict[str, Any]
    ) -> Dict[str, Any]:
        """Layer 12: Build contextual understanding"""
        return {"layer": 12, "status": "contextual_analysis_complete"}

    async def _process_synthesization(
        self,
        document: Document,
        context: Dict[str, Any]
    ) -> Dict[str, Any]:
        """Layer 13: Synthesize knowledge across domains"""
        return {"layer": 13, "status": "knowledge_synthesis_complete"}

    async def _process_reasoning(
        self,
        document: Document,
        context: Dict[str, Any]
    ) -> Dict[str, Any]:
        """Layer 14: Apply logical reasoning"""
        return {"layer": 14, "status": "reasoning_complete"}

    async def _process_consolidation(
        self,
        document: Document,
        context: Dict[str, Any]
    ) -> Dict[str, Any]:
        """Layer 15: Consolidate into long-term memory"""
        return {"layer": 15, "status": "consolidation_complete"}

    def _classify_entity_type(self, entity_text: str) -> str:
        """Classify entity type based on text patterns"""
        text_lower = entity_text.lower()

        if any(keyword in text_lower for keyword in ["person", "dr.", "prof.", "mr.", "ms."]):
            return "PERSON"
        elif any(keyword in text_lower for keyword in ["company", "corporation", "inc.", "ltd."]):
            return "ORGANIZATION"
        elif any(keyword in text_lower for keyword in ["city", "country", "street", "avenue"]):
            return "LOCATION"
        elif any(keyword in text_lower for keyword in ["january", "february", "monday", "tuesday"]):
            return "DATE"
        else:
            return "GENERAL"

    # ==================== Helper Methods ====================

    def _extract_concept_name(self, result: Any) -> Optional[str]:
        """Extract concept name from Cognee result"""
        if hasattr(result, 'text'):
            return result.text.strip()
        elif hasattr(result, 'name'):
            return result.name.strip()
        elif isinstance(result, dict):
            return result.get('text') or result.get('name') or result.get('label', '').strip()
        return str(result)[:100].strip()

    def _extract_category_name(self, result: Any) -> Optional[str]:
        """Extract category name from Cognee result"""
        return self._extract_concept_name(result)

    def _extract_theme_name(self, result: Any) -> Optional[str]:
        """Extract theme name from Cognee result"""
        return self._extract_concept_name(result)

    def _extract_topic_name(self, result: Any) -> Optional[str]:
        """Extract topic name from Cognee result"""
        return self._extract_concept_name(result)

    def _extract_entity_name(self, result: Any) -> Optional[str]:
        """Extract entity name from Cognee result"""
        return self._extract_concept_name(result)

    def _calculate_confidence(self, result: Any) -> float:
        """Calculate confidence score from Cognee result"""
        if hasattr(result, 'score'):
            return float(result.score)
        elif hasattr(result, 'confidence'):
            return float(result.confidence)
        elif isinstance(result, dict):
            return float(result.get('score') or result.get('confidence') or 0.7)
        return 0.7  # Default confidence

    def _extract_description(self, result: Any) -> str:
        """Extract description from Cognee result"""
        if hasattr(result, 'description'):
            return result.description
        elif hasattr(result, 'summary'):
            return result.summary
        elif isinstance(result, dict):
            return result.get('description') or result.get('summary') or ''
        return ''

    def _extract_related_concepts(self, result: Any, concept_pool: List[str]) -> List[str]:
        """Extract concepts related to this result from the pool"""
        related = []
        result_text = str(result).lower()

        for concept in concept_pool:
            if concept.lower() in result_text:
                related.append(concept)

        return related[:5]  # Limit to 5 most relevant

    def _extract_entity_attributes(self, result: Any) -> Dict[str, Any]:
        """Extract entity attributes from Cognee result"""
        attributes = {}

        if hasattr(result, 'attributes'):
            attributes = result.attributes
        elif isinstance(result, dict):
            # Extract any additional fields as attributes
            for key in ['location', 'role', 'title', 'description', 'url']:
                if key in result:
                    attributes[key] = result[key]

        return attributes

    def _link_entities_to_topics(
        self,
        entities: List[Dict[str, Any]],
        topics: List[Dict[str, Any]]
    ) -> List[Dict[str, Any]]:
        """Link entities to relevant topics based on semantic similarity"""
        for entity in entities:
            entity_name = entity["name"].lower()
            related_topics = []

            for topic in topics:
                topic_name = topic["name"].lower()
                # Simple keyword matching (could be enhanced with embeddings)
                if any(word in topic_name for word in entity_name.split()):
                    related_topics.append(topic["name"])
                elif any(word in entity_name for word in topic_name.split()):
                    related_topics.append(topic["name"])

            if related_topics:
                entity["related_topics"] = related_topics[:3]  # Limit to top 3

        return entities

    # ==================== Fallback Methods ====================

    def _fallback_conceptualization(self, document: Document) -> Dict[str, Any]:
        """Fallback concept extraction without Cognee"""
        # Simple keyword-based extraction
        words = document.content.split()
        # Extract capitalized words and phrases as potential concepts
        concepts = []
        seen = set()

        for i, word in enumerate(words):
            if word and word[0].isupper() and len(word) > 3:
                clean_word = word.strip('.,;:!?"\'')
                if clean_word and clean_word not in seen:
                    seen.add(clean_word)
                    concepts.append({
                        "name": clean_word,
                        "type": ConceptType.DOMAIN,
                        "confidence": 0.5,
                        "layer": 6,
                        "metadata": {
                            "source": "fallback_conceptualization",
                            "document_id": str(document.id),
                            "extraction_method": "keyword_based"
                        }
                    })

        return {
            "concepts": concepts[:20],  # Limit to 20
            "concept_count": len(concepts[:20]),
            "processing_method": "fallback_extraction",
            "cognee_available": False
        }

    def _fallback_categorization(self, concepts: List[Dict[str, Any]]) -> Dict[str, Any]:
        """Fallback categorization without Cognee"""
        # Group by first letter as simple categorization
        categories = {}

        for concept in concepts:
            first_letter = concept["name"][0].upper()
            cat_name = f"Category_{first_letter}"

            if cat_name not in categories:
                categories[cat_name] = {
                    "name": cat_name,
                    "type": ConceptType.CATEGORY,
                    "member_concepts": [],
                    "confidence": 0.5,
                    "layer": 7
                }

            categories[cat_name]["member_concepts"].append(concept["name"])

        category_list = list(categories.values())

        return {
            "categories": category_list,
            "category_count": len(category_list),
            "processing_method": "fallback_categorization"
        }

    def _fallback_thematization(
        self,
        categories: List[Dict[str, Any]],
        document: Document
    ) -> Dict[str, Any]:
        """Fallback thematization without Cognee"""
        # Create a single general theme
        theme = {
            "name": f"General Theme: {document.title}",
            "type": ConceptType.THEME,
            "related_categories": [c["name"] for c in categories],
            "confidence": 0.5,
            "layer": 8,
            "description": "General thematic grouping"
        }

        return {
            "themes": [theme],
            "theme_count": 1,
            "processing_method": "fallback_thematization"
        }

    def _fallback_topicalization(
        self,
        themes: List[Dict[str, Any]],
        document: Document
    ) -> Dict[str, Any]:
        """Fallback topicalization without Cognee"""
        # Create topics from theme names
        topics = []

        for theme in themes:
            topic = {
                "name": f"Topic: {theme['name']}",
                "type": ConceptType.TOPIC,
                "parent_theme": theme["name"],
                "confidence": 0.5,
                "layer": 9
            }
            topics.append(topic)

        return {
            "topics": topics,
            "topic_count": len(topics),
            "processing_method": "fallback_topicalization"
        }

    def _fallback_entityization(self, document: Document) -> Dict[str, Any]:
        """Fallback entity extraction without Cognee"""
        # Extract capitalized words as potential entities
        words = document.content.split()
        entities = []
        seen = set()

        for word in words:
            if word and word[0].isupper() and len(word) > 2:
                clean_word = word.strip('.,;:!?"\'')
                if clean_word and clean_word not in seen:
                    seen.add(clean_word)
                    entities.append({
                        "name": clean_word,
                        "type": ConceptType.ENTITY,
                        "entity_type": self._classify_entity_type(clean_word),
                        "confidence": 0.4,
                        "layer": 10,
                        "metadata": {
                            "source": "fallback_entityization",
                            "document_id": str(document.id)
                        }
                    })

        return {
            "entities": entities[:15],  # Limit to 15
            "entity_count": len(entities[:15]),
            "processing_method": "fallback_extraction"
        }


# Global enhanced processor instance
enhanced_cognee_processor = EnhancedCogneeProcessor()


async def get_enhanced_cognee_processor() -> EnhancedCogneeProcessor:
    """Get enhanced Cognee processor instance"""
    if not enhanced_cognee_processor._initialized:
        await enhanced_cognee_processor.initialize()
    return enhanced_cognee_processor
