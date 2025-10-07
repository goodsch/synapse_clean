/**
 * Unit Tests for 4 Decay Mechanisms
 * Tests: Temporal, Usage-Based, Semantic, Confidence Decay
 */

const { describe, it, expect, beforeEach, afterEach, jest } = require('@jest/globals');

describe('4 Decay Mechanisms - Time-Based Simulations', () => {
  let pathwayDecayManager;
  let mockPathway;

  beforeEach(() => {
    // Create mock pathway with default values
    mockPathway = {
      source_concept: 'concept_a',
      target_concept: 'concept_b',
      relation_type: 'KIND_OF',
      strength: 0.8,
      confidence: 0.9,
      activation_count: 5,
      last_activation: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000), // 10 days ago
      decay_rate: 0.01,
      activate: jest.fn(function(boost) {
        this.activation_count += 1;
        this.last_activation = new Date();
        this.strength = Math.min(1.0, this.strength + boost);
      })
    };

    // Mock decay manager with 4 decay mechanisms
    pathwayDecayManager = {
      temporal_weight: 0.4,
      usage_weight: 0.3,
      semantic_weight: 0.2,
      confidence_weight: 0.1,
      hebbian_factor: 0.1,
      min_strength: 0.1,

      calculate_decay: function(pathway, context = {}) {
        const days_since_activation = Math.floor(
          (Date.now() - pathway.last_activation.getTime()) / (24 * 60 * 60 * 1000)
        );

        // 1. Temporal Decay
        const base_decay_rate = pathway.decay_rate || 0.01;
        let temporal_decay = base_decay_rate * days_since_activation;
        temporal_decay = Math.min(temporal_decay, pathway.strength * 0.5);

        // 2. Usage-Based Strengthening (Hebbian)
        let usage_resistance = 0.0;
        if (pathway.activation_count > 0) {
          const usage_factor = Math.min(1.0, pathway.activation_count / 10.0);
          usage_resistance = this.hebbian_factor * usage_factor;
        }

        // 3. Semantic Decay
        const semantic_importance = context.semantic_importance || 0.5;
        const irrelevance_factor = 1.0 - semantic_importance;
        const semantic_decay = 0.05 * irrelevance_factor;

        // 4. Confidence Decay
        const confidence_factor = 1.0 - pathway.confidence;
        const confidence_decay = 0.03 * confidence_factor;

        // Combine all mechanisms
        const total_decay = (
          (temporal_decay * this.temporal_weight) +
          (semantic_decay * this.semantic_weight) +
          (confidence_decay * this.confidence_weight)
        ) - (usage_resistance * this.usage_weight);

        return Math.max(0.001, Math.min(0.9, total_decay));
      },

      apply_decay: function(pathway, context = {}) {
        const decay_amount = this.calculate_decay(pathway, context);
        const new_strength = Math.max(this.min_strength, pathway.strength - decay_amount);
        pathway.strength = new_strength;
        return new_strength;
      },

      apply_hebbian_strengthening: function(pathway, source_activation, target_activation) {
        if (source_activation > 0.5 && target_activation > 0.5) {
          let boost = this.hebbian_factor * source_activation * target_activation;
          const usage_factor = Math.min(1.0, pathway.activation_count / 10.0);
          boost *= (1.0 + usage_factor);
          pathway.strength = Math.min(1.0, pathway.strength + boost);
          pathway.activate(boost);
        }
        return pathway.strength;
      }
    };
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ==================== 1. Temporal Decay Tests ====================

  describe('Mechanism 1: Temporal Decay', () => {
    it('should apply time-based decay', () => {
      // Pathway inactive for 10 days
      const pathway = { ...mockPathway };
      const days_inactive = 10;

      const decay = pathwayDecayManager.calculate_decay(pathway);

      // Temporal decay should be: base_rate * days = 0.01 * 10 = 0.1
      // With weights: 0.1 * 0.4 = 0.04 (temporal portion)
      expect(decay).toBeGreaterThan(0.0);
      expect(decay).toBeLessThan(0.5); // Should not exceed 50% of strength
    });

    it('should decay faster for longer inactivity', () => {
      const pathway1 = { ...mockPathway };
      pathway1.last_activation = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000); // 5 days

      const pathway2 = { ...mockPathway };
      pathway2.last_activation = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // 30 days

      const decay1 = pathwayDecayManager.calculate_decay(pathway1);
      const decay2 = pathwayDecayManager.calculate_decay(pathway2);

      expect(decay2).toBeGreaterThan(decay1);
    });

    it('should prevent instant collapse with decay cap', () => {
      const pathway = { ...mockPathway };
      pathway.last_activation = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000); // 1 year

      const decay = pathwayDecayManager.calculate_decay(pathway);

      // Even after 1 year, decay should not exceed 90% (or 50% of current strength)
      expect(decay).toBeLessThanOrEqual(0.9);
      expect(decay).toBeLessThanOrEqual(pathway.strength * 0.5);
    });

    it('should use relationship-specific decay rates', () => {
      const structural = { ...mockPathway, relation_type: 'KIND_OF', decay_rate: 0.005 };
      const statistical = { ...mockPathway, relation_type: 'CO_OCCURS_WITH', decay_rate: 0.03 };

      const decay_structural = pathwayDecayManager.calculate_decay(structural);
      const decay_statistical = pathwayDecayManager.calculate_decay(statistical);

      // Statistical relationships should decay faster
      expect(decay_statistical).toBeGreaterThan(decay_structural);
    });

    it('should maintain minimum strength floor', () => {
      const pathway = { ...mockPathway, strength: 0.15 };

      const new_strength = pathwayDecayManager.apply_decay(pathway);

      expect(new_strength).toBeGreaterThanOrEqual(pathwayDecayManager.min_strength);
    });
  });

  // ==================== 2. Usage-Based Strengthening (Hebbian Learning) ====================

  describe('Mechanism 2: Usage-Based Strengthening (Hebbian)', () => {
    it('should resist decay with frequent activations', () => {
      const frequently_used = { ...mockPathway, activation_count: 20 };
      const rarely_used = { ...mockPathway, activation_count: 2 };

      const decay_frequent = pathwayDecayManager.calculate_decay(frequently_used);
      const decay_rare = pathwayDecayManager.calculate_decay(rarely_used);

      // Frequently used pathways should have lower decay
      expect(decay_frequent).toBeLessThan(decay_rare);
    });

    it('should strengthen when both concepts are active', () => {
      const pathway = { ...mockPathway, strength: 0.6 };
      const initial_strength = pathway.strength;

      const new_strength = pathwayDecayManager.apply_hebbian_strengthening(
        pathway,
        0.8,  // source activation
        0.9   // target activation
      );

      // Strength should increase when both concepts are highly active
      expect(new_strength).toBeGreaterThan(initial_strength);
    });

    it('should not strengthen when concepts are inactive', () => {
      const pathway = { ...mockPathway, strength: 0.6 };
      const initial_strength = pathway.strength;

      const new_strength = pathwayDecayManager.apply_hebbian_strengthening(
        pathway,
        0.3,  // low source activation
        0.4   // low target activation
      );

      // Strength should not change
      expect(new_strength).toBe(initial_strength);
    });

    it('should scale boost by activation count', () => {
      const new_pathway = { ...mockPathway, activation_count: 1, strength: 0.5 };
      const experienced_pathway = { ...mockPathway, activation_count: 10, strength: 0.5 };

      const boost_new = pathwayDecayManager.apply_hebbian_strengthening(new_pathway, 0.9, 0.9) - 0.5;
      const boost_experienced = pathwayDecayManager.apply_hebbian_strengthening(experienced_pathway, 0.9, 0.9) - 0.5;

      // Experienced pathways should get larger boost
      expect(boost_experienced).toBeGreaterThan(boost_new);
    });

    it('should cap strengthening at 1.0', () => {
      const pathway = { ...mockPathway, strength: 0.95 };

      pathwayDecayManager.apply_hebbian_strengthening(pathway, 1.0, 1.0);

      expect(pathway.strength).toBeLessThanOrEqual(1.0);
    });
  });

  // ==================== 3. Semantic Decay Tests ====================

  describe('Mechanism 3: Semantic Decay', () => {
    it('should decay faster for irrelevant concepts', () => {
      const relevant = { ...mockPathway };
      const irrelevant = { ...mockPathway };

      const decay_relevant = pathwayDecayManager.calculate_decay(relevant, {
        semantic_importance: 0.9  // Highly relevant
      });

      const decay_irrelevant = pathwayDecayManager.calculate_decay(irrelevant, {
        semantic_importance: 0.2  // Low relevance
      });

      // Irrelevant pathways should decay faster
      expect(decay_irrelevant).toBeGreaterThan(decay_relevant);
    });

    it('should preserve important knowledge', () => {
      const pathway = { ...mockPathway, strength: 0.7 };

      const new_strength = pathwayDecayManager.apply_decay(pathway, {
        semantic_importance: 0.95  // Very important
      });

      // High semantic importance should minimize decay
      const strength_loss = pathway.strength - new_strength;
      expect(strength_loss).toBeLessThan(0.1);
    });

    it('should weaken unimportant connections', () => {
      const pathway = { ...mockPathway, strength: 0.7 };

      const new_strength = pathwayDecayManager.apply_decay(pathway, {
        semantic_importance: 0.1  // Not important
      });

      // Low semantic importance should allow more decay
      const strength_loss = pathway.strength - new_strength;
      expect(strength_loss).toBeGreaterThan(0.0);
    });

    it('should use default importance when not provided', () => {
      const pathway = { ...mockPathway };

      const decay_no_context = pathwayDecayManager.calculate_decay(pathway, {});
      const decay_default = pathwayDecayManager.calculate_decay(pathway, {
        semantic_importance: 0.5
      });

      // Should use 0.5 as default importance
      expect(decay_no_context).toBeCloseTo(decay_default, 3);
    });
  });

  // ==================== 4. Confidence Decay Tests ====================

  describe('Mechanism 4: Confidence Decay', () => {
    it('should decay faster for low-confidence pathways', () => {
      const high_confidence = { ...mockPathway, confidence: 0.95 };
      const low_confidence = { ...mockPathway, confidence: 0.4 };

      const decay_high = pathwayDecayManager.calculate_decay(high_confidence);
      const decay_low = pathwayDecayManager.calculate_decay(low_confidence);

      // Low confidence pathways should decay faster
      expect(decay_low).toBeGreaterThan(decay_high);
    });

    it('should preserve high-confidence knowledge', () => {
      const pathway = { ...mockPathway, confidence: 0.98, strength: 0.8 };

      const new_strength = pathwayDecayManager.apply_decay(pathway);

      // High confidence should resist decay
      const strength_loss = pathway.strength - new_strength;
      expect(strength_loss).toBeLessThan(0.15);
    });

    it('should weaken uncertain connections', () => {
      const pathway = { ...mockPathway, confidence: 0.3, strength: 0.8 };

      const new_strength = pathwayDecayManager.apply_decay(pathway);

      // Low confidence should allow more decay
      const strength_loss = pathway.strength - new_strength;
      expect(strength_loss).toBeGreaterThan(0.0);
    });
  });

  // ==================== Combined Decay Mechanisms ====================

  describe('Combined Decay Mechanisms', () => {
    it('should combine all 4 mechanisms correctly', () => {
      const pathway = { ...mockPathway };

      const decay = pathwayDecayManager.calculate_decay(pathway, {
        semantic_importance: 0.7
      });

      // Should have contributions from all 4 mechanisms
      expect(decay).toBeGreaterThan(0.0);
      expect(decay).toBeLessThan(1.0);
    });

    it('should apply weighted combination', () => {
      const pathway = { ...mockPathway };

      // Verify weights sum to ~1.0
      const weights_sum = (
        pathwayDecayManager.temporal_weight +
        pathwayDecayManager.usage_weight +
        pathwayDecayManager.semantic_weight +
        pathwayDecayManager.confidence_weight
      );

      expect(weights_sum).toBeCloseTo(1.0, 1);
    });

    it('should handle optimal conditions (high usage + high confidence + high importance)', () => {
      const pathway = {
        ...mockPathway,
        activation_count: 20,    // High usage
        confidence: 0.95,        // High confidence
        strength: 0.9,
        last_activation: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) // Recent (2 days)
      };

      const decay = pathwayDecayManager.calculate_decay(pathway, {
        semantic_importance: 0.95  // High importance
      });

      // With optimal conditions, decay should be minimal or negative (strengthening)
      expect(decay).toBeLessThan(0.05);
    });

    it('should handle worst conditions (low usage + low confidence + low importance)', () => {
      const pathway = {
        ...mockPathway,
        activation_count: 0,     // No usage
        confidence: 0.3,         // Low confidence
        strength: 0.5,
        last_activation: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000) // Old (90 days)
      };

      const decay = pathwayDecayManager.calculate_decay(pathway, {
        semantic_importance: 0.1  // Low importance
      });

      // With worst conditions, decay should be significant
      expect(decay).toBeGreaterThan(0.1);
    });

    it('should simulate realistic decay over time', () => {
      const pathway = { ...mockPathway, strength: 1.0 };
      const decay_history = [];

      // Simulate 100 days of decay without activation
      for (let day = 0; day < 100; day++) {
        pathway.last_activation = new Date(Date.now() - day * 24 * 60 * 60 * 1000);
        const new_strength = pathwayDecayManager.apply_decay(pathway);
        decay_history.push({ day, strength: new_strength });
      }

      // Strength should decrease over time
      expect(decay_history[99].strength).toBeLessThan(decay_history[0].strength);

      // Should never go below minimum
      expect(decay_history[99].strength).toBeGreaterThanOrEqual(pathwayDecayManager.min_strength);
    });
  });

  // ==================== Biological Realism Tests ====================

  describe('Biological Realism', () => {
    it('should implement forgetting curve', () => {
      const strengths = [];

      for (let days = 0; days <= 30; days += 5) {
        const pathway = { ...mockPathway, strength: 0.9 };
        pathway.last_activation = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

        const new_strength = pathwayDecayManager.apply_decay(pathway);
        strengths.push(new_strength);
      }

      // Should follow forgetting curve (logarithmic decay)
      // Later decay should be slower than initial decay
      const initial_decay_rate = strengths[0] - strengths[1];
      const later_decay_rate = strengths[strengths.length - 2] - strengths[strengths.length - 1];

      expect(initial_decay_rate).toBeGreaterThan(later_decay_rate);
    });

    it('should implement Hebbian learning principle', () => {
      const pathway = { ...mockPathway, strength: 0.5, activation_count: 0 };

      // Fire together multiple times
      for (let i = 0; i < 10; i++) {
        pathwayDecayManager.apply_hebbian_strengthening(pathway, 0.9, 0.9);
      }

      // Should wire together (strengthen significantly)
      expect(pathway.strength).toBeGreaterThan(0.7);
    });

    it('should prevent complete memory loss', () => {
      const pathway = { ...mockPathway, strength: 0.2 };
      pathway.last_activation = new Date(Date.now() - 1000 * 24 * 60 * 60 * 1000); // 1000 days

      const new_strength = pathwayDecayManager.apply_decay(pathway);

      // Even after extreme time, some trace should remain
      expect(new_strength).toBeGreaterThanOrEqual(pathwayDecayManager.min_strength);
    });

    it('should balance strengthening and decay', () => {
      const pathway = { ...mockPathway, strength: 0.6 };
      const initial_strength = pathway.strength;

      // Apply decay
      pathwayDecayManager.apply_decay(pathway);
      const after_decay = pathway.strength;

      // Apply strengthening
      pathwayDecayManager.apply_hebbian_strengthening(pathway, 0.8, 0.8);
      const after_strengthen = pathway.strength;

      // Should be able to recover strength through use
      expect(after_decay).toBeLessThan(initial_strength);
      expect(after_strengthen).toBeGreaterThan(after_decay);
    });
  });
});
