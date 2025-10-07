"""
Tests for Error Coordination System
"""

import pytest
import asyncio
from datetime import datetime, timedelta
from unittest.mock import Mock, patch

from src.cortex.services.error_coordination import (
    ErrorCoordinator,
    ErrorContext,
    ErrorSeverity,
    ErrorCategory,
    CircuitBreaker,
    CircuitState,
    RetryConfig,
    get_error_coordinator
)

from src.cortex.services.error_coordination.layer_handlers import (
    CogneeErrorHandler,
    Neo4jErrorHandler,
    QdrantErrorHandler,
    PostgreSQLErrorHandler,
    register_all_layer_handlers
)

from src.cortex.services.error_coordination.pipeline_integration import (
    with_error_handling,
    error_context,
    ErrorRecoveryStrategy,
    initialize_error_coordination
)


@pytest.fixture
def coordinator():
    """Create error coordinator for testing"""
    return ErrorCoordinator()


@pytest.fixture
async def initialized_coordinator():
    """Create and initialize error coordinator"""
    coordinator = ErrorCoordinator()
    await register_all_layer_handlers(coordinator)
    return coordinator


class TestErrorCoordinator:
    """Test error coordinator core functionality"""

    @pytest.mark.asyncio
    async def test_handle_error_basic(self, coordinator):
        """Test basic error handling"""
        error = ValueError("Test error")

        error_ctx = await coordinator.handle_error(
            error=error,
            layer=6,
            layer_name="conceptualization",
            context={'test': True}
        )

        assert error_ctx.layer == 6
        assert error_ctx.layer_name == "conceptualization"
        assert error_ctx.error_type == "ValueError"
        assert "Test error" in error_ctx.error_message
        assert error_ctx.metadata['test'] is True

    @pytest.mark.asyncio
    async def test_error_classification(self, coordinator):
        """Test error severity and category classification"""
        # Critical database error
        db_error = ConnectionError("Database connection failed")
        ctx1 = await coordinator.handle_error(db_error, 4, "storage")

        assert ctx1.severity == ErrorSeverity.CRITICAL
        assert ctx1.category == ErrorCategory.INFRASTRUCTURE

        # Timeout error
        timeout_error = asyncio.TimeoutError("Operation timeout")
        ctx2 = await coordinator.handle_error(timeout_error, 6, "conceptualization")

        assert ctx2.severity == ErrorSeverity.ERROR
        assert ctx2.category == ErrorCategory.TIMEOUT

    @pytest.mark.asyncio
    async def test_circuit_breaker(self, coordinator):
        """Test circuit breaker functionality"""
        circuit_name = "layer_6_conceptualization"
        circuit = coordinator.circuit_breakers[circuit_name]

        # Initially closed
        assert circuit.state == CircuitState.CLOSED
        assert circuit.can_execute() is True

        # Trigger failures
        for _ in range(5):
            circuit.record_failure()

        # Should be open now
        assert circuit.state == CircuitState.OPEN
        assert circuit.can_execute() is False

        # Force time passage for timeout
        circuit.open_until = datetime.utcnow() - timedelta(seconds=1)

        # Should transition to half-open
        assert circuit.can_execute() is True
        assert circuit.state == CircuitState.HALF_OPEN

        # Record successes to close
        circuit.record_success()
        circuit.record_success()

        assert circuit.state == CircuitState.CLOSED

    @pytest.mark.asyncio
    async def test_retry_config(self, coordinator):
        """Test retry configuration and exponential backoff"""
        retry_config = coordinator.retry_configs[6]

        assert retry_config.max_retries >= 3

        # Test exponential backoff
        delay1 = retry_config.get_delay(0)
        delay2 = retry_config.get_delay(1)
        delay3 = retry_config.get_delay(2)

        assert delay2 > delay1
        assert delay3 > delay2

    @pytest.mark.asyncio
    async def test_error_storage_and_retrieval(self, coordinator):
        """Test error storage in history and indices"""
        # Create multiple errors
        for i in range(5):
            error = ValueError(f"Error {i}")
            await coordinator.handle_error(error, i + 1, f"layer_{i + 1}")

        assert len(coordinator.error_history) == 5
        assert len(coordinator.layer_errors[1]) >= 1
        assert coordinator.error_count_by_layer[1] >= 1

    @pytest.mark.asyncio
    async def test_cascade_detection(self, coordinator):
        """Test error cascade detection"""
        # Create rapid sequence of errors
        for layer in range(1, 5):
            error = RuntimeError(f"Cascade error layer {layer}")
            await coordinator.handle_error(error, layer, f"layer_{layer}")

        # Should have detected cascade
        assert len(coordinator.cascade_patterns) > 0

    @pytest.mark.asyncio
    async def test_error_stats(self, coordinator):
        """Test error statistics generation"""
        # Generate some errors
        await coordinator.handle_error(ValueError("test"), 1, "ingestion")
        await coordinator.handle_error(ConnectionError("test"), 4, "storage")
        await coordinator.handle_error(asyncio.TimeoutError("test"), 6, "conceptualization")

        stats = coordinator.get_error_stats()

        assert stats['total_errors'] == 3
        assert 'errors_by_severity' in stats
        assert 'errors_by_category' in stats
        assert 'errors_by_layer' in stats
        assert 'circuit_breakers' in stats

    @pytest.mark.asyncio
    async def test_health_check(self, coordinator):
        """Test health check functionality"""
        health = await coordinator.health_check()

        assert 'status' in health
        assert health['status'] in ['healthy', 'degraded', 'unhealthy']
        assert 'critical_errors_1h' in health
        assert 'open_circuits' in health


