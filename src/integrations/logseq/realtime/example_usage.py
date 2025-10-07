"""
Example Usage: LogSeq Change Detector with WebSocket Integration

This example demonstrates how to set up real-time change detection
for a LogSeq database and broadcast changes via WebSocket.
"""

import asyncio
import logging
from pathlib import Path

from .change_detector import (
    ChangeDetector,
    DatabaseChange,
    WebSocketChangeEmitter,
    ChangeType
)
from .websocket_server import WebSocketManager
from ..sync_engine import LogseqSyncEngine


# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


async def simple_change_handler(change: DatabaseChange):
    """Simple change handler that just logs changes"""
    logger.info(
        f"Change detected: {change.change_type.value} - "
        f"{change.entity_type} {change.entity_id}"
    )

    if change.page_name:
        logger.info(f"  Page: {change.page_name}")

    if change.content_hash:
        logger.info(f"  Hash: {change.content_hash[:8]}...")


async def sync_trigger_handler(
    change: DatabaseChange,
    sync_engine: LogseqSyncEngine
):
    """
    Change handler that triggers sync operations.

    Args:
        change: Database change event
        sync_engine: LogseqSyncEngine instance
    """
    # Only trigger sync for certain change types
    if change.change_type in [
        ChangeType.PAGE_UPDATED,
        ChangeType.BLOCK_UPDATED
    ]:
        logger.info(
            f"Triggering sync for {change.entity_type} "
            f"{change.entity_id}"
        )

        try:
            # Trigger sync for specific page
            if change.page_id:
                result = await sync_engine.sync_to_synapse(
                    page_ids=[change.page_id]
                )

                logger.info(
                    f"Sync completed: {result.pages_synced} pages, "
                    f"{result.blocks_synced} blocks, "
                    f"{result.chunks_created} chunks"
                )
        except Exception as e:
            logger.error(f"Sync failed: {e}")


async def example_basic_usage():
    """
    Example 1: Basic change detection with simple handler
    """
    logger.info("=== Example 1: Basic Change Detection ===")

    # Path to LogSeq database
    logseq_db_path = str(Path.home() / ".logseq/graphs/my-graph/logseq.db")

    # Create change detector
    detector = ChangeDetector(
        db_path=logseq_db_path,
        batch_window_ms=500,  # Batch changes for 500ms
        max_events_per_second=10  # Throttle to 10 events/sec
    )

    # Register simple handler
    detector.register_handler(simple_change_handler)

    # Start monitoring
    await detector.start()

    logger.info("Change detector started. Monitoring for changes...")
    logger.info("Make some edits in LogSeq to see changes detected.")

    # Run for 60 seconds
    await asyncio.sleep(60)

    # Stop monitoring
    await detector.stop()

    # Print statistics
    stats = detector.get_stats()
    logger.info(f"Statistics: {stats}")


async def example_websocket_integration():
    """
    Example 2: WebSocket integration for real-time client updates
    """
    logger.info("=== Example 2: WebSocket Integration ===")

    # Path to LogSeq database
    logseq_db_path = str(Path.home() / ".logseq/graphs/my-graph/logseq.db")

    # Create WebSocket manager
    ws_manager = WebSocketManager(
        host="0.0.0.0",
        port=8765
    )

    # Start WebSocket server
    await ws_manager.start()
    logger.info("WebSocket server started on ws://0.0.0.0:8765")

    # Create change detector
    detector = ChangeDetector(
        db_path=logseq_db_path,
        batch_window_ms=500,
        max_events_per_second=10
    )

    # Create WebSocket emitter (automatically registers as handler)
    emitter = WebSocketChangeEmitter(
        detector=detector,
        websocket_manager=ws_manager
    )

    # Start change detection
    await detector.start()
    logger.info("Change detector started with WebSocket broadcasting")

    # Run for 5 minutes
    logger.info("WebSocket clients can connect and receive real-time updates")
    logger.info("Connect with: wscat -c ws://localhost:8765")
    await asyncio.sleep(300)

    # Cleanup
    await detector.stop()
    await ws_manager.stop()

    logger.info("Shutdown complete")


