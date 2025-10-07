#!/usr/bin/env python3
"""
Simple Cognee Integration for Synapse
Uses basic Cognee API: add → cognify → search
"""
import asyncio
import os
import sys
from pathlib import Path

# Set LOG_LEVEL before importing
os.environ["LOG_LEVEL"] = "INFO"

# Load environment
env_file = Path(__file__).parent.parent.parent / ".env"
if env_file.exists():
    from dotenv import load_dotenv
    load_dotenv(env_file)

import cognee

# Configure Cognee using the config API (recommended approach)
def configure_cognee():
    """Configure Cognee LLM provider using config API"""
    api_key = os.getenv("ANTHROPIC_API_KEY")
    if not api_key:
        raise ValueError("ANTHROPIC_API_KEY not found in environment")

    print("Configuring Cognee with Anthropic...")
    cognee.config.set_llm_api_key(api_key)
    cognee.config.set_llm_provider("anthropic")
    cognee.config.set_llm_model("claude-3-haiku-20240307")
    print("✓ Cognee configured\n")

# Configure immediately after import
configure_cognee()

async def add_synapse_knowledge():
    """Add Synapse project knowledge to Cognee"""
    print("\n=== Adding Synapse Knowledge to Cognee ===\n")

    # Project overview
    overview = """
    # Synapse Project

    ## Architecture
    - **Cortex**: Python/FastAPI backend for content ingestion and processing
    - **NeuroGarden**: Vue.js frontend for reading and note-taking
    - **Neural Processing**: 15-layer pipeline with biological decay mechanisms

    ## Databases
    - PostgreSQL: Relational data storage
    - Neo4j: Knowledge graph (11 relationship types)
    - Qdrant: Vector embeddings for semantic search
    - Redis: Caching and message queue

    ## Key Features
    - Multi-format document ingestion (PDF, EPUB, Markdown)
    - Hierarchical knowledge organization
    - Temporal neural decay (4 biological mechanisms)
    - Real-time graph visualization
    - WebSocket communication for live updates

    ## Technology Stack
    - Backend: Python 3.10+, FastAPI, SQLAlchemy, Neo4j driver
    - Frontend: Vue 3, Vite, Pinia, Socket.io
    - Infrastructure: Docker Compose, NGINX
    - Monitoring: Prometheus, Grafana
    """

    # Add to Cognee
    print("Adding project overview...")
    await cognee.add(overview, dataset_name="synapse_architecture")
    print("✓ Overview added\n")

    # Cognify (process and create knowledge graph)
    print("Creating knowledge graph...")
    await cognee.cognify(dataset_name="synapse_architecture")
    print("✓ Knowledge graph created\n")

    return True

async def query_knowledge(query: str):
    """Query Cognee knowledge base"""
    print(f"\nQuery: '{query}'")

    try:
        results = await cognee.search("INSIGHTS", query)

        if results:
            print(f"Found {len(results)} results:\n")
            for i, result in enumerate(results[:3], 1):
                result_str = str(result)[:200]
                print(f"  [{i}] {result_str}{'...' if len(str(result)) > 200 else ''}\n")
            return results
        else:
            print("  No results found.\n")
            return []
    except Exception as e:
        print(f"  Search error: {e}\n")
        return []

async def main():
    """Main entry point"""
    print("\n" + "="*60)
    print("Synapse Cognee Integration Test")
    print("="*60)

    # Add knowledge
    await add_synapse_knowledge()

    # Test queries
    print("\n=== Testing Knowledge Queries ===\n")

    queries = [
        "What databases does Synapse use?",
        "What is the architecture of Synapse?",
        "What frontend technology is used?",
        "Describe the neural processing pipeline",
    ]

    for query in queries:
        await query_knowledge(query)
        print("-" * 60)

    print("\n✅ Cognee integration test complete!\n")
    print("Usage in future sessions:")
    print("  await cognee.add(content, dataset_name='your_dataset')")
    print("  await cognee.cognify(dataset_name='your_dataset')")
    print("  results = await cognee.search('INSIGHTS', 'your query')")
    print()

if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print("\n\nInterrupted by user")
        sys.exit(0)
    except Exception as e:
        print(f"\n❌ Error: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
