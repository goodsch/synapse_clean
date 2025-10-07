"""
Cortex Configuration Module

Central configuration for Synapse Cortex including database connections,
ingestion sources, quality scoring, and processing parameters.
"""

import os
from typing import Dict, Any
from pathlib import Path

from .ingestion_sources import (
    IngestionSource,
    SourceConfig,
    DEFAULT_SOURCE_CONFIGS,
    get_source_config,
)


# ==================== Environment ====================

def get_env(key: str, default: Any = None, cast_type: type = str) -> Any:
    """
    Get environment variable with type casting.

    Args:
        key: Environment variable name
        default: Default value if not set
        cast_type: Type to cast value to

    Returns:
        Environment variable value cast to specified type
    """
    value = os.getenv(key, default)
    if value is None:
        return None

    try:
        if cast_type == bool:
            return str(value).lower() in ('true', '1', 'yes', 'on')
        return cast_type(value)
    except (ValueError, TypeError):
        return default


# ==================== Database Configuration ====================

# PostgreSQL
POSTGRES_HOST = get_env("POSTGRES_HOST", "postgres")
POSTGRES_PORT = get_env("POSTGRES_PORT", 5432, int)
POSTGRES_DB = get_env("POSTGRES_DB", "synapse")
POSTGRES_USER = get_env("POSTGRES_USER", "cortex")
POSTGRES_PASSWORD = get_env("DB_PASSWORD", "cortex_secure_2024")

# Neo4j
NEO4J_URI = get_env("NEO4J_URI", "bolt://neo4j:7687")
NEO4J_USER = get_env("NEO4J_USER", "neo4j")
NEO4J_PASSWORD = get_env("NEO4J_PASSWORD", "synapse_graph_2024")

# Qdrant
QDRANT_HOST = get_env("QDRANT_HOST", "qdrant")
QDRANT_PORT = get_env("QDRANT_PORT", 6333, int)
QDRANT_GRPC_PORT = get_env("QDRANT_GRPC_PORT", 6334, int)
QDRANT_PREFER_GRPC = get_env("QDRANT_PREFER_GRPC", True, bool)

# Redis
REDIS_HOST = get_env("REDIS_HOST", "redis")
REDIS_PORT = get_env("REDIS_PORT", 6379, int)
REDIS_PASSWORD = get_env("REDIS_PASSWORD", "")


# ==================== Karakeep Integration Configuration ====================

# Connection settings
KARAKEEP_API_URL = get_env("KARAKEEP_API_URL", None)
KARAKEEP_API_KEY = get_env("KARAKEEP_API_KEY", None)

# Synchronization settings
KARAKEEP_SYNC_ENABLED = get_env("KARAKEEP_SYNC_ENABLED", True, bool)
KARAKEEP_AUTO_SYNC_INTERVAL = get_env("KARAKEEP_AUTO_SYNC_INTERVAL", 3600, int)
KARAKEEP_DEFAULT_CRITERIA = get_env("KARAKEEP_DEFAULT_CRITERIA", "favourited_only")

# Quality and filtering settings
KARAKEEP_MIN_QUALITY_SCORE = get_env("KARAKEEP_MIN_QUALITY_SCORE", 0.5, float)
KARAKEEP_MIN_CONTENT_LENGTH = get_env("KARAKEEP_MIN_CONTENT_LENGTH", 500, int)
KARAKEEP_REQUIRE_AI_SUMMARY = get_env("KARAKEEP_REQUIRE_AI_SUMMARY", False, bool)

# Content type filters
KARAKEEP_ALLOWED_CONTENT_TYPES = get_env("KARAKEEP_ALLOWED_CONTENT_TYPES", "link,text,asset").split(",")
KARAKEEP_ALLOWED_ASSET_TYPES = get_env("KARAKEEP_ALLOWED_ASSET_TYPES", "pdf,image").split(",")

