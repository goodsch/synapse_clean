"""
Configuration settings for the Cortex Engine.
Handles environment variables and application settings.
"""
from functools import lru_cache
from typing import Optional, List
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class DatabaseSettings(BaseSettings):
    """Database configuration settings."""
    
    # PostgreSQL
    postgres_url: str = Field(
        default="postgresql+asyncpg://cortex:cortex@localhost:5432/synapse",
        description="PostgreSQL database URL"
    )
    
    # Neo4j
    neo4j_uri: str = Field(
        default="bolt://localhost:7687",
        description="Neo4j database URI"
    )
    neo4j_user: str = Field(default="neo4j", description="Neo4j username")
    neo4j_password: str = Field(default="password", description="Neo4j password")
    
    # Qdrant
    qdrant_url: str = Field(
        default="http://localhost:6333",
        description="Qdrant vector database URL"
    )
    qdrant_api_key: Optional[str] = Field(
        default=None, description="Qdrant API key"
    )
    
    # Redis
    redis_url: str = Field(
        default="redis://localhost:6379",
        description="Redis cache URL"
    )


class AISettings(BaseSettings):
    """AI/ML service configuration."""
    
    # OpenAI
    openai_api_key: Optional[str] = Field(
        default=None, description="OpenAI API key"
    )
    openai_model: str = Field(
        default="gpt-4-turbo-preview", description="Default OpenAI model"
    )
    
    # Anthropic
    anthropic_api_key: Optional[str] = Field(
        default=None, description="Anthropic API key"
    )
    anthropic_model: str = Field(
        default="claude-3-sonnet-20240229", description="Default Anthropic model"
    )
    
    # Embedding models
    embedding_model: str = Field(
        default="sentence-transformers/all-MiniLM-L6-v2",
        description="Sentence transformer model for embeddings"
    )
    
    # Cognee settings
    cognee_enabled: bool = Field(
        default=True, description="Enable Cognee neural processing"
    )


class ProcessingSettings(BaseSettings):
    """Content processing configuration."""
    
    # Chunking settings
    chunk_size: int = Field(default=1000, description="Default chunk size in tokens")
    chunk_overlap: int = Field(default=200, description="Chunk overlap in tokens")
    
    # Processing limits
    max_workers: int = Field(default=4, description="Maximum worker processes")
    processing_timeout: int = Field(
        default=300, description="Processing timeout in seconds"
    )
    max_file_size: int = Field(
        default=100 * 1024 * 1024, description="Maximum file size in bytes (100MB)"
    )
    
    # Taxonomy settings
    taxonomy_layers: int = Field(
        default=15, description="Number of taxonomy processing layers"
    )
    concept_confidence_threshold: float = Field(
        default=0.7, description="Minimum confidence for concept extraction"
    )
    
    # Quality settings
    min_quality_score: float = Field(
        default=0.5, description="Minimum quality score for content acceptance"
    )


class IntegrationSettings(BaseSettings):
    """External service integration settings."""
    
    # Calibre
    calibre_library_path: Optional[str] = Field(
        default=None, description="Path to Calibre library"
    )
    calibre_server_url: Optional[str] = Field(
        default="http://localhost:8080", description="Calibre content server URL"
    )
    
    # Firecrawl
    firecrawl_api_key: Optional[str] = Field(
        default=None, description="Firecrawl API key for web scraping"
    )
    
    # YouTube
    youtube_api_key: Optional[str] = Field(
        default=None, description="YouTube Data API key"
    )
    
    # LogSeq
    logseq_graph_path: Optional[str] = Field(
        default=None, description="Path to LogSeq graph directory"
    )


class SecuritySettings(BaseSettings):
    """Security and authentication settings."""
    
    secret_key: str = Field(
        default="your-secret-key-change-in-production",
        description="JWT secret key"
    )
    algorithm: str = Field(default="HS256", description="JWT algorithm")
    access_token_expire_minutes: int = Field(
        default=30, description="Access token expiration in minutes"
    )
    
    # CORS settings
    allowed_origins: List[str] = Field(
        default=["http://localhost:3000", "http://localhost:5173"],
        description="Allowed CORS origins"
    )
    allowed_methods: List[str] = Field(
        default=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        description="Allowed HTTP methods"
    )
    allowed_headers: List[str] = Field(
        default=["*"], description="Allowed headers"
    )


class MonitoringSettings(BaseSettings):
    """Monitoring and logging configuration."""
    
    log_level: str = Field(default="INFO", description="Logging level")
    enable_metrics: bool = Field(
        default=True, description="Enable Prometheus metrics"
    )
    sentry_dsn: Optional[str] = Field(
        default=None, description="Sentry DSN for error tracking"
    )
    
    # Health check settings
    health_check_interval: int = Field(
        default=30, description="Health check interval in seconds"
    )


class Settings(BaseSettings):
    """Main application settings."""
    
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore"
    )
    
    # Application metadata
    app_name: str = Field(default="Cortex Engine", description="Application name")
    app_version: str = Field(default="1.0.0", description="Application version")
    description: str = Field(
        default="AI-powered knowledge processing backend for Synapse",
        description="Application description"
    )
    
    # Environment
    environment: str = Field(default="development", description="Environment name")
    debug: bool = Field(default=True, description="Debug mode")
    
    # Server settings
    host: str = Field(default="0.0.0.0", description="Server host")
    port: int = Field(default=8000, description="Server port")
    reload: bool = Field(default=True, description="Auto-reload on changes")
    
    # Include nested settings
    database: DatabaseSettings = Field(default_factory=DatabaseSettings)
    ai: AISettings = Field(default_factory=AISettings)
    processing: ProcessingSettings = Field(default_factory=ProcessingSettings)
    integrations: IntegrationSettings = Field(default_factory=IntegrationSettings)
    security: SecuritySettings = Field(default_factory=SecuritySettings)
    monitoring: MonitoringSettings = Field(default_factory=MonitoringSettings)
    
    @property
    def is_production(self) -> bool:
        """Check if running in production environment."""
        return self.environment.lower() == "production"
    
    @property
    def docs_url(self) -> Optional[str]:
        """Return docs URL based on environment."""
        return None if self.is_production else "/docs"
    
    @property
    def redoc_url(self) -> Optional[str]:
        """Return ReDoc URL based on environment."""
        return None if self.is_production else "/redoc"


@lru_cache()
def get_settings() -> Settings:
    """Get cached settings instance."""
    return Settings()


# Convenience functions for accessing nested settings
def get_db_settings() -> DatabaseSettings:
    """Get database settings."""
    return get_settings().database


def get_ai_settings() -> AISettings:
    """Get AI settings."""
    return get_settings().ai


def get_processing_settings() -> ProcessingSettings:
    """Get processing settings."""
    return get_settings().processing


def get_integration_settings() -> IntegrationSettings:
    """Get integration settings."""
    return get_settings().integrations


def get_security_settings() -> SecuritySettings:
    """Get security settings."""
    return get_settings().security


def get_monitoring_settings() -> MonitoringSettings:
    """Get monitoring settings."""
    return get_settings().monitoring