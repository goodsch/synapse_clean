"""
WebSocket Manager for Real-time Updates - Task 31

Provides Socket.IO integration for real-time communication between
Cortex backend and NeuroGarden frontend.

Features:
- Document lifecycle events (added, deleted)
- Real-time search results
- Knowledge graph updates
- Library statistics updates
- Room-based messaging (per-user isolation)
- Connection pooling and authentication
"""

import logging
from typing import Dict, Any, Optional, List, Set
from datetime import datetime
from uuid import UUID

import socketio
from fastapi import FastAPI

logger = logging.getLogger(__name__)


class WebSocketManager:
    """
    Manages Socket.IO connections and real-time event broadcasting.

    Events:
    - document:added - New document ingested
    - document:deleted - Document removed
    - search:result - Real-time search results
    - graph:updated - Knowledge graph changes
    - stats:updated - Library statistics updated
    - processing:status - Processing job status updates
    """

    def __init__(self):
        """Initialize Socket.IO server with CORS support"""
        self.sio = socketio.AsyncServer(
            async_mode='asgi',
            cors_allowed_origins=[
                "http://localhost:5173",  # NeuroGarden dev server
                "http://localhost:3000",  # Alternative frontend port
                "http://127.0.0.1:5173",
                "http://127.0.0.1:3000",
            ],
            logger=False,  # Disable Socket.IO default logging (use our logger)
            engineio_logger=False,
        )

        # Track connected clients
        self.clients: Dict[str, Dict[str, Any]] = {}

        # Track user rooms (for per-user messaging)
        self.user_rooms: Dict[str, Set[str]] = {}

        # Setup event handlers
        self._setup_handlers()

        logger.info("WebSocket manager initialized")

    def _setup_handlers(self):
        """Setup Socket.IO event handlers"""

        @self.sio.event
        async def connect(sid, environ, auth):
            """Handle client connection"""
            try:
                # Optional: Extract user info from auth dict
                user_id = auth.get('user_id', 'anonymous') if auth else 'anonymous'

                # Store client info
                self.clients[sid] = {
                    'user_id': user_id,
                    'connected_at': datetime.utcnow(),
                    'environ': environ,
                }

                # Add to user room
                if user_id not in self.user_rooms:
                    self.user_rooms[user_id] = set()
                self.user_rooms[user_id].add(sid)

                # Join user-specific room
                await self.sio.enter_room(sid, f"user:{user_id}")

                logger.info(f"Client connected: sid={sid}, user_id={user_id}")

                # Send welcome message
                await self.sio.emit('connected', {
                    'message': 'Connected to Synapse WebSocket',
                    'timestamp': datetime.utcnow().isoformat(),
                }, room=sid)

                return True

            except Exception as e:
                logger.error(f"Connection error for sid={sid}: {e}")
                return False

        @self.sio.event
        async def disconnect(sid):
            """Handle client disconnection"""
            try:
                client_info = self.clients.get(sid)
                if client_info:
                    user_id = client_info['user_id']

                    # Remove from user room
                    if user_id in self.user_rooms:
                        self.user_rooms[user_id].discard(sid)
                        if not self.user_rooms[user_id]:
                            del self.user_rooms[user_id]

                    # Leave user-specific room
                    await self.sio.leave_room(sid, f"user:{user_id}")

                    logger.info(f"Client disconnected: sid={sid}, user_id={user_id}")

                    # Remove client info
                    del self.clients[sid]

            except Exception as e:
                logger.error(f"Disconnection error for sid={sid}: {e}")

        @self.sio.event
        async def subscribe(sid, data):
            """Subscribe to specific event channels"""
            try:
                channels = data.get('channels', [])
                for channel in channels:
                    await self.sio.enter_room(sid, f"channel:{channel}")
                    logger.debug(f"Client {sid} subscribed to channel: {channel}")

                await self.sio.emit('subscribed', {
                    'channels': channels,
                    'timestamp': datetime.utcnow().isoformat(),
                }, room=sid)

            except Exception as e:
                logger.error(f"Subscribe error for sid={sid}: {e}")

        @self.sio.event
        async def unsubscribe(sid, data):
            """Unsubscribe from specific event channels"""
            try:
                channels = data.get('channels', [])
                for channel in channels:
                    await self.sio.leave_room(sid, f"channel:{channel}")
                    logger.debug(f"Client {sid} unsubscribed from channel: {channel}")

                await self.sio.emit('unsubscribed', {
                    'channels': channels,
                    'timestamp': datetime.utcnow().isoformat(),
                }, room=sid)

            except Exception as e:
                logger.error(f"Unsubscribe error for sid={sid}: {e}")

    # ==================== Event Emitters ====================

    async def emit_document_added(
        self,
        document_id: UUID,
        title: str,
        source_type: str,
        metadata: Optional[Dict[str, Any]] = None,
        user_id: Optional[str] = None
    ):
        """
        Emit document added event.

        Args:
            document_id: Document UUID
            title: Document title
            source_type: Source type (text, file, url, etc.)
            metadata: Additional document metadata
            user_id: Optional user ID for targeted messaging
        """
        try:
            event_data = {
                'event': 'document:added',
                'document_id': str(document_id),
                'title': title,
                'source_type': source_type,
                'metadata': metadata or {},
                'timestamp': datetime.utcnow().isoformat(),
            }

            # Emit to specific user or broadcast to all
            room = f"user:{user_id}" if user_id else None
            await self.sio.emit('document:added', event_data, room=room)

            logger.debug(f"Emitted document:added event: {document_id}")

        except Exception as e:
            logger.error(f"Error emitting document:added event: {e}")

    async def emit_document_deleted(
        self,
        document_id: UUID,
        user_id: Optional[str] = None
    ):
        """
        Emit document deleted event.

        Args:
            document_id: Document UUID
            user_id: Optional user ID for targeted messaging
        """
        try:
            event_data = {
                'event': 'document:deleted',
                'document_id': str(document_id),
                'timestamp': datetime.utcnow().isoformat(),
            }

            room = f"user:{user_id}" if user_id else None
            await self.sio.emit('document:deleted', event_data, room=room)

            logger.debug(f"Emitted document:deleted event: {document_id}")

        except Exception as e:
            logger.error(f"Error emitting document:deleted event: {e}")

    async def emit_search_result(
        self,
        query: str,
        results: List[Dict[str, Any]],
        total_results: int,
        user_id: Optional[str] = None
    ):
        """
        Emit real-time search results.

        Args:
            query: Search query
            results: Search result items
            total_results: Total number of results
            user_id: Optional user ID for targeted messaging
        """
        try:
            event_data = {
                'event': 'search:result',
                'query': query,
                'results': results,
                'total_results': total_results,
                'timestamp': datetime.utcnow().isoformat(),
            }

            room = f"user:{user_id}" if user_id else None
            await self.sio.emit('search:result', event_data, room=room)

            logger.debug(f"Emitted search:result event: query={query}, results={total_results}")

        except Exception as e:
            logger.error(f"Error emitting search:result event: {e}")

    async def emit_graph_updated(
        self,
        update_type: str,
        node_count: Optional[int] = None,
        relationship_count: Optional[int] = None,
        metadata: Optional[Dict[str, Any]] = None,
        user_id: Optional[str] = None
    ):
        """
        Emit knowledge graph update event.

        Args:
            update_type: Type of update (node_added, relationship_added, etc.)
            node_count: Current node count
            relationship_count: Current relationship count
            metadata: Additional metadata
            user_id: Optional user ID for targeted messaging
        """
        try:
            event_data = {
                'event': 'graph:updated',
                'update_type': update_type,
                'node_count': node_count,
                'relationship_count': relationship_count,
                'metadata': metadata or {},
                'timestamp': datetime.utcnow().isoformat(),
            }

            room = f"user:{user_id}" if user_id else None
            await self.sio.emit('graph:updated', event_data, room=room)

            logger.debug(f"Emitted graph:updated event: type={update_type}")

        except Exception as e:
            logger.error(f"Error emitting graph:updated event: {e}")

    async def emit_stats_updated(
        self,
        total_documents: int,
        total_words: int,
        total_annotations: int,
        user_id: Optional[str] = None
    ):
        """
        Emit library statistics update event.

        Args:
            total_documents: Total document count
            total_words: Total word count
            total_annotations: Total annotation count
            user_id: Optional user ID for targeted messaging
        """
        try:
            event_data = {
                'event': 'stats:updated',
                'total_documents': total_documents,
                'total_words': total_words,
                'total_annotations': total_annotations,
                'timestamp': datetime.utcnow().isoformat(),
            }

            room = f"user:{user_id}" if user_id else None
            await self.sio.emit('stats:updated', event_data, room=room)

            logger.debug(f"Emitted stats:updated event: docs={total_documents}, words={total_words}")

        except Exception as e:
            logger.error(f"Error emitting stats:updated event: {e}")

    async def emit_processing_status(
        self,
        job_id: UUID,
        status: str,
        progress: float,
        message: Optional[str] = None,
        user_id: Optional[str] = None
    ):
        """
        Emit processing job status update.

        Args:
            job_id: Processing job UUID
            status: Job status (pending, processing, completed, failed)
            progress: Progress percentage (0.0 to 1.0)
            message: Optional status message
            user_id: Optional user ID for targeted messaging
        """
        try:
            event_data = {
                'event': 'processing:status',
                'job_id': str(job_id),
                'status': status,
                'progress': progress,
                'message': message,
                'timestamp': datetime.utcnow().isoformat(),
            }

            room = f"user:{user_id}" if user_id else None
            await self.sio.emit('processing:status', event_data, room=room)

            logger.debug(f"Emitted processing:status event: job={job_id}, status={status}")

        except Exception as e:
            logger.error(f"Error emitting processing:status event: {e}")

    # ==================== Utility Methods ====================

    def get_connected_clients(self) -> int:
        """Get count of currently connected clients"""
        return len(self.clients)

    def get_user_connections(self, user_id: str) -> int:
        """Get count of connections for a specific user"""
        return len(self.user_rooms.get(user_id, set()))

    def get_all_users(self) -> List[str]:
        """Get list of all connected user IDs"""
        return list(self.user_rooms.keys())


# Global WebSocket manager instance
ws_manager: Optional[WebSocketManager] = None


def get_ws_manager() -> WebSocketManager:
    """Get or create WebSocket manager instance"""
    global ws_manager
    if ws_manager is None:
        ws_manager = WebSocketManager()
    return ws_manager


def mount_websocket(app: FastAPI):
    """
    Mount Socket.IO app to FastAPI application.

    Args:
        app: FastAPI application instance
    """
    manager = get_ws_manager()

    # Create Socket.IO ASGI app
    socket_app = socketio.ASGIApp(
        manager.sio,
        other_asgi_app=app,
        socketio_path='/socket.io'
    )

    logger.info("Socket.IO mounted to FastAPI application at /socket.io")

    return socket_app
