"""
Fuzzy Search Service for Synapse - SYNAP-122 (Task 6)

Integrates with 15-layer neural processing pipeline:
- Layer 4: PostgreSQL document storage
- Layer 5: Qdrant semantic vectors
- Layers 11-13: Neo4j knowledge graph with 11 relationship types

Implements 4 decay mechanisms from Second Brain 2.0 TopicModeler:
1. Temporal decay (time-based weakening)
2. Usage-based strengthening (Hebbian learning)
3. Semantic decay (relevance-based)
4. Confidence decay (uncertainty-based)

Performance target: <200ms API response
Frontend compatibility: Fuse.js (0.0-1.0 score range)
"""

import logging
import time
from typing import List, Dict, Any, Optional, Tuple
from datetime import datetime, timedelta
from dataclasses import dataclass
import numpy as np

from sqlalchemy import text
from neo4j import AsyncSession as Neo4jSession
from sentence_transformers import SentenceTransformer
from qdrant_client.models import PointStruct, ScoredPoint

from src.cortex.core.database import (
    get_db_session,
    get_qdrant_client,
    get_neo4j_driver,
    get_redis_client,
)
from src.cortex.core.config import EMBEDDING_DIMENSION

logger = logging.getLogger(__name__)


class EmbeddingService:
    """
    Singleton embedding service using SentenceTransformer.

    Model: all-MiniLM-L6-v2
    Dimensions: 384
    Performance: ~5-10ms for single query encoding
    """

    _instance = None
    _model = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    def __init__(self):
        if self._model is None:
            try:
                logger.info("Loading SentenceTransformer model: all-MiniLM-L6-v2")
                self._model = SentenceTransformer('all-MiniLM-L6-v2')
                logger.info("SentenceTransformer model loaded successfully")
            except Exception as e:
                logger.error(f"Failed to load SentenceTransformer model: {e}")
                self._model = None

    def encode(self, text: str) -> Optional[List[float]]:
        """
        Generate embedding vector for input text.

        Args:
            text: Input text to encode

        Returns:
            384-dimensional embedding vector or None if model unavailable
        """
        if self._model is None:
            logger.warning("Embedding model not available")
            return None

        try:
            # SentenceTransformer.encode returns numpy array
            embedding = self._model.encode(text, convert_to_tensor=False)
            # Convert to list for JSON serialization and Qdrant compatibility
            return embedding.tolist()
        except Exception as e:
            logger.error(f"Embedding generation failed: {e}")
            return None

    def is_available(self) -> bool:
        """Check if embedding model is loaded and available."""
        return self._model is not None


@dataclass
class SearchResult:
    """Enhanced search result with neural pipeline metadata"""
    document_id: str
    chunk_id: Optional[str] = None
    title: str = ""
    content: str = ""

    # Multi-layer scores
    text_score: float = 0.0  # PostgreSQL full-text
    semantic_score: float = 0.0  # Qdrant vector similarity
    graph_score: float = 0.0  # Neo4j relationship relevance

    # Decay-adjusted relevance (0.0-1.0 for Fuse.js compatibility)
    relevance_score: float = 0.0

    # Metadata
    source_type: str = "unknown"
    created_at: Optional[datetime] = None
    last_accessed: Optional[datetime] = None
    access_count: int = 0

    # Neural pathway data
    pathway_strength: float = 0.0
    concept_relationships: List[Dict[str, Any]] = None

    def __post_init__(self):
        if self.concept_relationships is None:
            self.concept_relationships = []


