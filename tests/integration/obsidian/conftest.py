"""
Obsidian integration test configuration.

All fixtures are centralized in:
- tests/conftest.py (core fixtures)  
- tests/fixtures/obsidian_fixtures.py (Obsidian-specific)
- tests/fixtures/mock_fixtures.py (mocks)

This file is kept for potential future Obsidian-specific configuration.
"""

import pytest
import sys
from pathlib import Path

# Add project root to path
project_root = Path(__file__).parent.parent.parent.parent
sys.path.insert(0, str(project_root))

from src.cortex.core.database import (
    get_db_session,
    get_qdrant_client,
    init_databases,
    close_databases
)
