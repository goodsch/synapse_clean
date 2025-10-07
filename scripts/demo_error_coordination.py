#!/usr/bin/env python3
"""
Error Coordination System Demonstration
Showcases comprehensive error handling across all 15 layers.
"""

import asyncio
import logging
import sys
from pathlib import Path

# Add src to path
sys.path.insert(0, str(Path(__file__).parent.parent))

from src.cortex.services.error_coordination import (
    ErrorCoordinator,
    get_error_coordinator,
    ErrorSeverity,
    ErrorCategory
)
from src.cortex.services.error_coordination.layer_handlers import register_all_layer_handlers
from src.cortex.services.error_coordination.pipeline_integration import (
    with_error_handling,
    error_context,
    ErrorRecoveryStrategy,
    initialize_error_coordination,
    get_error_stats,
    perform_health_check
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


async def demo_basic_error_handling():
    """Demonstrate basic error handling"""
    logger.info("=== Demo 1: Basic Error Handling ===")

    coordinator = await get_error_coordinator()

    # Simulate various error types
    errors_to_test = [
        (ValueError("Invalid input data"), 1, "ingestion"),
        (ConnectionError("Database unavailable"), 4, "storage"),
        (asyncio.TimeoutError("Cognee API timeout"), 6, "conceptualization"),
        (RuntimeError("Neo4j connection failed"), 11, "relationalization"),
    ]

    for error, layer, layer_name in errors_to_test:
        logger.info(f"\nHandling {type(error).__name__} in layer {layer}")

        error_ctx = await coordinator.handle_error(
            error=error,
            layer=layer,
            layer_name=layer_name
        )

        logger.info(f"  Severity: {error_ctx.severity.value}")
        logger.info(f"  Category: {error_ctx.category.value}")
        logger.info(f"  Recovery attempted: {error_ctx.recovery_attempted}")
        logger.info(f"  Recovery success: {error_ctx.recovery_success}")


async def demo_circuit_breaker():
    """Demonstrate circuit breaker functionality"""
    logger.info("\n=== Demo 2: Circuit Breaker ===")

    coordinator = await get_error_coordinator()
    circuit_name = "layer_6_conceptualization"
    circuit = coordinator.circuit_breakers[circuit_name]

    logger.info(f"Initial state: {circuit.state.value}")

    # Trigger failures
    logger.info("\nSimulating 5 consecutive failures...")
    for i in range(5):
        circuit.record_failure()
        logger.info(f"  Failure {i + 1}: State = {circuit.state.value}, Can execute = {circuit.can_execute()}")

    logger.info(f"\nCircuit is now {circuit.state.value}")

    # Try to execute
    if not circuit.can_execute():
        logger.warning("Circuit breaker is OPEN - blocking execution")

    # Simulate timeout passage
    from datetime import datetime, timedelta
    circuit.open_until = datetime.utcnow() - timedelta(seconds=1)

    logger.info("\nAfter timeout, checking state...")
    can_execute = circuit.can_execute()
    logger.info(f"  State: {circuit.state.value}")
    logger.info(f"  Can execute: {can_execute}")

    # Recover with successes
    logger.info("\nRecording successes to close circuit...")
    circuit.record_success()
    circuit.record_success()

    logger.info(f"  Final state: {circuit.state.value}")


async def demo_retry_with_exponential_backoff():
    """Demonstrate retry logic with exponential backoff"""
    logger.info("\n=== Demo 3: Retry with Exponential Backoff ===")

    coordinator = await get_error_coordinator()
    retry_config = coordinator.retry_configs[6]

    logger.info(f"Retry configuration:")
    logger.info(f"  Max retries: {retry_config.max_retries}")
    logger.info(f"  Initial delay: {retry_config.initial_delay}s")
    logger.info(f"  Max delay: {retry_config.max_delay}s")
    logger.info(f"  Jitter enabled: {retry_config.jitter}")

    logger.info("\nCalculated delays for each attempt:")
    for attempt in range(retry_config.max_retries):
        delay = retry_config.get_delay(attempt)
        logger.info(f"  Attempt {attempt}: {delay:.2f}s")


async def demo_layer_specific_handlers():
    """Demonstrate layer-specific error handlers"""
    logger.info("\n=== Demo 4: Layer-Specific Handlers ===")

    coordinator = await get_error_coordinator()

    # Cognee handler (Layers 6-10)
    logger.info("\n1. Cognee API Failure (Layer 6)")
    cognee_error = ConnectionError("Cognee API unavailable")
    ctx1 = await coordinator.handle_error(cognee_error, 6, "conceptualization")
    logger.info(f"   Fallback: {ctx1.metadata.get('cognee_fallback', False)}")

    # Neo4j handler (Layer 11)
    logger.info("\n2. Neo4j Connection Failure (Layer 11)")
    neo4j_error = ConnectionError("Neo4j connection failed")
    ctx2 = await coordinator.handle_error(neo4j_error, 11, "relationalization")
    logger.info(f"   In-memory graph: {ctx2.metadata.get('in_memory_graph', False)}")

    # Qdrant handler (Layer 4)
    logger.info("\n3. Qdrant Vector Store Failure (Layer 4)")
    qdrant_error = ConnectionError("Qdrant unavailable")
    ctx3 = await coordinator.handle_error(qdrant_error, 4, "storage")
    logger.info(f"   Embedding storage: {ctx3.metadata.get('embedding_storage', 'unknown')}")

    # PostgreSQL handler (Layer 4)
    logger.info("\n4. PostgreSQL Database Failure (Layer 4)")
    pg_error = ConnectionError("PostgreSQL connection failed")
    ctx4 = await coordinator.handle_error(pg_error, 4, "storage")
    logger.info(f"   Storage mode: {ctx4.metadata.get('storage_mode', 'unknown')}")


async def demo_error_context_manager():
    """Demonstrate error context manager"""
    logger.info("\n=== Demo 5: Error Context Manager ===")

    # Success case
    logger.info("\nSuccess case:")
    async with error_context(layer=6, layer_name="test", operation="processing"):
        logger.info("  Executing successful operation...")
        await asyncio.sleep(0.1)
        logger.info("  Operation completed successfully")

    # Error case with recovery
    logger.info("\nError case with recovery:")
    try:
        async with error_context(layer=6, layer_name="test", operation="failing"):
            logger.info("  Executing failing operation...")
            raise ValueError("Simulated error")
    except ValueError as e:
        logger.info(f"  Caught error: {e}")
        logger.info("  Error was logged and handled")


async def demo_decorator_usage():
    """Demonstrate decorator usage"""
    logger.info("\n=== Demo 6: Decorator Usage ===")

    @with_error_handling(layer=6, layer_name="example_processing")
    async def example_function():
        logger.info("  Executing example function...")
        return {"result": "success", "data": [1, 2, 3]}

    logger.info("\nCalling decorated function:")
    result = await example_function()
    logger.info(f"  Result: {result}")


async def demo_recovery_strategy():
    """Demonstrate custom recovery strategy"""
    logger.info("\n=== Demo 7: Custom Recovery Strategy ===")

    strategy = ErrorRecoveryStrategy(layer=6, layer_name="custom")
    strategy.on_cognee_failure(use_fallback=True)
    strategy.on_timeout(retry=True, max_attempts=3, timeout_seconds=5.0)

    logger.info("Recovery strategy configured:")
    logger.info(f"  Layer: {strategy.layer}")
    logger.info(f"  Max attempts: {strategy.max_attempts}")
    logger.info(f"  Timeout: {strategy.timeout_seconds}s")

    async def example_operation():
        await asyncio.sleep(0.1)
        return {"status": "completed"}

    logger.info("\nExecuting operation with recovery strategy...")
    result = await strategy.execute(example_operation)
    logger.info(f"  Result: {result}")


async def demo_error_cascade_detection():
    """Demonstrate error cascade detection"""
    logger.info("\n=== Demo 8: Error Cascade Detection ===")

    coordinator = await get_error_coordinator()

    logger.info("Simulating rapid error cascade across layers...")

    # Create errors in quick succession
    for layer in range(4, 9):
        error = RuntimeError(f"Cascade failure in layer {layer}")
        await coordinator.handle_error(error, layer, f"layer_{layer}")
        await asyncio.sleep(0.05)  # Small delay

    logger.info(f"\nCascade patterns detected: {len(coordinator.cascade_patterns)}")

    if coordinator.cascade_patterns:
        logger.info("First cascade pattern:")
        for error_id in coordinator.cascade_patterns[0]:
            error_ctx = coordinator.error_index.get(error_id)
            if error_ctx:
                logger.info(f"  Layer {error_ctx.layer}: {error_ctx.error_type}")


async def demo_error_statistics():
    """Demonstrate error statistics"""
    logger.info("\n=== Demo 9: Error Statistics ===")

    stats = await get_error_stats()

    logger.info("\nError Statistics:")
    logger.info(f"  Total errors: {stats['total_errors']}")
    logger.info(f"  Recovery rate: {stats['recovery_rate_percent']}%")

    logger.info("\nErrors by severity:")
    for severity, count in stats['errors_by_severity'].items():
        logger.info(f"  {severity}: {count}")

    logger.info("\nErrors by category:")
    for category, count in stats['errors_by_category'].items():
        logger.info(f"  {category}: {count}")

    logger.info("\nErrors by layer:")
    for layer, count in stats['errors_by_layer'].items():
        logger.info(f"  Layer {layer}: {count}")

    logger.info("\nCircuit breaker status:")
    for name, status in list(stats['circuit_breakers'].items())[:3]:
        logger.info(f"  {name}:")
        logger.info(f"    State: {status['state']}")
        logger.info(f"    Failures: {status['failure_count']}")


async def demo_health_check():
    """Demonstrate health check"""
    logger.info("\n=== Demo 10: Health Check ===")

    health = await perform_health_check()

    logger.info("\nHealth Check Results:")
    logger.info(f"  Status: {health['status'].upper()}")
    logger.info(f"  Critical errors (1h): {health['critical_errors_1h']}")
    logger.info(f"  Error rate (per minute): {health['error_rate_per_minute']}")
    logger.info(f"  Total errors: {health['total_errors']}")

    if health['open_circuits']:
        logger.info(f"  Open circuits: {', '.join(health['open_circuits'])}")
    else:
        logger.info("  All circuits closed (healthy)")


async def main():
    """Run all demonstrations"""
    logger.info("====== Error Coordination System Demonstration ======\n")

    # Initialize error coordination
    logger.info("Initializing error coordination system...")
    coordinator = await initialize_error_coordination()
    logger.info(f"Coordinator initialized with {len(coordinator.fallback_handlers)} layer handlers\n")

    # Run demonstrations
    await demo_basic_error_handling()
    await demo_circuit_breaker()
    await demo_retry_with_exponential_backoff()
    await demo_layer_specific_handlers()
    await demo_error_context_manager()
    await demo_decorator_usage()
    await demo_recovery_strategy()
    await demo_error_cascade_detection()
    await demo_error_statistics()
    await demo_health_check()

    logger.info("\n====== Demonstration Complete ======")
    logger.info("\nKey Takeaways:")
    logger.info("  ✓ Comprehensive error handling across all 15 layers")
    logger.info("  ✓ Circuit breaker pattern prevents cascade failures")
    logger.info("  ✓ Exponential backoff for intelligent retries")
    logger.info("  ✓ Layer-specific fallback mechanisms")
    logger.info("  ✓ Real-time error statistics and monitoring")
    logger.info("  ✓ Health check for system status")


if __name__ == '__main__':
    asyncio.run(main())
