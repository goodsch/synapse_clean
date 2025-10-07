"""
WebSocket Server for Real-time LogSeq Synchronization

Provides real-time event broadcasting for LogSeq sync operations with:
- Connection lifecycle management
- Event broadcasting with filtering
- Auto-reconnection with exponential backoff
- Rate limiting and batching
- Integration with LogseqSyncEngine
"""

import asyncio
import json
import logging
import time
from collections import defaultdict
from dataclasses import dataclass, asdict, field
from datetime import datetime, timezone
from enum import Enum
from typing import Dict, List, Optional, Set, Any, Callable
from uuid import uuid4

import websockets
from websockets.server import WebSocketServerProtocol
from websockets.exceptions import ConnectionClosed


class ConnectionState(Enum):
    """WebSocket connection state"""
    CONNECTING = "connecting"
    CONNECTED = "connected"
    DISCONNECTING = "disconnecting"
    DISCONNECTED = "disconnected"


class EventType(Enum):
    """Real-time event types"""
    PAGE_UPDATED = "page_updated"
    BLOCK_CHANGED = "block_changed"
    LINK_MODIFIED = "link_modified"
    SYNC_STARTED = "sync_started"
    SYNC_COMPLETED = "sync_completed"
    SYNC_ERROR = "sync_error"
    CONNECTION_ACK = "connection_ack"
    HEARTBEAT = "heartbeat"


