#!/usr/bin/env python3
"""
Logseq Redis Cache Performance Benchmark

Validates cache performance targets:
- Cache hit rate: >80%
- Query latency: <10ms (vs 50-100ms Neo4j)
- Memory usage: <1GB for 10,000 pages
"""

import asyncio
import time
import statistics
from typing import List, Dict, Any
from datetime import datetime

from src.integrations.logseq.performance.redis_cache import (
    LogseqRedisCache,
    Relationship,
)


class CacheBenchmark:
    """Performance benchmark suite for Logseq Redis cache"""

    def __init__(self):
        self.cache: LogseqRedisCache = None
        self.results: Dict[str, Any] = {}

    async def setup(self):
        """Initialize cache and test data"""
        self.cache = LogseqRedisCache(db=15)  # Use test DB
        await self.cache.connect()
        await self.cache.clear_all()
        await self.cache.reset_metrics()

    async def teardown(self):
        """Cleanup"""
        if self.cache:
            await self.cache.clear_all()
            await self.cache.disconnect()

    def _generate_relationships(self, page_id: str, count: int = 10) -> List[Relationship]:
        """Generate test relationships"""
        return [
            Relationship(
                source_id=page_id,
                target_id=f"target-{i}",
                relationship_type=["links_to", "depends_on", "supports"][i % 3],
                properties={"context": f"block-{i}", "weight": i * 0.1},
                created_at=datetime.utcnow(),
            )
            for i in range(count)
        ]

    def _generate_metadata(self, page_id: str) -> Dict[str, Any]:
        """Generate test metadata"""
        return {
            "uuid": page_id,
            "title": f"Test Page {page_id}",
            "tags": ["benchmark", "test", f"tag-{hash(page_id) % 10}"],
            "properties": {
                "type": "note",
                "priority": "medium",
                "status": "active"
            },
            "created_at": datetime.utcnow().isoformat(),
        }

    async def benchmark_query_latency(self, num_queries: int = 1000):
        """
        Benchmark 1: Query Latency
        Target: <10ms average
        """
        print("\n=== Benchmark 1: Query Latency ===")

        page_ids = [f"page-{i}" for i in range(100)]

        # Populate cache
        for page_id in page_ids:
            relationships = self._generate_relationships(page_id)
            await self.cache.set_relationships(page_id, relationships)

        # Measure query latency
        latencies = []

        for i in range(num_queries):
            page_id = page_ids[i % len(page_ids)]

            start = time.perf_counter()
            await self.cache.get_relationships(page_id)
            end = time.perf_counter()

            latencies.append((end - start) * 1000)  # Convert to ms

        # Calculate statistics
        avg_latency = statistics.mean(latencies)
        p50_latency = statistics.median(latencies)
        p95_latency = statistics.quantiles(latencies, n=20)[18]  # 95th percentile
        p99_latency = statistics.quantiles(latencies, n=100)[98]  # 99th percentile

        self.results['query_latency'] = {
            'avg_ms': round(avg_latency, 3),
            'p50_ms': round(p50_latency, 3),
            'p95_ms': round(p95_latency, 3),
            'p99_ms': round(p99_latency, 3),
            'target_ms': 10.0,
            'pass': avg_latency < 10.0
        }

        print(f"  Queries executed: {num_queries}")
        print(f"  Average latency: {avg_latency:.3f}ms")
        print(f"  P50 latency: {p50_latency:.3f}ms")
        print(f"  P95 latency: {p95_latency:.3f}ms")
        print(f"  P99 latency: {p99_latency:.3f}ms")
        print(f"  Target: <10ms")
        print(f"  Status: {'✓ PASS' if avg_latency < 10.0 else '✗ FAIL'}")

        return avg_latency < 10.0

    async def benchmark_hit_rate(self, num_accesses: int = 10000):
        """
        Benchmark 2: Cache Hit Rate
        Target: >80%
        """
        print("\n=== Benchmark 2: Cache Hit Rate ===")

        await self.cache.reset_metrics()

        # Simulate realistic access pattern
        hot_pages = [f"hot-page-{i}" for i in range(20)]  # 20 frequently accessed
        warm_pages = [f"warm-page-{i}" for i in range(80)]  # 80 occasionally accessed
        cold_pages = [f"cold-page-{i}" for i in range(200)]  # 200 rarely accessed

        # Cache hot and warm pages
        for page_id in hot_pages + warm_pages:
            relationships = self._generate_relationships(page_id)
            await self.cache.set_relationships(page_id, relationships)

        # Simulate access pattern:
        # 70% hot pages, 20% warm pages, 10% cold pages (uncached)
        import random

        for _ in range(num_accesses):
            rand = random.random()

            if rand < 0.7:  # 70% hot
                page_id = random.choice(hot_pages)
            elif rand < 0.9:  # 20% warm
                page_id = random.choice(warm_pages)
            else:  # 10% cold
                page_id = random.choice(cold_pages)

            await self.cache.get_relationships(page_id)

        # Get metrics
        metrics = await self.cache.get_metrics()

        self.results['hit_rate'] = {
            'total_requests': metrics.total_requests,
            'cache_hits': metrics.hits,
            'cache_misses': metrics.misses,
            'hit_rate_pct': round(metrics.hit_rate, 2),
            'target_pct': 80.0,
            'pass': metrics.hit_rate >= 80.0
        }

        print(f"  Total requests: {metrics.total_requests}")
        print(f"  Cache hits: {metrics.hits}")
        print(f"  Cache misses: {metrics.misses}")
        print(f"  Hit rate: {metrics.hit_rate:.2f}%")
        print(f"  Target: >80%")
        print(f"  Status: {'✓ PASS' if metrics.hit_rate >= 80.0 else '✗ FAIL'}")

        return metrics.hit_rate >= 80.0

    async def benchmark_memory_usage(self, num_pages: int = 10000):
        """
        Benchmark 3: Memory Usage
        Target: <1GB for 10,000 pages
        """
        print("\n=== Benchmark 3: Memory Usage ===")

        # Cache 10,000 pages with relationships
        print(f"  Caching {num_pages} pages...")

        batch_size = 100
        for batch_start in range(0, num_pages, batch_size):
            batch_end = min(batch_start + batch_size, num_pages)

            for i in range(batch_start, batch_end):
                page_id = f"mem-page-{i}"
                relationships = self._generate_relationships(page_id, count=15)
                metadata = self._generate_metadata(page_id)

                await self.cache.set_relationships(page_id, relationships)
                await self.cache.set_page_metadata(page_id, metadata)

            if (batch_end % 1000) == 0:
                print(f"    Cached {batch_end}/{num_pages} pages...")

        # Check memory usage
        metrics = await self.cache.get_metrics()

        self.results['memory_usage'] = {
            'pages_cached': num_pages,
            'memory_mb': round(metrics.memory_usage_mb, 2),
            'target_mb': 1024.0,
            'avg_kb_per_page': round((metrics.memory_usage_mb * 1024) / num_pages, 2),
            'pass': metrics.memory_usage_mb < 1024.0
        }

        print(f"  Pages cached: {num_pages}")
        print(f"  Memory usage: {metrics.memory_usage_mb:.2f}MB")
        print(f"  Average per page: {(metrics.memory_usage_mb * 1024) / num_pages:.2f}KB")
        print(f"  Target: <1GB (1024MB)")
        print(f"  Status: {'✓ PASS' if metrics.memory_usage_mb < 1024.0 else '✗ FAIL'}")

        return metrics.memory_usage_mb < 1024.0

    async def benchmark_concurrent_access(self, num_concurrent: int = 100):
        """
        Benchmark 4: Concurrent Access
        Target: Handle 100+ concurrent requests
        """
        print("\n=== Benchmark 4: Concurrent Access ===")

        page_ids = [f"concurrent-page-{i}" for i in range(50)]

        # Cache pages
        for page_id in page_ids:
            relationships = self._generate_relationships(page_id)
            await self.cache.set_relationships(page_id, relationships)

        # Concurrent read requests
        print(f"  Executing {num_concurrent} concurrent requests...")

        start = time.perf_counter()

        tasks = []
        for _ in range(num_concurrent):
            import random
            page_id = random.choice(page_ids)
            tasks.append(self.cache.get_relationships(page_id))

        results = await asyncio.gather(*tasks)
        end = time.perf_counter()

        total_time_ms = (end - start) * 1000
        avg_time_ms = total_time_ms / num_concurrent

        self.results['concurrent_access'] = {
            'num_concurrent': num_concurrent,
            'total_time_ms': round(total_time_ms, 2),
            'avg_time_ms': round(avg_time_ms, 3),
            'requests_per_sec': round(num_concurrent / (total_time_ms / 1000), 2),
            'pass': all(len(r) > 0 for r in results)
        }

        print(f"  Concurrent requests: {num_concurrent}")
        print(f"  Total time: {total_time_ms:.2f}ms")
        print(f"  Average per request: {avg_time_ms:.3f}ms")
        print(f"  Throughput: {num_concurrent / (total_time_ms / 1000):.2f} req/sec")
        print(f"  Status: {'✓ PASS' if all(len(r) > 0 for r in results) else '✗ FAIL'}")

        return all(len(r) > 0 for r in results)

    async def benchmark_cache_warming(self, num_pages: int = 1000):
        """
        Benchmark 5: Cache Warming Performance
        """
        print("\n=== Benchmark 5: Cache Warming ===")

        page_ids = [f"warm-page-{i}" for i in range(num_pages)]

        async def fetch_page_data(page_id: str) -> Dict[str, Any]:
            """Mock data fetch"""
            return {
                'relationships': self._generate_relationships(page_id),
                'metadata': self._generate_metadata(page_id)
            }

        print(f"  Warming cache for {num_pages} pages...")

        start = time.perf_counter()
        warmed = await self.cache.warm_cache(page_ids, fetch_page_data)
        end = time.perf_counter()

        warm_time_ms = (end - start) * 1000
        avg_time_ms = warm_time_ms / num_pages

        self.results['cache_warming'] = {
            'pages_warmed': warmed,
            'total_pages': num_pages,
            'total_time_ms': round(warm_time_ms, 2),
            'avg_time_per_page_ms': round(avg_time_ms, 3),
            'pass': warmed == num_pages
        }

        print(f"  Pages warmed: {warmed}/{num_pages}")
        print(f"  Total time: {warm_time_ms:.2f}ms")
        print(f"  Average per page: {avg_time_ms:.3f}ms")
        print(f"  Status: {'✓ PASS' if warmed == num_pages else '✗ FAIL'}")

        return warmed == num_pages

    async def benchmark_invalidation_performance(self, num_pages: int = 1000):
        """
        Benchmark 6: Cache Invalidation Speed
        """
        print("\n=== Benchmark 6: Cache Invalidation ===")

        page_ids = [f"invalid-page-{i}" for i in range(num_pages)]

        # Cache pages
        for page_id in page_ids:
            relationships = self._generate_relationships(page_id)
            await self.cache.set_relationships(page_id, relationships)

        # Invalidate all pages
        print(f"  Invalidating {num_pages} pages...")

        start = time.perf_counter()
        total_deleted = 0
        for page_id in page_ids:
            deleted = await self.cache.invalidate(page_id)
            total_deleted += deleted
        end = time.perf_counter()

        invalid_time_ms = (end - start) * 1000
        avg_time_ms = invalid_time_ms / num_pages

        self.results['invalidation'] = {
            'pages_invalidated': num_pages,
            'keys_deleted': total_deleted,
            'total_time_ms': round(invalid_time_ms, 2),
            'avg_time_per_page_ms': round(avg_time_ms, 3),
            'pass': total_deleted >= num_pages
        }

        print(f"  Pages invalidated: {num_pages}")
        print(f"  Keys deleted: {total_deleted}")
        print(f"  Total time: {invalid_time_ms:.2f}ms")
        print(f"  Average per page: {avg_time_ms:.3f}ms")
        print(f"  Status: {'✓ PASS' if total_deleted >= num_pages else '✗ FAIL'}")

        return total_deleted >= num_pages

    def print_summary(self):
        """Print benchmark summary"""
        print("\n" + "=" * 60)
        print("BENCHMARK SUMMARY")
        print("=" * 60)

        all_passed = True

        for benchmark_name, result in self.results.items():
            status = "✓ PASS" if result.get('pass', False) else "✗ FAIL"
            print(f"\n{benchmark_name.upper().replace('_', ' ')}:")
            print(f"  Status: {status}")

            if not result.get('pass', False):
                all_passed = False

            # Print key metrics
            for key, value in result.items():
                if key != 'pass':
                    print(f"  {key}: {value}")

        print("\n" + "=" * 60)
        print(f"OVERALL: {'✓ ALL BENCHMARKS PASSED' if all_passed else '✗ SOME BENCHMARKS FAILED'}")
        print("=" * 60 + "\n")

        return all_passed


async def main():
    """Run all benchmarks"""
    print("\n" + "=" * 60)
    print("Logseq Redis Cache Performance Benchmark")
    print("=" * 60)

    benchmark = CacheBenchmark()

    try:
        await benchmark.setup()

        # Run benchmarks
        await benchmark.benchmark_query_latency(num_queries=1000)
        await benchmark.benchmark_hit_rate(num_accesses=10000)
        await benchmark.benchmark_memory_usage(num_pages=10000)
        await benchmark.benchmark_concurrent_access(num_concurrent=100)
        await benchmark.benchmark_cache_warming(num_pages=1000)
        await benchmark.benchmark_invalidation_performance(num_pages=1000)

        # Print summary
        all_passed = benchmark.print_summary()

        # Exit with appropriate code
        import sys
        sys.exit(0 if all_passed else 1)

    finally:
        await benchmark.teardown()


if __name__ == "__main__":
    asyncio.run(main())
