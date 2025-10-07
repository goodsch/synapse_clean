#!/usr/bin/env python3
"""
Logseq Redis Cache Usage Example

Demonstrates high-performance caching for Logseq graph relationships and metadata.
Shows cache hit rate improvements and query latency reduction.
"""

import asyncio
import time
from datetime import datetime
from typing import List, Dict, Any

from src.integrations.logseq.performance.redis_cache import (
    LogseqRedisCache,
    get_logseq_cache,
    Relationship,
)


async def simulate_neo4j_query(page_id: str) -> Dict[str, Any]:
    """
    Simulate Neo4j query latency (50-100ms).

    In production, this would be replaced with actual Neo4j queries.
    """
    await asyncio.sleep(0.075)  # 75ms average latency

    # Mock data
    return {
        'relationships': [
            Relationship(
                source_id=page_id,
                target_id=f"target-{i}",
                relationship_type="links_to" if i % 2 == 0 else "depends_on",
                properties={"context": f"block-uuid-{i}"},
                created_at=datetime.utcnow(),
            )
            for i in range(5)
        ],
        'metadata': {
            'uuid': page_id,
            'title': f"Page {page_id}",
            'tags': ['example', 'test'],
            'properties': {'type': 'note'},
            'created_at': datetime.utcnow().isoformat(),
        }
    }


async def example_basic_caching():
    """Example 1: Basic relationship and metadata caching"""
    print("\n=== Example 1: Basic Caching ===")

    async with LogseqRedisCache() as cache:
        page_id = "example-page-1"

        # First access: cache miss, fetch from Neo4j
        print(f"\n1. First access (cache miss):")
        start = time.perf_counter()

        data = await simulate_neo4j_query(page_id)
        await cache.set_relationships(page_id, data['relationships'])
        await cache.set_page_metadata(page_id, data['metadata'])

        end = time.perf_counter()
        print(f"   Latency: {(end - start) * 1000:.2f}ms (with Neo4j query)")

        # Second access: cache hit
        print(f"\n2. Second access (cache hit):")
        start = time.perf_counter()

        cached_rels = await cache.get_relationships(page_id)
        cached_meta = await cache.get_page_metadata(page_id)

        end = time.perf_counter()
        print(f"   Latency: {(end - start) * 1000:.2f}ms (from cache)")
        print(f"   Retrieved {len(cached_rels)} relationships")
        print(f"   Page title: {cached_meta['title']}")


async def example_relationship_filtering():
    """Example 2: Relationship type filtering"""
    print("\n=== Example 2: Relationship Type Filtering ===")

    async with LogseqRedisCache() as cache:
        page_id = "example-page-2"

        # Cache mixed relationship types
        data = await simulate_neo4j_query(page_id)
        await cache.set_relationships(page_id, data['relationships'])

        # Get all relationships
        all_rels = await cache.get_relationships(page_id)
        print(f"\n1. All relationships: {len(all_rels)}")

        # Filter by type
        links_to = await cache.get_relationships(page_id, "links_to")
        depends_on = await cache.get_relationships(page_id, "depends_on")

        print(f"2. 'links_to' relationships: {len(links_to)}")
        print(f"3. 'depends_on' relationships: {len(depends_on)}")

        for rel in links_to[:2]:
            print(f"   - {rel.source_id} → {rel.target_id}")


async def example_search_caching():
    """Example 3: Search results caching"""
    print("\n=== Example 3: Search Results Caching ===")

    async with LogseqRedisCache() as cache:
        query = "machine learning"
        filters = {"tags": ["ai", "research"]}

        # Simulate search (expensive operation)
        print(f"\n1. Search: '{query}' with filters")
        start = time.perf_counter()

        # Mock search results
        results = [
            {"page_id": f"page-{i}", "title": f"ML Article {i}", "score": 0.9 - i * 0.1}
            for i in range(5)
        ]

        await cache.set_search_results(query, results, filters)
        end = time.perf_counter()
        print(f"   First search latency: {(end - start) * 1000:.2f}ms")

        # Cached search
        start = time.perf_counter()
        cached_results = await cache.get_search_results(query, filters)
        end = time.perf_counter()

        print(f"   Cached search latency: {(end - start) * 1000:.2f}ms")
        print(f"   Retrieved {cached_results['count']} results")


