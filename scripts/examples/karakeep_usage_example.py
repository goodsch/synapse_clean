#!/usr/bin/env python3
"""
Karakeep Integration Usage Example

Demonstrates various features of the Karakeep integration:
- OAuth2 authentication
- Bookmark retrieval with pagination
- Advanced filtering
- Quality scoring
- Tag and list operations
"""

import asyncio
import sys
from pathlib import Path
from datetime import datetime, timedelta, timezone

# Add src to path
sys.path.insert(0, str(Path(__file__).parent.parent.parent))

from src.cortex.integrations.karakeep import (
    KarakeepClient,
    BookmarkSelectionCriteria,
    BookmarkType,
    get_karakeep_client,
    test_karakeep_connection,
    get_recent_favourites,
    search_research_bookmarks,
)


async def example_health_check():
    """Example 1: Test Karakeep connection"""
    print("=" * 60)
    print("Example 1: Health Check")
    print("=" * 60)

    result = await test_karakeep_connection()

    print(f"Status: {result['status']}")
    print(f"Connected: {result['connected']}")
    print(f"Auth method: {result.get('auth_method', 'unknown')}")
    print(f"Message: {result['message']}")
    print()


async def example_basic_retrieval():
    """Example 2: Basic bookmark retrieval"""
    print("=" * 60)
    print("Example 2: Basic Bookmark Retrieval")
    print("=" * 60)

    client = get_karakeep_client()
    if not client:
        print("Karakeep not configured")
        return

    async with client as c:
        # Get recent bookmarks
        result = await c.get_bookmarks(limit=10)

        print(f"Retrieved {len(result['bookmarks'])} bookmarks")
        print(f"Next cursor: {result.get('nextCursor', 'None')}")
        print()

        for i, bookmark in enumerate(result['bookmarks'], 1):
            print(f"{i}. {bookmark.title or 'Untitled'}")
            print(f"   Type: {bookmark.bookmark_type.value}")
            print(f"   URL: {bookmark.url or 'N/A'}")
            print(f"   Tags: {', '.join(bookmark.all_tag_names) or 'None'}")
            print(f"   Created: {bookmark.created_at}")
            print()


async def example_pagination():
    """Example 3: Pagination for large collections"""
    print("=" * 60)
    print("Example 3: Pagination")
    print("=" * 60)

    async with KarakeepClient() as client:
        # Get all bookmarks using pagination
        all_bookmarks = await client.get_all_bookmarks_paginated(
            max_total=100,
            favourited=False,
            include_content=True
        )

        print(f"Total bookmarks retrieved: {len(all_bookmarks)}")

        # Group by type
        by_type = {}
        for bookmark in all_bookmarks:
            type_name = bookmark.bookmark_type.value
            by_type[type_name] = by_type.get(type_name, 0) + 1

        print("\nBookmarks by type:")
        for type_name, count in by_type.items():
            print(f"  {type_name}: {count}")
        print()


async def example_search():
    """Example 4: Search bookmarks"""
    print("=" * 60)
    print("Example 4: Search Bookmarks")
    print("=" * 60)

    search_query = "python"

    async with KarakeepClient() as client:
        results = await client.search_bookmarks(
            query=search_query,
            limit=10
        )

        print(f"Search results for '{search_query}': {len(results)} bookmarks")
        print()

        for bookmark in results[:5]:  # Show first 5
            print(f"- {bookmark.title}")
            print(f"  URL: {bookmark.url}")
            print(f"  Content length: {bookmark.content_length} chars")
            if bookmark.summary:
                print(f"  Summary: {bookmark.summary[:100]}...")
            print()


async def example_advanced_filtering():
    """Example 5: Advanced filtering with criteria"""
    print("=" * 60)
    print("Example 5: Advanced Filtering")
    print("=" * 60)

    # Define complex criteria
    criteria = BookmarkSelectionCriteria(
        min_content_length=500,
        quality_threshold=0.6,
        content_types=[BookmarkType.LINK],
        favourited_only=False,
        ai_summary_required=False,
        limit=20
    )

    async with KarakeepClient() as client:
        bookmarks = await client.get_bookmarks_by_criteria(criteria)

        print(f"Bookmarks matching criteria: {len(bookmarks)}")
        print()

        # Show quality scores
        print("Top bookmarks by quality:")
        scored = [
            (bookmark, client._calculate_content_quality(bookmark))
            for bookmark in bookmarks
        ]
        scored.sort(key=lambda x: x[1], reverse=True)

        for bookmark, score in scored[:5]:
            print(f"  {score:.2f} - {bookmark.title}")
            print(f"         Tags: {', '.join(bookmark.all_tag_names)}")
        print()


