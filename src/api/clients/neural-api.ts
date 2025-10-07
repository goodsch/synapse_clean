/**
 * Neural API client for processing, pathways, and memory operations (port 8001)
 * Handles neural processing pipeline, pathway management, and memory decay
 */

import { BaseApiClient, BaseClientConfig } from './base';
import {
  ProcessingStatus,
  NeuralPathway,
  MemoryDecayData,
  StrengthenRequest,
} from '../types';

export class NeuralApiClient extends BaseApiClient {
  constructor(config: BaseClientConfig) {
    super({
      ...config,
      enableCache: false, // Neural data changes frequently
      retryAttempts: 2, // Fewer retries for real-time data
    });
  }

  // ===============================
  // Processing Pipeline Operations
  // ===============================

  async getProcessingStatus(): Promise<{
    active_jobs: ProcessingStatus[];
    queue_size: number;
    average_processing_time: number;
    success_rate: number;
  }> {
    return this.get('/api/processing');
  }

  async getProcessingJob(id: string): Promise<ProcessingStatus> {
    return this.get(`/api/processing/${id}`);
  }

  async startProcessing(params: {
    document_ids?: string[];
    entity_ids?: string[];
    pipeline_type?: 'full' | 'incremental' | 'decay_only';
    priority?: 'low' | 'normal' | 'high';
    options?: Record<string, any>;
  }): Promise<ProcessingStatus> {
    return this.post('/api/processing/start', params);
  }

  async pauseProcessing(id: string): Promise<ProcessingStatus> {
    return this.post(`/api/processing/${id}/pause`);
  }

  async resumeProcessing(id: string): Promise<ProcessingStatus> {
    return this.post(`/api/processing/${id}/resume`);
  }

  async cancelProcessing(id: string): Promise<void> {
    return this.delete(`/api/processing/${id}`);
  }

  async retryProcessing(id: string): Promise<ProcessingStatus> {
    return this.post(`/api/processing/${id}/retry`);
  }

  async getProcessingLogs(
    id: string,
    params?: { limit?: number; offset?: number; level?: 'debug' | 'info' | 'warn' | 'error' }
  ): Promise<{
    logs: Array<{
      timestamp: string;
      level: string;
      message: string;
      context?: Record<string, any>;
    }>;
    total: number;
  }> {
    return this.get(`/api/processing/${id}/logs`, params);
  }

  // ===============================
  // Neural Pathway Operations
  // ===============================

  async getPathways(params?: {
    type?: NeuralPathway['type'];
    min_strength?: number;
    max_strength?: number;
    active_only?: boolean;
    sort_by?: 'strength' | 'activation_count' | 'last_activated';
    limit?: number;
    offset?: number;
  }): Promise<{
    pathways: NeuralPathway[];
    total: number;
    statistics: {
      total_pathways: number;
      by_type: Record<NeuralPathway['type'], number>;
      avg_strength: number;
      most_active: NeuralPathway;
    };
  }> {
    return this.get('/api/pathways', params);
  }

  async getPathway(id: string): Promise<NeuralPathway> {
    return this.get(`/api/pathways/${id}`);
  }

  async createPathway(data: {
    name: string;
    type: NeuralPathway['type'];
    nodes: string[];
    initial_strength?: number;
    metadata?: Record<string, any>;
  }): Promise<NeuralPathway> {
    return this.post('/api/pathways', data);
  }

  async updatePathway(id: string, data: Partial<NeuralPathway>): Promise<NeuralPathway> {
    return this.put(`/api/pathways/${id}`, data);
  }

  async deletePathway(id: string): Promise<void> {
    return this.delete(`/api/pathways/${id}`);
  }

  async activatePathway(id: string, context?: Record<string, any>): Promise<NeuralPathway> {
    return this.post(`/api/pathways/${id}/activate`, { context });
  }

  async getPathwayConnections(id: string): Promise<{
    incoming: NeuralPathway[];
    outgoing: NeuralPathway[];
    related: NeuralPathway[];
  }> {
    return this.get(`/api/pathways/${id}/connections`);
  }

  async findPathwaysBetween(
    sourceNodes: string[],
    targetNodes: string[],
    maxDepth: number = 3
  ): Promise<{
    direct_pathways: NeuralPathway[];
    indirect_pathways: Array<{
      pathway: NeuralPathway[];
      strength: number;
      depth: number;
    }>;
  }> {
    return this.post('/api/pathways/find-between', {
      source_nodes: sourceNodes,
      target_nodes: targetNodes,
      max_depth: maxDepth,
    });
  }

  // ===============================
  // Memory Decay Operations
  // ===============================

  async getDecayData(params?: {
    pathway_ids?: string[];
    urgency?: 'low' | 'medium' | 'high';
    threshold?: number;
    prediction_days?: number[];
  }): Promise<{
    decay_data: MemoryDecayData[];
    statistics: {
      total_pathways: number;
      at_risk: number;
      critical: number;
      stable: number;
      avg_decay_rate: number;
    };
  }> {
    return this.get('/api/decay', params);
  }

