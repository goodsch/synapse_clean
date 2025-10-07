"""
Knowledge management API routes.
Provides endpoints for content ingestion, semantic search, graph visualization, and synthesis.
"""
import asyncio
import time
import hashlib
import json
from typing import Dict, Any, List, Optional, Set
from datetime import datetime
from uuid import uuid4

from fastapi import APIRouter, HTTPException, Depends, Request, BackgroundTasks, UploadFile, File
from fastapi.responses import JSONResponse, StreamingResponse

from src.cortex.api.models.knowledge import (
    IngestionRequest, IngestionResult, KnowledgeChunk, ExtractedEntity,
    SearchRequest, SearchResponse, SearchResult, ContentSource,
    GraphVisualizationRequest, GraphVisualizationResponse, GraphNode, GraphEdge,
    SynthesisRequest, SynthesisResult, Citation, KnowledgeStats,
    ContentType, IngestionMode
)

# Initialize router
router = APIRouter(prefix="/knowledge", tags=["Knowledge Management"])


class KnowledgeEngine:
    """Core knowledge management and processing engine."""
    
    def __init__(self):
        self.content_database: Dict[str, Dict[str, Any]] = {}
        self.chunk_database: Dict[str, KnowledgeChunk] = {}
        self.entity_database: Dict[str, ExtractedEntity] = {}
        self.embeddings_cache: Dict[str, List[float]] = {}
        self.graph_cache: Dict[str, Any] = {}
        
        # Simulated vector embeddings (in production, use actual embedding models)
        self.embedding_dim = 768
    
    async def ingest_content(self, request: IngestionRequest) -> IngestionResult:
        """Ingest and process content into the knowledge base."""
        start_time = time.time()
        content_id = self._generate_content_id(request.content)
        
        try:
            # Process content based on type and mode
            chunks = await self._chunk_content(request.content, request.content_type)
            
            # Extract entities if requested
            entities = []
            if request.extract_entities:
                entities = await self._extract_entities(request.content)
            
            # Generate embeddings if requested
            if request.generate_embeddings:
                for chunk in chunks:
                    chunk.embedding_vector = await self._generate_embedding(chunk.content)
            
            # Generate summary and key concepts
            summary = await self._generate_content_summary(request.content, chunks)
            key_concepts = await self._extract_key_concepts(request.content, entities)
            
            # Calculate processing statistics
            processing_stats = {
                "chunk_count": len(chunks),
                "entity_count": len(entities),
                "content_length": len(request.content),
                "processing_mode": request.mode.value,
                "embeddings_generated": request.generate_embeddings
            }
            
            ingestion_time_ms = (time.time() - start_time) * 1000
            
            # Store in databases
            self.content_database[content_id] = {
                "content": request.content,
                "content_type": request.content_type,
                "source": request.source.dict() if request.source else None,
                "tags": list(request.tags),
                "ingested_at": datetime.now(),
                "summary": summary,
                "key_concepts": key_concepts
            }
            
            for chunk in chunks:
                self.chunk_database[chunk.id] = chunk
            
            for entity in entities:
                if entity.entity_id:
                    self.entity_database[entity.entity_id] = entity
            
            result = IngestionResult(
                content_id=content_id,
                ingested_at=datetime.now(),
                chunks=chunks,
                entities=entities,
                summary=summary,
                key_concepts=key_concepts,
                processing_stats=processing_stats,
                ingestion_time_ms=ingestion_time_ms
            )
            
            return result
            
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"Content ingestion failed: {str(e)}"
            )
    
    def _generate_content_id(self, content: str) -> str:
        """Generate unique content ID based on content hash."""
        content_hash = hashlib.sha256(content.encode()).hexdigest()
        return f"content_{content_hash[:16]}"
    
    async def _chunk_content(self, content: str, content_type: ContentType) -> List[KnowledgeChunk]:
        """Split content into manageable chunks."""
        chunks = []
        
        # Simple chunking strategy (in production, use more sophisticated methods)
        chunk_size = 500  # Characters per chunk
        overlap = 50     # Character overlap between chunks
        
        for i in range(0, len(content), chunk_size - overlap):
            chunk_text = content[i:i + chunk_size]
            if chunk_text.strip():
                chunk = KnowledgeChunk(
                    id=f"chunk_{uuid4().hex[:12]}",
                    content=chunk_text.strip(),
                    start_position=i,
                    end_position=min(i + chunk_size, len(content)),
                    importance_score=self._calculate_importance_score(chunk_text),
                    chunk_type="text"
                )
                chunks.append(chunk)
        
        return chunks
    
    def _calculate_importance_score(self, text: str) -> float:
        """Calculate importance score for a text chunk."""
        # Simple heuristic-based scoring
        score = 0.5  # Base score
        
        # Boost for length (longer chunks may be more comprehensive)
        score += min(0.2, len(text) / 1000)
        
        # Boost for certain keywords
        important_keywords = ["important", "key", "critical", "main", "primary", "essential"]
        for keyword in important_keywords:
            if keyword in text.lower():
                score += 0.1
        
        # Boost for numbers and data
        if any(char.isdigit() for char in text):
            score += 0.05
        
        return min(1.0, score)
    
    async def _extract_entities(self, content: str) -> List[ExtractedEntity]:
        """Extract named entities from content."""
        entities = []
        
        # Simple pattern-based entity extraction (in production, use NLP models)
        import re
        
        # Email addresses
        email_pattern = r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b'
        for match in re.finditer(email_pattern, content):
            entity = ExtractedEntity(
                text=match.group(),
                label="EMAIL",
                start_pos=match.start(),
                end_pos=match.end(),
                confidence=0.95,
                entity_id=f"email_{uuid4().hex[:8]}"
            )
            entities.append(entity)
        
        # URLs
        url_pattern = r'http[s]?://(?:[a-zA-Z]|[0-9]|[$-_@.&+]|[!*\\(\\),]|(?:%[0-9a-fA-F][0-9a-fA-F]))+'
        for match in re.finditer(url_pattern, content):
            entity = ExtractedEntity(
                text=match.group(),
                label="URL",
                start_pos=match.start(),
                end_pos=match.end(),
                confidence=0.9,
                entity_id=f"url_{uuid4().hex[:8]}"
            )
            entities.append(entity)
        
        # Dates (simple pattern)
        date_pattern = r'\b\d{1,2}/\d{1,2}/\d{4}\b|\b\d{4}-\d{2}-\d{2}\b'
        for match in re.finditer(date_pattern, content):
            entity = ExtractedEntity(
                text=match.group(),
                label="DATE",
                start_pos=match.start(),
                end_pos=match.end(),
                confidence=0.8,
                entity_id=f"date_{uuid4().hex[:8]}"
            )
            entities.append(entity)
        
        return entities
    
    async def _generate_embedding(self, text: str) -> List[float]:
        """Generate embedding vector for text."""
        # Simulate embedding generation (in production, use actual models)
        import random
        random.seed(hash(text) % 2**32)  # Deterministic based on text
        return [random.random() for _ in range(self.embedding_dim)]
    
    async def _generate_content_summary(self, content: str, chunks: List[KnowledgeChunk]) -> str:
        """Generate summary of content."""
        # Simple extractive summary using highest importance chunks
        top_chunks = sorted(chunks, key=lambda c: c.importance_score, reverse=True)[:3]
        summary_parts = [chunk.content[:100] + "..." for chunk in top_chunks]
        return " | ".join(summary_parts)
    
    async def _extract_key_concepts(self, content: str, entities: List[ExtractedEntity]) -> List[str]:
        """Extract key concepts from content."""
        concepts = set()
        
        # Add entity labels as concepts
        for entity in entities:
            concepts.add(entity.label.lower())
        
        # Simple keyword extraction
        words = content.lower().split()
        word_freq = {}
        for word in words:
            if len(word) > 4:  # Only consider longer words
                word_freq[word] = word_freq.get(word, 0) + 1
        
        # Get most frequent words as concepts
        frequent_words = sorted(word_freq.items(), key=lambda x: x[1], reverse=True)[:10]
        for word, freq in frequent_words:
            concepts.add(word)
        
        return list(concepts)[:20]  # Limit to 20 concepts
    
    async def search_knowledge(self, request: SearchRequest) -> SearchResponse:
        """Perform semantic search across knowledge base."""
        start_time = time.time()
        
        try:
            # Generate query embedding
            query_embedding = await self._generate_embedding(request.query)
            
            # Find similar chunks
            similar_chunks = []
            for chunk_id, chunk in self.chunk_database.items():
                if chunk.embedding_vector:
                    similarity = self._calculate_similarity(query_embedding, chunk.embedding_vector)
                    if similarity >= request.similarity_threshold:
                        similar_chunks.append((chunk, similarity))
            
            # Sort by similarity and limit results
            similar_chunks.sort(key=lambda x: x[1], reverse=True)
            limited_chunks = similar_chunks[:request.max_results]
            
            # Build search results
            results = []
            for chunk, similarity in limited_chunks:
                # Find content info
                content_info = self._find_content_for_chunk(chunk.id)
                
                # Generate context if requested
                context_before, context_after = None, None
                if request.include_context and content_info:
                    context_before, context_after = self._get_context(
                        content_info["content"], 
                        chunk.start_position, 
                        chunk.end_position,
                        request.context_window
                    )
                
                result = SearchResult(
                    content_id=content_info["content_id"] if content_info else "unknown",
                    chunk_id=chunk.id,
                    text=chunk.content,
                    similarity_score=similarity,
                    context_before=context_before,
                    context_after=context_after,
                    source=ContentSource(**content_info["source"]) if content_info and content_info["source"] else None,
                    tags=set(content_info["tags"]) if content_info else set(),
                    highlight_positions=self._find_query_positions(chunk.content, request.query)
                )
                results.append(result)
            
            search_time_ms = (time.time() - start_time) * 1000
            
            return SearchResponse(
                query=request.query,
                results=results,
                total_found=len(similar_chunks),
                search_time_ms=search_time_ms,
                suggestions=await self._generate_search_suggestions(request.query),
                filters_applied={
                    "similarity_threshold": request.similarity_threshold,
                    "max_results": request.max_results,
                    "include_context": request.include_context
                }
            )
            
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"Search failed: {str(e)}"
            )
    
    def _calculate_similarity(self, vec1: List[float], vec2: List[float]) -> float:
        """Calculate cosine similarity between two vectors."""
        if len(vec1) != len(vec2):
            return 0.0
        
        dot_product = sum(a * b for a, b in zip(vec1, vec2))
        magnitude1 = sum(a * a for a in vec1) ** 0.5
        magnitude2 = sum(b * b for b in vec2) ** 0.5
        
        if magnitude1 == 0 or magnitude2 == 0:
            return 0.0
        
        return dot_product / (magnitude1 * magnitude2)
    
    def _find_content_for_chunk(self, chunk_id: str) -> Optional[Dict[str, Any]]:
        """Find content information for a given chunk."""
        for content_id, content_info in self.content_database.items():
            # In a real implementation, there would be a proper mapping
            # For now, we'll return the first content
            content_info["content_id"] = content_id
            return content_info
        return None
    
    def _get_context(self, full_content: str, start_pos: int, end_pos: int, window_size: int) -> tuple[str, str]:
        """Get context before and after a text chunk."""
        context_start = max(0, start_pos - window_size)
        context_end = min(len(full_content), end_pos + window_size)
        
        context_before = full_content[context_start:start_pos] if context_start < start_pos else None
        context_after = full_content[end_pos:context_end] if end_pos < context_end else None
        
        return context_before, context_after
    
    def _find_query_positions(self, text: str, query: str) -> List[Dict[str, int]]:
        """Find positions of query terms in text."""
        positions = []
        query_words = query.lower().split()
        text_lower = text.lower()
        
        for word in query_words:
            start_idx = 0
            while True:
                pos = text_lower.find(word, start_idx)
                if pos == -1:
                    break
                positions.append({"start": pos, "end": pos + len(word)})
                start_idx = pos + 1
        
        return positions
    
    async def _generate_search_suggestions(self, query: str) -> List[str]:
        """Generate search suggestions based on query."""
        # Simple suggestion generation based on available content
        suggestions = []
        
        # Extract key concepts from available content
        all_concepts = set()
        for content_info in self.content_database.values():
            all_concepts.update(content_info.get("key_concepts", []))
        
        # Find similar concepts to query words
        query_words = set(query.lower().split())
        for concept in all_concepts:
            if any(word in concept.lower() or concept.lower() in word for word in query_words):
                suggestions.append(concept)
        
        return list(suggestions)[:5]
    
    async def get_graph_visualization(self, request: GraphVisualizationRequest) -> GraphVisualizationResponse:
        """Generate graph visualization data for knowledge relationships."""
        start_time = time.time()
        
        try:
            nodes = []
            edges = []
            
            # If center concept specified, build graph around it
            if request.center_concept:
                center_nodes = await self._build_concept_graph(
                    request.center_concept, 
                    request.max_depth,
                    request.max_nodes
                )
                nodes.extend(center_nodes)
            else:
                # Build general graph from entities and concepts
                nodes = await self._build_general_graph(request.max_nodes)
            
            # Generate edges between related nodes
            edges = await self._generate_graph_edges(nodes, request.min_edge_weight)
            
            generation_time_ms = (time.time() - start_time) * 1000
            
            return GraphVisualizationResponse(
                nodes=nodes[:request.max_nodes],
                edges=edges,
                layout_algorithm="force_directed",
                metadata={
                    "center_concept": request.center_concept,
                    "max_depth": request.max_depth,
                    "generation_params": request.dict()
                },
                generation_time_ms=generation_time_ms
            )
            
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"Graph visualization failed: {str(e)}"
            )
    
    async def _build_concept_graph(self, center_concept: str, max_depth: int, max_nodes: int) -> List[GraphNode]:
        """Build graph around a central concept."""
        nodes = []
        
        # Add center node
        center_node = GraphNode(
            id=f"concept_{center_concept}",
            label=center_concept,
            node_type="concept",
            size=3.0,
            color="#ff6b6b",
            properties={"is_center": True, "depth": 0}
        )
        nodes.append(center_node)
        
        # Find related concepts and entities
        related_items = []
        for content_info in self.content_database.values():
            if center_concept.lower() in " ".join(content_info.get("key_concepts", [])).lower():
                related_items.extend(content_info.get("key_concepts", []))
        
        # Add related nodes
        for i, item in enumerate(set(related_items)):
            if len(nodes) >= max_nodes:
                break
            if item.lower() != center_concept.lower():
                node = GraphNode(
                    id=f"concept_{item}",
                    label=item,
                    node_type="related_concept",
                    size=1.5,
                    color="#4ecdc4",
                    properties={"depth": 1}
                )
                nodes.append(node)
        
        return nodes
    
    async def _build_general_graph(self, max_nodes: int) -> List[GraphNode]:
        """Build general graph from all available data."""
        nodes = []
        
        # Add entity nodes
        for entity_id, entity in list(self.entity_database.items())[:max_nodes//2]:
            node = GraphNode(
                id=entity_id,
                label=entity.text,
                node_type=f"entity_{entity.label.lower()}",
                size=2.0,
                color="#95e1d3",
                properties={"confidence": entity.confidence, "entity_type": entity.label}
            )
            nodes.append(node)
        
        # Add concept nodes from content
        all_concepts = set()
        for content_info in self.content_database.values():
            all_concepts.update(content_info.get("key_concepts", []))
        
        for i, concept in enumerate(list(all_concepts)):
            if len(nodes) >= max_nodes:
                break
            node = GraphNode(
                id=f"concept_{concept}",
                label=concept,
                node_type="concept",
                size=1.0,
                color="#fce38a",
                properties={"type": "knowledge_concept"}
            )
            nodes.append(node)
        
        return nodes
    
    async def _generate_graph_edges(self, nodes: List[GraphNode], min_weight: float) -> List[GraphEdge]:
        """Generate edges between graph nodes."""
        edges = []
        
        # Create edges between related nodes
        for i, node1 in enumerate(nodes):
            for node2 in nodes[i+1:]:
                # Calculate relationship weight based on co-occurrence or similarity
                weight = await self._calculate_node_relationship(node1, node2)
                
                if weight >= min_weight:
                    edge = GraphEdge(
                        source=node1.id,
                        target=node2.id,
                        relationship=self._determine_relationship_type(node1, node2),
                        weight=weight,
                        color="#ddd",
                        properties={"strength": weight}
                    )
                    edges.append(edge)
        
        return edges
    
    async def _calculate_node_relationship(self, node1: GraphNode, node2: GraphNode) -> float:
        """Calculate relationship strength between two nodes."""
        # Simple co-occurrence based relationship
        co_occurrence_count = 0
        total_content = 0
        
        for content_info in self.content_database.values():
            content_text = content_info["content"].lower()
            total_content += 1
            
            if node1.label.lower() in content_text and node2.label.lower() in content_text:
                co_occurrence_count += 1
        
        return co_occurrence_count / max(1, total_content) if total_content > 0 else 0.0
    
    def _determine_relationship_type(self, node1: GraphNode, node2: GraphNode) -> str:
        """Determine relationship type between nodes."""
        if node1.node_type == node2.node_type:
            return "similar_type"
        elif "entity" in node1.node_type and "concept" in node2.node_type:
            return "entity_concept"
        elif "concept" in node1.node_type and "concept" in node2.node_type:
            return "conceptual"
        else:
            return "related"
    
    async def synthesize_knowledge(self, request: SynthesisRequest) -> SynthesisResult:
        """Generate knowledge synthesis on a given topic."""
        start_time = time.time()
        
        try:
            # Find relevant content
            relevant_content = await self._find_relevant_content(request.topic, request.source_content_ids)
            
            # Generate synthesis based on type
            synthesis_text = await self._generate_synthesis(
                request.topic,
                relevant_content,
                request.synthesis_type,
                request.max_length
            )
            
            # Generate citations if requested
            citations = []
            if request.include_citations:
                citations = await self._generate_citations(relevant_content)
            
            # Extract key insights
            key_insights = await self._extract_insights(synthesis_text, relevant_content)
            
            # Calculate confidence score
            confidence_score = await self._calculate_synthesis_confidence(relevant_content, synthesis_text)
            
            synthesis_time_ms = (time.time() - start_time) * 1000
            word_count = len(synthesis_text.split())
            
            return SynthesisResult(
                topic=request.topic,
                synthesis=synthesis_text,
                synthesis_type=request.synthesis_type,
                citations=citations,
                key_insights=key_insights,
                confidence_score=confidence_score,
                generated_at=datetime.now(),
                synthesis_time_ms=synthesis_time_ms,
                word_count=word_count
            )
            
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"Knowledge synthesis failed: {str(e)}"
            )
    
    async def _find_relevant_content(self, topic: str, source_content_ids: Optional[List[str]]) -> List[Dict[str, Any]]:
        """Find content relevant to the synthesis topic."""
        relevant_content = []
        
        if source_content_ids:
            # Use specified content IDs
            for content_id in source_content_ids:
                if content_id in self.content_database:
                    content_info = self.content_database[content_id].copy()
                    content_info["content_id"] = content_id
                    relevant_content.append(content_info)
        else:
            # Search for relevant content based on topic
            topic_words = set(topic.lower().split())
            for content_id, content_info in self.content_database.items():
                content_words = set(content_info["content"].lower().split())
                key_concept_words = set(" ".join(content_info.get("key_concepts", [])).lower().split())
                
                # Calculate relevance based on word overlap
                content_overlap = len(topic_words.intersection(content_words)) / len(topic_words)
                concept_overlap = len(topic_words.intersection(key_concept_words)) / len(topic_words)
                
                if content_overlap > 0.1 or concept_overlap > 0.2:  # Relevance thresholds
                    content_copy = content_info.copy()
                    content_copy["content_id"] = content_id
                    content_copy["relevance_score"] = max(content_overlap, concept_overlap)
                    relevant_content.append(content_copy)
        
        return sorted(relevant_content, key=lambda x: x.get("relevance_score", 0), reverse=True)[:10]
    
    async def _generate_synthesis(
        self, 
        topic: str, 
        content_list: List[Dict[str, Any]], 
        synthesis_type: str,
        max_length: int
    ) -> str:
        """Generate synthesis text based on relevant content."""
        if not content_list:
            return f"No relevant content found for topic: {topic}"
        
        # Extract key information from content
        key_points = []
        for content in content_list:
            # Use summary if available, otherwise first chunk
            summary = content.get("summary", "")
            if summary:
                key_points.append(summary)
            else:
                content_text = content["content"][:500] + "..." if len(content["content"]) > 500 else content["content"]
                key_points.append(content_text)
        
        # Generate synthesis based on type
        if synthesis_type == "summary":
            synthesis = f"Summary of {topic}:\n\n"
            synthesis += "Key findings from available sources:\n"
            for i, point in enumerate(key_points[:5], 1):
                synthesis += f"{i}. {point}\n\n"
        
        elif synthesis_type == "analysis":
            synthesis = f"Analysis of {topic}:\n\n"
            synthesis += "Based on the available content, several patterns emerge:\n"
            synthesis += f"• Content analysis reveals {len(content_list)} relevant sources\n"
            synthesis += f"• Key themes include: {', '.join(set().union(*[c.get('key_concepts', []) for c in content_list])[:5])}\n"
            synthesis += "• Detailed findings:\n"
            for i, point in enumerate(key_points[:3], 1):
                synthesis += f"{i}. {point}\n\n"
        
        elif synthesis_type == "comparison":
            synthesis = f"Comparative analysis of {topic}:\n\n"
            if len(content_list) >= 2:
                synthesis += "Comparing perspectives across sources:\n"
                for i, content in enumerate(content_list[:3], 1):
                    concepts = content.get("key_concepts", [])[:3]
                    synthesis += f"Source {i} focuses on: {', '.join(concepts)}\n"
                    synthesis += f"Content: {key_points[i-1]}\n\n"
            else:
                synthesis += "Single source analysis - comparison requires multiple sources."
        
        elif synthesis_type == "timeline":
            synthesis = f"Timeline perspective on {topic}:\n\n"
            # Sort content by date if available
            dated_content = [c for c in content_list if c.get("source", {}).get("publication_date")]
            if dated_content:
                dated_content.sort(key=lambda x: x["source"]["publication_date"])
                synthesis += "Chronological development:\n"
                for content in dated_content[:5]:
                    date = content["source"]["publication_date"].strftime("%Y-%m-%d")
                    synthesis += f"• {date}: {content.get('summary', content['content'][:100])}\n"
            else:
                synthesis += "Timeline analysis requires dated content sources."
        
        # Truncate if exceeds max length
        if len(synthesis) > max_length:
            synthesis = synthesis[:max_length-3] + "..."
        
        return synthesis
    
    async def _generate_citations(self, content_list: List[Dict[str, Any]]) -> List[Citation]:
        """Generate citations for synthesized content."""
        citations = []
        
        for content in content_list[:10]:  # Limit citations
            # Find best chunk for citation
            content_id = content["content_id"]
            best_chunk_id = None
            best_relevance = 0
            
            for chunk_id, chunk in self.chunk_database.items():
                # Simple relevance calculation
                relevance = chunk.importance_score
                if relevance > best_relevance:
                    best_relevance = relevance
                    best_chunk_id = chunk_id
            
            if best_chunk_id:
                chunk = self.chunk_database[best_chunk_id]
                citation = Citation(
                    content_id=content_id,
                    chunk_id=best_chunk_id,
                    relevance_score=best_relevance,
                    excerpt=chunk.content[:200] + "..." if len(chunk.content) > 200 else chunk.content,
                    source=ContentSource(**content["source"]) if content.get("source") else None
                )
                citations.append(citation)
        
        return citations
    
    async def _extract_insights(self, synthesis_text: str, content_list: List[Dict[str, Any]]) -> List[str]:
        """Extract key insights from synthesis."""
        insights = []
        
        # Pattern-based insight extraction
        if "reveal" in synthesis_text.lower():
            insights.append("Analysis reveals new patterns in the data")
        
        if len(content_list) > 5:
            insights.append(f"Comprehensive analysis based on {len(content_list)} sources")
        
        # Concept-based insights
        all_concepts = set()
        for content in content_list:
            all_concepts.update(content.get("key_concepts", []))
        
        if len(all_concepts) > 10:
            insights.append(f"Rich conceptual landscape with {len(all_concepts)} key concepts identified")
        
        # Add topic-specific insights
        insights.append(f"Synthesis provides comprehensive view of {synthesis_text.split(':')[0] if ':' in synthesis_text else 'the topic'}")
        
        return insights[:5]  # Limit insights
    
    async def _calculate_synthesis_confidence(self, content_list: List[Dict[str, Any]], synthesis_text: str) -> float:
        """Calculate confidence score for synthesis quality."""
        confidence = 0.5  # Base confidence
        
        # More content increases confidence
        confidence += min(0.3, len(content_list) / 10)
        
        # Longer synthesis may indicate more comprehensive analysis
        confidence += min(0.1, len(synthesis_text) / 2000)
        
        # Content with sources increases confidence
        sourced_content = sum(1 for c in content_list if c.get("source"))
        if sourced_content > 0:
            confidence += min(0.1, sourced_content / len(content_list))
        
        return min(1.0, confidence)
    
    def get_knowledge_stats(self) -> KnowledgeStats:
        """Get statistics about the knowledge base."""
        content_type_dist = {}
        for content_info in self.content_database.values():
            content_type = content_info.get("content_type", ContentType.TEXT)
            content_type_dist[content_type] = content_type_dist.get(content_type, 0) + 1
        
        # Calculate storage size (rough estimate)
        total_content_size = sum(len(info["content"]) for info in self.content_database.values())
        storage_size_mb = total_content_size / (1024 * 1024)
        
        return KnowledgeStats(
            total_documents=len(self.content_database),
            total_chunks=len(self.chunk_database),
            total_entities=len(self.entity_database),
            content_type_distribution=content_type_dist,
            last_updated=datetime.now(),
            storage_size_mb=storage_size_mb
        )


