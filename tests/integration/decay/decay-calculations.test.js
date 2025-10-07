/**
 * Neural Decay Visualization - Unit Tests for Decay Calculations
 *
 * Tests decay calculation logic, data transformations, and utility functions.
 * Target: 40 tests, 85% coverage
 */

import { describe, it, expect, beforeEach, vi } from '@jest/globals';
import { useDecayStore } from '@/stores/decayStore';
import { calculateDecay, parseTimeRange, formatDecayData } from '@/utils/decayCalculations';

describe('Decay Calculations - Core Logic', () => {
  describe('calculateDecay', () => {
    it('should calculate temporal decay correctly', () => {
      const baseStrength = 1.0;
      const decayRate = 0.01;
      const daysSinceAccess = 30;

      const result = calculateDecay(baseStrength, decayRate, daysSinceAccess);

      expect(result).toBeCloseTo(0.74, 2); // e^(-0.01 * 30) ≈ 0.7408
    });

    it('should handle zero days since access', () => {
      const baseStrength = 0.8;
      const decayRate = 0.01;
      const daysSinceAccess = 0;

      const result = calculateDecay(baseStrength, decayRate, daysSinceAccess);

      expect(result).toBe(baseStrength);
    });

    it('should handle very high decay rates', () => {
      const baseStrength = 1.0;
      const decayRate = 0.5; // 50% per day
      const daysSinceAccess = 10;

      const result = calculateDecay(baseStrength, decayRate, daysSinceAccess);

      expect(result).toBeCloseTo(0.0067, 4);
      expect(result).toBeGreaterThan(0);
    });

    it('should never return negative values', () => {
      const baseStrength = 0.1;
      const decayRate = 0.1;
      const daysSinceAccess = 1000;

      const result = calculateDecay(baseStrength, decayRate, daysSinceAccess);

      expect(result).toBeGreaterThanOrEqual(0);
    });

    it('should apply semantic importance weighting', () => {
      const baseStrength = 1.0;
      const decayRate = 0.01;
      const daysSinceAccess = 30;
      const semanticImportance = 2.0; // High importance

      const withoutImportance = calculateDecay(baseStrength, decayRate, daysSinceAccess);
      const withImportance = calculateDecay(baseStrength, decayRate, daysSinceAccess, semanticImportance);

      expect(withImportance).toBeGreaterThan(withoutImportance);
      expect(withImportance).toBeLessThanOrEqual(1.0);
    });

    it('should apply confidence weighting', () => {
      const baseStrength = 1.0;
      const decayRate = 0.01;
      const daysSinceAccess = 30;
      const confidence = 0.5; // Low confidence

      const result = calculateDecay(baseStrength, decayRate, daysSinceAccess, 1.0, confidence);

      expect(result).toBeLessThan(0.74); // Lower than baseline
    });

    it('should handle edge case of zero decay rate', () => {
      const baseStrength = 0.8;
      const decayRate = 0;
      const daysSinceAccess = 365;

      const result = calculateDecay(baseStrength, decayRate, daysSinceAccess);

      expect(result).toBe(baseStrength);
    });

    it('should handle maximum strength capping', () => {
      const baseStrength = 1.5; // Over max
      const decayRate = 0.01;
      const daysSinceAccess = 0;
      const semanticImportance = 2.0;

      const result = calculateDecay(baseStrength, decayRate, daysSinceAccess, semanticImportance);

      expect(result).toBeLessThanOrEqual(1.0);
    });
  });

  describe('parseTimeRange', () => {
    it('should parse "7d" format correctly', () => {
      const result = parseTimeRange('7d');

      expect(result.days).toBe(7);
      expect(result.start).toBeInstanceOf(Date);
      expect(result.end).toBeInstanceOf(Date);
    });

    it('should parse "30d" format correctly', () => {
      const result = parseTimeRange('30d');

      expect(result.days).toBe(30);
    });

    it('should parse "90d" format correctly', () => {
      const result = parseTimeRange('90d');

      expect(result.days).toBe(90);
    });

    it('should parse "1y" format correctly', () => {
      const result = parseTimeRange('1y');

      expect(result.days).toBe(365);
    });

    it('should handle custom date range', () => {
      const start = new Date('2024-01-01');
      const end = new Date('2024-01-31');

      const result = parseTimeRange({ start, end });

      expect(result.start).toEqual(start);
      expect(result.end).toEqual(end);
      expect(result.days).toBe(30);
    });

    it('should default to 30 days for invalid input', () => {
      const result = parseTimeRange('invalid');

      expect(result.days).toBe(30);
    });

    it('should handle null input', () => {
      const result = parseTimeRange(null);

      expect(result.days).toBe(30);
    });
  });

  describe('formatDecayData', () => {
    const mockPathway = {
      id: 'pathway-1',
      title: 'Test Pathway',
      baseStrength: 0.8,
      lastAccessed: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      semanticImportance: 1.0,
      confidence: 1.0,
      decayRate: 0.01,
    };

    it('should format pathway data with current strength', () => {
      const result = formatDecayData(mockPathway);

      expect(result).toHaveProperty('id');
      expect(result).toHaveProperty('currentStrength');
      expect(result).toHaveProperty('status');
      expect(result).toHaveProperty('daysSinceAccess');
    });

    it('should correctly classify as critical when strength < 0.3', () => {
      const criticalPathway = {
        ...mockPathway,
        baseStrength: 0.2,
      };

      const result = formatDecayData(criticalPathway);

      expect(result.status).toBe('critical');
    });

    it('should correctly classify as warning when strength < 0.5', () => {
      const warningPathway = {
        ...mockPathway,
        baseStrength: 0.4,
      };

      const result = formatDecayData(warningPathway);

      expect(result.status).toBe('warning');
    });

    it('should correctly classify as healthy when strength >= 0.5', () => {
      const healthyPathway = {
        ...mockPathway,
        baseStrength: 0.8,
      };

      const result = formatDecayData(healthyPathway);

      expect(result.status).toBe('healthy');
    });

    it('should calculate days since access correctly', () => {
      const result = formatDecayData(mockPathway);

      expect(result.daysSinceAccess).toBeCloseTo(30, 0);
    });

    it('should include decay history if present', () => {
      const pathwayWithHistory = {
        ...mockPathway,
        decayHistory: [
          { date: new Date('2024-01-01'), strength: 0.9 },
          { date: new Date('2024-01-15'), strength: 0.8 },
        ],
      };

      const result = formatDecayData(pathwayWithHistory);

      expect(result.decayHistory).toHaveLength(2);
    });

    it('should handle missing optional fields', () => {
      const minimalPathway = {
        id: 'pathway-2',
        baseStrength: 0.5,
        lastAccessed: new Date(),
      };

      const result = formatDecayData(minimalPathway);

      expect(result).toHaveProperty('currentStrength');
      expect(result.semanticImportance).toBe(1.0);
      expect(result.confidence).toBe(1.0);
    });

    it('should format decay rate for display', () => {
      const result = formatDecayData(mockPathway);

      expect(result.decayRatePercentage).toBe('1.00%');
    });

    it('should calculate predicted future strengths', () => {
      const result = formatDecayData(mockPathway, { includePredictions: true });

      expect(result.predictions).toHaveProperty('days_7');
      expect(result.predictions).toHaveProperty('days_30');
      expect(result.predictions).toHaveProperty('days_90');
    });

    it('should handle array of pathways', () => {
      const pathways = [mockPathway, { ...mockPathway, id: 'pathway-2' }];

      const result = formatDecayData(pathways);

      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('pathway-1');
      expect(result[1].id).toBe('pathway-2');
    });
  });

  describe('DecayStore State Management', () => {
    let store;

    beforeEach(() => {
      store = useDecayStore.getState();
      store.pathways.clear();
      store.alerts = [];
    });

    it('should initialize with empty state', () => {
      expect(store.pathways.size).toBe(0);
      expect(store.decayStats.totalPathways).toBe(0);
      expect(store.alerts).toHaveLength(0);
    });

    it('should set pathways correctly', () => {
      const pathways = [
        {
          id: 'p1',
          title: 'Pathway 1',
          baseStrength: 0.8,
          lastAccessed: new Date(),
          semanticImportance: 1.0,
          confidence: 1.0,
        },
        {
          id: 'p2',
          title: 'Pathway 2',
          baseStrength: 0.5,
          lastAccessed: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
          semanticImportance: 1.0,
          confidence: 1.0,
        },
      ];

      store.setPathways(pathways);

      expect(store.pathways.size).toBe(2);
      expect(store.decayStats.totalPathways).toBe(2);
    });

    it('should calculate stats correctly', () => {
      const pathways = [
        { id: 'p1', baseStrength: 0.9, lastAccessed: new Date(), semanticImportance: 1.0, confidence: 1.0 },
        { id: 'p2', baseStrength: 0.2, lastAccessed: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000), semanticImportance: 1.0, confidence: 1.0 },
        { id: 'p3', baseStrength: 0.4, lastAccessed: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), semanticImportance: 1.0, confidence: 1.0 },
      ];

      store.setPathways(pathways);

      expect(store.decayStats.criticalCount).toBeGreaterThan(0);
      expect(store.decayStats.warningCount).toBeGreaterThan(0);
    });

    it('should filter pathways by status', () => {
      const pathways = [
        { id: 'p1', baseStrength: 0.9, lastAccessed: new Date(), semanticImportance: 1.0, confidence: 1.0 },
        { id: 'p2', baseStrength: 0.2, lastAccessed: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000), semanticImportance: 1.0, confidence: 1.0 },
        { id: 'p3', baseStrength: 0.4, lastAccessed: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), semanticImportance: 1.0, confidence: 1.0 },
      ];

      store.setPathways(pathways);
      store.setFilter('critical');

      const filtered = store.getFilteredPathways();

      expect(filtered.every(p => p.status === 'critical')).toBe(true);
    });

    it('should sort pathways correctly', () => {
      const pathways = [
        { id: 'p1', baseStrength: 0.5, lastAccessed: new Date(), semanticImportance: 1.0, confidence: 1.0 },
        { id: 'p2', baseStrength: 0.9, lastAccessed: new Date(), semanticImportance: 1.0, confidence: 1.0 },
        { id: 'p3', baseStrength: 0.3, lastAccessed: new Date(), semanticImportance: 1.0, confidence: 1.0 },
      ];

      store.setPathways(pathways);
      store.setSorting('strength', 'desc');

      const sorted = store.getFilteredPathways();

      expect(sorted[0].currentStrength).toBeGreaterThan(sorted[1].currentStrength);
      expect(sorted[1].currentStrength).toBeGreaterThan(sorted[2].currentStrength);
    });

    it('should generate alerts for critical pathways', () => {
      const pathways = [
        { id: 'p1', baseStrength: 0.2, lastAccessed: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000), semanticImportance: 1.0, confidence: 1.0 },
        { id: 'p2', baseStrength: 0.1, lastAccessed: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000), semanticImportance: 1.0, confidence: 1.0 },
      ];

      store.setPathways(pathways);

      expect(store.alerts.length).toBeGreaterThan(0);
      expect(store.alerts.every(a => a.type === 'critical-decay')).toBe(true);
    });

    it('should dismiss alerts', () => {
      const pathways = [
        { id: 'p1', baseStrength: 0.2, lastAccessed: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000), semanticImportance: 1.0, confidence: 1.0 },
      ];

      store.setPathways(pathways);

      const alertId = store.alerts[0].id;
      store.dismissAlert(alertId);

      expect(store.alerts.find(a => a.id === alertId)).toBeUndefined();
    });

    it('should update average decay rate', () => {
      const pathways = [
        { id: 'p1', baseStrength: 0.8, lastAccessed: new Date(), semanticImportance: 1.0, confidence: 1.0, decayRate: 0.01 },
        { id: 'p2', baseStrength: 0.6, lastAccessed: new Date(), semanticImportance: 1.0, confidence: 1.0, decayRate: 0.02 },
      ];

      store.setPathways(pathways);

      expect(store.decayStats.avgDecayRate).toBeCloseTo(0.015, 3);
    });

    it('should handle empty pathway array', () => {
      store.setPathways([]);

      expect(store.pathways.size).toBe(0);
      expect(store.decayStats.totalPathways).toBe(0);
      expect(store.decayStats.avgDecayRate).toBe(0);
    });
  });
});
