import { io, Socket } from 'socket.io-client';

export interface NeuralProcessingStage {
  id: string;
  name: string;
  status: 'waiting' | 'processing' | 'completed' | 'error';
  progress: number;
  neuronsActive: number;
  synapseStrength: number;
  processingTime?: number;
}

export interface KnowledgeNode {
  id: string;
  label: string;
  type: 'concept' | 'entity' | 'topic' | 'memory';
  strength: number;
  connections: string[];
  metadata: {
    created: string;
    lastAccessed: string;
    accessCount: number;
    importance: number;
  };
}

export interface ProcessingDocument {
  id: string;
  name: string;
  type: 'pdf' | 'text' | 'web' | 'image' | 'audio';
  status: 'queued' | 'processing' | 'completed' | 'error';
  progress: number;
  results?: {
    conceptsExtracted: number;
    relationshipsFormed: number;
    memoriesConsolidated: number;
    neuralPathways: number;
  };
}

export interface MemoryUnit {
  id: string;
  label: string;
  type: 'episodic' | 'semantic' | 'procedural' | 'working';
  strength: number;
  decayRate: number;
  lastAccessed: Date;
  importance: number;
}

export interface SystemMetrics {
  cpuUsage: number;
  memoryUsage: number;
  neuralThroughput: number;
  activeConnections: number;
  errorRate: number;
  responseTime: number;
  neuralPathwaysActive: number;
  documentsProcessed: number;
}

export interface WebSocketMessage {
  type: string;
  payload: any;
  timestamp: string;
  source: string;
}

class SynapseAPIService {
  private baseURL: string;
  private socket: Socket | null = null;
  private eventHandlers: Map<string, Function[]> = new Map();

  constructor(baseURL: string = 'http://localhost:8080') {
    this.baseURL = baseURL;
  }

  // HTTP API Methods
  async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = `${this.baseURL}${endpoint}`;
    const config: RequestInit = {
      headers: {
        'Content-Type': 'application/json',
      },
      ...options,
    };

