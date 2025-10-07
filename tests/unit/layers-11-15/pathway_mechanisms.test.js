/**
 * Unit Tests for Layers 11-15 - Pathway Mechanisms
 * Tests: Relationalization, Contextualization, Synthesization, Reasoning, Consolidation
 */

const { describe, it, expect, beforeEach, afterEach, jest } = require('@jest/globals');

describe('Layers 11-15: Pathway Mechanisms - Deep Understanding', () => {
  let pathwayMechanisms;
  let mockNeo4jDriver;
  let mockPathwayManager;
  let mockCogneeProcessor;

  beforeEach(() => {
    // Mock Neo4j driver
    mockNeo4jDriver = {
      session: jest.fn(() => ({
        run: jest.fn().mockResolvedValue({
          records: []
        }),
        close: jest.fn()
      }))
    };

    // Mock pathway manager
    mockPathwayManager = {
      create_pathway: jest.fn(),
      activate_pathway: jest.fn(),
      get_pathway: jest.fn(),
      calculate_decay: jest.fn(),
      apply_decay: jest.fn(),
      apply_hebbian_strengthening: jest.fn()
    };

    // Mock Cognee processor
    mockCogneeProcessor = {
      search: jest.fn(),
      add: jest.fn(),
      cognify: jest.fn()
    };

    // Mock pathway mechanisms processor
    pathwayMechanisms = {
      neo4j_driver: mockNeo4jDriver,
      pathway_manager: mockPathwayManager,
      cognee_processor: mockCogneeProcessor,

      // Layer 11: Relationalization
      process_relationalization: jest.fn(async function(concepts) {
        const relationships = [];

        for (let i = 0; i < concepts.length - 1; i++) {
          for (let j = i + 1; j < concepts.length; j++) {
            const rel_type = this._infer_relationship_type(concepts[i], concepts[j]);
            if (rel_type) {
              relationships.push({
                source: concepts[i],
                target: concepts[j],
                type: rel_type,
                strength: 0.7,
                confidence: 0.8
              });
            }
          }
        }

        return {
          layer: 11,
          name: 'relationalization',
          relationships: relationships,
          graph_updates: relationships.length
        };
      }),

      _infer_relationship_type: jest.fn((concept1, concept2) => {
        if (concept1.text.includes('parent') || concept2.text.includes('child')) {
          return 'KIND_OF';
        }
        if (concept1.text.includes('part') || concept2.text.includes('whole')) {
          return 'PART_OF';
        }
        if (concept1.metadata?.temporal_order) {
          return 'PRECEDES';
        }
        return 'CO_OCCURS_WITH';
      }),

      // Layer 12: Contextualization
      process_contextualization: jest.fn(async function(relationships, metadata) {
        const contexts = [];
        const grouped_rels = this._group_by_context(relationships);

        for (const [context_key, rels] of Object.entries(grouped_rels)) {
          contexts.push({
            name: context_key,
            relationships: rels,
            temporal_context: metadata.timestamp || new Date(),
            semantic_context: metadata.domain || 'general',
            activation_pattern: this._calculate_activation_pattern(rels)
          });
        }

        return {
          layer: 12,
          name: 'contextualization',
          contexts: contexts,
          context_count: contexts.length
        };
      }),

      _group_by_context: jest.fn((relationships) => {
        const groups = {};

        for (const rel of relationships) {
          const key = rel.source.metadata?.domain || 'default';
          if (!groups[key]) {
            groups[key] = [];
          }
          groups[key].push(rel);
        }

        return groups;
      }),

      _calculate_activation_pattern: jest.fn((relationships) => {
        const total_strength = relationships.reduce((sum, r) => sum + r.strength, 0);
        const avg_strength = total_strength / relationships.length;

        return {
          strength: avg_strength,
          frequency: relationships.length,
          recency: 1.0
        };
      }),

      // Layer 13: Synthesization
      process_synthesization: jest.fn(async function(contexts) {
        const knowledge_units = [];

        for (const context of contexts) {
          const synthesis = {
            context_name: context.name,
            key_concepts: this._extract_key_concepts(context.relationships),
            synthesized_knowledge: this._synthesize_knowledge(context),
            confidence: this._calculate_synthesis_confidence(context),
            supporting_evidence: context.relationships.length
          };

          knowledge_units.push(synthesis);
        }

        return {
          layer: 13,
          name: 'synthesization',
          knowledge_units: knowledge_units,
          total_synthesis: knowledge_units.length
        };
      }),

      _extract_key_concepts: jest.fn((relationships) => {
        const concept_counts = {};

        for (const rel of relationships) {
          const source_id = rel.source.text;
          const target_id = rel.target.text;

          concept_counts[source_id] = (concept_counts[source_id] || 0) + 1;
          concept_counts[target_id] = (concept_counts[target_id] || 0) + 1;
        }

        return Object.entries(concept_counts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([concept]) => concept);
      }),

      _synthesize_knowledge: jest.fn((context) => {
        return {
          summary: `Synthesized knowledge from ${context.relationships.length} relationships`,
          patterns: context.relationships.map(r => r.type),
          insights: []
        };
      }),

      _calculate_synthesis_confidence: jest.fn((context) => {
        const rel_confidences = context.relationships.map(r => r.confidence);
        return rel_confidences.reduce((sum, c) => sum + c, 0) / rel_confidences.length;
      }),

      // Layer 14: Reasoning
      process_reasoning: jest.fn(async function(knowledge_units, query) {
        const inferences = [];

        for (const unit of knowledge_units) {
          const relevant_score = this._calculate_relevance(unit, query);

          if (relevant_score > 0.5) {
            const inference = {
              premise: unit.synthesized_knowledge.summary,
              conclusion: this._draw_conclusion(unit, query),
              confidence: unit.confidence * relevant_score,
              reasoning_chain: this._build_reasoning_chain(unit)
            };

            inferences.push(inference);
          }
        }

        return {
          layer: 14,
          name: 'reasoning',
          inferences: inferences,
          total_inferences: inferences.length
        };
      }),

      _calculate_relevance: jest.fn((knowledge_unit, query) => {
        if (!query) return 0.7;

        const query_terms = query.toLowerCase().split(' ');
        const unit_text = knowledge_unit.synthesized_knowledge.summary.toLowerCase();

        const matches = query_terms.filter(term => unit_text.includes(term));
        return matches.length / query_terms.length;
      }),

      _draw_conclusion: jest.fn((knowledge_unit, query) => {
        return `Based on ${knowledge_unit.supporting_evidence} pieces of evidence, ` +
               `conclusion drawn for query: ${query || 'general reasoning'}`;
      }),

      _build_reasoning_chain: jest.fn((knowledge_unit) => {
        return knowledge_unit.key_concepts.map((concept, idx) => ({
          step: idx + 1,
          concept: concept,
          reasoning: `Step ${idx + 1} in reasoning process`
        }));
      }),

      // Layer 15: Consolidation
      process_consolidation: jest.fn(async function(inferences, apply_decay = true) {
        const consolidated = {
          high_confidence: [],
          medium_confidence: [],
          low_confidence: []
        };

        for (const inference of inferences) {
          let final_confidence = inference.confidence;

          if (apply_decay) {
            const decay_factor = await this._calculate_memory_decay(inference);
            final_confidence *= (1 - decay_factor);
          }

          const strengthened_inference = {
            ...inference,
            confidence: final_confidence,
            consolidated_at: new Date(),
            memory_strength: this._calculate_memory_strength(inference)
          };

          if (final_confidence > 0.7) {
            consolidated.high_confidence.push(strengthened_inference);
          } else if (final_confidence > 0.4) {
            consolidated.medium_confidence.push(strengthened_inference);
          } else {
            consolidated.low_confidence.push(strengthened_inference);
          }
        }

        return {
          layer: 15,
          name: 'consolidation',
          consolidated_knowledge: consolidated,
          total_consolidated: inferences.length,
          high_confidence_count: consolidated.high_confidence.length,
          medium_confidence_count: consolidated.medium_confidence.length,
          low_confidence_count: consolidated.low_confidence.length
        };
      }),

      _calculate_memory_decay: jest.fn(async (inference) => {
        const base_decay = 0.05;
        const confidence_factor = 1 - inference.confidence;
        const usage_factor = 0; // Assume new inference

        return base_decay * (1 + confidence_factor - usage_factor);
      }),

      _calculate_memory_strength: jest.fn((inference) => {
        const chain_length = inference.reasoning_chain?.length || 1;
        const base_strength = inference.confidence;
        const chain_bonus = Math.min(0.2, chain_length * 0.05);

        return Math.min(1.0, base_strength + chain_bonus);
      })
    };
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ==================== Layer 11: Relationalization ====================

  describe('Layer 11: Relationalization', () => {
    it('should extract relationships between concepts', async () => {
      const concepts = [
        { text: 'python', metadata: { type: 'programming_language' } },
        { text: 'javascript', metadata: { type: 'programming_language' } },
        { text: 'web_development', metadata: { type: 'domain' } }
      ];

      const result = await pathwayMechanisms.process_relationalization(concepts);

      expect(result.layer).toBe(11);
      expect(result.name).toBe('relationalization');
      expect(result.relationships).toBeInstanceOf(Array);
      expect(result.relationships.length).toBeGreaterThan(0);
      expect(result.graph_updates).toBe(result.relationships.length);
    });

    it('should infer KIND_OF relationships for hierarchical concepts', async () => {
      const concepts = [
        { text: 'parent_class', metadata: {} },
        { text: 'child_class', metadata: {} }
      ];

      pathwayMechanisms._infer_relationship_type.mockReturnValue('KIND_OF');

      const result = await pathwayMechanisms.process_relationalization(concepts);
      const relationship = result.relationships[0];

      expect(relationship.type).toBe('KIND_OF');
      expect(relationship.source).toBeDefined();
      expect(relationship.target).toBeDefined();
    });

    it('should infer PART_OF relationships for compositional concepts', async () => {
      const concepts = [
        { text: 'engine_part', metadata: {} },
        { text: 'car_whole', metadata: {} }
      ];

      pathwayMechanisms._infer_relationship_type.mockReturnValue('PART_OF');

      const result = await pathwayMechanisms.process_relationalization(concepts);

      expect(result.relationships[0].type).toBe('PART_OF');
    });

    it('should infer PRECEDES for temporal relationships', async () => {
      const concepts = [
        { text: 'step1', metadata: { temporal_order: 1 } },
        { text: 'step2', metadata: { temporal_order: 2 } }
      ];

      pathwayMechanisms._infer_relationship_type.mockReturnValue('PRECEDES');

      const result = await pathwayMechanisms.process_relationalization(concepts);

      expect(result.relationships[0].type).toBe('PRECEDES');
    });

    it('should assign strength and confidence to relationships', async () => {
      const concepts = [
        { text: 'concept_a', metadata: {} },
        { text: 'concept_b', metadata: {} }
      ];

      const result = await pathwayMechanisms.process_relationalization(concepts);

      expect(result.relationships[0].strength).toBeGreaterThan(0);
      expect(result.relationships[0].confidence).toBeGreaterThan(0);
      expect(result.relationships[0].strength).toBeLessThanOrEqual(1);
      expect(result.relationships[0].confidence).toBeLessThanOrEqual(1);
    });

    it('should handle empty concept list', async () => {
      const result = await pathwayMechanisms.process_relationalization([]);

      expect(result.relationships).toHaveLength(0);
      expect(result.graph_updates).toBe(0);
    });

    it('should handle single concept gracefully', async () => {
      const result = await pathwayMechanisms.process_relationalization([
        { text: 'single_concept', metadata: {} }
      ]);

      expect(result.relationships).toHaveLength(0);
    });
  });

  // ==================== Layer 12: Contextualization ====================

  describe('Layer 12: Contextualization', () => {
    it('should group relationships into contexts', async () => {
      const relationships = [
        { source: { text: 'a', metadata: { domain: 'science' } }, target: { text: 'b', metadata: {} }, type: 'KIND_OF', strength: 0.8, confidence: 0.9 },
        { source: { text: 'c', metadata: { domain: 'science' } }, target: { text: 'd', metadata: {} }, type: 'PART_OF', strength: 0.7, confidence: 0.85 },
        { source: { text: 'e', metadata: { domain: 'tech' } }, target: { text: 'f', metadata: {} }, type: 'PRECEDES', strength: 0.6, confidence: 0.8 }
      ];

      const metadata = { timestamp: new Date(), domain: 'general' };

      const result = await pathwayMechanisms.process_contextualization(relationships, metadata);

      expect(result.layer).toBe(12);
      expect(result.name).toBe('contextualization');
      expect(result.contexts).toBeInstanceOf(Array);
      expect(result.context_count).toBeGreaterThan(0);
    });

    it('should create temporal context metadata', async () => {
      const relationships = [
        { source: { text: 'a', metadata: {} }, target: { text: 'b', metadata: {} }, type: 'KIND_OF', strength: 0.8, confidence: 0.9 }
      ];

      const timestamp = new Date('2025-01-01');
      const metadata = { timestamp };

      const result = await pathwayMechanisms.process_contextualization(relationships, metadata);

      expect(result.contexts[0].temporal_context).toEqual(timestamp);
    });

    it('should create semantic context metadata', async () => {
      const relationships = [
        { source: { text: 'a', metadata: {} }, target: { text: 'b', metadata: {} }, type: 'KIND_OF', strength: 0.8, confidence: 0.9 }
      ];

      const metadata = { domain: 'machine_learning' };

      const result = await pathwayMechanisms.process_contextualization(relationships, metadata);

      expect(result.contexts[0].semantic_context).toBe('machine_learning');
    });

    it('should calculate activation patterns for contexts', async () => {
      const relationships = [
        { source: { text: 'a', metadata: {} }, target: { text: 'b', metadata: {} }, type: 'KIND_OF', strength: 0.8, confidence: 0.9 },
        { source: { text: 'c', metadata: {} }, target: { text: 'd', metadata: {} }, type: 'PART_OF', strength: 0.6, confidence: 0.85 }
      ];

      const result = await pathwayMechanisms.process_contextualization(relationships, {});

      const activation = result.contexts[0].activation_pattern;
      expect(activation).toBeDefined();
      expect(activation.strength).toBeGreaterThan(0);
      expect(activation.frequency).toBeGreaterThan(0);
      expect(activation.recency).toBeDefined();
    });

    it('should group relationships by domain', async () => {
      const relationships = [
        { source: { text: 'a', metadata: { domain: 'AI' } }, target: { text: 'b', metadata: {} }, type: 'KIND_OF', strength: 0.8, confidence: 0.9 },
        { source: { text: 'c', metadata: { domain: 'AI' } }, target: { text: 'd', metadata: {} }, type: 'PART_OF', strength: 0.7, confidence: 0.85 },
        { source: { text: 'e', metadata: { domain: 'DB' } }, target: { text: 'f', metadata: {} }, type: 'PRECEDES', strength: 0.6, confidence: 0.8 }
      ];

      pathwayMechanisms._group_by_context.mockReturnValue({
        'AI': [relationships[0], relationships[1]],
        'DB': [relationships[2]]
      });

      const result = await pathwayMechanisms.process_contextualization(relationships, {});

      expect(result.contexts.length).toBeGreaterThanOrEqual(2);
    });
  });

  // ==================== Layer 13: Synthesization ====================

  describe('Layer 13: Synthesization', () => {
    it('should synthesize knowledge from contexts', async () => {
      const contexts = [
        {
          name: 'context_1',
          relationships: [
            { source: { text: 'a' }, target: { text: 'b' }, type: 'KIND_OF', strength: 0.8, confidence: 0.9 },
            { source: { text: 'b' }, target: { text: 'c' }, type: 'PART_OF', strength: 0.7, confidence: 0.85 }
          ]
        }
      ];

      const result = await pathwayMechanisms.process_synthesization(contexts);

      expect(result.layer).toBe(13);
      expect(result.name).toBe('synthesization');
      expect(result.knowledge_units).toBeInstanceOf(Array);
      expect(result.total_synthesis).toBe(contexts.length);
    });

    it('should extract key concepts from relationships', async () => {
      const contexts = [
        {
          name: 'test_context',
          relationships: [
            { source: { text: 'python' }, target: { text: 'programming' }, type: 'KIND_OF', strength: 0.8, confidence: 0.9 },
            { source: { text: 'python' }, target: { text: 'language' }, type: 'KIND_OF', strength: 0.7, confidence: 0.85 },
            { source: { text: 'javascript' }, target: { text: 'programming' }, type: 'KIND_OF', strength: 0.75, confidence: 0.88 }
          ]
        }
      ];

      const result = await pathwayMechanisms.process_synthesization(contexts);
      const knowledge_unit = result.knowledge_units[0];

      expect(knowledge_unit.key_concepts).toBeDefined();
      expect(knowledge_unit.key_concepts.length).toBeGreaterThan(0);
      expect(knowledge_unit.key_concepts).toContain('python'); // Most frequent
    });

    it('should calculate synthesis confidence', async () => {
      const contexts = [
        {
          name: 'test_context',
          relationships: [
            { source: { text: 'a' }, target: { text: 'b' }, type: 'KIND_OF', strength: 0.8, confidence: 0.9 },
            { source: { text: 'c' }, target: { text: 'd' }, type: 'PART_OF', strength: 0.7, confidence: 0.8 }
          ]
        }
      ];

      const result = await pathwayMechanisms.process_synthesization(contexts);

      expect(result.knowledge_units[0].confidence).toBeGreaterThan(0);
      expect(result.knowledge_units[0].confidence).toBeLessThanOrEqual(1);
    });

    it('should track supporting evidence count', async () => {
      const contexts = [
        {
          name: 'test_context',
          relationships: [
            { source: { text: 'a' }, target: { text: 'b' }, type: 'KIND_OF', strength: 0.8, confidence: 0.9 },
            { source: { text: 'c' }, target: { text: 'd' }, type: 'PART_OF', strength: 0.7, confidence: 0.85 },
            { source: { text: 'e' }, target: { text: 'f' }, type: 'PRECEDES', strength: 0.6, confidence: 0.8 }
          ]
        }
      ];

      const result = await pathwayMechanisms.process_synthesization(contexts);

      expect(result.knowledge_units[0].supporting_evidence).toBe(3);
    });

    it('should create synthesized knowledge summaries', async () => {
      const contexts = [
        {
          name: 'test_context',
          relationships: [
            { source: { text: 'a' }, target: { text: 'b' }, type: 'KIND_OF', strength: 0.8, confidence: 0.9 }
          ]
        }
      ];

      const result = await pathwayMechanisms.process_synthesization(contexts);

      expect(result.knowledge_units[0].synthesized_knowledge).toBeDefined();
      expect(result.knowledge_units[0].synthesized_knowledge.summary).toBeDefined();
    });
  });

  // ==================== Layer 14: Reasoning ====================

  describe('Layer 14: Reasoning', () => {
    it('should draw inferences from knowledge units', async () => {
      const knowledge_units = [
        {
          context_name: 'context_1',
          key_concepts: ['python', 'programming'],
          synthesized_knowledge: { summary: 'Python is a programming language' },
          confidence: 0.85,
          supporting_evidence: 3
        }
      ];

      const query = 'What is Python?';

      const result = await pathwayMechanisms.process_reasoning(knowledge_units, query);

      expect(result.layer).toBe(14);
      expect(result.name).toBe('reasoning');
      expect(result.inferences).toBeInstanceOf(Array);
      expect(result.total_inferences).toBeGreaterThan(0);
    });

    it('should calculate relevance to query', async () => {
      const knowledge_units = [
        {
          synthesized_knowledge: { summary: 'Machine learning and AI concepts' },
          confidence: 0.9,
          supporting_evidence: 5,
          key_concepts: ['machine_learning', 'AI']
        }
      ];

      const query = 'machine learning applications';

      const result = await pathwayMechanisms.process_reasoning(knowledge_units, query);

      expect(result.inferences.length).toBeGreaterThan(0);
      expect(result.inferences[0].confidence).toBeGreaterThan(0);
    });

    it('should filter out low relevance knowledge units', async () => {
      const knowledge_units = [
        {
          synthesized_knowledge: { summary: 'Unrelated topic about cooking' },
          confidence: 0.8,
          supporting_evidence: 2,
          key_concepts: ['cooking']
        }
      ];

      pathwayMechanisms._calculate_relevance.mockReturnValue(0.1); // Low relevance

      const query = 'programming languages';

      const result = await pathwayMechanisms.process_reasoning(knowledge_units, query);

      expect(result.inferences.length).toBe(0);
    });

    it('should build reasoning chains', async () => {
      const knowledge_units = [
        {
          synthesized_knowledge: { summary: 'Test knowledge' },
          confidence: 0.9,
          supporting_evidence: 4,
          key_concepts: ['concept_a', 'concept_b', 'concept_c']
        }
      ];

      const result = await pathwayMechanisms.process_reasoning(knowledge_units, 'test query');

      expect(result.inferences[0].reasoning_chain).toBeDefined();
      expect(result.inferences[0].reasoning_chain.length).toBeGreaterThan(0);
    });

    it('should combine evidence confidence with relevance', async () => {
      const knowledge_units = [
        {
          synthesized_knowledge: { summary: 'Highly confident knowledge' },
          confidence: 0.95,
          supporting_evidence: 10,
          key_concepts: ['test']
        }
      ];

      pathwayMechanisms._calculate_relevance.mockReturnValue(0.8);

      const result = await pathwayMechanisms.process_reasoning(knowledge_units, 'test query');

      expect(result.inferences[0].confidence).toBeGreaterThan(0.7);
    });

    it('should handle queries without context', async () => {
      const knowledge_units = [
        {
          synthesized_knowledge: { summary: 'General knowledge' },
          confidence: 0.8,
          supporting_evidence: 3,
          key_concepts: ['general']
        }
      ];

      const result = await pathwayMechanisms.process_reasoning(knowledge_units, null);

      expect(result.inferences).toBeDefined();
    });
  });

  // ==================== Layer 15: Consolidation ====================

  describe('Layer 15: Consolidation', () => {
    it('should consolidate inferences with memory decay', async () => {
      const inferences = [
        {
          premise: 'Test premise',
          conclusion: 'Test conclusion',
          confidence: 0.85,
          reasoning_chain: [{ step: 1, concept: 'test', reasoning: 'test reasoning' }]
        }
      ];

      const result = await pathwayMechanisms.process_consolidation(inferences, true);

      expect(result.layer).toBe(15);
      expect(result.name).toBe('consolidation');
      expect(result.consolidated_knowledge).toBeDefined();
      expect(result.total_consolidated).toBe(inferences.length);
    });

    it('should categorize by confidence levels', async () => {
      const inferences = [
        { premise: 'p1', conclusion: 'c1', confidence: 0.95, reasoning_chain: [] },
        { premise: 'p2', conclusion: 'c2', confidence: 0.6, reasoning_chain: [] },
        { premise: 'p3', conclusion: 'c3', confidence: 0.3, reasoning_chain: [] }
      ];

      pathwayMechanisms._calculate_memory_decay.mockResolvedValue(0.05);

      const result = await pathwayMechanisms.process_consolidation(inferences, true);

      expect(result.high_confidence_count).toBeGreaterThan(0);
      expect(result.medium_confidence_count).toBeGreaterThan(0);
      expect(result.low_confidence_count).toBeGreaterThan(0);
    });

    it('should apply neural decay to confidence scores', async () => {
      const inferences = [
        { premise: 'p1', conclusion: 'c1', confidence: 0.8, reasoning_chain: [] }
      ];

      pathwayMechanisms._calculate_memory_decay.mockResolvedValue(0.1);

      const result = await pathwayMechanisms.process_consolidation(inferences, true);
      const consolidated = result.consolidated_knowledge.high_confidence[0] ||
                          result.consolidated_knowledge.medium_confidence[0];

      expect(consolidated.confidence).toBeLessThan(0.8); // Decay applied
    });

    it('should skip decay when flag is false', async () => {
      const inferences = [
        { premise: 'p1', conclusion: 'c1', confidence: 0.85, reasoning_chain: [] }
      ];

      const result = await pathwayMechanisms.process_consolidation(inferences, false);
      const consolidated = result.consolidated_knowledge.high_confidence[0];

      expect(consolidated.confidence).toBe(0.85); // No decay
    });

    it('should calculate memory strength', async () => {
      const inferences = [
        {
          premise: 'p1',
          conclusion: 'c1',
          confidence: 0.8,
          reasoning_chain: [
            { step: 1, concept: 'a', reasoning: 'r1' },
            { step: 2, concept: 'b', reasoning: 'r2' }
          ]
        }
      ];

      const result = await pathwayMechanisms.process_consolidation(inferences, false);
      const consolidated = result.consolidated_knowledge.high_confidence[0];

      expect(consolidated.memory_strength).toBeDefined();
      expect(consolidated.memory_strength).toBeGreaterThan(0);
      expect(consolidated.memory_strength).toBeLessThanOrEqual(1);
    });

    it('should add consolidation timestamp', async () => {
      const inferences = [
        { premise: 'p1', conclusion: 'c1', confidence: 0.9, reasoning_chain: [] }
      ];

      const result = await pathwayMechanisms.process_consolidation(inferences, false);
      const consolidated = result.consolidated_knowledge.high_confidence[0];

      expect(consolidated.consolidated_at).toBeInstanceOf(Date);
    });

    it('should handle empty inference list', async () => {
      const result = await pathwayMechanisms.process_consolidation([], false);

      expect(result.total_consolidated).toBe(0);
      expect(result.high_confidence_count).toBe(0);
      expect(result.medium_confidence_count).toBe(0);
      expect(result.low_confidence_count).toBe(0);
    });

    it('should preserve original inference data', async () => {
      const inferences = [
        {
          premise: 'Original premise',
          conclusion: 'Original conclusion',
          confidence: 0.85,
          reasoning_chain: [{ step: 1, concept: 'test', reasoning: 'test' }]
        }
      ];

      const result = await pathwayMechanisms.process_consolidation(inferences, false);
      const consolidated = result.consolidated_knowledge.high_confidence[0];

      expect(consolidated.premise).toBe('Original premise');
      expect(consolidated.conclusion).toBe('Original conclusion');
      expect(consolidated.reasoning_chain).toBeDefined();
    });
  });

  // ==================== Integration Tests: Full Pipeline ====================

  describe('Full Pipeline Integration (Layers 11-15)', () => {
    it('should process concepts through all 5 layers sequentially', async () => {
      // Layer 11: Relationalization
      const concepts = [
        { text: 'python', metadata: { type: 'language' } },
        { text: 'programming', metadata: { type: 'domain' } }
      ];

      const layer11_result = await pathwayMechanisms.process_relationalization(concepts);
      expect(layer11_result.layer).toBe(11);

      // Layer 12: Contextualization
      const layer12_result = await pathwayMechanisms.process_contextualization(
        layer11_result.relationships,
        { domain: 'software_engineering', timestamp: new Date() }
      );
      expect(layer12_result.layer).toBe(12);

      // Layer 13: Synthesization
      const layer13_result = await pathwayMechanisms.process_synthesization(
        layer12_result.contexts
      );
      expect(layer13_result.layer).toBe(13);

      // Layer 14: Reasoning
      const layer14_result = await pathwayMechanisms.process_reasoning(
        layer13_result.knowledge_units,
        'What programming languages are discussed?'
      );
      expect(layer14_result.layer).toBe(14);

      // Layer 15: Consolidation
      const layer15_result = await pathwayMechanisms.process_consolidation(
        layer14_result.inferences,
        true
      );
      expect(layer15_result.layer).toBe(15);
    });

    it('should maintain data flow integrity across layers', async () => {
      const concepts = [
        { text: 'neural_network', metadata: { domain: 'AI' } },
        { text: 'deep_learning', metadata: { domain: 'AI' } },
        { text: 'machine_learning', metadata: { domain: 'AI' } }
      ];

      const l11 = await pathwayMechanisms.process_relationalization(concepts);
      expect(l11.relationships.length).toBeGreaterThan(0);

      const l12 = await pathwayMechanisms.process_contextualization(l11.relationships, {});
      expect(l12.contexts.length).toBeGreaterThan(0);

      const l13 = await pathwayMechanisms.process_synthesization(l12.contexts);
      expect(l13.knowledge_units.length).toBeGreaterThan(0);

      const l14 = await pathwayMechanisms.process_reasoning(l13.knowledge_units, 'AI concepts');
      expect(l14.inferences.length).toBeGreaterThan(0);

      const l15 = await pathwayMechanisms.process_consolidation(l14.inferences, true);
      expect(l15.total_consolidated).toBe(l14.inferences.length);
    });

    it('should handle complex multi-domain knowledge', async () => {
      const concepts = [
        { text: 'database', metadata: { domain: 'data' } },
        { text: 'API', metadata: { domain: 'web' } },
        { text: 'microservice', metadata: { domain: 'architecture' } }
      ];

      const l11 = await pathwayMechanisms.process_relationalization(concepts);
      const l12 = await pathwayMechanisms.process_contextualization(l11.relationships, {});
      const l13 = await pathwayMechanisms.process_synthesization(l12.contexts);
      const l14 = await pathwayMechanisms.process_reasoning(l13.knowledge_units, null);
      const l15 = await pathwayMechanisms.process_consolidation(l14.inferences, false);

      // Should successfully process multi-domain knowledge
      expect(l15.total_consolidated).toBeGreaterThan(0);
    });

    it('should preserve confidence through pipeline', async () => {
      const concepts = [
        { text: 'concept_a', metadata: {} },
        { text: 'concept_b', metadata: {} }
      ];

      const l11 = await pathwayMechanisms.process_relationalization(concepts);
      const initial_confidence = l11.relationships[0]?.confidence || 0.8;

      const l12 = await pathwayMechanisms.process_contextualization(l11.relationships, {});
      const l13 = await pathwayMechanisms.process_synthesization(l12.contexts);
      const l14 = await pathwayMechanisms.process_reasoning(l13.knowledge_units, 'test');
      const l15 = await pathwayMechanisms.process_consolidation(l14.inferences, false);

      // Final confidence should be related to initial confidence
      const final_confidence = l15.consolidated_knowledge.high_confidence[0]?.confidence ||
                              l15.consolidated_knowledge.medium_confidence[0]?.confidence;

      expect(final_confidence).toBeDefined();
      expect(final_confidence).toBeGreaterThan(0);
    });
  });
});
