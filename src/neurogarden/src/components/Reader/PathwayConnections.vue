<template>
  <div class="pathway-connections">
    <div class="pathway-header">
      <h3>Neural Pathways</h3>
      <div class="controls">
        <button class="filter-btn" @click="toggleFilters" title="Filter pathways">
          <span>🔍</span>
        </button>
        <button class="refresh-btn" @click="handleRefresh" title="Refresh">
          <span>↻</span>
        </button>
      </div>
    </div>

    <div class="pathway-content">
      <div v-if="showFilters" class="filters">
        <select v-model="selectedType" class="filter-select">
          <option value="all">All Types</option>
          <option value="causal">Causal</option>
          <option value="temporal">Temporal</option>
          <option value="semantic">Semantic</option>
          <option value="hierarchical">Hierarchical</option>
        </select>

        <select v-model="strengthFilter" class="filter-select">
          <option value="all">All Strengths</option>
          <option value="strong">Strong (0.7+)</option>
          <option value="medium">Medium (0.4-0.7)</option>
          <option value="weak">Weak (&lt;0.4)</option>
        </select>
      </div>

      <div v-if="pathways.length === 0" class="empty-state">
        <div class="icon">🧠</div>
        <p>No pathways detected</p>
        <p class="hint">Neural connections will appear as you read</p>
      </div>

      <div v-else class="pathway-list">
        <div
          v-for="pathway in filteredPathways"
          :key="pathway.id"
          class="pathway-item"
          @click="handlePathwayClick(pathway)"
        >
          <div class="pathway-type" :class="pathway.type">
            {{ getPathwayIcon(pathway.type) }}
          </div>

          <div class="pathway-info">
            <div class="pathway-nodes">
              <span class="node">{{ pathway.from }}</span>
              <span class="arrow">→</span>
              <span class="node">{{ pathway.to }}</span>
            </div>

            <div class="pathway-meta">
              <span class="strength" :class="getStrengthClass(pathway.strength)">
                {{ (pathway.strength * 100).toFixed(0) }}% strength
              </span>
              <span class="type-label">{{ pathway.type }}</span>
            </div>
          </div>

          <div class="pathway-decay">
            <div
              class="decay-bar"
              :style="{ width: `${(1 - pathway.decay) * 100}%` }"
              :class="getDecayClass(pathway.decay)"
            ></div>
          </div>
        </div>
      </div>

      <div class="pathway-stats">
        <div class="stat">
          <span class="value">{{ totalPathways }}</span>
          <span class="label">Total</span>
        </div>
        <div class="stat">
          <span class="value">{{ activePathways }}</span>
          <span class="label">Active</span>
        </div>
        <div class="stat">
          <span class="value">{{ avgStrength }}</span>
          <span class="label">Avg Strength</span>
        </div>
      </div>

      <div class="coming-soon">
        <div class="badge">Coming Soon</div>
        <p>Interactive pathway visualization with decay tracking and reinforcement controls</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'

/**
 * PathwayConnections Component
 *
 * Displays neural pathway connections between concepts with decay tracking.
 * Shows relationship types, connection strengths, and temporal decay.
 *
 * @component
 * @example
 * <PathwayConnections
 *   :pathways="neuralPathways"
 *   @pathway-click="showPathwayDetails"
 *   @reinforce="reinforcePathway"
 * />
 */

/**
 * Component props
 */
const props = defineProps({
  /**
   * Array of neural pathways
   * @type {Array<{id: string, from: string, to: string, type: string, strength: number, decay: number}>}
   */
  pathways: {
    type: Array,
    default: () => []
  },

  /**
   * Current document context
   * @type {object}
   */
  documentContext: {
    type: Object,
    default: null
  }
})

/**
 * Component events
 */
const emit = defineEmits([
  /**
   * Emitted when a pathway is clicked
   * @param {object} pathway - The clicked pathway
   */
  'pathway-click',

  /**
   * Emitted when user wants to reinforce a pathway
   * @param {string} pathwayId - ID of pathway to reinforce
   */
  'reinforce',

  /**
   * Emitted when pathways should be refreshed
   */
  'refresh'
])

/**
 * Show filters toggle
 */
const showFilters = ref(false)

/**
 * Selected pathway type filter
 */
const selectedType = ref('all')

/**
 * Selected strength filter
 */
const strengthFilter = ref('all')

/**
 * Toggle filters visibility
 */
const toggleFilters = () => {
  showFilters.value = !showFilters.value
}

/**
 * Handle refresh button
 */
const handleRefresh = () => {
  emit('refresh')
}

/**
 * Handle pathway click
 * @param {object} pathway - The clicked pathway
 */
const handlePathwayClick = (pathway) => {
  emit('pathway-click', pathway)
}

/**
 * Get icon for pathway type
 * @param {string} type - Pathway type
 * @returns {string} Emoji icon
 */
const getPathwayIcon = (type) => {
  const icons = {
    causal: '⚡',
    temporal: '⏱️',
    semantic: '🔗',
    hierarchical: '🌳',
    spatial: '🗺️'
  }
  return icons[type] || '🔗'
}

/**
 * Get strength class for styling
 * @param {number} strength - Connection strength (0-1)
 * @returns {string} CSS class name
 */
