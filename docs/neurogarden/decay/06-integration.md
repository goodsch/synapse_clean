# Neural Decay Visualization - Integration Guide

Complete guide for integrating the neural decay visualization system into existing applications.

## Table of Contents

1. [Integration Overview](#integration-overview)
2. [Standalone Integration](#standalone-integration)
3. [ReaderView Integration](#readerview-integration)
4. [PathwayVisualization Integration](#pathwayvisualization-integration)
5. [Custom Component Integration](#custom-component-integration)
6. [API-only Integration](#api-only-integration)
7. [WebSocket Integration](#websocket-integration)
8. [Third-party Integrations](#third-party-integrations)
9. [Migration Guide](#migration-guide)
10. [Best Practices](#best-practices)

---

## Integration Overview

### Architecture Patterns

The decay visualization system supports three primary integration patterns:

1. **Full Component Integration** - Embed complete visualization UI
2. **Partial Component Integration** - Use specific subcomponents
3. **API-only Integration** - Headless decay management

### Prerequisites

**Dependencies**:
```json
{
  "vue": "^3.3.0",
  "pinia": "^2.1.0",
  "d3": "^7.8.0",
  "socket.io-client": "^4.5.0",
  "axios": "^1.4.0"
}
```

**Backend Requirements**:
- FastAPI >=  0.100.0
- Neo4j >= 5.0
- Redis >= 7.0
- Python >= 3.10

---

## Standalone Integration

### Step 1: Install Dependencies

```bash
# Frontend dependencies
npm install vue@^3.3.0 pinia@^2.1.0 d3@^7.8.0 socket.io-client@^4.5.0

# Backend dependencies
pip install fastapi[all]>=0.100.0 neo4j>=5.0 redis>=7.0
```

### Step 2: Configure Router

```typescript
// File: src/router/index.ts

import { createRouter, createWebHistory } from 'vue-router';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/decay',
      name: 'decay',
      component: () => import('@/views/DecayView.vue'),
      meta: {
        title: 'Decay Monitor',
        requiresAuth: true  // If authentication enabled
      }
    }
  ]
});

export default router;
```

### Step 3: Create Decay View

```vue
<!-- File: src/views/DecayView.vue -->

<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import { useDecayStore } from '@/stores/decayStore';
import DecayVisualization from '@/components/decay/DecayVisualization.vue';

const store = useDecayStore();
const isLoading = ref(true);
const error = ref(null);

onMounted(async () => {
  try {
    await store.fetchDecayData();
    await store.connectWebSocket();
  } catch (err) {
    error.value = err.message;
  } finally {
    isLoading.value = false;
  }
});

onUnmounted(() => {
  store.disconnectWebSocket();
});
</script>

<template>
  <div class="decay-view">
    <div v-if="isLoading" class="loading">
      Loading decay data...
    </div>

    <div v-else-if="error" class="error">
      Error: {{ error }}
    </div>

    <DecayVisualization
      v-else
      :auto-refresh="true"
      :refresh-interval="30000"
      @pathway-select="handlePathwaySelect"
    />
  </div>
</template>

<style scoped>
.decay-view {
  width: 100%;
  height: 100vh;
  padding: 20px;
}

.loading,
.error {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  font-size: 18px;
}

.error {
  color: #dc2626;
}
</style>
```

### Step 4: Initialize Store

```typescript
// File: src/main.ts

import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import router from './router';

const app = createApp(App);
const pinia = createPinia();

app.use(pinia);
app.use(router);
app.mount('#app');
```

### Step 5: Configure API Client

```typescript
// File: src/config/api.ts

export const API_CONFIG = {
  baseURL: process.env.VITE_API_URL || 'http://localhost:8000',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json'
  }
};

export const WEBSOCKET_CONFIG = {
  url: process.env.VITE_WS_URL || 'ws://localhost:8000/api/decay/stream',
  reconnectionAttempts: 5,
  reconnectionDelay: 3000
};
```

---

## ReaderView Integration

### Integration Pattern

Add decay visualization to document reader sidebar.

### Step 1: Update ReaderView Component

```vue
<!-- File: src/neurogarden/components/Reader/ReaderView.vue -->

<script setup>
import { ref, computed } from 'vue';
import { useRoute } from 'vue-router';
import { useDecayStore } from '@/stores/decayStore';
import PathwayDecayPanel from './PathwayDecayPanel.vue';

const route = useRoute();
const decayStore = useDecayStore();

const documentId = computed(() => route.params.id);
const relatedPathways = computed(() =>
  decayStore.getPathwaysForDocument(documentId.value)
);

const showDecayPanel = ref(true);
</script>

<template>
  <div class="reader-view">
    <!-- Document content -->
    <div class="reader-content">
      <slot name="content" />
    </div>

    <!-- Sidebar with decay info -->
    <aside class="reader-sidebar">
      <!-- Other sidebar components -->
      <slot name="sidebar-before" />

      <!-- Decay panel -->
      <PathwayDecayPanel
        v-if="showDecayPanel"
        :pathways="relatedPathways"
        :document-id="documentId"
        @strengthen="handleStrengthen"
        @close="showDecayPanel = false"
      />

      <!-- Other sidebar components -->
      <slot name="sidebar-after" />
    </aside>
  </div>
</template>

<style scoped>
.reader-view {
  display: flex;
  height: 100vh;
}

.reader-content {
  flex: 1;
  overflow-y: auto;
  padding: 40px;
}

.reader-sidebar {
  width: 400px;
  border-left: 1px solid #e5e7eb;
  overflow-y: auto;
  background: #f9fafb;
}
</style>
```

### Step 2: Create Pathway Decay Panel

```vue
<!-- File: src/neurogarden/components/Reader/PathwayDecayPanel.vue -->

<script setup>
import { computed } from 'vue';
import { useDecayStore } from '@/stores/decayStore';

const props = defineProps({
  pathways: Array,
  documentId: String
});

const emit = defineEmits(['strengthen', 'close']);

const decayStore = useDecayStore();

const criticalPathways = computed(() =>
  props.pathways.filter(p => p.urgency === 'high')
);

const warningPathways = computed(() =>
  props.pathways.filter(p => p.urgency === 'medium')
);

async function strengthenPathway(pathwayId) {
  await decayStore.strengthenPathway(pathwayId, 1.3);
  emit('strengthen', pathwayId);
}

async function strengthenAll() {
  const ids = criticalPathways.value.map(p => p.id);
  await decayStore.batchStrengthen(ids, 'reader_strengthen');
  emit('strengthen', ids);
}

function getUrgencyColor(urgency) {
  const colors = {
    high: '#dc2626',
    medium: '#ea580c',
    low: '#65a30d'
  };
  return colors[urgency] || '#6b7280';
}
</script>

<template>
  <div class="pathway-decay-panel">
    <div class="panel-header">
      <h3>Pathway Decay</h3>
      <button class="close-btn" @click="emit('close')">×</button>
    </div>

    <div v-if="criticalPathways.length > 0" class="critical-section">
      <h4>⚠️ Critical Pathways ({{ criticalPathways.length }})</h4>
      <button class="strengthen-all-btn" @click="strengthenAll">
        Strengthen All
      </button>

      <div
        v-for="pathway in criticalPathways"
        :key="pathway.id"
        class="pathway-item critical"
      >
        <div class="pathway-info">
          <div class="pathway-name">{{ pathway.name }}</div>
          <div class="pathway-strength">
            {{ (pathway.currentStrength * 100).toFixed(0) }}%
          </div>
        </div>

        <div class="pathway-prediction">
          7d: {{ (pathway.predictions.days_7 * 100).toFixed(0) }}%
        </div>

        <button
          class="strengthen-btn"
          @click="strengthenPathway(pathway.id)"
        >
          Strengthen
        </button>
      </div>
    </div>

    <div v-if="warningPathways.length > 0" class="warning-section">
      <h4>⚠️ Warning Pathways ({{ warningPathways.length }})</h4>

      <div
        v-for="pathway in warningPathways"
        :key="pathway.id"
        class="pathway-item warning"
      >
        <div class="pathway-info">
          <div class="pathway-name">{{ pathway.name }}</div>
          <div class="pathway-strength">
            {{ (pathway.currentStrength * 100).toFixed(0) }}%
          </div>
        </div>

        <button
          class="strengthen-btn"
          @click="strengthenPathway(pathway.id)"
        >
          Strengthen
        </button>
      </div>
    </div>

    <div v-if="pathways.length === 0" class="empty-state">
      <p>No pathways related to this document.</p>
    </div>
  </div>
</template>

<style scoped>
.pathway-decay-panel {
  padding: 20px;
  background: white;
  border-radius: 8px;
  margin: 16px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.panel-header h3 {
  font-size: 18px;
  font-weight: 600;
  margin: 0;
}

.close-btn {
  background: none;
  border: none;
  font-size: 24px;
  cursor: pointer;
  color: #6b7280;
}

.critical-section,
.warning-section {
  margin-bottom: 20px;
}

.critical-section h4,
.warning-section h4 {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 12px 0;
}

.strengthen-all-btn {
  width: 100%;
  padding: 8px;
  background: #dc2626;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-weight: 500;
  margin-bottom: 12px;
}

.strengthen-all-btn:hover {
  background: #b91c1c;
}

.pathway-item {
  padding: 12px;
  border-radius: 6px;
  margin-bottom: 8px;
  border: 1px solid #e5e7eb;
}

.pathway-item.critical {
  border-color: #fecaca;
  background: #fef2f2;
}

.pathway-item.warning {
  border-color: #fed7aa;
  background: #fff7ed;
}

.pathway-info {
  display: flex;
  justify-content: space-between;
  margin-bottom: 8px;
}

.pathway-name {
  font-size: 14px;
  font-weight: 500;
  flex: 1;
}

.pathway-strength {
  font-size: 14px;
  font-weight: 600;
  color: #dc2626;
}

.pathway-prediction {
  font-size: 12px;
  color: #6b7280;
  margin-bottom: 8px;
}

.strengthen-btn {
  width: 100%;
  padding: 6px;
  background: #3b82f6;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
}

.strengthen-btn:hover {
  background: #2563eb;
}

.empty-state {
  text-align: center;
  padding: 40px 20px;
  color: #9ca3af;
}
</style>
```

### Step 3: Add Store Method

```javascript
// File: src/neurogarden/stores/decayStore.js

export const useDecayStore = defineStore('decay', () => {
  // ... existing code ...

  /**
   * Get pathways related to a document
   */
  function getPathwaysForDocument(documentId) {
    return Array.from(pathways.value.values()).filter(pathway => {
      // Check if pathway is linked to document
      return pathway.documentIds?.includes(documentId);
    });
  }

  return {
    // ... existing exports ...
    getPathwaysForDocument
  };
});
```

---

## PathwayVisualization Integration

### Integration Pattern

Embed decay indicators in existing pathway visualization.

### Step 1: Enhance Pathway Node Rendering

```vue
<!-- File: src/neurogarden/components/Pathway/PathwayVisualization.vue -->

<script setup>
import { ref, computed, watch } from 'vue';
import { useDecayStore } from '@/stores/decayStore';
import * as d3 from 'd3';

const props = defineProps({
  pathways: Array,
  showDecay: { type: Boolean, default: true }
});

const decayStore = useDecayStore();
const svgRef = ref(null);

// Merge decay data with pathway data
const enhancedPathways = computed(() => {
  if (!props.showDecay) return props.pathways;

  return props.pathways.map(pathway => {
    const decayData = decayStore.pathways.get(pathway.id);
    return {
      ...pathway,
      currentStrength: decayData?.currentStrength || 1.0,
      urgency: decayData?.urgency || 'low',
      decayRate: decayData?.decayRate || 0.01
    };
  });
});

watch(enhancedPathways, (pathways) => {
  renderPathways(pathways);
}, { immediate: true });

function renderPathways(pathways) {
  const svg = d3.select(svgRef.value);

  // Node color scale based on strength
  const colorScale = d3.scaleSequential(d3.interpolateRdYlGn)
    .domain([0, 1]);

  // Render nodes with decay coloring
  const nodes = svg.selectAll('circle.pathway-node')
    .data(pathways, d => d.id);

  nodes.enter()
    .append('circle')
    .attr('class', 'pathway-node')
    .attr('r', 8)
    .merge(nodes)
    .attr('fill', d => colorScale(d.currentStrength))
    .attr('stroke', d => {
      const urgencyColors = {
        high: '#dc2626',
        medium: '#ea580c',
        low: '#65a30d'
      };
      return urgencyColors[d.urgency];
    })
    .attr('stroke-width', d => d.urgency === 'high' ? 3 : 1.5);

  nodes.exit().remove();
}
</script>

<template>
  <svg ref="svgRef" class="pathway-visualization"></svg>
</template>
```

### Step 2: Add Decay Tooltip

```vue
<!-- File: src/neurogarden/components/Pathway/DecayTooltip.vue -->

<script setup>
import { computed } from 'vue';

const props = defineProps({
  pathway: Object,
  position: Object
});

const urgencyLabel = computed(() => {
  const labels = {
    high: 'Critical',
    medium: 'Warning',
    low: 'Healthy'
  };
  return labels[props.pathway.urgency] || 'Unknown';
});

const strengthPercent = computed(() =>
  (props.pathway.currentStrength * 100).toFixed(1)
);
</script>

<template>
  <div
    v-if="pathway"
    class="decay-tooltip"
    :style="{
      left: `${position.x}px`,
      top: `${position.y}px`
    }"
  >
    <div class="tooltip-header">
      <strong>{{ pathway.name }}</strong>
    </div>

    <div class="tooltip-body">
      <div class="tooltip-row">
        <span>Strength:</span>
        <span class="value">{{ strengthPercent }}%</span>
      </div>

      <div class="tooltip-row">
        <span>Status:</span>
        <span
          class="value"
          :class="`urgency-${pathway.urgency}`"
        >
          {{ urgencyLabel }}
        </span>
      </div>

      <div class="tooltip-row">
        <span>Decay Rate:</span>
        <span class="value">{{ pathway.decayRate.toFixed(3) }}/day</span>
      </div>

      <div v-if="pathway.predictions" class="predictions">
        <div class="predictions-title">Predictions:</div>
        <div class="prediction-row">
          7d: {{ (pathway.predictions.days_7 * 100).toFixed(0) }}%
        </div>
        <div class="prediction-row">
          30d: {{ (pathway.predictions.days_30 * 100).toFixed(0) }}%
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.decay-tooltip {
  position: absolute;
  background: white;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  padding: 12px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
  z-index: 1000;
  min-width: 200px;
  pointer-events: none;
}

.tooltip-header {
  margin-bottom: 8px;
  padding-bottom: 8px;
  border-bottom: 1px solid #e5e7eb;
}

.tooltip-row {
  display: flex;
  justify-content: space-between;
  margin-bottom: 4px;
  font-size: 13px;
}

.value {
  font-weight: 600;
}

.urgency-high {
  color: #dc2626;
}

.urgency-medium {
  color: #ea580c;
}

.urgency-low {
  color: #65a30d;
}

.predictions {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid #e5e7eb;
  font-size: 12px;
}

.predictions-title {
  font-weight: 600;
  margin-bottom: 4px;
}

.prediction-row {
  color: #6b7280;
}
</style>
```

---

## Custom Component Integration

### Building Custom Decay Widgets

#### Mini Decay Indicator

```vue
<!-- File: src/components/custom/MiniDecayIndicator.vue -->

<script setup>
import { computed } from 'vue';
import { useDecayStore } from '@/stores/decayStore';

const props = defineProps({
  pathwayId: String,
  size: { type: String, default: 'medium' } // small, medium, large
});

const decayStore = useDecayStore();

const pathway = computed(() =>
  decayStore.pathways.get(props.pathwayId)
);

const strengthPercent = computed(() =>
  pathway.value ? (pathway.value.currentStrength * 100).toFixed(0) : 0
);

const sizeClasses = {
  small: 'w-8 h-8 text-xs',
  medium: 'w-12 h-12 text-sm',
  large: 'w-16 h-16 text-base'
};

const urgencyColors = {
  high: 'bg-red-100 text-red-700 border-red-300',
  medium: 'bg-orange-100 text-orange-700 border-orange-300',
  low: 'bg-green-100 text-green-700 border-green-300'
};
</script>

<template>
  <div
    v-if="pathway"
    class="mini-decay-indicator"
    :class="[
      sizeClasses[size],
      urgencyColors[pathway.urgency]
    ]"
    :title="`${pathway.name}: ${strengthPercent}%`"
  >
    {{ strengthPercent }}%
  </div>
</template>

<style scoped>
.mini-decay-indicator {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 2px solid;
  border-radius: 50%;
  font-weight: 600;
}
</style>
```

**Usage**:
```vue
<template>
  <div class="pathway-card">
    <h3>Python → Machine Learning</h3>
    <MiniDecayIndicator
      pathway-id="uuid-1234"
      size="medium"
    />
  </div>
</template>
```

---

## API-only Integration

### Headless Decay Management

For applications that need decay management without UI components.

```typescript
// File: src/services/headlessDecay.ts

import axios, { AxiosInstance } from 'axios';

export class HeadlessDecayManager {
  private client: AxiosInstance;

  constructor(baseURL: string, authToken?: string) {
    this.client = axios.create({
      baseURL: `${baseURL}/api/decay`,
      headers: authToken ? {
        'Authorization': `Bearer ${authToken}`
      } : {}
    });
  }

  /**
   * Get decay data for pathways
   */
  async getDecayData(filters = {}) {
    const response = await this.client.get('/', { params: filters });
    return response.data;
  }

  /**
   * Strengthen pathways automatically based on criteria
   */
  async autoStrengthen(criteria: {
    urgency?: string;
    threshold?: number;
    boostFactor?: number;
  }) {
    // Fetch pathways matching criteria
    const { data } = await this.getDecayData(criteria);

    const criticalIds = data.data
      .filter(p => p.urgency === criteria.urgency || p.current_strength < criteria.threshold)
      .map(p => p.pathway_id);

    if (criticalIds.length === 0) {
      return { strengthened: 0, pathways: [] };
    }

    // Strengthen matched pathways
    const response = await this.client.post('/strengthen', {
      pathway_ids: criticalIds,
      boost_factor: criteria.boostFactor || 1.3,
      reason: 'auto_strengthen'
    });

    return response.data;
  }

  /**
   * Schedule periodic strengthening
   */
  startAutoStrengthenSchedule(interval: number = 3600000) { // 1 hour
    return setInterval(async () => {
      try {
        const result = await this.autoStrengthen({
          urgency: 'high',
          threshold: 0.3,
          boostFactor: 1.5
        });
        console.log(`Auto-strengthen: ${result.strengthened_pathways} pathways`);
      } catch (error) {
        console.error('Auto-strengthen failed:', error);
      }
    }, interval);
  }

  /**
   * Get decay alerts
   */
  async getAlerts(severity?: string) {
    const response = await this.client.get('/alerts', {
      params: { severity }
    });
    return response.data;
  }

  /**
   * Run decay simulation
   */
  async simulate(scenarios: any[]) {
    const response = await this.client.post('/simulate', {
      scenarios
    });
    return response.data;
  }
}
```

**Usage Example**:
```typescript
import { HeadlessDecayManager } from '@/services/headlessDecay';

// Initialize manager
const decayManager = new HeadlessDecayManager(
  'http://localhost:8000',
  'your-auth-token'
);

// Get decay data
const data = await decayManager.getDecayData({
  urgency: 'high',
  limit: 50
});

// Auto-strengthen critical pathways
const result = await decayManager.autoStrengthen({
  urgency: 'high',
  threshold: 0.3,
  boostFactor: 1.5
});

console.log(`Strengthened ${result.strengthened_pathways} pathways`);

// Start auto-strengthen schedule (runs every hour)
const scheduleId = decayManager.startAutoStrengthenSchedule(3600000);

// Stop schedule later
clearInterval(scheduleId);
```

---

## WebSocket Integration

### Real-time Decay Updates

```typescript
// File: src/composables/useDecayWebSocket.ts

import { ref, onUnmounted } from 'vue';
import { io, Socket } from 'socket.io-client';

export interface DecayWebSocketOptions {
  url?: string;
  token?: string;
  onPathwayUpdate?: (data: any) => void;
  onAlert?: (alert: any) => void;
  onBatchUpdate?: (data: any) => void;
}

export function useDecayWebSocket(options: DecayWebSocketOptions = {}) {
  const {
    url = 'ws://localhost:8000/api/decay/stream',
    token = '',
    onPathwayUpdate = () => {},
    onAlert = () => {},
    onBatchUpdate = () => {}
  } = options;

  const connected = ref(false);
  const socket = ref<Socket | null>(null);

  function connect() {
    socket.value = io(url, {
      auth: { token },
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 3000
    });

    socket.value.on('connect', () => {
      connected.value = true;
      console.log('WebSocket connected');
    });

    socket.value.on('disconnect', () => {
      connected.value = false;
      console.log('WebSocket disconnected');
    });

    socket.value.on('pathway_updated', (data) => {
      onPathwayUpdate(data);
    });

    socket.value.on('alert_created', (alert) => {
      onAlert(alert);
    });

    socket.value.on('batch_update', (data) => {
      onBatchUpdate(data);
    });

    socket.value.on('error', (error) => {
      console.error('WebSocket error:', error);
    });
  }

  function disconnect() {
    if (socket.value) {
      socket.value.disconnect();
      socket.value = null;
    }
  }

  function subscribe(pathwayIds: string[]) {
    if (socket.value && connected.value) {
      socket.value.emit('subscribe_pathways', { pathway_ids: pathwayIds });
    }
  }

  function unsubscribe(pathwayIds: string[]) {
    if (socket.value && connected.value) {
      socket.value.emit('unsubscribe_pathways', { pathway_ids: pathwayIds });
    }
  }

  // Auto-connect
  connect();

  // Auto-disconnect on unmount
  onUnmounted(() => {
    disconnect();
  });

  return {
    connected,
    connect,
    disconnect,
    subscribe,
    unsubscribe
  };
}
```

**Usage**:
```vue
<script setup>
import { useDecayWebSocket } from '@/composables/useDecayWebSocket';
import { useDecayStore } from '@/stores/decayStore';

const store = useDecayStore();

const { connected, subscribe } = useDecayWebSocket({
  onPathwayUpdate: (data) => {
    // Update pathway in store
    const pathway = store.pathways.get(data.pathway_id);
    if (pathway) {
      pathway.currentStrength = data.current_strength;
      pathway.urgency = data.urgency;
    }
  },
  onAlert: (alert) => {
    // Show notification
    console.log('New alert:', alert.message);
  }
});

// Subscribe to specific pathways
subscribe(['uuid-1', 'uuid-2', 'uuid-3']);
</script>

<template>
  <div>
    <div v-if="connected" class="status-indicator connected">
      🟢 Live Updates
    </div>
    <div v-else class="status-indicator disconnected">
      🔴 Reconnecting...
    </div>
  </div>
</template>
```

---

## Best Practices

### 1. Error Handling

Always implement comprehensive error handling:

```typescript
async function fetchDecayData() {
  try {
    const data = await decayApi.getDecayData();
    return data;
  } catch (error) {
    if (error.response?.status === 401) {
      // Handle authentication error
      router.push('/login');
    } else if (error.response?.status === 429) {
      // Handle rate limiting
      console.warn('Rate limit exceeded. Retrying in 60s...');
      setTimeout(fetchDecayData, 60000);
    } else {
      // Handle other errors
      console.error('Failed to fetch decay data:', error);
      throw error;
    }
  }
}
```

### 2. Performance Optimization

Use virtual scrolling for large lists:

```vue
<script setup>
import { useVirtualScroll } from '@/composables/useVirtualScroll';

const { visibleItems, handleScroll } = useVirtualScroll(pathways, {
  itemHeight: 64,
  containerHeight: 600
});
</script>

<template>
  <div @scroll="handleScroll">
    <PathwayItem v-for="pathway in visibleItems" :key="pathway.id" />
  </div>
</template>
```

### 3. State Management

Keep decay state centralized in Pinia store:

```javascript
// ✅ Good - Centralized state
const store = useDecayStore();
store.fetchDecayData();

// ❌ Bad - Component-level state
const pathways = ref([]);
fetchPathways().then(data => pathways.value = data);
```

### 4. Real-time Updates

Always use WebSocket for real-time updates:

```javascript
// ✅ Good - WebSocket updates
useDecayWebSocket({
  onPathwayUpdate: (data) => store.updatePathway(data)
});

// ❌ Bad - Polling
setInterval(() => store.fetchDecayData(), 5000);
```

### 5. Memory Management

Clean up resources on component unmount:

```vue
<script setup>
import { onUnmounted } from 'vue';

const ws = useDecayWebSocket();

onUnmounted(() => {
  ws.disconnect();
});
</script>
```

---

**Document Version**: 1.0.0  
**Last Updated**: 2025-10-01  
**Author**: Documentation Engineer  
**Status**: Production Ready
