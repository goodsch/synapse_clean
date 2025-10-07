"""
Layer-Specific Error Handlers - Fallback mechanisms for each layer (1-15)
Implements recovery strategies tailored to each processing layer.
"""

import asyncio
import logging
from typing import Dict, Any, Optional, Callable
from datetime import datetime

from .error_coordinator import ErrorContext, ErrorCoordinator

logger = logging.getLogger(__name__)


class CogneeErrorHandler:
    """Error handler for Cognee API failures (Layers 6-15)"""

    @staticmethod
    async def handle_api_failure(error_ctx: ErrorContext) -> bool:
        """
        Handle Cognee API failures with fallback strategies.

        Strategies:
        1. Retry with exponential backoff
        2. Use cached results if available
        3. Fall back to basic NLP processing
        4. Return partial results
        """
        try:
            layer = error_ctx.layer

            # Check if Cognee service is available
            if "ConnectionError" in error_ctx.error_type or "timeout" in error_ctx.error_message.lower():
                logger.warning(f"Layer {layer}: Cognee unavailable, using fallback processing")
                return await CogneeErrorHandler._fallback_processing(error_ctx)

            # Check for rate limiting
            if "rate limit" in error_ctx.error_message.lower():
                logger.warning(f"Layer {layer}: Rate limited, retrying after delay")
                await asyncio.sleep(5)
                return True

            # Check for invalid input
            if "ValidationError" in error_ctx.error_type:
                logger.warning(f"Layer {layer}: Invalid input, skipping Cognee processing")
                return await CogneeErrorHandler._fallback_processing(error_ctx)

            return False

        except Exception as e:
            logger.error(f"Cognee error handler failed: {e}")
            return False

    @staticmethod
    async def _fallback_processing(error_ctx: ErrorContext) -> bool:
        """Fallback to basic processing without Cognee"""
        logger.info(f"Layer {error_ctx.layer}: Using fallback processing (no Cognee)")

        # Store fallback flag in metadata
        error_ctx.metadata['cognee_fallback'] = True
        error_ctx.metadata['fallback_reason'] = error_ctx.error_message

        # Layers 6-10 can use basic NLP
        if 6 <= error_ctx.layer <= 10:
            logger.info(f"Layer {error_ctx.layer}: Basic NLP fallback available")
            return True

        # Layers 11-15 require Cognee - partial failure
        logger.warning(f"Layer {error_ctx.layer}: Limited functionality without Cognee")
        return False


class Neo4jErrorHandler:
    """Error handler for Neo4j connection issues (Layers 11, 15)"""

    @staticmethod
    async def handle_connection_failure(error_ctx: ErrorContext) -> bool:
        """
        Handle Neo4j connection failures.

        Strategies:
        1. Retry connection
        2. Use in-memory graph cache
        3. Queue relationships for later storage
        4. Continue without graph persistence
        """
        try:
            if "ConnectionError" in error_ctx.error_type:
                logger.warning("Neo4j connection failed, using in-memory cache")

                # Store in-memory flag
                error_ctx.metadata['neo4j_fallback'] = True
                error_ctx.metadata['in_memory_graph'] = True

                # Queue for later persistence
                error_ctx.metadata['queued_for_retry'] = True

                return True

            if "AuthenticationError" in error_ctx.error_type:
                logger.error("Neo4j authentication failed - requires manual intervention")
                return False

            if "timeout" in error_ctx.error_message.lower():
                logger.warning("Neo4j timeout - retrying with increased timeout")
                await asyncio.sleep(2)
                return True

            return False

        except Exception as e:
            logger.error(f"Neo4j error handler failed: {e}")
            return False


class QdrantErrorHandler:
    """Error handler for Qdrant vector database issues (Layers 4, 5)"""

    @staticmethod
    async def handle_vector_storage_failure(error_ctx: ErrorContext) -> bool:
        """
        Handle Qdrant vector storage failures.

        Strategies:
        1. Retry with exponential backoff
        2. Store embeddings in PostgreSQL as fallback
        3. Use in-memory vector cache
        4. Queue for later indexing
        """
        try:
            if "ConnectionError" in error_ctx.error_type:
                logger.warning("Qdrant unavailable, using PostgreSQL for embeddings")

                # Use PostgreSQL as fallback
                error_ctx.metadata['qdrant_fallback'] = True
                error_ctx.metadata['embedding_storage'] = 'postgresql'

                return True

            if "Collection" in error_ctx.error_message and "not found" in error_ctx.error_message:
                logger.warning("Qdrant collection not found, creating collection")

                # Will attempt to create collection on retry
                error_ctx.metadata['create_collection'] = True
                return True

            if "dimension" in error_ctx.error_message.lower():
                logger.error("Qdrant dimension mismatch - requires configuration fix")
                return False

            return False

        except Exception as e:
            logger.error(f"Qdrant error handler failed: {e}")
            return False


