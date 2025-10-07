/**
 * WebSocket client for real-time updates
 * Handles connection management, event handling, and reconnection logic
 */

import { io, Socket } from 'socket.io-client';
import {
  WebSocketEvent,
  WebSocketEventType,
  ProcessingUpdateEvent,
  DocumentChangeEvent,
  DecayAlertEvent,
} from '../types';

export interface WebSocketClientConfig {
  url: string;
  reconnectionAttempts?: number;
  reconnectionDelay?: number;
  timeout?: number;
  autoConnect?: boolean;
}

export type EventHandler<T = any> = (data: T) => void;

export class WebSocketClient {
  private socket: Socket | null = null;
  private eventHandlers = new Map<WebSocketEventType, Set<EventHandler>>();
  private reconnectAttempts = 0;
  private isConnected = false;
  private connectionPromise: Promise<void> | null = null;
  private heartbeatInterval: NodeJS.Timeout | null = null;

  constructor(private config: WebSocketClientConfig) {
    if (config.autoConnect !== false) {
      this.connect();
    }
  }

  // ===============================
  // Connection Management
  // ===============================

  async connect(): Promise<void> {
    if (this.connectionPromise) {
      return this.connectionPromise;
    }

    this.connectionPromise = this.establishConnection();
    return this.connectionPromise;
  }

