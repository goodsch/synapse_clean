/**
 * Synapse API Integration Examples
 * Comprehensive examples for using the Synapse REST API with WebSocket support
 */

const axios = require('axios');
const io = require('socket.io-client');

// Configuration
const API_BASE_URL = 'http://localhost:8080/api/ui';
const WS_URL = 'ws://localhost:8080';

class SynapseAPIClient {
  constructor(baseUrl = API_BASE_URL, wsUrl = WS_URL) {
    this.baseUrl = baseUrl;
    this.wsUrl = wsUrl;
    this.socket = null;
    this.eventHandlers = new Map();
    
    // Setup axios defaults
    this.http = axios.create({
      baseURL: baseUrl,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json'
      }
    });

    // Add response interceptor for error handling
    this.http.interceptors.response.use(
      (response) => response,
      (error) => {
        console.error('API Error:', error.response?.data || error.message);
        throw error;
      }
    );
  }

  // WebSocket Connection Management
  async connectWebSocket() {
    if (this.socket?.connected) return this.socket;

    return new Promise((resolve, reject) => {
      this.socket = io(this.wsUrl);

      this.socket.on('connect', () => {
        console.log('✅ WebSocket connected:', this.socket.id);
        resolve(this.socket);
      });

      this.socket.on('connection_confirmed', (data) => {
        console.log('🔗 Connection confirmed:', data);
      });

      this.socket.on('connect_error', (error) => {
        console.error('❌ WebSocket connection failed:', error);
        reject(error);
      });

      this.socket.on('disconnect', (reason) => {
        console.log('🔌 WebSocket disconnected:', reason);
      });

      // Setup error handler
      this.socket.on('error', (error) => {
        console.error('🚨 WebSocket error:', error);
      });
    });
  }

  // Subscribe to real-time events
  async subscribe(channels, filters = {}) {
    if (!this.socket?.connected) {
      await this.connectWebSocket();
    }

    return new Promise((resolve) => {
      this.socket.emit('subscribe', { channels, filters });
      
      this.socket.on('subscription_confirmed', (data) => {
        console.log('📡 Subscribed to channels:', data.subscribed_channels);
        resolve(data);
      });
    });
  }

  // Add event handler
  on(event, handler) {
    if (!this.socket) {
      throw new Error('WebSocket not connected. Call connectWebSocket() first.');
    }
    
    this.eventHandlers.set(event, handler);
    this.socket.on(event, handler);
  }

  // Remove event handler
  off(event) {
    if (this.socket && this.eventHandlers.has(event)) {
      const handler = this.eventHandlers.get(event);
      this.socket.off(event, handler);
      this.eventHandlers.delete(event);
    }
  }

  // Pipeline API Methods
  async getPipelineStatus(filters = {}) {
    const params = new URLSearchParams(filters).toString();
    const url = `/pipeline${params ? `?${params}` : ''}`;
    const response = await this.http.get(url);
    return response.data;
  }

  async getPipelineStages() {
    const response = await this.http.get('/pipeline/stages');
    return response.data;
  }

  async retryPipelineTask(taskId) {
    const response = await this.http.post(`/pipeline/${taskId}/retry`);
    return response.data;
  }

  async cancelPipelineTask(taskId) {
    const response = await this.http.delete(`/pipeline/${taskId}`);
    return response.data;
  }

  // Knowledge Graph API Methods
  async getKnowledgeGraph(filters = {}) {
    const params = new URLSearchParams(filters).toString();
    const url = `/knowledge-graph${params ? `?${params}` : ''}`;
    const response = await this.http.get(url);
    return response.data;
  }

  async createEntity(entityData) {
    const response = await this.http.post('/knowledge-graph/entity', entityData);
    return response.data;
  }

  async createRelationship(relationshipData) {
    const response = await this.http.post('/knowledge-graph/relationship', relationshipData);
    return response.data;
  }

  async searchKnowledgeGraph(query, options = {}) {
    const params = new URLSearchParams({ q: query, ...options }).toString();
    const response = await this.http.get(`/knowledge-graph/search?${params}`);
    return response.data;
  }

  // Document API Methods
  async getDocuments(filters = {}) {
    const params = new URLSearchParams(filters).toString();
    const url = `/documents${params ? `?${params}` : ''}`;
    const response = await this.http.get(url);
    return response.data;
  }

  async createDocument(documentData) {
    const response = await this.http.post('/documents', documentData);
    return response.data;
  }

  async uploadDocument(file, metadata = {}) {
    const formData = new FormData();
    formData.append('document', file);
    
    Object.entries(metadata).forEach(([key, value]) => {
      formData.append(key, typeof value === 'object' ? JSON.stringify(value) : value);
    });

    const response = await this.http.post('/documents/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    });
    return response.data;
  }

  async processDocument(documentId, options = {}) {
    const response = await this.http.post(`/documents/${documentId}/process`, options);
    return response.data;
  }

  // Memory Decay API Methods
  async getDecayData(filters = {}) {
    const params = new URLSearchParams(filters).toString();
    const url = `/decay${params ? `?${params}` : ''}`;
    const response = await this.http.get(url);
    return response.data;
  }

  async strengthenPathways(pathwayIds, boostFactor = 1.2, reason = 'manual_strengthen') {
    const response = await this.http.post('/decay/strengthen', {
      pathway_ids: pathwayIds,
      boost_factor: boostFactor,
      reason
    });
    return response.data;
  }

  async getDecayAlerts(severity = null) {
    const params = severity ? `?severity=${severity}` : '';
    const response = await this.http.get(`/decay/alerts${params}`);
    return response.data;
  }

  async simulateDecay(scenarios, pathwayIds = null) {
    const response = await this.http.post('/decay/simulate', {
      scenarios,
      pathway_ids: pathwayIds
    });
    return response.data;
  }

  // Monitoring API Methods
  async getSystemHealth() {
    const response = await this.http.get('/monitor/health');
    return response.data;
  }

  async getSystemMetrics() {
    const response = await this.http.get('/monitor/system');
    return response.data;
  }

  async getProcessingMetrics(timeframe = '24h') {
    const response = await this.http.get(`/monitor/processing?timeframe=${timeframe}`);
    return response.data;
  }

  async getSystemAlerts(filters = {}) {
    const params = new URLSearchParams(filters).toString();
    const url = `/monitor/alerts${params ? `?${params}` : ''}`;
    const response = await this.http.get(url);
    return response.data;
  }

  // Utility methods
  async healthCheck() {
    try {
      const response = await axios.get(`${this.baseUrl.replace('/api/ui', '')}/health`);
      return response.data.status === 'healthy';
    } catch (error) {
      return false;
    }
  }

  disconnect() {
    if (this.socket?.connected) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.eventHandlers.clear();
  }
}