@dataclass
class WebSocketEvent:
    """WebSocket event data structure"""
    event_type: EventType
    data: Dict[str, Any]
    timestamp: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
    event_id: str = field(default_factory=lambda: str(uuid4()))

    # Optional filtering metadata
    page_id: Optional[str] = None
    tag: Optional[str] = None
    namespace: Optional[str] = None

    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary for JSON serialization"""
        return {
            'event_type': self.event_type.value,
            'data': self.data,
            'timestamp': self.timestamp.isoformat(),
            'event_id': self.event_id,
            'page_id': self.page_id,
            'tag': self.tag,
            'namespace': self.namespace
        }

    def matches_filter(self, filter_spec: Dict[str, Any]) -> bool:
        """Check if event matches filter specification"""
        if not filter_spec:
            return True

        if 'event_types' in filter_spec:
            if self.event_type not in filter_spec['event_types']:
                return False

        if 'page_id' in filter_spec and filter_spec['page_id'] != self.page_id:
            return False

        if 'tag' in filter_spec and filter_spec['tag'] != self.tag:
            return False

        if 'namespace' in filter_spec and filter_spec['namespace'] != self.namespace:
            return False

        return True


@dataclass
class ClientConnection:
    """Represents a WebSocket client connection"""
    client_id: str
    websocket: WebSocketServerProtocol
    state: ConnectionState = ConnectionState.CONNECTING
    connected_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
    last_heartbeat: datetime = field(default_factory=lambda: datetime.now(timezone.utc))

    # Event filtering
    event_filter: Dict[str, Any] = field(default_factory=dict)

    # Rate limiting
    event_count: int = 0
    event_window_start: datetime = field(default_factory=lambda: datetime.now(timezone.utc))

    # Batching
    batched_events: List[WebSocketEvent] = field(default_factory=list)
    last_batch_sent: datetime = field(default_factory=lambda: datetime.now(timezone.utc))


class WebSocketManager:
    """
    Manages WebSocket connections for real-time LogSeq synchronization.

    Features:
    - Connection lifecycle management
    - Heartbeat/ping-pong monitoring
    - Auto-reconnection support
    - Event broadcasting with filtering
    - Rate limiting (100 events/minute per connection)
    - Event batching (100ms window)
    """

    # Configuration constants
    HEARTBEAT_INTERVAL = 30  # seconds
    HEARTBEAT_TIMEOUT = 90  # 3 missed heartbeats
    HANDSHAKE_TIMEOUT = 30  # seconds
    IDLE_TIMEOUT = 300  # 5 minutes
    MAX_RECONNECT_ATTEMPTS = 5
    RECONNECT_BASE_DELAY = 1  # seconds (exponential backoff)
    RATE_LIMIT_EVENTS = 100  # events per minute
    RATE_LIMIT_WINDOW = 60  # seconds
    BATCH_WINDOW = 0.1  # 100ms

    def __init__(self, host: str = "0.0.0.0", port: int = 8765):
        """
        Initialize WebSocket manager.

        Args:
            host: Host address to bind to
            port: Port to listen on
        """
        self.host = host
        self.port = port
        self.logger = logging.getLogger(__name__)

        # Connection tracking
        self._connections: Dict[str, ClientConnection] = {}
        self._websocket_to_client_id: Dict[WebSocketServerProtocol, str] = {}

        # Event queue for batching
        self._event_queue: List[WebSocketEvent] = []

        # Background tasks
        self._server_task: Optional[asyncio.Task] = None
        self._heartbeat_task: Optional[asyncio.Task] = None
        self._batch_task: Optional[asyncio.Task] = None

        # Server instance
        self._server: Optional[websockets.WebSocketServer] = None

        # Statistics
        self._stats = {
            'total_connections': 0,
            'active_connections': 0,
            'events_sent': 0,
            'events_batched': 0,
            'rate_limited': 0
        }

    async def start(self):
        """Start WebSocket server and background tasks"""
        self.logger.info(f"Starting WebSocket server on {self.host}:{self.port}")

        # Start WebSocket server
        self._server = await websockets.serve(
            self._handle_connection,
            self.host,
            self.port,
            ping_interval=None,  # We handle heartbeats manually
            ping_timeout=None
        )

        # Start background tasks
        self._heartbeat_task = asyncio.create_task(self._heartbeat_monitor())
        self._batch_task = asyncio.create_task(self._batch_processor())

        self.logger.info("WebSocket server started successfully")

    async def stop(self):
        """Stop WebSocket server and cleanup"""
        self.logger.info("Stopping WebSocket server")

        # Cancel background tasks
        if self._heartbeat_task:
            self._heartbeat_task.cancel()
        if self._batch_task:
            self._batch_task.cancel()

        # Close all connections
        close_tasks = [
            self._close_connection(client_id, code=1000, reason="Server shutdown")
            for client_id in list(self._connections.keys())
        ]
        if close_tasks:
            await asyncio.gather(*close_tasks, return_exceptions=True)

        # Stop server
        if self._server:
            self._server.close()
            await self._server.wait_closed()

        self.logger.info("WebSocket server stopped")

    async def _handle_connection(self, websocket: WebSocketServerProtocol, path: str):
        """
        Handle new WebSocket connection.

        Args:
            websocket: WebSocket connection
            path: Request path
        """
        client_id = str(uuid4())
        client = ClientConnection(
            client_id=client_id,
            websocket=websocket,
            state=ConnectionState.CONNECTING
        )

        self._connections[client_id] = client
        self._websocket_to_client_id[websocket] = client_id
        self._stats['total_connections'] += 1
        self._stats['active_connections'] += 1

        self.logger.info(f"New connection: {client_id} from {websocket.remote_address}")

        try:
            # Handshake timeout
            await asyncio.wait_for(
                self._perform_handshake(client),
                timeout=self.HANDSHAKE_TIMEOUT
            )

            # Connection successful
            client.state = ConnectionState.CONNECTED
            await self._send_event(client_id, WebSocketEvent(
                event_type=EventType.CONNECTION_ACK,
                data={'client_id': client_id, 'status': 'connected'}
            ))

            # Handle messages
            async for message in websocket:
                await self._handle_message(client_id, message)

        except asyncio.TimeoutError:
            self.logger.warning(f"Handshake timeout for {client_id}")
            await self._close_connection(client_id, code=1008, reason="Handshake timeout")
        except ConnectionClosed as e:
            self.logger.info(f"Connection closed: {client_id} (code={e.code}, reason={e.reason})")
        except Exception as e:
            self.logger.error(f"Error handling connection {client_id}: {e}", exc_info=True)
        finally:
            await self._cleanup_connection(client_id)

    async def _perform_handshake(self, client: ClientConnection):
        """
        Perform connection handshake.

        Args:
            client: Client connection to handshake
        """
        # Wait for handshake message
        message = await client.websocket.recv()
        data = json.loads(message)

        if data.get('type') != 'handshake':
            raise ValueError("Invalid handshake message")

        # Store event filter if provided
        if 'filter' in data:
            client.event_filter = data['filter']
            self.logger.info(f"Client {client.client_id} registered filter: {client.event_filter}")

    async def _handle_message(self, client_id: str, message: str):
        """
        Handle incoming WebSocket message.

        Args:
            client_id: Client ID
            message: Raw message string
        """
        client = self._connections.get(client_id)
        if not client:
            return

        try:
            data = json.loads(message)
            msg_type = data.get('type')

            if msg_type == 'heartbeat':
                # Update heartbeat timestamp
                client.last_heartbeat = datetime.now(timezone.utc)
                await self._send_raw(client_id, json.dumps({
                    'type': 'heartbeat_ack',
                    'timestamp': datetime.now(timezone.utc).isoformat()
                }))

            elif msg_type == 'update_filter':
                # Update event filter
                client.event_filter = data.get('filter', {})
                self.logger.info(f"Updated filter for {client_id}: {client.event_filter}")

            elif msg_type == 'ping':
                # Simple ping-pong
                await self._send_raw(client_id, json.dumps({'type': 'pong'}))

        except json.JSONDecodeError:
            self.logger.warning(f"Invalid JSON from {client_id}: {message}")
        except Exception as e:
            self.logger.error(f"Error handling message from {client_id}: {e}")

    async def _heartbeat_monitor(self):
        """Monitor connections for heartbeat timeouts"""
        while True:
            try:
                await asyncio.sleep(self.HEARTBEAT_INTERVAL)

                now = datetime.now(timezone.utc)
                timeout_clients = []

                for client_id, client in self._connections.items():
                    if client.state != ConnectionState.CONNECTED:
                        continue

                    # Check heartbeat timeout
                    elapsed = (now - client.last_heartbeat).total_seconds()
                    if elapsed > self.HEARTBEAT_TIMEOUT:
                        self.logger.warning(
                            f"Heartbeat timeout for {client_id} ({elapsed:.1f}s)"
                        )
                        timeout_clients.append(client_id)
                    else:
                        # Send heartbeat request
                        await self._send_raw(client_id, json.dumps({
                            'type': 'heartbeat_request'
                        }))

                # Close timed-out connections
                for client_id in timeout_clients:
                    await self._close_connection(
                        client_id,
                        code=1001,
                        reason="Heartbeat timeout"
                    )

            except asyncio.CancelledError:
                break
            except Exception as e:
                self.logger.error(f"Error in heartbeat monitor: {e}")

    async def _batch_processor(self):
        """Process batched events every BATCH_WINDOW seconds"""
        while True:
            try:
                await asyncio.sleep(self.BATCH_WINDOW)

                now = datetime.now(timezone.utc)

                for client_id, client in list(self._connections.items()):
                    if not client.batched_events:
                        continue

                    elapsed = (now - client.last_batch_sent).total_seconds()
                    if elapsed >= self.BATCH_WINDOW:
                        # Send batched events
                        await self._send_batch(client_id, client.batched_events)
                        client.batched_events.clear()
                        client.last_batch_sent = now
                        self._stats['events_batched'] += 1

            except asyncio.CancelledError:
                break
            except Exception as e:
                self.logger.error(f"Error in batch processor: {e}")

    async def broadcast_event(self,
                             event: WebSocketEvent,
                             client_ids: Optional[List[str]] = None):
        """
        Broadcast event to clients.

        Args:
            event: Event to broadcast
            client_ids: Specific clients (None = all connected clients)
        """
        targets = client_ids or list(self._connections.keys())

        for client_id in targets:
            client = self._connections.get(client_id)
            if not client or client.state != ConnectionState.CONNECTED:
                continue

            # Check event filter
            if not event.matches_filter(client.event_filter):
                continue

            # Check rate limiting
            if not self._check_rate_limit(client):
                self._stats['rate_limited'] += 1
                self.logger.debug(f"Rate limited event for {client_id}")
                continue

            # Add to batch
            client.batched_events.append(event)

    async def _send_event(self, client_id: str, event: WebSocketEvent):
        """
        Send event immediately (bypassing batching).

        Args:
            client_id: Target client ID
            event: Event to send
        """
        await self._send_raw(client_id, json.dumps({
            'type': 'event',
            'event': event.to_dict()
        }))
        self._stats['events_sent'] += 1

    async def _send_batch(self, client_id: str, events: List[WebSocketEvent]):
        """
        Send batched events.

        Args:
            client_id: Target client ID
            events: List of events to send
        """
        if not events:
            return

        await self._send_raw(client_id, json.dumps({
            'type': 'batch',
            'events': [e.to_dict() for e in events],
            'count': len(events)
        }))
        self._stats['events_sent'] += len(events)

    async def _send_raw(self, client_id: str, message: str):
        """
        Send raw message to client.

        Args:
            client_id: Target client ID
            message: Raw message string
        """
        client = self._connections.get(client_id)
        if not client or client.state != ConnectionState.CONNECTED:
            return

        try:
            await client.websocket.send(message)
        except ConnectionClosed:
            self.logger.debug(f"Cannot send to closed connection: {client_id}")
        except Exception as e:
            self.logger.error(f"Error sending to {client_id}: {e}")

    def _check_rate_limit(self, client: ClientConnection) -> bool:
        """
        Check if client is within rate limit.

        Args:
            client: Client connection to check

        Returns:
            True if within limit, False if exceeded
        """
        now = datetime.now(timezone.utc)
        window_elapsed = (now - client.event_window_start).total_seconds()

        # Reset window if expired
        if window_elapsed >= self.RATE_LIMIT_WINDOW:
            client.event_count = 0
            client.event_window_start = now
            window_elapsed = 0

        # Check limit
        if client.event_count >= self.RATE_LIMIT_EVENTS:
            return False

        client.event_count += 1
        return True

    async def _close_connection(self,
                                client_id: str,
                                code: int = 1000,
                                reason: str = ""):
        """
        Close client connection.

        Args:
            client_id: Client ID to close
            code: Close code
            reason: Close reason
        """
        client = self._connections.get(client_id)
        if not client:
            return

        client.state = ConnectionState.DISCONNECTING

        try:
            await client.websocket.close(code=code, reason=reason)
        except Exception as e:
            self.logger.error(f"Error closing connection {client_id}: {e}")
        finally:
            client.state = ConnectionState.DISCONNECTED

    async def _cleanup_connection(self, client_id: str):
        """
        Clean up connection resources.

        Args:
            client_id: Client ID to cleanup
        """
        client = self._connections.pop(client_id, None)
        if client:
            self._websocket_to_client_id.pop(client.websocket, None)
            self._stats['active_connections'] -= 1

            self.logger.info(
                f"Connection cleaned up: {client_id} "
                f"(duration: {(datetime.now(timezone.utc) - client.connected_at).total_seconds():.1f}s)"
            )

    def get_stats(self) -> Dict[str, Any]:
        """Get connection and event statistics"""
        return {
            **self._stats,
            'active_clients': [
                {
                    'client_id': client_id,
                    'connected_at': client.connected_at.isoformat(),
                    'event_filter': client.event_filter,
                    'event_count': client.event_count,
                    'batched_events': len(client.batched_events)
                }
                for client_id, client in self._connections.items()
                if client.state == ConnectionState.CONNECTED
            ]
        }

    def get_connection_count(self) -> int:
        """Get number of active connections"""
        return len([
            c for c in self._connections.values()
            if c.state == ConnectionState.CONNECTED
        ])


class LogseqRealtimeSync:
    """
    Integration layer between LogseqSyncEngine and WebSocketManager.

    Emits WebSocket events for sync operations.
    """

    def __init__(self,
                 ws_manager: WebSocketManager,
                 sync_engine: Optional[Any] = None):
        """
        Initialize realtime sync.

        Args:
            ws_manager: WebSocket manager instance
            sync_engine: LogseqSyncEngine instance (optional for testing)
        """
        self.ws_manager = ws_manager
        self.sync_engine = sync_engine
        self.logger = logging.getLogger(__name__)

    async def emit_sync_started(self, sync_type: str, metadata: Dict[str, Any] = None):
        """Emit sync started event"""
        event = WebSocketEvent(
            event_type=EventType.SYNC_STARTED,
            data={
                'sync_type': sync_type,
                'metadata': metadata or {},
                'timestamp': datetime.now(timezone.utc).isoformat()
            }
        )
        await self.ws_manager.broadcast_event(event)

    async def emit_sync_completed(self,
                                  sync_type: str,
                                  result: Dict[str, Any],
                                  metadata: Dict[str, Any] = None):
        """Emit sync completed event"""
        event = WebSocketEvent(
            event_type=EventType.SYNC_COMPLETED,
            data={
                'sync_type': sync_type,
                'result': result,
                'metadata': metadata or {},
                'timestamp': datetime.now(timezone.utc).isoformat()
            }
        )
        await self.ws_manager.broadcast_event(event)

    async def emit_page_updated(self,
                                page_id: str,
                                page_name: str,
                                changes: Dict[str, Any],
                                namespace: Optional[str] = None):
        """Emit page updated event"""
        event = WebSocketEvent(
            event_type=EventType.PAGE_UPDATED,
            data={
                'page_id': page_id,
                'page_name': page_name,
                'changes': changes
            },
            page_id=page_id,
            namespace=namespace
        )
        await self.ws_manager.broadcast_event(event)

    async def emit_block_changed(self,
                                 block_id: str,
                                 page_id: str,
                                 content: str,
                                 change_type: str):
        """Emit block changed event"""
        event = WebSocketEvent(
            event_type=EventType.BLOCK_CHANGED,
            data={
                'block_id': block_id,
                'page_id': page_id,
                'content': content,
                'change_type': change_type  # 'created', 'updated', 'deleted'
            },
            page_id=page_id
        )
        await self.ws_manager.broadcast_event(event)

    async def emit_link_modified(self,
                                 link_type: str,
                                 source_page: str,
                                 target_page: str,
                                 modification: str):
        """Emit link modified event"""
        event = WebSocketEvent(
            event_type=EventType.LINK_MODIFIED,
            data={
                'link_type': link_type,
                'source_page': source_page,
                'target_page': target_page,
                'modification': modification  # 'created', 'deleted'
            }
        )
        await self.ws_manager.broadcast_event(event)

    async def emit_error(self, error_type: str, error_message: str, context: Dict[str, Any] = None):
        """Emit sync error event"""
        event = WebSocketEvent(
            event_type=EventType.SYNC_ERROR,
            data={
                'error_type': error_type,
                'message': error_message,
                'context': context or {}
            }
        )
        await self.ws_manager.broadcast_event(event)


# Example usage and standalone server
async def main():
    """Run standalone WebSocket server"""
    logging.basicConfig(
        level=logging.INFO,
        format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
    )

    # Create WebSocket manager
    ws_manager = WebSocketManager(host="0.0.0.0", port=8765)

    # Create realtime sync integration
    realtime_sync = LogseqRealtimeSync(ws_manager)

    try:
        # Start server
        await ws_manager.start()

        # Example: Emit some test events
        await asyncio.sleep(2)
        await realtime_sync.emit_sync_started("full_sync", {"pages": 10})

        # Keep running
        while True:
            await asyncio.sleep(10)
            stats = ws_manager.get_stats()
            logging.info(f"Server stats: {stats}")

    except KeyboardInterrupt:
        logging.info("Shutting down...")
    finally:
        await ws_manager.stop()


if __name__ == "__main__":
    asyncio.run(main())
