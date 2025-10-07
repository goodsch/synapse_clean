/**
 * Real-time WebSocket Performance Monitor
 * Tracks latency, throughput, message queue, and connection stability
 */

import { uiPerformanceMonitor } from './ui-performance-monitor';

export interface WebSocketMetrics {
  latency: number;
  throughput: number; // messages per second
  messageQueue: number;
  connectionStability: number; // 0-1 scale
  reconnections: number;
  lostMessages: number;
  bandwidth: {
    incoming: number; // bytes per second
    outgoing: number;
  };
}

export interface MessageTiming {
  id: string;
  type: string;
  sentAt: number;
  receivedAt?: number;
  processedAt?: number;
  size: number;
}

class WebSocketPerformanceMonitor {
  private metrics: WebSocketMetrics = {
    latency: 0,
    throughput: 0,
    messageQueue: 0,
    connectionStability: 1,
    reconnections: 0,
    lostMessages: 0,
    bandwidth: { incoming: 0, outgoing: 0 }
  };

  private messageTimings = new Map<string, MessageTiming>();
  private recentLatencies: number[] = [];
  private messageQueue: any[] = [];
  private reconnectionCount = 0;
  private lastConnectionTime = Date.now();
  private bandwidthTracker = {
    incoming: { bytes: 0, lastReset: Date.now() },
    outgoing: { bytes: 0, lastReset: Date.now() }
  };

  private isMonitoring = false;
  private metricsInterval: NodeJS.Timeout | null = null;

  // Monitor WebSocket connection
  monitorWebSocket(ws: WebSocket) {
    if (!this.isMonitoring) {
      this.startMonitoring();
    }

    // Track connection events
    ws.addEventListener('open', () => {
      this.onConnectionOpen();
    });

    ws.addEventListener('close', () => {
      this.onConnectionClose();
    });

    ws.addEventListener('error', (error) => {
      this.onConnectionError(error);
    });

    ws.addEventListener('message', (event) => {
      this.onMessageReceived(event);
    });

    // Intercept send method to track outgoing messages
    const originalSend = ws.send.bind(ws);
    ws.send = (data: string | ArrayBuffer | Blob) => {
      this.onMessageSent(data);
      return originalSend(data);
    };
  }

  // Connection event handlers
  private onConnectionOpen() {
    const now = Date.now();
    const connectionTime = now - this.lastConnectionTime;
    
    if (this.reconnectionCount > 0) {
      console.log(`WebSocket reconnected after ${connectionTime}ms`);
    }
    
    this.updateConnectionStability(true);
    this.lastConnectionTime = now;
  }

  private onConnectionClose() {
    this.reconnectionCount++;
    this.updateConnectionStability(false);
    console.warn('WebSocket connection lost, attempting reconnect...');
  }

  private onConnectionError(error: Event) {
    console.error('WebSocket error:', error);
    this.updateConnectionStability(false);
  }

  // Message tracking
  private onMessageSent(data: string | ArrayBuffer | Blob) {
    const size = this.getDataSize(data);
    const messageId = this.generateMessageId();
    const now = Date.now();

    // Track message timing
    this.messageTimings.set(messageId, {
      id: messageId,
      type: 'outgoing',
      sentAt: now,
      size
    });

    // Update bandwidth
    this.bandwidthTracker.outgoing.bytes += size;
    
    // Add to message queue for latency measurement
    this.messageQueue.push({
      id: messageId,
      sentAt: now,
      data: this.extractMessageType(data)
    });
  }

  private onMessageReceived(event: MessageEvent) {
    const now = Date.now();
    const size = this.getDataSize(event.data);
    
    // Update bandwidth
    this.bandwidthTracker.incoming.bytes += size;
    
    try {
      const message = JSON.parse(event.data);
      
      // Check if this is a response to a sent message
      if (message.id || message.requestId) {
        this.calculateLatency(message.id || message.requestId, now);
      }
      
      // Track message processing
      const messageId = this.generateMessageId();
      this.messageTimings.set(messageId, {
        id: messageId,
        type: 'incoming',
        sentAt: now,
        receivedAt: now,
        size
      });
      
    } catch (error) {
      console.warn('Failed to parse WebSocket message:', error);
    }
  }

