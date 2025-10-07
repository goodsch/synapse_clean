# Neural Decay Visualization - API Reference

Complete reference documentation for all decay-related API endpoints.

## Base URL

```
Production: https://api.synapse.local/api/decay
Development: http://localhost:8000/api/decay
```

## Authentication

All endpoints require authentication via JWT token (when auth is enabled):

```http
Authorization: Bearer <jwt_token>
```

## Endpoints Overview

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/decay` | List pathways with decay metrics |
| GET | `/api/decay/{id}` | Get detailed decay info for pathway |
| POST | `/api/decay/strengthen` | Strengthen multiple pathways |
| GET | `/api/decay/alerts` | Get active decay alerts |
| GET | `/api/decay/trends` | Get historical decay trends |
| POST | `/api/decay/simulate` | Simulate decay scenarios |
| WS | `/api/decay/stream` | WebSocket for real-time updates |

---

## GET /api/decay

Get list of pathways with decay metrics, predictions, and urgency levels.

### Request

**Query Parameters**:

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `urgency` | string | `all` | Filter by urgency: `low`, `medium`, `high`, `all` |
| `pathway_type` | string | - | Filter by pathway type |
| `threshold` | float | `0.3` | Strength threshold for alerts (0-1) |
| `days_ahead` | integer | `30` | Days to predict ahead (1-365) |
| `sort` | string | `urgency` | Sort field: `urgency`, `current_strength`, `predicted_strength`, `last_accessed` |
| `order` | string | `desc` | Sort order: `asc`, `desc` |
| `limit` | integer | `50` | Results per page (1-200) |
| `offset` | integer | `0` | Pagination offset |

### Response

**Success (200 OK)**:
```json
{
  "status": "success",
  "message": "Memory decay data retrieved successfully",
  "data": [
    {
      "pathway_id": "uuid-1234",
      "pathway_name": "Python → Machine Learning",
      "current_strength": 0.75,
      "decay_rate": 0.015,
      "last_accessed": "2025-09-28T14:30:00Z",
      "days_since_access": 3,
      "urgency": "medium",
      "predicted_decay": {
        "days_1": 0.74,
        "days_3": 0.72,
        "days_7": 0.68,
        "days_14": 0.61,
        "days_30": 0.51,
        "days_60": 0.38,
        "days_90": 0.28
      },
      "pathway_type": "semantic",
      "semantic_importance": 0.85,
      "activation_count": 42,
      "confidence": 0.90
    }
  ],
  "summary": {
    "total_pathways": 1247,
    "high_urgency": 23,
    "medium_urgency": 156,
    "low_urgency": 1068,
    "avg_current_strength": 0.68,
    "avg_decay_rate": 0.012,
    "pathways_at_risk": 179
  },
  "pagination": {
    "page": 1,
    "limit": 50,
    "total": 1247,
    "has_more": true
  }
}
```

**Error (400 Bad Request)**:
```json
{
  "status": "error",
  "error_code": "INVALID_PARAMETERS",
  "message": "Invalid urgency level",
  "details": {
    "field": "urgency",
    "value": "invalid",
    "allowed": ["low", "medium", "high", "all"]
  }
}
```

### Example Requests

**cURL**:
```bash
# Get high urgency pathways
curl -X GET "http://localhost:8000/api/decay?urgency=high&limit=20" \
  -H "Authorization: Bearer <token>"

# Get pathways with custom threshold
curl -X GET "http://localhost:8000/api/decay?threshold=0.5&days_ahead=60" \
  -H "Authorization: Bearer <token>"
```

**JavaScript**:
```javascript
// Using fetch API
const response = await fetch('/api/decay?urgency=high&limit=20', {
  headers: {
    'Authorization': `Bearer ${token}`
  }
});
const data = await response.json();
```

**Python**:
```python
import requests