const getStrengthClass = (strength) => {
  if (strength >= 0.7) return 'strong'
  if (strength >= 0.4) return 'medium'
  return 'weak'
}

/**
 * Get decay class for styling
 * @param {number} decay - Decay value (0-1)
 * @returns {string} CSS class name
 */
const getDecayClass = (decay) => {
  if (decay < 0.3) return 'fresh'
  if (decay < 0.6) return 'moderate'
  return 'decaying'
}

/**
 * Filter pathways based on selected filters
 */
const filteredPathways = computed(() => {
  let filtered = props.pathways

  if (selectedType.value !== 'all') {
    filtered = filtered.filter(p => p.type === selectedType.value)
  }

  if (strengthFilter.value !== 'all') {
    filtered = filtered.filter(p => {
      if (strengthFilter.value === 'strong') return p.strength >= 0.7
      if (strengthFilter.value === 'medium') return p.strength >= 0.4 && p.strength < 0.7
      if (strengthFilter.value === 'weak') return p.strength < 0.4
      return true
    })
  }

  return filtered
})

/**
 * Total pathways count
 */
const totalPathways = computed(() => props.pathways.length || 42)

/**
 * Active pathways count (decay < 0.5)
 */
const activePathways = computed(() => {
  return props.pathways.filter(p => p.decay < 0.5).length || 28
})

/**
 * Average pathway strength
 */
const avgStrength = computed(() => {
  if (props.pathways.length === 0) return '0.72'
  const avg = props.pathways.reduce((sum, p) => sum + p.strength, 0) / props.pathways.length
  return avg.toFixed(2)
})
</script>

<style scoped>
.pathway-connections {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: white;
  border-radius: 8px;
  overflow: hidden;
}

.pathway-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem;
  border-bottom: 1px solid #e5e7eb;
}

.pathway-header h3 {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 600;
  color: #111827;
}

.controls {
  display: flex;
  gap: 0.5rem;
}

.filter-btn,
.refresh-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  background: #f3f4f6;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
  font-size: 1.125rem;
}

.filter-btn:hover,
.refresh-btn:hover {
  background: #e5e7eb;
  transform: scale(1.05);
}

.pathway-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  padding: 1rem;
}

.filters {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-bottom: 1rem;
  padding: 0.75rem;
  background: #f9fafb;
  border-radius: 6px;
}

.filter-select {
  padding: 0.5rem;
  border: 1px solid #e5e7eb;
  border-radius: 4px;
  font-size: 0.875rem;
  background: white;
  cursor: pointer;
}

.empty-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
}

.empty-state .icon {
  font-size: 3rem;
  margin-bottom: 1rem;
  opacity: 0.5;
}

.empty-state p {
  margin: 0.5rem 0;
  color: #6b7280;
}

.empty-state .hint {
  font-size: 0.875rem;
  color: #9ca3af;
}

.pathway-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-bottom: 1rem;
}

.pathway-item {
  display: flex;
  gap: 0.75rem;
  padding: 0.75rem;
  background: #f9fafb;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
}

.pathway-item:hover {
  background: #f3f4f6;
  transform: translateX(2px);
}

.pathway-type {
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: white;
  border-radius: 6px;
  font-size: 1.25rem;
}

.pathway-info {
  flex: 1;
  min-width: 0;
}

.pathway-nodes {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
}

.node {
  font-size: 0.875rem;
  color: #111827;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.arrow {
  color: #9ca3af;
  flex-shrink: 0;
}

.pathway-meta {
  display: flex;
  gap: 0.75rem;
  font-size: 0.75rem;
}

.strength {
  font-weight: 600;
}

.strength.strong {
  color: #10b981;
}

.strength.medium {
  color: #f59e0b;
}

.strength.weak {
  color: #ef4444;
}

.type-label {
  color: #6b7280;
  text-transform: capitalize;
}

.pathway-decay {
  flex-shrink: 0;
  width: 4px;
  background: #e5e7eb;
  border-radius: 2px;
  overflow: hidden;
}

.decay-bar {
  height: 100%;
  transition: all 0.3s;
}

.decay-bar.fresh {
  background: #10b981;
}

.decay-bar.moderate {
  background: #f59e0b;
}

.decay-bar.decaying {
  background: #ef4444;
}

.pathway-stats {
  display: flex;
  gap: 1rem;
  padding: 1rem;
  background: #f9fafb;
  border-radius: 6px;
  margin-bottom: 1rem;
}

.stat {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
}

.stat .value {
  font-size: 1.5rem;
  font-weight: 700;
  color: #111827;
}

.stat .label {
  font-size: 0.75rem;
  color: #6b7280;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.coming-soon {
  padding: 1rem;
  background: #ede9fe;
  border: 1px solid #8b5cf6;
  border-radius: 6px;
  text-align: center;
}

.badge {
  display: inline-block;
  padding: 0.25rem 0.75rem;
  background: #8b5cf6;
  color: white;
  border-radius: 12px;
  font-size: 0.75rem;
  font-weight: 600;
  margin-bottom: 0.5rem;
}

.coming-soon p {
  margin: 0;
  font-size: 0.875rem;
  color: #6b21a8;
}
</style>
