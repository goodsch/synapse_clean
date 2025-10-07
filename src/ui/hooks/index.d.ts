// Type definitions for custom hooks

export interface NeuralProcessingState {
  isProcessing: boolean;
  currentStage: string;
  progress: number;
  error?: string;
}

export interface SystemHealthState {
  status: 'healthy' | 'degraded' | 'unhealthy';
  metrics: Record<string, any>;
  lastCheck: Date;
}

export interface WebSocketState {
  connected: boolean;
  send: (data: any) => void;
  lastMessage: any;
}

export interface MemoryDecayState {
  decayRate: number;
  pathways: Array<any>;
  lastUpdate: Date;
}

export function useNeuralProcessing(): NeuralProcessingState;
export function useSystemHealth(): SystemHealthState;
export function useWebSocket(url: string): WebSocketState;
export function useMemoryDecay(): MemoryDecayState;