response = requests.get(
    'http://localhost:8000/api/decay',
    params={
        'urgency': 'high',
        'threshold': 0.5,
        'limit': 20
    },
    headers={'Authorization': f'Bearer {token}'}
)
pathways = response.json()['data']
```

---

## GET /api/decay/{id}

Get detailed decay information for a specific pathway, including predictions, usage history, and recommendations.

### Request

**Path Parameters**:

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `id` | UUID | Yes | Pathway UUID |

### Response

**Success (200 OK)**:
```json
{
  "status": "success",
  "message": "Pathway decay details retrieved successfully",
  "data": {
    "pathway": {
      "id": "uuid-1234",
      "name": "Python → Machine Learning",
      "type": "semantic",
      "description": "Connection between Python programming and ML concepts"
    },
    "current_state": {
      "strength": 0.75,
      "predicted_current_strength": 0.72,
      "decay_rate": 0.015,
      "last_accessed": "2025-09-28T14:30:00Z",
      "days_since_access": 3,
      "decay_velocity": -0.0108,
      "half_life_days": 46.2
    },
    "predictions": {
      "days_1": 0.74,
      "days_3": 0.72,
      "days_7": 0.68,
      "days_14": 0.61,
      "days_30": 0.51,
      "days_60": 0.38,
      "days_90": 0.28,
      "days_180": 0.13,
      "days_365": 0.02
    },
    "usage_history": [
      {
        "date": "2025-09-28",
        "activations": 5,
        "avg_boost": 1.15
      },
      {
        "date": "2025-09-25",
        "activations": 3,
        "avg_boost": 1.10
      }
    ],
    "recommendations": [
      {
        "priority": "medium",
        "action": "schedule_review",
        "reason": "Strength will drop below 50% within 30 days"
      },
      {
        "priority": "low",
        "action": "increase_usage",
        "reason": "Pathway has not been accessed recently"
      }
    ],
    "urgency": "medium"
  }
}
```

**Error (404 Not Found)**:
```json
{
  "status": "error",
  "error_code": "PATHWAY_NOT_FOUND",
  "message": "Memory pathway not found",
  "details": {
    "pathway_id": "uuid-invalid"
  }
}
```

### Example Requests

**cURL**:
```bash
curl -X GET "http://localhost:8000/api/decay/uuid-1234" \
  -H "Authorization: Bearer <token>"
```

**JavaScript**:
```javascript
async function getPathwayDetails(pathwayId) {
  const response = await fetch(`/api/decay/${pathwayId}`);
  const data = await response.json();

  console.log(`Strength: ${data.data.current_state.strength}`);
  console.log(`Half-life: ${data.data.current_state.half_life_days} days`);

  return data.data;
}
```

---

## POST /api/decay/strengthen

Strengthen multiple pathways to prevent decay. Applies boost factor to pathway strength.

### Request

**Body Parameters**:

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `pathway_ids` | UUID[] | Yes | Array of pathway UUIDs to strengthen |
| `boost_factor` | float | No | Strength multiplier (1.0-2.0, default: 1.2) |
| `reason` | string | No | Reason for strengthening (for analytics) |

**Request Body**:
```json
{
  "pathway_ids": [
    "uuid-1234",
    "uuid-5678",
    "uuid-9012"
  ],
  "boost_factor": 1.3,
  "reason": "manual_strengthen"
}
```

### Response

**Success (200 OK)**:
```json
{
  "status": "success",
  "message": "Pathways strengthened successfully",
  "data": {
    "strengthened_pathways": 3,
    "pathways": [
      {
        "id": "uuid-1234",
        "name": "Python → Machine Learning",
        "old_strength": 0.75,
        "new_strength": 0.975,
        "boost_factor": 1.3
      },
      {
        "id": "uuid-5678",
        "name": "Neural Networks → Deep Learning",
        "old_strength": 0.60,
        "new_strength": 0.78,
        "boost_factor": 1.3
      },
      {
        "id": "uuid-9012",
        "name": "Data Science → Statistics",
        "old_strength": 0.45,
        "new_strength": 0.585,
        "boost_factor": 1.3
      }
    ],
    "boost_factor": 1.3,
    "reason": "manual_strengthen",
    "timestamp": "2025-10-01T10:30:00Z"
  }
}
```

**Error (400 Bad Request)**:
```json
{
  "status": "error",
  "error_code": "INVALID_BOOST_FACTOR",
  "message": "Boost factor must be between 1.0 and 2.0",
  "details": {
    "field": "boost_factor",
    "value": 3.0,
    "allowed_range": [1.0, 2.0]
  }
}
```

**Error (429 Too Many Requests)**:
```json
{
  "status": "error",
  "error_code": "RATE_LIMIT_EXCEEDED",
  "message": "Too many strengthening operations. Please try again later.",
  "details": {
    "limit": "10/minute",
    "retry_after": 45
  }
}
```

### Example Requests

**cURL**:
```bash
curl -X POST "http://localhost:8000/api/decay/strengthen" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{
    "pathway_ids": ["uuid-1234", "uuid-5678"],
    "boost_factor": 1.5,
    "reason": "emergency_strengthen"
  }'
