/**
 * API clients export and factory
 */

import { MainApiClient } from './main-api';
import { NeuralApiClient } from './neural-api';
import { WebSocketClient } from './websocket';
import { ApiConfig } from '../types';

// Default configuration
const DEFAULT_CONFIG: ApiConfig = {
  main_api: {
    base_url: 'http://localhost:8080',
    timeout: 10000,
  },
  neural_api: {
    base_url: 'http://localhost:8001',
    timeout: 15000, // Neural processing might take longer
  },
  websocket: {
    url: 'http://localhost:8080',
    reconnect_interval: 1000,
    max_reconnect_attempts: 5,
  },
  cache: {
    ttl: 300000, // 5 minutes
    max_size: 1000,
  },
};

// Client instances (singleton pattern)
let mainApiInstance: MainApiClient | null = null;
let neuralApiInstance: NeuralApiClient | null = null;
let webSocketInstance: WebSocketClient | null = null;

/**
 * Get or create the main API client instance
 */
export function getMainApiClient(config?: Partial<ApiConfig>): MainApiClient {
  if (!mainApiInstance) {
    const finalConfig = config ? { ...DEFAULT_CONFIG, ...config } : DEFAULT_CONFIG;
    mainApiInstance = new MainApiClient({
      baseURL: finalConfig.main_api.base_url,
      timeout: finalConfig.main_api.timeout,
      enableCache: true,
      cacheTimeout: finalConfig.cache.ttl,
      retryAttempts: 3,
      retryDelay: 1000,
    });
  }
  return mainApiInstance;
}

/**
 * Get or create the neural API client instance
 */
export function getNeuralApiClient(config?: Partial<ApiConfig>): NeuralApiClient {
  if (!neuralApiInstance) {
    const finalConfig = config ? { ...DEFAULT_CONFIG, ...config } : DEFAULT_CONFIG;
    neuralApiInstance = new NeuralApiClient({
      baseURL: finalConfig.neural_api.base_url,
      timeout: finalConfig.neural_api.timeout,
      enableCache: false, // Neural data changes frequently
      retryAttempts: 2,
      retryDelay: 500,
    });
  }
  return neuralApiInstance;
}

/**
 * Get or create the WebSocket client instance
 */
export function getWebSocketClient(config?: Partial<ApiConfig>): WebSocketClient {
  if (!webSocketInstance) {
    const finalConfig = config ? { ...DEFAULT_CONFIG, ...config } : DEFAULT_CONFIG;
    webSocketInstance = new WebSocketClient({
      url: finalConfig.websocket.url,
      reconnectionAttempts: finalConfig.websocket.max_reconnect_attempts,
      reconnectionDelay: finalConfig.websocket.reconnect_interval,
      timeout: 5000,
      autoConnect: true,
    });
  }
  return webSocketInstance;
}

/**
 * Initialize all API clients with custom configuration
 */
export function initializeApiClients(config: Partial<ApiConfig>) {
  // Clear existing instances
  if (mainApiInstance) {
    mainApiInstance.clearCache();
  }
  if (webSocketInstance) {
    webSocketInstance.destroy();
  }
  
  mainApiInstance = null;
  neuralApiInstance = null;
  webSocketInstance = null;
  
  // Create new instances with config
  getMainApiClient(config);
  getNeuralApiClient(config);
  getWebSocketClient(config);
}

/**
 * Health check for all API services
 */
export async function checkApiHealth(): Promise<{
  main_api: boolean;
  neural_api: boolean;
  websocket: boolean;
}> {
  const mainApi = getMainApiClient();
  const neuralApi = getNeuralApiClient();
  const webSocket = getWebSocketClient();
  
  const [mainHealth, neuralHealth] = await Promise.allSettled([
    mainApi.healthCheck(),
    neuralApi.healthCheck(),
  ]);
  
  return {
    main_api: mainHealth.status === 'fulfilled' && mainHealth.value,
    neural_api: neuralHealth.status === 'fulfilled' && neuralHealth.value,
    websocket: webSocket.getConnectionStatus().connected,
  };
}

/**
 * Cleanup all API clients
 */
export function cleanupApiClients(): void {
  if (mainApiInstance) {
    mainApiInstance.clearCache();
  }
  
  if (webSocketInstance) {
    webSocketInstance.destroy();
  }
  
  mainApiInstance = null;
  neuralApiInstance = null;
  webSocketInstance = null;
}

// Export client classes for direct usage if needed
export { MainApiClient } from './main-api';
export { NeuralApiClient } from './neural-api';
export { WebSocketClient } from './websocket';
export { BaseApiClient } from './base';

// Export types
export type { BaseClientConfig } from './base';
export type { WebSocketClientConfig } from './websocket';