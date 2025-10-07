/**
 * Unit Tests for 11 Relationship Types
 * Tests all relationship types with various data scenarios
 */

const { describe, it, expect, beforeEach, afterEach, jest } = require('@jest/globals');

describe('11 Relationship Types - Comprehensive Testing', () => {
  let relationshipHandler;
  let mockNeo4jDriver;

  beforeEach(() => {
    mockNeo4jDriver = {
      session: jest.fn(() => ({
        run: jest.fn(),
        close: jest.fn()
      }))
    };

    relationshipHandler = {
      create_relationship: jest.fn(),
      calculate_initial_strength: jest.fn(),
      calculate_decay_rate: jest.fn()
    };
  });

  after Each(() => {
    jest.clearAllMocks();
  });

  // ==================== 1. KIND_OF (Taxonomy) ====================

  describe('KIND_OF Relationship - Taxonomy', () => {
    it('should create taxonomy relationship', async () => {
      const result = await relationshipHandler.create_relationship(
        'python',
        'programming_language',
        'KIND_OF',
        0.9,
        { category: 'taxonomy', direction: 'specialization' }
      );

      expect(result.relationship_type).toBe('KIND_OF');
      expect(result.strength).toBeCloseTo(0.81, 1); // 0.9 base * 0.9 confidence
      expect(result.decay_rate).toBe(0.005); // Slow decay for structural
    });

    it('should handle multiple taxonomy levels', async () => {
      const taxonomyChain = [
        ['labrador', 'dog', 0.95],
        ['dog', 'mammal', 0.9],
        ['mammal', 'animal', 0.9]
      ];

      for (const [specific, general, confidence] of taxonomyChain) {
        const result = await relationshipHandler.create_relationship(
          specific,
          general,
          'KIND_OF',
          confidence
        );

        expect(result.strength).toBeGreaterThan(0.8);
      }
    });

    it('should assign correct category metadata', async () => {
      const result = await relationshipHandler.create_relationship(
        'oak',
        'tree',
        'KIND_OF',
        0.92
      );

      expect(result.metadata.category).toBe('hierarchical');
      expect(result.metadata.relationship_type_category).toBe('hierarchical');
    });
  });

  // ==================== 2. PART_OF (Compositional) ====================

  describe('PART_OF Relationship - Compositional', () => {
    it('should create compositional relationship', async () => {
      const result = await relationshipHandler.create_relationship(
        'chapter',
        'book',
        'PART_OF',
        0.9,
        { category: 'compositional', direction: 'aggregation' }
      );

      expect(result.relationship_type).toBe('PART_OF');
      expect(result.strength).toBeCloseTo(0.81, 1);
      expect(result.decay_rate).toBe(0.005); // Slow decay
    });

    it('should handle complex compositions', async () => {
      const compositions = [
        ['wheel', 'car'],
        ['engine', 'car'],
        ['door', 'car'],
        ['seat', 'car']
      ];

      for (const [part, whole] of compositions) {
        const result = await relationshipHandler.create_relationship(
          part,
          whole,
          'PART_OF',
          0.85
        );

        expect(result.relationship_type).toBe('PART_OF');
      }
    });

    it('should support nested compositions', async () => {
      // Neuron part_of Brain, Brain part_of Nervous System
      const nested = [
        ['neuron', 'brain', 0.9],
        ['brain', 'nervous_system', 0.95]
      ];

      for (const [part, whole, confidence] of nested) {
        const result = await relationshipHandler.create_relationship(
          part,
          whole,
          'PART_OF',
          confidence
        );

        expect(result.strength).toBeGreaterThan(0.75);
      }
    });
  });

  // ==================== 3. PRECEDES (Temporal) ====================

  describe('PRECEDES Relationship - Temporal', () => {
    it('should create temporal sequence relationship', async () => {
      const result = await relationshipHandler.create_relationship(
        'planning',
        'implementation',
        'PRECEDES',
        0.8,
        { category: 'temporal', direction: 'sequence' }
      );

      expect(result.relationship_type).toBe('PRECEDES');
      expect(result.strength).toBeCloseTo(0.64, 1); // 0.8 base * 0.8 confidence
      expect(result.decay_rate).toBe(0.01); // Medium decay
    });

    it('should handle workflow sequences', async () => {
      const workflow = [
        ['requirements', 'design'],
        ['design', 'implementation'],
        ['implementation', 'testing'],
        ['testing', 'deployment']
      ];

      for (const [earlier, later] of workflow) {
        const result = await relationshipHandler.create_relationship(
          earlier,
          later,
          'PRECEDES',
          0.85
        );

        expect(result.metadata.category).toBe('temporal');
      }
    });
  });

  // ==================== 4. DEPENDS_ON (Dependency) ====================

  describe('DEPENDS_ON Relationship - Dependency', () => {
    it('should create dependency relationship', async () => {
      const result = await relationshipHandler.create_relationship(
        'advanced_math',
        'basic_math',
        'DEPENDS_ON',
        0.9,
        { category: 'dependency', direction: 'requirement' }
      );

      expect(result.relationship_type).toBe('DEPENDS_ON');
      expect(result.decay_rate).toBe(0.01); // Medium decay
    });

    it('should handle prerequisite chains', async () => {
      const prerequisites = [
        ['calculus', 'algebra', 0.95],
        ['linear_algebra', 'calculus', 0.9],
        ['deep_learning', 'linear_algebra', 0.85]
      ];

      for (const [dependent, dependency, confidence] of prerequisites) {
        const result = await relationshipHandler.create_relationship(
          dependent,
          dependency,
          'DEPENDS_ON',
          confidence
        );

        expect(result.strength).toBeGreaterThan(0.6);
      }
    });
  });

  // ==================== 5. SUPPORTS (Evidential Positive) ====================

  describe('SUPPORTS Relationship - Evidential Positive', () => {
    it('should create support evidence relationship', async () => {
      const result = await relationshipHandler.create_relationship(
        'experimental_data',
        'hypothesis',
        'SUPPORTS',
        0.75,
        { category: 'evidential', polarity: 'positive' }
      );

      expect(result.relationship_type).toBe('SUPPORTS');
      expect(result.strength).toBeCloseTo(0.525, 2); // 0.7 base * 0.75 confidence
      expect(result.decay_rate).toBe(0.01); // Medium decay
    });

    it('should handle multiple supporting evidence', async () => {
      const evidence = [
        ['study_1', 'theory_x', 0.8],
        ['study_2', 'theory_x', 0.75],
        ['observation', 'theory_x', 0.7]
      ];

      for (const [evidence_id, claim, confidence] of evidence) {
        const result = await relationshipHandler.create_relationship(
          evidence_id,
          claim,
          'SUPPORTS',
          confidence
        );

        expect(result.metadata.polarity).toBe('positive');
      }
    });
  });

  // ==================== 6. CONTRADICTS (Evidential Negative) ====================

  describe('CONTRADICTS Relationship - Evidential Negative', () => {
    it('should create contradiction relationship', async () => {
      const result = await relationshipHandler.create_relationship(
        'new_discovery',
        'old_theory',
        'CONTRADICTS',
        0.8,
        { category: 'evidential', polarity: 'negative' }
      );

      expect(result.relationship_type).toBe('CONTRADICTS');
      expect(result.metadata.polarity).toBe('negative');
      expect(result.decay_rate).toBe(0.01);
    });

    it('should handle conflicting evidence', async () => {
      const result1 = await relationshipHandler.create_relationship(
        'evidence_a',
        'claim',
        'SUPPORTS',
        0.7
      );

      const result2 = await relationshipHandler.create_relationship(
        'evidence_b',
        'claim',
        'CONTRADICTS',
        0.75
      );

      expect(result1.metadata.polarity).toBe('positive');
      expect(result2.metadata.polarity).toBe('negative');
    });
  });

  // ==================== 7. ANALOG_TO (Analogical) ====================

  describe('ANALOG_TO Relationship - Analogical', () => {
    it('should create analogy relationship', async () => {
      const result = await relationshipHandler.create_relationship(
        'brain',
        'computer',
        'ANALOG_TO',
        0.6,
        { category: 'analogical', bidirectional: true }
      );

      expect(result.relationship_type).toBe('ANALOG_TO');
      expect(result.strength).toBeCloseTo(0.36, 2); // 0.6 base * 0.6 confidence
      expect(result.decay_rate).toBe(0.02); // Fast decay for associative
    });

    it('should mark as bidirectional', async () => {
      const result = await relationshipHandler.create_relationship(
        'heart',
        'pump',
        'ANALOG_TO',
        0.7
      );

      expect(result.metadata.bidirectional).toBe(true);
    });
  });

  // ==================== 8. EXEMPLIFIES (Example) ====================

  describe('EXEMPLIFIES Relationship - Example', () => {
    it('should create exemplification relationship', async () => {
      const result = await relationshipHandler.create_relationship(
        'tesla_model_3',
        'electric_vehicle',
        'EXEMPLIFIES',
        0.65,
        { category: 'exemplification', direction: 'instantiation' }
      );

      expect(result.relationship_type).toBe('EXEMPLIFIES');
      expect(result.decay_rate).toBe(0.02); // Fast decay
    });

    it('should handle multiple examples', async () => {
      const examples = [
        ['golden_gate', 'bridge', 0.9],
        ['brooklyn_bridge', 'bridge', 0.85],
        ['tower_bridge', 'bridge', 0.8]
      ];

      for (const [example, concept, confidence] of examples) {
        const result = await relationshipHandler.create_relationship(
          example,
          concept,
          'EXEMPLIFIES',
          confidence
        );

        expect(result.metadata.category).toBe('analogical');
      }
    });
  });

  // ==================== 9. IMPLEMENTED_BY (Implementation) ====================

  describe('IMPLEMENTED_BY Relationship - Implementation', () => {
    it('should create implementation relationship', async () => {
      const result = await relationshipHandler.create_relationship(
        'sorting_algorithm',
        'quicksort_function',
        'IMPLEMENTED_BY',
        0.9,
        { category: 'implementation', direction: 'realization' }
      );

      expect(result.relationship_type).toBe('IMPLEMENTED_BY');
      expect(result.strength).toBeCloseTo(0.72, 2); // 0.8 base * 0.9 confidence
      expect(result.decay_rate).toBe(0.005); // Slow decay
    });

    it('should handle code-concept mappings', async () => {
      const implementations = [
        ['authentication', 'auth_service', 0.95],
        ['encryption', 'crypto_lib', 0.9],
        ['caching', 'redis_adapter', 0.85]
      ];

      for (const [concept, code, confidence] of implementations) {
        const result = await relationshipHandler.create_relationship(
          concept,
          code,
          'IMPLEMENTED_BY',
          confidence
        );

        expect(result.metadata.direction).toBe('realization');
      }
    });
  });

  // ==================== 10. MAPS_TO (Synonym/Alias) ====================

  describe('MAPS_TO Relationship - Synonym/Alias', () => {
    it('should create synonym mapping', async () => {
      const result = await relationshipHandler.create_relationship(
        'ml',
        'machine_learning',
        'MAPS_TO',
        0.95,
        { category: 'mapping', bidirectional: true }
      );

      expect(result.relationship_type).toBe('MAPS_TO');
      expect(result.decay_rate).toBe(0.005); // Slow decay
      expect(result.metadata.bidirectional).toBe(true);
    });

    it('should handle acronym mappings', async () => {
      const acronyms = [
        ['ai', 'artificial_intelligence', 0.98],
        ['nlp', 'natural_language_processing', 0.97],
        ['api', 'application_programming_interface', 0.99]
      ];

      for (const [acronym, fullForm, confidence] of acronyms) {
        const result = await relationshipHandler.create_relationship(
          acronym,
          fullForm,
          'MAPS_TO',
          confidence
        );

        expect(result.strength).toBeGreaterThan(0.75);
      }
    });
  });

  // ==================== 11. CO_OCCURS_WITH (Statistical) ====================

  describe('CO_OCCURS_WITH Relationship - Statistical', () => {
    it('should create co-occurrence relationship', async () => {
      const result = await relationshipHandler.create_relationship(
        'machine',
        'learning',
        'CO_OCCURS_WITH',
        0.5,
        { category: 'statistical', occurrence_count: 150, bidirectional: true }
      );

      expect(result.relationship_type).toBe('CO_OCCURS_WITH');
      expect(result.strength).toBeCloseTo(0.25, 2); // 0.5 base * 0.5 confidence
      expect(result.decay_rate).toBe(0.03); // Very fast decay
    });

    it('should track occurrence counts', async () => {
      const result = await relationshipHandler.create_relationship(
        'neural',
        'network',
        'CO_OCCURS_WITH',
        0.6,
        { occurrence_count: 200 }
      );

      expect(result.metadata.occurrence_count).toBe(200);
      expect(result.metadata.bidirectional).toBe(true);
    });

    it('should weaken with low occurrences', async () => {
      const lowOccurrence = await relationshipHandler.create_relationship(
        'rare_term_a',
        'rare_term_b',
        'CO_OCCURS_WITH',
        0.4,
        { occurrence_count: 3 }
      );

      expect(lowOccurrence.strength).toBeLessThan(0.3);
    });
  });

  // ==================== Cross-Type Integration Tests ====================

  describe('Relationship Type Integration', () => {
    it('should handle multiple relationship types between same concepts', async () => {
      const concept1 = 'python';
      const concept2 = 'programming';

      const kindOf = await relationshipHandler.create_relationship(
        concept1, concept2, 'KIND_OF', 0.9
      );

      const exemplifies = await relationshipHandler.create_relationship(
        concept1, concept2, 'EXEMPLIFIES', 0.7
      );

      expect(kindOf.relationship_type).toBe('KIND_OF');
      expect(exemplifies.relationship_type).toBe('EXEMPLIFIES');
      expect(kindOf.strength).toBeGreaterThan(exemplifies.strength);
    });

    it('should correctly categorize all relationship types', async () => {
      const relationships = [
        { type: 'KIND_OF', category: 'hierarchical' },
        { type: 'PART_OF', category: 'hierarchical' },
        { type: 'PRECEDES', category: 'sequential' },
        { type: 'DEPENDS_ON', category: 'dependency' },
        { type: 'SUPPORTS', category: 'evidential' },
        { type: 'CONTRADICTS', category: 'evidential' },
        { type: 'ANALOG_TO', category: 'analogical' },
        { type: 'EXEMPLIFIES', category: 'analogical' },
        { type: 'IMPLEMENTED_BY', category: 'implementation' },
        { type: 'MAPS_TO', category: 'implementation' },
        { type: 'CO_OCCURS_WITH', category: 'statistical' }
      ];

      for (const { type, category } of relationships) {
        const result = await relationshipHandler.create_relationship(
          'a', 'b', type, 0.7
        );

        expect(result.metadata.relationship_type_category).toBe(category);
      }
    });

    it('should apply correct decay rates for all types', async () => {
      const expected_decays = {
        KIND_OF: 0.005,
        PART_OF: 0.005,
        PRECEDES: 0.01,
        DEPENDS_ON: 0.01,
        SUPPORTS: 0.01,
        CONTRADICTS: 0.01,
        ANALOG_TO: 0.02,
        EXEMPLIFIES: 0.02,
        IMPLEMENTED_BY: 0.005,
        MAPS_TO: 0.005,
        CO_OCCURS_WITH: 0.03
      };

      for (const [type, expectedDecay] of Object.entries(expected_decays)) {
        const result = await relationshipHandler.create_relationship(
          'x', 'y', type, 0.8
        );

        expect(result.decay_rate).toBe(expectedDecay);
      }
    });
  });
});