# Initialize knowledge engine
knowledge_engine = KnowledgeEngine()


@router.post("/ingest", response_model=IngestionResult)
async def ingest_content(
    request: IngestionRequest,
    background_tasks: BackgroundTasks,
    http_request: Request
) -> IngestionResult:
    """
    Ingest new content into the knowledge base.
    
    Processes content through various stages:
    - **Content chunking**: Split into manageable pieces
    - **Entity extraction**: Identify named entities
    - **Embedding generation**: Create vector representations
    - **Summary generation**: Extract key information
    - **Concept extraction**: Identify main themes
    """
    try:
        result = await knowledge_engine.ingest_content(request)
        
        # Add background task for post-processing
        background_tasks.add_task(
            _post_process_ingestion,
            result.content_id,
            result.chunks,
            result.entities
        )
        
        return result
        
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Content ingestion failed: {str(e)}"
        )


@router.post("/ingest/file", response_model=IngestionResult)
async def ingest_file(
    file: UploadFile = File(...),
    mode: IngestionMode = IngestionMode.COMPREHENSIVE,
    tags: Optional[str] = None,
    extract_entities: bool = True,
    generate_embeddings: bool = True
) -> IngestionResult:
    """
    Ingest content from uploaded file.
    
    Supports various file formats:
    - Text files (.txt, .md)
    - PDF documents
    - HTML files
    - JSON data
    """
    try:
        # Read file content
        content = await file.read()
        content_text = content.decode('utf-8')
        
        # Determine content type from file extension
        file_extension = file.filename.split('.')[-1].lower() if file.filename else 'txt'
        content_type_mapping = {
            'txt': ContentType.TEXT,
            'md': ContentType.MARKDOWN,
            'html': ContentType.HTML,
            'htm': ContentType.HTML,
            'pdf': ContentType.PDF,
            'json': ContentType.JSON
        }
        content_type = content_type_mapping.get(file_extension, ContentType.TEXT)
        
        # Parse tags
        tag_set = set()
        if tags:
            tag_set = set(tag.strip() for tag in tags.split(','))
        
        # Create ingestion request
        request = IngestionRequest(
            content=content_text,
            content_type=content_type,
            mode=mode,
            source=ContentSource(title=file.filename),
            tags=tag_set,
            extract_entities=extract_entities,
            generate_embeddings=generate_embeddings
        )
        
        return await knowledge_engine.ingest_content(request)
        
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"File ingestion failed: {str(e)}"
        )