# Tag and list filtering
KARAKEEP_REQUIRED_TAGS = get_env("KARAKEEP_REQUIRED_TAGS", "")
KARAKEEP_EXCLUDED_TAGS = get_env("KARAKEEP_EXCLUDED_TAGS", "")
KARAKEEP_ALLOWED_LISTS = get_env("KARAKEEP_ALLOWED_LISTS", "")

# Date and time filters
KARAKEEP_SYNC_SINCE_DAYS = get_env("KARAKEEP_SYNC_SINCE_DAYS", 30, int)
KARAKEEP_EXCLUDE_OLDER_THAN_DAYS = get_env("KARAKEEP_EXCLUDE_OLDER_THAN_DAYS", 365, int)

# Processing settings
KARAKEEP_BATCH_SIZE = get_env("KARAKEEP_BATCH_SIZE", 50, int)
KARAKEEP_MAX_CONCURRENT_REQUESTS = get_env("KARAKEEP_MAX_CONCURRENT_REQUESTS", 5, int)
KARAKEEP_REQUEST_TIMEOUT = get_env("KARAKEEP_REQUEST_TIMEOUT", 30, int)

# Ingestion priority
KARAKEEP_DEFAULT_PRIORITY = get_env("KARAKEEP_DEFAULT_PRIORITY", "medium")

# Caching and performance
KARAKEEP_ENABLE_CACHING = get_env("KARAKEEP_ENABLE_CACHING", True, bool)
KARAKEEP_CACHE_TTL = get_env("KARAKEEP_CACHE_TTL", 300, int)

# Logging and debugging
KARAKEEP_LOG_LEVEL = get_env("KARAKEEP_LOG_LEVEL", "INFO")
KARAKEEP_LOG_API_REQUESTS = get_env("KARAKEEP_LOG_API_REQUESTS", False, bool)


# ==================== Ingestion Source Configuration ====================

# Ingestion source settings
INGESTION_SOURCES: Dict[str, SourceConfig] = DEFAULT_SOURCE_CONFIGS.copy()

# Update from environment if needed
for source_name in INGESTION_SOURCES.keys():
    env_enabled = get_env(f"INGESTION_{source_name.upper()}_ENABLED", None, bool)
    if env_enabled is not None:
        INGESTION_SOURCES[source_name].enabled = env_enabled

    env_threshold = get_env(f"INGESTION_{source_name.upper()}_QUALITY_THRESHOLD", None, float)
    if env_threshold is not None:
        INGESTION_SOURCES[source_name].quality_threshold = env_threshold


# ==================== Quality Scoring Configuration ====================

# Minimum quality score for document acceptance
MIN_QUALITY_SCORE = get_env("MIN_QUALITY_SCORE", 0.5, float)

# Quality score weights for different aspects
QUALITY_WEIGHTS = {
    "completeness": get_env("QUALITY_WEIGHT_COMPLETENESS", 0.3, float),
    "readability": get_env("QUALITY_WEIGHT_READABILITY", 0.25, float),
    "structure": get_env("QUALITY_WEIGHT_STRUCTURE", 0.25, float),
    "metadata_richness": get_env("QUALITY_WEIGHT_METADATA", 0.2, float),
}

# Content length thresholds for quality assessment
CONTENT_LENGTH_THRESHOLDS = {
    "minimum": get_env("CONTENT_LENGTH_MIN", 100, int),
    "low": get_env("CONTENT_LENGTH_LOW", 500, int),
    "medium": get_env("CONTENT_LENGTH_MEDIUM", 2000, int),
}


# ==================== Hierarchy Configuration ====================

# Maximum hierarchy depth for document organization
MAX_HIERARCHY_DEPTH = get_env("MAX_HIERARCHY_DEPTH", 10, int)

# Hierarchy path separator
HIERARCHY_SEPARATOR = get_env("HIERARCHY_SEPARATOR", "/")

# Include source in hierarchical path
HIERARCHY_INCLUDE_SOURCE = get_env("HIERARCHY_INCLUDE_SOURCE", True, bool)

