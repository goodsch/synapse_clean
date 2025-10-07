#!/usr/bin/env python3
"""
Simple WebSocket Client Test - Task 31

Tests Socket.IO connection and event handling for NeuroGarden real-time updates.

Usage:
    python scripts/test-websocket-client.py
"""

import asyncio
import socketio
import logging
from datetime import datetime

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


async def test_websocket_connection():
    """Test WebSocket connection and event listening"""

    # Create Socket.IO client
    sio = socketio.AsyncClient(logger=True, engineio_logger=True)

    # Event handlers
    @sio.event
    async def connect():
        """Handle connection event"""
        logger.info("✅ Connected to WebSocket server")

    @sio.event
    async def disconnect():
        """Handle disconnection event"""
        logger.info("❌ Disconnected from WebSocket server")

    @sio.event
    async def connected(data):
        """Handle welcome message"""
        logger.info(f"📡 Welcome message: {data}")

    @sio.on('document:added')
    async def on_document_added(data):
        """Handle document added event"""
        logger.info(f"📄 Document added: {data.get('title')} (ID: {data.get('document_id')})")
        logger.info(f"   Source: {data.get('source_type')}, Time: {data.get('timestamp')}")

    @sio.on('document:deleted')
    async def on_document_deleted(data):
        """Handle document deleted event"""
        logger.info(f"🗑️  Document deleted: {data.get('document_id')}")

    @sio.on('search:result')
    async def on_search_result(data):
        """Handle search result event"""
        logger.info(f"🔍 Search results for '{data.get('query')}': {data.get('total_results')} results")

    @sio.on('graph:updated')
    async def on_graph_updated(data):
        """Handle knowledge graph update"""
        logger.info(f"🕸️  Graph updated: {data.get('update_type')}")
        logger.info(f"   Nodes: {data.get('node_count')}, Relationships: {data.get('relationship_count')}")

    @sio.on('stats:updated')
    async def on_stats_updated(data):
        """Handle library statistics update"""
        logger.info(f"📊 Stats updated:")
        logger.info(f"   Documents: {data.get('total_documents')}")
        logger.info(f"   Words: {data.get('total_words')}")
        logger.info(f"   Annotations: {data.get('total_annotations')}")

    @sio.on('processing:status')
    async def on_processing_status(data):
        """Handle processing status update"""
        logger.info(f"⚙️  Processing status: {data.get('status')} ({data.get('progress')*100:.1f}%)")
        if data.get('message'):
            logger.info(f"   Message: {data.get('message')}")

    try:
        # Connect to WebSocket server
        logger.info("🔌 Connecting to WebSocket server at http://localhost:8000...")
        await sio.connect(
            'http://localhost:8000',
            socketio_path='/socket.io',
            auth={'user_id': 'test_user'}
        )

        # Subscribe to channels
        logger.info("📻 Subscribing to event channels...")
        await sio.emit('subscribe', {'channels': ['documents', 'search', 'graph', 'stats']})

        # Keep connection alive for 60 seconds to receive events
        logger.info("👂 Listening for events (60 seconds)...")
        logger.info("   Try ingesting documents or running searches in another terminal!")
        await asyncio.sleep(60)

        # Unsubscribe and disconnect
        logger.info("📻 Unsubscribing from channels...")
        await sio.emit('unsubscribe', {'channels': ['documents', 'search', 'graph', 'stats']})

        logger.info("🔌 Disconnecting...")
        await sio.disconnect()

    except Exception as e:
        logger.error(f"❌ Error during WebSocket test: {e}", exc_info=True)
    finally:
        if sio.connected:
            await sio.disconnect()


if __name__ == "__main__":
    logger.info("=" * 60)
    logger.info("WebSocket Client Test - Task 31")
    logger.info("=" * 60)
    logger.info("")
    logger.info("Testing Socket.IO connection and event handling...")
    logger.info("")

    # Run the test
    asyncio.run(test_websocket_connection())

    logger.info("")
    logger.info("✅ Test completed!")
    logger.info("=" * 60)