class DecayScorer:
    """
    Implements 4 biological-inspired decay mechanisms for relevance scoring.
    Based on Second Brain 2.0 TopicModeler with BERTopic.

    Epic: SYNAP-122
    """

    def __init__(self, config: Dict[str, Any] = None):
        self.config = config or {}

        # Decay mechanism weights (sum to 1.0)
        self.temporal_weight = self.config.get('temporal_weight', 0.3)
        self.usage_weight = self.config.get('usage_weight', 0.3)
        self.semantic_weight = self.config.get('semantic_weight', 0.25)
        self.confidence_weight = self.config.get('confidence_weight', 0.15)

        # Biological realism factors
        self.hebbian_factor = self.config.get('hebbian_factor', 0.15)
        self.min_relevance = self.config.get('min_relevance', 0.05)
        self.decay_rate_base = self.config.get('decay_rate_base', 0.008)  # From pathway_manager.py

    def calculate_temporal_decay(self, last_accessed: Optional[datetime], created_at: datetime) -> float:
        """
        Mechanism 1: Temporal Decay
        Time-based weakening using biological forgetting curve.
        Recent items scored higher.
        """
        if not last_accessed:
            last_accessed = created_at

        days_since_access = (datetime.utcnow() - last_accessed).days

        # Exponential decay curve (biological forgetting)
        # Score decreases by ~50% every 30 days
        decay = np.exp(-self.decay_rate_base * days_since_access)

        return float(decay)

    def calculate_usage_strengthening(self, access_count: int, pathway_strength: float) -> float:
        """
        Mechanism 2: Usage-Based Strengthening (Hebbian Learning)
        "Neurons that fire together, wire together"
        Frequently accessed items resist decay.
        """
        if access_count == 0:
            return 0.0

        # Logarithmic scaling for diminishing returns
        usage_factor = np.log1p(access_count) / 10.0  # Normalize to ~0-1

        # Combine with pathway strength from neural processor
        hebbian_boost = self.hebbian_factor * usage_factor * pathway_strength

        return float(min(1.0, hebbian_boost))

    def calculate_semantic_decay(self, semantic_score: float, graph_score: float) -> float:
        """
        Mechanism 3: Semantic Decay
        Relevance-based weakening.
        Items semantically distant from query decay faster.
        """
        # Combine vector similarity (Qdrant) with graph relationships (Neo4j)
        semantic_relevance = (semantic_score + graph_score) / 2.0

        # Irrelevant items decay faster
        irrelevance_factor = 1.0 - semantic_relevance
        decay = 1.0 - (0.4 * irrelevance_factor)  # Max 40% decay

        return float(max(0.0, decay))

    def calculate_confidence_decay(self, text_score: float, semantic_score: float) -> float:
        """
        Mechanism 4: Confidence Decay
        Uncertainty-based weakening.
        Low-confidence matches decay faster.
        """
        # Confidence = agreement between text and semantic search
        if semantic_score == 0.0:
            confidence = text_score  # Only have text score
        else:
            confidence = 1.0 - abs(text_score - semantic_score)

        # Low confidence = more decay
        uncertainty_factor = 1.0 - confidence
        decay = 1.0 - (0.3 * uncertainty_factor)  # Max 30% decay

        return float(max(0.0, decay))

    def calculate_relevance_score(self, result: SearchResult) -> float:
        """
        Calculate final relevance score using all 4 decay mechanisms.
        Returns score in 0.0-1.0 range for Fuse.js compatibility.

        Args:
            result: SearchResult with multi-layer scores and metadata

        Returns:
            Final relevance score (0.0-1.0)
        """
        # 1. Temporal decay
        temporal_score = self.calculate_temporal_decay(
            result.last_accessed,
            result.created_at or datetime.utcnow()
        )

        # 2. Usage-based strengthening
        usage_score = self.calculate_usage_strengthening(
            result.access_count,
            result.pathway_strength
        )

        # 3. Semantic decay
        semantic_score = self.calculate_semantic_decay(
            result.semantic_score,
            result.graph_score
        )

        # 4. Confidence decay
        confidence_score = self.calculate_confidence_decay(
            result.text_score,
            result.semantic_score
        )

        # Combine all mechanisms with configurable weights
        base_score = (result.text_score + result.semantic_score + result.graph_score) / 3.0

        decay_adjusted = (
            (temporal_score * self.temporal_weight) +
            (semantic_score * self.semantic_weight) +
            (confidence_score * self.confidence_weight)
        ) + (usage_score * self.usage_weight)  # Add usage boost

        # Final score with biological minimum
        final_score = base_score * decay_adjusted
        final_score = max(self.min_relevance, min(1.0, final_score))

        logger.debug(
            f"Relevance calculation: base={base_score:.3f}, "
            f"temporal={temporal_score:.3f}, usage={usage_score:.3f}, "
            f"semantic={semantic_score:.3f}, confidence={confidence_score:.3f}, "
            f"final={final_score:.3f}"
        )

        return final_score