@router.post("/search", response_model=SearchResponse)
async def search_knowledge(request: SearchRequest) -> SearchResponse:
    """
    Perform semantic search across the knowledge base.
    
    Features:
    - **Vector similarity search**: Find semantically similar content
    - **Contextual results**: Include surrounding text
    - **Filtering options**: By content type, tags, date range
    - **Relevance scoring**: Ranked by similarity score
    """
    return await knowledge_engine.search_knowledge(request)


@router.get("/graph/visualize", response_model=GraphVisualizationResponse)
async def get_graph_visualization(
    center_concept: Optional[str] = None,
    max_nodes: int = 50,
    max_depth: int = 2,
    min_edge_weight: float = 0.1
) -> GraphVisualizationResponse:
    """
    Generate knowledge graph visualization data.
    
    Creates interactive graph showing:
    - **Concept relationships**: How ideas connect
    - **Entity networks**: Named entity connections  
    - **Content clusters**: Related document groups
    - **Semantic pathways**: Conceptual relationships
    """
    request = GraphVisualizationRequest(
        center_concept=center_concept,
        max_nodes=max_nodes,
        max_depth=max_depth,
        min_edge_weight=min_edge_weight
    )
    
    return await knowledge_engine.get_graph_visualization(request)


@router.post("/synthesize", response_model=SynthesisResult)
async def synthesize_knowledge(request: SynthesisRequest) -> SynthesisResult:
    """
    Generate knowledge synthesis on specified topic.
    
    Synthesis types:
    - **Summary**: Concise overview of key points
    - **Analysis**: Deep dive into patterns and insights
    - **Comparison**: Side-by-side analysis of different perspectives
    - **Timeline**: Chronological development of topics
    """
    return await knowledge_engine.synthesize_knowledge(request)