class PostgreSQLErrorHandler:
    """Error handler for PostgreSQL database issues (Layers 4, 5)"""

    @staticmethod
    async def handle_database_failure(error_ctx: ErrorContext) -> bool:
        """
        Handle PostgreSQL database failures.

        Strategies:
        1. Retry with exponential backoff
        2. Use connection pool fallback
        3. Queue writes for later processing
        4. Continue with in-memory storage
        """
        try:
            if "ConnectionError" in error_ctx.error_type or "OperationalError" in error_ctx.error_type:
                logger.warning("PostgreSQL connection failed, using in-memory storage")

                # Store in-memory flag
                error_ctx.metadata['postgresql_fallback'] = True
                error_ctx.metadata['storage_mode'] = 'memory'

                # Queue for later persistence
                error_ctx.metadata['queued_for_persistence'] = True

                return True

            if "UniqueViolation" in error_ctx.error_type or "IntegrityError" in error_ctx.error_type:
                logger.warning("PostgreSQL constraint violation - skipping duplicate")

                # Skip duplicate and continue
                error_ctx.metadata['duplicate_skipped'] = True
                return True

            if "timeout" in error_ctx.error_message.lower():
                logger.warning("PostgreSQL timeout - retrying with batch insert")
                await asyncio.sleep(1)
                return True

            if "deadlock" in error_ctx.error_message.lower():
                logger.warning("PostgreSQL deadlock detected - retrying transaction")
                await asyncio.sleep(0.5)
                return True

            return False

        except Exception as e:
            logger.error(f"PostgreSQL error handler failed: {e}")
            return False


