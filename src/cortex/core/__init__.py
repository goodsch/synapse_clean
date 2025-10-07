"""
Cortex Core Utilities

Database connections, configuration, and shared utilities.
"""

from .database import (
    get_db_session,
    get_neo4j_driver,
    get_qdrant_client,
    get_redis_client,
    init_databases,
    close_databases,
    health_check,
    get_postgres_url,
    get_neo4j_config,
    get_qdrant_config,
    get_redis_config,
)
from .config import (
    get_ingestion_config,
    is_source_enabled,
    get_quality_threshold,
    get_all_enabled_sources,
    get_config_summary,
)
from .ingestion_sources import (
    IngestionSource,
    SourceConfig,
    QualityMetrics,
    HierarchyConfig,
    SourceMetadata,
    build_hierarchical_path,
    calculate_quality_score,
)

__all__ = [
    # Database
    "get_db_session",
    "get_neo4j_driver",
    "get_qdrant_client",
    "get_redis_client",
    "init_databases",
    "close_databases",
    "health_check",
    "get_postgres_url",
    "get_neo4j_config",
    "get_qdrant_config",
    "get_redis_config",
    # Configuration
    "get_ingestion_config",
    "is_source_enabled",
    "get_quality_threshold",
    "get_all_enabled_sources",
    "get_config_summary",
    # Ingestion sources
    "IngestionSource",
    "SourceConfig",
    "QualityMetrics",
    "HierarchyConfig",
    "SourceMetadata",
    "build_hierarchical_path",
    "calculate_quality_score",
]