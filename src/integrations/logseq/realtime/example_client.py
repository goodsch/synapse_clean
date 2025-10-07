"""
Example WebSocket Client for LogSeq Real-time Sync

Demonstrates how to connect to the WebSocket server and receive real-time events.
"""

import asyncio
import json
import logging
from datetime import datetime
from typing import Optional, Dict, Any

import websockets
from websockets.client import WebSocketClientProtocol


class LogseqRealtimeClient:
    """
    WebSocket client for receiving real-time LogSeq sync events.

    Features:
    - Auto-reconnection with exponential backoff
    - Heartbeat monitoring
    - Event filtering
    - Connection state tracking
    """

    def __init__(self,
                 uri: str = "ws://localhost:8765",
                 event_filter: Optional[Dict[str, Any]] = None):
        """
        Initialize realtime client.

        Args:
            uri: WebSocket server URI
            event_filter: Optional filter for events (page_id, tag, namespace, event_types)
        """
        self.uri = uri
        self.event_filter = event_filter or {}
        self.logger = logging.getLogger(__name__)

        self._websocket: Optional[WebSocketClientProtocol] = None
        self._connected = False
        self._reconnect_attempts = 0
        self._max_reconnect_attempts = 5
        self._reconnect_delay = 1  # seconds, exponential backoff

        # Event callbacks
        self._event_handlers: Dict[str, list] = {}

    async def connect(self):
        """Connect to WebSocket server"""
        try:
            self._websocket = await websockets.connect(self.uri)
            self._connected = True
            self._reconnect_attempts = 0

            self.logger.info(f"Connected to {self.uri}")

            # Perform handshake
            await self._handshake()

            # Start message handler
            asyncio.create_task(self._message_handler())

            # Start heartbeat
            asyncio.create_task(self._heartbeat_sender())

        except Exception as e:
            self.logger.error(f"Connection failed: {e}")
            await self._reconnect()

    async def _handshake(self):
        """Perform connection handshake"""
        handshake = {
            'type': 'handshake',
            'filter': self.event_filter
        }
        await self._websocket.send(json.dumps(handshake))
        self.logger.info(f"Handshake sent with filter: {self.event_filter}")

    async def _message_handler(self):
        """Handle incoming messages"""
        try:
            async for message in self._websocket:
                await self._handle_message(message)
        except websockets.exceptions.ConnectionClosed:
            self.logger.warning("Connection closed")
            self._connected = False
            await self._reconnect()
        except Exception as e:
            self.logger.error(f"Error in message handler: {e}")

    async def _handle_message(self, message: str):
        """Handle incoming message"""
        try:
            data = json.loads(message)
            msg_type = data.get('type')

            if msg_type == 'event':
                # Single event
                event = data.get('event', {})
                await self._dispatch_event(event)

            elif msg_type == 'batch':
                # Batched events
                events = data.get('events', [])
                for event in events:
                    await self._dispatch_event(event)

            elif msg_type == 'heartbeat_request':
                # Respond to heartbeat
                await self._websocket.send(json.dumps({'type': 'heartbeat'}))

            elif msg_type == 'heartbeat_ack':
                # Heartbeat acknowledged
                self.logger.debug("Heartbeat acknowledged")

            elif msg_type == 'pong':
                # Pong response
                self.logger.debug("Pong received")

        except json.JSONDecodeError:
            self.logger.warning(f"Invalid JSON received: {message}")
        except Exception as e:
            self.logger.error(f"Error handling message: {e}")

    async def _dispatch_event(self, event: Dict[str, Any]):
        """Dispatch event to registered handlers"""
        event_type = event.get('event_type')

        # Call handlers for specific event type
        if event_type in self._event_handlers:
            for handler in self._event_handlers[event_type]:
                try:
                    await handler(event)
                except Exception as e:
                    self.logger.error(f"Error in event handler: {e}")

        # Call handlers for all events
        if '*' in self._event_handlers:
            for handler in self._event_handlers['*']:
                try:
                    await handler(event)
                except Exception as e:
                    self.logger.error(f"Error in wildcard handler: {e}")

    async def _heartbeat_sender(self):
        """Send periodic heartbeats"""
        while self._connected:
            try:
                await asyncio.sleep(25)  # Send every 25 seconds
                if self._connected and self._websocket:
                    await self._websocket.send(json.dumps({'type': 'ping'}))
            except Exception as e:
                self.logger.error(f"Error sending heartbeat: {e}")
                break

    async def _reconnect(self):
        """Attempt to reconnect with exponential backoff"""
        if self._reconnect_attempts >= self._max_reconnect_attempts:
            self.logger.error("Max reconnection attempts reached")
            return

        self._reconnect_attempts += 1
        delay = self._reconnect_delay * (2 ** (self._reconnect_attempts - 1))

        self.logger.info(
            f"Reconnecting in {delay}s (attempt {self._reconnect_attempts})"
        )
        await asyncio.sleep(delay)

        await self.connect()

    def on(self, event_type: str, handler):
        """
        Register event handler.

        Args:
            event_type: Event type to listen for (or '*' for all events)
            handler: Async function to handle event
        """
        if event_type not in self._event_handlers:
            self._event_handlers[event_type] = []
        self._event_handlers[event_type].append(handler)

    async def update_filter(self, event_filter: Dict[str, Any]):
        """
        Update event filter.

        Args:
            event_filter: New filter specification
        """
        self.event_filter = event_filter
        if self._connected and self._websocket:
            await self._websocket.send(json.dumps({
                'type': 'update_filter',
                'filter': event_filter
            }))
            self.logger.info(f"Filter updated: {event_filter}")

    async def disconnect(self):
        """Disconnect from server"""
        self._connected = False
        if self._websocket:
            await self._websocket.close()
            self.logger.info("Disconnected from server")

    @property
    def is_connected(self) -> bool:
        """Check if currently connected"""
        return self._connected


