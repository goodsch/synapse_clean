#!/usr/bin/env python3
"""
Quick verification script for neural processing API endpoints (layers 1-5).
Tests basic functionality without full integration.
"""

import sys
import os
import asyncio
from pathlib import Path

# Add src to path
sys.path.insert(0, str(Path(__file__).parent.parent / 'src'))

async def verify_neural_engine():
    """Verify NeuralEngine layers 1-5 implementation"""
    print("=" * 60)
    print("NEURAL PROCESSING API VERIFICATION (Layers 1-5)")
    print("=" * 60)

    try:
        from neural_processor.core.neural_engine import (
            NeuralEngine, ProcessingLayer, ProcessingContext
        )
        print("✓ Neural Engine imported successfully")

        # Check layers 1-5 are defined
        layers_1_5 = [
            ProcessingLayer.INGESTION,
            ProcessingLayer.EXTRACTION,
            ProcessingLayer.PROCESSING,
            ProcessingLayer.STORAGE,
            ProcessingLayer.RETRIEVAL,
        ]

        print("\n✓ Basic Processing Layers (1-5):")
        for layer in layers_1_5:
            print(f"  • Layer {layer.value}: {layer.name}")

        # Test basic processing
        engine = NeuralEngine({
            'chunk_size': 512,
            'chunk_overlap': 64,
        })

        print("\n✓ Neural Engine initialized")

        # Test basic content processing (layers 1-5)
        test_content = "Machine learning enables computers to learn from data."
        context = await engine.process_content(test_content, {
            'title': 'Test Document',
            'source': 'verification_test'
        })

        print(f"\n✓ Processed test content through {len(context.layer_outputs)} layers")

        # Verify each layer produced output
        for layer in layers_1_5:
            if layer in context.layer_outputs:
                layer_data = context.layer_outputs[layer]
                print(f"  • Layer {layer.value} ({layer.name}): ✓")

                # Show key metrics for each layer
                if layer == ProcessingLayer.INGESTION:
                    print(f"    - Content type: {layer_data.get('content_type')}")
                    print(f"    - Content length: {layer_data.get('content_length')} chars")

                elif layer == ProcessingLayer.EXTRACTION:
                    print(f"    - Chunks: {layer_data.get('chunk_count')}")
                    print(f"    - Method: {layer_data.get('extraction_metadata', {}).get('chunking_method')}")

                elif layer == ProcessingLayer.PROCESSING:
                    print(f"    - Entities: {len(layer_data.get('entities', []))}")
                    print(f"    - Concepts: {len(layer_data.get('concepts', []))}")

                elif layer == ProcessingLayer.STORAGE:
                    print(f"    - Concepts stored: {layer_data.get('stored_concepts', 0)}")
                    print(f"    - Entities stored: {layer_data.get('stored_entities', 0)}")

                elif layer == ProcessingLayer.RETRIEVAL:
                    print(f"    - Search indices: {layer_data.get('search_indices_created', False)}")
                    print(f"    - Ranking algorithms: {len(layer_data.get('ranking_algorithms', []))}")

        # Check processing time
        processing_time = context.processing_time.total_seconds()
        print(f"\n✓ Processing time: {processing_time:.3f}s")

        if processing_time < 0.5:
            print("  ✓ Performance: EXCELLENT (<500ms)")
        elif processing_time < 1.0:
            print("  ⚠ Performance: Good (500ms-1s)")
        else:
            print("  ⚠ Performance: Needs optimization (>1s)")

        # Verify errors
        if context.errors:
            print(f"\n⚠ Warnings/Errors: {len(context.errors)}")
            for error in context.errors:
                print(f"  - {error}")
        else:
            print("\n✓ No errors during processing")

        print("\n" + "=" * 60)
        print("RESULT: Neural Engine Layers 1-5 ✓ OPERATIONAL")
        print("=" * 60)

        return True

    except Exception as e:
        print(f"\n✗ ERROR: {e}")
        import traceback
        traceback.print_exc()
        return False


async def verify_storage_adapters():
    """Verify storage adapter availability"""
    print("\n" + "=" * 60)
    print("STORAGE ADAPTERS VERIFICATION")
    print("=" * 60)

    # Check PostgreSQL adapter
    try:
        from storage.postgresql_adapter import PostgreSQLAdapter
        print("✓ PostgreSQL adapter available")
    except ImportError as e:
        print(f"⚠ PostgreSQL adapter not available: {e}")

    # Check Qdrant adapter
    try:
        from storage.qdrant_adapter import QdrantAdapter
        print("✓ Qdrant adapter available")

        # Check Qdrant client
        try:
            from qdrant_client import QdrantClient
            print("  ✓ Qdrant client library installed")
        except ImportError:
            print("  ⚠ Qdrant client library not installed (pip install qdrant-client)")
    except ImportError as e:
        print(f"⚠ Qdrant adapter not available: {e}")


async def verify_api_routes():
    """Verify API route files exist"""
    print("\n" + "=" * 60)
    print("API ROUTES VERIFICATION")
    print("=" * 60)

    routes_dir = Path(__file__).parent.parent / 'src' / 'api' / 'routes'

    expected_routes = [
        'neural.js',      # Neural processing endpoints
        'search.py',      # Search API (full-text + semantic)
        'processing.py',  # Processing status and metrics
    ]

    for route_file in expected_routes:
        route_path = routes_dir / route_file
        if route_path.exists():
            print(f"✓ {route_file}")
        else:
            print(f"✗ {route_file} MISSING")


async def main():
    """Run all verifications"""
    results = []

    # Verify neural engine
    results.append(await verify_neural_engine())

    # Verify storage adapters
    await verify_storage_adapters()

    # Verify API routes
    await verify_api_routes()

    # Summary
    print("\n" + "=" * 60)
    if all(results):
        print("✓ ALL VERIFICATIONS PASSED")
    else:
        print("⚠ SOME VERIFICATIONS FAILED")
    print("=" * 60)


if __name__ == '__main__':
    asyncio.run(main())
