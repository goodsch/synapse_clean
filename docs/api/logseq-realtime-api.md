# LogSeq Real-Time API Documentation

## Overview

Extended LogSeq synchronization API with real-time capabilities using WebSocket and Server-Sent Events (SSE).

**Base Path**: `/api/v1/logseq`

---

## Real-Time Endpoints

### 1. WebSocket Endpoint

**Endpoint**: `WS /api/v1/logseq/ws`

**Description**: Bi-directional WebSocket connection for real-time sync progress updates.

**Query Parameters**:
- `connection_id` (optional): Custom connection identifier

**Connection Flow**:
```javascript
// 1. Establish WebSocket connection
const ws = new WebSocket('ws://localhost:8000/api/v1/logseq/ws?connection_id=my-client-123');

// 2. Handle connection confirmation
ws.onopen = () => {
    console.log('WebSocket connected');
};

// 3. Receive real-time events
ws.onmessage = (event) => {
    const data = JSON.parse(event.data);

    switch(data.event_type) {
        case 'connected':
            console.log('Connection confirmed:', data.connection_id);
            break;
        case 'started':
            console.log('Sync started:', data.message);
            break;
        case 'progress':
            updateProgressBar(data.progress_percentage);
            console.log(`Progress: ${data.progress_percentage}% - ${data.current_item}`);
            break;
        case 'conflict':
            handleConflict(data.conflict);
            break;
        case 'error':
            console.error('Sync error:', data.error);
            break;
        case 'completed':
            console.log('Sync completed:', data.result);
            ws.close();
            break;
    }
};

// 4. Send ping/pong for keepalive
setInterval(() => {
    ws.send(JSON.stringify({ type: 'ping' }));
}, 30000);

// 5. Handle disconnection
ws.onclose = () => {
    console.log('WebSocket disconnected');
};
```

**Event Types**:

| Event Type | Description | Fields |
|------------|-------------|---------|
| `connected` | Connection established | `connection_id`, `timestamp` |
| `started` | Sync operation started | `job_id`, `message`, `progress_percentage` (0) |
| `progress` | Progress update | `progress_percentage`, `items_processed`, `total_items`, `current_item` |
| `conflict` | Conflict detected | `conflict` (details), `message` |
| `error` | Error encountered | `error`, `message` |
| `completed` | Sync finished | `result` (full sync response), `message` |

---

### 2. Server-Sent Events (SSE)

**Endpoint**: `GET /api/v1/logseq/events`

**Description**: Unidirectional SSE stream for real-time updates (WebSocket fallback).

**Query Parameters**:
- `connection_id` (optional): Custom connection identifier

**Usage**:
```javascript
const eventSource = new EventSource('/api/v1/logseq/events?connection_id=my-client-123');

// Listen for specific event types
eventSource.addEventListener('progress', (event) => {
    const data = JSON.parse(event.data);
    updateProgressBar(data.progress_percentage);
});

eventSource.addEventListener('completed', (event) => {
    const data = JSON.parse(event.data);
    console.log('Sync completed:', data.message);
    eventSource.close();
});

eventSource.addEventListener('ping', (event) => {
    // Keepalive ping every 30 seconds
    console.log('Connection alive');
});

// Handle errors
eventSource.onerror = (error) => {
    console.error('SSE error:', error);
    eventSource.close();
};
```

**Features**:
- Auto-reconnection with `Last-Event-ID` support
- Lower overhead than WebSocket for read-only updates
- Works behind firewalls that block WebSockets
- Keepalive pings every 30 seconds

---

### 3. Real-Time Sync

**Endpoint**: `POST /api/v1/logseq/sync-realtime`

**Description**: Trigger bidirectional sync with real-time progress via WebSocket.

**Request Body**:
```json
{
  "websocket_id": "my-client-123",
  "force_sync": false,
  "conflict_resolution": "manual",
  "sync_children": true,
  "batch_size": 50,
  "page_ids": null,
  "document_ids": null
}
```

**Response**: Standard `SyncResponse` (see below)

**Requirements**:
- Must establish WebSocket connection first
- `websocket_id` must match active WebSocket connection

**Example**:
```javascript
// 1. Connect WebSocket
const ws = new WebSocket('ws://localhost:8000/api/v1/logseq/ws?connection_id=my-sync-123');

ws.onmessage = (event) => {
    const data = JSON.parse(event.data);
    console.log(`${data.event_type}: ${data.message}`);
};

// 2. Trigger sync once connected
ws.onopen = async () => {
    const response = await fetch('/api/v1/logseq/sync-realtime', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            websocket_id: 'my-sync-123',
            force_sync: true,
            conflict_resolution: 'manual'
        })
    });

    const result = await response.json();
    console.log('Final result:', result);
};
```

**Progress Updates**:
- `started`: Sync initiated (0% progress)
- `progress`: Incremental updates (every 10% or milestone)
- `conflict`: Conflict detected
- `error`: Error occurred
- `completed`: Sync finished (100% progress)

---

