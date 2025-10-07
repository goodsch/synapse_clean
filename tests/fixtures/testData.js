/**
 * Test data fixtures for Synapse tests
 * Provides consistent test data across all test suites
 */

module.exports = {
  // Sample documents
  documents: {
    simple: {
      id: 'doc-001',
      title: 'Simple Test Document',
      content: 'This is a simple test document with basic content for testing neural processing.',
      type: 'text/plain',
      metadata: {
        created: new Date('2025-01-01').toISOString(),
        modified: new Date('2025-01-02').toISOString(),
        author: 'Test User',
        tags: ['test', 'simple']
      }
    },
    complex: {
      id: 'doc-002',
      title: 'Complex Test Document',
      content: `
        # Introduction
        This is a complex document with multiple sections, topics, and concepts.

        ## Machine Learning
        Neural networks are computational models inspired by biological neurons.
        Deep learning uses multiple layers to extract features from data.

        ## Knowledge Graphs
        Knowledge graphs represent entities and their relationships in a structured format.
        Neo4j is a popular graph database for storing and querying relationship data.

        ## Vector Embeddings
        Embeddings convert text into dense numerical vectors for semantic search.
        Qdrant provides efficient similarity search over large vector collections.
      `,
      type: 'text/markdown',
      metadata: {
        created: new Date('2025-01-01').toISOString(),
        modified: new Date('2025-01-05').toISOString(),
        author: 'Test User',
        tags: ['test', 'complex', 'ml', 'knowledge-graph']
      }
    },
    large: {
      id: 'doc-003',
      title: 'Large Test Document',
      content: Array(1000).fill('This is a paragraph in a large document. ').join('\n'),
      type: 'text/plain',
      metadata: {
        created: new Date('2025-01-01').toISOString(),
        modified: new Date('2025-01-10').toISOString(),
        author: 'Test User',
        tags: ['test', 'large', 'performance']
      }
    }
  },

  // Neural processing results
  processingResults: {
    success: {
      id: 'result-001',
      documentId: 'doc-001',
      status: 'completed',
      pathways: [
        {
          id: 'pathway-001',
          type: 'conceptual',
          strength: 0.85,
          decay: 0.01,
          nodes: ['neural', 'processing', 'test']
        }
      ],
      entities: [
        { id: 'entity-001', type: 'concept', text: 'neural processing', confidence: 0.9 },
        { id: 'entity-002', type: 'concept', text: 'test document', confidence: 0.85 }
      ],
      relationships: [
        { source: 'entity-001', target: 'entity-002', type: 'relates_to', weight: 0.75 }
      ],
      metrics: {
        processingTime: 1500,
        pathwayCount: 1,
        entityCount: 2,
        relationshipCount: 1
      }
    },
    processing: {
      id: 'result-002',
      documentId: 'doc-002',
      status: 'processing',
      progress: 0.45,
      currentStage: 'entity_extraction'
    },
    error: {
      id: 'result-003',
      documentId: 'doc-invalid',
      status: 'error',
      error: {
        code: 'PROCESSING_ERROR',
        message: 'Failed to process document: invalid format'
      }
    }
  },

  // Knowledge graph data
  graphData: {
    nodes: [
      { id: 'node-001', label: 'Machine Learning', type: 'topic', properties: { importance: 0.9 } },
      { id: 'node-002', label: 'Neural Networks', type: 'concept', properties: { importance: 0.85 } },
      { id: 'node-003', label: 'Deep Learning', type: 'concept', properties: { importance: 0.8 } },
      { id: 'node-004', label: 'Embeddings', type: 'technique', properties: { importance: 0.75 } }
    ],
    edges: [
      { source: 'node-001', target: 'node-002', type: 'contains', weight: 0.9 },
      { source: 'node-002', target: 'node-003', type: 'relates_to', weight: 0.85 },
      { source: 'node-003', target: 'node-004', type: 'uses', weight: 0.8 }
    ]
  },

  // WebSocket events
  websocketEvents: {
    processingStart: {
      event: 'processing:start',
      data: {
        documentId: 'doc-001',
        timestamp: new Date().toISOString()
      }
    },
    processingProgress: {
      event: 'processing:progress',
      data: {
        documentId: 'doc-001',
        progress: 0.5,
        currentStage: 'entity_extraction',
        timestamp: new Date().toISOString()
      }
    },
    processingComplete: {
      event: 'processing:complete',
      data: {
        documentId: 'doc-001',
        result: {
          pathwayCount: 5,
          entityCount: 15,
          relationshipCount: 20
        },
        timestamp: new Date().toISOString()
      }
    },
    graphUpdate: {
      event: 'graph:update',
      data: {
        action: 'node_added',
        node: {
          id: 'node-005',
          label: 'New Concept',
          type: 'concept'
        },
        timestamp: new Date().toISOString()
      }
    }
  },

  // User data
  users: {
    testUser: {
      id: 'user-001',
      username: 'testuser',
      email: 'test@synapse.dev',
      role: 'user'
    },
    adminUser: {
      id: 'user-admin',
      username: 'admin',
      email: 'admin@synapse.dev',
      role: 'admin'
    }
  },

  // API responses
  apiResponses: {
    health: {
      status: 'healthy',
      services: {
        postgres: 'connected',
        neo4j: 'connected',
        qdrant: 'connected',
        redis: 'connected'
      },
      timestamp: new Date().toISOString()
    },
    systemMetrics: {
      uptime: 3600,
      memory: {
        used: 250 * 1024 * 1024, // 250MB
        total: 512 * 1024 * 1024 // 512MB
      },
      cpu: {
        usage: 0.35
      },
      requests: {
        total: 1000,
        perMinute: 50
      }
    }
  },

  // Performance benchmarks
  benchmarks: {
    processing: {
      simple: { maxTime: 5000, avgTime: 2000 },
      complex: { maxTime: 30000, avgTime: 15000 },
      large: { maxTime: 60000, avgTime: 40000 }
    },
    api: {
      maxResponseTime: 500,
      avgResponseTime: 200
    },
    memory: {
      maxIncrease: 50 * 1024 * 1024, // 50MB
      avgIncrease: 30 * 1024 * 1024  // 30MB
    }
  }
};