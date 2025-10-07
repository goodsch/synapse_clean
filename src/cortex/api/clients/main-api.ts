/**
 * Main API client for core Synapse operations (port 8080)
 * Handles documents, entities, relationships, search, and graph data
 */

import { BaseApiClient, BaseClientConfig } from './base';
import {
  Document,
  DocumentCreateRequest,
  DocumentUpdateRequest,
  Entity,
  Relationship,
  GraphData,
  SearchQuery,
  SearchResponse,
  PaginatedResponse,
} from '../types';

export class MainApiClient extends BaseApiClient {
  constructor(config: BaseClientConfig) {
    super({
      ...config,
      enableCache: true,
      cacheTimeout: 300000, // 5 minutes for main API
    });
  }

  // ===============================
  // Document Operations
  // ===============================

  async getDocuments(params?: {
    page?: number;
    limit?: number;
    type?: string;
    tags?: string[];
    search?: string;
  }): Promise<PaginatedResponse<Document>> {
    return this.get('/api/documents', params);
  }

  async getDocument(id: string): Promise<Document> {
    return this.get(`/api/documents/${id}`);
  }

  async createDocument(data: DocumentCreateRequest): Promise<Document> {
    return this.post('/api/documents', data);
  }

  async updateDocument(data: DocumentUpdateRequest): Promise<Document> {
    return this.put(`/api/documents/${data.id}`, data);
  }

  async deleteDocument(id: string): Promise<void> {
    return this.delete(`/api/documents/${id}`);
  }

  async duplicateDocument(id: string, title?: string): Promise<Document> {
    return this.post(`/api/documents/${id}/duplicate`, { title });
  }

  async getDocumentVersions(id: string): Promise<Document[]> {
    return this.get(`/api/documents/${id}/versions`);
  }

  // ===============================
  // Entity Operations
  // ===============================

  async getEntities(params?: {
    page?: number;
    limit?: number;
    type?: string;
    document_id?: string;
    min_confidence?: number;
  }): Promise<PaginatedResponse<Entity>> {
    return this.get('/api/entities', params);
  }

  async getEntity(id: string): Promise<Entity> {
    return this.get(`/api/entities/${id}`);
  }

  async createEntity(data: Partial<Entity>): Promise<Entity> {
    return this.post('/api/entities', data);
  }

  async updateEntity(id: string, data: Partial<Entity>): Promise<Entity> {
    return this.put(`/api/entities/${id}`, data);
  }

  async deleteEntity(id: string): Promise<void> {
    return this.delete(`/api/entities/${id}`);
  }

  async mergeEntities(sourceId: string, targetId: string): Promise<Entity> {
    return this.post(`/api/entities/${targetId}/merge`, { source_id: sourceId });
  }

  async getEntityRelationships(id: string): Promise<Relationship[]> {
    return this.get(`/api/entities/${id}/relationships`);
  }

  // ===============================
  // Relationship Operations
  // ===============================

  async getRelationships(params?: {
    page?: number;
    limit?: number;
    type?: string;
    entity_id?: string;
    min_strength?: number;
  }): Promise<PaginatedResponse<Relationship>> {
    return this.get('/api/relationships', params);
  }

  async getRelationship(id: string): Promise<Relationship> {
    return this.get(`/api/relationships/${id}`);
  }

  async createRelationship(data: Partial<Relationship>): Promise<Relationship> {
    return this.post('/api/relationships', data);
  }

  async updateRelationship(id: string, data: Partial<Relationship>): Promise<Relationship> {
    return this.put(`/api/relationships/${id}`, data);
  }

  async deleteRelationship(id: string): Promise<void> {
    return this.delete(`/api/relationships/${id}`);
  }

  async strengthenRelationship(id: string, factor: number): Promise<Relationship> {
    return this.post(`/api/relationships/${id}/strengthen`, { factor });
  }

  // ===============================
  // Search Operations
  // ===============================

  async search(query: SearchQuery): Promise<SearchResponse> {
    return this.post('/api/search', query);
  }