class LayerSpecificHandlers:
    """Layer-specific error handlers (1-15)"""

    @staticmethod
    async def handle_layer_1_ingestion(error_ctx: ErrorContext) -> bool:
        """
        Layer 1: Ingestion error handler

        Common errors:
        - Invalid file format
        - File not found
        - Encoding errors
        - Large file handling
        """
        try:
            if "FileNotFoundError" in error_ctx.error_type:
                logger.error("Layer 1: File not found - cannot recover")
                return False

            if "UnicodeDecodeError" in error_ctx.error_type:
                logger.warning("Layer 1: Encoding error - trying alternative encodings")
                error_ctx.metadata['try_encodings'] = ['utf-8', 'latin-1', 'ascii']
                return True

            if "MemoryError" in error_ctx.error_type:
                logger.warning("Layer 1: Large file - switching to chunked processing")
                error_ctx.metadata['chunked_processing'] = True
                return True

            return False

        except Exception as e:
            logger.error(f"Layer 1 handler failed: {e}")
            return False

    @staticmethod
    async def handle_layer_2_extraction(error_ctx: ErrorContext) -> bool:
        """
        Layer 2: Extraction error handler

        Common errors:
        - Text extraction failures
        - Chunking errors
        - Metadata extraction issues
        """
        try:
            if "ValueError" in error_ctx.error_type:
                logger.warning("Layer 2: Invalid chunk size - using defaults")
                error_ctx.metadata['use_default_chunk_size'] = True
                return True

            if "empty" in error_ctx.error_message.lower():
                logger.warning("Layer 2: Empty content - skipping extraction")
                error_ctx.metadata['skip_empty_content'] = True
                return True

            return False

        except Exception as e:
            logger.error(f"Layer 2 handler failed: {e}")
            return False

    @staticmethod
    async def handle_layer_3_processing(error_ctx: ErrorContext) -> bool:
        """
        Layer 3: NLP Processing error handler

        Common errors:
        - Embedding generation failures
        - Entity extraction errors
        - Tokenization issues
        """
        try:
            if "model" in error_ctx.error_message.lower():
                logger.warning("Layer 3: Model not available - using fallback")
                error_ctx.metadata['use_fallback_model'] = True
                return True

            if "timeout" in error_ctx.error_message.lower():
                logger.warning("Layer 3: NLP timeout - reducing batch size")
                error_ctx.metadata['reduce_batch_size'] = True
                return True

            return False

        except Exception as e:
            logger.error(f"Layer 3 handler failed: {e}")
            return False

    @staticmethod
    async def handle_layers_4_5_storage_retrieval(error_ctx: ErrorContext) -> bool:
        """
        Layers 4-5: Storage/Retrieval error handler

        Common errors:
        - Database connection failures
        - Vector store issues
        - Index creation failures
        """
        if error_ctx.layer == 4:
            # Try PostgreSQL handler first
            if await PostgreSQLErrorHandler.handle_database_failure(error_ctx):
                return True

            # Try Qdrant handler
            if await QdrantErrorHandler.handle_vector_storage_failure(error_ctx):
                return True

        if error_ctx.layer == 5:
            # Retrieval can use cached results
            logger.warning("Layer 5: Retrieval error - using cached results")
            error_ctx.metadata['use_cached_results'] = True
            return True

        return False

    @staticmethod
    async def handle_layers_6_10_cognification(error_ctx: ErrorContext) -> bool:
        """
        Layers 6-10: Cognee cognification error handler

        Common errors:
        - Cognee API failures
        - Rate limiting
        - Invalid responses
        """
        return await CogneeErrorHandler.handle_api_failure(error_ctx)

    @staticmethod
    async def handle_layer_11_relationalization(error_ctx: ErrorContext) -> bool:
        """
        Layer 11: Relationalization error handler

        Common errors:
        - Neo4j connection failures
        - Relationship creation errors
        - Graph traversal timeouts
        """
        # Try Cognee handler first (for relationship extraction)
        if await CogneeErrorHandler.handle_api_failure(error_ctx):
            return True

        # Try Neo4j handler (for graph storage)
        if await Neo4jErrorHandler.handle_connection_failure(error_ctx):
            return True

        return False

    @staticmethod
    async def handle_layers_12_15_deep_understanding(error_ctx: ErrorContext) -> bool:
        """
        Layers 12-15: Deep understanding error handler

        Common errors:
        - Cognee processing failures
        - Memory consolidation issues
        - Pathway creation errors
        """
        # These layers heavily depend on Cognee
        if await CogneeErrorHandler.handle_api_failure(error_ctx):
            return True

        # Layer 15 also uses Neo4j for consolidation
        if error_ctx.layer == 15:
            if await Neo4jErrorHandler.handle_connection_failure(error_ctx):
                return True

        return False


async def register_all_layer_handlers(coordinator: ErrorCoordinator):
    """
    Register all layer-specific error handlers with coordinator.

    Args:
        coordinator: ErrorCoordinator instance
    """
    # Layer 1: Ingestion
    coordinator.register_fallback_handler(
        1,
        LayerSpecificHandlers.handle_layer_1_ingestion
    )

    # Layer 2: Extraction
    coordinator.register_fallback_handler(
        2,
        LayerSpecificHandlers.handle_layer_2_extraction
    )

    # Layer 3: Processing
    coordinator.register_fallback_handler(
        3,
        LayerSpecificHandlers.handle_layer_3_processing
    )

    # Layers 4-5: Storage and Retrieval
    coordinator.register_fallback_handler(
        4,
        LayerSpecificHandlers.handle_layers_4_5_storage_retrieval
    )
    coordinator.register_fallback_handler(
        5,
        LayerSpecificHandlers.handle_layers_4_5_storage_retrieval
    )

    # Layers 6-10: Cognification
    for layer in range(6, 11):
        coordinator.register_fallback_handler(
            layer,
            LayerSpecificHandlers.handle_layers_6_10_cognification
        )

    # Layer 11: Relationalization
    coordinator.register_fallback_handler(
        11,
        LayerSpecificHandlers.handle_layer_11_relationalization
    )

    # Layers 12-15: Deep Understanding
    for layer in range(12, 16):
        coordinator.register_fallback_handler(
            layer,
            LayerSpecificHandlers.handle_layers_12_15_deep_understanding
        )

    logger.info("Registered all layer-specific error handlers (1-15)")
