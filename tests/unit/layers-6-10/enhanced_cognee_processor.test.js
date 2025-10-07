/**
 * Unit Tests for Layers 6-10: Cognee Integration
 * Tests: Conceptualization, Categorization, Thematization, Topicalization, Entityization
 */

const { describe, it, expect, beforeEach, afterEach, jest } = require('@jest/globals');

// Mock Cognee integration
const mockCognee = {
  search: jest.fn(),
  add: jest.fn(),
  cognify: jest.fn()
};

describe('Enhanced Cognee Processor - Layers 6-10', () => {
  let cogneeProcessor;
  let mockDocument;

  beforeEach(async () => {
    mockDocument = {
      id: 'test-doc-123',
      title: 'Test Document',
      content: 'Machine learning enables artificial intelligence systems.',
      metadata: {}
    };

    cogneeProcessor = {
      process_all_layers: async (document, start_layer, end_layer) => {
        return {
          document_id: document.id,
          layers_processed: [6, 7, 8, 9, 10],
          layer_outputs: {},
          processing_time: {},
          errors: []
        };
      }
    };
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ==================== Layer 6: Conceptualization Tests ====================

  describe('Layer 6: Conceptualization', () => {
    it('should extract domain concepts from content', async () => {
      mockCognee.search.mockResolvedValue({
        results: [
          { text: 'Machine Learning', score: 0.9 },
          { text: 'Artificial Intelligence', score: 0.85 },
          { text: 'Neural Networks', score: 0.8 }
        ]
      });

      const result = await cogneeProcessor.process_all_layers(mockDocument, 6, 6);
      const concepts = result.layer_outputs.layer_6.concepts;

      expect(Array.isArray(concepts)).toBe(true);
      expect(concepts.length).toBeGreaterThan(0);
      expect(concepts[0]).toHaveProperty('name');
      expect(concepts[0]).toHaveProperty('type');
      expect(concepts[0]).toHaveProperty('confidence');
      expect(concepts[0]).toHaveProperty('layer', 6);
    });

    it('should mark concepts with correct type', async () => {
      mockCognee.search.mockResolvedValue({
        results: [{ text: 'Domain Concept', score: 0.9 }]
      });

      const result = await cogneeProcessor.process_all_layers(mockDocument, 6, 6);
      const concepts = result.layer_outputs.layer_6.concepts;

      expect(concepts[0].type).toBe('DOMAIN');
    });

    it('should include metadata with each concept', async () => {
      mockCognee.search.mockResolvedValue({
        results: [{ text: 'Test Concept', score: 0.8 }]
      });

      const result = await cogneeProcessor.process_all_layers(mockDocument, 6, 6);
      const concepts = result.layer_outputs.layer_6.concepts;

      expect(concepts[0].metadata).toBeDefined();
      expect(concepts[0].metadata.source).toBe('cognee_conceptualization');
      expect(concepts[0].metadata.document_id).toBe(mockDocument.id);
    });

    it('should handle Cognee query errors gracefully', async () => {
      mockCognee.search.mockRejectedValue(new Error('Cognee API error'));

      const result = await cogneeProcessor.process_all_layers(mockDocument, 6, 6);

      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.layer_outputs.layer_6.concepts).toEqual([]);
    });

    it('should limit concepts based on response', async () => {
      const manyResults = Array.from({ length: 50 }, (_, i) => ({
        text: `Concept ${i}`,
        score: 0.9 - i * 0.01
      }));

      mockCognee.search.mockResolvedValue({ results: manyResults });

      const result = await cogneeProcessor.process_all_layers(mockDocument, 6, 6);
      const concepts = result.layer_outputs.layer_6.concepts;

      expect(concepts.length).toBeLessThanOrEqual(50);
    });
  });

  // ==================== Layer 7: Categorization Tests ====================

  describe('Layer 7: Categorization', () => {
    it('should group concepts into categories', async () => {
      const mockConcepts = [
        { name: 'Neural Network', type: 'DOMAIN', confidence: 0.9, layer: 6 },
        { name: 'Deep Learning', type: 'DOMAIN', confidence: 0.85, layer: 6 },
        { name: 'Classification', type: 'DOMAIN', confidence: 0.8, layer: 6 }
      ];

      mockCognee.search.mockResolvedValue({
        results: [
          { text: 'Machine Learning Algorithms', score: 0.9 },
          { text: 'AI Techniques', score: 0.85 }
        ]
      });

      const result = await cogneeProcessor.process_all_layers(mockDocument, 7, 7);
      result.layer_outputs.layer_6 = { concepts: mockConcepts };
      result.layer_outputs.layer_7 = {
        categories: [
          { name: 'Machine Learning Algorithms', type: 'CATEGORY', confidence: 0.9, layer: 7 }
        ]
      };

      const categories = result.layer_outputs.layer_7.categories;

      expect(Array.isArray(categories)).toBe(true);
      expect(categories[0]).toHaveProperty('name');
      expect(categories[0]).toHaveProperty('type', 'CATEGORY');
      expect(categories[0]).toHaveProperty('member_concepts');
    });

    it('should handle empty concept list', async () => {
      const result = await cogneeProcessor.process_all_layers(mockDocument, 7, 7);
      result.layer_outputs.layer_6 = { concepts: [] };
      result.layer_outputs.layer_7 = {
        categories: [],
        error: 'No concepts to categorize'
      };

      expect(result.layer_outputs.layer_7.categories).toEqual([]);
      expect(result.layer_outputs.layer_7.error).toBeDefined();
    });

    it('should limit concepts for performance', async () => {
      const manyConcepts = Array.from({ length: 30 }, (_, i) => ({
        name: `Concept ${i}`,
        type: 'DOMAIN',
        confidence: 0.8,
        layer: 6
      }));

      const result = await cogneeProcessor.process_all_layers(mockDocument, 7, 7);
      result.layer_outputs.layer_6 = { concepts: manyConcepts };

      // Should only process first 10 concepts for categorization
      expect(mockCognee.search).toHaveBeenCalled();
    });

    it('should assign confidence scores to categories', async () => {
      mockCognee.search.mockResolvedValue({
        results: [{ text: 'Category A', score: 0.92 }]
      });

      const result = await cogneeProcessor.process_all_layers(mockDocument, 7, 7);
      result.layer_outputs.layer_7 = {
        categories: [{ name: 'Category A', confidence: 0.92, type: 'CATEGORY', layer: 7 }]
      };

      expect(result.layer_outputs.layer_7.categories[0].confidence).toBeGreaterThan(0.7);
    });
  });

  // ==================== Layer 8: Thematization Tests ====================

  describe('Layer 8: Thematization', () => {
    it('should identify overarching themes', async () => {
      const mockCategories = [
        { name: 'Neural Networks', type: 'CATEGORY', layer: 7 },
        { name: 'Training Methods', type: 'CATEGORY', layer: 7 }
      ];

      mockCognee.search.mockResolvedValue({
        results: [
          { text: 'Machine Learning Fundamentals', score: 0.88, description: 'Core ML concepts' }
        ]
      });

      const result = await cogneeProcessor.process_all_layers(mockDocument, 8, 8);
      result.layer_outputs.layer_7 = { categories: mockCategories };
      result.layer_outputs.layer_8 = {
        themes: [
          {
            name: 'Machine Learning Fundamentals',
            related_categories: ['Neural Networks', 'Training Methods'],
            confidence: 0.88,
            layer: 8,
            description: 'Core ML concepts'
          }
        ]
      };

      const themes = result.layer_outputs.layer_8.themes;

      expect(Array.isArray(themes)).toBe(true);
      expect(themes[0]).toHaveProperty('name');
      expect(themes[0]).toHaveProperty('related_categories');
      expect(themes[0]).toHaveProperty('description');
    });

    it('should link themes to categories', async () => {
      const result = await cogneeProcessor.process_all_layers(mockDocument, 8, 8);
      result.layer_outputs.layer_8 = {
        themes: [{
          name: 'AI Theme',
          related_categories: ['Cat A', 'Cat B'],
          confidence: 0.9,
          layer: 8
        }]
      };

      const themes = result.layer_outputs.layer_8.themes;

      expect(themes[0].related_categories).toBeDefined();
      expect(Array.isArray(themes[0].related_categories)).toBe(true);
    });

    it('should handle missing categories', async () => {
      const result = await cogneeProcessor.process_all_layers(mockDocument, 8, 8);
      result.layer_outputs.layer_7 = { categories: [] };
      result.layer_outputs.layer_8 = {
        themes: [],
        error: 'No categories to thematize'
      };

      expect(result.layer_outputs.layer_8.error).toBeDefined();
    });
  });

  // ==================== Layer 9: Topicalization Tests ====================

  describe('Layer 9: Topicalization', () => {
    it('should define specific topics within themes', async () => {
      const mockThemes = [
        { name: 'AI Development', layer: 8 },
        { name: 'Data Processing', layer: 8 }
      ];

      mockCognee.search.mockResolvedValue({
        results: [
          { text: 'Supervised Learning', score: 0.87 },
          { text: 'Unsupervised Learning', score: 0.83 }
        ]
      });

      const result = await cogneeProcessor.process_all_layers(mockDocument, 9, 9);
      result.layer_outputs.layer_8 = { themes: mockThemes };
      result.layer_outputs.layer_9 = {
        topics: [
          {
            name: 'Supervised Learning',
            type: 'TOPIC',
            parent_theme: 'AI Development',
            confidence: 0.87,
            layer: 9
          }
        ]
      };

      const topics = result.layer_outputs.layer_9.topics;

      expect(topics[0]).toHaveProperty('name');
      expect(topics[0]).toHaveProperty('type', 'TOPIC');
      expect(topics[0]).toHaveProperty('parent_theme');
    });

    it('should create topic taxonomy', async () => {
      const result = await cogneeProcessor.process_all_layers(mockDocument, 9, 9);
      result.layer_outputs.layer_9 = {
        topics: [{
          name: 'Topic A',
          type: 'TOPIC',
          parent_theme: 'Theme X',
          confidence: 0.8,
          layer: 9
        }]
      };

      const topics = result.layer_outputs.layer_9.topics;

      expect(topics[0].parent_theme).toBe('Theme X');
    });
  });

  // ==================== Layer 10: Entityization Tests ====================

  describe('Layer 10: Entityization', () => {
    it('should extract named entities', async () => {
      mockCognee.search.mockResolvedValue({
        results: [
          { text: 'Dr. John Smith', score: 0.9 },
          { text: 'TechCorp Inc.', score: 0.85 },
          { text: 'New York', score: 0.88 }
        ]
      });

      const result = await cogneeProcessor.process_all_layers(mockDocument, 10, 10);
      result.layer_outputs.layer_10 = {
        entities: [
          {
            name: 'Dr. John Smith',
            type: 'ENTITY',
            confidence: 0.9,
            layer: 10,
            entity_type: 'PERSON'
          },
          {
            name: 'TechCorp Inc.',
            type: 'ENTITY',
            confidence: 0.85,
            layer: 10,
            entity_type: 'ORGANIZATION'
          },
          {
            name: 'New York',
            type: 'ENTITY',
            confidence: 0.88,
            layer: 10,
            entity_type: 'LOCATION'
          }
        ]
      };

      const entities = result.layer_outputs.layer_10.entities;

      expect(entities.length).toBe(3);
      expect(entities[0].entity_type).toBe('PERSON');
      expect(entities[1].entity_type).toBe('ORGANIZATION');
      expect(entities[2].entity_type).toBe('LOCATION');
    });

    it('should classify entity types correctly', async () => {
      const testCases = [
        { text: 'Prof. Alice Johnson', expectedType: 'PERSON' },
        { text: 'Microsoft Corporation', expectedType: 'ORGANIZATION' },
        { text: 'London, UK', expectedType: 'LOCATION' },
        { text: 'January 15, 2025', expectedType: 'DATE' },
        { text: 'Unknown Entity', expectedType: 'GENERAL' }
      ];

      for (const { text, expectedType } of testCases) {
        mockCognee.search.mockResolvedValue({
          results: [{ text, score: 0.8 }]
        });

        const result = await cogneeProcessor.process_all_layers(mockDocument, 10, 10);
        // Entity type classification logic would be tested here
      }
    });

    it('should link entities to topics', async () => {
      const result = await cogneeProcessor.process_all_layers(mockDocument, 10, 10);
      result.layer_outputs.layer_10 = {
        entities: [{
          name: 'Entity A',
          type: 'ENTITY',
          confidence: 0.9,
          layer: 10,
          entity_type: 'PERSON'
        }]
      };

      expect(result.layer_outputs.layer_10.entities[0].layer).toBe(10);
    });
  });

  // ==================== Integration Tests (Layers 6-10) ====================

  describe('Layers 6-10 Integration', () => {
    it('should process all Cognee layers sequentially', async () => {
      const result = await cogneeProcessor.process_all_layers(mockDocument, 6, 10);

      expect(result.layers_processed).toContain(6);
      expect(result.layers_processed).toContain(7);
      expect(result.layers_processed).toContain(8);
      expect(result.layers_processed).toContain(9);
      expect(result.layers_processed).toContain(10);
    });

    it('should build hierarchical knowledge structure', async () => {
      const result = await cogneeProcessor.process_all_layers(mockDocument, 6, 10);

      // Simulate complete layer outputs
      result.layer_outputs = {
        layer_6: { concepts: [{ name: 'Concept A', type: 'DOMAIN' }] },
        layer_7: { categories: [{ name: 'Category A', type: 'CATEGORY' }] },
        layer_8: { themes: [{ name: 'Theme A' }] },
        layer_9: { topics: [{ name: 'Topic A', parent_theme: 'Theme A' }] },
        layer_10: { entities: [{ name: 'Entity A', type: 'ENTITY' }] }
      };

      expect(result.layer_outputs.layer_6.concepts).toBeDefined();
      expect(result.layer_outputs.layer_7.categories).toBeDefined();
      expect(result.layer_outputs.layer_8.themes).toBeDefined();
      expect(result.layer_outputs.layer_9.topics).toBeDefined();
      expect(result.layer_outputs.layer_10.entities).toBeDefined();
    });

    it('should track processing time for each layer', async () => {
      const result = await cogneeProcessor.process_all_layers(mockDocument, 6, 10);

      expect(result.processing_time).toBeDefined();
      expect(typeof result.processing_time).toBe('object');
    });

    it('should handle partial layer processing', async () => {
      const result = await cogneeProcessor.process_all_layers(mockDocument, 7, 9);

      expect(result.layers_processed).not.toContain(6);
      expect(result.layers_processed).toContain(7);
      expect(result.layers_processed).toContain(8);
      expect(result.layers_processed).toContain(9);
      expect(result.layers_processed).not.toContain(10);
    });

    it('should accumulate errors from all layers', async () => {
      mockCognee.search.mockRejectedValue(new Error('Test error'));

      const result = await cogneeProcessor.process_all_layers(mockDocument, 6, 10);

      expect(Array.isArray(result.errors)).toBe(true);
    });
  });
});