# Include category in hierarchical path
HIERARCHY_INCLUDE_CATEGORY = get_env("HIERARCHY_INCLUDE_CATEGORY", True, bool)


# ==================== Processing Configuration ====================

# Neural processing layers to enable (1-15)
ENABLED_PROCESSING_LAYERS = list(range(
    get_env("MIN_PROCESSING_LAYER", 1, int),
    get_env("MAX_PROCESSING_LAYER", 16, int)
))

# Cognee integration
COGNEE_ENABLED = get_env("COGNEE_ENABLED", True, bool)
COGNEE_MIN_LAYER = get_env("COGNEE_MIN_LAYER", 6, int)  # Start at layer 6

# Chunk size for document processing
CHUNK_SIZE = get_env("CHUNK_SIZE", 1000, int)
CHUNK_OVERLAP = get_env("CHUNK_OVERLAP", 200, int)

# Embedding model configuration
EMBEDDING_MODEL = get_env("EMBEDDING_MODEL", "sentence-transformers/all-MiniLM-L6-v2")
EMBEDDING_DIMENSION = get_env("EMBEDDING_DIMENSION", 384, int)


# ==================== Metadata Configuration ====================

# Standard metadata fields required for all documents
REQUIRED_METADATA_FIELDS = [
    "source_type",
    "quality_score",
    "hierarchical_path",
    "ingestion_source",
    "created_at",
]

# Optional metadata fields
OPTIONAL_METADATA_FIELDS = [
    "updated_at",
    "author",
    "title",
    "tags",
    "category",
]

# Metadata validation
VALIDATE_METADATA = get_env("VALIDATE_METADATA", True, bool)
STRICT_METADATA_VALIDATION = get_env("STRICT_METADATA_VALIDATION", False, bool)


# ==================== Storage Configuration ====================

# File storage paths
BASE_STORAGE_PATH = Path(get_env("BASE_STORAGE_PATH", "/app/data"))
DOCUMENT_STORAGE_PATH = BASE_STORAGE_PATH / "documents"
BACKUP_STORAGE_PATH = BASE_STORAGE_PATH / "backups"
TEMP_STORAGE_PATH = BASE_STORAGE_PATH / "temp"

# Create directories if they don't exist (only if base path is writable)
try:
    if BASE_STORAGE_PATH.exists() or BASE_STORAGE_PATH.parent.exists():
        for path in [DOCUMENT_STORAGE_PATH, BACKUP_STORAGE_PATH, TEMP_STORAGE_PATH]:
            path.mkdir(parents=True, exist_ok=True)
except (PermissionError, OSError):
    # Directory creation will be handled at runtime when needed
    pass


# ==================== API Configuration ====================

# API settings
API_HOST = get_env("API_HOST", "0.0.0.0")
API_PORT = get_env("API_PORT", 8000, int)
API_WORKERS = get_env("API_WORKERS", 4, int)

# CORS settings
CORS_ORIGINS = get_env("CORS_ORIGINS", "*").split(",")
CORS_CREDENTIALS = get_env("CORS_CREDENTIALS", True, bool)


# ==================== Logging Configuration ====================

