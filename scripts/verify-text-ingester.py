#!/usr/bin/env python3
"""
Quick verification script for Text Ingester functionality

Tests core features without database dependencies.
"""

import asyncio
import tempfile
from pathlib import Path
import sys
import os

# Add src to path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'src'))

from cortex.ingestion.text import TextIngester
from cortex.core.ingestion_sources import IngestionSource


async def test_basic_functionality():
    """Test basic text ingester functionality"""
    print("=" * 60)
    print("Text Ingester Verification")
    print("=" * 60)

    ingester = TextIngester(
        chunk_size=512,
        chunk_overlap=50,
        enable_hierarchical_chunking=True,
    )

    # Test 1: Encoding detection
    print("\n1. Testing encoding detection...")
    with tempfile.NamedTemporaryFile(mode='w', suffix='.txt', delete=False, encoding='utf-8') as f:
        f.write("Hello World! UTF-8 encoding test.")
        temp_file = f.name

    try:
        encoding = await ingester._detect_encoding(temp_file)
        print(f"   ✓ Detected encoding: {encoding}")
        assert encoding in ['utf-8', 'UTF-8', 'ascii', 'ASCII']
    finally:
        os.unlink(temp_file)

    # Test 2: File content reading
    print("\n2. Testing file content reading...")
    with tempfile.NamedTemporaryFile(mode='w', suffix='.txt', delete=False, encoding='utf-8') as f:
        test_content = "This is test content.\nLine 2.\nLine 3."
        f.write(test_content)
        temp_file = f.name

    try:
        content = await ingester._read_file_content(temp_file, 'utf-8')
        print(f"   ✓ Read {len(content)} characters")
        assert test_content in content
    finally:
        os.unlink(temp_file)

    # Test 3: Title extraction from Markdown
    print("\n3. Testing Markdown title extraction...")
    with tempfile.NamedTemporaryFile(mode='w', suffix='.md', delete=False, encoding='utf-8') as f:
        md_content = "# My Document Title\n\nBody content here."
        f.write(md_content)
        temp_file = f.name

    try:
        content = Path(temp_file).read_text()
        file_path = Path(temp_file)
        title = await ingester._extract_title(content, file_path, {})
        print(f"   ✓ Extracted title: '{title}'")
        assert title == "My Document Title"
    finally:
        os.unlink(temp_file)

    # Test 4: Validation
    print("\n4. Testing source validation...")
    with tempfile.NamedTemporaryFile(mode='w', suffix='.txt', delete=False, encoding='utf-8') as f:
        f.write("Valid content")
        temp_file = f.name

    try:
        data = {'file_path': temp_file}
        result = await ingester.validate_source(IngestionSource.LOCAL_FILE, data)
        print(f"   ✓ Validation passed: {result}")
        assert result is True
    finally:
        os.unlink(temp_file)

    # Test 5: Multiple encodings
    print("\n5. Testing multiple encoding support...")
    encodings_tested = []

    # UTF-8
    with tempfile.NamedTemporaryFile(mode='w', suffix='.txt', delete=False, encoding='utf-8') as f:
        f.write("UTF-8 test")
        temp_file = f.name
    try:
        content = await ingester._read_file_content(temp_file, 'utf-8')
        encodings_tested.append('UTF-8')
    finally:
        os.unlink(temp_file)

    # Latin-1
    with tempfile.NamedTemporaryFile(mode='wb', suffix='.txt', delete=False) as f:
        f.write("Café résumé".encode('latin-1'))
        temp_file = f.name
    try:
        content = await ingester._read_file_content(temp_file, 'latin-1')
        encodings_tested.append('Latin-1')
    finally:
        os.unlink(temp_file)

    print(f"   ✓ Tested encodings: {', '.join(encodings_tested)}")

    # Test 6: Large file streaming
    print("\n6. Testing large file streaming...")
    with tempfile.NamedTemporaryFile(mode='w', suffix='.txt', delete=False, encoding='utf-8') as f:
        # 6MB file
        large_content = "x" * (6 * 1024 * 1024)
        f.write(large_content)
        temp_file = f.name

    try:
        content = await ingester._read_file_content(temp_file, 'utf-8')
        print(f"   ✓ Streamed {len(content)} bytes")
        assert len(content) == len(large_content)
    finally:
        os.unlink(temp_file)

    # Test 7: Supported extensions
    print("\n7. Testing supported extensions...")
    for ext in ['.txt', '.md', '.markdown', '.text', '.rst']:
        with tempfile.NamedTemporaryFile(mode='w', suffix=ext, delete=False, encoding='utf-8') as f:
            f.write("Content")
            temp_file = f.name

        try:
            data = {'file_path': temp_file}
            result = await ingester.validate_source(IngestionSource.LOCAL_FILE, data)
            assert result is True
        finally:
            os.unlink(temp_file)

    print(f"   ✓ All extensions supported: {', '.join(TextIngester.SUPPORTED_EXTENSIONS)}")

    print("\n" + "=" * 60)
    print("✓ All tests passed!")
    print("=" * 60)


if __name__ == '__main__':
    asyncio.run(test_basic_functionality())
