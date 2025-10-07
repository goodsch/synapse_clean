"""
BaseIngester unit test configuration.

All fixtures are centralized in:
- tests/conftest.py (core fixtures)
- tests/fixtures/mock_fixtures.py (mocks)
- tests/fixtures/test_data_fixtures.py (sample data)
"""

import pytest
from enum import Enum


class IngestionSource(Enum):
    """Supported ingestion sources for testing."""
    CALIBRE = "calibre"
    READEST = "readest"
    LOGSEQ = "logseq"
    WEB_CLIPPER = "web_clipper"