  async semanticSearch(
    query: string,
    options?: {
      limit?: number;
      threshold?: number;
      filters?: SearchQuery['filters'];
    }
  ): Promise<SearchResponse> {
    return this.post('/api/search/semantic', {
      query,
      semantic: true,
      ...options,
    });
  }

  async getSimilarDocuments(
    documentId: string,
    limit: number = 10
  ): Promise<SearchResult[]> {
    return this.get(`/api/documents/${documentId}/similar`, { limit });
  }

  async getSearchSuggestions(query: string, limit: number = 10): Promise<string[]> {
    return this.get('/api/search/suggestions', { query, limit });
  }

  // ===============================
  // Graph Operations
  // ===============================

  async getGraphData(params?: {
    center_entity?: string;
    depth?: number;
    min_strength?: number;
    types?: string[];
    limit?: number;
  }): Promise<GraphData> {
    return this.get('/api/graph', params);
  }

  async getSubgraph(entityIds: string[], depth: number = 2): Promise<GraphData> {
    return this.post('/api/graph/subgraph', { entity_ids: entityIds, depth });
  }

  async getShortestPath(sourceId: string, targetId: string): Promise<{
    path: string[];
    relationships: Relationship[];
    distance: number;
  }> {
    return this.get(`/api/graph/path/${sourceId}/${targetId}`);
  }

  async getClusters(params?: {
    algorithm?: 'louvain' | 'leiden' | 'modularity';
    resolution?: number;
    min_cluster_size?: number;
  }): Promise<{
    clusters: Array<{
      id: string;
      entities: string[];
      size: number;
      modularity: number;
    }>;
    modularity: number;
  }> {
    return this.get('/api/graph/clusters', params);
  }

  async getCentralityMetrics(entityId?: string): Promise<{
    betweenness: Record<string, number>;
    closeness: Record<string, number>;
    degree: Record<string, number>;
    eigenvector: Record<string, number>;
  }> {
    const params = entityId ? { entity_id: entityId } : undefined;
    return this.get('/api/graph/centrality', params);
  }

  // ===============================
  // Batch Operations
  // ===============================

  async batchCreateDocuments(documents: DocumentCreateRequest[]): Promise<Document[]> {
    return this.post('/api/documents/batch', { documents });
  }

  async batchUpdateDocuments(updates: DocumentUpdateRequest[]): Promise<Document[]> {
    return this.put('/api/documents/batch', { documents: updates });
  }

  async batchDeleteDocuments(ids: string[]): Promise<void> {
    return this.delete('/api/documents/batch', { data: { ids } });
  }

  // ===============================
  // Analytics Operations
  // ===============================

  async getAnalytics(params?: {
    timeframe?: 'day' | 'week' | 'month' | 'year';
    metrics?: string[];
  }): Promise<{
    documents: {
      total: number;
      by_type: Record<string, number>;
      growth: number;
    };
    entities: {
      total: number;
      by_type: Record<string, number>;
      avg_confidence: number;
    };
    relationships: {
      total: number;
      by_type: Record<string, number>;
      avg_strength: number;
    };
    activity: {
      searches: number;
      document_views: number;
      graph_queries: number;
    };
  }> {
    return this.get('/api/analytics', params);
  }

  // ===============================
  // System Operations
  // ===============================

  async getSystemInfo(): Promise<{
    version: string;
    status: 'healthy' | 'degraded' | 'unhealthy';
    uptime: number;
    database: {
      postgres: boolean;
      neo4j: boolean;
      qdrant: boolean;
      redis: boolean;
    };
    memory_usage: {
      used: number;
      total: number;
      percentage: number;
    };
    cpu_usage: number;
  }> {
    return this.get('/api/system/info');
  }

  async rebuildIndex(): Promise<{ task_id: string }> {
    return this.post('/api/system/rebuild-index');
  }

  async optimizeDatabase(): Promise<{ task_id: string }> {
    return this.post('/api/system/optimize');
  }
}