class TestLayerHandlers:
    """Test layer-specific error handlers"""

    @pytest.mark.asyncio
    async def test_cognee_handler(self):
        """Test Cognee error handler"""
        # Connection error
        error_ctx = ErrorContext(
            error_id="test1",
            layer=6,
            layer_name="conceptualization",
            error_type="ConnectionError",
            error_message="Cognee API unavailable"
        )

        result = await CogneeErrorHandler.handle_api_failure(error_ctx)
        assert result is True
        assert error_ctx.metadata.get('cognee_fallback') is True

        # Rate limit error
        error_ctx2 = ErrorContext(
            error_id="test2",
            layer=6,
            layer_name="conceptualization",
            error_type="RateLimitError",
            error_message="rate limit exceeded"
        )

        result2 = await CogneeErrorHandler.handle_api_failure(error_ctx2)
        assert result2 is True

    @pytest.mark.asyncio
    async def test_neo4j_handler(self):
        """Test Neo4j error handler"""
        error_ctx = ErrorContext(
            error_id="test",
            layer=11,
            layer_name="relationalization",
            error_type="ConnectionError",
            error_message="Neo4j connection failed"
        )

        result = await Neo4jErrorHandler.handle_connection_failure(error_ctx)
        assert result is True
        assert error_ctx.metadata.get('neo4j_fallback') is True
        assert error_ctx.metadata.get('in_memory_graph') is True

    @pytest.mark.asyncio
    async def test_qdrant_handler(self):
        """Test Qdrant error handler"""
        error_ctx = ErrorContext(
            error_id="test",
            layer=4,
            layer_name="storage",
            error_type="ConnectionError",
            error_message="Qdrant connection failed"
        )

        result = await QdrantErrorHandler.handle_vector_storage_failure(error_ctx)
        assert result is True
        assert error_ctx.metadata.get('qdrant_fallback') is True
        assert error_ctx.metadata.get('embedding_storage') == 'postgresql'

    @pytest.mark.asyncio
    async def test_postgresql_handler(self):
        """Test PostgreSQL error handler"""
        error_ctx = ErrorContext(
            error_id="test",
            layer=4,
            layer_name="storage",
            error_type="ConnectionError",
            error_message="PostgreSQL connection failed"
        )

        result = await PostgreSQLErrorHandler.handle_database_failure(error_ctx)
        assert result is True
        assert error_ctx.metadata.get('postgresql_fallback') is True
        assert error_ctx.metadata.get('storage_mode') == 'memory'


