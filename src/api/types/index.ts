/**
 * TypeScript interfaces for Synapse API
 * Defines all data models and API contracts for both main and neural services
 */

// ===============================
// Core Document Types
// ===============================

export interface Document {
  id: string;
  title: string;
  content: string;
  type: 'note' | 'article' | 'research' | 'reference';
  tags: string[];
  created_at: string;
  updated_at: string;
  author?: string;
  source_url?: string;
  metadata: Record<string, any>;
}

export interface DocumentCreateRequest {
  title: string;
  content: string;
  type: Document['type'];
  tags?: string[];
  author?: string;
  source_url?: string;
  metadata?: Record<string, any>;
}

export interface DocumentUpdateRequest extends Partial<DocumentCreateRequest> {
  id: string;
}

// ===============================
// Entity and Relationship Types
// ===============================

export interface Entity {
  id: string;
  name: string;
  type: string;
  confidence: number;
  properties: Record<string, any>;
  document_ids: string[];
  created_at: string;
  updated_at: string;
}

export interface Relationship {
  id: string;
  source_entity_id: string;
  target_entity_id: string;
  type: string;
  strength: number;
  confidence: number;
  properties: Record<string, any>;
  document_ids: string[];
  created_at: string;
  updated_at: string;
}

export interface GraphNode {
  id: string;
  label: string;
  type: string;
  group?: string;
  size?: number;
  color?: string;
  properties?: Record<string, any>;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  type: string;
  weight?: number;
  strength?: number;
  properties?: Record<string, any>;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
  metadata: {
    total_nodes: number;
    total_edges: number;
    updated_at: string;
  };
}

// ===============================
// Search Types
// ===============================

export interface SearchQuery {
  query: string;
  filters?: {
    type?: string[];
    tags?: string[];
    date_range?: {
      from: string;
      to: string;
    };
  };
  semantic?: boolean;
  limit?: number;
  offset?: number;
}

export interface SearchResult {
  id: string;
  title: string;
  content_snippet: string;
  type: string;
  score: number;
  highlights: string[];
  metadata: Record<string, any>;
}

export interface SearchResponse {
  results: SearchResult[];
  total: number;
  query: string;
  took: number;
}

// ===============================
// Neural Processing Types
// ===============================

export interface ProcessingStatus {
  id: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  progress: number;
  stage: string;
  message: string;
  created_at: string;
  updated_at: string;
  error?: string;
}

export interface NeuralPathway {
  id: string;
  name: string;
  type: 'knowledge' | 'semantic' | 'temporal' | 'causal';
  strength: number;
  activation_count: number;
  last_activated: string;
  decay_rate: number;
  nodes: string[];
  metadata: Record<string, any>;
}

export interface MemoryDecayData {
  pathway_id: string;
  current_strength: number;
  decay_rate: number;
  last_accessed: string;
  predicted_decay: {
    days_7: number;
    days_30: number;
    days_90: number;
  };
}

export interface StrengthenRequest {
  pathway_ids: string[];
  boost_factor?: number;
  reason?: string;
}

// ===============================
// WebSocket Event Types
// ===============================

export type WebSocketEventType = 
  | 'processing_update'
  | 'document_change'
  | 'entity_update'
  | 'relationship_change'
  | 'decay_alert'
  | 'system_health'
  | 'user_activity';

export interface WebSocketEvent<T = any> {
  type: WebSocketEventType;
  data: T;
  timestamp: string;
  session_id?: string;
}

export interface ProcessingUpdateEvent {
  processing_id: string;
  status: ProcessingStatus['status'];
  progress: number;
  stage: string;
  message: string;
}

export interface DocumentChangeEvent {
  document_id: string;
  action: 'created' | 'updated' | 'deleted';
  changes?: Partial<Document>;
  user_id?: string;
}

export interface DecayAlertEvent {
  pathway_id: string;
  current_strength: number;
  threshold: number;
  urgency: 'low' | 'medium' | 'high';
}

// ===============================
// API Response Types
// ===============================

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: Record<string, any>;
  };
  meta?: {
    timestamp: string;
    request_id: string;
    version: string;
  };
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    has_more: boolean;
  };
}

// ===============================
// Configuration Types
// ===============================

export interface ApiConfig {
  main_api: {
    base_url: string;
    timeout: number;
  };
  neural_api: {
    base_url: string;
    timeout: number;
  };
  websocket: {
    url: string;
    reconnect_interval: number;
    max_reconnect_attempts: number;
  };
  cache: {
    ttl: number;
    max_size: number;
  };
}

// ===============================
// Error Types
// ===============================

export class ApiError extends Error {
  constructor(
    message: string,
    public code: string,
    public status?: number,
    public details?: Record<string, any>
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export class NetworkError extends Error {
  constructor(message: string, public originalError?: Error) {
    super(message);
    this.name = 'NetworkError';
  }
}

export class ValidationError extends Error {
  constructor(message: string, public field?: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

// ===============================
// Utility Types
// ===============================

export type RequestStatus = 'idle' | 'loading' | 'success' | 'error';

export interface RequestState<T = any> {
  status: RequestStatus;
  data: T | null;
  error: string | null;
  lastUpdated: string | null;
}

export interface CacheEntry<T = any> {
  data: T;
  timestamp: number;
  ttl: number;
}

export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};