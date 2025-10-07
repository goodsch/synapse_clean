#!/usr/bin/env python3
"""
Quick Start Script for LogSeq Real-time WebSocket Server

Run this script to start the WebSocket server with example integration.
"""

import asyncio
import logging
import sys
from pathlib import Path

# Add parent directory to path for imports
sys.path.insert(0, str(Path(__file__).parent.parent.parent.parent.parent))

from src.integrations.logseq.realtime import (
    WebSocketManager,
    LogseqRealtimeSync,
    EventType
)


async def demo_server():
    """Run demo WebSocket server with simulated events"""
    # Configure logging
    logging.basicConfig(
        level=logging.INFO,
        format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
    )
    logger = logging.getLogger(__name__)

    # Create WebSocket manager
    logger.info("Creating WebSocket manager...")
    ws_manager = WebSocketManager(host="0.0.0.0", port=8765)

    # Create realtime sync integration
    realtime_sync = LogseqRealtimeSync(ws_manager)

    try:
        # Start WebSocket server
        logger.info("Starting WebSocket server on ws://0.0.0.0:8765")
        await ws_manager.start()

        logger.info("=" * 60)
        logger.info("WebSocket server is running!")
        logger.info("=" * 60)
        logger.info("")
        logger.info("Connect with:")
        logger.info("  wscat -c ws://localhost:8765")
        logger.info("")
        logger.info("Or run the example client:")
        logger.info("  python -m src.integrations.logseq.realtime.example_client")
        logger.info("")
        logger.info("Handshake message:")
        logger.info('  {"type": "handshake", "filter": {}}')
        logger.info("")
        logger.info("=" * 60)

        # Simulate some events every 10 seconds
        event_counter = 0
        while True:
            await asyncio.sleep(10)

            event_counter += 1

            # Simulate different events
            if event_counter % 3 == 1:
                # Page update
                await realtime_sync.emit_page_updated(
                    page_id=f"page-{event_counter}",
                    page_name=f"Demo Page {event_counter}",
                    changes={
                        'was_new': True,
                        'blocks_count': event_counter * 2
                    },
                    namespace="demo"
                )
                logger.info(f"📄 Emitted page_updated event (Demo Page {event_counter})")

            elif event_counter % 3 == 2:
                # Block change
                await realtime_sync.emit_block_changed(
                    block_id=f"block-{event_counter}",
                    page_id=f"page-{event_counter - 1}",
                    content=f"Demo block content {event_counter}",
                    change_type="updated"
                )
                logger.info(f"📝 Emitted block_changed event (block-{event_counter})")

            else:
                # Sync completion
                await realtime_sync.emit_sync_completed(
                    sync_type="demo_sync",
                    result={
                        'status': 'success',
                        'pages_synced': event_counter,
                        'blocks_synced': event_counter * 2,
                        'sync_time': 1.5
                    }
                )
                logger.info(f"✅ Emitted sync_completed event")

            # Print stats
            stats = ws_manager.get_stats()
            logger.info(
                f"Stats: {stats['active_connections']} active connections, "
                f"{stats['events_sent']} events sent"
            )

    except KeyboardInterrupt:
        logger.info("\nShutting down...")
    except Exception as e:
        logger.error(f"Error running server: {e}", exc_info=True)
    finally:
        await ws_manager.stop()
        logger.info("Server stopped")


async def run_with_sync_engine():
    """Run with actual sync engine integration"""
    from src.integrations.logseq.realtime.sync_integration import RealtimeSyncService

    logging.basicConfig(
        level=logging.INFO,
        format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
    )
    logger = logging.getLogger(__name__)

    # Check if LogSeq database path provided
    if len(sys.argv) < 2:
        logger.error("Usage: python quick_start.py <logseq_db_path>")
        logger.info("Running demo mode instead...")
        await demo_server()
        return

    logseq_db_path = sys.argv[1]

    # Create service
    service = RealtimeSyncService(
        logseq_db_path=logseq_db_path,
        ws_host="0.0.0.0",
        ws_port=8765
    )

    try:
        # Start service
        await service.start()
        logger.info("Real-time sync service started")

        # Perform initial sync
        logger.info("Performing initial sync...")
        result = await service.sync_to_synapse()

        logger.info(f"Initial sync completed:")
        logger.info(f"  Status: {result.status.value}")
        logger.info(f"  Pages: {result.pages_synced}")
        logger.info(f"  Blocks: {result.blocks_synced}")
        logger.info(f"  Time: {result.sync_time:.2f}s")

        # Keep running
        while True:
            await asyncio.sleep(30)
            stats = service.get_stats()
            logger.info(f"Active connections: {stats['active_connections']}")

    except KeyboardInterrupt:
        logger.info("\nShutting down...")
    finally:
        await service.stop()


def main():
    """Main entry point"""
    if len(sys.argv) > 1 and sys.argv[1] != '--demo':
        # Run with sync engine
        asyncio.run(run_with_sync_engine())
    else:
        # Run demo mode
        asyncio.run(demo_server())


if __name__ == "__main__":
    main()