  // Calculate latency for request-response pairs
  private calculateLatency(messageId: string, receivedAt: number) {
    const queueIndex = this.messageQueue.findIndex(m => m.id === messageId);
    
    if (queueIndex !== -1) {
      const queuedMessage = this.messageQueue[queueIndex];
      const latency = receivedAt - queuedMessage.sentAt;
      
      this.recentLatencies.push(latency);
      
      // Keep only last 100 latency measurements
      if (this.recentLatencies.length > 100) {
        this.recentLatencies.shift();
      }
      
      // Remove from queue
      this.messageQueue.splice(queueIndex, 1);
      
      // Update metrics
      this.metrics.latency = this.calculateAverageLatency();
    }
  }

  // Metrics calculation
  private calculateAverageLatency(): number {
    if (this.recentLatencies.length === 0) return 0;
    return this.recentLatencies.reduce((sum, lat) => sum + lat, 0) / this.recentLatencies.length;
  }

  private updateConnectionStability(isConnected: boolean) {
    const stabilityFactor = isConnected ? 0.1 : -0.2;
    this.metrics.connectionStability = Math.max(0, Math.min(1, 
      this.metrics.connectionStability + stabilityFactor
    ));
  }

  private updateBandwidth() {
    const now = Date.now();
    const timeDelta = (now - this.bandwidthTracker.incoming.lastReset) / 1000;
    
    if (timeDelta >= 1) { // Update every second
      this.metrics.bandwidth.incoming = this.bandwidthTracker.incoming.bytes / timeDelta;
      this.metrics.bandwidth.outgoing = this.bandwidthTracker.outgoing.bytes / timeDelta;
      
      // Reset counters
      this.bandwidthTracker.incoming.bytes = 0;
      this.bandwidthTracker.incoming.lastReset = now;
      this.bandwidthTracker.outgoing.bytes = 0;
      this.bandwidthTracker.outgoing.lastReset = now;
    }
  }

  // Utility methods
  private getDataSize(data: string | ArrayBuffer | Blob): number {
    if (typeof data === 'string') {
      return new Blob([data]).size;
    } else if (data instanceof ArrayBuffer) {
      return data.byteLength;
    } else if (data instanceof Blob) {
      return data.size;
    }
    return 0;
  }

