"""
Pipeline Integration - Integrate error coordination with existing pipeline
Provides decorators and context managers for seamless error handling.
"""

import asyncio
import functools
import logging
from typing import Callable, Any, Optional
from contextlib import asynccontextmanager

from .error_coordinator import ErrorCoordinator, get_error_coordinator
from .layer_handlers import register_all_layer_handlers

logger = logging.getLogger(__name__)


def with_error_handling(layer: int, layer_name: str):
    """
    Decorator to add comprehensive error handling to layer processing methods.

    Usage:
        @with_error_handling(layer=6, layer_name="conceptualization")
        async def _process_conceptualization(self, document, context):
            # Processing logic
            pass

    Args:
        layer: Layer number (1-15)
        layer_name: Layer name for logging

    Returns:
        Decorated function with error handling
    """
    def decorator(func: Callable) -> Callable:
        @functools.wraps(func)
        async def wrapper(*args, **kwargs):
            coordinator = await get_error_coordinator()

            # Check circuit breaker
            circuit_name = f"layer_{layer}_{layer_name}"
            if circuit_name in coordinator.circuit_breakers:
                circuit = coordinator.circuit_breakers[circuit_name]
                if not circuit.can_execute():
                    logger.error(f"Circuit breaker {circuit_name} is OPEN - blocking execution")
                    return {
                        "error": f"Circuit breaker open for {layer_name}",
                        "layer": layer,
                        "circuit_state": circuit.state.value
                    }

            # Track retry attempts
            max_retries = coordinator.retry_configs.get(layer).max_retries if layer in coordinator.retry_configs else 3
            retry_count = 0

            while retry_count <= max_retries:
                try:
                    # Execute the actual layer processing
                    result = await func(*args, **kwargs)

                    # Record success in circuit breaker
                    if circuit_name in coordinator.circuit_breakers:
                        coordinator.circuit_breakers[circuit_name].record_success()

                    return result

                except Exception as e:
                    retry_count += 1

                    # Build error context
                    error_context = {
                        'retry_count': retry_count,
                        'max_retries': max_retries,
                        'function_name': func.__name__,
                        'args_count': len(args),
                        'kwargs_keys': list(kwargs.keys())
                    }

                    # Handle error through coordinator
                    error_ctx = await coordinator.handle_error(
                        error=e,
                        layer=layer,
                        layer_name=layer_name,
                        context=error_context
                    )

                    # Check if recovery was successful
                    if error_ctx.recovery_success and retry_count < max_retries:
                        # Calculate retry delay
                        retry_config = coordinator.retry_configs.get(layer)
                        if retry_config:
                            delay = retry_config.get_delay(retry_count)
                            logger.info(f"Retrying {layer_name} after {delay:.2f}s (attempt {retry_count}/{max_retries})")
                            await asyncio.sleep(delay)
                            continue

                    # Max retries exceeded or recovery failed
                    if retry_count >= max_retries:
                        logger.error(f"{layer_name} failed after {max_retries} retries")

                    # Re-raise if no recovery possible
                    raise

        return wrapper
    return decorator


@asynccontextmanager
async def error_context(layer: int, layer_name: str, operation: str = "processing"):
    """
    Async context manager for error handling within a layer.

    Usage:
        async with error_context(layer=6, layer_name="conceptualization"):
            # Processing logic
            pass

    Args:
        layer: Layer number
        layer_name: Layer name
        operation: Operation description
    """
    coordinator = await get_error_coordinator()
    start_time = asyncio.get_event_loop().time()

    try:
        logger.info(f"Starting {operation} for layer {layer}: {layer_name}")
        yield coordinator

        # Success - record metrics
        elapsed = asyncio.get_event_loop().time() - start_time
        logger.info(f"Completed {operation} for layer {layer} in {elapsed:.2f}s")

        # Update circuit breaker
        circuit_name = f"layer_{layer}_{layer_name}"
        if circuit_name in coordinator.circuit_breakers:
            coordinator.circuit_breakers[circuit_name].record_success()

    except Exception as e:
        # Error - handle through coordinator
        elapsed = asyncio.get_event_loop().time() - start_time

        error_context_data = {
            'operation': operation,
            'elapsed_time': elapsed,
            'failed_at': 'context_manager'
        }

        error_ctx = await coordinator.handle_error(
            error=e,
            layer=layer,
            layer_name=layer_name,
            context=error_context_data
        )

        logger.error(f"Error in {operation} for layer {layer}: {e}")

        # Re-raise unless recovery succeeded
        if not error_ctx.recovery_success:
            raise