```

**JavaScript**:
```javascript
async function strengthenPathways(pathwayIds, boostFactor = 1.2) {
  const response = await fetch('/api/decay/strengthen', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({
      pathway_ids: pathwayIds,
      boost_factor: boostFactor,
      reason: 'manual_strengthen'
    })
  });

  return await response.json();
}

// Strengthen critical pathways
await strengthenPathways(['uuid-1', 'uuid-2'], 1.5);
```

---

## GET /api/decay/alerts

Get active decay alerts for pathways at risk of significant strength loss.

### Request

**Query Parameters**:

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `severity` | string | - | Filter by severity: `low`, `medium`, `high`, `critical` |
| `limit` | integer | `50` | Maximum alerts to return (1-100) |

### Response

**Success (200 OK)**:
```json
{
  "status": "success",
  "message": "Decay alerts retrieved successfully",
  "data": {
    "alerts": [
      {
        "id": "decay-uuid-1234",
        "pathway_id": "uuid-1234",
        "pathway_name": "Python → Machine Learning",
        "type": "memory_decay",
        "severity": "high",
        "message": "Memory pathway \"Python → Machine Learning\" is experiencing high decay",
        "details": {
          "current_strength": 0.35,
          "predicted_strength_7d": 0.28,
          "predicted_strength_30d": 0.18,
          "days_until_critical": 12,
          "last_accessed": "2025-09-15T10:00:00Z"
        },
        "recommended_actions": [
          {
            "action": "strengthen",
            "description": "Manually strengthen this pathway",
            "urgency": "high"
          },
          {
            "action": "review",
            "description": "Review and interact with related content",
            "urgency": "medium"
          }
        ],
        "created_at": "2025-10-01T08:00:00Z",
        "expires_at": "2025-10-08T08:00:00Z"
      }
    ],
    "summary": {
      "total_alerts": 23,
      "high_severity": 5,
      "medium_severity": 12,
      "low_severity": 6,
      "most_critical": {
        "pathway_id": "uuid-1234",
        "days_until_critical": 12
      }
    }
  }
}
```

### Example Requests

**cURL**:
```bash
# Get high severity alerts
curl -X GET "http://localhost:8000/api/decay/alerts?severity=high" \
  -H "Authorization: Bearer <token>"
```

**JavaScript**:
```javascript
// Fetch and display critical alerts
async function showCriticalAlerts() {
  const response = await fetch('/api/decay/alerts?severity=high');
  const data = await response.json();

  data.data.alerts.forEach(alert => {
    console.warn(
      `⚠️ ${alert.pathway_name}: ` +
      `${alert.details.days_until_critical} days until critical`
    );
  });
}
```

---

## GET /api/decay/trends

Get historical decay trends and strengthening activity over time.

### Request

**Query Parameters**:

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `period` | string | `30d` | Time period: `7d`, `30d`, `90d`, `1y` |
| `pathway_type` | string | - | Filter by pathway type |
| `granularity` | string | `daily` | Data granularity: `daily`, `weekly`, `monthly` |

### Response

**Success (200 OK)**:
```json
{
  "status": "success",
  "message": "Decay trends retrieved successfully",
  "data": {
    "period": "30d",
    "granularity": "daily",
    "strengthening_activity": [
      {
        "date": "2025-09-30",
        "events": 15,
        "avg_boost": 1.25,
        "pathways_affected": 12
      },
      {
        "date": "2025-09-29",
        "events": 8,
        "avg_boost": 1.20,
        "pathways_affected": 7
      }
    ],
    "decay_distribution": {
      "semantic": {
        "strong": 450,
        "moderate": 320,
        "weak": 180,
        "critical": 50
      },
      "temporal": {
        "strong": 280,
        "moderate": 190,
        "weak": 95,
        "critical": 35
      }
    },
    "summary": {
      "total_events": 342,
      "avg_daily_events": 11.4,
      "most_active_day": {
        "period": "2025-09-25",
        "strengthening_events": 28
      }
    }
  }
}
```

### Example Requests

**cURL**:
```bash
# Get 90-day trends with weekly granularity
curl -X GET "http://localhost:8000/api/decay/trends?period=90d&granularity=weekly" \
  -H "Authorization: Bearer <token>"
