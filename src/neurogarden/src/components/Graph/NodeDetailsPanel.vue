<template>
  <div
    v-if="node"
    class="node-details-panel"
    role="complementary"
    aria-label="Node details panel"
  >
    <div class="panel-header">
      <h3>{{ node.label || node.id }}</h3>
      <button
        @click="$emit('close')"
        class="close-btn"
        aria-label="Close panel"
      >
        ×
      </button>
    </div>

    <div class="panel-content">
      <div class="detail-section">
        <h4>Basic Information</h4>
        <dl class="detail-list">
          <dt>ID:</dt>
          <dd>{{ node.id }}</dd>

          <dt>Type:</dt>
          <dd>{{ node.type || 'N/A' }}</dd>

          <dt>Label:</dt>
          <dd>{{ node.label || 'N/A' }}</dd>
        </dl>
      </div>

      <div v-if="node.properties" class="detail-section">
        <h4>Properties</h4>
        <dl class="detail-list">
          <template v-for="(value, key) in node.properties" :key="key">
            <dt>{{ formatKey(key) }}:</dt>
            <dd>{{ formatValue(value) }}</dd>
          </template>
        </dl>
      </div>

      <div v-if="connections.length > 0" class="detail-section">
        <h4>Connections ({{ connections.length }})</h4>
        <div class="connections-list">
          <div
            v-for="conn in connections"
            :key="conn.id"
            class="connection-item"
            @click="$emit('navigate-to-node', conn.targetNode)"
            @keydown.enter="$emit('navigate-to-node', conn.targetNode)"
            tabindex="0"
            role="button"
          >
            <div class="connection-type" :style="{ borderColor: conn.color }">
              {{ conn.type }}
            </div>
            <div class="connection-target">
              <span class="arrow">→</span>
              <span class="target-label">{{ conn.targetLabel }}</span>
            </div>
          </div>
        </div>
      </div>

      <div v-if="node.metadata" class="detail-section">
        <h4>Metadata</h4>
        <dl class="detail-list">
          <dt>Created:</dt>
          <dd>{{ formatDate(node.metadata.created) }}</dd>

          <dt>Updated:</dt>
          <dd>{{ formatDate(node.metadata.updated) }}</dd>

          <dt>Confidence:</dt>
          <dd>
            <div class="confidence-bar">
              <div
                class="confidence-fill"
                :style="{ width: `${node.metadata.confidence * 100}%` }"
              ></div>
              <span class="confidence-label">
                {{ Math.round(node.metadata.confidence * 100) }}%
              </span>
            </div>
          </dd>
        </dl>
      </div>

      <div class="detail-section">
        <h4>Actions</h4>
        <div class="action-buttons">
          <button
            @click="$emit('edit-node', node)"
            class="action-btn"
          >
            Edit Node
          </button>
          <button
            @click="$emit('delete-node', node)"
            class="action-btn danger"
          >
            Delete Node
          </button>
          <button
            @click="$emit('export-node', node)"
            class="action-btn"
          >
            Export Data
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  node: {
    type: Object,
    default: null
  },
  edges: {
    type: Array,
    default: () => []
  },
  nodes: {
    type: Array,
    default: () => []
  },
  relationshipTypes: {
    type: Array,
    default: () => []
  }
})

const emit = defineEmits(['close', 'navigate-to-node', 'edit-node', 'delete-node', 'export-node'])

// Compute connections for this node
const connections = computed(() => {
  if (!props.node) return []

  const nodeConnections = []

  props.edges.forEach(edge => {
    const sourceId = edge.source.id || edge.source
    const targetId = edge.target.id || edge.target

    if (sourceId === props.node.id) {
      const targetNode = props.nodes.find(n => n.id === targetId)
      if (targetNode) {
        const relType = props.relationshipTypes.find(r => r.type === edge.type)
        nodeConnections.push({
          id: `${sourceId}-${targetId}`,
          type: edge.type,
          targetNode: targetNode,
          targetLabel: targetNode.label || targetNode.id,
          color: relType?.color || '#95A5A6'
        })
      }
    }

    if (targetId === props.node.id) {
      const sourceNode = props.nodes.find(n => n.id === sourceId)
      if (sourceNode) {
        const relType = props.relationshipTypes.find(r => r.type === edge.type)
        nodeConnections.push({
          id: `${sourceId}-${targetId}`,
          type: edge.type + ' (incoming)',
          targetNode: sourceNode,
          targetLabel: sourceNode.label || sourceNode.id,
          color: relType?.color || '#95A5A6'
        })
      }
    }
  })

  return nodeConnections
})

