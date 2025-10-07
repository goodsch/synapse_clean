"""
Error Coordinator - Comprehensive error handling for 15-layer neural processing pipeline
Implements error aggregation, correlation, recovery orchestration, and monitoring.

Features:
- Layer-specific error handling (1-15)
- Retry logic with exponential backoff
- Circuit breaker patterns
- Fallback mechanisms
- Centralized logging
- Slack alerting for critical errors
- Error pattern analysis
"""

import asyncio
import logging
import traceback
from datetime import datetime, timedelta
from typing import Dict, Any, List, Optional, Callable, Set
from dataclasses import dataclass, field
from enum import Enum
from collections import defaultdict, Counter
import json
from pathlib import Path

logger = logging.getLogger(__name__)


class ErrorSeverity(Enum):
    """Error severity levels"""
    DEBUG = "debug"
    INFO = "info"
    WARNING = "warning"
    ERROR = "error"
    CRITICAL = "critical"


class ErrorCategory(Enum):
    """Error categories for classification"""
    INFRASTRUCTURE = "infrastructure"
    APPLICATION = "application"
    INTEGRATION = "integration"
    DATA = "data"
    TIMEOUT = "timeout"
    PERMISSION = "permission"
    RESOURCE_EXHAUSTION = "resource_exhaustion"
    EXTERNAL = "external"


class CircuitState(Enum):
    """Circuit breaker states"""
    CLOSED = "closed"      # Normal operation
    OPEN = "open"          # Blocking requests
    HALF_OPEN = "half_open"  # Testing recovery