class ErrorRecoveryStrategy:
    """
    Error recovery strategy builder for custom recovery logic.

    Usage:
        strategy = ErrorRecoveryStrategy(layer=6)
        strategy.on_cognee_failure(use_fallback=True)
        strategy.on_timeout(retry=True, max_attempts=3)
        result = await strategy.execute(processing_function, *args)
    """

    def __init__(self, layer: int, layer_name: str = ""):
        self.layer = layer
        self.layer_name = layer_name or f"layer_{layer}"
        self.coordinator: Optional[ErrorCoordinator] = None
        self.recovery_handlers = {}
        self.timeout_seconds: Optional[float] = None
        self.max_attempts = 3

    async def initialize(self):
        """Initialize coordinator"""
        self.coordinator = await get_error_coordinator()

    def on_cognee_failure(self, use_fallback: bool = True):
        """Configure Cognee failure handling"""
        self.recovery_handlers['cognee'] = {
            'use_fallback': use_fallback,
            'enabled': True
        }
        return self

    def on_database_failure(self, use_memory: bool = True, queue_for_retry: bool = True):
        """Configure database failure handling"""
        self.recovery_handlers['database'] = {
            'use_memory': use_memory,
            'queue_for_retry': queue_for_retry,
            'enabled': True
        }
        return self

    def on_timeout(self, retry: bool = True, max_attempts: int = 3, timeout_seconds: float = 60.0):
        """Configure timeout handling"""
        self.recovery_handlers['timeout'] = {
            'retry': retry,
            'enabled': True
        }
        self.timeout_seconds = timeout_seconds
        self.max_attempts = max_attempts
        return self

    async def execute(self, func: Callable, *args, **kwargs) -> Any:
        """
        Execute function with configured error recovery.

        Args:
            func: Function to execute
            *args: Positional arguments
            **kwargs: Keyword arguments

        Returns:
            Function result

        Raises:
            Exception if all recovery attempts fail
        """
        if not self.coordinator:
            await self.initialize()

        attempt = 0

        while attempt < self.max_attempts:
            try:
                # Execute with optional timeout
                if self.timeout_seconds:
                    result = await asyncio.wait_for(
                        func(*args, **kwargs),
                        timeout=self.timeout_seconds
                    )
                else:
                    result = await func(*args, **kwargs)

                return result

            except asyncio.TimeoutError as e:
                attempt += 1
                logger.warning(f"Timeout in {self.layer_name} (attempt {attempt}/{self.max_attempts})")

                if attempt >= self.max_attempts:
                    await self.coordinator.handle_error(
                        error=e,
                        layer=self.layer,
                        layer_name=self.layer_name,
                        context={'timeout_seconds': self.timeout_seconds}
                    )
                    raise

                # Retry with backoff
                await asyncio.sleep(2 ** attempt)

            except Exception as e:
                attempt += 1

                # Handle through coordinator
                error_ctx = await self.coordinator.handle_error(
                    error=e,
                    layer=self.layer,
                    layer_name=self.layer_name,
                    context={'attempt': attempt, 'max_attempts': self.max_attempts}
                )

                # Check if recovery succeeded
                if error_ctx.recovery_success and attempt < self.max_attempts:
                    # Apply recovery handler logic
                    if 'cognee' in self.recovery_handlers and 'cognee' in str(e).lower():
                        if self.recovery_handlers['cognee'].get('use_fallback'):
                            logger.info("Using Cognee fallback processing")
                            # Caller should check for fallback flag
                            error_ctx.metadata['use_fallback'] = True
                            return error_ctx.metadata

                    await asyncio.sleep(2 ** attempt)
                    continue

                # Max attempts or no recovery
                if attempt >= self.max_attempts:
                    logger.error(f"{self.layer_name} failed after {self.max_attempts} attempts")

                raise


async def initialize_error_coordination():
    """
    Initialize error coordination system with all handlers.

    Should be called during application startup.
    """
    try:
        coordinator = await get_error_coordinator()

        # Register all layer-specific handlers
        await register_all_layer_handlers(coordinator)

        # Perform health check
        health = await coordinator.health_check()

        logger.info(f"Error coordination initialized: {health['status']}")
        logger.info(f"Total handlers registered: 15 layers + 5 services")

        return coordinator

    except Exception as e:
        logger.error(f"Failed to initialize error coordination: {e}")
        raise


async def get_error_stats() -> dict:
    """
    Get comprehensive error statistics.

    Returns:
        Error statistics dictionary
    """
    coordinator = await get_error_coordinator()
    return coordinator.get_error_stats()


async def perform_health_check() -> dict:
    """
    Perform health check of error coordination system.

    Returns:
        Health check results
    """
    coordinator = await get_error_coordinator()
    return await coordinator.health_check()


# Export convenience functions
__all__ = [
    'with_error_handling',
    'error_context',
    'ErrorRecoveryStrategy',
    'initialize_error_coordination',
    'get_error_stats',
    'perform_health_check'
]
