/**
 * Mock API responses for testing
 * Provides consistent mock data for API integration tests
 */

const testData = require('../fixtures/testData');

/**
 * Create mock Express response object
 */
function createMockResponse() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  res.send = jest.fn().mockReturnValue(res);
  res.set = jest.fn().mockReturnValue(res);
  return res;
}

/**
 * Create mock Express request object
 */
function createMockRequest(overrides = {}) {
  return {
    body: {},
    params: {},
    query: {},
    headers: {},
    ...overrides
  };
}

/**
 * Mock Neural API responses
 */
const neuralAPI = {
  process: {
    success: (documentId = 'doc-001') => ({
      status: 200,
      data: {
        ...testData.processingResults.success,
        documentId
      }
    }),
    processing: (documentId = 'doc-002') => ({
      status: 202,
      data: {
        ...testData.processingResults.processing,
        documentId
      }
    }),
    error: () => ({
      status: 500,
      data: testData.processingResults.error
    })
  },
  status: {
    completed: (documentId) => ({
      status: 200,
      data: {
        documentId,
        status: 'completed',
        result: testData.processingResults.success
      }
    }),
    processing: (documentId) => ({
      status: 200,
      data: {
        documentId,
        status: 'processing',
        progress: 0.5
      }
    })
  }
};

/**
 * Mock Knowledge Graph API responses
 */
const knowledgeAPI = {
  getGraph: {
    success: () => ({
      status: 200,
      data: testData.graphData
    }),
    empty: () => ({
      status: 200,
      data: { nodes: [], edges: [] }
    }),
    error: () => ({
      status: 500,
      data: { error: 'Failed to retrieve graph data' }
    })
  },
  getNode: {
    success: (nodeId = 'node-001') => ({
      status: 200,
      data: testData.graphData.nodes.find(n => n.id === nodeId)
    }),
    notFound: (nodeId) => ({
      status: 404,
      data: { error: `Node ${nodeId} not found` }
    })
  }
};

/**
 * Mock System API responses
 */
const systemAPI = {
  health: {
    healthy: () => ({
      status: 200,
      data: testData.apiResponses.health
    }),
    unhealthy: () => ({
      status: 503,
      data: {
        status: 'unhealthy',
        services: {
          postgres: 'disconnected',
          neo4j: 'connected',
          qdrant: 'connected',
          redis: 'connected'
        }
      }
    })
  },
  metrics: {
    success: () => ({
      status: 200,
      data: testData.apiResponses.systemMetrics
    })
  }
};

/**
 * Mock Documents API responses
 */
const documentsAPI = {
  upload: {
    success: (file) => ({
      status: 201,
      data: {
        id: 'doc-new-001',
        filename: file.name || 'test.txt',
        size: file.size || 1024,
        uploadedAt: new Date().toISOString()
      }
    }),
    error: {
      invalidType: () => ({
        status: 400,
        data: { error: 'Invalid file type' }
      }),
      tooLarge: () => ({
        status: 413,
        data: { error: 'File too large' }
      })
    }
  },
  list: {
    success: () => ({
      status: 200,
      data: {
        documents: Object.values(testData.documents),
        total: Object.keys(testData.documents).length,
        page: 1,
        pageSize: 10
      }
    }),
    empty: () => ({
      status: 200,
      data: { documents: [], total: 0, page: 1, pageSize: 10 }
    })
  },
  get: {
    success: (docId = 'doc-001') => ({
      status: 200,
      data: testData.documents.simple
    }),
    notFound: (docId) => ({
      status: 404,
      data: { error: `Document ${docId} not found` }
    })
  },
  delete: {
    success: (docId) => ({
      status: 204
    }),
    notFound: (docId) => ({
      status: 404,
      data: { error: `Document ${docId} not found` }
    })
  }
};

/**
 * Create mock axios instance
 */
function createMockAxios() {
  return {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
    patch: jest.fn(),
    create: jest.fn().mockReturnThis()
  };
}

module.exports = {
  createMockResponse,
  createMockRequest,
  createMockAxios,
  neuralAPI,
  knowledgeAPI,
  systemAPI,
  documentsAPI
};