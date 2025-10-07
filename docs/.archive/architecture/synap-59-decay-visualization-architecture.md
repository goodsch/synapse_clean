# SYNAP-59: Neural Decay Visualization - Complete Architecture Specification

**Document Version**: 1.0
**Date**: 2025-10-01
**Status**: Architecture Design Complete
**Author**: System Architect Agent
**Reviewers**: Multi-Agent Coordinator, Performance Monitor

---

## Executive Summary

This document provides complete architectural specifications for SYNAP-59: Neural Decay Visualization feature. The system enables real-time visualization of neural pathway decay patterns, strength evolution, and consolidation events through an interactive time-based interface.

### Key Features
- **Real-time decay visualization** - Live pathway strength monitoring
- **Historical analysis** - 7/30/90-day views with playback
- **Decay type breakdown** - Temporal, usage, semantic, confidence-based decay
- **Consolidation timeline** - Event tracking and impact visualization
- **Performance optimized** - <100ms rendering for 10,000 data points

### Performance Targets
| Metric | Target | Critical |
|--------|--------|----------|
| Timeline rendering | <100ms for 10K points | Yes |
| Real-time updates | <50ms latency | Yes |
| Playback FPS | 60 FPS minimum | Yes |
| API response | <200ms | No |
| Memory usage | <150MB for full dataset | No |

---

## Table of Contents

