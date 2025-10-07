#!/usr/bin/env python3
"""
Cognee Code Graph Builder for Synapse
Builds a knowledge graph of the Synapse codebase for intelligent code assistance
"""
import asyncio
import os
import sys
from pathlib import Path

# Set LOG_LEVEL before importing cognee
os.environ["LOG_LEVEL"] = "INFO"

import cognee

async def setup_cognee():
    """Configure Cognee for Synapse code graph"""
    # Set directories relative to Synapse project
    project_root = Path(__file__).parent.parent.parent

    data_dir = project_root / ".cognee_data" / "code_graph"
    system_dir = project_root / ".cognee_system" / "code_graph"

    # Create directories
    data_dir.mkdir(parents=True, exist_ok=True)
    system_dir.mkdir(parents=True, exist_ok=True)

    # Configure Cognee
    cognee.config.data_root_directory(str(data_dir))
    cognee.config.system_root_directory(str(system_dir))

    print(f"✓ Cognee configured:")
    print(f"  Data: {data_dir}")
    print(f"  System: {system_dir}")

    return project_root

async def build_code_graph(repo_path: Path):
    """Build knowledge graph from Synapse codebase"""
    print("\n=== Building Synapse Code Knowledge Graph ===\n")

    # Import required tasks
    from cognee.tasks.repo_processor import (
        get_repo_file_dependencies,
        enrich_dependency_graph,
        expand_dependency_graph
    )
    from cognee.tasks.storage import add_data_points
    from cognee.modules.pipelines.tasks.Task import Task
    from cognee.modules.pipelines import run_tasks

    # Focus on main source directories
    source_paths = [
        repo_path / "src" / "cortex",
        repo_path / "src" / "neurogarden" / "src",
    ]

    for source_path in source_paths:
        if not source_path.exists():
            print(f"⚠  Skipping {source_path} (not found)")
            continue

        print(f"\nProcessing: {source_path.name}")

        # Define pipeline tasks
        tasks = [
            Task(get_repo_file_dependencies),
            Task(add_data_points, task_config={"batch_size": 50}),
            Task(enrich_dependency_graph, task_config={"batch_size": 50}),
            Task(expand_dependency_graph, task_config={"batch_size": 50}),
            Task(add_data_points, task_config={"batch_size": 50}),
        ]

        try:
            # Run the pipeline
            pipeline_name = f"synapse_{source_path.name}_graph"
            await run_tasks(tasks, str(source_path), pipeline_name)
            print(f"  ✓ Knowledge graph built for {source_path.name}")
        except Exception as e:
            print(f"  ⚠  Error processing {source_path.name}: {e}")

    print("\n=== Code Graph Complete ===\n")

async def query_code_graph(query: str):
    """Query the code knowledge graph"""
    print(f"\nQuery: {query}")

    try:
        results = await cognee.search("INSIGHTS", query)

        if results:
            print(f"Found {len(results)} results:\n")
            for i, result in enumerate(results[:5], 1):
                print(f"[{i}] {result}\n")
        else:
            print("No results found.")

        return results
    except Exception as e:
        print(f"Search error: {e}")
        return []

async def main():
    """Main entry point"""
    # Setup
    project_root = await setup_cognee()

    # Build code graph
    await build_code_graph(project_root)

    # Example queries
    print("\n=== Testing Code Graph Queries ===\n")

    queries = [
        "What are the main components of Cortex?",
        "Show me the neural processing pipeline",
        "What database operations are in the codebase?",
    ]

    for query in queries:
        await query_code_graph(query)
        print("-" * 60)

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
