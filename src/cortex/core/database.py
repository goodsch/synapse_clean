"""
Database Utilities for Synapse Cortex

Provides async session management, connection pooling, and health checks
for PostgreSQL, Neo4j, Qdrant, and Redis databases.
"""

import os
import logging
from contextlib import asynccontextmanager
from typing import AsyncGenerator, Dict, Any, Optional

from sqlalchemy.ext.asyncio import (
    create_async_engine,
    AsyncSession,
    async_sessionmaker,
)
from sqlalchemy.pool import NullPool, QueuePool
from sqlalchemy import text
from neo4j import AsyncGraphDatabase, AsyncDriver
from qdrant_client import AsyncQdrantClient
from redis.asyncio import Redis, ConnectionPool
import asyncpg

logger = logging.getLogger(__name__)

# ==================== Configuration ====================

def get_postgres_url() -> str:
    """Get PostgreSQL connection URL from environment"""
    # Use DATABASE_URL if available (preferred)
    database_url = os.getenv("DATABASE_URL")
    if database_url:
        # Ensure it uses asyncpg driver
        if database_url.startswith("postgresql://"):
            database_url = database_url.replace("postgresql://", "postgresql+asyncpg://", 1)
        return database_url

    # Fall back to constructing from individual variables
    password = os.getenv("DB_PASSWORD", "cortex_secure_2024")
    host = os.getenv("POSTGRES_HOST", "postgres")
    port = os.getenv("POSTGRES_PORT", "5432")
    database = os.getenv("POSTGRES_DB", "synapse")
    user = os.getenv("POSTGRES_USER", "cortex")

    return f"postgresql+asyncpg://{user}:{password}@{host}:{port}/{database}"


def get_neo4j_config() -> Dict[str, Any]:
    """Get Neo4j connection configuration from environment"""
    return {
        "uri": os.getenv("NEO4J_URI", "bolt://neo4j:7687"),
        "auth": (
            os.getenv("NEO4J_USER", "neo4j"),
            os.getenv("NEO4J_PASSWORD", "neo4j_secure_2024")
        )
    }


def get_qdrant_config() -> Dict[str, Any]:
    """Get Qdrant connection configuration from environment"""
    return {
        "host": os.getenv("QDRANT_HOST", "qdrant"),
        "port": int(os.getenv("QDRANT_PORT", "6333")),
        "grpc_port": int(os.getenv("QDRANT_GRPC_PORT", "6334")),
        "prefer_grpc": True,
    }


def get_redis_config() -> Dict[str, Any]:
    """Get Redis connection configuration from environment"""
    password = os.getenv("REDIS_PASSWORD", "")
    host = os.getenv("REDIS_HOST", "redis")
    port = int(os.getenv("REDIS_PORT", "6379"))

    config = {
        "host": host,
        "port": port,
        "decode_responses": True,
        "max_connections": 50,
    }

    # Only add password if it's not empty
    if password:
        config["password"] = password

    return config


# ==================== PostgreSQL ====================