# Example usage
async def main():
    """Example client usage"""
    logging.basicConfig(
        level=logging.INFO,
        format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
    )

    # Create client with filter
    client = LogseqRealtimeClient(
        uri="ws://localhost:8765",
        event_filter={
            'event_types': ['page_updated', 'sync_completed'],
            'namespace': 'work'  # Only events from 'work' namespace
        }
    )

    # Register event handlers
    @client.on('page_updated')
    async def on_page_updated(event):
        data = event.get('data', {})
        print(f"📄 Page updated: {data.get('page_name')}")
        print(f"   Changes: {data.get('changes')}")

    @client.on('block_changed')
    async def on_block_changed(event):
        data = event.get('data', {})
        print(f"📝 Block changed: {data.get('change_type')}")
        print(f"   Content: {data.get('content')}")

    @client.on('sync_started')
    async def on_sync_started(event):
        data = event.get('data', {})
        print(f"🔄 Sync started: {data.get('sync_type')}")

    @client.on('sync_completed')
    async def on_sync_completed(event):
        data = event.get('data', {})
        result = data.get('result', {})
        print(f"✅ Sync completed: {result.get('status')}")
        print(f"   Pages: {result.get('pages_synced')}, "
              f"Blocks: {result.get('blocks_synced')}")

    @client.on('sync_error')
    async def on_sync_error(event):
        data = event.get('data', {})
        print(f"❌ Sync error: {data.get('error_type')}")
        print(f"   Message: {data.get('message')}")

    # Catch all events
    @client.on('*')
    async def on_any_event(event):
        timestamp = event.get('timestamp')
        event_type = event.get('event_type')
        print(f"[{timestamp}] {event_type}")

    try:
        # Connect to server
        await client.connect()

        # Wait for events
        while client.is_connected:
            await asyncio.sleep(1)

    except KeyboardInterrupt:
        print("\nShutting down...")
    finally:
        await client.disconnect()


if __name__ == "__main__":
    asyncio.run(main())
