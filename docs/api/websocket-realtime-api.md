# WebSocket Real-time API - Task 31

## Overview

Socket.IO-based WebSocket server providing real-time updates for NeuroGarden frontend.

**Features:**
- Bidirectional real-time communication
- Event-based messaging with typed events
- Room-based messaging (per-user isolation)
- Connection pooling and automatic reconnection
- CORS support for frontend development

**Endpoint:** `ws://localhost:8000/socket.io`

---

## Architecture

### WebSocket Manager

**File:** `src/cortex/api/websocket_manager.py`

**Key Components:**
- `WebSocketManager` - Main Socket.IO server and event broadcaster
- `mount_websocket()` - ASGI middleware integration with FastAPI
- `get_ws_manager()` - Singleton accessor

**Integration:**
- Mounted in `src/cortex/api/main.py` via `mount_websocket(app)`
- Wraps FastAPI app with Socket.IO ASGI middleware
- Shares same HTTP server (no separate WebSocket server needed)

### Event Types

| Event | Direction | Description |
|-------|-----------|-------------|
| `connected` | Server → Client | Welcome message on successful connection |
| `document:added` | Server → Client | New document ingested |
| `document:deleted` | Server → Client | Document removed from system |
| `search:result` | Server → Client | Real-time search results |
| `graph:updated` | Server → Client | Knowledge graph changes |
| `stats:updated` | Server → Client | Library statistics updated |
| `processing:status` | Server → Client | Processing job status updates |
| `subscribe` | Client → Server | Subscribe to event channels |
| `unsubscribe` | Client → Server | Unsubscribe from channels |

---

## Client Connection

### JavaScript/TypeScript (NeuroGarden)

```javascript
import { io } from 'socket.io-client';

// Connect to WebSocket server
const socket = io('http://localhost:8000', {
  path: '/socket.io',
  auth: {
    user_id: 'current_user_id' // Optional
  },
  reconnection: true,
  reconnectionAttempts: 5,
  reconnectionDelay: 1000
});

// Handle connection events
socket.on('connect', () => {
  console.log('✅ Connected to Synapse WebSocket');
});

socket.on('disconnect', () => {
  console.log('❌ Disconnected from Synapse WebSocket');
});

socket.on('connected', (data) => {
  console.log('Welcome:', data.message);
});

// Subscribe to channels
socket.emit('subscribe', {
  channels: ['documents', 'search', 'graph', 'stats']
});

// Listen for events
socket.on('document:added', (data) => {
  console.log('New document:', data.title, data.document_id);
  // Update UI with new document
});

socket.on('stats:updated', (data) => {
  console.log('Stats:', data);
  // Update statistics display
});
```

### Python Client (Testing)

```python
import socketio
import asyncio

sio = socketio.AsyncClient()

@sio.event
async def connect():
    print('Connected!')

@sio.on('document:added')
async def on_document_added(data):
    print(f"Document added: {data['title']}")

await sio.connect(
    'http://localhost:8000',
    socketio_path='/socket.io',
    auth={'user_id': 'test_user'}
)

await sio.emit('subscribe', {'channels': ['documents']})
await sio.wait()
```

---

## Event Schemas

### `document:added`

**Trigger:** Document ingested via `/api/v1/ingest/text`, `/api/v1/ingest/file`, or `/api/v1/ingest/url`

```json
{
  "event": "document:added",
  "document_id": "550e8400-e29b-41d4-a716-446655440000",
  "title": "My Document",
  "source_type": "text",
  "metadata": {
    "author": "John Doe",
    "tags": ["research"]
  },
  "timestamp": "2025-10-04T12:34:56.789Z"
}
```

### `document:deleted`

**Trigger:** Document deleted from system

```json
{
  "event": "document:deleted",
  "document_id": "550e8400-e29b-41d4-a716-446655440000",
  "timestamp": "2025-10-04T12:34:56.789Z"
}
```

### `search:result`

**Trigger:** Search query executed

```json
{
  "event": "search:result",
  "query": "machine learning",
  "results": [
    {
      "document_id": "...",
      "title": "...",
      "score": 0.95
    }
  ],
  "total_results": 42,
  "timestamp": "2025-10-04T12:34:56.789Z"
}
```

### `graph:updated`

**Trigger:** Knowledge graph node/relationship added or modified