class DatabaseManager:
    """Centralized database connection manager"""

    def __init__(self):
        self.engine = None
        self.session_factory = None
        self.neo4j_driver: Optional[AsyncDriver] = None
        self.qdrant_client: Optional[AsyncQdrantClient] = None
        self.redis_pool: Optional[ConnectionPool] = None

    async def init_postgres(self):
        """Initialize PostgreSQL async engine and session factory"""
        if self.engine:
            return

        try:
            # For async engines, use AsyncAdaptedQueuePool or NullPool
            from sqlalchemy.pool import AsyncAdaptedQueuePool

            self.engine = create_async_engine(
                get_postgres_url(),
                poolclass=AsyncAdaptedQueuePool,
                pool_size=20,
                max_overflow=40,
                pool_pre_ping=True,
                pool_recycle=3600,
                echo=os.getenv("SQL_ECHO", "false").lower() == "true",
            )

            self.session_factory = async_sessionmaker(
                self.engine,
                class_=AsyncSession,
                expire_on_commit=False,
            )

            logger.info("PostgreSQL engine initialized successfully")
        except Exception as e:
            logger.error(f"Failed to initialize PostgreSQL: {e}")
            raise

    async def init_neo4j(self):
        """Initialize Neo4j async driver"""
        if self.neo4j_driver:
            return

        try:
            config = get_neo4j_config()
            self.neo4j_driver = AsyncGraphDatabase.driver(
                config["uri"],
                auth=config["auth"],
                max_connection_lifetime=3600,
                max_connection_pool_size=50,
                connection_acquisition_timeout=60,
            )

            # Verify connectivity
            await self.neo4j_driver.verify_connectivity()
            logger.info("Neo4j driver initialized successfully")
        except Exception as e:
            logger.warning(f"Neo4j not available: {e}. Some features will be disabled.")
            self.neo4j_driver = None

    async def init_qdrant(self):
        """Initialize Qdrant async client"""
        if self.qdrant_client:
            return

        try:
            config = get_qdrant_config()
            self.qdrant_client = AsyncQdrantClient(
                host=config["host"],
                port=config["port"],
                grpc_port=config["grpc_port"],
                prefer_grpc=config["prefer_grpc"],
                timeout=30,
            )

            # Verify connectivity
            collections = await self.qdrant_client.get_collections()
            logger.info(f"Qdrant client initialized with {len(collections.collections)} collections")
        except Exception as e:
            logger.warning(f"Qdrant not available: {e}. Vector search features will be disabled.")
            self.qdrant_client = None

    async def init_redis(self):
        """Initialize Redis connection pool"""
        if self.redis_pool:
            return

        try:
            config = get_redis_config()
            pool_config = {
                "host": config["host"],
                "port": config["port"],
                "decode_responses": config["decode_responses"],
                "max_connections": config["max_connections"],
            }
            # Only add password if present
            if "password" in config:
                pool_config["password"] = config["password"]

            self.redis_pool = ConnectionPool(**pool_config)

            # Verify connectivity
            redis = Redis(connection_pool=self.redis_pool)
            await redis.ping()
            await redis.close()

            logger.info("Redis connection pool initialized successfully")
        except Exception as e:
            logger.error(f"Failed to initialize Redis: {e}")
            raise

    async def close_all(self):
        """Close all database connections gracefully"""
        errors = []

        # Close PostgreSQL
        if self.engine:
            try:
                await self.engine.dispose()
                logger.info("PostgreSQL engine disposed")
            except Exception as e:
                errors.append(f"PostgreSQL: {e}")

        # Close Neo4j
        if self.neo4j_driver:
            try:
                await self.neo4j_driver.close()
                logger.info("Neo4j driver closed")
            except Exception as e:
                errors.append(f"Neo4j: {e}")

        # Close Qdrant (no explicit close needed)
        if self.qdrant_client:
            try:
                await self.qdrant_client.close()
                logger.info("Qdrant client closed")
            except Exception as e:
                errors.append(f"Qdrant: {e}")

        # Close Redis
        if self.redis_pool:
            try:
                await self.redis_pool.disconnect()
                logger.info("Redis pool disconnected")
            except Exception as e:
                errors.append(f"Redis: {e}")

        if errors:
            logger.error(f"Errors during shutdown: {'; '.join(errors)}")


# Global database manager instance
db_manager = DatabaseManager()


# ==================== Session Management ====================

@asynccontextmanager
async def get_db_session() -> AsyncGenerator[AsyncSession, None]:
    """
    Async context manager for PostgreSQL database sessions.

    Usage:
        async with get_db_session() as session:
            result = await session.execute(query)
            await session.commit()
    """
    if not db_manager.session_factory:
        await db_manager.init_postgres()

    async with db_manager.session_factory() as session:
        try:
            yield session
            await session.commit()
        except Exception as e:
            await session.rollback()
            logger.error(f"Database session error: {e}")
            raise
        finally:
            await session.close()


