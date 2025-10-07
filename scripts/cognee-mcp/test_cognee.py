#!/usr/bin/env python3
"""
Test Cognee integration with Synapse
Tests memory storage, retrieval, and semantic search
"""
import asyncio
import sys
import os

# Set LOG_LEVEL before importing cognee
os.environ["LOG_LEVEL"] = "INFO"

from cognee_config import initialize_cognee

async def test_cognee_basic():
    """Test basic Cognee operations"""
    print("\n=== Testing Cognee Operations ===\n")

    # Initialize
    print("1. Initializing Cognee...")
    cog = initialize_cognee()
    print("   ✓ Initialized\n")

    # Add test content
    print("2. Adding test content about Synapse...")
    test_content = """
    Synapse Project Overview:
    - Multi-component neural coordination system
    - Cortex: Python processing engine for content ingestion
    - NeuroGarden: Vue.js reader and note-taking interface
    - Uses PostgreSQL, Neo4j, Qdrant vector DB, and Redis
    - 15-layer neural processing pipeline with biological decay
    - Phase 1 implementation includes Task Master MCP and Cognee memory
    """

    try:
        await cog.add(test_content, dataset_name="synapse_phase1")
        print("   ✓ Content added to dataset\n")
    except Exception as e:
        print(f"   ⚠  Error adding content: {e}\n")
        return False

    # Create knowledge graph
    print("3. Creating knowledge graph...")
    try:
        await cog.cognify(dataset_name="synapse_phase1")
        print("   ✓ Knowledge graph created\n")
    except Exception as e:
        print(f"   ⚠  Error creating graph: {e}\n")

    # Test semantic search
    print("4. Testing semantic search...")
    try:
        results = await cog.search("What databases does Synapse use?")
        print(f"   ✓ Search completed - Found {len(results)} results\n")

        if results:
            print("5. Sample results:")
            for i, result in enumerate(results[:3], 1):
                print(f"   [{i}] {str(result)[:100]}...\n")
    except Exception as e:
        print(f"   ⚠  Search error: {e}\n")

    print("=== Test Complete ===\n")
    return True

if __name__ == "__main__":
    try:
        success = asyncio.run(test_cognee_basic())
        sys.exit(0 if success else 1)
    except Exception as e:
        print(f"\n❌ Critical Error: {e}\n")
        import traceback
        traceback.print_exc()
        sys.exit(1)
