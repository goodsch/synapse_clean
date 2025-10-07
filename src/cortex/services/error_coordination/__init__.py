"""
Error Coordination Module - Comprehensive error handling for 15-layer pipeline
"""

from .error_coordinator import (
    ErrorCoordinator,
    ErrorContext,
    ErrorSeverity,
    ErrorCategory,
    CircuitBreaker,
    CircuitState,
    RetryConfig,
    get_error_coordinator
)

from .layer_handlers import (
    register_all_layer_handlers,
    CogneeErrorHandler,
    Neo4jErrorHandler,
    QdrantErrorHandler,
    PostgreSQLErrorHandler
)

__all__ = [
    'ErrorCoordinator',
    'ErrorContext',
    'ErrorSeverity',
    'ErrorCategory',
    'CircuitBreaker',
    'CircuitState',
    'RetryConfig',
    'get_error_coordinator',
    'register_all_layer_handlers',
    'CogneeErrorHandler',
    'Neo4jErrorHandler',
    'QdrantErrorHandler',
    'PostgreSQLErrorHandler'
]