  private generateMessageId(): string {
    return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private extractMessageType(data: any): string {
    try {
      const parsed = JSON.parse(data);
      return parsed.type || 'unknown';
    } catch {
      return 'binary';
    }
  }

  // Start/stop monitoring
  startMonitoring() {
    if (this.isMonitoring) return;
    
    this.isMonitoring = true;
    
    // Update metrics every second
    this.metricsInterval = setInterval(() => {
      this.updateMetrics();
    }, 1000);
    
    console.log('WebSocket performance monitoring started');
  }

  stopMonitoring() {
    this.isMonitoring = false;
    
    if (this.metricsInterval) {
      clearInterval(this.metricsInterval);
      this.metricsInterval = null;
    }
    
    console.log('WebSocket performance monitoring stopped');
  }

  private updateMetrics() {
    // Update queue size
    this.metrics.messageQueue = this.messageQueue.length;
    
    // Update throughput (messages per second)
    const recentMessages = Array.from(this.messageTimings.values())
      .filter(m => Date.now() - m.sentAt < 1000);
    this.metrics.throughput = recentMessages.length;
    
    // Update bandwidth
    this.updateBandwidth();
    
    // Update reconnection count
    this.metrics.reconnections = this.reconnectionCount;
    
    // Check for lost messages (messages in queue > 30 seconds)
    const now = Date.now();
    const lostMessages = this.messageQueue.filter(m => now - m.sentAt > 30000).length;
    this.metrics.lostMessages += lostMessages;
    
    // Remove lost messages from queue
    this.messageQueue = this.messageQueue.filter(m => now - m.sentAt <= 30000);
    
    // Send metrics to UI performance monitor
    uiPerformanceMonitor.trackRealTimeUpdate({
      websocketLatency: this.metrics.latency,
      messageQueue: this.metrics.messageQueue,
      throughput: this.metrics.throughput,
      reconnectionCount: this.metrics.reconnections,
      lostUpdates: this.metrics.lostMessages
    });
  }

  // Performance analysis
  getPerformanceAnalysis() {
    const analysis = {
      status: 'healthy' as 'healthy' | 'warning' | 'critical',
      issues: [] as string[],
      recommendations: [] as string[],
      metrics: { ...this.metrics }
    };
    
    // Analyze latency
    if (this.metrics.latency > 200) {
      analysis.status = 'warning';
      analysis.issues.push(`High latency: ${this.metrics.latency.toFixed(1)}ms`);
      analysis.recommendations.push('Check network conditions or server performance');
    }
    
    if (this.metrics.latency > 500) {
      analysis.status = 'critical';
      analysis.recommendations.push('Consider message batching or compression');
    }
    
    // Analyze message queue
    if (this.metrics.messageQueue > 50) {
      analysis.status = analysis.status === 'critical' ? 'critical' : 'warning';
      analysis.issues.push(`Large message queue: ${this.metrics.messageQueue} messages`);
      analysis.recommendations.push('Implement message throttling or prioritization');
    }
    
    // Analyze connection stability
    if (this.metrics.connectionStability < 0.8) {
      analysis.status = 'warning';
      analysis.issues.push(`Unstable connection: ${(this.metrics.connectionStability * 100).toFixed(1)}% stability`);
      analysis.recommendations.push('Implement exponential backoff for reconnection');
    }
    
    // Analyze lost messages
    if (this.metrics.lostMessages > 0) {
      analysis.status = 'warning';
      analysis.issues.push(`${this.metrics.lostMessages} messages lost`);
      analysis.recommendations.push('Implement message acknowledgment and retry logic');
    }
    
    return analysis;
  }

  // Get real-time dashboard data
  getDashboardData() {
    return {
      metrics: { ...this.metrics },
      analysis: this.getPerformanceAnalysis(),
      latencyHistory: [...this.recentLatencies],
      messageQueueHistory: this.messageQueue.map(m => ({
        age: Date.now() - m.sentAt,
        type: m.data
      })),
      timestamp: Date.now()
    };
  }

  // Export monitoring data
  exportData() {
    return {
      metrics: this.metrics,
      messageTimings: Object.fromEntries(this.messageTimings),
      latencyHistory: this.recentLatencies,
      messageQueue: this.messageQueue,
      analysis: this.getPerformanceAnalysis(),
      timestamp: Date.now()
    };
  }

  // Clear monitoring data
  clear() {
    this.messageTimings.clear();
    this.recentLatencies.length = 0;
    this.messageQueue.length = 0;
    this.reconnectionCount = 0;
    this.metrics = {
      latency: 0,
      throughput: 0,
      messageQueue: 0,
      connectionStability: 1,
      reconnections: 0,
      lostMessages: 0,
      bandwidth: { incoming: 0, outgoing: 0 }
    };
  }
}

// Create singleton instance
export const webSocketMonitor = new WebSocketPerformanceMonitor();

// React hook for WebSocket performance monitoring
export function useWebSocketMonitoring(webSocket: WebSocket | null) {
  const [metrics, setMetrics] = React.useState<WebSocketMetrics | null>(null);
  const [analysis, setAnalysis] = React.useState(null);
  
  React.useEffect(() => {
    if (!webSocket) return;
    
    // Start monitoring this WebSocket
    webSocketMonitor.monitorWebSocket(webSocket);
    
    // Update metrics every second
    const interval = setInterval(() => {
      const dashboardData = webSocketMonitor.getDashboardData();
      setMetrics(dashboardData.metrics);
      setAnalysis(dashboardData.analysis);
    }, 1000);
    
    return () => {
      clearInterval(interval);
    };
  }, [webSocket]);
  
  return {
    metrics,
    analysis,
    exportData: () => webSocketMonitor.exportData(),
    clear: () => webSocketMonitor.clear()
  };
}

export default WebSocketPerformanceMonitor;