class TestPipelineIntegration:
    """Test pipeline integration utilities"""

    @pytest.mark.asyncio
    async def test_with_error_handling_decorator(self, initialized_coordinator):
        """Test error handling decorator"""

        @with_error_handling(layer=6, layer_name="test_layer")
        async def test_function():
            return {"success": True}

        result = await test_function()
        assert result['success'] is True

        # Test with error
        @with_error_handling(layer=6, layer_name="test_layer_error")
        async def failing_function():
            raise ValueError("Test error")

        with pytest.raises(ValueError):
            await failing_function()

    @pytest.mark.asyncio
    async def test_error_context_manager(self, initialized_coordinator):
        """Test error context manager"""

        # Success case
        async with error_context(layer=6, layer_name="test", operation="testing"):
            result = {"success": True}

        # Error case
        with pytest.raises(RuntimeError):
            async with error_context(layer=6, layer_name="test_error", operation="testing"):
                raise RuntimeError("Test error")

    @pytest.mark.asyncio
    async def test_error_recovery_strategy(self):
        """Test error recovery strategy"""

        strategy = ErrorRecoveryStrategy(layer=6, layer_name="test")
        strategy.on_cognee_failure(use_fallback=True)
        strategy.on_timeout(retry=True, max_attempts=2, timeout_seconds=5.0)

        # Test successful execution
        async def success_function():
            return {"result": "success"}

        result = await strategy.execute(success_function)
        assert result['result'] == "success"

    @pytest.mark.asyncio
    async def test_initialize_error_coordination(self):
        """Test error coordination initialization"""

        coordinator = await initialize_error_coordination()

        assert coordinator is not None
        assert len(coordinator.fallback_handlers) == 15  # All layers registered


class TestEndToEndScenarios:
    """End-to-end error handling scenarios"""

    @pytest.mark.asyncio
    async def test_layer_6_cognee_failure_recovery(self, initialized_coordinator):
        """Test Cognee failure recovery in layer 6"""

        # Simulate Cognee API failure
        error = ConnectionError("Cognee API unavailable")

        error_ctx = await initialized_coordinator.handle_error(
            error=error,
            layer=6,
            layer_name="conceptualization",
            context={'document_id': 'test-123'}
        )

        # Should attempt recovery
        assert error_ctx.recovery_attempted is True

        # Should use fallback
        assert error_ctx.metadata.get('cognee_fallback') is True

    @pytest.mark.asyncio
    async def test_layer_4_database_failure_recovery(self, initialized_coordinator):
        """Test database failure recovery in layer 4"""

        # Simulate PostgreSQL connection failure
        error = ConnectionError("Database connection failed")

        error_ctx = await initialized_coordinator.handle_error(
            error=error,
            layer=4,
            layer_name="storage",
            context={'document_id': 'test-456'}
        )

        # Should use fallback storage
        assert error_ctx.metadata.get('postgresql_fallback') is True
        assert error_ctx.metadata.get('storage_mode') == 'memory'

    @pytest.mark.asyncio
    async def test_multi_layer_cascade(self, initialized_coordinator):
        """Test multi-layer error cascade handling"""

        # Simulate cascade across layers
        errors = []
        for layer in range(4, 8):
            error = RuntimeError(f"Layer {layer} failure")
            error_ctx = await initialized_coordinator.handle_error(
                error=error,
                layer=layer,
                layer_name=f"layer_{layer}"
            )
            errors.append(error_ctx)

        # Should detect cascade
        assert len(initialized_coordinator.cascade_patterns) > 0

        # Check that errors were logged
        assert len(initialized_coordinator.error_history) >= 4


if __name__ == '__main__':
    pytest.main([__file__, '-v'])