async def example_cache_invalidation():
    """Example 4: Cache invalidation on updates"""
    print("\n=== Example 4: Cache Invalidation ===")

    async with LogseqRedisCache() as cache:
        page_id = "example-page-3"

        # Cache initial data
        data = await simulate_neo4j_query(page_id)
        await cache.set_relationships(page_id, data['relationships'])
        await cache.set_page_metadata(page_id, data['metadata'])

        print(f"\n1. Initial cache:")
        cached_rels = await cache.get_relationships(page_id)
        print(f"   Cached relationships: {len(cached_rels)}")

        # Simulate page update
        print(f"\n2. Simulating page update...")
        deleted = await cache.invalidate(page_id)
        print(f"   Invalidated {deleted} cache keys")

        # Cache miss after invalidation
        cached_rels = await cache.get_relationships(page_id)
        print(f"   Relationships after invalidation: {len(cached_rels)} (cache miss)")


async def example_cache_warming():
    """Example 5: Pre-population (cache warming)"""
    print("\n=== Example 5: Cache Warming ===")

    async with LogseqRedisCache() as cache:
        # Frequently accessed pages
        hot_pages = [f"hot-page-{i}" for i in range(10)]

        print(f"\n1. Warming cache for {len(hot_pages)} frequently accessed pages...")

        start = time.perf_counter()
        warmed = await cache.warm_cache(hot_pages, simulate_neo4j_query)
        end = time.perf_counter()

        print(f"   Warmed {warmed} pages in {(end - start) * 1000:.2f}ms")

        # Now access is instant
        print(f"\n2. Accessing warmed pages:")
        for page_id in hot_pages[:3]:
            start = time.perf_counter()
            cached_rels = await cache.get_relationships(page_id)
            end = time.perf_counter()
            print(f"   {page_id}: {(end - start) * 1000:.2f}ms ({len(cached_rels)} rels)")


async def example_performance_comparison():
    """Example 6: Performance comparison (Neo4j vs Cache)"""
    print("\n=== Example 6: Performance Comparison ===")

    async with LogseqRedisCache() as cache:
        page_ids = [f"perf-page-{i}" for i in range(20)]

        # Without cache (Neo4j queries)
        print(f"\n1. Without cache (direct Neo4j queries):")
        start = time.perf_counter()
        for page_id in page_ids:
            await simulate_neo4j_query(page_id)
        end = time.perf_counter()
        no_cache_time = end - start
        print(f"   Total time: {no_cache_time * 1000:.2f}ms")
        print(f"   Average per query: {(no_cache_time / len(page_ids)) * 1000:.2f}ms")

        # With cache
        print(f"\n2. With cache:")

        # First pass: populate cache
        for page_id in page_ids:
            data = await simulate_neo4j_query(page_id)
            await cache.set_relationships(page_id, data['relationships'])

        # Second pass: use cache
        start = time.perf_counter()
        for page_id in page_ids:
            await cache.get_relationships(page_id)
        end = time.perf_counter()
        cache_time = end - start

        print(f"   Total time: {cache_time * 1000:.2f}ms")
        print(f"   Average per query: {(cache_time / len(page_ids)) * 1000:.2f}ms")

        # Speed improvement
        speedup = no_cache_time / cache_time
        print(f"\n3. Speed improvement: {speedup:.1f}x faster with cache")