  async getDecayPredictions(
    pathwayIds: string[],
    timeframes: number[] = [7, 30, 90]
  ): Promise<Record<string, {
    current_strength: number;
    predictions: Array<{
      days: number;
      predicted_strength: number;
      probability: number;
    }>;
  }>> {
    return this.post('/api/decay/predictions', {
      pathway_ids: pathwayIds,
      timeframes,
    });
  }

  async getDecayAlerts(): Promise<{
    critical: Array<{
      pathway: NeuralPathway;
      decay_data: MemoryDecayData;
      urgency: 'high';
      recommended_action: string;
    }>;
    warning: Array<{
      pathway: NeuralPathway;
      decay_data: MemoryDecayData;
      urgency: 'medium';
      days_until_critical: number;
    }>;
  }> {
    return this.get('/api/decay/alerts');
  }

  async simulateDecay(
    pathwayIds: string[],
    timespan: number,
    decayRateModifier?: number
  ): Promise<Record<string, {
    initial_strength: number;
    final_strength: number;
    decay_curve: Array<{ day: number; strength: number }>;
  }>> {
    return this.post('/api/decay/simulate', {
      pathway_ids: pathwayIds,
      timespan,
      decay_rate_modifier: decayRateModifier,
    });
  }

  // ===============================
  // Pathway Strengthening Operations
  // ===============================

  async strengthenPathways(request: StrengthenRequest): Promise<{
    strengthened: Array<{
      pathway_id: string;
      old_strength: number;
      new_strength: number;
      boost_applied: number;
    }>;
    failed: Array<{
      pathway_id: string;
      error: string;
    }>;
  }> {
    return this.post('/api/strengthen', request);
  }

  async getStrengtheningHistory(
    pathwayId?: string,
    limit: number = 50
  ): Promise<Array<{
    pathway_id: string;
    timestamp: string;
    old_strength: number;
    new_strength: number;
    boost_factor: number;
    reason?: string;
    user_id?: string;
  }>> {
    const params = pathwayId ? { pathway_id: pathwayId, limit } : { limit };
    return this.get('/api/strengthen/history', params);
  }

  async suggestStrengthening(params?: {
    max_suggestions?: number;
    min_decay_risk?: number;
    prioritize_by?: 'usage' | 'importance' | 'decay_risk';
  }): Promise<Array<{
    pathway: NeuralPathway;
    decay_data: MemoryDecayData;
    reason: string;
    recommended_boost: number;
    urgency: 'low' | 'medium' | 'high';
  }>> {
    return this.get('/api/strengthen/suggestions', params);
  }

  // ===============================
  // Neural Analytics Operations
  // ===============================

  async getNetworkMetrics(): Promise<{
    total_pathways: number;
    active_pathways: number;
    average_strength: number;
    network_density: number;
    clustering_coefficient: number;
    small_world_index: number;
    growth_rate: {
      pathways_per_day: number;
      activations_per_day: number;
    };
  }> {
    return this.get('/api/analytics/network');
  }

  async getActivationPatterns(timeframe: '1h' | '1d' | '7d' | '30d' = '7d'): Promise<{
    timeline: Array<{
      timestamp: string;
      activations: number;
      unique_pathways: number;
      avg_strength: number;
    }>;
    top_pathways: Array<{
      pathway: NeuralPathway;
      activation_count: number;
      strength_trend: number;
    }>;
    patterns: {
      peak_hours: number[];
      activation_clusters: string[];
      correlation_matrix: Record<string, Record<string, number>>;
    };
  }> {
    return this.get('/api/analytics/activation-patterns', { timeframe });
  }

  async getMemoryHealth(): Promise<{
    overall_score: number;
    factors: {
      retention_rate: number;
      pathway_diversity: number;
      network_connectivity: number;
      decay_management: number;
    };
    recommendations: Array<{
      type: 'strengthen' | 'create' | 'prune' | 'activate';
      priority: 'low' | 'medium' | 'high';
      description: string;
      pathway_ids?: string[];
    }>;
  }> {
    return this.get('/api/analytics/memory-health');
  }

  // ===============================
  // System Operations
  // ===============================

  async getNeuralSystemInfo(): Promise<{
    version: string;
    status: 'healthy' | 'degraded' | 'unhealthy';
    uptime: number;
    processing_queue: {
      size: number;
      oldest_job_age: number;
      average_processing_time: number;
    };
    memory_usage: {
      pathways: number;
      activations: number;
      decay_calculations: number;
    };
    performance: {
      avg_response_time: number;
      requests_per_second: number;
      error_rate: number;
    };
  }> {
    return this.get('/api/system/info');
  }

  async runMaintenance(operations: {
    cleanup_expired?: boolean;
    recalculate_decay?: boolean;
    optimize_pathways?: boolean;
    update_statistics?: boolean;
  }): Promise<{
    task_id: string;
    operations: string[];
    estimated_duration: number;
  }> {
    return this.post('/api/system/maintenance', operations);
  }

  async exportNeuralData(format: 'json' | 'csv' | 'graphml' = 'json'): Promise<{
    download_url: string;
    expires_at: string;
    file_size: number;
  }> {
    return this.post('/api/system/export', { format });
  }
}