  private async establishConnection(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.socket = io(this.config.url, {
        timeout: this.config.timeout || 5000,
        reconnection: true,
        reconnectionAttempts: this.config.reconnectionAttempts || 5,
        reconnectionDelay: this.config.reconnectionDelay || 1000,
        transports: ['websocket', 'polling'],
      });

      this.socket.on('connect', () => {
        console.log('WebSocket connected');
        this.isConnected = true;
        this.reconnectAttempts = 0;
        this.connectionPromise = null;
        this.startHeartbeat();
        this.setupEventHandlers();
        resolve();
      });

      this.socket.on('disconnect', (reason) => {
        console.log('WebSocket disconnected:', reason);
        this.isConnected = false;
        this.stopHeartbeat();
        
        // Handle different disconnect reasons
        if (reason === 'io server disconnect') {
          // Server disconnected, reconnect manually
          setTimeout(() => this.connect(), 1000);
        }
      });

      this.socket.on('connect_error', (error) => {
        console.error('WebSocket connection error:', error);
        this.isConnected = false;
        this.reconnectAttempts++;
        
        if (this.reconnectAttempts >= (this.config.reconnectionAttempts || 5)) {
          this.connectionPromise = null;
          reject(new Error(`Failed to connect after ${this.reconnectAttempts} attempts`));
        }
      });

      this.socket.on('reconnect', (attemptNumber) => {
        console.log(`WebSocket reconnected after ${attemptNumber} attempts`);
        this.isConnected = true;
        this.reconnectAttempts = 0;
      });

      this.socket.on('reconnect_error', (error) => {
        console.error('WebSocket reconnection error:', error);
      });

      this.socket.on('reconnect_failed', () => {
        console.error('WebSocket reconnection failed');
        this.isConnected = false;
        this.connectionPromise = null;
        reject(new Error('Reconnection failed'));
      });
    });
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.isConnected = false;
    this.connectionPromise = null;
    this.stopHeartbeat();
  }

  // ===============================
  // Heartbeat Management
  // ===============================

  private startHeartbeat(): void {
    this.heartbeatInterval = setInterval(() => {
      if (this.socket && this.isConnected) {
        this.socket.emit('ping');
      }
    }, 30000); // Send ping every 30 seconds
  }

  private stopHeartbeat(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  // ===============================
  // Event Handling Setup
  // ===============================

  private setupEventHandlers(): void {
    if (!this.socket) return;

    // Generic event handler for all WebSocket events
    this.socket.onAny((eventType: string, data: any) => {
      this.handleEvent(eventType as WebSocketEventType, data);
    });

    // Specific event handlers
    this.socket.on('processing_update', (data: ProcessingUpdateEvent) => {
      this.handleEvent('processing_update', data);
    });

    this.socket.on('document_change', (data: DocumentChangeEvent) => {
      this.handleEvent('document_change', data);
    });

    this.socket.on('entity_update', (data: any) => {
      this.handleEvent('entity_update', data);
    });

    this.socket.on('relationship_change', (data: any) => {
      this.handleEvent('relationship_change', data);
    });

    this.socket.on('decay_alert', (data: DecayAlertEvent) => {
      this.handleEvent('decay_alert', data);
    });

    this.socket.on('system_health', (data: any) => {
      this.handleEvent('system_health', data);
    });

    this.socket.on('user_activity', (data: any) => {
      this.handleEvent('user_activity', data);
    });

    this.socket.on('pong', () => {
      // Heartbeat response received
    });

    this.socket.on('error', (error) => {
      console.error('WebSocket error:', error);
    });
  }

  private handleEvent(eventType: WebSocketEventType, data: any): void {
    const handlers = this.eventHandlers.get(eventType);
    if (handlers) {
      handlers.forEach(handler => {
        try {
          handler(data);
        } catch (error) {
          console.error(`Error in event handler for ${eventType}:`, error);
        }
      });
    }
  }

  // ===============================
  // Event Subscription
  // ===============================

  on<T = any>(eventType: WebSocketEventType, handler: EventHandler<T>): () => void {
    if (!this.eventHandlers.has(eventType)) {
      this.eventHandlers.set(eventType, new Set());
    }
    
    this.eventHandlers.get(eventType)!.add(handler);

    // Return unsubscribe function
    return () => {
      const handlers = this.eventHandlers.get(eventType);
      if (handlers) {
        handlers.delete(handler);
        if (handlers.size === 0) {
          this.eventHandlers.delete(eventType);
        }
      }
    };
  }

  off(eventType: WebSocketEventType, handler?: EventHandler): void {
    const handlers = this.eventHandlers.get(eventType);
    if (handlers) {
      if (handler) {
        handlers.delete(handler);
      } else {
        handlers.clear();
      }
      
      if (handlers.size === 0) {
        this.eventHandlers.delete(eventType);
      }
    }
  }

  // ===============================
  // Event Emission
  // ===============================

  emit(eventType: string, data?: any): void {
    if (this.socket && this.isConnected) {
      this.socket.emit(eventType, data);
    } else {
      console.warn(`Cannot emit ${eventType}: WebSocket not connected`);
    }
  }

  // ===============================
  // Subscription Management
  // ===============================

  subscribeToProcessing(processingId?: string): void {
    this.emit('subscribe', {
      type: 'processing',
      processing_id: processingId,
    });
  }

  unsubscribeFromProcessing(processingId?: string): void {
    this.emit('unsubscribe', {
      type: 'processing',
      processing_id: processingId,
    });
  }

  subscribeToDocument(documentId: string): void {
    this.emit('subscribe', {
      type: 'document',
      document_id: documentId,
    });
  }

  unsubscribeFromDocument(documentId: string): void {
    this.emit('unsubscribe', {
      type: 'document',
      document_id: documentId,
    });
  }

  subscribeToEntity(entityId: string): void {
    this.emit('subscribe', {
      type: 'entity',
      entity_id: entityId,
    });
  }

  unsubscribeFromEntity(entityId: string): void {
    this.emit('unsubscribe', {
      type: 'entity',
      entity_id: entityId,
    });
  }

  subscribeToDecayAlerts(): void {
    this.emit('subscribe', {
      type: 'decay_alerts',
    });
  }

  unsubscribeFromDecayAlerts(): void {
    this.emit('unsubscribe', {
      type: 'decay_alerts',
    });
  }

  subscribeToSystemHealth(): void {
    this.emit('subscribe', {
      type: 'system_health',
    });
  }

  unsubscribeFromSystemHealth(): void {
    this.emit('unsubscribe', {
      type: 'system_health',
    });
  }

  // ===============================
  // Utility Methods
  // ===============================

  getConnectionStatus(): {
    connected: boolean;
    reconnectAttempts: number;
    socketId?: string;
  } {
    return {
      connected: this.isConnected,
      reconnectAttempts: this.reconnectAttempts,
      socketId: this.socket?.id,
    };
  }

  async waitForConnection(): Promise<void> {
    if (this.isConnected) return;
    
    if (this.connectionPromise) {
      return this.connectionPromise;
    }
    
    return this.connect();
  }

  // Debounced event emitter for high-frequency events
  private debouncedEmitters = new Map<string, NodeJS.Timeout>();

  emitDebounced(eventType: string, data: any, delay: number = 100): void {
    const key = `${eventType}_${JSON.stringify(data)}`;
    
    if (this.debouncedEmitters.has(key)) {
      clearTimeout(this.debouncedEmitters.get(key)!);
    }
    
    const timeout = setTimeout(() => {
      this.emit(eventType, data);
      this.debouncedEmitters.delete(key);
    }, delay);
    
    this.debouncedEmitters.set(key, timeout);
  }

  // Clean up debounced emitters
  destroy(): void {
    this.debouncedEmitters.forEach(timeout => clearTimeout(timeout));
    this.debouncedEmitters.clear();
    this.disconnect();
  }
}