### 4. Sync Progress Tracking

**Endpoint**: `GET /api/v1/logseq/sync-progress/{job_id}`

**Description**: Poll sync progress without WebSocket connection.

**Path Parameters**:
- `job_id`: Sync operation ID (from sync response)

**Response**:
```json
{
  "job_id": "abc-123",
  "status": "in_progress",
  "progress_percentage": 45,
  "items_processed": 45,
  "total_items": 100,
  "current_item": "page_123",
  "estimated_time_remaining_seconds": 30,
  "started_at": "2025-10-04T12:00:00Z",
  "message": "Syncing pages to Logseq..."
}
```

**Usage**:
```javascript
// Poll every 2 seconds
const jobId = syncResponse.sync_id;

const pollInterval = setInterval(async () => {
    const progress = await fetch(`/api/v1/logseq/sync-progress/${jobId}`)
        .then(r => r.json());

    updateProgressBar(progress.progress_percentage);

    if (progress.status === 'completed' || progress.status === 'failed') {
        clearInterval(pollInterval);
        console.log('Sync finished:', progress.message);
    }
}, 2000);
```

---

### 5. Enhanced Conflict Resolution

**Endpoint**: `POST /api/v1/logseq/conflicts/{conflict_id}/resolve`

**Description**: Resolve sync conflicts with enhanced options.

**Request Body**:
```json
{
  "conflict_id": "conflict-123",
  "resolution": "merge",
  "custom_content": "Merged content here...",
  "apply_to_similar": false
}
```

**Parameters**:
- `conflict_id`: ID of the conflict to resolve
- `resolution`: Strategy (`synapse_wins`, `logseq_wins`, `merge`, `skip`)
- `custom_content`: Required when `resolution=merge`
- `apply_to_similar`: Auto-apply to similar conflicts (future feature)

**Response**:
```json
{
  "status": "success",
  "conflict_id": "conflict-123",
  "resolution": "merge",
  "resolved_item": { /* updated item details */ },
  "similar_conflicts_resolved": 0,
  "message": "Conflict resolved using merge strategy"
}
```

**Validation**:
- `custom_content` is required when `resolution=merge`
- Returns 400 error if validation fails

---

## Enhanced Standard Endpoints

All existing sync endpoints now support optional real-time updates:

### Sync to LogSeq

**Endpoint**: `POST /api/v1/logseq/sync-to-logseq`

**New Parameter**:
- `websocket_id` (optional): WebSocket connection ID for progress updates

```json
{
  "document_ids": ["doc-1", "doc-2"],
  "force_sync": false,
  "conflict_resolution": "manual",
  "websocket_id": "my-client-123"
}
```

### Sync from LogSeq

**Endpoint**: `POST /api/v1/logseq/sync-from-logseq`

**New Parameter**:
- `websocket_id` (optional): WebSocket connection ID for progress updates

### Full Bidirectional Sync

**Endpoint**: `POST /api/v1/logseq/full-sync`

**New Parameter**:
- `websocket_id` (optional): WebSocket connection ID for progress updates

---

## Data Models

### SyncProgressEvent

```typescript
interface SyncProgressEvent {
  event_type: 'started' | 'progress' | 'completed' | 'error' | 'conflict';
  job_id: string;
  timestamp: string; // ISO 8601
  progress_percentage?: number; // 0-100
  items_processed?: number;
  total_items?: number;
  current_item?: string;
  message?: string;
  error?: string;
  conflict?: object;
  result?: object; // Full SyncResponse when completed
}
```

### RealtimeSyncRequest

```typescript
interface RealtimeSyncRequest {
  websocket_id: string; // Required
  page_ids?: string[];
  document_ids?: string[];
  force_sync?: boolean;
  conflict_resolution?: 'manual' | 'synapse_wins' | 'logseq_wins' | 'merge';
  sync_children?: boolean;
  batch_size?: number; // 1-500, default 50
}
```

### ConflictResolutionRequest

```typescript
interface ConflictResolutionRequest {
  conflict_id: string;
  resolution: 'synapse_wins' | 'logseq_wins' | 'merge' | 'skip';
  custom_content?: string; // Required when resolution='merge'
  apply_to_similar?: boolean; // Default false
}
```

---

## Best Practices

### 1. Connection Management

```javascript
class LogSeqSyncClient {
    constructor() {
        this.ws = null;
        this.connectionId = `client-${Date.now()}`;
    }

    connect() {
        return new Promise((resolve, reject) => {
            this.ws = new WebSocket(
                `ws://localhost:8000/api/v1/logseq/ws?connection_id=${this.connectionId}`
            );

            this.ws.onopen = () => resolve();
            this.ws.onerror = (error) => reject(error);

            this.ws.onmessage = (event) => {
                const data = JSON.parse(event.data);
                this.handleEvent(data);
            };
        });
    }

    async syncWithProgress(options = {}) {
        await this.connect();

        const response = await fetch('/api/v1/logseq/sync-realtime', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                websocket_id: this.connectionId,
                ...options
            })
        });

        return await response.json();
    }

    handleEvent(event) {
        switch(event.event_type) {
            case 'progress':
                this.onProgress(event);
                break;
            case 'completed':
                this.onCompleted(event);
                this.ws.close();
                break;
            case 'error':
                this.onError(event);
                break;
        }
    }

    // Override these in your implementation
    onProgress(event) { }
    onCompleted(event) { }
    onError(event) { }
}