// Helper functions
const formatKey = (key) => {
  return key
    .replace(/_/g, ' ')
    .replace(/\b\w/g, l => l.toUpperCase())
}

const formatValue = (value) => {
  if (typeof value === 'object') {
    return JSON.stringify(value, null, 2)
  }
  if (typeof value === 'boolean') {
    return value ? 'Yes' : 'No'
  }
  return value
}

const formatDate = (timestamp) => {
  if (!timestamp) return 'N/A'
  const date = new Date(timestamp)
  return date.toLocaleDateString() + ' ' + date.toLocaleTimeString()
}
</script>

<style scoped>
.node-details-panel {
  position: absolute;
  top: 0;
  right: 0;
  width: 350px;
  height: 100%;
  background: white;
  box-shadow: -2px 0 8px rgba(0, 0, 0, 0.1);
  display: flex;
  flex-direction: column;
  z-index: 100;
  animation: slideIn 0.3s ease;
}

@keyframes slideIn {
  from {
    transform: translateX(100%);
  }
  to {
    transform: translateX(0);
  }
}

.panel-header {
  padding: 20px;
  border-bottom: 1px solid #e0e0e0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: #f8f9fa;
}

.panel-header h3 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: #333;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.close-btn {
  background: none;
  border: none;
  font-size: 28px;
  color: #666;
  cursor: pointer;
  padding: 0;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  transition: all 0.2s;
}

.close-btn:hover {
  background: #e0e0e0;
  color: #333;
}

.panel-content {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
}

.detail-section {
  margin-bottom: 24px;
}

.detail-section h4 {
  margin: 0 0 12px 0;
  font-size: 14px;
  font-weight: 600;
  color: #666;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.detail-list {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 12px 16px;
  margin: 0;
}

.detail-list dt {
  font-weight: 600;
  color: #666;
  font-size: 13px;
}

.detail-list dd {
  margin: 0;
  color: #333;
  font-size: 13px;
  word-wrap: break-word;
}

.connections-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.connection-item {
  padding: 12px;
  background: #f8f9fa;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
  border: 2px solid transparent;
}

.connection-item:hover {
  background: #e9ecef;
  transform: translateX(4px);
}

.connection-item:focus {
  outline: none;
  border-color: #4A90E2;
}

.connection-type {
  font-size: 11px;
  font-weight: 600;
  color: #666;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  margin-bottom: 6px;
  padding-left: 8px;
  border-left: 3px solid #ddd;
}

.connection-target {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: #333;
}

.arrow {
  color: #999;
}

.target-label {
  font-weight: 500;
}

.confidence-bar {
  position: relative;
  width: 100%;
  height: 24px;
  background: #e0e0e0;
  border-radius: 4px;
  overflow: hidden;
}

.confidence-fill {
  height: 100%;
  background: linear-gradient(90deg, #4A90E2, #357ABD);
  transition: width 0.3s;
}

.confidence-label {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  font-size: 12px;
  font-weight: 600;
  color: #333;
}

.action-buttons {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.action-btn {
  padding: 10px 16px;
  background: #4A90E2;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
  transition: background 0.2s;
}

.action-btn:hover {
  background: #357ABD;
}

.action-btn.danger {
  background: #E74C3C;
}

.action-btn.danger:hover {
  background: #C0392B;
}

.action-btn:focus {
  outline: none;
  box-shadow: 0 0 0 3px rgba(74, 144, 226, 0.3);
}

/* Scrollbar styling */
.panel-content::-webkit-scrollbar {
  width: 8px;
}

.panel-content::-webkit-scrollbar-track {
  background: #f1f1f1;
}

.panel-content::-webkit-scrollbar-thumb {
  background: #c1c1c1;
  border-radius: 4px;
}

.panel-content::-webkit-scrollbar-thumb:hover {
  background: #a8a8a8;
}

/* Responsive design */
@media (max-width: 768px) {
  .node-details-panel {
    width: 100%;
  }
}
</style>
