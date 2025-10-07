# Neural Decay Visualization API

**Version:** 1.0.0
**Base URL:** `/api/decay`
**Status:** Production Ready

## Overview

The Neural Decay Visualization API provides comprehensive endpoints for visualizing and analyzing neural pathway decay in Synapse. It tracks how pathway strength changes over time due to multiple decay factors and consolidation events.

### Key Features

- **Time-series decay tracking** - Historical strength data with configurable granularity
- **Multi-factor decay analysis** - Temporal, usage, semantic, and confidence decay types
- **Predictive modeling** - Exponential decay forecasting with confidence intervals
- **Consolidation timeline** - Track pathway strengthening events
- **Real-time monitoring** - WebSocket support for live decay updates
- **Performance optimized** - Redis caching, pagination, connection pooling

---

## Endpoints

### 1. GET /api/decay/

**Health check and API documentation**

```bash
curl http://localhost:8000/api/decay/
```

**Response:**
```json
{
  "status": "healthy",
  "service": "neural-decay-visualization",
  "version": "1.0.0",
  "endpoints": [...],
  "features": [...]
}
```

---

### 2. GET /api/decay/pathway/{pathway_id}/history

**Get time-series decay history for pathway**

Returns pathway strength over time, broken down by decay type.

**Parameters:**
- `pathway_id` (path, required) - Pathway unique identifier
- `time_range` (query, optional) - Time range: `7d`, `30d`, `90d`, `all` (default: `30d`)
- `decay_types` (query, optional) - Comma-separated types (default: `temporal,usage,semantic,confidence`)
- `granularity` (query, optional) - Data granularity: `minute`, `hour`, `day` (default: `hour`)

**Example Request:**
```bash
curl "http://localhost:8000/api/decay/pathway/abc-123/history?time_range=30d&granularity=day"
```

**Example Response:**
```json
{
  "pathway_id": "abc-123",
  "start_time": "2025-09-01T00:00:00Z",
  "end_time": "2025-10-01T00:00:00Z",
  "granularity": "day",
  "data_points": [
    {
      "timestamp": "2025-09-01T00:00:00Z",
      "strength": 1.0,
      "temporal_decay": 0.01,
      "usage_decay": 0.005,
      "semantic_decay": 0.003,
      "confidence_decay": 0.002,
      "total_decay": 0.02
    },
    ...
  ],
  "total_points": 30,
  "metadata": {
    "time_range": "30d",
    "decay_types": ["temporal", "usage", "semantic", "confidence"],
    "initial_strength": 1.0,
    "current_strength": 0.75
  }
}
```

**Performance:**
- Cached in Redis (5-minute TTL)
- Max 10,000 data points per request
- Aggregated by granularity for efficiency

---

### 3. GET /api/decay/pathway/{pathway_id}/prediction

**Predict future decay curves**

Forecast pathway strength over the next N days using exponential decay model.

**Parameters:**
- `pathway_id` (path, required) - Pathway unique identifier
- `forecast_days` (query, optional) - Days to forecast (1-365, default: 30)

**Example Request:**
```bash
curl "http://localhost:8000/api/decay/pathway/abc-123/prediction?forecast_days=30"
```

**Example Response:**
```json
{
  "pathway_id": "abc-123",
  "current_strength": 0.75,
  "forecast_days": 30,
  "predictions": [
    {
      "timestamp": "2025-10-02T00:00:00Z",
      "predicted_strength": 0.74,
      "confidence_interval_lower": 0.66,
      "confidence_interval_upper": 0.81,
      "decay_rate": 0.02
    },
    ...
  ],
  "time_to_threshold": 45.2,
  "methodology": "Exponential decay with multi-factor rates (temporal + usage + semantic + confidence)"
}
```

**Decay Formula:**
```
S(t) = S₀ * e^(-(r_t + r_u + r_s + r_c) * t)

Where:
  S(t) = strength at time t
  S₀ = current strength
  r_t = temporal decay rate
  r_u = usage decay rate
  r_s = semantic decay rate
  r_c = confidence decay rate
  t = time in days
```

---

### 4. GET /api/decay/pathway/{pathway_id}/events

**Get consolidation event timeline**

Returns strengthening events that counteract decay.

**Parameters:**
- `pathway_id` (path, required) - Pathway unique identifier
- `time_range` (query, optional) - Time range: `7d`, `30d`, `90d`, `all` (default: `30d`)

**Example Request:**
```bash
curl "http://localhost:8000/api/decay/pathway/abc-123/events?time_range=30d"
```