    try {
      const response = await fetch(url, config);
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error(`API request failed for ${endpoint}:`, error);
      throw error;
    }
  }

  // Health Check
  async healthCheck(): Promise<{ status: string; services: any }> {
    return this.request('/health');
  }

  // System Metrics
  async getSystemMetrics(): Promise<SystemMetrics> {
    return this.request('/metrics');
  }

  // Neural Processing Pipeline
  async getProcessingStages(): Promise<NeuralProcessingStage[]> {
    return this.request('/api/neural/pipeline/stages');
  }

  async startProcessing(documentId: string): Promise<{ success: boolean; processId: string }> {
    return this.request('/api/neural/pipeline/start', {
      method: 'POST',
      body: JSON.stringify({ documentId })
    });
  }

  async stopProcessing(processId: string): Promise<{ success: boolean }> {
    return this.request('/api/neural/pipeline/stop', {
      method: 'POST',
      body: JSON.stringify({ processId })
    });
  }

  async getProcessingStatus(processId: string): Promise<NeuralProcessingStage[]> {
    return this.request(`/api/neural/pipeline/status/${processId}`);
  }

  // Knowledge Graph
  async getKnowledgeNodes(): Promise<KnowledgeNode[]> {
    return this.request('/api/knowledge/nodes');
  }

  async getKnowledgeNode(nodeId: string): Promise<KnowledgeNode> {
    return this.request(`/api/knowledge/nodes/${nodeId}`);
  }

  async searchKnowledgeNodes(query: string): Promise<KnowledgeNode[]> {
    return this.request(`/api/knowledge/search?q=${encodeURIComponent(query)}`);
  }

  async createKnowledgeRelation(sourceId: string, targetId: string, relationType: string): Promise<{ success: boolean }> {
    return this.request('/api/knowledge/relations', {
      method: 'POST',
      body: JSON.stringify({ sourceId, targetId, relationType })
    });
  }

  // Document Processing
  async getDocuments(): Promise<ProcessingDocument[]> {
    return this.request('/api/documents');
  }

  async uploadDocument(file: File): Promise<{ documentId: string; success: boolean }> {
    const formData = new FormData();
    formData.append('document', file);

    const response = await fetch(`${this.baseURL}/api/documents/upload`, {
      method: 'POST',
      body: formData
    });

    if (!response.ok) {
      throw new Error(`Upload failed: ${response.statusText}`);
    }

    return response.json();
  }

  async processDocument(documentId: string): Promise<{ processId: string; success: boolean }> {
    return this.request('/api/documents/process', {
      method: 'POST',
      body: JSON.stringify({ documentId })
    });
  }

  async getDocumentResults(documentId: string): Promise<ProcessingDocument['results']> {
    return this.request(`/api/documents/${documentId}/results`);
  }

  // Memory Management
  async getMemoryUnits(): Promise<MemoryUnit[]> {
    return this.request('/api/memory/units');
  }

  async strengthenMemory(memoryId: string): Promise<{ success: boolean }> {
    return this.request('/api/memory/strengthen', {
      method: 'POST',
      body: JSON.stringify({ memoryId })
    });
  }

  async getMemoryDecayStats(): Promise<{
    totalMemories: number;
    decayingMemories: number;
    averageStrength: number;
  }> {
    return this.request('/api/memory/decay-stats');
  }

  async simulateMemoryDecay(): Promise<{ success: boolean }> {
    return this.request('/api/memory/simulate-decay', {
      method: 'POST'
    });
  }

  // WebSocket Connection Management
  connectWebSocket(websocketURL?: string): Promise<void> {
    const url = websocketURL || this.baseURL.replace('http', 'ws');
    
    return new Promise((resolve, reject) => {
      try {
        this.socket = io(url, {
          transports: ['websocket'],
          upgrade: true,
          rememberUpgrade: true
        });

        this.socket.on('connect', () => {
          console.log('Connected to Synapse WebSocket');
          resolve();
        });

        this.socket.on('connect_error', (error) => {
          console.error('WebSocket connection error:', error);
          reject(error);
        });

        this.socket.on('disconnect', (reason) => {
          console.log('Disconnected from WebSocket:', reason);
          this.emit('disconnect', { reason });
        });

        // Handle incoming messages
        this.socket.onAny((eventName, data) => {
          this.handleWebSocketMessage(eventName, data);
        });

      } catch (error) {
        reject(error);
      }
    });
  }

  disconnectWebSocket(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  subscribeToEvents(events: string[]): void {
    if (this.socket) {
      this.socket.emit('subscribe', { events });
    }
  }

  // Event handling
  on(event: string, handler: Function): void {
    if (!this.eventHandlers.has(event)) {
      this.eventHandlers.set(event, []);
    }
    this.eventHandlers.get(event)!.push(handler);
  }

  off(event: string, handler?: Function): void {
    if (handler) {
      const handlers = this.eventHandlers.get(event);
      if (handlers) {
        const index = handlers.indexOf(handler);
        if (index > -1) {
          handlers.splice(index, 1);
        }
      }
    } else {
      this.eventHandlers.delete(event);
    }
  }

  private emit(event: string, data: any): void {
    const handlers = this.eventHandlers.get(event);
    if (handlers) {
      handlers.forEach(handler => {
        try {
          handler(data);
        } catch (error) {
          console.error('Error in event handler:', error);
        }
      });
    }
  }

  private handleWebSocketMessage(eventName: string, data: any): void {
    const message: WebSocketMessage = {
      type: eventName,
      payload: data,
      timestamp: new Date().toISOString(),
      source: 'websocket'
    };

    // Emit to specific event handlers
    this.emit(eventName, data);
    
    // Emit to general message handler
    this.emit('message', message);

    // Handle specific system events
    switch (eventName) {
      case 'neural_processing_update':
        this.emit('processing_update', data);
        break;
      case 'knowledge_graph_update':
        this.emit('knowledge_update', data);
        break;
      case 'memory_decay_event':
        this.emit('memory_decay', data);
        break;
      case 'system_metrics_update':
        this.emit('metrics_update', data);
        break;
      case 'document_processing_complete':
        this.emit('document_complete', data);
        break;
      case 'error':
        this.emit('error', data);
        console.error('WebSocket error:', data);
        break;
    }
  }

  // Utility methods
  isConnected(): boolean {
    return this.socket?.connected || false;
  }

  getConnectionId(): string | null {
    return this.socket?.id || null;
  }

  // Batch operations
  async batchProcessDocuments(documentIds: string[]): Promise<{ processIds: string[]; success: boolean }> {
    return this.request('/api/documents/batch-process', {
      method: 'POST',
      body: JSON.stringify({ documentIds })
    });
  }

  async batchStrengthenMemories(memoryIds: string[]): Promise<{ success: boolean; strengthened: number }> {
    return this.request('/api/memory/batch-strengthen', {
      method: 'POST',
      body: JSON.stringify({ memoryIds })
    });
  }

  // Advanced queries
  async getSystemStatus(): Promise<{
    health: 'healthy' | 'warning' | 'critical';
    services: any[];
    uptime: number;
    version: string;
  }> {
    return this.request('/status');
  }

  async exportKnowledgeGraph(format: 'json' | 'graphml' | 'cypher'): Promise<{ data: string; filename: string }> {
    return this.request(`/api/knowledge/export?format=${format}`);
  }

  async getProcessingHistory(limit: number = 50): Promise<ProcessingDocument[]> {
    return this.request(`/api/documents/history?limit=${limit}`);
  }

  async analyzeMemoryPatterns(): Promise<{
    patterns: any[];
    insights: string[];
    recommendations: string[];
  }> {
    return this.request('/api/memory/analyze-patterns');
  }

  // Real-time subscriptions
  subscribeToProcessingUpdates(documentId?: string): void {
    if (this.socket) {
      this.socket.emit('subscribe_processing', { documentId });
    }
  }

  subscribeToMemoryUpdates(): void {
    if (this.socket) {
      this.socket.emit('subscribe_memory');
    }
  }

  subscribeToKnowledgeUpdates(nodeIds?: string[]): void {
    if (this.socket) {
      this.socket.emit('subscribe_knowledge', { nodeIds });
    }
  }

  subscribeToSystemMetrics(): void {
    if (this.socket) {
      this.socket.emit('subscribe_metrics');
    }
  }
}