// Example Usage Patterns

// 1. Basic Document Processing Example
async function basicDocumentProcessingExample() {
  console.log('\n📄 Basic Document Processing Example');
  console.log('=====================================');

  const client = new SynapseAPIClient();
  
  try {
    // Create a document
    const documentData = {
      title: 'Example Research Paper',
      content: `
        Artificial intelligence and machine learning have revolutionized how we process information.
        Neural networks, particularly transformer architectures, have shown remarkable capabilities
        in understanding and generating human language. These systems work by creating
        representations of concepts and their relationships, similar to how knowledge graphs
        organize information in structured formats.
      `,
      content_type: 'text/plain',
      auto_process: true,
      metadata: {
        source: 'api_example',
        category: 'research'
      }
    };

    const createResult = await client.createDocument(documentData);
    console.log('✅ Document created:', createResult.data.id);

    const documentId = createResult.data.id;

    // Monitor processing progress via WebSocket
    await client.connectWebSocket();
    await client.subscribe(['processing_updates', 'document_changes']);

    client.on('processing_update', (data) => {
      if (data.document_id === documentId) {
        console.log(`📊 Processing update: ${data.stage} - ${data.progress}% - ${data.message}`);
      }
    });

    client.on('document_change', (data) => {
      if (data.document_id === documentId) {
        console.log(`📝 Document updated: ${data.action}`);
      }
    });

    // Check processing status
    setTimeout(async () => {
      const pipelineStatus = await client.getPipelineStatus({ document_id: documentId });
      console.log('🔄 Pipeline status:', pipelineStatus.data.length, 'tasks');
    }, 2000);

  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

// 2. Knowledge Graph Interaction Example
async function knowledgeGraphExample() {
  console.log('\n🕸️  Knowledge Graph Interaction Example');
  console.log('=======================================');

  const client = new SynapseAPIClient();

  try {
    // Create entities
    const person = await client.createEntity({
      name: 'Dr. Jane Smith',
      type: 'person',
      confidence: 0.95,
      properties: {
        profession: 'AI Researcher',
        institution: 'Tech University'
      }
    });

    const concept = await client.createEntity({
      name: 'Neural Networks',
      type: 'concept',
      confidence: 0.9,
      properties: {
        domain: 'artificial_intelligence',
        complexity: 'high'
      }
    });

    console.log('✅ Created entities:', person.data.name, 'and', concept.data.name);

    // Create relationship
    const relationship = await client.createRelationship({
      source_entity_id: person.data.id,
      target_entity_id: concept.data.id,
      type: 'researches',
      weight: 0.8,
      properties: {
        duration: '5 years',
        expertise_level: 'expert'
      }
    });

    console.log('✅ Created relationship:', relationship.data.type);

    // Search the knowledge graph
    const searchResults = await client.searchKnowledgeGraph('neural networks', {
      type: 'both',
      limit: 10
    });

    console.log('🔍 Search results:', searchResults.data.total_results, 'found');

    // Get the full graph
    const graphData = await client.getKnowledgeGraph({
      limit: 100,
      min_confidence: 0.3
    });

    console.log('🕸️  Graph data:', graphData.data.nodes.length, 'nodes,', graphData.data.edges.length, 'edges');

  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

// 3. Real-time Monitoring Example
async function realTimeMonitoringExample() {
  console.log('\n📊 Real-time Monitoring Example');
  console.log('===============================');

  const client = new SynapseAPIClient();

  try {
    // Connect and subscribe to monitoring channels
    await client.connectWebSocket();
    await client.subscribe([
      'system_health',
      'processing_updates',
      'decay_alerts'
    ]);

    // Setup event handlers
    client.on('system_health_update', (data) => {
      console.log('💚 System health:', data.status, `(${data.uptime}s uptime)`);
    });

    client.on('processing_update', (data) => {
      console.log(`⚙️  Processing: ${data.stage} - ${data.progress}%`);
    });

    client.on('decay_alert', (data) => {
      console.log(`🚨 Decay alert: Pathway ${data.pathway_id} - ${data.urgency} urgency`);
    });

    // Get initial system status
    const health = await client.getSystemHealth();
    console.log('🏥 Initial health check:', health.status);

    const metrics = await client.getSystemMetrics();
    console.log('📈 System metrics:', Object.keys(metrics.data).join(', '));

    // Monitor for alerts
    const alerts = await client.getSystemAlerts({ severity: 'warning' });
    console.log('⚠️  Current alerts:', alerts.data.summary.total_alerts);

    // Keep monitoring for 30 seconds
    console.log('🔄 Monitoring for 30 seconds...');
    setTimeout(() => {
      console.log('✅ Monitoring example complete');
      client.disconnect();
    }, 30000);

  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

// 4. Memory Decay Management Example
async function memoryDecayExample() {
  console.log('\n🧠 Memory Decay Management Example');
  console.log('==================================');

  const client = new SynapseAPIClient();

  try {
    // Get decay data
    const decayData = await client.getDecayData({
      urgency: 'high',
      limit: 10
    });

    console.log('📉 High urgency pathways:', decayData.data.data.length);

    if (decayData.data.data.length > 0) {
      const pathway = decayData.data.data[0];
      console.log(`🔍 Pathway: ${pathway.pathway_name} (strength: ${pathway.current_strength.toFixed(2)})`);
      console.log(`   Predicted in 7 days: ${pathway.predicted_decay.days_7.toFixed(2)}`);

      // Strengthen the pathway
      const strengthenResult = await client.strengthenPathways(
        [pathway.pathway_id],
        1.5,
        'api_example_boost'
      );
      
      console.log('💪 Strengthened pathway:', strengthenResult.data.strengthened_pathways, 'pathways');
    }

    // Get decay alerts
    const alerts = await client.getDecayAlerts('high');
    console.log('🚨 High urgency alerts:', alerts.data.summary.high_severity);

    // Run decay simulation
    const scenarios = [{
      name: 'No Intervention',
      parameters: {
        time_period_days: 30,
        decay_rate_multiplier: 1.0,
        strengthening_frequency: 0
      }
    }, {
      name: 'Weekly Strengthening',
      parameters: {
        time_period_days: 30,
        decay_rate_multiplier: 1.0,
        strengthening_frequency: 7,
        strengthening_boost: 1.3
      }
    }];

    const simulation = await client.simulateDecay(scenarios);
    console.log('🎯 Simulation complete:', simulation.data.scenarios.length, 'scenarios analyzed');

  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

// 5. Batch Operations Example
async function batchOperationsExample() {
  console.log('\n📦 Batch Operations Example');
  console.log('===========================');

  const client = new SynapseAPIClient();

  try {
    // Create multiple documents
    const documents = [
      {
        title: 'Machine Learning Fundamentals',
        content: 'Introduction to supervised and unsupervised learning algorithms...',
        content_type: 'text/plain',
        auto_process: true
      },
      {
        title: 'Deep Learning Applications',
        content: 'Exploring convolutional neural networks and their applications...',
        content_type: 'text/plain',
        auto_process: true
      },
      {
        title: 'Natural Language Processing',
        content: 'Techniques for processing and understanding human language...',
        content_type: 'text/plain',
        auto_process: true
      }
    ];

    const createdDocs = [];
    for (const doc of documents) {
      const result = await client.createDocument(doc);
      createdDocs.push(result.data);
      console.log('📄 Created:', result.data.title);
    }

    // Wait and check processing status
    await new Promise(resolve => setTimeout(resolve, 3000));

    for (const doc of createdDocs) {
      const pipeline = await client.getPipelineStatus({ document_id: doc.id });
      const completedTasks = pipeline.data.filter(task => task.status === 'completed').length;
      console.log(`⚙️  ${doc.title}: ${completedTasks}/${pipeline.data.length} tasks completed`);
    }

    // Get statistics
    const stats = await client.getProcessingMetrics('1h');
    console.log('📊 Processing stats:', stats.data.overview.total_tasks, 'total tasks');

  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

// 6. File Upload and Processing Example
async function fileUploadExample() {
  console.log('\n📁 File Upload Example');
  console.log('======================');

  const client = new SynapseAPIClient();

  try {
    // Simulate file content (in real usage, this would be a File object)
    const fileContent = `
      # Research Paper: Advanced Neural Architectures
      
      ## Abstract
      This paper presents novel approaches to neural network design,
      focusing on attention mechanisms and transformer architectures.
      
      ## Introduction
      Recent developments in artificial intelligence have been driven
      by improvements in neural network architectures...
      
      ## Methodology
      We propose a new attention mechanism that improves upon
      existing transformer models...
    `;

    // Create a mock file object for demonstration
    const mockFile = {
      name: 'research-paper.md',
      type: 'text/markdown',
      content: fileContent
    };

    // In a real browser environment, you would use:
    // const result = await client.uploadDocument(fileInput.files[0], metadata);

    console.log('📤 Simulating file upload for:', mockFile.name);

    // Instead, create document with content
    const result = await client.createDocument({
      title: mockFile.name,
      content: mockFile.content,
      content_type: mockFile.type,
      auto_process: true,
      metadata: {
        uploaded_via: 'api_example',
        original_filename: mockFile.name
      }
    });

    console.log('✅ Document uploaded and created:', result.data.id);

    // Watch processing
    await client.connectWebSocket();
    client.on('processing_update', (data) => {
      if (data.document_id === result.data.id) {
        console.log(`📊 ${data.stage}: ${data.progress}%`);
      }
    });

  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

// Main example runner
async function runAllExamples() {
  console.log('🚀 Synapse API Integration Examples');
  console.log('===================================');

  // Check if API is available
  const client = new SynapseAPIClient();
  const isHealthy = await client.healthCheck();

  if (!isHealthy) {
    console.error('❌ Synapse API is not available. Please start the server first:');
    console.error('   ./start-api-server.sh');
    return;
  }

  console.log('✅ API is available, running examples...\n');

  try {
    await basicDocumentProcessingExample();
    await new Promise(resolve => setTimeout(resolve, 2000));

    await knowledgeGraphExample();
    await new Promise(resolve => setTimeout(resolve, 2000));

    await memoryDecayExample();
    await new Promise(resolve => setTimeout(resolve, 2000));

    await batchOperationsExample();
    await new Promise(resolve => setTimeout(resolve, 2000));

    await fileUploadExample();
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Start real-time monitoring (runs for 30 seconds)
    await realTimeMonitoringExample();

  } catch (error) {
    console.error('❌ Example failed:', error.message);
  }

  console.log('\n🎉 All examples completed!');
}

// Export for use in other files
module.exports = {
  SynapseAPIClient,
  basicDocumentProcessingExample,
  knowledgeGraphExample,
  realTimeMonitoringExample,
  memoryDecayExample,
  batchOperationsExample,
  fileUploadExample,
  runAllExamples
};

// Run examples if this file is executed directly
if (require.main === module) {
  runAllExamples().catch(console.error);
}