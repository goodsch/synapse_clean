"""
Real-time LogSeq Synchronization Module

Provides WebSocket server for real-time event broadcasting during sync operations
and file system change detection for automatic sync triggering.
"""

from .websocket_server import (
    WebSocketManager,
    LogseqRealtimeSync,
    WebSocketEvent,
    EventType,
    ConnectionState,
    ClientConnection
)

from .change_detector import (
    ChangeDetector,
    ChangeType,
    DatabaseChange,
    WebSocketChangeEmitter,
    ChangeDetectorStats
)

__all__ = [
    # WebSocket components
    'WebSocketManager',
    'LogseqRealtimeSync',
    'WebSocketEvent',
    'EventType',
    'ConnectionState',
    'ClientConnection',

    # Change detection components
    'ChangeDetector',
    'ChangeType',
    'DatabaseChange',
    'WebSocketChangeEmitter',
    'ChangeDetectorStats'
]