async def example_sync_integration():
    """
    Example 3: Full integration with LogSeqSyncEngine
    """
    logger.info("=== Example 3: Sync Engine Integration ===")

    # Paths
    logseq_db_path = str(Path.home() / ".logseq/graphs/my-graph/logseq.db")

    # Create sync engine
    sync_engine = LogseqSyncEngine(
        logseq_db_path=logseq_db_path
    )

    # Create change detector
    detector = ChangeDetector(
        db_path=logseq_db_path,
        batch_window_ms=1000,  # Longer batch window for sync
        max_events_per_second=5  # Lower rate for sync operations
    )

    # Register sync trigger handler
    async def trigger_sync(change: DatabaseChange):
        await sync_trigger_handler(change, sync_engine)

    detector.register_handler(trigger_sync)

    # Start monitoring
    await detector.start()
    logger.info("Auto-sync enabled. Changes will trigger synchronization.")

    # Run indefinitely (or until interrupted)
    try:
        while True:
            await asyncio.sleep(60)

            # Print statistics every minute
            stats = detector.get_stats()
            logger.info(f"Stats: {stats['total_changes']} changes detected")

    except KeyboardInterrupt:
        logger.info("Shutting down...")
        await detector.stop()


async def example_custom_filtering():
    """
    Example 4: Custom filtering and processing
    """
    logger.info("=== Example 4: Custom Filtering ===")

    logseq_db_path = str(Path.home() / ".logseq/graphs/my-graph/logseq.db")

    # Track specific pages
    monitored_pages = {"daily-notes", "project-tasks", "meeting-notes"}

    async def filtered_handler(change: DatabaseChange):
        """Only process changes to specific pages"""
        if change.page_name and change.page_name in monitored_pages:
            logger.info(
                f"MONITORED PAGE CHANGED: {change.page_name} - "
                f"{change.change_type.value}"
            )

            # Custom processing for specific pages
            if change.page_name == "daily-notes":
                logger.info("  → Backing up daily notes")
                # ... backup logic

            elif change.page_name == "project-tasks":
                logger.info("  → Syncing project tasks to external system")
                # ... external sync logic

    detector = ChangeDetector(db_path=logseq_db_path)
    detector.register_handler(filtered_handler)

    await detector.start()
    logger.info(f"Monitoring specific pages: {monitored_pages}")

    await asyncio.sleep(60)
    await detector.stop()


async def example_performance_monitoring():
    """
    Example 5: Performance monitoring and optimization
    """
    logger.info("=== Example 5: Performance Monitoring ===")

    logseq_db_path = str(Path.home() / ".logseq/graphs/my-graph/logseq.db")

    # Test both modes
    for use_polling in [False, True]:
        mode = "polling" if use_polling else "inotify"
        logger.info(f"\nTesting {mode} mode...")

        detector = ChangeDetector(
            db_path=logseq_db_path,
            use_polling=use_polling,
            poll_interval_ms=500 if use_polling else 1000
        )

        async def perf_handler(change: DatabaseChange):
            # Measure handler latency
            import time
            start = time.time()
            await asyncio.sleep(0.001)  # Simulate processing
            latency = (time.time() - start) * 1000
            logger.info(f"  Handler latency: {latency:.2f}ms")

        detector.register_handler(perf_handler)

        await detector.start()
        logger.info("Make some changes in LogSeq...")

        # Run for 30 seconds
        await asyncio.sleep(30)

        stats = detector.get_stats()
        logger.info(f"\n{mode.upper()} MODE STATS:")
        logger.info(f"  Total changes: {stats['total_changes']}")
        logger.info(f"  Avg check duration: {stats['avg_check_duration_ms']:.2f}ms")
        logger.info(f"  Throttled events: {stats['throttled_events']}")
        logger.info(f"  Deduplicated: {stats['deduplicated_changes']}")

        await detector.stop()


async def main():
    """Run examples"""
    import sys

    examples = {
        '1': ('Basic Usage', example_basic_usage),
        '2': ('WebSocket Integration', example_websocket_integration),
        '3': ('Sync Integration', example_sync_integration),
        '4': ('Custom Filtering', example_custom_filtering),
        '5': ('Performance Monitoring', example_performance_monitoring)
    }

    if len(sys.argv) > 1 and sys.argv[1] in examples:
        name, func = examples[sys.argv[1]]
        logger.info(f"Running: {name}")
        await func()
    else:
        logger.info("Available examples:")
        for key, (name, _) in examples.items():
            logger.info(f"  {key}: {name}")
        logger.info("\nUsage: python example_usage.py <example_number>")


if __name__ == "__main__":
    asyncio.run(main())
