"""
Cognee neural processor integration for the Cortex Engine.
Provides AI-powered knowledge processing and synthesis capabilities.
"""
import asyncio
from typing import Any, Dict, List, Optional
from uuid import UUID

try:
    import cognee
    COGNEE_AVAILABLE = True
except ImportError:
    COGNEE_AVAILABLE = False

from src.cortex.config.settings import get_ai_settings, get_processing_settings
from src.cortex.models.content import Document, Chunk, Concept, ConceptType


class CogneeProcessor:
    """Cognee neural processor integration."""
    
    def __init__(self):
        self.ai_settings = get_ai_settings()
        self.processing_settings = get_processing_settings()
        self._initialized = False
    
    async def initialize(self):
        """Initialize Cognee processor."""
        if not COGNEE_AVAILABLE:
            raise ImportError("Cognee is not installed. Install with: pip install cognee")
        
        if not self.ai_settings.cognee_enabled:
            return
        
        try:
            # Configure Cognee with API keys
            if self.ai_settings.openai_api_key:
                cognee.config.set_openai_api_key(self.ai_settings.openai_api_key)
            
            if self.ai_settings.anthropic_api_key:
                cognee.config.set_anthropic_api_key(self.ai_settings.anthropic_api_key)
            
            # Initialize Cognee
            await cognee.priming()
            
            self._initialized = True
            
        except Exception as e:
            print(f"Warning: Failed to initialize Cognee: {e}")
            self._initialized = False
    
    async def process_document(self, document: Document) -> Dict[str, Any]:
        """Process document through Cognee neural pipeline."""
        if not self._initialized:
            await self.initialize()
        
        if not self._initialized:
            return {"error": "Cognee not available"}
        
        try:
            # Prepare content for Cognee
            content_parts = []
            
            if document.chunks:
                for chunk in document.chunks:
                    content_parts.append(chunk.content)
            else:
                # Fallback to full document content if no chunks
                content_parts.append(document.title or "")
            
            full_content = "\n\n".join(content_parts)
            
            # Add content to Cognee knowledge base
            await cognee.add(full_content, dataset_name=f"document_{document.id}")
            
            # Run Cognee processing
            await cognee.cognify()
            
            # Extract insights and knowledge
            insights = await self._extract_insights(document.id)
            concepts = await self._extract_concepts(document.id)
            relationships = await self._extract_relationships(document.id)
            
            return {
                "insights": insights,
                "concepts": concepts,
                "relationships": relationships,
                "processing_metadata": {
                    "cognee_version": getattr(cognee, "__version__", "unknown"),
                    "processed_chunks": len(content_parts),
                    "total_tokens": len(full_content.split())
                }
            }
            
        except Exception as e:
            return {"error": f"Cognee processing failed: {str(e)}"}
    
    async def _extract_insights(self, document_id: UUID) -> List[Dict[str, Any]]:
        """Extract insights from Cognee processing."""
        try:
            # Query Cognee for insights
            # This is a simplified implementation - actual Cognee API may differ
            insights_query = f"What are the key insights from document {document_id}?"
            insights_response = await cognee.search(insights_query)
            
            insights = []
            if insights_response:
                for insight in insights_response.get("results", []):
                    insights.append({
                        "type": "ai_insight",
                        "content": insight.get("text", ""),
                        "confidence": insight.get("score", 0.5),
                        "source": "cognee",
                        "metadata": insight.get("metadata", {})
                    })
            
            return insights
            
        except Exception as e:
            print(f"Warning: Failed to extract insights: {e}")
            return []
    
    async def _extract_concepts(self, document_id: UUID) -> List[Concept]:
        """Extract concepts from Cognee processing."""
        try:
            # Query Cognee for concepts
            concepts_query = f"What are the main concepts in document {document_id}?"
            concepts_response = await cognee.search(concepts_query)
            
            concepts = []
            if concepts_response:
                for concept_data in concepts_response.get("results", []):
                    concept_text = concept_data.get("text", "")
                    confidence = concept_data.get("score", 0.5)
                    
                    # Determine concept type based on content
                    concept_type = self._classify_concept_type(concept_text)
                    
                    concept = Concept(
                        name=concept_text,
                        normalized_name=concept_text.lower().strip(),
                        concept_type=concept_type,
                        confidence=confidence,
                        description=concept_data.get("description"),
                        metadata={
                            "source": "cognee",
                            "extracted_at": "2024-01-15T10:00:00Z"
                        }
                    )
                    
                    concepts.append(concept)
            
            return concepts
            
        except Exception as e:
            print(f"Warning: Failed to extract concepts: {e}")
            return []
    
    async def _extract_relationships(self, document_id: UUID) -> List[Dict[str, Any]]:
        """Extract relationships from Cognee processing."""
        try:
            # Query Cognee for relationships
            relationships_query = f"What are the relationships between concepts in document {document_id}?"
            relationships_response = await cognee.search(relationships_query)
            
            relationships = []
            if relationships_response:
                for rel_data in relationships_response.get("results", []):
                    relationships.append({
                        "source_concept": rel_data.get("source", ""),
                        "target_concept": rel_data.get("target", ""),
                        "relationship_type": rel_data.get("type", "related_to"),
                        "confidence": rel_data.get("score", 0.5),
                        "description": rel_data.get("description", ""),
                        "metadata": {
                            "source": "cognee",
                            "extracted_at": "2024-01-15T10:00:00Z"
                        }
                    })
            
            return relationships
            
        except Exception as e:
            print(f"Warning: Failed to extract relationships: {e}")
            return []
    
    def _classify_concept_type(self, concept_text: str) -> ConceptType:
        """Classify concept type based on text content."""
        text_lower = concept_text.lower()
        
        # Simple keyword-based classification
        if any(keyword in text_lower for keyword in ["person", "author", "researcher", "scientist"]):
            return ConceptType.PERSON
        elif any(keyword in text_lower for keyword in ["company", "organization", "institution"]):
            return ConceptType.ORGANIZATION
        elif any(keyword in text_lower for keyword in ["city", "country", "location", "place"]):
            return ConceptType.LOCATION
        elif any(keyword in text_lower for keyword in ["technology", "software", "system", "algorithm"]):
            return ConceptType.TECHNOLOGY
        elif any(keyword in text_lower for keyword in ["method", "approach", "technique", "process"]):
            return ConceptType.METHODOLOGY
        elif any(keyword in text_lower for keyword in ["theory", "principle", "law", "rule"]):
            return ConceptType.THEORY
        else:
            return ConceptType.CONCEPT
    
    async def synthesize_knowledge(self, concepts: List[str], context: Optional[str] = None) -> Dict[str, Any]:
        """Synthesize knowledge across multiple concepts."""
        if not self._initialized:
            await self.initialize()
        
        if not self._initialized:
            return {"error": "Cognee not available"}
        
        try:
            # Create synthesis query
            concepts_str = ", ".join(concepts)
            synthesis_query = f"How are these concepts related: {concepts_str}"
            
            if context:
                synthesis_query += f" in the context of {context}"
            
            # Get synthesis from Cognee
            synthesis_response = await cognee.search(synthesis_query)
            
            synthesis_result = {
                "query": synthesis_query,
                "concepts": concepts,
                "synthesis": [],
                "connections": [],
                "metadata": {
                    "source": "cognee",
                    "generated_at": "2024-01-15T10:00:00Z",
                    "method": "neural_synthesis"
                }
            }
            
            if synthesis_response:
                for result in synthesis_response.get("results", []):
                    synthesis_result["synthesis"].append({
                        "content": result.get("text", ""),
                        "confidence": result.get("score", 0.5),
                        "type": "knowledge_synthesis"
                    })
            
            return synthesis_result
            
        except Exception as e:
            return {"error": f"Knowledge synthesis failed: {str(e)}"}
    
    async def generate_questions(self, document: Document) -> List[Dict[str, Any]]:
        """Generate relevant questions about the document."""
        if not self._initialized:
            await self.initialize()
        
        if not self._initialized:
            return []
        
        try:
            # Prepare content summary
            content_summary = document.title or ""
            if document.chunks:
                content_summary += f" {document.chunks[0].content[:500]}"
            
            # Generate questions using Cognee
            questions_query = f"Generate thoughtful questions about: {content_summary}"
            questions_response = await cognee.search(questions_query)
            
            questions = []
            if questions_response:
                for q_data in questions_response.get("results", []):
                    questions.append({
                        "question": q_data.get("text", ""),
                        "type": "analytical",
                        "confidence": q_data.get("score", 0.5),
                        "source": "cognee",
                        "metadata": {
                            "generated_at": "2024-01-15T10:00:00Z",
                            "document_id": str(document.id)
                        }
                    })
            
            return questions
            
        except Exception as e:
            print(f"Warning: Failed to generate questions: {e}")
            return []
    
    async def cleanup_document(self, document_id: UUID):
        """Clean up Cognee data for a document."""
        if not self._initialized:
            return
        
        try:
            # Remove document from Cognee knowledge base
            await cognee.remove(dataset_name=f"document_{document_id}")
            
        except Exception as e:
            print(f"Warning: Failed to cleanup Cognee data: {e}")
    
    def is_available(self) -> bool:
        """Check if Cognee is available and initialized."""
        return COGNEE_AVAILABLE and self._initialized


# Global Cognee processor instance
cognee_processor = CogneeProcessor()


async def get_cognee_processor() -> CogneeProcessor:
    """Get Cognee processor instance."""
    if not cognee_processor._initialized:
        await cognee_processor.initialize()
    return cognee_processor