1. [System Overview](#1-system-overview)
2. [Component Architecture](#2-component-architecture)
3. [Data Flow](#3-data-flow)
4. [API Specifications](#4-api-specifications)
5. [State Management](#5-state-management)
6. [Performance Optimization](#6-performance-optimization)
7. [Integration Points](#7-integration-points)
8. [Security & Accessibility](#8-security--accessibility)
9. [Deployment Strategy](#9-deployment-strategy)
10. [Testing Strategy](#10-testing-strategy)

---

## 1. System Overview

### 1.1 Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        DECAY VISUALIZATION SYSTEM                        │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                           │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │                     PRESENTATION LAYER (Vue 3)                   │   │
│  ├─────────────────────────────────────────────────────────────────┤   │
│  │  DecayVisualization.vue (500-600 lines)                         │   │
│  │  ├─ DecayTimeline.vue (400-500 lines) - D3.js timeline         │   │
│  │  ├─ DecayChart.vue (300-400 lines) - Multi-line decay curves   │   │
│  │  ├─ DecayControls.vue (200-250 lines) - Filters & playback     │   │
│  │  ├─ DecayStats.vue (150-200 lines) - Statistics panel          │   │
│  │  └─ decayStore.ts (300-350 lines) - Pinia state management     │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                                   ↕                                       │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │                    API LAYER (FastAPI)                          │   │
│  ├─────────────────────────────────────────────────────────────────┤   │
│  │  src/cortex/api/routes/decay.py (700-800 lines)                │   │
│  │  ├─ GET /api/decay/pathway/{id}/history                        │   │
│  │  ├─ GET /api/decay/pathway/{id}/prediction                     │   │
│  │  ├─ GET /api/decay/pathway/{id}/events                         │   │
│  │  ├─ GET /api/decay/types                                       │   │
│  │  ├─ GET /api/decay/statistics                                  │   │
│  │  └─ WebSocket /ws/decay/realtime                               │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                                   ↕                                       │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │                    DATA LAYER (PostgreSQL + Neo4j)              │   │
│  ├─────────────────────────────────────────────────────────────────┤   │
│  │  • pathway_events table (audit trail)                          │   │
│  │  • relationships table (current strength)                      │   │
│  │  • documents table (pathway metadata)                          │   │
│  │  • Neo4j (graph structure)                                     │   │
│  │  • Redis (real-time cache, 300s TTL)                           │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                                                                           │
└─────────────────────────────────────────────────────────────────────────┘
```

### 1.2 Technology Stack

**Frontend**:
- Vue 3.3+ (Composition API)
- TypeScript 5.0+
- D3.js 7.8+ (timeline visualization)
- Pinia 2.1+ (state management)
- Chart.js 4.0+ (decay curves)
- Socket.io-client 4.5+ (real-time updates)

**Backend**:
- FastAPI 0.104+ (async API)
- SQLAlchemy 2.0+ (PostgreSQL ORM)
- Neo4j Python Driver 5.14+ (graph queries)
- Redis-py 5.0+ (caching)
- WebSockets (aiohttp)

**Database**:
- PostgreSQL 15+ (pathway_events, relationships)
- Neo4j 5.13+ (graph structure)
- Redis 7.2+ (real-time cache)

---

## 2. Component Architecture

### 2.1 Component Hierarchy

```
DecayVisualization.vue (Main Container)
├── DecayTimeline.vue (D3.js Timeline with Scrubber)
│   ├── TimeAxis (D3 time scale)
│   ├── EventMarkers (consolidation, activation events)
│   ├── Scrubber (interactive time selection)
│   └── ZoomControls (zoom in/out timeline)
├── DecayChart.vue (Multi-line Decay Curves)
│   ├── StrengthLine (current strength over time)
│   ├── PredictionLine (predicted decay curve)
│   ├── DecayTypeLines (temporal, usage, semantic, confidence)
│   ├── Legend (color-coded decay types)
│   └── Tooltip (on-hover data points)
├── DecayControls.vue (Filters & Playback)
│   ├── TimeRangeSelector (7/30/90 days, all time)
│   ├── DecayTypeFilters (bitmask checkboxes)
│   ├── PlaybackControls (play, pause, speed)
│   ├── ExportButton (PNG, SVG, JSON)
│   └── RefreshButton (manual data reload)
└── DecayStats.vue (Statistics Panel)
    ├── CurrentStrength (real-time strength gauge)
    ├── PredictedStrength (7/30-day predictions)
    ├── ConsolidationEvents (count, last event)
    ├── DecayRate (current decay rate)
    └── ActivationHistory (recent activations)
```

### 2.2 Component Specifications

#### 2.2.1 DecayVisualization.vue (Main Container)

**Purpose**: Top-level container orchestrating all decay visualization components.

**Props**:
```typescript
interface DecayVisualizationProps {
  pathwayId: string;           // UUID of pathway to visualize
  autoRefresh?: boolean;       // Enable auto-refresh (default: true)
  refreshInterval?: number;    // Refresh interval in ms (default: 30000)
  initialTimeRange?: '7d' | '30d' | '90d' | 'all'; // Default: '30d'
  enableRealtime?: boolean;    // WebSocket real-time updates (default: true)
}
```

**Emits**:
```typescript
interface DecayVisualizationEmits {
  'pathway-selected': (pathwayId: string) => void;
  'time-range-changed': (range: string) => void;
  'decay-event': (event: DecayEvent) => void;
  'error': (error: Error) => void;
}
```

**State**:
```typescript
const state = reactive({
  loading: boolean,
  error: string | null,
  pathway: PathwayDetails | null,
  historicalData: DecayDataPoint[],
  predictionData: DecayDataPoint[],
  consolidationEvents: ConsolidationEvent[],
  currentTime: Date,
  playbackActive: boolean,
  playbackSpeed: number
});
```

**Performance Targets**:
- Component mount: <50ms
- Data update: <20ms
- Memory footprint: <50MB

**File**: `src/neurogarden/src/components/Decay/DecayVisualization.vue`
**Lines**: 500-600

---

#### 2.2.2 DecayTimeline.vue (D3.js Timeline)

**Purpose**: Interactive timeline with time scrubber showing decay events over time.

**Props**:
```typescript
interface DecayTimelineProps {
  data: DecayDataPoint[];             // Historical decay data
  events: ConsolidationEvent[];       // Consolidation/activation events
  timeRange: [Date, Date];            // Visible time range
  currentTime: Date;                  // Scrubber position
  height?: number;                    // Timeline height (default: 120)
  enableZoom?: boolean;               // Enable zoom (default: true)
}
```

**Emits**:
```typescript
interface DecayTimelineEmits {
  'time-selected': (time: Date) => void;
  'zoom-changed': (scale: number) => void;
  'event-clicked': (event: ConsolidationEvent) => void;
}
```

**D3.js Implementation**:
```typescript
// Time scale (linear)
const xScale = d3.scaleTime()
  .domain([timeRange[0], timeRange[1]])
  .range([0, width]);

// Strength scale (linear)
const yScale = d3.scaleLinear()
  .domain([0, 1])
  .range([height, 0]);

// Timeline brush for time selection
const brush = d3.brushX()
  .extent([[0, 0], [width, height]])
  .on('brush end', handleBrushMove);

// Zoom behavior
const zoom = d3.zoom()
  .scaleExtent([1, 50])
  .on('zoom', handleZoom);
```

**Rendering Strategy**:
- **Canvas rendering** for >5,000 data points
- **SVG rendering** for <5,000 data points
- **Dynamic LOD** (Level of Detail) based on zoom level
- **Event debouncing** for smooth scrubbing (16ms)

**Performance Targets**:
- Render 10,000 points: <100ms
- Scrubber interaction: 60 FPS
- Zoom/pan: <16ms frame time

**File**: `src/neurogarden/src/components/Decay/DecayTimeline.vue`
**Lines**: 400-500

---

#### 2.2.3 DecayChart.vue (Multi-line Decay Curves)

**Purpose**: Multi-line chart showing strength evolution and decay type breakdown.

**Props**:
```typescript
interface DecayChartProps {
  strengthData: StrengthDataPoint[];      // Actual strength over time
  predictionData: StrengthDataPoint[];    // Predicted decay
  decayTypes: {
    temporal: DecayDataPoint[];           // Temporal decay component
    usage: DecayDataPoint[];              // Usage-based decay
    semantic: DecayDataPoint[];           // Semantic drift decay
    confidence: DecayDataPoint[];         // Confidence-based decay
  };
  showPrediction?: boolean;               // Show prediction line (default: true)
  visibleDecayTypes?: number;             // Bitmask for visible types
}
```

**Emits**:
```typescript
interface DecayChartEmits {
  'point-hover': (point: StrengthDataPoint) => void;
  'legend-toggle': (decayType: string, visible: boolean) => void;
}
```

**Chart.js Configuration**:
```typescript
const chartConfig = {
  type: 'line',
  data: {
    datasets: [
      {
        label: 'Current Strength',
        data: strengthData,
        borderColor: '#3b82f6',
        borderWidth: 2,
        fill: false,
        tension: 0.4
      },
      {
        label: 'Predicted Decay',
        data: predictionData,
        borderColor: '#ef4444',
        borderWidth: 2,
        borderDash: [5, 5],
        fill: false
      },
      // Decay type lines...
    ]
  },
  options: {
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
      mode: 'index',
      intersect: false
    },
    plugins: {
      legend: { position: 'top' },
      tooltip: {
        callbacks: {
          label: (context) => formatTooltip(context)
        }
      }
    },
    scales: {
      x: {
        type: 'time',
        time: {
          unit: 'day',
          displayFormats: { day: 'MMM dd' }
        }
      },
      y: {
        min: 0,
        max: 1,
        title: { text: 'Pathway Strength', display: true }
      }
    }
  }
};
```

**Performance Targets**:
- Initial render: <50ms
- Line update: <20ms
- Interaction latency: <16ms

**File**: `src/neurogarden/src/components/Decay/DecayChart.vue`
**Lines**: 300-400

---

#### 2.2.4 DecayControls.vue (Filters & Playback)

**Purpose**: User controls for time range, decay type filtering, and playback.

**Props**:
```typescript
interface DecayControlsProps {
  timeRange: string;              // Current time range ('7d', '30d', etc.)
  visibleDecayTypes: number;      // Bitmask for visible decay types
  playbackState: 'stopped' | 'playing' | 'paused';
  playbackSpeed: number;          // Speed multiplier (0.5x, 1x, 2x, 4x)
  canExport?: boolean;            // Enable export (default: true)
}
```

**Emits**:
```typescript
interface DecayControlsEmits {
  'time-range-change': (range: string) => void;
  'decay-type-toggle': (type: number) => void;
  'playback-control': (action: 'play' | 'pause' | 'stop') => void;
  'playback-speed': (speed: number) => void;
  'export': (format: 'png' | 'svg' | 'json') => void;
  'refresh': () => void;
}
```

**Decay Type Bitmask**:
```typescript
enum DecayType {
  TEMPORAL = 1 << 0,      // 0b0001 (1)
  USAGE = 1 << 1,         // 0b0010 (2)
  SEMANTIC = 1 << 2,      // 0b0100 (4)
  CONFIDENCE = 1 << 3     // 0b1000 (8)
}

// Check if type is visible:
const isVisible = (visibleTypes: number, type: DecayType): boolean => {
  return (visibleTypes & type) !== 0;
};

// Toggle type:
const toggleType = (visibleTypes: number, type: DecayType): number => {
  return visibleTypes ^ type;
};
```

**File**: `src/neurogarden/src/components/Decay/DecayControls.vue`
**Lines**: 200-250

---

#### 2.2.5 DecayStats.vue (Statistics Panel)

**Purpose**: Real-time statistics and predictions panel.

**Props**:
```typescript
interface DecayStatsProps {
  currentStrength: number;            // Current pathway strength
  predictedStrength: {
    sevenDay: number;                 // Predicted strength in 7 days
    thirtyDay: number;                // Predicted strength in 30 days
  };
  consolidationEvents: {
    total: number;                    // Total consolidation events
    lastEvent: Date | null;           // Last consolidation timestamp
    nextPredicted: Date | null;       // Predicted next consolidation
  };
  decayRate: {
    current: number;                  // Current decay rate (per day)
    average: number;                  // Average decay rate
  };
  activationHistory: {
    count: number;                    // Total activations
    lastActivation: Date | null;      // Last activation timestamp
    frequency: number;                // Activations per day
  };
}
```

**Gauges & Visualizations**:
- **Strength Gauge**: Radial gauge (0-1 scale)
- **Prediction Bars**: Horizontal bar chart (7-day, 30-day)
- **Event Timeline**: Mini timeline of consolidation events
- **Activation Sparkline**: Small line chart of activation frequency

**File**: `src/neurogarden/src/components/Decay/DecayStats.vue`
**Lines**: 150-200

---

### 2.3 State Management (Pinia Store)

#### decayStore.ts Specification

**Purpose**: Centralized state management for decay visualization data.

**Store Structure**:
```typescript
import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { io, Socket } from 'socket.io-client';

export const useDecayStore = defineStore('decay', () => {
  // ==================== STATE ====================

  // Active pathway
  const activePathwayId = ref<string | null>(null);
  const pathwayDetails = ref<PathwayDetails | null>(null);

  // Time range
  const timeRange = ref<'7d' | '30d' | '90d' | 'all'>('30d');
  const customTimeRange = ref<[Date, Date] | null>(null);

  // Decay type filters (bitmask)
  const visibleDecayTypes = ref<number>(0b1111); // All visible by default

  // Playback state
  const playbackState = ref<'stopped' | 'playing' | 'paused'>('stopped');
  const playbackSpeed = ref<number>(1.0);
  const currentPlaybackTime = ref<Date>(new Date());

  // Historical data
  const historicalData = ref<Map<string, DecayDataPoint[]>>(new Map());
  const predictionData = ref<DecayDataPoint[]>([]);
  const consolidationEvents = ref<ConsolidationEvent[]>([]);

  // Real-time updates
  const realtimeEnabled = ref<boolean>(true);
  const websocket = ref<Socket | null>(null);

  // Loading & errors
  const loading = ref<boolean>(false);
  const error = ref<string | null>(null);

  // ==================== COMPUTED ====================

  const activeDecayData = computed(() => {
    if (!activePathwayId.value) return [];
    return historicalData.value.get(activePathwayId.value) || [];
  });

  const filteredDecayData = computed(() => {
    return activeDecayData.value.filter(point => {
      // Apply time range filter
      const inTimeRange = isInTimeRange(point.timestamp);
      if (!inTimeRange) return false;

      // Apply decay type filter
      const typeVisible = (visibleDecayTypes.value & point.decayType) !== 0;
      return typeVisible;
    });
  });

  const currentStrength = computed(() => {
    return pathwayDetails.value?.strength || 0;
  });

  const decayStatistics = computed(() => {
    const data = filteredDecayData.value;
    if (data.length === 0) return null;

    return {
      averageStrength: average(data.map(d => d.strength)),
      minStrength: Math.min(...data.map(d => d.strength)),
      maxStrength: Math.max(...data.map(d => d.strength)),
      totalDecay: data[0].strength - data[data.length - 1].strength,
      decayRate: calculateDecayRate(data)
    };
  });

  // ==================== ACTIONS ====================

  async function loadPathwayData(pathwayId: string) {
    loading.value = true;
    error.value = null;

    try {
      // Load pathway details
      const details = await fetchPathwayDetails(pathwayId);
      pathwayDetails.value = details;
      activePathwayId.value = pathwayId;

      // Load historical data
      const history = await fetchDecayHistory(pathwayId, timeRange.value);
      historicalData.value.set(pathwayId, history);

      // Load predictions
      predictionData.value = await fetchDecayPrediction(pathwayId);

      // Load consolidation events
      consolidationEvents.value = await fetchConsolidationEvents(pathwayId);

      // Enable real-time updates
      if (realtimeEnabled.value) {
        connectWebSocket(pathwayId);
      }
    } catch (err) {
      error.value = err.message;
      throw err;
    } finally {
      loading.value = false;
    }
  }

  function setTimeRange(range: '7d' | '30d' | '90d' | 'all') {
    timeRange.value = range;
    if (activePathwayId.value) {
      loadPathwayData(activePathwayId.value);
    }
  }

  function toggleDecayType(type: DecayType) {
    visibleDecayTypes.value ^= type;
  }

  function setPlaybackState(state: 'stopped' | 'playing' | 'paused') {
    playbackState.value = state;

    if (state === 'playing') {
      startPlayback();
    } else if (state === 'stopped') {
      stopPlayback();
    }
  }

  function setPlaybackSpeed(speed: number) {
    playbackSpeed.value = speed;
  }

  // ==================== WEBSOCKET ====================

  function connectWebSocket(pathwayId: string) {
    if (websocket.value) {
      websocket.value.disconnect();
    }

    websocket.value = io('/ws/decay/realtime', {
      query: { pathway_id: pathwayId }
    });

    websocket.value.on('decay_update', (update: DecayUpdate) => {
      handleDecayUpdate(update);
    });

    websocket.value.on('consolidation_event', (event: ConsolidationEvent) => {
      consolidationEvents.value.push(event);
    });
  }

  function handleDecayUpdate(update: DecayUpdate) {
    const data = historicalData.value.get(activePathwayId.value!);
    if (data) {
      data.push({
        timestamp: new Date(update.timestamp),
        strength: update.strength,
        decayApplied: update.decayApplied,
        decayType: update.decayType
      });
    }

    // Update pathway details
    if (pathwayDetails.value) {
      pathwayDetails.value.strength = update.strength;
    }
  }

  // ==================== PLAYBACK ====================

  let playbackInterval: number | null = null;

  function startPlayback() {
    if (playbackInterval) {
      clearInterval(playbackInterval);
    }

    const data = filteredDecayData.value;
    if (data.length === 0) return;

    let currentIndex = 0;
    const fps = 60;
    const msPerFrame = 1000 / fps;

    playbackInterval = setInterval(() => {
      if (currentIndex >= data.length) {
        stopPlayback();
        return;
      }

      currentPlaybackTime.value = data[currentIndex].timestamp;
      currentIndex += Math.ceil(playbackSpeed.value);
    }, msPerFrame);
  }

  function stopPlayback() {
    if (playbackInterval) {
      clearInterval(playbackInterval);
      playbackInterval = null;
    }
    playbackState.value = 'stopped';
    currentPlaybackTime.value = new Date();
  }

  // ==================== EXPORT ====================

  return {
    // State
    activePathwayId,
    pathwayDetails,
    timeRange,
    visibleDecayTypes,
    playbackState,
    playbackSpeed,
    currentPlaybackTime,
    loading,
    error,

    // Computed
    activeDecayData,
    filteredDecayData,
    currentStrength,
    decayStatistics,

    // Actions
    loadPathwayData,
    setTimeRange,
    toggleDecayType,
    setPlaybackState,
    setPlaybackSpeed
  };
});
```

**File**: `src/neurogarden/src/stores/decayStore.ts`
**Lines**: 300-350

---

## 3. Data Flow

### 3.1 Data Flow Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                          DATA FLOW SEQUENCE                          │
└─────────────────────────────────────────────────────────────────────┘

1. User navigates to DecayVisualization with pathway ID
   │
   ├─> decayStore.loadPathwayData(pathwayId)
   │
2. Store fetches data from API (parallel requests)
   │
   ├─> GET /api/decay/pathway/{id}/history    (historical data)
   ├─> GET /api/decay/pathway/{id}/prediction (predicted decay)
   ├─> GET /api/decay/pathway/{id}/events     (consolidation events)
   └─> GET /api/decay/types                   (decay type breakdown)
   │
3. API queries data layer
   │
   ├─> PostgreSQL: SELECT * FROM pathway_events WHERE ...
   ├─> PostgreSQL: SELECT * FROM relationships WHERE ...
   ├─> Neo4j: MATCH (p:Pathway) WHERE ...
   └─> Redis: GET decay:pathway:{id}:history
   │
4. API returns structured data
   │
   └─> JSON responses with typed data
   │
5. Store updates reactive state
   │
   ├─> historicalData.value = ...
   ├─> predictionData.value = ...
   └─> consolidationEvents.value = ...
   │
6. Vue components reactively update
   │
   ├─> DecayTimeline renders D3.js visualization
   ├─> DecayChart renders Chart.js lines
   ├─> DecayStats displays computed metrics
   └─> DecayControls syncs UI state
   │
7. Real-time updates via WebSocket
   │
   └─> WebSocket /ws/decay/realtime
       │
       ├─> Emits 'decay_update' on strength change
       ├─> Emits 'consolidation_event' on consolidation
       └─> Store handles updates, components react
```

### 3.2 Caching Strategy

**Two-tier caching**:

1. **Redis (Backend)**:
   - Historical data: 300s TTL
   - Prediction data: 600s TTL
   - Statistics: 60s TTL
   - Key pattern: `decay:pathway:{id}:{type}:{timeRange}`

2. **Pinia (Frontend)**:
   - In-memory cache for loaded pathways
   - LRU eviction (max 50 pathways)
   - Invalidation on real-time updates

### 3.3 Real-time Update Protocol

**WebSocket Message Format**:
```typescript
interface DecayUpdateMessage {
  type: 'decay_update' | 'consolidation_event' | 'activation_event';
  pathwayId: string;
  timestamp: string; // ISO 8601
  data: {
    strength?: number;
    decayApplied?: number;
    decayType?: number;
    eventType?: string;
    metadata?: Record<string, any>;
  };
}
```

**Update Handling**:
1. WebSocket receives message
2. Store validates message structure
3. Store updates reactive state
4. Components automatically re-render
5. Timeline/chart animations triggered

---

## 4. API Specifications

### 4.1 Backend API Endpoints

All endpoints in `src/cortex/api/routes/decay.py` (700-800 lines).

#### 4.1.1 GET /api/decay/pathway/{id}/history

**Purpose**: Retrieve historical decay data for a pathway.

**Parameters**:
```python
@router.get("/pathway/{pathway_id}/history")
async def get_pathway_decay_history(
    pathway_id: UUID,
    time_range: str = Query("30d", regex="^(7d|30d|90d|all)$"),
    decay_types: Optional[int] = Query(None, ge=0, le=15),  # Bitmask
    limit: int = Query(1000, ge=1, le=10000),
    session: AsyncSession = Depends(get_db_session)
) -> DecayHistoryResponse:
```

**Response**:
```typescript
interface DecayHistoryResponse {
  pathwayId: string;
  timeRange: string;
  dataPoints: DecayDataPoint[];
  metadata: {
    totalPoints: number;
    startDate: string;
    endDate: string;
    averageStrength: number;
    averageDecayRate: number;
  };
}

interface DecayDataPoint {
  timestamp: string;        // ISO 8601
  strength: number;         // 0-1
  decayApplied: number;     // Decay amount this point
  decayType: number;        // Bitmask (1=temporal, 2=usage, 4=semantic, 8=confidence)
  activationEvent: boolean; // True if activation occurred
}
```

**Database Query** (PostgreSQL):
```sql
WITH time_bounds AS (
  SELECT
    CASE :time_range
      WHEN '7d' THEN NOW() - INTERVAL '7 days'
      WHEN '30d' THEN NOW() - INTERVAL '30 days'
      WHEN '90d' THEN NOW() - INTERVAL '90 days'
      ELSE (SELECT MIN(created_at) FROM pathway_events WHERE entity_id = :pathway_id)
    END as start_date
)
SELECT
  pe.created_at as timestamp,
  pe.new_strength as strength,
  (pe.old_strength - pe.new_strength) as decay_applied,
  CASE pe.triggered_by
    WHEN 'temporal_decay' THEN 1
    WHEN 'usage_decay' THEN 2
    WHEN 'semantic_decay' THEN 4
    WHEN 'confidence_decay' THEN 8
    ELSE 0
  END as decay_type,
  (pe.event_type = 'activation') as activation_event
FROM pathway_events pe
CROSS JOIN time_bounds tb
WHERE pe.entity_type = 'relationship'
  AND pe.entity_id = :pathway_id
  AND pe.created_at >= tb.start_date
  AND (:decay_types IS NULL OR (
    CASE pe.triggered_by
      WHEN 'temporal_decay' THEN 1
      WHEN 'usage_decay' THEN 2
      WHEN 'semantic_decay' THEN 4
      WHEN 'confidence_decay' THEN 8
      ELSE 0
    END & :decay_types
  ) != 0)
ORDER BY pe.created_at ASC
LIMIT :limit;
```

**Performance**:
- Target: <200ms
- Cache: 300s TTL in Redis
- Index: `(entity_id, created_at)` composite index

---

#### 4.1.2 GET /api/decay/pathway/{id}/prediction

**Purpose**: Get predicted decay curve for pathway.

**Parameters**:
```python
@router.get("/pathway/{pathway_id}/prediction")
async def get_pathway_decay_prediction(
    pathway_id: UUID,
    days_ahead: int = Query(30, ge=1, le=365),
    model: str = Query("exponential", regex="^(exponential|linear|power_law|hebbian)$"),
    session: AsyncSession = Depends(get_db_session)
) -> DecayPredictionResponse:
```

**Response**:
```typescript
interface DecayPredictionResponse {
  pathwayId: string;
  model: string;
  predictions: PredictionPoint[];
  confidence: number;      // 0-1 (prediction confidence)
  metadata: {
    currentStrength: number;
    currentDecayRate: number;
    modelParameters: Record<string, number>;
  };
}

interface PredictionPoint {
  timestamp: string;       // Future date
  predictedStrength: number; // 0-1
  lowerBound: number;      // Lower confidence bound
  upperBound: number;      // Upper confidence bound
}
```

**Prediction Algorithm** (from `examples/decay_simulation.py`):
```python
async def predict_decay(
    pathway: NeuralPathway,
    days_ahead: int,
    model: str
) -> List[PredictionPoint]:
    """
    Predict future decay using specified model.
    """
    predictions = []
    current_strength = pathway.current_strength
    decay_rate = pathway.decay_rate

    for day in range(1, days_ahead + 1):
        if model == "exponential":
            # Exponential decay: S(t) = S0 * exp(-k*t)
            predicted = current_strength * math.exp(-decay_rate * day)
        elif model == "linear":
            # Linear decay: S(t) = S0 - k*t
            predicted = max(0, current_strength - (decay_rate * day))
        elif model == "power_law":
            # Power law: S(t) = S0 / (1 + (t/τ)^α)
            predicted = current_strength / (1 + (day / 10) ** 0.5)
        elif model == "hebbian":
            # Hebbian with activity bonus
            activity_bonus = pathway.activation_count * 0.02
            effective_decay = max(0, decay_rate - activity_bonus)
            predicted = current_strength * math.exp(-effective_decay * day)

        # Calculate confidence bounds (±10% based on historical variance)
        variance = calculate_historical_variance(pathway)
        lower = max(0, predicted - variance)
        upper = min(1, predicted + variance)

        predictions.append(PredictionPoint(
            timestamp=datetime.now() + timedelta(days=day),
            predictedStrength=predicted,
            lowerBound=lower,
            upperBound=upper
        ))

    return predictions
```

**Performance**:
- Target: <100ms
- Cache: 600s TTL (predictions change slowly)

---

#### 4.1.3 GET /api/decay/pathway/{id}/events

**Purpose**: Retrieve consolidation and activation events for pathway.

**Parameters**:
```python
@router.get("/pathway/{pathway_id}/events")
async def get_pathway_events(
    pathway_id: UUID,
    event_types: Optional[str] = Query(None, regex="^(consolidation|activation|decay|all)$"),
    limit: int = Query(100, ge=1, le=500),
    session: AsyncSession = Depends(get_db_session)
) -> PathwayEventsResponse:
```

**Response**:
```typescript
interface PathwayEventsResponse {
  pathwayId: string;
  events: PathwayEvent[];
  summary: {
    totalConsolidations: number;
    totalActivations: number;
    lastConsolidation: string | null;
    lastActivation: string | null;
  };
}

interface PathwayEvent {
  id: string;
  timestamp: string;
  eventType: 'consolidation' | 'activation' | 'decay';
  strengthBefore: number;
  strengthAfter: number;
  strengthChange: number;
  triggeredBy: string;
  metadata: Record<string, any>;
}
```

**Database Query**:
```sql
SELECT
  id,
  created_at as timestamp,
  event_type,
  old_strength as strength_before,
  new_strength as strength_after,
  (new_strength - old_strength) as strength_change,
  triggered_by,
  metadata
FROM pathway_events
WHERE entity_type = 'relationship'
  AND entity_id = :pathway_id
  AND (:event_types IS NULL OR event_type = ANY(:event_types))
ORDER BY created_at DESC
LIMIT :limit;
```

---

#### 4.1.4 GET /api/decay/types

**Purpose**: Get decay type breakdown for pathway.

**Parameters**:
```python
@router.get("/types")
async def get_decay_types_breakdown(
    pathway_id: UUID,
    time_range: str = Query("30d"),
    session: AsyncSession = Depends(get_db_session)
) -> DecayTypesResponse:
```

**Response**:
```typescript
interface DecayTypesResponse {
  pathwayId: string;
  timeRange: string;
  breakdown: {
    temporal: DecayTypeStats;
    usage: DecayTypeStats;
    semantic: DecayTypeStats;
    confidence: DecayTypeStats;
  };
  total: {
    totalDecay: number;
    averageRate: number;
  };
}

interface DecayTypeStats {
  totalDecay: number;        // Total decay from this type
  percentage: number;        // Percentage of total decay
  averageRate: number;       // Average decay rate
  eventCount: number;        // Number of decay events
}
```

**Calculation**:
```sql
WITH decay_events AS (
  SELECT
    triggered_by,
    SUM(old_strength - new_strength) as total_decay,
    AVG(old_strength - new_strength) as avg_rate,
    COUNT(*) as event_count
  FROM pathway_events
  WHERE entity_id = :pathway_id
    AND event_type = 'decay'
    AND created_at >= (NOW() - :time_range::INTERVAL)
  GROUP BY triggered_by
)
SELECT
  triggered_by as decay_type,
  total_decay,
  (total_decay / SUM(total_decay) OVER ()) * 100 as percentage,
  avg_rate,
  event_count
FROM decay_events;
```

---

#### 4.1.5 GET /api/decay/statistics

**Purpose**: Aggregate statistics across pathways.

**Response**:
```typescript
interface DecayStatisticsResponse {
  totalPathways: number;
  averageStrength: number;
  averageDecayRate: number;
  decayDistribution: {
    low: number;      // <0.3 strength
    medium: number;   // 0.3-0.7
    high: number;     // >0.7
  };
  consolidationRate: number;  // Events per day
  activationRate: number;     // Events per day
}
```

---

#### 4.1.6 WebSocket /ws/decay/realtime

**Purpose**: Real-time decay updates via WebSocket.

**Connection**:
```python
@router.websocket("/ws/decay/realtime")
async def decay_realtime_updates(
    websocket: WebSocket,
    pathway_id: str = Query(...)
):
    await websocket.accept()

    try:
        # Subscribe to pathway updates
        await subscribe_to_pathway_updates(pathway_id, websocket)

        while True:
            # Listen for decay events from database triggers
            update = await wait_for_decay_update(pathway_id)

            # Send update to client
            await websocket.send_json({
                "type": "decay_update",
                "pathwayId": pathway_id,
                "timestamp": update.timestamp.isoformat(),
                "data": {
                    "strength": update.new_strength,
                    "decayApplied": update.decay_applied,
                    "decayType": update.decay_type
                }
            })
    except WebSocketDisconnect:
        logger.info(f"Client disconnected from decay updates: {pathway_id}")
    finally:
        await unsubscribe_from_pathway_updates(pathway_id)
```

**Message Types**:
1. `decay_update` - Strength change
2. `consolidation_event` - Memory consolidation
3. `activation_event` - Pathway activation

**Performance**:
- Update latency: <50ms
- Max concurrent connections: 1000
- Heartbeat: 30s interval

---

## 5. State Management

### 5.1 Pinia Store Architecture

See [Section 2.3](#23-state-management-pinia-store) for complete `decayStore.ts` specification.

### 5.2 State Persistence

**LocalStorage Strategy**:
```typescript
// Persist user preferences
const persistedState = {
  timeRange: timeRange.value,
  visibleDecayTypes: visibleDecayTypes.value,
  playbackSpeed: playbackSpeed.value,
  realtimeEnabled: realtimeEnabled.value
};

localStorage.setItem('decay_preferences', JSON.stringify(persistedState));
```

**Restore on mount**:
```typescript
onMounted(() => {
  const stored = localStorage.getItem('decay_preferences');
  if (stored) {
    const prefs = JSON.parse(stored);
    timeRange.value = prefs.timeRange;
    visibleDecayTypes.value = prefs.visibleDecayTypes;
    // ...
  }
});
```

---

## 6. Performance Optimization

### 6.1 Frontend Optimization

**1. Virtual Scrolling** (for large datasets):
```typescript
import { useVirtualList } from '@vueuse/core';

const { list, containerProps, wrapperProps } = useVirtualList(
  decayDataPoints,
  {
    itemHeight: 30,
    overscan: 10
  }
);
```

**2. Debounced Updates**:
```typescript
import { useDebounceFn } from '@vueuse/core';

const debouncedUpdate = useDebounceFn((data) => {
  updateChart(data);
}, 16); // 60 FPS = 16ms frame time
```

**3. Web Workers** (for heavy calculations):
```typescript
// decayCalculations.worker.ts
self.onmessage = (e) => {
  const { data, model } = e.data;
  const predictions = calculateDecayPredictions(data, model);
  self.postMessage({ predictions });
};

// Component
const worker = new Worker('./decayCalculations.worker.ts');
worker.postMessage({ data: historicalData, model: 'exponential' });
worker.onmessage = (e) => {
  predictionData.value = e.data.predictions;
};
```

**4. Canvas Rendering** (for >5K points):
```typescript
const renderTimeline = (canvas: HTMLCanvasElement, data: DecayDataPoint[]) => {
  const ctx = canvas.getContext('2d')!;
  const dpr = window.devicePixelRatio || 1;

  // High DPI support
  canvas.width = canvas.offsetWidth * dpr;
  canvas.height = canvas.offsetHeight * dpr;
  ctx.scale(dpr, dpr);

  // Batch rendering
  ctx.beginPath();
  data.forEach((point, i) => {
    const x = xScale(point.timestamp);
    const y = yScale(point.strength);

    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  });
  ctx.stroke();
};
```

### 6.2 Backend Optimization

**1. Database Indexes**:
```sql
-- Composite index for pathway_events queries
CREATE INDEX idx_pathway_events_entity_time
ON pathway_events (entity_id, created_at DESC)
WHERE entity_type = 'relationship';

-- Index for decay type filtering
CREATE INDEX idx_pathway_events_triggered_by
ON pathway_events (triggered_by)
WHERE event_type = 'decay';

-- Index for time range queries
CREATE INDEX idx_pathway_events_time_range
ON pathway_events (created_at)
WHERE entity_type = 'relationship';
```

**2. Query Optimization**:
```python
# Use prepared statements
stmt = text("""
  SELECT /* ... */
  FROM pathway_events
  WHERE entity_id = :pathway_id
    AND created_at >= :start_date
  ORDER BY created_at ASC
  LIMIT :limit
""").bindparams(
    bindparam('pathway_id', type_=UUID),
    bindparam('start_date', type_=DateTime),
    bindparam('limit', type_=Integer)
)

# Compile statement once
compiled_stmt = stmt.compile(compile_kwargs={"literal_binds": True})

# Execute with parameters
result = await session.execute(compiled_stmt, params)
```

**3. Redis Caching**:
```python
async def get_decay_history_cached(
    pathway_id: UUID,
    time_range: str,
    redis_client: Redis
) -> List[DecayDataPoint]:
    cache_key = f"decay:pathway:{pathway_id}:history:{time_range}"

    # Check cache
    cached = await redis_client.get(cache_key)
    if cached:
        return json.loads(cached)

    # Query database
    data = await fetch_decay_history(pathway_id, time_range)

    # Cache result (300s TTL)
    await redis_client.setex(
        cache_key,
        300,
        json.dumps(data, default=str)
    )

    return data
```

**4. Batch Processing**:
```python
# Fetch multiple pathways in one query
async def get_multiple_pathway_histories(
    pathway_ids: List[UUID],
    time_range: str
) -> Dict[UUID, List[DecayDataPoint]]:
    query = text("""
      SELECT entity_id, created_at, new_strength, ...
      FROM pathway_events
      WHERE entity_id = ANY(:pathway_ids)
        AND created_at >= :start_date
      ORDER BY entity_id, created_at ASC
    """)

    result = await session.execute(query, {
        "pathway_ids": [str(id) for id in pathway_ids],
        "start_date": get_start_date(time_range)
    })

    # Group by pathway_id
    data_by_pathway = defaultdict(list)
    for row in result:
        data_by_pathway[row.entity_id].append(DecayDataPoint(...))

    return dict(data_by_pathway)
```

### 6.3 Performance Benchmarks

**Target Metrics**:
| Operation | Target | Critical Path |
|-----------|--------|---------------|
| Initial page load | <1s | Yes |
| Timeline render (10K points) | <100ms | Yes |
| Chart update | <20ms | Yes |
| Scrubber interaction | 60 FPS (16ms) | Yes |
| API: /history | <200ms | No |
| API: /prediction | <100ms | No |
| API: /events | <150ms | No |
| WebSocket latency | <50ms | Yes |
| Cache hit rate | >80% | No |

**Monitoring**:
```typescript
// Frontend performance tracking
const measurePerformance = (name: string, fn: Function) => {
  const start = performance.now();
  const result = fn();
  const duration = performance.now() - start;

  console.log(`[Performance] ${name}: ${duration.toFixed(2)}ms`);

  // Send to analytics
  if (duration > PERFORMANCE_THRESHOLD) {
    trackSlowOperation(name, duration);
  }

  return result;
};

// Usage
measurePerformance('Timeline Render', () => {
  renderTimeline(canvas, data);
});
```

---

## 7. Integration Points

### 7.1 PathwayVisualization Integration

**Integration in existing PathwayVisualization.vue**:

```vue
<template>
  <div class="pathway-visualization">
    <!-- Existing pathway graph -->
    <PathwayGraph ... />

    <!-- NEW: Decay Visualization Tab -->
    <div class="tabs">
      <button @click="activeTab = 'graph'">Graph View</button>
      <button @click="activeTab = 'decay'">Decay View</button>
      <button @click="activeTab = 'stats'">Statistics</button>
    </div>

    <div v-if="activeTab === 'decay'" class="decay-container">
      <DecayVisualization :pathwayId="selectedEdge?.id" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import DecayVisualization from './Decay/DecayVisualization.vue';

const activeTab = ref<'graph' | 'decay' | 'stats'>('graph');
</script>
```

### 7.2 ReaderView Integration

**Add decay timeline in sidebar**:

```vue
<!-- src/neurogarden/src/components/Reader/ReaderView.vue -->
<aside class="reader-sidebar">
  <!-- Existing sidebar components -->
  <PathwayConnections ... />

  <!-- NEW: Mini Decay Timeline -->
  <div class="decay-mini-timeline">
    <h3>Neural Pathway Strength</h3>
    <DecayTimelineMini :pathwayId="currentPathwayId" />
    <a @click="openFullDecayView">View Full Decay Analysis →</a>
  </div>
</aside>
```

### 7.3 KnowledgeGraph Integration

**Add decay coloring to graph nodes**:

```typescript
// In KnowledgeGraphExplorer.vue
const getNodeColor = (node: GraphNode) => {
  const strength = node.metadata.currentStrength || 0.5;

  // Color gradient: red (low) → yellow (medium) → green (high)
  if (strength < 0.3) return '#ef4444'; // red-500
  if (strength < 0.7) return '#f59e0b'; // amber-500
  return '#10b981'; // green-500
};

// Node style
node.style = {
  backgroundColor: getNodeColor(node),
  borderWidth: 2,
  borderColor: '#1f2937'
};
```

### 7.4 Navigation Flow

**User Journey**:
```
1. User clicks document in Library
   ↓
2. ReaderView opens with document content
   ↓
3. User sees "Neural Pathways" sidebar with mini decay timeline
   ↓
4. User clicks "View Full Decay Analysis"
   ↓
5. Modal or new tab opens DecayVisualization
   ↓
6. User interacts with timeline, chart, controls
   ↓
7. User toggles decay types, adjusts time range
   ↓
8. User enables playback to see decay animation
   ↓
9. User exports visualization as PNG/SVG for reports
```

---

## 8. Security & Accessibility

### 8.1 Security Measures

**1. Input Validation**:
```python
# Validate pathway_id
if not is_valid_uuid(pathway_id):
    raise HTTPException(400, "Invalid pathway ID")

# Validate time_range
if time_range not in ['7d', '30d', '90d', 'all']:
    raise HTTPException(400, "Invalid time range")

# Validate decay_types bitmask
if decay_types is not None and (decay_types < 0 or decay_types > 15):
    raise HTTPException(400, "Invalid decay types mask")
```

**2. Rate Limiting**:
```python
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address

limiter = Limiter(key_func=get_remote_address)

@router.get("/pathway/{pathway_id}/history")
@limiter.limit("100/minute")  # 100 requests per minute per IP
async def get_pathway_decay_history(...):
    pass
```

**3. Authentication**:
```python
from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer

security = HTTPBearer()

async def verify_token(token: str = Depends(security)):
    if not is_valid_token(token):
        raise HTTPException(401, "Invalid authentication token")
    return token

@router.get("/pathway/{pathway_id}/history")
async def get_pathway_decay_history(
    ...,
    token: str = Depends(verify_token)
):
    pass
```

**4. SQL Injection Prevention**:
```python
# ALWAYS use parameterized queries
query = text("""
  SELECT * FROM pathway_events
  WHERE entity_id = :pathway_id  -- Parameterized
    AND created_at >= :start_date
""")

# NEVER concatenate user input
# BAD: f"WHERE entity_id = '{pathway_id}'"
```

### 8.2 Accessibility (WCAG 2.1 AA)

**1. Semantic HTML**:
```vue
<template>
  <!-- Use semantic elements -->
  <main role="main" aria-labelledby="decay-title">
    <h1 id="decay-title">Neural Decay Visualization</h1>

    <section aria-labelledby="timeline-section">
      <h2 id="timeline-section">Decay Timeline</h2>
      <DecayTimeline ... />
    </section>

    <section aria-labelledby="chart-section">
      <h2 id="chart-section">Strength Over Time</h2>
      <DecayChart ... />
    </section>
  </main>
</template>
```

**2. Keyboard Navigation**:
```typescript
// Timeline scrubber keyboard controls
const handleKeyDown = (e: KeyboardEvent) => {
  switch (e.key) {
    case 'ArrowLeft':
      e.preventDefault();
      moveScrubber(-1); // Move left
      break;
    case 'ArrowRight':
      e.preventDefault();
      moveScrubber(1); // Move right
      break;
    case 'Home':
      e.preventDefault();
      moveScrubberToStart();
      break;
    case 'End':
      e.preventDefault();
      moveScrubberToEnd();
      break;
    case 'Space':
      e.preventDefault();
      togglePlayback();
      break;
  }
};
```

**3. ARIA Labels**:
```vue
<template>
  <div
    role="slider"
    aria-label="Timeline scrubber"
    :aria-valuemin="0"
    :aria-valuemax="100"
    :aria-valuenow="scrubberPosition"
    :aria-valuetext="`${currentDate.toLocaleDateString()}`"
    tabindex="0"
    @keydown="handleKeyDown"
  >
    <!-- Scrubber handle -->
  </div>

  <button
    :aria-label="playbackState === 'playing' ? 'Pause playback' : 'Play playback'"
    :aria-pressed="playbackState === 'playing'"
  >
    {{ playbackState === 'playing' ? 'Pause' : 'Play' }}
  </button>
</template>
```

**4. Screen Reader Announcements**:
```typescript
const announceChange = (message: string) => {
  const announcer = document.getElementById('sr-announcer');
  if (announcer) {
    announcer.textContent = ''; // Clear
    setTimeout(() => {
      announcer.textContent = message;
    }, 100);
  }
};

// Usage
announceChange(`Pathway strength: ${strength.toFixed(2)}. Decay rate: ${decayRate.toFixed(3)}`);
```

**5. Color Contrast**:
```css
/* WCAG AA compliant colors (4.5:1 contrast ratio minimum) */
.decay-timeline {
  --color-temporal: #2563eb;    /* Blue (AA compliant on white)*/
  --color-usage: #7c3aed;       /* Purple (AA compliant) */
  --color-semantic: #059669;    /* Green (AA compliant) */
  --color-confidence: #dc2626;  /* Red (AA compliant) */
  --color-text: #1f2937;        /* Dark gray (7:1 contrast) */
  --color-background: #ffffff;  /* White */
}

/* Dark mode */
@media (prefers-color-scheme: dark) {
  .decay-timeline {
    --color-temporal: #60a5fa;
    --color-usage: #a78bfa;
    --color-semantic: #34d399;
    --color-confidence: #f87171;
    --color-text: #f3f4f6;
    --color-background: #111827;
  }
}
```

**6. Focus Indicators**:
```css
/* Visible focus for all interactive elements */
button:focus-visible,
[role="slider"]:focus-visible,
[tabindex="0"]:focus-visible {
  outline: 2px solid #3b82f6;
  outline-offset: 2px;
}
```

**7. Reduced Motion**:
```typescript
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Disable animations if user prefers reduced motion
if (prefersReducedMotion) {
  playbackSpeed.value = 0; // Disable playback
  disableTransitions(); // Disable CSS transitions
}
```

---

## 9. Deployment Strategy

### 9.1 Build Configuration

**Vite Config** (`vite.config.ts`):
```typescript
export default defineConfig({
  build: {
    target: 'es2020',
    rollupOptions: {
      output: {
        manualChunks: {
          'd3': ['d3'],
          'chart': ['chart.js'],
          'decay': [
            './src/components/Decay/DecayVisualization.vue',
            './src/components/Decay/DecayTimeline.vue',
            './src/components/Decay/DecayChart.vue'
          ]
        }
      }
    },
    chunkSizeWarningLimit: 600 // KB
  },
  optimizeDeps: {
    include: ['d3', 'chart.js', 'socket.io-client']
  }
});
```

### 9.2 Environment Variables

```bash
# .env.production
VITE_API_BASE_URL=http://localhost:8000
VITE_WS_BASE_URL=ws://localhost:8000
VITE_DECAY_CACHE_TTL=300
VITE_DECAY_MAX_PATHWAYS=50
VITE_ENABLE_REALTIME=true
```

### 9.3 Backend Configuration

```python
# src/cortex/api/config.py
class DecayVisualizationConfig:
    # Redis caching
    REDIS_CACHE_TTL = int(os.getenv("DECAY_CACHE_TTL", "300"))

    # Database connection pool
    DB_POOL_SIZE = int(os.getenv("DB_POOL_SIZE", "20"))
    DB_MAX_OVERFLOW = int(os.getenv("DB_MAX_OVERFLOW", "10"))

    # WebSocket
    WS_MAX_CONNECTIONS = int(os.getenv("WS_MAX_CONNECTIONS", "1000"))
    WS_HEARTBEAT_INTERVAL = int(os.getenv("WS_HEARTBEAT", "30"))

    # Performance
    MAX_HISTORY_POINTS = int(os.getenv("MAX_HISTORY_POINTS", "10000"))
    MAX_PREDICTION_DAYS = int(os.getenv("MAX_PREDICTION_DAYS", "365"))
```

### 9.4 Docker Deployment

```dockerfile
# Dockerfile.decay-api
FROM python:3.11-slim

WORKDIR /app

# Install dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy source
COPY src/cortex /app/src/cortex

# Run server
CMD ["uvicorn", "src.cortex.api.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

**Docker Compose**:
```yaml
# docker-compose.yml
services:
  decay-api:
    build:
      context: .
      dockerfile: Dockerfile.decay-api
    ports:
      - "8000:8000"
    environment:
      - DATABASE_URL=postgresql://user:pass@postgres:5432/synapse
      - REDIS_URL=redis://redis:6379/0
      - NEO4J_URI=bolt://neo4j:7687
    depends_on:
      - postgres
      - redis
      - neo4j

  postgres:
    image: postgres:15-alpine
    # ... (existing config)

  redis:
    image: redis:7-alpine
    # ... (existing config)

  neo4j:
    image: neo4j:5.13
    # ... (existing config)
```

---

## 10. Testing Strategy

### 10.1 Unit Tests

**Frontend Unit Tests** (Vitest):
```typescript
// tests/unit/components/DecayVisualization.test.ts
import { describe, it, expect, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import DecayVisualization from '@/components/Decay/DecayVisualization.vue';

describe('DecayVisualization.vue', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('renders loading state initially', () => {
    const wrapper = mount(DecayVisualization, {
      props: { pathwayId: 'test-pathway-id' }
    });

    expect(wrapper.find('.loading-spinner').exists()).toBe(true);
  });

  it('loads pathway data on mount', async () => {
    const mockLoadData = vi.fn();
    vi.mock('@/stores/decayStore', () => ({
      useDecayStore: () => ({
        loadPathwayData: mockLoadData
      })
    }));

    mount(DecayVisualization, {
      props: { pathwayId: 'test-pathway-id' }
    });

    expect(mockLoadData).toHaveBeenCalledWith('test-pathway-id');
  });

  it('emits pathway-selected event on pathway change', async () => {
    const wrapper = mount(DecayVisualization, {
      props: { pathwayId: 'pathway-1' }
    });

    await wrapper.setProps({ pathwayId: 'pathway-2' });

    expect(wrapper.emitted('pathway-selected')).toBeTruthy();
    expect(wrapper.emitted('pathway-selected')?.[0]).toEqual(['pathway-2']);
  });
});
```

**Backend Unit Tests** (pytest):
```python
# tests/api/test_decay_routes.py
import pytest
from fastapi.testclient import TestClient
from src.cortex.api.main import app

client = TestClient(app)

@pytest.mark.asyncio
async def test_get_decay_history_success():
    """Test successful decay history retrieval"""
    pathway_id = "550e8400-e29b-41d4-a716-446655440000"

    response = client.get(
        f"/api/decay/pathway/{pathway_id}/history",
        params={"time_range": "30d", "limit": 100}
    )

    assert response.status_code == 200
    data = response.json()
    assert "pathwayId" in data
    assert "dataPoints" in data
    assert len(data["dataPoints"]) <= 100

@pytest.mark.asyncio
async def test_get_decay_history_invalid_time_range():
    """Test error handling for invalid time range"""
    pathway_id = "550e8400-e29b-41d4-a716-446655440000"

    response = client.get(
        f"/api/decay/pathway/{pathway_id}/history",
        params={"time_range": "invalid"}
    )

    assert response.status_code == 422  # Validation error

@pytest.mark.asyncio
async def test_get_decay_prediction_exponential_model():
    """Test decay prediction with exponential model"""
    pathway_id = "550e8400-e29b-41d4-a716-446655440000"

    response = client.get(
        f"/api/decay/pathway/{pathway_id}/prediction",
        params={"days_ahead": 30, "model": "exponential"}
    )

    assert response.status_code == 200
    data = response.json()
    assert data["model"] == "exponential"
    assert len(data["predictions"]) == 30
```

### 10.2 Integration Tests

```typescript
// tests/integration/decay-workflow.test.ts
import { describe, it, expect } from 'vitest';
import { setupTestContext, cleanupTestContext } from './testUtils';

describe('Decay Visualization Workflow', () => {
  beforeEach(async () => {
    await setupTestContext();
  });

  afterEach(async () => {
    await cleanupTestContext();
  });

  it('completes full decay visualization workflow', async () => {
    // 1. Create pathway
    const pathway = await createTestPathway();

    // 2. Load decay visualization
    const wrapper = mount(DecayVisualization, {
      props: { pathwayId: pathway.id }
    });

    // 3. Wait for data load
    await wrapper.vm.$nextTick();
    await new Promise(resolve => setTimeout(resolve, 100));

    // 4. Verify timeline renders
    expect(wrapper.find('.decay-timeline').exists()).toBe(true);

    // 5. Verify chart renders
    expect(wrapper.find('.decay-chart').exists()).toBe(true);

    // 6. Change time range
    await wrapper.find('[data-testid="time-range-30d"]').trigger('click');

    // 7. Verify data updates
    expect(wrapper.vm.timeRange).toBe('30d');

    // 8. Enable playback
    await wrapper.find('[data-testid="playback-play"]').trigger('click');

    // 9. Verify playback state
    expect(wrapper.vm.playbackState).toBe('playing');
  });
});
```

### 10.3 E2E Tests (Playwright)

```typescript
// tests/e2e/decay-visualization.spec.ts
import { test, expect } from '@playwright/test';

test.describe('Decay Visualization E2E', () => {
  test('user can view decay visualization and interact with controls', async ({ page }) => {
    // Navigate to pathway visualization
    await page.goto('/pathways');

    // Click on a pathway
    await page.click('[data-testid="pathway-edge-1"]');

    // Switch to decay tab
    await page.click('[data-testid="tab-decay"]');

    // Wait for visualization to load
    await page.waitForSelector('[data-testid="decay-timeline"]');

    // Verify timeline is visible
    const timeline = page.locator('[data-testid="decay-timeline"]');
    await expect(timeline).toBeVisible();

    // Verify chart is visible
    const chart = page.locator('[data-testid="decay-chart"]');
    await expect(chart).toBeVisible();

    // Change time range
    await page.selectOption('[data-testid="time-range-select"]', '7d');

    // Wait for data reload
    await page.waitForResponse(response =>
      response.url().includes('/api/decay/pathway') && response.status() === 200
    );

    // Toggle decay type
    await page.click('[data-testid="decay-type-temporal"]');

    // Verify chart updates
    await expect(chart.locator('.temporal-line')).not.toBeVisible();

    // Start playback
    await page.click('[data-testid="playback-play"]');

    // Verify scrubber moves
    const scrubber = page.locator('[data-testid="timeline-scrubber"]');
    const initialPosition = await scrubber.getAttribute('aria-valuenow');

    await page.waitForTimeout(1000); // Wait 1 second

    const newPosition = await scrubber.getAttribute('aria-valuenow');
    expect(newPosition).not.toBe(initialPosition);

    // Export visualization
    await page.click('[data-testid="export-button"]');
    await page.click('[data-testid="export-png"]');

    // Wait for download
    const downloadPromise = page.waitForEvent('download');
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/decay-.*\.png$/);
  });
});
```

### 10.4 Performance Tests

```typescript
// tests/performance/decay-rendering.bench.ts
import { describe, bench } from 'vitest';
import { mount } from '@vue/test-utils';
import DecayTimeline from '@/components/Decay/DecayTimeline.vue';
import { generateMockDecayData } from './mockData';

describe('Decay Timeline Performance', () => {
  bench('render 1,000 data points', async () => {
    const data = generateMockDecayData(1000);
    const wrapper = mount(DecayTimeline, {
      props: { data, timeRange: [new Date('2024-01-01'), new Date('2024-12-31')] }
    });
    await wrapper.vm.$nextTick();
  }, { iterations: 10 });

  bench('render 10,000 data points', async () => {
    const data = generateMockDecayData(10000);
    const wrapper = mount(DecayTimeline, {
      props: { data, timeRange: [new Date('2024-01-01'), new Date('2024-12-31')] }
    });
    await wrapper.vm.$nextTick();
  }, { iterations: 10 });

  bench('scrubber interaction (100 moves)', async () => {
    const data = generateMockDecayData(5000);
    const wrapper = mount(DecayTimeline, {
      props: { data, timeRange: [new Date('2024-01-01'), new Date('2024-12-31')] }
    });

    for (let i = 0; i < 100; i++) {
      wrapper.vm.moveScrubber(i * 10);
      await wrapper.vm.$nextTick();
    }
  });
});
```

### 10.5 Test Coverage Targets

| Category | Target | Critical |
|----------|--------|----------|
| Unit Test Coverage | >85% | Yes |
| Integration Test Coverage | >75% | Yes |
| E2E Critical Paths | 100% | Yes |
| API Endpoint Coverage | 100% | Yes |
| Component Coverage | >90% | Yes |
| Store Coverage | >95% | Yes |

---

## 11. Documentation Deliverables

### 11.1 User Documentation

**File**: `docs/neurogarden/decay-visualization/user-guide.md`

**Contents**:
- Getting started
- Understanding decay types
- Using timeline controls
- Interpreting decay curves
- Playback features
- Export options

### 11.2 Developer Documentation

**File**: `docs/neurogarden/decay-visualization/developer-guide.md`

**Contents**:
- Architecture overview
- Component API reference
- State management
- API integration
- Testing guide
- Troubleshooting

### 11.3 API Documentation

**File**: `docs/api/decay-endpoints.md`

**Contents**:
- Endpoint specifications
- Request/response schemas
- WebSocket protocol
- Authentication
- Rate limiting
- Examples

---

## 12. Acceptance Criteria

### 12.1 Functional Requirements

✅ **FR-1**: Display historical decay data for any pathway
✅ **FR-2**: Show predicted decay curve (7, 30, 90-day forecasts)
✅ **FR-3**: Filter by decay type (temporal, usage, semantic, confidence)
✅ **FR-4**: Interactive timeline with time scrubber
✅ **FR-5**: Consolidation event markers on timeline
✅ **FR-6**: Real-time decay updates via WebSocket
✅ **FR-7**: Playback animation with speed control
✅ **FR-8**: Export as PNG, SVG, JSON
✅ **FR-9**: Statistics panel (current strength, predictions, events)
✅ **FR-10**: Responsive design (desktop, tablet, mobile)

### 12.2 Performance Requirements

✅ **PR-1**: Timeline renders <100ms for 10,000 points
✅ **PR-2**: Chart updates <20ms
✅ **PR-3**: Scrubber interaction 60 FPS
✅ **PR-4**: API /history endpoint <200ms
✅ **PR-5**: WebSocket latency <50ms
✅ **PR-6**: Initial page load <1s
✅ **PR-7**: Memory usage <150MB

### 12.3 Accessibility Requirements

✅ **AR-1**: WCAG 2.1 AA compliant
✅ **AR-2**: Keyboard navigation support
✅ **AR-3**: Screen reader announcements
✅ **AR-4**: Color contrast ratios ≥4.5:1
✅ **AR-5**: Focus indicators visible
✅ **AR-6**: Reduced motion support

### 12.4 Security Requirements

✅ **SR-1**: Input validation on all endpoints
✅ **SR-2**: SQL injection prevention
✅ **SR-3**: Rate limiting (100 req/min)
✅ **SR-4**: Authentication required
✅ **SR-5**: HTTPS only in production

---

## 13. Risk Analysis & Mitigation

### 13.1 Technical Risks

**Risk 1: Large Dataset Performance**
- **Probability**: Medium
- **Impact**: High
- **Mitigation**: Canvas rendering, virtual scrolling, data pagination

**Risk 2: WebSocket Connection Stability**
- **Probability**: Medium
- **Impact**: Medium
- **Mitigation**: Automatic reconnection, fallback to polling

**Risk 3: Browser Compatibility**
- **Probability**: Low
- **Impact**: Medium
- **Mitigation**: Transpilation to ES2020, polyfills for older browsers

**Risk 4: D3.js Learning Curve**
- **Probability**: Low
- **Impact**: Medium
- **Mitigation**: Reuse existing D3 patterns from PathwayGraph component

### 13.2 Data Risks

**Risk 5: Prediction Accuracy**
- **Probability**: Medium
- **Impact**: Medium
- **Mitigation**: Multiple models, confidence bounds, disclaimers

**Risk 6: Missing Historical Data**
- **Probability**: High (for new pathways)
- **Impact**: Low
- **Mitigation**: Graceful degradation, show "Insufficient data" message

---

## 14. Appendix

### 14.1 TypeScript Interfaces (Complete)

```typescript
// ==================== CORE INTERFACES ====================

interface PathwayDetails {
  id: string;
  sourceId: string;
  targetId: string;
  relationshipType: string;
  strength: number;
  confidence: number;
  decayRate: number;
  lastActivated: Date;
  activationCount: number;
  metadata: Record<string, any>;
}

interface DecayDataPoint {
  timestamp: Date;
  strength: number;
  decayApplied: number;
  decayType: DecayType; // Bitmask
  activationEvent: boolean;
}

enum DecayType {
  TEMPORAL = 1 << 0,      // 0b0001
  USAGE = 1 << 1,         // 0b0010
  SEMANTIC = 1 << 2,      // 0b0100
  CONFIDENCE = 1 << 3     // 0b1000
}

interface ConsolidationEvent {
  id: string;
  timestamp: Date;
  eventType: 'consolidation' | 'activation';
  strengthBefore: number;
  strengthAfter: number;
  strengthChange: number;
  triggeredBy: string;
  metadata: Record<string, any>;
}

interface StrengthDataPoint {
  timestamp: Date;
  strength: number;
}

interface PredictionPoint extends StrengthDataPoint {
  lowerBound: number;
  upperBound: number;
}

// ==================== API RESPONSES ====================

interface DecayHistoryResponse {
  pathwayId: string;
  timeRange: string;
  dataPoints: DecayDataPoint[];
  metadata: {
    totalPoints: number;
    startDate: string;
    endDate: string;
    averageStrength: number;
    averageDecayRate: number;
  };
}

interface DecayPredictionResponse {
  pathwayId: string;
  model: 'exponential' | 'linear' | 'power_law' | 'hebbian';
  predictions: PredictionPoint[];
  confidence: number;
  metadata: {
    currentStrength: number;
    currentDecayRate: number;
    modelParameters: Record<string, number>;
  };
}

interface PathwayEventsResponse {
  pathwayId: string;
  events: ConsolidationEvent[];
  summary: {
    totalConsolidations: number;
    totalActivations: number;
    lastConsolidation: string | null;
    lastActivation: string | null;
  };
}

interface DecayTypesResponse {
  pathwayId: string;
  timeRange: string;
  breakdown: {
    temporal: DecayTypeStats;
    usage: DecayTypeStats;
    semantic: DecayTypeStats;
    confidence: DecayTypeStats;
  };
  total: {
    totalDecay: number;
    averageRate: number;
  };
}

interface DecayTypeStats {
  totalDecay: number;
  percentage: number;
  averageRate: number;
  eventCount: number;
}

interface DecayStatisticsResponse {
  totalPathways: number;
  averageStrength: number;
  averageDecayRate: number;
  decayDistribution: {
    low: number;
    medium: number;
    high: number;
  };
  consolidationRate: number;
  activationRate: number;
}

// ==================== WEBSOCKET MESSAGES ====================

interface DecayUpdateMessage {
  type: 'decay_update' | 'consolidation_event' | 'activation_event';
  pathwayId: string;
  timestamp: string;
  data: {
    strength?: number;
    decayApplied?: number;
    decayType?: number;
    eventType?: string;
    metadata?: Record<string, any>;
  };
}
```

### 14.2 Database Schema Reference

```sql
-- pathway_events table (existing, from 01-schema.sql)
CREATE TABLE pathway_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    entity_type VARCHAR(50) NOT NULL,  -- 'relationship', 'document'
    entity_id UUID NOT NULL,
    event_type VARCHAR(50) NOT NULL,   -- 'access', 'decay', 'strengthen', 'create', 'consolidate'
    old_strength DECIMAL(5,4),
    new_strength DECIMAL(5,4),
    triggered_by VARCHAR(100),          -- 'user_query', 'auto_decay', 'consolidation', etc.
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW(),

    CONSTRAINT valid_old_strength CHECK (old_strength IS NULL OR (old_strength >= 0 AND old_strength <= 1)),
    CONSTRAINT valid_new_strength CHECK (new_strength IS NULL OR (new_strength >= 0 AND new_strength <= 1))
);

-- Indexes for efficient querying
CREATE INDEX idx_pathway_events_entity_time
ON pathway_events (entity_id, created_at DESC)
WHERE entity_type = 'relationship';

CREATE INDEX idx_pathway_events_triggered_by
ON pathway_events (triggered_by)
WHERE event_type = 'decay';

CREATE INDEX idx_pathway_events_time_range
ON pathway_events (created_at)
WHERE entity_type = 'relationship';

-- relationships table (existing, from 01-schema.sql)
CREATE TABLE relationships (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    source_concept_id UUID NOT NULL REFERENCES concepts(id) ON DELETE CASCADE,
    target_concept_id UUID NOT NULL REFERENCES concepts(id) ON DELETE CASCADE,
    relationship_type VARCHAR(100) NOT NULL,
    strength DECIMAL(5,4) DEFAULT 0.5000,
    confidence DECIMAL(5,4) DEFAULT 0.5000,
    decay_rate DECIMAL(6,5) DEFAULT 0.01000,
    last_activated_at TIMESTAMPTZ DEFAULT NOW(),
    activation_count INTEGER DEFAULT 0,
    -- ... (other columns)
);
```

### 14.3 Redis Key Patterns

```
decay:pathway:{pathway_id}:history:{time_range}
decay:pathway:{pathway_id}:prediction:{model}:{days}
decay:pathway:{pathway_id}:events:{event_types}
decay:pathway:{pathway_id}:types:{time_range}
decay:statistics:global
```

---

## 15. Revision History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2025-10-01 | System Architect | Initial architecture specification |

---

## 16. Sign-off

**Approved By**:
- [ ] System Architect
- [ ] Multi-Agent Coordinator
- [ ] Performance Monitor
- [ ] Quality Validator
- [ ] Product Owner (User)

**Status**: ✅ **ARCHITECTURE COMPLETE - READY FOR IMPLEMENTATION**

---

**END OF DOCUMENT**