**Example Response:**
```json
{
  "pathway_id": "abc-123",
  "time_range": "30d",
  "events": [
    {
      "event_id": "abc-123_event_0",
      "timestamp": "2025-09-15T10:30:00Z",
      "strength_before": 0.65,
      "strength_after": 0.75,
      "strength_delta": 0.10,
      "event_type": "hebbian",
      "trigger": "Co-activation",
      "metadata": {
        "activation_count": 1,
        "confidence_boost": 0.05
      }
    },
    ...
  ],
  "total_events": 4,
  "total_strengthening": 0.35
}
```

**Event Types:**
- **Hebbian** - Co-activation of connected concepts ("fire together, wire together")
- **Temporal** - Temporal correlation between activations
- **Semantic** - Semantic similarity reinforcement
- **Contextual** - Contextual pattern matching

---

### 5. GET /api/decay/pathway/{pathway_id}/types

**Get decay type breakdown**

Analyze contribution of each decay factor.

**Parameters:**
- `pathway_id` (path, required) - Pathway unique identifier

**Example Request:**
```bash
curl http://localhost:8000/api/decay/pathway/abc-123/types
```

**Example Response:**
```json
{
  "pathway_id": "abc-123",
  "current_strength": 0.75,
  "total_decay_rate": 0.02,
  "contributions": [
    {
      "decay_type": "temporal",
      "current_rate": 0.01,
      "percentage_contribution": 50.0,
      "historical_average": 0.011,
      "trend": "stable"
    },
    {
      "decay_type": "usage",
      "current_rate": 0.005,
      "percentage_contribution": 25.0,
      "historical_average": 0.0045,
      "trend": "increasing"
    },
    {
      "decay_type": "semantic",
      "current_rate": 0.003,
      "percentage_contribution": 15.0,
      "historical_average": 0.00315,
      "trend": "stable"
    },
    {
      "decay_type": "confidence",
      "current_rate": 0.002,
      "percentage_contribution": 10.0,
      "historical_average": 0.0019,
      "trend": "decreasing"
    }
  ],
  "dominant_type": "temporal",
  "analysis_timestamp": "2025-10-01T12:00:00Z"
}
```

**Decay Types Explained:**

| Type | Description | Formula Factor |
|------|-------------|----------------|
| **Temporal** | Time-based forgetting (days since last use) | Days × temporal_rate |
| **Usage** | Lack of reinforcement (activation frequency) | Usage_factor × base_rate |
| **Semantic** | Loss of semantic context | Semantic_importance × semantic_rate |
| **Confidence** | Reduction in certainty | (1 - confidence) × confidence_rate |

---

### 6. GET /api/decay/pathway/{pathway_id}/statistics

**Get aggregate decay statistics**

Comprehensive metrics and health assessment.

**Parameters:**
- `pathway_id` (path, required) - Pathway unique identifier

**Example Request:**
```bash
curl http://localhost:8000/api/decay/pathway/abc-123/statistics
```

**Example Response:**
```json
{
  "statistics": {
    "pathway_id": "abc-123",
    "current_strength": 0.75,
    "initial_strength": 1.0,
    "total_decay": 0.25,
    "decay_percentage": 25.0,
    "average_daily_decay": 0.008,
    "days_since_creation": 30,
    "days_since_last_activation": 7,
    "time_to_threshold": 45.2,
    "activation_count": 15,
    "last_consolidation": "2025-09-24T10:30:00Z",
    "health_score": 72.5
  },
  "recommendations": [
    "✅ Healthy pathway - Continue current usage",
    "📅 Last activated 7 days ago - Consider reactivation soon"
  ]
}
```

**Health Score Calculation:**
```
Health Score (0-100) =
  (current_strength × 40) +              # 40% weight
  min(30, activation_count / 10 × 30) +  # 30% weight
  max(0, 30 - days_since_activation)     # 30% weight
```

**Recommendation Triggers:**
- Current strength < 0.3 → "⚠️ Low strength - Consider manual activation"
- Days since activation > 30 → "📅 Inactive for 30+ days - Use or risk loss"
- Time to threshold < 7 → "🚨 Critical - Will reach threshold in <7 days"
- Health score > 70 → "✅ Healthy pathway - Continue current usage"
- Decay percentage > 50 → "🔄 High decay - Increase activation frequency"

---

### 7. WebSocket /api/decay/ws/realtime

**Real-time decay updates**

WebSocket endpoint for live monitoring of pathway decay.

