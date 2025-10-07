// Type definitions for Synapse Neural UI components

export interface BaseResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

// Neural Pipeline Types
export interface NeuralPipelineStage {
  id: string;
  name: string;
  status: 'waiting' | 'processing' | 'completed' | 'error' | 'paused';
  progress: number;
  processingTime?: number;
  neuronsActive?: number;
  synapseStrength?: number;
  errorMessage?: string;
  startTime?: Date;
  endTime?: Date;
}

export interface NeuralPipelineMetrics {
  totalStages: number;
  completedStages: number;
  activeStage: string | null;
  overallProgress: number;
  estimatedTimeRemaining: number;
  averageProcessingTime: number;
}

// Knowledge Graph Types
export interface GraphNode {
  id: string;
  label: string;
  type: 'concept' | 'entity' | 'topic' | 'memory' | 'synapse';
  x: number;
  y: number;
  strength: number;
  connections: number;
  decayLevel: number;
  size: number;
  color: string;
  metadata?: {
    created: string;
    lastAccessed: string;
    accessCount: number;
    importance: number;
    description?: string;
    tags?: string[];
  };
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  weight: number;
  type: 'semantic' | 'causal' | 'temporal' | 'hierarchical' | 'associative';
  strength: number;
  decayRate: number;
  bidirectional?: boolean;
  metadata?: {
    created: string;
    lastActivated: string;
    activationCount: number;
    confidence: number;
  };
}

export interface KnowledgeGraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
  metadata: {
    totalNodes: number;
    totalEdges: number;
    averageConnections: number;
    strongestNode: string;
    weakestNode: string;
    lastUpdated: string;
  };
}

// Document Processing Types
export interface ProcessingDocument {
  id: string;
  name: string;
  type: 'pdf' | 'text' | 'web' | 'image' | 'audio' | 'video';
  size: number;
  status: 'queued' | 'processing' | 'completed' | 'error' | 'paused' | 'cancelled';
  progress: number;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  stages: {
    [stageName: string]: {
      status: 'pending' | 'processing' | 'completed' | 'error';
      progress: number;
      duration?: number;
      neuronsEngaged?: number;
      errorMessage?: string;
    };
  };
  results?: {
    conceptsExtracted: number;
    relationshipsFormed: number;
    memoriesConsolidated: number;
    neuralPathways: number;
    confidenceScore: number;
    qualityMetrics: {
      accuracy: number;
      completeness: number;
      relevance: number;
    };
  };
  metrics?: {
    processingTime: number;
    tokenCount: number;
    complexityScore: number;
    confidenceLevel: number;
    resourceUsage: {
      cpu: number;
      memory: number;
      gpu?: number;
    };
  };
  timestamps: {
    created: string;
    started?: string;
    completed?: string;
    lastUpdated: string;
  };
  source?: {
    url?: string;
    uploadedBy?: string;
    originalPath?: string;
  };
}

export interface ProcessingQueue {
  totalItems: number;
  activeItems: number;
  pendingItems: number;
  completedToday: number;
  avgProcessingTime: number;
  currentThroughput: number;
  estimatedWaitTime: number;
}

// Memory System Types
export interface MemoryUnit {
  id: string;
  label: string;
  type: 'episodic' | 'semantic' | 'procedural' | 'working' | 'long_term' | 'short_term';
  content: string;
  strength: number;
  decayRate: number;
  lastAccessed: Date;
  accessCount: number;
  importance: number;
  connections: string[];
  x: number;
  y: number;
  size: number;
  color: string;
  isDecaying: boolean;
  metadata?: {
    created: string;
    source?: string;
    tags?: string[];
    associatedDocuments?: string[];
    neuralPathway?: string;
    consolidationLevel: number;
  };
}

export interface MemoryDecaySettings {
  baseDecayRate: number;
  accessBoost: number;
  importanceWeight: number;
  connectionStrengthFactor: number;
  timeAcceleration: number;
  decayThreshold: number;
  strengthenThreshold: number;
}

export interface MemoryStats {
  totalMemories: number;
  strongMemories: number;
  decayingMemories: number;
  averageStrength: number;
  averageDecayRate: number;
  oldestMemory: string;
  mostAccessed: string;
  recentlyCreated: number;
  scheduledForDeletion: number;
}

// Real-time Monitoring Types
export interface ProcessingMetric {
  id: string;
  name: string;
  value: number;
  unit: string;
  trend: 'up' | 'down' | 'stable';
  critical: boolean;
  target?: number;
  threshold?: {
    warning: number;
    critical: number;
  };
  color: string;
  category: 'performance' | 'resource' | 'business' | 'neural';
  history: Array<{
    timestamp: number;
    value: number;
  }>;
}

export interface SystemEvent {
  id: string;
  timestamp: Date;
  type: 'info' | 'warning' | 'error' | 'success' | 'debug';
  source: string;
  message: string;
  details?: any;
  severity: 'low' | 'medium' | 'high' | 'critical';
  acknowledged?: boolean;
  resolvedAt?: Date;
  tags?: string[];
}

export interface ProcessingStage {
  id: string;
  name: string;
  status: 'idle' | 'processing' | 'completed' | 'error' | 'overloaded';
  throughput: number;
  latency: number;
  queueSize: number;
  errorRate: number;
  resourceUtilization: {
    cpu: number;
    memory: number;
    gpu?: number;
  };
  workers: {
    total: number;
    active: number;
    idle: number;
    failed: number;
  };
}

export interface SystemHealth {
  overall: 'healthy' | 'warning' | 'critical' | 'unknown';
  components: {
    [componentName: string]: {
      status: 'healthy' | 'warning' | 'critical' | 'offline';
      lastCheck: string;
      details?: string;
    };
  };
  uptime: number;
  version: string;
  environment: string;
}