// Usage
const client = new LogSeqSyncClient();
client.onProgress = (event) => {
    console.log(`Progress: ${event.progress_percentage}%`);
};

await client.syncWithProgress({ force_sync: true });
```

### 2. SSE Fallback

```javascript
function createSyncMonitor(useWebSocket = true) {
    if (useWebSocket && typeof WebSocket !== 'undefined') {
        // Use WebSocket for better performance
        return new WebSocketMonitor();
    } else {
        // Fallback to SSE
        return new SSEMonitor();
    }
}
```

### 3. Error Handling

```javascript
ws.onmessage = (event) => {
    const data = JSON.parse(event.data);

    if (data.event_type === 'error') {
        // Handle recoverable errors
        if (data.error.includes('conflict')) {
            showConflictDialog(data.conflict);
        } else {
            showRetryDialog(data.error);
        }
    } else if (data.event_type === 'conflict') {
        // Handle conflicts
        resolveConflict(data.conflict);
    }
};
```

### 4. Progress UI

```javascript
class ProgressTracker {
    constructor() {
        this.progressBar = document.querySelector('.progress-bar');
        this.statusText = document.querySelector('.status-text');
    }

    update(event) {
        const { progress_percentage, current_item, message } = event;

        this.progressBar.style.width = `${progress_percentage}%`;
        this.statusText.textContent = message || `Processing ${current_item}`;

        if (event.event_type === 'completed') {
            this.statusText.textContent = 'Sync completed successfully!';
            this.progressBar.classList.add('success');
        }
    }
}
```

---

## Performance Considerations

### Connection Limits

- Maximum active WebSocket connections: 100 per server
- SSE connections auto-close after 5 minutes of inactivity
- Recommended polling interval for progress endpoint: 1-2 seconds

### Rate Limiting

- WebSocket messages: No rate limit (controlled by server)
- SSE endpoint: Same rate limits as standard API
- Sync endpoints: Standard rate limiting applies

### Optimization

1. **Use WebSocket for active monitoring**: Lower latency, bi-directional
2. **Use SSE for passive monitoring**: Better for read-only, auto-reconnect
3. **Use polling as last resort**: Only when WebSocket/SSE unavailable
4. **Batch operations**: Use `batch_size` parameter to control load

---

## Error Codes

| Status Code | Description | Action |
|-------------|-------------|--------|
| 400 | Invalid websocket_id | Check connection exists |
| 400 | Missing custom_content for merge | Provide merged content |
| 404 | Job ID not found | Check sync_id is valid |
| 429 | Rate limit exceeded | Back off and retry |
| 500 | Server error | Check logs and retry |
| 503 | Service unavailable | Wait and retry |

---

## OpenAPI Specification

All endpoints are fully documented in the auto-generated OpenAPI specification:

- **Swagger UI**: `http://localhost:8000/docs`
- **ReDoc**: `http://localhost:8000/redoc`
- **OpenAPI JSON**: `http://localhost:8000/openapi.json`

---

## Testing

### Test WebSocket Connection

```bash
# Using websocat
websocat ws://localhost:8000/api/v1/logseq/ws?connection_id=test-123

# Using wscat
wscat -c ws://localhost:8000/api/v1/logseq/ws?connection_id=test-123
```

### Test SSE Endpoint

```bash
curl -N http://localhost:8000/api/v1/logseq/events?connection_id=test-123
```

### Test Real-Time Sync

```bash
# 1. Connect WebSocket in one terminal
wscat -c ws://localhost:8000/api/v1/logseq/ws?connection_id=test-123

# 2. Trigger sync in another terminal
curl -X POST http://localhost:8000/api/v1/logseq/sync-realtime \
  -H "Content-Type: application/json" \
  -d '{
    "websocket_id": "test-123",
    "force_sync": true,
    "conflict_resolution": "manual"
  }'
```

---

## Summary

**New Endpoints**:
1. `WS /ws` - WebSocket for bi-directional real-time updates
2. `GET /events` - SSE for unidirectional streaming
3. `POST /sync-realtime` - Real-time sync with WebSocket progress
4. `GET /sync-progress/{job_id}` - Poll sync progress
5. `POST /conflicts/{conflict_id}/resolve` - Enhanced conflict resolution

**Enhanced Endpoints**:
- All sync endpoints now support optional `websocket_id` parameter

**Features**:
- Real-time progress tracking (percentage, items processed, current item)
- Conflict detection with real-time notifications
- Error handling with detailed messages
- Connection management with auto-reconnect (SSE)
- Keepalive pings for long-running operations
- Full OpenAPI documentation with examples