**Connection:**
```javascript
const ws = new WebSocket('ws://localhost:8000/api/decay/ws/realtime');

ws.onopen = () => {
  // Subscribe to pathways
  ws.send(JSON.stringify({
    action: 'subscribe',
    pathway_ids: ['abc-123', 'def-456']
  }));
};

ws.onmessage = (event) => {
  const update = JSON.parse(event.data);
  console.log('Decay update:', update);
};
```

**Protocol:**

1. **Connect** - Client connects to WebSocket
2. **Subscribe** - Client sends subscription request
3. **Updates** - Server sends updates every 60 seconds
4. **Unsubscribe** - Client can unsubscribe from pathways
5. **Disconnect** - Client closes connection

**Messages:**

**Client → Server (Subscribe):**
```json
{
  "action": "subscribe",
  "pathway_ids": ["abc-123", "def-456"]
}
```

**Server → Client (Update):**
```json
{
  "pathway_id": "abc-123",
  "timestamp": "2025-10-01T12:01:00Z",
  "current_strength": 0.7498,
  "decay_applied": 0.0002,
  "event_type": "decay",
  "message": "Decay applied: -0.0002"
}
```

**Client → Server (Unsubscribe):**
```json
{
  "action": "unsubscribe",
  "pathway_ids": ["def-456"]
}
```

**Client → Server (Ping):**
```json
{
  "action": "ping"
}
```

**Server → Client (Pong):**
```json
{
  "type": "pong",
  "timestamp": "2025-10-01T12:01:00Z"
}
```

---

## Error Responses

### 404 Not Found
```json
{
  "detail": "Pathway abc-123 not found"
}
```

### 422 Validation Error
```json
{
  "detail": [
    {
      "loc": ["query", "forecast_days"],
      "msg": "ensure this value is less than or equal to 365",
      "type": "value_error.number.not_le"
    }
  ]
}
```

### 500 Internal Server Error
```json
{
  "detail": "Failed to generate decay history: Connection timeout"
}
```

---

## Performance Characteristics

### Caching Strategy
- **TTL:** 5 minutes (300 seconds)
- **Keys:** `decay:{pathway_id}:{endpoint}:{params}`
- **Backend:** Redis
- **Invalidation:** Manual cache busting on pathway updates

### Pagination
- **Max points per request:** 10,000
- **Granularity options:** minute (1440/day), hour (24/day), day (1/day)
- **Auto-aggregation:** Data aggregated based on granularity

### Connection Pooling
- **Neo4j:** Shared driver instance with connection pool
- **Redis:** Async connection pool
- **PostgreSQL:** SQLAlchemy connection pool

### Query Optimization
- **Indexed fields:** pathway_id, timestamp, strength
- **Projection:** Only required fields retrieved
- **Batch operations:** Consolidation events batched

---

## Integration Examples

### Python (requests)

```python
import requests

# Get decay history
response = requests.get(
    'http://localhost:8000/api/decay/pathway/abc-123/history',
    params={
        'time_range': '30d',
        'granularity': 'day'
    }
)
history = response.json()

# Get prediction
prediction = requests.get(
    'http://localhost:8000/api/decay/pathway/abc-123/prediction',
    params={'forecast_days': 30}
).json()

# Get statistics
stats = requests.get(
    'http://localhost:8000/api/decay/pathway/abc-123/statistics'
).json()

print(f"Current strength: {stats['statistics']['current_strength']}")
print(f"Health score: {stats['statistics']['health_score']}")
print(f"Recommendations: {stats['recommendations']}")
```

### JavaScript (fetch)

```javascript
// Get decay types breakdown
async function getDecayBreakdown(pathwayId) {
  const response = await fetch(
    `http://localhost:8000/api/decay/pathway/${pathwayId}/types`
  );
  const data = await response.json();

  console.log('Dominant decay type:', data.dominant_type);

  data.contributions.forEach(c => {
    console.log(
      `${c.decay_type}: ${c.percentage_contribution.toFixed(1)}%`
    );
  });
}

// Get consolidation events
async function getConsolidationEvents(pathwayId) {
  const response = await fetch(
    `http://localhost:8000/api/decay/pathway/${pathwayId}/events?time_range=30d`
  );
  const data = await response.json();

  console.log(`Total events: ${data.total_events}`);
  console.log(`Total strengthening: ${data.total_strengthening.toFixed(2)}`);

  return data.events;
}
```

### cURL

```bash
# Complete analysis workflow
PATHWAY="abc-123"

# 1. Get current statistics
curl "http://localhost:8000/api/decay/pathway/$PATHWAY/statistics" | jq '.statistics'