```

**JavaScript**:
```javascript
// Fetch and chart decay trends
async function fetchDecayTrends(period = '30d') {
  const response = await fetch(`/api/decay/trends?period=${period}&granularity=daily`);
  const data = await response.json();

  // Chart strengthening activity
  const chartData = data.data.strengthening_activity.map(day => ({
    x: new Date(day.date),
    y: day.events
  }));

  return chartData;
}
```

---

## POST /api/decay/simulate

Simulate decay scenarios to predict future pathway states under different conditions.

### Request

**Body Parameters**:

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `pathway_ids` | UUID[] | No | Specific pathways to simulate (optional) |
| `scenarios` | object[] | Yes | Array of simulation scenarios |

**Scenario Object**:
```json
{
  "name": string,           // Scenario name
  "parameters": {
    "time_period_days": integer,      // Simulation duration (1-365)
    "decay_rate_multiplier": float,   // Decay rate adjustment (0.1-10.0)
    "strengthening_frequency": integer, // Days between strengthening (0 = none)
    "strengthening_boost": float      // Boost factor when strengthening (1.0-2.0)
  }
}
```

**Request Body**:
```json
{
  "pathway_ids": ["uuid-1234", "uuid-5678"],
  "scenarios": [
    {
      "name": "No Intervention",
      "parameters": {
        "time_period_days": 90,
        "decay_rate_multiplier": 1.0,
        "strengthening_frequency": 0,
        "strengthening_boost": 1.0
      }
    },
    {
      "name": "Weekly Strengthening",
      "parameters": {
        "time_period_days": 90,
        "decay_rate_multiplier": 1.0,
        "strengthening_frequency": 7,
        "strengthening_boost": 1.3
      }
    },
    {
      "name": "Accelerated Decay",
      "parameters": {
        "time_period_days": 90,
        "decay_rate_multiplier": 2.0,
        "strengthening_frequency": 0,
        "strengthening_boost": 1.0
      }
    }
  ]
}
```

### Response

**Success (200 OK)**:
```json
{
  "status": "success",
  "message": "Decay simulation completed successfully",
  "data": {
    "simulation_date": "2025-10-01T10:00:00Z",
    "pathways_simulated": 2,
    "scenarios": [
      {
        "scenario_name": "No Intervention",
        "parameters": {
          "time_period_days": 90,
          "decay_rate_multiplier": 1.0,
          "strengthening_frequency": 0,
          "strengthening_boost": 1.0
        },
        "pathways": [
          {
            "pathway_id": "uuid-1234",
            "pathway_name": "Python → Machine Learning",
            "initial_strength": 0.75,
            "final_strength": 0.31,
            "strength_change": -0.44,
            "daily_strengths": [
              { "day": 0, "strength": 0.75 },
              { "day": 1, "strength": 0.74 },
              { "day": 7, "strength": 0.68 },
              { "day": 30, "strength": 0.51 },
              { "day": 90, "strength": 0.31 }
            ],
            "strengthening_events": 0
          }
        ],
        "summary": {
          "avg_final_strength": 0.31,
          "pathways_below_threshold": 1,
          "total_strengthening_events": 0
        }
      },
      {
        "scenario_name": "Weekly Strengthening",
        "parameters": {
          "time_period_days": 90,
          "decay_rate_multiplier": 1.0,
          "strengthening_frequency": 7,
          "strengthening_boost": 1.3
        },
        "pathways": [
          {
            "pathway_id": "uuid-1234",
            "pathway_name": "Python → Machine Learning",
            "initial_strength": 0.75,
            "final_strength": 0.82,
            "strength_change": 0.07,
            "daily_strengths": [
              { "day": 0, "strength": 0.75 },
              { "day": 7, "strength": 0.88 },
              { "day": 14, "strength": 0.95 },
              { "day": 30, "strength": 0.85 },
              { "day": 90, "strength": 0.82 }
            ],
            "strengthening_events": 12
          }
        ],
        "summary": {
          "avg_final_strength": 0.82,
          "pathways_below_threshold": 0,
          "total_strengthening_events": 12
        }
      }
    ],
    "recommendations": [
      {
        "scenario": "No Intervention",
        "effectiveness": 0.31,
        "risk_level": "high"
      },
      {
        "scenario": "Weekly Strengthening",
        "effectiveness": 0.82,
        "risk_level": "low"
      }
    ]
  }
}
```

### Example Requests

**cURL**:
```bash
curl -X POST "http://localhost:8000/api/decay/simulate" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d @simulation_scenarios.json
```

**JavaScript**:
```javascript
async function simulateDecayScenarios(pathwayIds) {
  const scenarios = [
    {
      name: "No Maintenance",
      parameters: {
        time_period_days: 90,
        decay_rate_multiplier: 1.0,
        strengthening_frequency: 0
      }
    },
    {
      name: "Monthly Strengthening",
      parameters: {
        time_period_days: 90,
        decay_rate_multiplier: 1.0,
        strengthening_frequency: 30,
        strengthening_boost: 1.5
      }
    }
  ];

  const response = await fetch('/api/decay/simulate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({
      pathway_ids: pathwayIds,
      scenarios: scenarios
    })
  });

  const data = await response.json();

  // Compare scenarios
  data.data.scenarios.forEach(scenario => {
    console.log(
      `${scenario.scenario_name}: ` +
      `Avg final strength = ${scenario.summary.avg_final_strength.toFixed(2)}`
    );
  });

  return data.data;
}
```

---

## WS /api/decay/stream

WebSocket endpoint for real-time decay updates and pathway changes.

### Connection

**URL**: `ws://localhost:8000/api/decay/stream`