```json
{
  "event": "graph:updated",
  "update_type": "node_added",
  "node_count": 1234,
  "relationship_count": 5678,
  "metadata": {
    "node_type": "concept",
    "node_id": "..."
  },
  "timestamp": "2025-10-04T12:34:56.789Z"
}
```

### `stats:updated`

**Trigger:** Library statistics queried via `/api/v1/documents/stats`

```json
{
  "event": "stats:updated",
  "total_documents": 42,
  "total_words": 123456,
  "total_annotations": 89,
  "timestamp": "2025-10-04T12:34:56.789Z"
}
```

### `processing:status`

**Trigger:** Background processing job status changes

```json
{
  "event": "processing:status",
  "job_id": "550e8400-e29b-41d4-a716-446655440000",
  "status": "completed",
  "progress": 1.0,
  "message": "Processing completed successfully",
  "timestamp": "2025-10-04T12:34:56.789Z"
}
```

---

## Room-based Messaging

### User-specific Rooms

Each connected client is automatically added to a room: `user:{user_id}`

**Targeted messaging:**
```python
# Emit to specific user only
await ws_manager.emit_document_added(
    document_id=doc_id,
    title="Private Document",
    source_type="text",
    user_id="user123"  # Only this user receives the event
)

# Broadcast to all users
await ws_manager.emit_stats_updated(
    total_documents=100,
    total_words=50000,
    total_annotations=500
    # No user_id = broadcast
)
```

### Custom Channels

Clients can subscribe to custom channels:

```javascript
// Subscribe to multiple channels
socket.emit('subscribe', {
  channels: ['documents', 'search', 'analytics']
});

// Unsubscribe from channels
socket.emit('unsubscribe', {
  channels: ['analytics']
});
```

---

## Testing

### Install Dependencies

```bash
# Backend (already in requirements.txt)
pip install python-socketio==5.10.0 python-engineio==4.8.0

# Frontend (NeuroGarden)
cd src/neurogarden
npm install socket.io-client
```

### Run Test Client

```bash
# Terminal 1: Start Cortex API
cd src/cortex
uvicorn api.main:socket_app --reload --host 0.0.0.0 --port 8000

# Terminal 2: Run test client
python scripts/test-websocket-client.py

# Terminal 3: Trigger events (ingest document)
curl -X POST http://localhost:8000/api/v1/ingest/text \
  -H "Content-Type: application/json" \
  -d '{
    "text": "Test document content",
    "title": "Test Document",
    "metadata": {"source": "test"}
  }'
```

**Expected output in Terminal 2:**
```
📡 Welcome message: {'message': 'Connected to Synapse WebSocket', ...}
📄 Document added: Test Document (ID: 550e8400-...)
   Source: text, Time: 2025-10-04T12:34:56.789Z
```

### Integration Test

```python
# tests/integration/test_websocket.py
import pytest
import socketio

@pytest.mark.asyncio
async def test_websocket_connection():
    """Test WebSocket connection and document:added event"""
    sio = socketio.AsyncClient()

    received_events = []

    @sio.on('document:added')
    async def on_doc_added(data):
        received_events.append(data)

    await sio.connect('http://localhost:8000', socketio_path='/socket.io')

    # Trigger document ingestion
    # ... (use httpx to POST to /api/v1/ingest/text)

    # Wait for event
    await asyncio.sleep(1)

    assert len(received_events) == 1
    assert received_events[0]['title'] == 'Test Document'

    await sio.disconnect()
```

---

## Performance Considerations

### Connection Pooling

- Automatic connection pooling via Socket.IO
- Reconnection with exponential backoff
- Heartbeat/ping-pong for connection health

### Scaling

**Single Instance:**
- Current implementation: In-memory connection tracking
- Suitable for: Development, small deployments (<100 concurrent users)

**Multi-Instance (Future):**
- Use Redis adapter for Socket.IO
- Enable horizontal scaling
- Shared connection state across instances

```python
# Future: Redis adapter for multi-instance scaling
import socketio

redis_manager = socketio.AsyncRedisManager('redis://localhost:6379')
sio = socketio.AsyncServer(
    client_manager=redis_manager,
    # ... other config
)
```

### Rate Limiting

**Current:** No rate limiting on WebSocket events

**Recommendation (Task 33):** Add rate limiting for high-frequency events
- Max 10 stats updates/minute per user
- Max 100 search results/minute per user

---

## Security Considerations

### Authentication

**Current:** Optional `auth.user_id` in connection handshake