async def example_tags_and_lists():
    """Example 6: Tag and list operations"""
    print("=" * 60)
    print("Example 6: Tags and Lists")
    print("=" * 60)

    async with KarakeepClient() as client:
        # Get all tags
        tags = await client.get_tags()
        print(f"Total tags: {len(tags)}")
        print(f"Sample tags: {', '.join([t['name'] for t in tags[:10]])}")
        print()

        # Get all lists
        lists = await client.get_lists()
        print(f"Total lists: {len(lists)}")

        for lst in lists[:3]:  # First 3 lists
            list_bookmarks = await client.get_bookmarks_in_list(lst['id'])
            print(f"  - {lst['name']}: {len(list_bookmarks)} bookmarks")
        print()


async def example_favorites():
    """Example 7: Get recent favorites (convenience function)"""
    print("=" * 60)
    print("Example 7: Recent Favorites")
    print("=" * 60)

    favorites = await get_recent_favourites(limit=10)

    print(f"Recent favorites: {len(favorites)}")
    print()

    for bookmark in favorites:
        print(f"⭐ {bookmark.title}")
        print(f"   Created: {bookmark.created_at}")
        print(f"   Tags: {', '.join(bookmark.all_tag_names)}")
        if bookmark.summary:
            print(f"   Summary: {bookmark.summary[:80]}...")
        print()


async def example_research_bookmarks():
    """Example 8: Find research-quality bookmarks"""
    print("=" * 60)
    print("Example 8: Research Bookmarks")
    print("=" * 60)

    topic = "machine learning"

    research_bookmarks = await search_research_bookmarks(
        query=topic,
        limit=10
    )

    print(f"Research bookmarks for '{topic}': {len(research_bookmarks)}")
    print()

    for bookmark in research_bookmarks:
        print(f"📚 {bookmark.title}")
        print(f"   Content: {bookmark.content_length} chars")
        print(f"   AI tags: {', '.join(bookmark.ai_tags)}")
        print(f"   Human tags: {', '.join(bookmark.human_tags)}")
        print(f"   Has AI summary: {bool(bookmark.summary)}")
        print()


async def example_quality_analysis():
    """Example 9: Quality score analysis"""
    print("=" * 60)
    print("Example 9: Quality Score Analysis")
    print("=" * 60)

    async with KarakeepClient() as client:
        bookmarks = await client.get_all_bookmarks_paginated(max_total=50)

        # Calculate quality scores
        quality_distribution = {
            'high': 0,      # 0.7-1.0
            'medium': 0,    # 0.4-0.7
            'low': 0        # 0.0-0.4
        }

        for bookmark in bookmarks:
            score = client._calculate_content_quality(bookmark)

            if score >= 0.7:
                quality_distribution['high'] += 1
            elif score >= 0.4:
                quality_distribution['medium'] += 1
            else:
                quality_distribution['low'] += 1

        print("Quality distribution:")
        print(f"  High quality (0.7-1.0): {quality_distribution['high']}")
        print(f"  Medium quality (0.4-0.7): {quality_distribution['medium']}")
        print(f"  Low quality (0.0-0.4): {quality_distribution['low']}")
        print()


async def example_recent_bookmarks():
    """Example 10: Get bookmarks from specific time period"""
    print("=" * 60)
    print("Example 10: Recent Bookmarks (Last 7 Days)")
    print("=" * 60)

    async with KarakeepClient() as client:
        since = datetime.now(timezone.utc) - timedelta(days=7)

        recent = await client.get_recent_bookmarks(
            since=since,
            limit=20
        )

        print(f"Bookmarks from last 7 days: {len(recent)}")
        print()

        # Group by day
        by_day = {}
        for bookmark in recent:
            day = bookmark.created_at.date()
            by_day[day] = by_day.get(day, 0) + 1

        print("Bookmarks by day:")
        for day in sorted(by_day.keys(), reverse=True):
            print(f"  {day}: {by_day[day]} bookmarks")
        print()


async def main():
    """Run all examples"""
    print("\n" + "=" * 60)
    print("Karakeep Integration Usage Examples")
    print("=" * 60 + "\n")

    examples = [
        ("Health Check", example_health_check),
        ("Basic Retrieval", example_basic_retrieval),
        ("Pagination", example_pagination),
        ("Search", example_search),
        ("Advanced Filtering", example_advanced_filtering),
        ("Tags and Lists", example_tags_and_lists),
        ("Favorites", example_favorites),
        ("Research Bookmarks", example_research_bookmarks),
        ("Quality Analysis", example_quality_analysis),
        ("Recent Bookmarks", example_recent_bookmarks),
    ]

    for i, (name, example_func) in enumerate(examples, 1):
        try:
            await example_func()
        except Exception as e:
            print(f"❌ Example {i} ({name}) failed: {e}")
            print()
        else:
            print(f"✅ Example {i} ({name}) completed")
            print()

        # Small delay between examples
        await asyncio.sleep(0.5)

    print("=" * 60)
    print("All examples completed!")
    print("=" * 60)


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print("\nInterrupted by user")
    except Exception as e:
        print(f"\nError: {e}")
        sys.exit(1)