@dataclass
class ErrorContext:
    """Comprehensive error context"""
    error_id: str
    timestamp: datetime = field(default_factory=datetime.utcnow)
    layer: int = 0
    layer_name: str = ""
    error_type: str = ""
    error_message: str = ""
    severity: ErrorSeverity = ErrorSeverity.ERROR
    category: ErrorCategory = ErrorCategory.APPLICATION
    stack_trace: str = ""
    metadata: Dict[str, Any] = field(default_factory=dict)
    recovery_attempted: bool = False
    recovery_success: bool = False
    retry_count: int = 0

    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary for serialization"""
        return {
            'error_id': self.error_id,
            'timestamp': self.timestamp.isoformat(),
            'layer': self.layer,
            'layer_name': self.layer_name,
            'error_type': self.error_type,
            'error_message': self.error_message,
            'severity': self.severity.value,
            'category': self.category.value,
            'stack_trace': self.stack_trace,
            'metadata': self.metadata,
            'recovery_attempted': self.recovery_attempted,
            'recovery_success': self.recovery_success,
            'retry_count': self.retry_count
        }


@dataclass
class CircuitBreaker:
    """Circuit breaker for failure prevention"""
    name: str
    failure_threshold: int = 5
    success_threshold: int = 2
    timeout_seconds: int = 60
    state: CircuitState = CircuitState.CLOSED
    failure_count: int = 0
    success_count: int = 0
    last_failure_time: Optional[datetime] = None
    open_until: Optional[datetime] = None

    def record_success(self):
        """Record successful operation"""
        self.failure_count = 0
        if self.state == CircuitState.HALF_OPEN:
            self.success_count += 1
            if self.success_count >= self.success_threshold:
                self.state = CircuitState.CLOSED
                self.success_count = 0
                logger.info(f"Circuit breaker {self.name} closed (recovered)")

    def record_failure(self):
        """Record failed operation"""
        self.failure_count += 1
        self.last_failure_time = datetime.utcnow()
        self.success_count = 0

        if self.failure_count >= self.failure_threshold:
            self.state = CircuitState.OPEN
            self.open_until = datetime.utcnow() + timedelta(seconds=self.timeout_seconds)
            logger.error(f"Circuit breaker {self.name} opened (failure threshold reached)")

    def can_execute(self) -> bool:
        """Check if operation can execute"""
        if self.state == CircuitState.CLOSED:
            return True

        if self.state == CircuitState.OPEN:
            if self.open_until and datetime.utcnow() >= self.open_until:
                # Try half-open state
                self.state = CircuitState.HALF_OPEN
                logger.info(f"Circuit breaker {self.name} half-open (testing recovery)")
                return True
            return False

        # HALF_OPEN state
        return True


@dataclass
class RetryConfig:
    """Retry configuration with exponential backoff"""
    max_retries: int = 3
    initial_delay: float = 1.0
    max_delay: float = 60.0
    exponential_base: float = 2.0
    jitter: bool = True

    def get_delay(self, attempt: int) -> float:
        """Calculate delay with exponential backoff"""
        import random
        delay = min(self.initial_delay * (self.exponential_base ** attempt), self.max_delay)
        if self.jitter:
            delay *= (0.5 + random.random())  # Add jitter
        return delay


class ErrorCoordinator:
    """
    Comprehensive error coordination system for 15-layer neural processing pipeline.

    Responsibilities:
    - Error aggregation and classification
    - Cross-layer correlation analysis
    - Circuit breaker management
    - Retry orchestration with exponential backoff
    - Fallback mechanism coordination
    - Centralized logging
    - Slack alerting
    - Error pattern analysis
    """

    def __init__(self, config: Optional[Dict[str, Any]] = None):
        self.config = config or {}

        # Error storage and indexing
        self.error_history: List[ErrorContext] = []
        self.error_index: Dict[str, ErrorContext] = {}
        self.layer_errors: Dict[int, List[ErrorContext]] = defaultdict(list)
        self.category_errors: Dict[ErrorCategory, List[ErrorContext]] = defaultdict(list)

        # Circuit breakers by layer
        self.circuit_breakers: Dict[str, CircuitBreaker] = {}
        self._init_circuit_breakers()

        # Retry configurations by layer
        self.retry_configs: Dict[int, RetryConfig] = {}
        self._init_retry_configs()

        # Fallback handlers by layer
        self.fallback_handlers: Dict[int, Callable] = {}

        # Error correlation
        self.error_correlations: Dict[str, Set[str]] = defaultdict(set)
        self.cascade_patterns: List[List[str]] = []

        # Monitoring
        self.error_count_by_layer: Counter = Counter()
        self.recovery_success_rate: Dict[int, float] = {}
        self.last_cleanup: datetime = datetime.utcnow()

        # Configuration
        self.max_history_size = self.config.get('max_history_size', 10000)
        self.cleanup_interval_hours = self.config.get('cleanup_interval_hours', 24)
        self.alert_threshold = self.config.get('alert_threshold', 10)

        logger.info("Error Coordinator initialized for 15-layer pipeline")

    def _init_circuit_breakers(self):
        """Initialize circuit breakers for each layer and critical services"""
        # Layer-specific circuit breakers
        layer_names = [
            "ingestion", "extraction", "processing", "storage", "retrieval",
            "conceptualization", "categorization", "thematization",
            "topicalization", "entityization", "relationalization",
            "contextualization", "synthesization", "reasoning", "consolidation"
        ]

        for i, name in enumerate(layer_names, start=1):
            self.circuit_breakers[f"layer_{i}_{name}"] = CircuitBreaker(
                name=f"layer_{i}_{name}",
                failure_threshold=5,
                success_threshold=2,
                timeout_seconds=60
            )

        # Service-specific circuit breakers
        services = ["cognee_api", "neo4j", "qdrant", "postgresql", "slack"]
        for service in services:
            self.circuit_breakers[service] = CircuitBreaker(
                name=service,
                failure_threshold=3,
                success_threshold=2,
                timeout_seconds=120
            )

    def _init_retry_configs(self):
        """Initialize retry configurations for each layer"""
        # Layers 1-5: Basic processing (faster retries)
        for layer in range(1, 6):
            self.retry_configs[layer] = RetryConfig(
                max_retries=3,
                initial_delay=0.5,
                max_delay=30.0
            )

        # Layers 6-10: Cognee integration (moderate retries)
        for layer in range(6, 11):
            self.retry_configs[layer] = RetryConfig(
                max_retries=4,
                initial_delay=2.0,
                max_delay=60.0
            )

        # Layers 11-15: Deep understanding (patient retries)
        for layer in range(11, 16):
            self.retry_configs[layer] = RetryConfig(
                max_retries=5,
                initial_delay=3.0,
                max_delay=120.0
            )

    async def handle_error(
        self,
        error: Exception,
        layer: int,
        layer_name: str,
        context: Optional[Dict[str, Any]] = None
    ) -> ErrorContext:
        """
        Handle error with comprehensive logging, classification, and recovery.

        Args:
            error: Exception that occurred
            layer: Layer number (1-15)
            layer_name: Layer name
            context: Additional context

        Returns:
            ErrorContext with recovery status
        """
        import uuid

        # Create error context
        error_ctx = ErrorContext(
            error_id=str(uuid.uuid4()),
            layer=layer,
            layer_name=layer_name,
            error_type=type(error).__name__,
            error_message=str(error),
            stack_trace=traceback.format_exc(),
            severity=self._classify_severity(error, layer),
            category=self._classify_category(error),
            metadata=context or {}
        )

        # Store error
        self._store_error(error_ctx)

        # Log error
        self._log_error(error_ctx)

        # Update circuit breaker
        circuit_name = f"layer_{layer}_{layer_name}"
        if circuit_name in self.circuit_breakers:
            self.circuit_breakers[circuit_name].record_failure()

        # Check for error cascades
        await self._detect_cascades(error_ctx)

        # Alert if critical
        if error_ctx.severity in [ErrorSeverity.CRITICAL, ErrorSeverity.ERROR]:
            await self._send_alert(error_ctx)

        # Attempt recovery
        if self._should_attempt_recovery(error_ctx):
            recovery_success = await self._attempt_recovery(error_ctx)
            error_ctx.recovery_attempted = True
            error_ctx.recovery_success = recovery_success

        return error_ctx

    def _classify_severity(self, error: Exception, layer: int) -> ErrorSeverity:
        """Classify error severity"""
        error_type = type(error).__name__

        # Critical errors
        if error_type in ['DatabaseError', 'ConnectionError', 'SystemError']:
            return ErrorSeverity.CRITICAL

        # Infrastructure errors in critical layers
        if layer in [4, 11, 15] and error_type in ['TimeoutError', 'IOError']:
            return ErrorSeverity.CRITICAL

        # Timeout and resource errors
        if error_type in ['TimeoutError', 'MemoryError', 'ResourceWarning']:
            return ErrorSeverity.ERROR

        # Validation errors
        if error_type in ['ValueError', 'ValidationError']:
            return ErrorSeverity.WARNING

        return ErrorSeverity.ERROR

    def _classify_category(self, error: Exception) -> ErrorCategory:
        """Classify error category"""
        error_type = type(error).__name__
        error_message = str(error).lower()

        if error_type in ['ConnectionError', 'NetworkError', 'DatabaseError']:
            return ErrorCategory.INFRASTRUCTURE

        if 'cognee' in error_message or 'neo4j' in error_message or 'qdrant' in error_message:
            return ErrorCategory.INTEGRATION

        if error_type in ['TimeoutError', 'asyncio.TimeoutError']:
            return ErrorCategory.TIMEOUT

        if 'permission' in error_message or error_type == 'PermissionError':
            return ErrorCategory.PERMISSION

        if error_type in ['MemoryError', 'ResourceWarning']:
            return ErrorCategory.RESOURCE_EXHAUSTION

        if 'api' in error_message or 'external' in error_message:
            return ErrorCategory.EXTERNAL

        return ErrorCategory.APPLICATION

    def _store_error(self, error_ctx: ErrorContext):
        """Store error in history and indices"""
        self.error_history.append(error_ctx)
        self.error_index[error_ctx.error_id] = error_ctx
        self.layer_errors[error_ctx.layer].append(error_ctx)
        self.category_errors[error_ctx.category].append(error_ctx)
        self.error_count_by_layer[error_ctx.layer] += 1

        # Cleanup old errors if needed
        if len(self.error_history) > self.max_history_size:
            self._cleanup_old_errors()

    def _log_error(self, error_ctx: ErrorContext):
        """Log error with appropriate level"""
        log_message = (
            f"[Layer {error_ctx.layer}: {error_ctx.layer_name}] "
            f"{error_ctx.error_type}: {error_ctx.error_message}"
        )

        if error_ctx.severity == ErrorSeverity.CRITICAL:
            logger.critical(log_message, extra={'error_context': error_ctx.to_dict()})
        elif error_ctx.severity == ErrorSeverity.ERROR:
            logger.error(log_message, extra={'error_context': error_ctx.to_dict()})
        elif error_ctx.severity == ErrorSeverity.WARNING:
            logger.warning(log_message, extra={'error_context': error_ctx.to_dict()})
        else:
            logger.info(log_message, extra={'error_context': error_ctx.to_dict()})

    async def _detect_cascades(self, error_ctx: ErrorContext):
        """Detect error cascades across layers"""
        recent_errors = [
            e for e in self.error_history
            if (error_ctx.timestamp - e.timestamp).total_seconds() < 60
        ]

        if len(recent_errors) >= 3:
            # Potential cascade detected
            cascade_layers = sorted(set(e.layer for e in recent_errors))
            if len(cascade_layers) >= 2:
                cascade_pattern = [e.error_id for e in recent_errors]
                self.cascade_patterns.append(cascade_pattern)

                logger.warning(
                    f"Error cascade detected across layers {cascade_layers}: "
                    f"{len(recent_errors)} errors in 60s"
                )

                # Alert for cascades
                await self._send_cascade_alert(recent_errors)

    def _should_attempt_recovery(self, error_ctx: ErrorContext) -> bool:
        """Determine if recovery should be attempted"""
        # Don't retry critical errors without manual intervention
        if error_ctx.severity == ErrorSeverity.CRITICAL:
            return False

        # Check circuit breaker
        circuit_name = f"layer_{error_ctx.layer}_{error_ctx.layer_name}"
        if circuit_name in self.circuit_breakers:
            if not self.circuit_breakers[circuit_name].can_execute():
                logger.warning(f"Circuit breaker {circuit_name} is open, skipping recovery")
                return False

        # Check retry count
        retry_config = self.retry_configs.get(error_ctx.layer)
        if retry_config and error_ctx.retry_count >= retry_config.max_retries:
            return False

        return True

    async def _attempt_recovery(self, error_ctx: ErrorContext) -> bool:
        """
        Attempt error recovery using fallback mechanisms.

        Recovery strategies:
        1. Retry with exponential backoff
        2. Fallback to cached data
        3. Degrade gracefully
        4. Skip and continue
        """
        layer = error_ctx.layer

        try:
            # Get retry configuration
            retry_config = self.retry_configs.get(layer, RetryConfig())

            # Wait before retry
            delay = retry_config.get_delay(error_ctx.retry_count)
            logger.info(f"Attempting recovery for layer {layer} after {delay:.2f}s delay")
            await asyncio.sleep(delay)

            # Try fallback handler if registered
            if layer in self.fallback_handlers:
                fallback_result = await self.fallback_handlers[layer](error_ctx)
                if fallback_result:
                    logger.info(f"Fallback recovery successful for layer {layer}")
                    return True

            # Generic recovery strategies
            if error_ctx.category == ErrorCategory.TIMEOUT:
                # For timeouts, just retry
                logger.info(f"Timeout recovery: retrying layer {layer}")
                return True

            elif error_ctx.category == ErrorCategory.INTEGRATION:
                # For integration errors, check circuit breaker
                logger.info(f"Integration recovery: checking service availability")
                return False  # Require manual intervention

            elif error_ctx.category == ErrorCategory.DATA:
                # For data errors, skip and continue
                logger.info(f"Data recovery: skipping invalid data in layer {layer}")
                return True

            return False

        except Exception as e:
            logger.error(f"Recovery attempt failed for layer {layer}: {e}")
            return False

    async def _send_alert(self, error_ctx: ErrorContext):
        """Send alert to Slack for critical errors"""
        try:
            # This would integrate with slack-block-mcp
            alert_message = {
                'channel': '#synapse-alerts',
                'severity': error_ctx.severity.value,
                'layer': error_ctx.layer,
                'layer_name': error_ctx.layer_name,
                'error_type': error_ctx.error_type,
                'error_message': error_ctx.error_message[:200],
                'timestamp': error_ctx.timestamp.isoformat()
            }

            logger.warning(f"ALERT: {json.dumps(alert_message, indent=2)}")

            # TODO: Integrate with actual Slack MCP when called by agent
            # await slack_client.post_message(alert_message)

        except Exception as e:
            logger.error(f"Failed to send alert: {e}")

    async def _send_cascade_alert(self, cascade_errors: List[ErrorContext]):
        """Send alert for error cascade"""
        try:
            layers_affected = sorted(set(e.layer for e in cascade_errors))

            alert_message = {
                'channel': '#synapse-alerts',
                'alert_type': 'CASCADE',
                'severity': 'CRITICAL',
                'layers_affected': layers_affected,
                'error_count': len(cascade_errors),
                'time_window': '60s',
                'timestamp': datetime.utcnow().isoformat()
            }

            logger.critical(f"CASCADE ALERT: {json.dumps(alert_message, indent=2)}")

            # TODO: Integrate with actual Slack MCP

        except Exception as e:
            logger.error(f"Failed to send cascade alert: {e}")

    def _cleanup_old_errors(self):
        """Cleanup old errors to prevent memory growth"""
        cutoff_time = datetime.utcnow() - timedelta(hours=self.cleanup_interval_hours)

        # Remove old errors
        self.error_history = [
            e for e in self.error_history
            if e.timestamp > cutoff_time
        ]

        # Rebuild indices
        self.error_index = {e.error_id: e for e in self.error_history}
        self.layer_errors.clear()
        self.category_errors.clear()

        for error in self.error_history:
            self.layer_errors[error.layer].append(error)
            self.category_errors[error.category].append(error)

        logger.info(f"Cleaned up old errors, retained {len(self.error_history)} errors")

    def register_fallback_handler(self, layer: int, handler: Callable):
        """Register fallback handler for specific layer"""
        self.fallback_handlers[layer] = handler
        logger.info(f"Registered fallback handler for layer {layer}")

    def get_error_stats(self) -> Dict[str, Any]:
        """Get comprehensive error statistics"""
        total_errors = len(self.error_history)

        # Calculate recovery rate
        recovery_attempted = sum(1 for e in self.error_history if e.recovery_attempted)
        recovery_successful = sum(1 for e in self.error_history if e.recovery_success)
        recovery_rate = (recovery_successful / recovery_attempted * 100) if recovery_attempted > 0 else 0

        # Layer statistics
        layer_stats = {}
        for layer in range(1, 16):
            layer_errors = self.layer_errors.get(layer, [])
            layer_stats[layer] = {
                'error_count': len(layer_errors),
                'severity_distribution': Counter(e.severity.value for e in layer_errors),
                'category_distribution': Counter(e.category.value for e in layer_errors)
            }

        # Circuit breaker status
        circuit_status = {
            name: {
                'state': cb.state.value,
                'failure_count': cb.failure_count,
                'success_count': cb.success_count
            }
            for name, cb in self.circuit_breakers.items()
        }

        return {
            'total_errors': total_errors,
            'recovery_rate_percent': round(recovery_rate, 2),
            'errors_by_severity': Counter(e.severity.value for e in self.error_history),
            'errors_by_category': Counter(e.category.value for e in self.error_history),
            'errors_by_layer': dict(self.error_count_by_layer),
            'layer_statistics': layer_stats,
            'circuit_breakers': circuit_status,
            'cascade_patterns_detected': len(self.cascade_patterns),
            'last_cleanup': self.last_cleanup.isoformat()
        }

    async def health_check(self) -> Dict[str, Any]:
        """Perform health check of error coordination system"""
        # Check for recent critical errors
        recent_critical = [
            e for e in self.error_history
            if e.severity == ErrorSeverity.CRITICAL
            and (datetime.utcnow() - e.timestamp).total_seconds() < 3600
        ]

        # Check circuit breaker states
        open_circuits = [
            name for name, cb in self.circuit_breakers.items()
            if cb.state == CircuitState.OPEN
        ]

        # Calculate error rate (errors per minute)
        recent_errors = [
            e for e in self.error_history
            if (datetime.utcnow() - e.timestamp).total_seconds() < 60
        ]
        error_rate = len(recent_errors)

        health_status = {
            'status': 'healthy',
            'critical_errors_1h': len(recent_critical),
            'open_circuits': open_circuits,
            'error_rate_per_minute': error_rate,
            'total_errors': len(self.error_history)
        }

        # Determine overall status
        if len(recent_critical) > 0 or len(open_circuits) > 3:
            health_status['status'] = 'degraded'

        if len(recent_critical) > 5 or error_rate > 20:
            health_status['status'] = 'unhealthy'

        return health_status


# Global error coordinator instance
error_coordinator = ErrorCoordinator()


async def get_error_coordinator() -> ErrorCoordinator:
    """Get global error coordinator instance"""
    return error_coordinator