**Future (Task 31 Auth):**
- JWT token validation in `connect` handler
- Session-based authentication
- User role/permission checks

```python
@sio.event
async def connect(sid, environ, auth):
    # Validate JWT token
    token = auth.get('token')
    if not is_valid_token(token):
        return False  # Reject connection

    user_id = extract_user_from_token(token)
    # ... rest of connection logic
```

### CORS

**Current:** Configured for local development
```python
cors_allowed_origins=[
    "http://localhost:5173",  # NeuroGarden dev
    "http://localhost:3000",
]
```

**Production:** Update to production URLs only

---

## Troubleshooting

### Connection Refused

**Problem:** `Connection refused` or `404 Not Found`

**Solution:**
1. Ensure Socket.IO is mounted: Check `main.py` has `socket_app = mount_websocket(app)`
2. Run correct app: Use `uvicorn api.main:socket_app` (not `api.main:app`)
3. Verify path: Client uses `path: '/socket.io'` (default)

### Events Not Received

**Problem:** Client connected but no events received

**Solution:**
1. Check subscriptions: Emit `subscribe` event with correct channels
2. Verify event emitters: Routes call `get_ws_manager().emit_*()` methods
3. Check logs: Enable Socket.IO logging: `logger=True, engineio_logger=True`

### Duplicate Events

**Problem:** Receiving same event multiple times

**Solution:**
1. Check multiple connections: Only one socket per user
2. Verify subscriptions: Don't subscribe to same channel twice
3. Room memberships: User automatically in `user:{id}` room

---

## API Reference

### WebSocketManager Methods

```python
# Get singleton instance
ws_manager = get_ws_manager()

# Emit document events
await ws_manager.emit_document_added(
    document_id: UUID,
    title: str,
    source_type: str,
    metadata: Optional[Dict] = None,
    user_id: Optional[str] = None
)

await ws_manager.emit_document_deleted(
    document_id: UUID,
    user_id: Optional[str] = None
)

# Emit search events
await ws_manager.emit_search_result(
    query: str,
    results: List[Dict],
    total_results: int,
    user_id: Optional[str] = None
)

# Emit graph events
await ws_manager.emit_graph_updated(
    update_type: str,
    node_count: Optional[int] = None,
    relationship_count: Optional[int] = None,
    metadata: Optional[Dict] = None,
    user_id: Optional[str] = None
)

# Emit stats events
await ws_manager.emit_stats_updated(
    total_documents: int,
    total_words: int,
    total_annotations: int,
    user_id: Optional[str] = None
)

# Emit processing events
await ws_manager.emit_processing_status(
    job_id: UUID,
    status: str,
    progress: float,
    message: Optional[str] = None,
    user_id: Optional[str] = None
)

# Utility methods
connected_count = ws_manager.get_connected_clients()
user_connections = ws_manager.get_user_connections('user123')
all_users = ws_manager.get_all_users()
```

---

## Next Steps

### Task 32: Frontend Integration

**NeuroGarden WebSocket Client:**
1. Install `socket.io-client` in NeuroGarden
2. Create `src/neurogarden/src/services/websocket.js`
3. Integrate with Pinia stores for reactive updates
4. Add UI indicators for WebSocket connection status

**Example:** Real-time document list updates
```javascript
// src/neurogarden/src/stores/content.js
import { useWebSocket } from '@/services/websocket';

const socket = useWebSocket();

socket.on('document:added', (data) => {
  // Add document to store
  documents.value.unshift(data);
});

socket.on('stats:updated', (data) => {
  // Update statistics
  stats.value = data;
});
```

### Task 33: Authentication

**JWT Authentication:**
1. Add token validation in `connect` handler
2. Extract user from JWT claims
3. Enforce user-specific room isolation
4. Add permission checks for sensitive events

---

## Summary

✅ **Implemented:**
- Socket.IO WebSocket server (`websocket_manager.py`)
- Event emitters for all required events
- ASGI integration with FastAPI
- Room-based messaging (per-user isolation)
- Document ingestion event hooks
- Statistics update event hooks

✅ **Tested:**
- Connection/disconnection handling
- Event subscription/unsubscription
- Test client script (`scripts/test-websocket-client.py`)

📋 **Next:**
- Frontend WebSocket integration (NeuroGarden)
- Authentication middleware (JWT)
- Rate limiting for high-frequency events
- Redis adapter for horizontal scaling