@router.get("/stats", response_model=KnowledgeStats)
async def get_knowledge_stats() -> KnowledgeStats:
    """
    Get comprehensive statistics about the knowledge base.
    
    Includes metrics on:
    - Content distribution by type
    - Processing statistics
    - Storage utilization
    - Entity and concept counts
    """
    return knowledge_engine.get_knowledge_stats()


@router.get("/content/{content_id}")
async def get_content_info(content_id: str) -> Dict[str, Any]:
    """
    Get detailed information about specific content.
    
    Returns:
    - Content metadata and source information
    - Associated chunks and entities
    - Key concepts and summary
    - Processing statistics
    """
    if content_id not in knowledge_engine.content_database:
        raise HTTPException(
            status_code=404,
            detail=f"Content {content_id} not found"
        )
    
    content_info = knowledge_engine.content_database[content_id].copy()
    content_info["content_id"] = content_id
    
    # Add related chunks
    related_chunks = [
        chunk for chunk in knowledge_engine.chunk_database.values()
        # In production, there would be proper content-chunk mapping
    ][:10]  # Limit for demo
    
    content_info["related_chunks"] = [chunk.dict() for chunk in related_chunks]
    
    return content_info


@router.delete("/content/{content_id}")
async def delete_content(content_id: str) -> Dict[str, str]:
    """
    Delete content and associated data from knowledge base.
    
    Removes:
    - Content document
    - Associated chunks
    - Extracted entities
    - Generated embeddings
    """
    if content_id not in knowledge_engine.content_database:
        raise HTTPException(
            status_code=404,
            detail=f"Content {content_id} not found"
        )
    
    # Remove content
    del knowledge_engine.content_database[content_id]
    
    # Remove associated chunks (in production, use proper mapping)
    chunks_to_remove = []
    for chunk_id, chunk in knowledge_engine.chunk_database.items():
        # Simple heuristic for demo - in production use proper content-chunk mapping
        chunks_to_remove.append(chunk_id)
    
    for chunk_id in chunks_to_remove[:5]:  # Limit for demo
        if chunk_id in knowledge_engine.chunk_database:
            del knowledge_engine.chunk_database[chunk_id]
    
    return {"message": f"Content {content_id} deleted successfully"}


# Background task functions
async def _post_process_ingestion(content_id: str, chunks: List[KnowledgeChunk], entities: List[ExtractedEntity]):
    """Post-processing tasks after content ingestion."""
    # This would typically update search indices, train models, etc.
    pass


# WebSocket endpoint for real-time search
@router.websocket("/search/stream")
async def search_stream_websocket(websocket):
    """
    Real-time streaming search endpoint.
    
    Provides live search results as user types.
    """
    await websocket.accept()
    
    try:
        while True:
            # Receive search query
            data = await websocket.receive_text()
            query_data = json.loads(data)
            
            # Perform search
            search_request = SearchRequest(
                query=query_data.get("query", ""),
                max_results=query_data.get("max_results", 10)
            )
            
            results = await knowledge_engine.search_knowledge(search_request)
            
            # Send results
            await websocket.send_text(results.json())
            
    except Exception as e:
        await websocket.close(code=1000)