def get_neo4j_driver() -> AsyncDriver:
    """
    Get Neo4j async driver instance.

    Usage:
        driver = get_neo4j_driver()
        async with driver.session() as session:
            result = await session.run(query)
    """
    if not db_manager.neo4j_driver:
        raise RuntimeError("Neo4j driver not initialized. Call init_databases() first.")
    return db_manager.neo4j_driver


def get_qdrant_client() -> AsyncQdrantClient:
    """
    Get Qdrant async client instance.

    Usage:
        client = get_qdrant_client()
        results = await client.search(...)
    """
    if not db_manager.qdrant_client:
        raise RuntimeError("Qdrant client not initialized. Call init_databases() first.")
    return db_manager.qdrant_client


async def get_redis_client() -> Redis:
    """
    Get Redis client from connection pool.

    Usage:
        redis = await get_redis_client()
        await redis.set("key", "value")
        await redis.close()
    """
    if not db_manager.redis_pool:
        await db_manager.init_redis()
    return Redis(connection_pool=db_manager.redis_pool)


# ==================== Initialization & Cleanup ====================

async def init_databases():
    """Initialize all database connections"""
    logger.info("Initializing all database connections...")
    await db_manager.init_postgres()
    await db_manager.init_neo4j()
    await db_manager.init_qdrant()
    await db_manager.init_redis()
    logger.info("All databases initialized successfully")


async def close_databases():
    """Close all database connections gracefully"""
    logger.info("Closing all database connections...")
    await db_manager.close_all()
    logger.info("All databases closed")


# ==================== Health Checks ====================

async def health_check() -> Dict[str, Any]:
    """
    Perform health checks on all databases.

    Returns:
        Dictionary with health status for each database
    """
    health = {
        "postgres": {"status": "unknown", "error": None},
        "neo4j": {"status": "unknown", "error": None},
        "qdrant": {"status": "unknown", "error": None},
        "redis": {"status": "unknown", "error": None},
    }

    # Check PostgreSQL
    try:
        async with get_db_session() as session:
            await session.execute(text("SELECT 1"))
        health["postgres"]["status"] = "healthy"
    except Exception as e:
        health["postgres"]["status"] = "unhealthy"
        health["postgres"]["error"] = str(e)
        logger.error(f"PostgreSQL health check failed: {e}")

    # Check Neo4j
    try:
        driver = get_neo4j_driver()
        async with driver.session() as session:
            await session.run("RETURN 1")
        health["neo4j"]["status"] = "healthy"
    except Exception as e:
        health["neo4j"]["status"] = "unhealthy"
        health["neo4j"]["error"] = str(e)
        logger.error(f"Neo4j health check failed: {e}")

    # Check Qdrant
    try:
        client = get_qdrant_client()
        await client.get_collections()
        health["qdrant"]["status"] = "healthy"
    except Exception as e:
        health["qdrant"]["status"] = "unhealthy"
        health["qdrant"]["error"] = str(e)
        logger.error(f"Qdrant health check failed: {e}")

    # Check Redis
    try:
        redis = await get_redis_client()
        await redis.ping()
        await redis.close()
        health["redis"]["status"] = "healthy"
    except Exception as e:
        health["redis"]["status"] = "unhealthy"
        health["redis"]["error"] = str(e)
        logger.error(f"Redis health check failed: {e}")

    # Overall health status
    all_healthy = all(db["status"] == "healthy" for db in health.values())
    health["overall"] = "healthy" if all_healthy else "degraded"

    return health


# ==================== Transaction Utilities ====================

@asynccontextmanager
async def transaction() -> AsyncGenerator[AsyncSession, None]:
    """
    Async context manager for explicit transaction handling.

    Usage:
        async with transaction() as tx:
            # All operations in this block are in a single transaction
            await tx.execute(query1)
            await tx.execute(query2)
            # Auto-commits on success, rolls back on exception
    """
    async with get_db_session() as session:
        async with session.begin():
            yield session