async def example_cache_metrics():
    """Example 7: Cache metrics and monitoring"""
    print("\n=== Example 7: Cache Metrics ===")

    async with LogseqRedisCache() as cache:
        await cache.reset_metrics()

        # Simulate access pattern
        pages = [f"metrics-page-{i}" for i in range(10)]

        # Cache some pages
        for page_id in pages[:5]:
            data = await simulate_neo4j_query(page_id)
            await cache.set_relationships(page_id, data['relationships'])

        # Mixed access (hits and misses)
        for _ in range(50):
            # 60% hits
            for i in range(3):
                await cache.get_relationships(pages[i])

            # 40% misses
            for i in range(2):
                await cache.get_relationships(f"uncached-page-{i}")

        # Get metrics
        metrics = await cache.get_metrics()
        print(f"\n1. Cache Performance:")
        print(f"   Total requests: {metrics.total_requests}")
        print(f"   Cache hits: {metrics.hits}")
        print(f"   Cache misses: {metrics.misses}")
        print(f"   Hit rate: {metrics.hit_rate:.1f}%")
        print(f"   Memory usage: {metrics.memory_usage_mb:.2f}MB")

        # Health check
        health = await cache.health_check()
        print(f"\n2. Health Status:")
        print(f"   Health score: {health['health_score']}/100")
        print(f"   Connected: {health['connected']}")
        print(f"   Redis version: {health.get('redis_version', 'N/A')}")


async def example_real_world_scenario():
    """Example 8: Real-world usage scenario"""
    print("\n=== Example 8: Real-World Scenario ===")
    print("Simulating Logseq sync with Neo4j knowledge graph\n")

    async with LogseqRedisCache() as cache:
        # Step 1: Initial page load
        print("1. User opens Logseq page...")
        page_id = "daily-notes-2025-01-03"

        start = time.perf_counter()

        # Check cache first
        cached_rels = await cache.get_relationships(page_id)
        cached_meta = await cache.get_page_metadata(page_id)

        if not cached_rels:
            # Cache miss: query Neo4j
            print("   Cache miss: Querying Neo4j...")
            data = await simulate_neo4j_query(page_id)
            await cache.set_relationships(page_id, data['relationships'])
            await cache.set_page_metadata(page_id, data['metadata'])
            cached_rels = data['relationships']
            cached_meta = data['metadata']
        else:
            print("   Cache hit: Loaded from Redis")

        end = time.perf_counter()
        print(f"   Load time: {(end - start) * 1000:.2f}ms")
        print(f"   Found {len(cached_rels)} relationships")

        # Step 2: User edits page
        print("\n2. User edits page and saves...")
        # Invalidate cache on update
        await cache.invalidate(page_id)
        print("   Cache invalidated")

        # Step 3: Re-sync to Neo4j
        print("\n3. Re-syncing to Neo4j...")
        new_data = await simulate_neo4j_query(page_id)
        await cache.set_relationships(page_id, new_data['relationships'])
        await cache.set_page_metadata(page_id, new_data['metadata'])
        print("   Cache updated with new data")

        # Step 4: Navigate to linked page (cache hit)
        print("\n4. User navigates to linked page...")
        linked_page = "machine-learning-concepts"

        # Pre-warm linked pages for instant navigation
        await cache.warm_cache([linked_page], simulate_neo4j_query)

        start = time.perf_counter()
        linked_rels = await cache.get_relationships(linked_page)
        end = time.perf_counter()

        print(f"   Navigation time: {(end - start) * 1000:.2f}ms (instant!)")
        print(f"   Loaded {len(linked_rels)} relationships")

        # Final metrics
        print("\n5. Session metrics:")
        await cache.log_metrics()


async def main():
    """Run all examples"""
    print("\n" + "=" * 60)
    print("Logseq Redis Cache Examples")
    print("=" * 60)

    examples = [
        ("Basic Caching", example_basic_caching),
        ("Relationship Filtering", example_relationship_filtering),
        ("Search Caching", example_search_caching),
        ("Cache Invalidation", example_cache_invalidation),
        ("Cache Warming", example_cache_warming),
        ("Performance Comparison", example_performance_comparison),
        ("Cache Metrics", example_cache_metrics),
        ("Real-World Scenario", example_real_world_scenario),
    ]

    for name, example_func in examples:
        try:
            await example_func()
        except Exception as e:
            print(f"\nError in {name}: {e}")

        await asyncio.sleep(0.5)  # Pause between examples

    print("\n" + "=" * 60)
    print("Examples completed!")
    print("=" * 60 + "\n")


if __name__ == "__main__":
    asyncio.run(main())