LOG_LEVEL = get_env("LOG_LEVEL", "INFO")
LOG_FORMAT = get_env(
    "LOG_FORMAT",
    "%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)


# ==================== Helper Functions ====================

def get_ingestion_config(source_type: str) -> SourceConfig:
    """
    Get configuration for a specific ingestion source.

    Args:
        source_type: Name or enum value of ingestion source

    Returns:
        SourceConfig for the specified source

    Raises:
        ValueError: If source type is not recognized
    """
    # Handle enum or string
    if isinstance(source_type, IngestionSource):
        source_type = source_type.value

    if source_type not in INGESTION_SOURCES:
        raise ValueError(f"Unknown ingestion source: {source_type}")

    return INGESTION_SOURCES[source_type]


def is_source_enabled(source_type: str) -> bool:
    """
    Check if an ingestion source is enabled.

    Args:
        source_type: Name of ingestion source

    Returns:
        True if source is enabled, False otherwise
    """
    try:
        config = get_ingestion_config(source_type)
        return config.enabled
    except ValueError:
        return False


def get_quality_threshold(source_type: str) -> float:
    """
    Get quality threshold for a specific source.

    Args:
        source_type: Name of ingestion source

    Returns:
        Quality threshold (0-1)
    """
    try:
        config = get_ingestion_config(source_type)
        return config.quality_threshold
    except ValueError:
        return MIN_QUALITY_SCORE


def get_all_enabled_sources() -> Dict[str, SourceConfig]:
    """
    Get all enabled ingestion sources.

    Returns:
        Dict mapping source name to SourceConfig for enabled sources
    """
    return {
        name: config
        for name, config in INGESTION_SOURCES.items()
        if config.enabled
    }


def is_karakeep_configured() -> bool:
    """
    Check if Karakeep integration is configured.

    Returns:
        True if Karakeep API URL and key are set, False otherwise
    """
    return bool(KARAKEEP_API_URL and KARAKEEP_API_KEY)


def get_karakeep_config() -> Dict[str, Any]:
    """
    Get Karakeep configuration summary.

    Returns:
        Dict with Karakeep configuration (without sensitive data)
    """
    return {
        "api_url": KARAKEEP_API_URL,
        "configured": is_karakeep_configured(),
        "sync_enabled": KARAKEEP_SYNC_ENABLED,
        "sync_interval": KARAKEEP_AUTO_SYNC_INTERVAL,
        "default_criteria": KARAKEEP_DEFAULT_CRITERIA,
        "quality_threshold": KARAKEEP_MIN_QUALITY_SCORE,
        "min_content_length": KARAKEEP_MIN_CONTENT_LENGTH,
        "batch_size": KARAKEEP_BATCH_SIZE,
        "caching_enabled": KARAKEEP_ENABLE_CACHING,
    }


# ==================== Configuration Export ====================

class Settings:
    """
    Consolidated settings object for easy access to all configuration.

    This provides a single object that can be imported and used throughout
    the application, while maintaining backward compatibility with direct
    constant imports.
    """

    # Database settings
    postgres_host = POSTGRES_HOST
    postgres_port = POSTGRES_PORT
    postgres_db = POSTGRES_DB
    postgres_user = POSTGRES_USER
    postgres_password = POSTGRES_PASSWORD

    neo4j_uri = NEO4J_URI
    neo4j_user = NEO4J_USER
    neo4j_password = NEO4J_PASSWORD

    qdrant_host = QDRANT_HOST
    qdrant_port = QDRANT_PORT
    qdrant_grpc_port = QDRANT_GRPC_PORT
    qdrant_prefer_grpc = QDRANT_PREFER_GRPC

    redis_host = REDIS_HOST
    redis_port = REDIS_PORT
    redis_password = REDIS_PASSWORD

    # Karakeep settings
    karakeep_api_url = KARAKEEP_API_URL
    karakeep_api_key = KARAKEEP_API_KEY
    karakeep_sync_enabled = KARAKEEP_SYNC_ENABLED
    karakeep_auto_sync_interval = KARAKEEP_AUTO_SYNC_INTERVAL
    karakeep_default_criteria = KARAKEEP_DEFAULT_CRITERIA
    karakeep_min_quality_score = KARAKEEP_MIN_QUALITY_SCORE
    karakeep_min_content_length = KARAKEEP_MIN_CONTENT_LENGTH
    karakeep_require_ai_summary = KARAKEEP_REQUIRE_AI_SUMMARY
    karakeep_allowed_content_types = KARAKEEP_ALLOWED_CONTENT_TYPES
    karakeep_allowed_asset_types = KARAKEEP_ALLOWED_ASSET_TYPES
    karakeep_required_tags = KARAKEEP_REQUIRED_TAGS
    karakeep_excluded_tags = KARAKEEP_EXCLUDED_TAGS
    karakeep_allowed_lists = KARAKEEP_ALLOWED_LISTS
    karakeep_sync_since_days = KARAKEEP_SYNC_SINCE_DAYS
    karakeep_exclude_older_than_days = KARAKEEP_EXCLUDE_OLDER_THAN_DAYS
    karakeep_batch_size = KARAKEEP_BATCH_SIZE
    karakeep_max_concurrent_requests = KARAKEEP_MAX_CONCURRENT_REQUESTS
    karakeep_request_timeout = KARAKEEP_REQUEST_TIMEOUT
    karakeep_default_priority = KARAKEEP_DEFAULT_PRIORITY
    karakeep_enable_caching = KARAKEEP_ENABLE_CACHING
    karakeep_cache_ttl = KARAKEEP_CACHE_TTL
    karakeep_log_level = KARAKEEP_LOG_LEVEL
    karakeep_log_api_requests = KARAKEEP_LOG_API_REQUESTS

    # Quality scoring
    min_quality_score = MIN_QUALITY_SCORE
    quality_weights = QUALITY_WEIGHTS
    content_length_thresholds = CONTENT_LENGTH_THRESHOLDS

    # Hierarchy
    max_hierarchy_depth = MAX_HIERARCHY_DEPTH
    hierarchy_separator = HIERARCHY_SEPARATOR
    hierarchy_include_source = HIERARCHY_INCLUDE_SOURCE
    hierarchy_include_category = HIERARCHY_INCLUDE_CATEGORY

    # Processing
    enabled_processing_layers = ENABLED_PROCESSING_LAYERS
    cognee_enabled = COGNEE_ENABLED
    cognee_min_layer = COGNEE_MIN_LAYER
    chunk_size = CHUNK_SIZE
    chunk_overlap = CHUNK_OVERLAP
    embedding_model = EMBEDDING_MODEL
    embedding_dimension = EMBEDDING_DIMENSION

    # Storage
    base_storage_path = BASE_STORAGE_PATH
    document_storage_path = DOCUMENT_STORAGE_PATH
    backup_storage_path = BACKUP_STORAGE_PATH
    temp_storage_path = TEMP_STORAGE_PATH

    # API
    api_host = API_HOST
    api_port = API_PORT
    api_workers = API_WORKERS
    cors_origins = CORS_ORIGINS
    cors_credentials = CORS_CREDENTIALS

    # Logging
    log_level = LOG_LEVEL
    log_format = LOG_FORMAT


# Create singleton settings instance
settings = Settings()


def get_config_summary() -> Dict[str, Any]:
    """
    Get summary of current configuration.

    Returns:
        Dict with configuration summary
    """
    return {
        "database": {
            "postgres": {
                "host": POSTGRES_HOST,
                "port": POSTGRES_PORT,
                "database": POSTGRES_DB,
            },
            "neo4j": {
                "uri": NEO4J_URI,
            },
            "qdrant": {
                "host": QDRANT_HOST,
                "port": QDRANT_PORT,
                "grpc_port": QDRANT_GRPC_PORT,
            },
            "redis": {
                "host": REDIS_HOST,
                "port": REDIS_PORT,
            }
        },
        "ingestion": {
            "enabled_sources": [
                name for name, config in INGESTION_SOURCES.items()
                if config.enabled
            ],
            "min_quality_score": MIN_QUALITY_SCORE,
            "max_hierarchy_depth": MAX_HIERARCHY_DEPTH,
        },
        "processing": {
            "enabled_layers": ENABLED_PROCESSING_LAYERS,
            "cognee_enabled": COGNEE_ENABLED,
            "chunk_size": CHUNK_SIZE,
            "embedding_model": EMBEDDING_MODEL,
        },
        "api": {
            "host": API_HOST,
            "port": API_PORT,
            "workers": API_WORKERS,
        },
        "karakeep": get_karakeep_config() if is_karakeep_configured() else None,
    }