class FuzzySearchService:
    """
    Enhanced search service with neural processing pipeline integration.

    Epic: SYNAP-122
    Performance target: <200ms

    Integration layers:
    - Layer 4: PostgreSQL (document storage)
    - Layer 5: Qdrant (semantic vectors)
    - Layers 11-13: Neo4j (knowledge graph)
    """

    def __init__(self, config: Dict[str, Any] = None):
        self.config = config or {}
        self.decay_scorer = DecayScorer(self.config.get('decay_config', {}))

        # Initialize embedding service for semantic search
        self.embedding_service = EmbeddingService()

        # Performance optimization settings
        self.enable_cache = self.config.get('enable_cache', True)
        self.cache_ttl = self.config.get('cache_ttl', 300)  # 5 minutes
        self.parallel_queries = self.config.get('parallel_queries', True)
        self.max_results_per_layer = self.config.get('max_results_per_layer', 50)

        # Layer weights for hybrid search
        self.layer_weights = {
            'text': self.config.get('text_weight', 0.4),
            'semantic': self.config.get('semantic_weight', 0.35),
            'graph': self.config.get('graph_weight', 0.25)
        }

    async def search_layer_4_postgresql(
        self,
        query: str,
        limit: int = 50
    ) -> List[SearchResult]:
        """
        Layer 4: PostgreSQL Document Storage
        Full-text search with ts_rank relevance.

        Target: <80ms
        """
        start_time = time.time()

        try:
            search_query = text("""
                SELECT
                    d.id as document_id,
                    c.id as chunk_id,
                    d.title,
                    COALESCE(c.content, d.title) as content,
                    ts_rank(
                        to_tsvector('english', COALESCE(c.content, d.title)),
                        plainto_tsquery('english', :query)
                    ) as text_score,
                    d.source_type,
                    d.created_at,
                    d.last_accessed,
                    COALESCE(d.access_count, 0) as access_count
                FROM documents d
                LEFT JOIN chunks c ON c.document_id = d.id
                WHERE
                    d.deleted_at IS NULL
                    AND (
                        to_tsvector('english', d.title) @@ plainto_tsquery('english', :query)
                        OR to_tsvector('english', c.content) @@ plainto_tsquery('english', :query)
                    )
                ORDER BY text_score DESC
                LIMIT :limit
            """)

            async with get_db_session() as session:
                result = await session.execute(search_query, {"query": query, "limit": limit})
                rows = result.fetchall()

            results = []
            for row in rows:
                results.append(SearchResult(
                    document_id=str(row.document_id),
                    chunk_id=str(row.chunk_id) if row.chunk_id else None,
                    title=row.title or "",
                    content=row.content or "",
                    text_score=float(row.text_score),
                    source_type=row.source_type or "unknown",
                    created_at=row.created_at,
                    last_accessed=row.last_accessed,
                    access_count=row.access_count
                ))

            elapsed_ms = (time.time() - start_time) * 1000
            logger.info(f"Layer 4 (PostgreSQL): {len(results)} results in {elapsed_ms:.2f}ms")

            return results

        except Exception as e:
            logger.error(f"Layer 4 search failed: {e}")
            return []

    async def search_layer_5_qdrant(
        self,
        query: str,
        limit: int = 50
    ) -> List[SearchResult]:
        """
        Layer 5: Qdrant Semantic Vectors
        Vector similarity search for semantic matching.

        Target: <60ms
        """
        start_time = time.time()

        try:
            # Check if embedding service is available
            if not self.embedding_service.is_available():
                logger.warning("Layer 5 (Qdrant): Embedding service not available")
                return []

            # Get Qdrant client
            qdrant = await get_qdrant_client()
            if not qdrant:
                logger.warning("Layer 5 (Qdrant): Client not available")
                return []

            # Generate query embedding
            embedding_start = time.time()
            query_vector = self.embedding_service.encode(query)
            if query_vector is None:
                logger.error("Layer 5 (Qdrant): Failed to generate query embedding")
                return []

            embedding_ms = (time.time() - embedding_start) * 1000
            logger.debug(f"Query embedding generated in {embedding_ms:.2f}ms")

            # Perform vector similarity search across relevant collections
            # Search in both 'chunks' and 'documents' collections
            search_tasks = []
            collections_to_search = ['chunks', 'documents']

            results = []
            for collection_name in collections_to_search:
                try:
                    # Check if collection exists
                    collection_exists = await self._check_collection_exists(qdrant, collection_name)
                    if not collection_exists:
                        logger.debug(f"Collection '{collection_name}' not found, skipping")
                        continue

                    # Perform vector search
                    search_result = await qdrant.search(
                        collection_name=collection_name,
                        query_vector=query_vector,
                        limit=limit,
                        with_payload=True,
                        score_threshold=0.3  # Minimum similarity threshold
                    )

                    # Convert Qdrant results to SearchResult objects
                    for scored_point in search_result:
                        search_result_obj = await self._convert_qdrant_result(
                            scored_point=scored_point,
                            collection_name=collection_name
                        )
                        if search_result_obj:
                            results.append(search_result_obj)

                except Exception as e:
                    logger.error(f"Error searching collection '{collection_name}': {e}")
                    continue

            # Sort by semantic score (descending)
            results.sort(key=lambda x: x.semantic_score, reverse=True)

            # Limit total results
            results = results[:limit]

            elapsed_ms = (time.time() - start_time) * 1000
            logger.info(
                f"Layer 5 (Qdrant): {len(results)} results in {elapsed_ms:.2f}ms "
                f"(embedding: {embedding_ms:.2f}ms, search: {elapsed_ms - embedding_ms:.2f}ms)"
            )

            # Performance warning if target exceeded
            if elapsed_ms > 60:
                logger.warning(
                    f"Layer 5 performance target exceeded: {elapsed_ms:.2f}ms > 60ms target"
                )

            return results

        except Exception as e:
            elapsed_ms = (time.time() - start_time) * 1000
            logger.error(f"Layer 5 search failed after {elapsed_ms:.2f}ms: {e}", exc_info=True)
            return []

    async def _check_collection_exists(self, qdrant, collection_name: str) -> bool:
        """Check if a Qdrant collection exists."""
        try:
            collections = await qdrant.get_collections()
            return any(col.name == collection_name for col in collections.collections)
        except Exception as e:
            logger.error(f"Error checking collection existence: {e}")
            return False

    async def _convert_qdrant_result(
        self,
        scored_point: ScoredPoint,
        collection_name: str
    ) -> Optional[SearchResult]:
        """
        Convert Qdrant ScoredPoint to SearchResult object.

        Args:
            scored_point: Qdrant search result point
            collection_name: Name of the collection (chunks/documents)

        Returns:
            SearchResult object or None if conversion fails
        """
        try:
            payload = scored_point.payload or {}

            # Extract core fields
            document_id = payload.get('document_id') or str(scored_point.id)
            chunk_id = payload.get('chunk_id') if collection_name == 'chunks' else None

            # Get content
            title = payload.get('title', '')
            content = payload.get('content', '')

            # Extract metadata
            source_type = payload.get('source_type', 'unknown')
            created_at_str = payload.get('created_at')
            created_at = None
            if created_at_str:
                try:
                    created_at = datetime.fromisoformat(created_at_str) if isinstance(created_at_str, str) else created_at_str
                except (ValueError, TypeError):
                    pass

            # Create SearchResult with semantic score
            return SearchResult(
                document_id=document_id,
                chunk_id=chunk_id,
                title=title,
                content=content,
                text_score=0.0,  # No text matching in vector search
                semantic_score=float(scored_point.score),  # Qdrant similarity score
                graph_score=0.0,  # No graph data in vector search
                relevance_score=float(scored_point.score),  # Use semantic score as initial relevance
                source_type=source_type,
                created_at=created_at,
                last_accessed=None,
                access_count=0,
                pathway_strength=0.0,
                concept_relationships=[]
            )

        except Exception as e:
            logger.error(f"Error converting Qdrant result: {e}")
            return None

    async def search_layers_11_13_neo4j(
        self,
        query: str,
        limit: int = 50
    ) -> List[SearchResult]:
        """
        Layers 11-13: Neo4j Knowledge Graph
        Contextual search using 11 relationship types and pathway strengths.

        Relationship types (from pathway_manager.py):
        - kind_of, part_of (hierarchical)
        - precedes, depends_on (sequential/dependency)
        - supports, contradicts (evidential)
        - analog_to, exemplifies (analogical)
        - implemented_by, maps_to (implementation)
        - co_occurs_with (statistical)

        Target: <60ms
        """
        start_time = time.time()

        try:
            # Extract keywords from query for concept matching
            keywords = query.lower().split()

            driver = await get_neo4j_driver()
            if not driver:
                logger.warning("Neo4j driver not available")
                return []

            async with driver.session() as session:
                # Search for concepts matching query keywords
                # Then traverse relationships to find connected documents
                cypher_query = """
                    MATCH (c:Concept)
                    WHERE toLower(c.name) CONTAINS $keyword
                       OR ANY(kw IN $keywords WHERE toLower(c.name) CONTAINS kw)

                    OPTIONAL MATCH (c)-[r]->(related:Document)

                    RETURN
                        related.id as document_id,
                        related.title as title,
                        c.name as concept_name,
                        type(r) as relationship_type,
                        r.strength as pathway_strength,
                        count(r) as relationship_count
                    ORDER BY pathway_strength DESC, relationship_count DESC
                    LIMIT $limit
                """

                result = await session.run(
                    cypher_query,
                    keyword=keywords[0] if keywords else "",
                    keywords=keywords,
                    limit=limit
                )

                records = []
                async for record in result:
                    records.append(record)

            results = []
            for record in records:
                if not record["document_id"]:
                    continue

                # Calculate graph score based on pathway strength and relationship count
                pathway_strength = record["pathway_strength"] or 0.5
                relationship_count = record["relationship_count"] or 1

                # More relationships + higher strength = higher score
                graph_score = min(1.0, (pathway_strength + np.log1p(relationship_count) / 5.0) / 2.0)

                results.append(SearchResult(
                    document_id=str(record["document_id"]),
                    title=record["title"] or record["concept_name"] or "",
                    content=f"Related to concept: {record['concept_name']}",
                    graph_score=graph_score,
                    pathway_strength=pathway_strength,
                    concept_relationships=[{
                        "concept": record["concept_name"],
                        "relationship": record["relationship_type"],
                        "strength": pathway_strength
                    }]
                ))

            elapsed_ms = (time.time() - start_time) * 1000
            logger.info(f"Layers 11-13 (Neo4j): {len(results)} results in {elapsed_ms:.2f}ms")

            return results

        except Exception as e:
            logger.error(f"Layers 11-13 search failed: {e}")
            return []

    async def hybrid_search(
        self,
        query: str,
        limit: int = 20,
        min_relevance: float = 0.1
    ) -> Tuple[List[SearchResult], Dict[str, Any]]:
        """
        Multi-layer hybrid search with decay-adjusted ranking.

        Performance target: <200ms total

        Args:
            query: Search query text
            limit: Maximum results to return
            min_relevance: Minimum relevance score threshold

        Returns:
            Tuple of (results, metadata)
        """
        start_time = time.time()

        # Check cache
        if self.enable_cache:
            cache_key = f"fuzzy_search:{query}:{limit}:{min_relevance}"
            redis = await get_redis_client()

            try:
                cached = await redis.get(cache_key)
                if cached:
                    import json
                    cached_data = json.loads(cached)
                    await redis.close()

                    elapsed_ms = (time.time() - start_time) * 1000
                    logger.info(f"Cache hit for query '{query}' ({elapsed_ms:.2f}ms)")

                    return cached_data['results'], {
                        **cached_data['metadata'],
                        'search_time_ms': elapsed_ms,
                        'cache_hit': True
                    }
            except Exception as e:
                logger.warning(f"Cache retrieval failed: {e}")
            finally:
                await redis.close()

        # Execute parallel search across all 3 layers
        if self.parallel_queries:
            import asyncio

            layer_4_task = asyncio.create_task(
                self.search_layer_4_postgresql(query, self.max_results_per_layer)
            )
            layer_5_task = asyncio.create_task(
                self.search_layer_5_qdrant(query, self.max_results_per_layer)
            )
            layers_11_13_task = asyncio.create_task(
                self.search_layers_11_13_neo4j(query, self.max_results_per_layer)
            )

            layer_4_results, layer_5_results, layers_11_13_results = await asyncio.gather(
                layer_4_task, layer_5_task, layers_11_13_task
            )
        else:
            layer_4_results = await self.search_layer_4_postgresql(query, self.max_results_per_layer)
            layer_5_results = await self.search_layer_5_qdrant(query, self.max_results_per_layer)
            layers_11_13_results = await self.search_layers_11_13_neo4j(query, self.max_results_per_layer)

        # Merge results by document_id
        merged_results = {}

        for result in layer_4_results:
            doc_id = result.document_id
            merged_results[doc_id] = result

        for result in layer_5_results:
            doc_id = result.document_id
            if doc_id in merged_results:
                merged_results[doc_id].semantic_score = result.semantic_score
            else:
                merged_results[doc_id] = result

        for result in layers_11_13_results:
            doc_id = result.document_id
            if doc_id in merged_results:
                merged_results[doc_id].graph_score = result.graph_score
                merged_results[doc_id].pathway_strength = result.pathway_strength
                merged_results[doc_id].concept_relationships = result.concept_relationships
            else:
                merged_results[doc_id] = result

        # Calculate decay-adjusted relevance scores
        for result in merged_results.values():
            result.relevance_score = self.decay_scorer.calculate_relevance_score(result)

        # Filter by minimum relevance and sort by score
        final_results = [
            r for r in merged_results.values()
            if r.relevance_score >= min_relevance
        ]
        final_results.sort(key=lambda r: r.relevance_score, reverse=True)

        # Limit results
        final_results = final_results[:limit]

        elapsed_ms = (time.time() - start_time) * 1000

        metadata = {
            'query': query,
            'total_found': len(final_results),
            'layer_4_count': len(layer_4_results),
            'layer_5_count': len(layer_5_results),
            'layers_11_13_count': len(layers_11_13_results),
            'search_time_ms': elapsed_ms,
            'cache_hit': False,
            'performance_target_met': elapsed_ms < 200.0
        }

        # Cache results
        if self.enable_cache and elapsed_ms < 200.0:  # Only cache fast queries
            cache_key = f"fuzzy_search:{query}:{limit}:{min_relevance}"
            redis = await get_redis_client()

            try:
                import json
                cache_data = {
                    'results': [self._result_to_dict(r) for r in final_results],
                    'metadata': metadata
                }
                await redis.setex(cache_key, self.cache_ttl, json.dumps(cache_data))
            except Exception as e:
                logger.warning(f"Cache storage failed: {e}")
            finally:
                await redis.close()

        logger.info(
            f"Hybrid search completed: {len(final_results)} results in {elapsed_ms:.2f}ms "
            f"(target: <200ms, met: {metadata['performance_target_met']})"
        )

        return final_results, metadata

    def _result_to_dict(self, result: SearchResult) -> Dict[str, Any]:
        """Convert SearchResult to dictionary for caching/serialization"""
        return {
            'document_id': result.document_id,
            'chunk_id': result.chunk_id,
            'title': result.title,
            'content': result.content,
            'text_score': result.text_score,
            'semantic_score': result.semantic_score,
            'graph_score': result.graph_score,
            'relevance_score': result.relevance_score,
            'source_type': result.source_type,
            'created_at': result.created_at.isoformat() if result.created_at else None,
            'last_accessed': result.last_accessed.isoformat() if result.last_accessed else None,
            'access_count': result.access_count,
            'pathway_strength': result.pathway_strength,
            'concept_relationships': result.concept_relationships
        }