// Singleton instance
export const synapseAPI = new SynapseAPIService();

// React hooks for API integration
import { useState, useEffect, useCallback } from 'react';

export function useSynapseAPI() {
  const [isConnected, setIsConnected] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);

  useEffect(() => {
    const handleConnect = () => {
      setIsConnected(true);
      setConnectionError(null);
    };

    const handleDisconnect = () => {
      setIsConnected(false);
    };

    const handleError = (error: any) => {
      setConnectionError(error.message || 'Connection error');
    };

    synapseAPI.on('connect', handleConnect);
    synapseAPI.on('disconnect', handleDisconnect);
    synapseAPI.on('error', handleError);

    return () => {
      synapseAPI.off('connect', handleConnect);
      synapseAPI.off('disconnect', handleDisconnect);
      synapseAPI.off('error', handleError);
    };
  }, []);

  const connect = useCallback(async () => {
    try {
      await synapseAPI.connectWebSocket();
    } catch (error) {
      console.error('Failed to connect to WebSocket:', error);
    }
  }, []);

  const disconnect = useCallback(() => {
    synapseAPI.disconnectWebSocket();
  }, []);

  return {
    api: synapseAPI,
    isConnected,
    connectionError,
    connect,
    disconnect
  };
}

export function useSystemMetrics() {
  const [metrics, setMetrics] = useState<SystemMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchMetrics = useCallback(async () => {
    try {
      setLoading(true);
      const data = await synapseAPI.getSystemMetrics();
      setMetrics(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch metrics');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMetrics();

    // Subscribe to real-time updates
    const handleMetricsUpdate = (data: SystemMetrics) => {
      setMetrics(data);
    };

    synapseAPI.on('metrics_update', handleMetricsUpdate);
    synapseAPI.subscribeToSystemMetrics();

    return () => {
      synapseAPI.off('metrics_update', handleMetricsUpdate);
    };
  }, [fetchMetrics]);

  return { metrics, loading, error, refetch: fetchMetrics };
}

export function useDocumentProcessing() {
  const [documents, setDocuments] = useState<ProcessingDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDocuments = useCallback(async () => {
    try {
      setLoading(true);
      const data = await synapseAPI.getDocuments();
      setDocuments(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch documents');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDocuments();

    const handleDocumentUpdate = (data: any) => {
      setDocuments(prev => 
        prev.map(doc => 
          doc.id === data.documentId 
            ? { ...doc, ...data.updates }
            : doc
        )
      );
    };

    const handleDocumentComplete = (data: any) => {
      fetchDocuments(); // Refresh list
    };

    synapseAPI.on('processing_update', handleDocumentUpdate);
    synapseAPI.on('document_complete', handleDocumentComplete);

    return () => {
      synapseAPI.off('processing_update', handleDocumentUpdate);
      synapseAPI.off('document_complete', handleDocumentComplete);
    };
  }, [fetchDocuments]);

  const processDocument = useCallback(async (documentId: string) => {
    try {
      const result = await synapseAPI.processDocument(documentId);
      await fetchDocuments(); // Refresh list
      return result;
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Failed to process document');
      throw error;
    }
  }, [fetchDocuments]);

  const uploadDocument = useCallback(async (file: File) => {
    try {
      const result = await synapseAPI.uploadDocument(file);
      await fetchDocuments(); // Refresh list
      return result;
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Failed to upload document');
      throw error;
    }
  }, [fetchDocuments]);

  return {
    documents,
    loading,
    error,
    processDocument,
    uploadDocument,
    refetch: fetchDocuments
  };
}

export default SynapseAPIService;