// WebSocket Message Types
export interface WebSocketMessage {
  type: string;
  payload: any;
  timestamp: string;
  source: string;
  id: string;
  correlationId?: string;
}

export interface EventSubscription {
  events: string[];
  filters?: {
    source?: string[];
    severity?: string[];
    tags?: string[];
  };
  callback: (message: WebSocketMessage) => void;
}

// API Response Types
export interface APIError {
  code: string;
  message: string;
  details?: any;
  timestamp: string;
  requestId?: string;
}

export interface ConnectionStatus {
  backend: boolean;
  websocket: boolean;
  neural: boolean;
  database: boolean;
  lastUpdate: Date;
  errors: APIError[];
}

// UI Component Props Types
export interface BaseComponentProps {
  className?: string;
  style?: React.CSSProperties;
  testId?: string;
}

export interface VisualizationProps extends BaseComponentProps {
  width?: number;
  height?: number;
  autoResize?: boolean;
  theme?: 'dark' | 'light';
}

export interface InteractiveComponentProps extends BaseComponentProps {
  onItemClick?: (item: any) => void;
  onItemHover?: (item: any) => void;
  onSelectionChange?: (selection: any[]) => void;
}

// Configuration Types
export interface UIConfiguration {
  theme: 'dark' | 'light' | 'auto';
  animations: boolean;
  realTimeUpdates: boolean;
  updateInterval: number;
  maxHistoryPoints: number;
  autoSave: boolean;
  notifications: {
    enabled: boolean;
    position: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
    duration: number;
    maxVisible: number;
  };
  performance: {
    enableVirtualization: boolean;
    batchSize: number;
    throttleInterval: number;
  };
}

export interface APIConfiguration {
  baseUrl: string;
  websocketUrl: string;
  timeout: number;
  retryAttempts: number;
  retryDelay: number;
  enableCaching: boolean;
  cacheTimeout: number;
}

// Search and Filter Types
export interface SearchQuery {
  term: string;
  filters: {
    [key: string]: any;
  };
  sortBy: string;
  sortOrder: 'asc' | 'desc';
  page: number;
  pageSize: number;
}

export interface SearchResult<T> {
  items: T[];
  total: number;
  facets: {
    [key: string]: Array<{
      value: string;
      count: number;
    }>;
  };
  query: SearchQuery;
  executionTime: number;
}

// Export and Import Types
export interface ExportOptions {
  format: 'json' | 'csv' | 'xml' | 'graphml' | 'cypher';
  includeMetadata: boolean;
  dateRange?: {
    start: Date;
    end: Date;
  };
  filters?: {
    [key: string]: any;
  };
}

export interface ExportResult {
  format: string;
  data: string | Blob;
  filename: string;
  size: number;
  metadata: {
    exportedAt: string;
    recordCount: number;
    compressionRatio?: number;
  };
}

// Utility Types
export type DeepPartial<T> = {
  [P in keyof T]?: DeepPartial<T[P]>;
};

export type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

export type RequireAtLeastOne<T, Keys extends keyof T = keyof T> =
  Pick<T, Exclude<keyof T, Keys>> & 
  {
    [K in Keys]-?: Required<Pick<T, K>> & Partial<Pick<T, Exclude<Keys, K>>>;
  }[Keys];

// State Management Types
export interface AppState {
  ui: {
    activeView: string;
    sidebarCollapsed: boolean;
    fullscreen: boolean;
    loading: boolean;
    error: string | null;
  };
  connection: ConnectionStatus;
  pipeline: {
    stages: NeuralPipelineStage[];
    metrics: NeuralPipelineMetrics;
    isRunning: boolean;
  };
  knowledge: {
    nodes: GraphNode[];
    edges: GraphEdge[];
    selectedNode: string | null;
    searchQuery: string;
  };
  documents: {
    items: ProcessingDocument[];
    queue: ProcessingQueue;
    selectedDocument: string | null;
  };
  memory: {
    units: MemoryUnit[];
    stats: MemoryStats;
    settings: MemoryDecaySettings;
    isSimulating: boolean;
  };
  monitoring: {
    metrics: ProcessingMetric[];
    events: SystemEvent[];
    systemHealth: SystemHealth;
    alertsEnabled: boolean;
  };
}

// Action Types for State Management
export type AppAction =
  | { type: 'SET_ACTIVE_VIEW'; payload: string }
  | { type: 'TOGGLE_SIDEBAR' }
  | { type: 'TOGGLE_FULLSCREEN' }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_ERROR'; payload: string | null }
  | { type: 'UPDATE_CONNECTION_STATUS'; payload: Partial<ConnectionStatus> }
  | { type: 'UPDATE_PIPELINE_STAGES'; payload: NeuralPipelineStage[] }
  | { type: 'UPDATE_KNOWLEDGE_GRAPH'; payload: { nodes: GraphNode[]; edges: GraphEdge[] } }
  | { type: 'SELECT_KNOWLEDGE_NODE'; payload: string | null }
  | { type: 'UPDATE_DOCUMENTS'; payload: ProcessingDocument[] }
  | { type: 'SELECT_DOCUMENT'; payload: string | null }
  | { type: 'UPDATE_MEMORY_UNITS'; payload: MemoryUnit[] }
  | { type: 'UPDATE_MEMORY_SETTINGS'; payload: Partial<MemoryDecaySettings> }
  | { type: 'UPDATE_METRICS'; payload: ProcessingMetric[] }
  | { type: 'ADD_SYSTEM_EVENT'; payload: SystemEvent }
  | { type: 'UPDATE_SYSTEM_HEALTH'; payload: SystemHealth }
  | { type: 'TOGGLE_ALERTS'; payload: boolean };