**Authentication**: Pass token as query parameter
```
ws://localhost:8000/api/decay/stream?token=<jwt_token>
```

### Events

#### Server → Client Events

**1. pathway_updated**
```json
{
  "event": "pathway_updated",
  "timestamp": "2025-10-01T10:30:00Z",
  "data": {
    "pathway_id": "uuid-1234",
    "name": "Python → Machine Learning",
    "current_strength": 0.72,
    "decay_rate": 0.015,
    "urgency": "medium",
    "change_type": "decay"
  }
}
```

**2. pathway_strengthened**
```json
{
  "event": "pathway_strengthened",
  "timestamp": "2025-10-01T10:31:00Z",
  "data": {
    "pathway_id": "uuid-1234",
    "name": "Python → Machine Learning",
    "old_strength": 0.72,
    "new_strength": 0.864,
    "boost_factor": 1.2,
    "reason": "manual_strengthen"
  }
}
```

**3. alert_created**
```json
{
  "event": "alert_created",
  "timestamp": "2025-10-01T10:32:00Z",
  "data": {
    "alert_id": "decay-uuid-5678",
    "pathway_id": "uuid-5678",
    "severity": "high",
    "message": "Pathway strength dropped below critical threshold",
    "current_strength": 0.25
  }
}
```

**4. batch_update**
```json
{
  "event": "batch_update",
  "timestamp": "2025-10-01T10:33:00Z",
  "data": {
    "update_count": 150,
    "pathways_updated": ["uuid-1", "uuid-2", "..."],
    "summary": {
      "critical": 5,
      "warning": 20,
      "healthy": 125
    }
  }
}
```

#### Client → Server Events