# 2. Analyze decay types
curl "http://localhost:8000/api/decay/pathway/$PATHWAY/types" | jq '.contributions'

# 3. Get 30-day history
curl "http://localhost:8000/api/decay/pathway/$PATHWAY/history?time_range=30d&granularity=day" \
  | jq '.data_points | length'

# 4. Predict next 30 days
curl "http://localhost:8000/api/decay/pathway/$PATHWAY/prediction?forecast_days=30" \
  | jq '.time_to_threshold'

# 5. Check recent consolidations
curl "http://localhost:8000/api/decay/pathway/$PATHWAY/events?time_range=7d" \
  | jq '.total_strengthening'
```

---

## Visualization Integration

### Chart.js Example

```javascript
async function renderDecayChart(pathwayId) {
  // Fetch history
  const response = await fetch(
    `http://localhost:8000/api/decay/pathway/${pathwayId}/history?granularity=day`
  );
  const data = await response.json();

  // Extract time series
  const labels = data.data_points.map(p => new Date(p.timestamp));
  const strengths = data.data_points.map(p => p.strength);

  // Create chart
  new Chart(document.getElementById('decayChart'), {
    type: 'line',
    data: {
      labels: labels,
      datasets: [{
        label: 'Pathway Strength',
        data: strengths,
        borderColor: 'rgb(75, 192, 192)',
        tension: 0.1
      }]
    },
    options: {
      scales: {
        y: {
          beginAtZero: true,
          max: 1.0,
          title: { display: true, text: 'Strength' }
        },
        x: {
          type: 'time',
          time: { unit: 'day' }
        }
      }
    }
  });
}
```

### D3.js Example

```javascript
async function renderDecayPrediction(pathwayId) {
  const response = await fetch(
    `http://localhost:8000/api/decay/pathway/${pathwayId}/prediction?forecast_days=30`
  );
  const data = await response.json();

  // Setup SVG
  const svg = d3.select('#predictionChart')
    .append('svg')
    .attr('width', 800)
    .attr('height', 400);

  // Scales
  const x = d3.scaleTime()
    .domain(d3.extent(data.predictions, d => new Date(d.timestamp)))
    .range([50, 750]);

  const y = d3.scaleLinear()
    .domain([0, 1])
    .range([350, 50]);

  // Line generator
  const line = d3.line()
    .x(d => x(new Date(d.timestamp)))
    .y(d => y(d.predicted_strength));

  // Draw line
  svg.append('path')
    .datum(data.predictions)
    .attr('fill', 'none')
    .attr('stroke', 'steelblue')
    .attr('stroke-width', 2)
    .attr('d', line);

  // Add axes
  svg.append('g').attr('transform', 'translate(0,350)').call(d3.axisBottom(x));
  svg.append('g').attr('transform', 'translate(50,0)').call(d3.axisLeft(y));
}
```

---

## Testing

### Run Tests

```bash
# All decay API tests
pytest tests/api/test_decay_routes.py -v

# Specific test class
pytest tests/api/test_decay_routes.py::TestDecayHistoryEndpoint -v

# With coverage
pytest tests/api/test_decay_routes.py --cov=src.cortex.api.routes.decay --cov-report=html
```

### Test Coverage

- ✅ Unit tests for decay formulas
- ✅ Unit tests for history generation
- ✅ API endpoint tests (all 6 endpoints)
- ✅ Integration workflow tests
- ✅ Performance/pagination tests
- ✅ Error handling tests
- ✅ Cache behavior tests

---

## API Design Principles

1. **RESTful** - Resource-based URLs, standard HTTP methods
2. **Paginated** - All list endpoints support pagination
3. **Cached** - Aggressive Redis caching for performance
4. **Validated** - Pydantic models for request/response validation
5. **Documented** - OpenAPI/Swagger auto-generated docs
6. **Performant** - Connection pooling, query optimization
7. **Observable** - Comprehensive logging and error tracking

---

## Future Enhancements

- [ ] Batch pathway analysis (analyze multiple pathways at once)
- [ ] Custom decay models (user-defined formulas)
- [ ] Export to CSV/JSON (download historical data)
- [ ] Comparative analysis (compare multiple pathways)
- [ ] Anomaly detection (identify unusual decay patterns)
- [ ] ML-based predictions (LSTM/Prophet models)
- [ ] GraphQL API (alternative to REST)

---

## Support

- **API Documentation:** http://localhost:8000/docs
- **ReDoc:** http://localhost:8000/redoc
- **GitHub Issues:** https://github.com/synapse/issues
- **Technical Lead:** Backend API Developer Team
