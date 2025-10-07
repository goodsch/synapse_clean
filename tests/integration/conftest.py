"""
Pytest configuration for integration tests.

Integration-specific markers only.
All fixtures are centralized in tests/conftest.py
"""

import pytest


# Integration-specific markers
def pytest_configure(config):
    """Configure integration test markers"""
    config.addinivalue_line(
        "markers",
        "postgres: PostgreSQL integration tests"
    )
    config.addinivalue_line(
        "markers",
        "neo4j: Neo4j integration tests"
    )
    config.addinivalue_line(
        "markers",
        "qdrant: Qdrant integration tests"
    )
    config.addinivalue_line(
        "markers",
        "consistency: Cross-database consistency tests"
    )
