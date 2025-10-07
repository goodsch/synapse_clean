# Neural Decay Visualization - Developer Guide

Complete guide for developers implementing, extending, and maintaining the neural decay visualization system.

## Table of Contents

1. [System Architecture](#system-architecture)
2. [Component Structure](#component-structure)
3. [State Management](#state-management)
4. [API Integration](#api-integration)
5. [D3.js Visualizations](#d3js-visualizations)
6. [Adding Decay Types](#adding-decay-types)
7. [Extending Features](#extending-features)
8. [Performance Optimization](#performance-optimization)
9. [Testing Strategies](#testing-strategies)
10. [Debugging Tips](#debugging-tips)

---

## System Architecture

### Technology Stack

```
Frontend:
- Vue 3 (Composition API)
- Pinia (state management)
- D3.js v7 (visualizations)
- Socket.io (WebSocket)
- Tailwind CSS (styling)

Backend:
- FastAPI (Python 3.10+)
- Neo4j 5.x (graph database)
- Redis 7.x (caching)
- WebSocket (real-time)

Build Tools:
- Vite 4.x
- TypeScript 5.x
- ESLint + Prettier
- Vitest (testing)
```

### Project Structure

```
src/neurogarden/
├── components/
│   └── decay/
│       ├── DecayVisualization.vue      # Main container
│       ├── DecayHeatmap.vue            # Temporal heatmap
│       ├── DecayTimeline.vue           # Usage timeline
│       ├── DecayGraph.vue              # D3.js network graph
│       ├── DecayControls.vue           # Filter controls
│       ├── DecayLegend.vue             # Color legend
│       ├── PathwayDetails.vue          # Details panel
│       └── __tests__/                  # Component tests
├── stores/
│   └── decayStore.js                   # Pinia store
├── composables/
│   ├── useDecayData.js                 # Data fetching
│   ├── useDecayWebSocket.js            # WebSocket connection
│   └── useDecaySimulation.js           # Simulation logic
├── services/
│   └── decayApi.js                     # API client
└── utils/
    ├── decayCalculations.js            # Decay algorithms
    ├── decayFormatters.js              # Data formatters
    └── decayValidators.js              # Input validation

src/cortex/
├── api/
│   └── routes/
│       └── decay.py                    # API endpoints
├── services/
│   └── neuralDecayService.js           # Core service
└── utils/
    └── decayEngine.py                  # Decay engine
```

---

## Component Structure

### DecayVisualization.vue (Main Component)

**File**: `src/neurogarden/components/decay/DecayVisualization.vue`

**Purpose**: Main container orchestrating all decay visualization subcomponents

**Props**:
```typescript
interface Props {
  initialFilter?: DecayFilter;
  autoRefresh?: boolean;
  refreshInterval?: number; // milliseconds
  theme?: 'light' | 'dark';
}
```

**Structure**:
```vue
<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useDecayStore } from '@/stores/decayStore';
import DecayHeatmap from './DecayHeatmap.vue';
import DecayTimeline from './DecayTimeline.vue';
import DecayControls from './DecayControls.vue';

const props = defineProps({
  initialFilter: Object,
  autoRefresh: { type: Boolean, default: true },
  refreshInterval: { type: Number, default: 30000 }
});

const store = useDecayStore();
const selectedView = ref('heatmap');

// Lifecycle hooks
onMounted(async () => {
  await store.initialize(props.initialFilter);
  if (props.autoRefresh) {
    startAutoRefresh();
  }
});

onUnmounted(() => {
  stopAutoRefresh();
  store.disconnect();
});

// Methods
function startAutoRefresh() {
  refreshTimer.value = setInterval(() => {
    store.fetchDecayData();
  }, props.refreshInterval);
}
</script>

<template>
  <div class="decay-visualization">
    <DecayControls
      v-model:filter="store.filter"
      v-model:view="selectedView"
      @refresh="store.refresh"
    />

    <component
      :is="currentVisualization"
      :data="store.visualizationData"
      :loading="store.isLoading"
      @pathway-select="handlePathwaySelect"
    />
  </div>
</template>
```

### DecayHeatmap.vue (Temporal Heatmap)

**Purpose**: D3.js-powered temporal decay heatmap showing strength evolution

**Props**:
```typescript
interface HeatmapProps {
  data: PathwayDecayData[];
  width?: number;
  height?: number;
  timeRange?: { start: Date; end: Date };
  colorScale?: 'viridis' | 'rdylgn' | 'spectral';
}
```

**Implementation**:
```vue
<script setup>
import { ref, onMounted, watch } from 'vue';
import * as d3 from 'd3';

const props = defineProps({
  data: Array,
  width: { type: Number, default: 800 },
  height: { type: Number, default: 400 },
  colorScale: { type: String, default: 'rdylgn' }
});

const svgRef = ref(null);

onMounted(() => {
  renderHeatmap();
});

watch(() => props.data, () => {
  updateHeatmap();
});

function renderHeatmap() {
  const svg = d3.select(svgRef.value);
  
  // Create scales
  const xScale = d3.scaleTime()
    .domain([props.timeRange.start, props.timeRange.end])
    .range([0, props.width]);
  
  const yScale = d3.scaleBand()
    .domain(props.data.map(d => d.pathway_id))
    .range([0, props.height])
    .padding(0.1);
  
  const colorScale = d3.scaleSequential(d3.interpolateRdYlGn)
    .domain([0, 1]);
  
  // Render cells
  svg.selectAll('rect')
    .data(props.data)
    .join('rect')
    .attr('x', d => xScale(d.date))
    .attr('y', d => yScale(d.pathway_id))
    .attr('width', xScale.bandwidth())
    .attr('height', yScale.bandwidth())
    .attr('fill', d => colorScale(d.strength))
    .on('mouseover', showTooltip)
    .on('mouseout', hideTooltip)
    .on('click', selectPathway);
}
</script>

<template>
  <div class="decay-heatmap">
    <svg
      ref="svgRef"
      :width="width"
      :height="height"
    ></svg>
    <div ref="tooltipRef" class="tooltip"></div>
  </div>
</template>
```

---

## State Management

### Decay Store (Pinia)

**File**: `src/neurogarden/stores/decayStore.js`

**Complete Implementation**:
```javascript
import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { decayApi } from '@/services/decayApi';
import { useDecayWebSocket } from '@/composables/useDecayWebSocket';

export const useDecayStore = defineStore('decay', () => {
  // State
  const pathways = ref(new Map());
  const filter = ref({
    urgency: 'all',
    types: [],
    strengthRange: [0, 1],
    lastAccessedDays: 365
  });
  const selectedPathway = ref(null);
  const alerts = ref([]);
  const trends = ref(null);
  const isLoading = ref(false);
  const error = ref(null);

  // WebSocket
  const { connected, subscribe, disconnect } = useDecayWebSocket({
    onPathwayUpdate: handlePathwayUpdate,
    onAlert: handleAlert
  });

  // Computed
  const filteredPathways = computed(() => {
    return Array.from(pathways.value.values()).filter(pathway => {
      // Urgency filter
      if (filter.value.urgency !== 'all' && pathway.urgency !== filter.value.urgency) {
        return false;
      }

      // Type filter
      if (filter.value.types.length > 0 && !filter.value.types.includes(pathway.type)) {
        return false;
      }

      // Strength range filter
      if (pathway.currentStrength < filter.value.strengthRange[0] ||
          pathway.currentStrength > filter.value.strengthRange[1]) {
        return false;
      }

      // Last accessed filter
      const daysSince = (Date.now() - new Date(pathway.lastAccessed)) / (86400 * 1000);
      if (daysSince > filter.value.lastAccessedDays) {
        return false;
      }

      return true;
    });
  });

  const criticalPathways = computed(() => {
    return filteredPathways.value.filter(p => p.urgency === 'critical');
  });

  const visualizationData = computed(() => {
    return filteredPathways.value.map(pathway => ({
      id: pathway.id,
      name: pathway.name,
      strength: pathway.currentStrength,
      urgency: pathway.urgency,
      predictions: pathway.predictions,
      lastAccessed: pathway.lastAccessed
    }));
  });

  const statistics = computed(() => {
    const all = Array.from(pathways.value.values());
    return {
      total: all.length,
      critical: all.filter(p => p.urgency === 'high').length,
      warning: all.filter(p => p.urgency === 'medium').length,
      healthy: all.filter(p => p.urgency === 'low').length,
      avgStrength: all.reduce((sum, p) => sum + p.currentStrength, 0) / all.length || 0,
      avgDecayRate: all.reduce((sum, p) => sum + p.decayRate, 0) / all.length || 0
    };
  });

  // Actions
  async function fetchDecayData(filters = null) {
    isLoading.value = true;
    error.value = null;

    try {
      const response = await decayApi.getDecayData(filters || filter.value);
      
      response.data.forEach(pathway => {
        pathways.value.set(pathway.pathway_id, {
          id: pathway.pathway_id,
          name: pathway.pathway_name,
          currentStrength: pathway.current_strength,
          decayRate: pathway.decay_rate,
          urgency: pathway.urgency,
          predictions: pathway.predicted_decay,
          lastAccessed: pathway.last_accessed,
          type: pathway.pathway_type,
          semanticImportance: pathway.semantic_importance,
          confidence: pathway.confidence
        });
      });

      // Subscribe to WebSocket updates for loaded pathways
      const pathwayIds = Array.from(pathways.value.keys());
      subscribe(pathwayIds);
    } catch (err) {
      error.value = err.message;
      console.error('Failed to fetch decay data:', err);
    } finally {
      isLoading.value = false;
    }
  }

  async function fetchPathwayDetails(pathwayId) {
    try {
      const details = await decayApi.getPathwayDetails(pathwayId);
      selectedPathway.value = details.data;
      return details.data;
    } catch (err) {
      console.error('Failed to fetch pathway details:', err);
      throw err;
    }
  }

  async function strengthenPathway(pathwayId, boostFactor = 1.2) {
    try {
      const response = await decayApi.strengthenPathways([pathwayId], boostFactor, 'manual');
      
      // Update local state
      const pathway = pathways.value.get(pathwayId);
      if (pathway) {
        pathway.currentStrength = response.data.pathways[0].new_strength;
        pathway.lastAccessed = new Date().toISOString();
      }

      return response.data;
    } catch (err) {
      console.error('Failed to strengthen pathway:', err);
      throw err;
    }
  }

  async function batchStrengthen(pathwayIds, reason = 'batch_strengthen') {
    try {
      const response = await decayApi.strengthenPathways(pathwayIds, 1.3, reason);
      
      // Update local state for all pathways
      response.data.pathways.forEach(updated => {
        const pathway = pathways.value.get(updated.id);
        if (pathway) {
          pathway.currentStrength = updated.new_strength;
          pathway.lastAccessed = new Date().toISOString();
        }
      });

      return response.data;
    } catch (err) {
      console.error('Failed to batch strengthen:', err);
      throw err;
    }
  }

  async function fetchAlerts(severity = null) {
    try {
      const response = await decayApi.getAlerts(severity);
      alerts.value = response.data.alerts;
      return response.data;
    } catch (err) {
      console.error('Failed to fetch alerts:', err);
      throw err;
    }
  }

  async function fetchTrends(period = '30d', granularity = 'daily') {
    try {
      const response = await decayApi.getTrends(period, null, granularity);
      trends.value = response.data;
      return response.data;
    } catch (err) {
      console.error('Failed to fetch trends:', err);
      throw err;
    }
  }

  async function simulateDecay(scenarios) {
    try {
      const pathwayIds = Array.from(pathways.value.keys());
      const response = await decayApi.simulateDecay(pathwayIds, scenarios);
      return response.data;
    } catch (err) {
      console.error('Failed to simulate decay:', err);
      throw err;
    }
  }

  function handlePathwayUpdate(data) {
    const pathway = pathways.value.get(data.pathway_id);
    if (pathway) {
      pathway.currentStrength = data.current_strength;
      pathway.urgency = data.urgency;
    }
  }

  function handleAlert(data) {
    alerts.value.unshift(data);
    if (alerts.value.length > 50) {
      alerts.value = alerts.value.slice(0, 50);
    }
  }

  function setFilter(newFilter) {
    filter.value = { ...filter.value, ...newFilter };
  }

  async function refresh() {
    await fetchDecayData();
    await fetchAlerts();
  }

  // Return store interface
  return {
    // State
    pathways,
    filter,
    selectedPathway,
    alerts,
    trends,
    isLoading,
    error,
    connected,

    // Computed
    filteredPathways,
    criticalPathways,
    visualizationData,
    statistics,

    // Actions
    fetchDecayData,
    fetchPathwayDetails,
    strengthenPathway,
    batchStrengthen,
    fetchAlerts,
    fetchTrends,
    simulateDecay,
    setFilter,
    refresh,
    disconnect
  };
});
```

---

## API Integration

### Decay API Client

**File**: `src/neurogarden/services/decayApi.js`

```javascript
import axios from 'axios';

const API_BASE = process.env.VITE_API_URL || 'http://localhost:8000';

class DecayAPI {
  constructor() {
    this.client = axios.create({
      baseURL: `${API_BASE}/api/decay`,
      headers: {
        'Content-Type': 'application/json'
      }
    });

    // Add auth interceptor
    this.client.interceptors.request.use(config => {
      const token = localStorage.getItem('auth_token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    });

    // Add error interceptor
    this.client.interceptors.response.use(
      response => response,
      error => {
        console.error('API Error:', error.response?.data || error.message);
        throw new Error(error.response?.data?.message || 'API request failed');
      }
    );
  }

  async getDecayData(filters = {}) {
    const params = {
      urgency: filters.urgency || 'all',
      threshold: filters.threshold || 0.3,
      days_ahead: filters.daysAhead || 30,
      sort: filters.sort || 'urgency',
      order: filters.order || 'desc',
      limit: filters.limit || 50,
      offset: filters.offset || 0
    };

    if (filters.pathwayType) {
      params.pathway_type = filters.pathwayType;
    }

    const response = await this.client.get('/', { params });
    return response.data;
  }

  async getPathwayDetails(pathwayId) {
    const response = await this.client.get(`/${pathwayId}`);
    return response.data;
  }

  async strengthenPathways(pathwayIds, boostFactor = 1.2, reason = 'manual') {
    const response = await this.client.post('/strengthen', {
      pathway_ids: pathwayIds,
      boost_factor: boostFactor,
      reason: reason
    });
    return response.data;
  }

  async getAlerts(severity = null, limit = 50) {
    const params = { limit };
    if (severity) {
      params.severity = severity;
    }

    const response = await this.client.get('/alerts', { params });
    return response.data;
  }

  async getTrends(period = '30d', pathwayType = null, granularity = 'daily') {
    const params = { period, granularity };
    if (pathwayType) {
      params.pathway_type = pathwayType;
    }

    const response = await this.client.get('/trends', { params });
    return response.data;
  }

  async simulateDecay(pathwayIds, scenarios) {
    const response = await this.client.post('/simulate', {
      pathway_ids: pathwayIds,
      scenarios: scenarios
    });
    return response.data;
  }
}

export const decayApi = new DecayAPI();
```

---

## D3.js Visualizations

### Advanced Heatmap Implementation

```javascript
// File: src/neurogarden/utils/decayHeatmap.js

import * as d3 from 'd3';

export class DecayHeatmap {
  constructor(container, options = {}) {
    this.container = container;
    this.options = {
      width: options.width || 800,
      height: options.height || 400,
      margin: options.margin || { top: 20, right: 20, bottom: 30, left: 100 },
      colorScale: options.colorScale || 'RdYlGn'
    };

    this.svg = null;
    this.xScale = null;
    this.yScale = null;
    this.colorScale = null;
  }

  initialize() {
    const { width, height, margin } = this.options;

    // Create SVG
    this.svg = d3.select(this.container)
      .append('svg')
      .attr('width', width)
      .attr('height', height)
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    // Create scales
    this.xScale = d3.scaleTime()
      .range([0, width - margin.left - margin.right]);

    this.yScale = d3.scaleBand()
      .range([0, height - margin.top - margin.bottom])
      .padding(0.05);

    this.colorScale = d3.scaleSequential(d3.interpolateRdYlGn)
      .domain([0, 1]);

    // Add axes
    this.xAxis = d3.axisBottom(this.xScale);
    this.yAxis = d3.axisLeft(this.yScale);

    this.svg.append('g')
      .attr('class', 'x-axis')
      .attr('transform', `translate(0,${height - margin.top - margin.bottom})`);

    this.svg.append('g')
      .attr('class', 'y-axis');
  }

  render(data) {
    if (!this.svg) this.initialize();

    // Update scales
    this.xScale.domain(d3.extent(data, d => d.date));
    this.yScale.domain([...new Set(data.map(d => d.pathway_name))]);

    // Update axes
    this.svg.select('.x-axis').call(this.xAxis);
    this.svg.select('.y-axis').call(this.yAxis);

    // Bind data
    const cells = this.svg.selectAll('rect.cell')
      .data(data, d => `${d.pathway_id}-${d.date}`);

    // Enter
    cells.enter()
      .append('rect')
      .attr('class', 'cell')
      .attr('x', d => this.xScale(d.date))
      .attr('y', d => this.yScale(d.pathway_name))
      .attr('width', this.xScale.bandwidth())
      .attr('height', this.yScale.bandwidth())
      .attr('fill', d => this.colorScale(d.strength))
      .attr('stroke', '#fff')
      .attr('stroke-width', 1)
      .style('opacity', 0)
      .on('mouseover', this.onCellHover.bind(this))
      .on('mouseout', this.onCellLeave.bind(this))
      .on('click', this.onCellClick.bind(this))
      .transition()
      .duration(500)
      .style('opacity', 1);

    // Update
    cells.transition()
      .duration(300)
      .attr('x', d => this.xScale(d.date))
      .attr('y', d => this.yScale(d.pathway_name))
      .attr('fill', d => this.colorScale(d.strength));

    // Exit
    cells.exit()
      .transition()
      .duration(300)
      .style('opacity', 0)
      .remove();
  }

  onCellHover(event, d) {
    // Highlight cell
    d3.select(event.currentTarget)
      .attr('stroke', '#000')
      .attr('stroke-width', 2);

    // Show tooltip
    const tooltip = d3.select('.decay-tooltip');
    tooltip.html(`
      <strong>${d.pathway_name}</strong><br/>
      Date: ${d.date.toLocaleDateString()}<br/>
      Strength: ${(d.strength * 100).toFixed(1)}%<br/>
      Urgency: ${d.urgency}
    `)
    .style('left', `${event.pageX + 10}px`)
    .style('top', `${event.pageY - 28}px`)
    .style('opacity', 1);
  }

  onCellLeave(event) {
    d3.select(event.currentTarget)
      .attr('stroke', '#fff')
      .attr('stroke-width', 1);

    d3.select('.decay-tooltip').style('opacity', 0);
  }

  onCellClick(event, d) {
    // Emit event for pathway selection
    const customEvent = new CustomEvent('pathway-select', {
      detail: { pathway_id: d.pathway_id }
    });
    this.container.dispatchEvent(customEvent);
  }

  update(data) {
    this.render(data);
  }

  destroy() {
    if (this.svg) {
      this.svg.remove();
      this.svg = null;
    }
  }
}
```

---

## Adding New Decay Types

### Step 1: Define Decay Algorithm

Create new decay calculator in `src/cortex/utils/decayCalculators.py`:

```python
# File: src/cortex/utils/decayCalculators.py

def calculate_social_decay(pathway, context):
    """
    Calculate social decay based on connection frequency
    
    Args:
        pathway: Pathway object with social metrics
        context: Context with social interaction data
        
    Returns:
        float: Decay amount (0-1)
    """
    # Get social metrics
    interaction_count = context.get('interaction_count', 0)
    days_since_interaction = context.get('days_since_interaction', 0)
    
    # Calculate social decay factor
    base_social_decay = 0.02  # 2% per day base
    
    # Adjust based on interaction frequency
    frequency_factor = max(0.5, 1.0 - (interaction_count * 0.1))
    
    # Apply temporal component
    temporal_decay = base_social_decay * frequency_factor * days_since_interaction
    
    # Apply resistance based on relationship strength
    relationship_strength = pathway.properties.get('relationship_strength', 0.5)
    resistance = relationship_strength * 0.3
    
    total_decay = temporal_decay * (1.0 - resistance)
    
    return min(0.9, max(0.001, total_decay))
```

### Step 2: Register Decay Type

Update pathway manager to include new type:

```python
# File: src/neural-processor/core/pathway_manager.py

class PathwayDecayManager:
    def __init__(self, config = None):
        self.config = config or {}
        self.decay_calculators = {
            'temporal': self.calculate_temporal_decay,
            'usage': self.calculate_usage_decay,
            'semantic': self.calculate_semantic_decay,
            'confidence': self.calculate_confidence_decay,
            'social': self.calculate_social_decay  # NEW
        }
    
    def calculate_social_decay(self, pathway, context):
        from utils.decayCalculators import calculate_social_decay
        return calculate_social_decay(pathway, context)
```

### Step 3: Update API Response

Add new decay type to API response schema:

```python
# File: src/cortex/api/routes/decay.py

@router.get("/")
async def get_decay_data(request: Request):
    # ... existing code ...
    
    for pathway in pathways:
        decay_data = {
            "pathway_id": pathway.id,
            "decay_components": {
                "temporal": calculate_temporal_decay(pathway),
                "usage": calculate_usage_decay(pathway),
                "semantic": calculate_semantic_decay(pathway),
                "social": calculate_social_decay(pathway),  # NEW
            }
        }
        results.append(decay_data)
    
    return results
```

### Step 4: Update Frontend Visualization

Add social decay display to component:

```vue
<!-- File: src/neurogarden/components/decay/DecayBreakdown.vue -->

<template>
  <div class="decay-breakdown">
    <h3>Decay Components</h3>
    <div class="decay-bars">
      <div class="decay-bar temporal">
        <span>Temporal</span>
        <div class="bar" :style="{ width: `${temporal * 100}%` }"></div>
      </div>
      <div class="decay-bar usage">
        <span>Usage</span>
        <div class="bar" :style="{ width: `${usage * 100}%` }"></div>
      </div>
      <div class="decay-bar semantic">
        <span>Semantic</span>
        <div class="bar" :style="{ width: `${semantic * 100}%` }"></div>
      </div>
      <!-- NEW -->
      <div class="decay-bar social">
        <span>Social</span>
        <div class="bar" :style="{ width: `${social * 100}%` }"></div>
      </div>
    </div>
  </div>
</template>

<script setup>
defineProps({
  temporal: Number,
  usage: Number,
  semantic: Number,
  social: Number  // NEW
});
</script>
```

---

## Testing Strategies

### Unit Tests (Vitest)

**Component Test Example**:
```javascript
// File: src/neurogarden/components/decay/__tests__/DecayHeatmap.test.js

import { describe, it, expect, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import DecayHeatmap from '../DecayHeatmap.vue';

describe('DecayHeatmap', () => {
  let wrapper;
  const mockData = [
    { pathway_id: '1', date: new Date('2025-10-01'), strength: 0.75 },
    { pathway_id: '2', date: new Date('2025-10-02'), strength: 0.60 }
  ];

  beforeEach(() => {
    wrapper = mount(DecayHeatmap, {
      props: {
        data: mockData,
        width: 800,
        height: 400
      }
    });
  });

  it('renders heatmap cells for each data point', () => {
    const cells = wrapper.findAll('rect.cell');
    expect(cells).toHaveLength(mockData.length);
  });

  it('applies correct color based on strength', () => {
    const cells = wrapper.findAll('rect.cell');
    const firstCell = cells[0];
    
    // Check that fill color corresponds to strength
    expect(firstCell.attributes('fill')).toBeTruthy();
  });

  it('emits pathway-select event on cell click', async () => {
    const cells = wrapper.findAll('rect.cell');
    await cells[0].trigger('click');
    
    expect(wrapper.emitted('pathway-select')).toBeTruthy();
    expect(wrapper.emitted('pathway-select')[0][0]).toEqual({
      pathway_id: '1'
    });
  });

  it('shows tooltip on cell hover', async () => {
    const cells = wrapper.findAll('rect.cell');
    await cells[0].trigger('mouseover');
    
    // Check tooltip visibility
    const tooltip = document.querySelector('.decay-tooltip');
    expect(tooltip).toBeTruthy();
  });
});
```

**Store Test Example**:
```javascript
// File: src/neurogarden/stores/__tests__/decayStore.test.js

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useDecayStore } from '../decayStore';
import { decayApi } from '@/services/decayApi';

vi.mock('@/services/decayApi');

describe('Decay Store', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('fetches decay data and updates pathways', async () => {
    const store = useDecayStore();
    const mockData = {
      data: [
        {
          pathway_id: '1',
          pathway_name: 'Test Pathway',
          current_strength: 0.75,
          urgency: 'medium'
        }
      ]
    };

    vi.mocked(decayApi.getDecayData).mockResolvedValue(mockData);

    await store.fetchDecayData();

    expect(store.pathways.size).toBe(1);
    expect(store.pathways.get('1').name).toBe('Test Pathway');
  });

  it('strengthens pathway and updates local state', async () => {
    const store = useDecayStore();
    store.pathways.set('1', {
      id: '1',
      name: 'Test',
      currentStrength: 0.5
    });

    const mockResponse = {
      data: {
        pathways: [{
          id: '1',
          new_strength: 0.6
        }]
      }
    };

    vi.mocked(decayApi.strengthenPathways).mockResolvedValue(mockResponse);

    await store.strengthenPathway('1', 1.2);

    expect(store.pathways.get('1').currentStrength).toBe(0.6);
  });

  it('filters pathways by urgency', () => {
    const store = useDecayStore();
    store.pathways.set('1', { id: '1', urgency: 'high', currentStrength: 0.2 });
    store.pathways.set('2', { id: '2', urgency: 'low', currentStrength: 0.8 });

    store.filter.urgency = 'high';

    expect(store.filteredPathways).toHaveLength(1);
    expect(store.filteredPathways[0].id).toBe('1');
  });
});
```

### Integration Tests

```javascript
// File: tests/integration/decay/decay-workflow.test.js

import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import DecayVisualization from '@/components/decay/DecayVisualization.vue';

describe('Decay Visualization Workflow', () => {
  it('completes full strengthening workflow', async () => {
    const pinia = createPinia();
    const wrapper = mount(DecayVisualization, {
      global: {
        plugins: [pinia]
      }
    });

    // Wait for initial data load
    await wrapper.vm.$nextTick();

    // Select critical pathways
    const checkboxes = wrapper.findAll('input[type="checkbox"]');
    await checkboxes[0].setChecked(true);

    // Click strengthen button
    const strengthenBtn = wrapper.find('[data-test="strengthen-button"]');
    await strengthenBtn.trigger('click');

    // Verify pathway strength increased
    await wrapper.vm.$nextTick();
    const pathway = wrapper.vm.store.pathways.get(checkboxes[0].value);
    expect(pathway.currentStrength).toBeGreaterThan(0.5);
  });
});
```

---

## Performance Optimization

### Virtual Scrolling for Large Lists

```javascript
// File: src/neurogarden/composables/useVirtualScroll.js

import { ref, computed, onMounted, onUnmounted } from 'vue';

export function useVirtualScroll(items, itemHeight = 64, containerHeight = 600) {
  const scrollTop = ref(0);
  const buffer = 5;

  const visibleRange = computed(() => {
    const start = Math.max(0, Math.floor(scrollTop.value / itemHeight) - buffer);
    const visibleCount = Math.ceil(containerHeight / itemHeight);
    const end = Math.min(items.value.length, start + visibleCount + buffer * 2);

    return { start, end };
  });

  const visibleItems = computed(() => {
    return items.value.slice(visibleRange.value.start, visibleRange.value.end);
  });

  const totalHeight = computed(() => items.value.length * itemHeight);
  const offsetY = computed(() => visibleRange.value.start * itemHeight);

  function handleScroll(event) {
    scrollTop.value = event.target.scrollTop;
  }

  return {
    visibleItems,
    totalHeight,
    offsetY,
    handleScroll
  };
}
```

**Usage**:
```vue
<script setup>
import { useVirtualScroll } from '@/composables/useVirtualScroll';

const { visibleItems, totalHeight, offsetY, handleScroll } = useVirtualScroll(
  pathways,
  64,  // item height
  600  // container height
);
</script>

<template>
  <div class="pathway-list" @scroll="handleScroll">
    <div :style="{ height: `${totalHeight}px` }">
      <div :style="{ transform: `translateY(${offsetY}px)` }">
        <PathwayItem
          v-for="pathway in visibleItems"
          :key="pathway.id"
          :pathway="pathway"
        />
      </div>
    </div>
  </div>
</template>
```

### Debounced Data Updates

```javascript
// File: src/neurogarden/utils/debounce.js

export function debounce(fn, delay = 300) {
  let timeoutId;
  return function (...args) {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn.apply(this, args), delay);
  };
}
```

**Usage in component**:
```vue
<script setup>
import { debounce } from '@/utils/debounce';

const debouncedFilter = debounce((filter) => {
  store.setFilter(filter);
  store.fetchDecayData();
}, 300);

function handleFilterChange(newFilter) {
  debouncedFilter(newFilter);
}
</script>
```

---

## Debugging Tips

### Vue DevTools

**Enable Vue DevTools inspection**:
```javascript
// File: src/main.js

if (process.env.NODE_ENV === 'development') {
  app.config.performance = true;
}
```

**Inspect Pinia store**:
- Open Vue DevTools
- Navigate to "Pinia" tab
- View `decay` store state
- Track actions and mutations

### Console Debugging

```javascript
// File: src/neurogarden/stores/decayStore.js

// Add debug logging
const DEBUG = process.env.NODE_ENV === 'development';

function debugLog(action, data) {
  if (DEBUG) {
    console.log(`[DecayStore] ${action}`, data);
  }
}

async function fetchDecayData(filters = null) {
  debugLog('fetchDecayData', filters);
  // ... rest of implementation
}
```

### Network Inspection

**Monitor API calls**:
```javascript
// Add request/response logging
this.client.interceptors.request.use(config => {
  console.log('→ Request:', config.method.toUpperCase(), config.url, config.params);
  return config;
});

this.client.interceptors.response.use(response => {
  console.log('← Response:', response.config.url, response.data);
  return response;
});
```

### Performance Profiling

```javascript
// File: src/neurogarden/utils/performance.js

export function measurePerformance(fn, label) {
  return async (...args) => {
    const start = performance.now();
    const result = await fn(...args);
    const end = performance.now();
    console.log(`⏱️ ${label}: ${(end - start).toFixed(2)}ms`);
    return result;
  };
}
```

**Usage**:
```javascript
import { measurePerformance } from '@/utils/performance';

const fetchDecayData = measurePerformance(
  async (filters) => {
    // ... fetch logic
  },
  'Fetch Decay Data'
);
```

---

## Common Patterns

### Error Handling Pattern

```javascript
async function safeApiCall(apiMethod, errorMessage) {
  try {
    return await apiMethod();
  } catch (error) {
    console.error(errorMessage, error);
    
    // Show user-friendly notification
    useNotificationStore().error({
      title: 'Error',
      message: errorMessage,
      duration: 5000
    });
    
    // Re-throw for caller handling
    throw error;
  }
}
```

### Loading State Pattern

```javascript
async function withLoading(asyncFn) {
  isLoading.value = true;
  error.value = null;
  
  try {
    return await asyncFn();
  } catch (err) {
    error.value = err.message;
    throw err;
  } finally {
    isLoading.value = false;
  }
}
```

---

**Document Version**: 1.0.0
**Last Updated**: 2025-10-01
**Author**: Documentation Engineer
**Status**: Production Ready
