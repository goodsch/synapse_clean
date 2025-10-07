import { io } from 'socket.io-client';
import { useSearchStore } from '@/stores/search';
import { useContentStore } from '@/stores/content';
import { useKnowledgeGraphStore } from '@/stores/knowledgeGraph';
import { useToast } from 'vue-toastification';

/**
 * WebSocket Service for Real-Time Updates
 * Manages socket.io connection with auto-reconnection and event handling
 */
class WebSocketService {
  constructor() {
    this.socket = null;
    this.isConnected = false;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 10;
    this.reconnectDelay = 1000; // Start with 1 second
    this.maxReconnectDelay = 30000; // Max 30 seconds
    this.eventHandlers = new Map();
    this.baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
    this.toast = useToast();
  }

  /**
   * Initialize and connect to WebSocket server
   */
  connect() {
    if (this.socket?.connected) {
      console.log('[WebSocket] Already connected');
      return;
    }

    console.log('[WebSocket] Connecting to:', this.baseUrl);

    this.socket = io(this.baseUrl, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: this.reconnectDelay,
      reconnectionDelayMax: this.maxReconnectDelay,
      reconnectionAttempts: this.maxReconnectAttempts,
      timeout: 10000,
    });

    this._setupConnectionHandlers();
    this._setupEventHandlers();
  }

  /**
   * Setup connection lifecycle handlers
   */
  _setupConnectionHandlers() {
    this.socket.on('connect', () => {
      this.isConnected = true;
      this.reconnectAttempts = 0;
      this.reconnectDelay = 1000;
      console.log('[WebSocket] Connected successfully');

      this.toast.success('Real-time updates enabled', {
        timeout: 2000,
      });
    });

    this.socket.on('disconnect', (reason) => {
      this.isConnected = false;
      console.log('[WebSocket] Disconnected:', reason);

      if (reason === 'io server disconnect') {
        // Server initiated disconnect, reconnect manually
        this.socket.connect();
      }
    });

    this.socket.on('connect_error', (error) => {
      console.error('[WebSocket] Connection error:', error);
      this._handleReconnection();
    });

    this.socket.on('reconnect', (attemptNumber) => {
      console.log('[WebSocket] Reconnected after', attemptNumber, 'attempts');
      this.reconnectAttempts = 0;

      this.toast.success('Connection restored', {
        timeout: 2000,
      });
    });

    this.socket.on('reconnect_attempt', (attemptNumber) => {
      console.log('[WebSocket] Reconnection attempt:', attemptNumber);
    });

    this.socket.on('reconnect_failed', () => {
      console.error('[WebSocket] Reconnection failed after max attempts');

      this.toast.error('Unable to connect to server. Please refresh the page.', {
        timeout: false, // Don't auto-close
      });
    });
  }

  /**
   * Handle reconnection with exponential backoff
   */
  _handleReconnection() {
    this.reconnectAttempts++;

    if (this.reconnectAttempts <= this.maxReconnectAttempts) {
      this.reconnectDelay = Math.min(
        this.reconnectDelay * 1.5, // Exponential backoff
        this.maxReconnectDelay
      );

      console.log(
        `[WebSocket] Reconnecting in ${this.reconnectDelay}ms (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})`
      );
    }
  }

  /**
   * Setup application event handlers
   */
  _setupEventHandlers() {
    // Document events
    this.socket.on('document:added', this._handleDocumentAdded.bind(this));
    this.socket.on('document:deleted', this._handleDocumentDeleted.bind(this));
    this.socket.on('document:updated', this._handleDocumentUpdated.bind(this));

    // Search events
    this.socket.on('search:result', this._handleSearchResult.bind(this));
    this.socket.on('search:complete', this._handleSearchComplete.bind(this));

    // Knowledge graph events
    this.socket.on('graph:updated', this._handleGraphUpdated.bind(this));
    this.socket.on('graph:node:added', this._handleGraphNodeAdded.bind(this));
    this.socket.on('graph:edge:added', this._handleGraphEdgeAdded.bind(this));

    // Statistics events
    this.socket.on('stats:updated', this._handleStatsUpdated.bind(this));
  }

  /**
   * Handle document added event
   */
  _handleDocumentAdded(data) {
    console.log('[WebSocket] Document added:', data);

    const contentStore = useContentStore();
    contentStore.addDocument(data.document);

    this.toast.success(`"${data.document.title}" has been added`, {
      timeout: 3000,
    });

    // Trigger custom event handlers
    this._triggerEventHandlers('document:added', data);
  }

  /**
   * Handle document deleted event
   */
  _handleDocumentDeleted(data) {
    console.log('[WebSocket] Document deleted:', data);

    const contentStore = useContentStore();
    contentStore.removeDocument(data.documentId);

    this.toast.info('A document has been deleted', {
      timeout: 3000,
    });

    // Trigger custom event handlers
    this._triggerEventHandlers('document:deleted', data);
  }

  /**
   * Handle document updated event
   */
  _handleDocumentUpdated(data) {
    console.log('[WebSocket] Document updated:', data);

    const contentStore = useContentStore();
    contentStore.updateDocument(data.document);

    // Trigger custom event handlers
    this._triggerEventHandlers('document:updated', data);
  }

  /**
   * Handle search result streaming
   */
  _handleSearchResult(data) {
    console.log('[WebSocket] Search result:', data);

    const searchStore = useSearchStore();
    searchStore.addStreamingResult(data);

    // Trigger custom event handlers
    this._triggerEventHandlers('search:result', data);
  }

  /**
   * Handle search completion
   */
  _handleSearchComplete(data) {
    console.log('[WebSocket] Search complete:', data);

    const searchStore = useSearchStore();
    searchStore.markSearchComplete(data);

    // Trigger custom event handlers
    this._triggerEventHandlers('search:complete', data);
  }

  /**
   * Handle knowledge graph update
   */
  _handleGraphUpdated(data) {
    console.log('[WebSocket] Graph updated:', data);

    const graphStore = useKnowledgeGraphStore();
    graphStore.refreshGraph();

    // Trigger custom event handlers
    this._triggerEventHandlers('graph:updated', data);
  }

  /**
   * Handle graph node addition
   */
  _handleGraphNodeAdded(data) {
    console.log('[WebSocket] Graph node added:', data);

    const graphStore = useKnowledgeGraphStore();
    graphStore.addNode(data.node);

    // Trigger custom event handlers
    this._triggerEventHandlers('graph:node:added', data);
  }

  /**
   * Handle graph edge addition
   */
  _handleGraphEdgeAdded(data) {
    console.log('[WebSocket] Graph edge added:', data);

    const graphStore = useKnowledgeGraphStore();
    graphStore.addEdge(data.edge);

    // Trigger custom event handlers
    this._triggerEventHandlers('graph:edge:added', data);
  }

  /**
   * Handle statistics update
   */
  _handleStatsUpdated(data) {
    console.log('[WebSocket] Stats updated:', data);

    const contentStore = useContentStore();
    contentStore.updateStatistics(data.stats);

    // Trigger custom event handlers
    this._triggerEventHandlers('stats:updated', data);
  }

  /**
   * Trigger custom event handlers
   */
  _triggerEventHandlers(event, data) {
    const handlers = this.eventHandlers.get(event) || [];
    handlers.forEach(handler => {
      try {
        handler(data);
      } catch (error) {
        console.error(`[WebSocket] Error in event handler for ${event}:`, error);
      }
    });
  }

  /**
   * Register custom event handler
   */
  on(event, handler) {
    if (typeof handler !== 'function') {
      throw new Error('Event handler must be a function');
    }

    if (!this.eventHandlers.has(event)) {
      this.eventHandlers.set(event, []);
    }

    this.eventHandlers.get(event).push(handler);

    // Return unsubscribe function
    return () => this.off(event, handler);
  }

  /**
   * Unregister event handler
   */
  off(event, handler) {
    if (!this.eventHandlers.has(event)) {
      return;
    }

    const handlers = this.eventHandlers.get(event);
    const index = handlers.indexOf(handler);

    if (index > -1) {
      handlers.splice(index, 1);
    }

    if (handlers.length === 0) {
      this.eventHandlers.delete(event);
    }
  }

  /**
   * Emit event to server
   */
  emit(event, data) {
    if (!this.isConnected) {
      console.warn('[WebSocket] Cannot emit event, not connected:', event);
      return;
    }

    this.socket.emit(event, data);
  }

  /**
   * Disconnect from WebSocket server
   */
  disconnect() {
    if (this.socket) {
      console.log('[WebSocket] Disconnecting...');
      this.socket.disconnect();
      this.socket = null;
      this.isConnected = false;
    }
  }

  /**
   * Get connection status
   */
  getConnectionStatus() {
    return {
      isConnected: this.isConnected,
      reconnectAttempts: this.reconnectAttempts,
      socketId: this.socket?.id,
    };
  }
}

// Create singleton instance
const websocketService = new WebSocketService();

export default websocketService;
