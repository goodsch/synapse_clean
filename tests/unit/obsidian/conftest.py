"""
Obsidian unit test configuration.

All fixtures are centralized in:
- tests/conftest.py (core fixtures)
- tests/fixtures/obsidian_fixtures.py (Obsidian-specific)
- tests/fixtures/mock_fixtures.py (mocks)
"""

import pytest
import sys
from pathlib import Path

# Add project root to path
project_root = Path(__file__).parent.parent.parent.parent
sys.path.insert(0, str(project_root))