**1. subscribe_pathways**
```json
{
  "action": "subscribe_pathways",
  "pathway_ids": ["uuid-1234", "uuid-5678"]
}
```

**2. unsubscribe_pathways**
```json
{
  "action": "unsubscribe_pathways",
  "pathway_ids": ["uuid-1234"]
}
```

**3. ping**
```json
{
  "action": "ping"
}
```
Response:
```json
{
  "event": "pong",
  "timestamp": "2025-10-01T10:34:00Z"
}
```

### Example Implementation

**JavaScript**:
```javascript
class DecayWebSocket {
  constructor(token) {
    this.ws = new WebSocket(`ws://localhost:8000/api/decay/stream?token=${token}`);
    this.setupHandlers();
  }

  setupHandlers() {
    this.ws.onopen = () => {
      console.log('Connected to decay stream');
      this.subscribe(['uuid-1234', 'uuid-5678']);
    };

    this.ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      this.handleEvent(data);
    };

    this.ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };

    this.ws.onclose = () => {
      console.log('Disconnected from decay stream');
      // Implement reconnection logic
    };
  }

  handleEvent(data) {
    switch (data.event) {
      case 'pathway_updated':
        this.onPathwayUpdate(data.data);
        break;
      case 'pathway_strengthened':
        this.onPathwayStrengthened(data.data);
        break;
      case 'alert_created':
        this.onAlertCreated(data.data);
        break;
      case 'batch_update':
        this.onBatchUpdate(data.data);
        break;
    }
  }

  subscribe(pathwayIds) {
    this.ws.send(JSON.stringify({
      action: 'subscribe_pathways',
      pathway_ids: pathwayIds
    }));
  }

  onPathwayUpdate(data) {
    console.log(`Pathway ${data.name} updated:`, data.current_strength);
    // Update UI
  }

  onPathwayStrengthened(data) {
    console.log(`Pathway strengthened: ${data.old_strength} → ${data.new_strength}`);
    // Animate strength increase
  }

  onAlertCreated(data) {
    console.warn(`New alert: ${data.message}`);
    // Show notification
  }
}

// Usage
const decayWS = new DecayWebSocket(authToken);
```

---

## Error Codes

| Code | HTTP Status | Description |
|------|-------------|-------------|
| `INVALID_PARAMETERS` | 400 | Invalid query/body parameters |
| `PATHWAY_NOT_FOUND` | 404 | Pathway ID not found |
| `INVALID_BOOST_FACTOR` | 400 | Boost factor out of range |
| `RATE_LIMIT_EXCEEDED` | 429 | Too many requests |
| `UNAUTHORIZED` | 401 | Invalid or missing authentication |
| `FORBIDDEN` | 403 | Insufficient permissions |
| `INTERNAL_SERVER_ERROR` | 500 | Server error |
| `SERVICE_UNAVAILABLE` | 503 | Service temporarily unavailable |

---

## Rate Limits

| Endpoint | Limit | Window |
|----------|-------|--------|
| `GET /api/decay` | 60 requests | 1 minute |
| `GET /api/decay/{id}` | 120 requests | 1 minute |
| `POST /api/decay/strengthen` | 10 requests | 1 minute |
| `GET /api/decay/alerts` | 30 requests | 1 minute |
| `GET /api/decay/trends` | 20 requests | 1 minute |
| `POST /api/decay/simulate` | 5 requests | 1 minute |
| WebSocket connections | 5 connections | per user |

Rate limit headers:
```
X-RateLimit-Limit: 60
X-RateLimit-Remaining: 45
X-RateLimit-Reset: 1696156800
```

---

## Pagination

All list endpoints support pagination:

**Request**:
```
?limit=50&offset=100
```

**Response**:
```json
{
  "pagination": {
    "page": 3,
    "limit": 50,
    "total": 1247,
    "has_more": true,
    "next_offset": 150,
    "prev_offset": 50
  }
}
```

---

## Changelog

### v1.0.0 (2025-10-01)
- Initial API release
- 6 REST endpoints
- WebSocket streaming support
- Comprehensive decay metrics

---

**Document Version**: 1.0.0
**Last Updated**: 2025-10-01
**API Version**: v1
**Status**: Production Ready
