/**
 * useWebSocket.js - WebSocket hook for real-time updates
 * Manages WebSocket connections and message handling
 */

import { useState, useEffect, useRef, useCallback } from 'react';

const DEFAULT_CONFIG = {
  reconnectInterval: 3000,
  maxReconnectAttempts: 5,
  heartbeatInterval: 30000,
  messageBufferSize: 1000
};

export const useWebSocket = ({
  url = null,
  topics = [],
  enabled = true,
  onMessage = null,
  onConnect = null,
  onDisconnect = null,
  onError = null,
  maxMessages = 100,
  autoReconnect = true,
  config = {}
} = {}) => {
  const [connectionStatus, setConnectionStatus] = useState('disconnected');
  const [messages, setMessages] = useState([]);
  const [lastMessage, setLastMessage] = useState(null);
  const [error, setError] = useState(null);
  
  const wsRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);
  const heartbeatIntervalRef = useRef(null);
  const reconnectAttemptsRef = useRef(0);
  const configRef = useRef({ ...DEFAULT_CONFIG, ...config });
  
  // Auto-detect WebSocket URL if not provided
  const getWebSocketUrl = useCallback(() => {
    if (url) return url;
    
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    return `${protocol}//${host}/ws`;
  }, [url]);
  
  // Send message through WebSocket
  const sendMessage = useCallback((message) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      const messageData = typeof message === 'string' 
        ? message 
        : JSON.stringify(message);
      
      wsRef.current.send(messageData);
      return true;
    }
    return false;
  }, []);
  
  // Subscribe to topics
  const subscribe = useCallback((topicList) => {
    if (!Array.isArray(topicList)) topicList = [topicList];
    
    const subscribeMessage = {
      type: 'subscribe',
      topics: topicList,
      timestamp: new Date().toISOString()
    };
    
    return sendMessage(subscribeMessage);
  }, [sendMessage]);
  
  // Unsubscribe from topics
  const unsubscribe = useCallback((topicList) => {
    if (!Array.isArray(topicList)) topicList = [topicList];
    
    const unsubscribeMessage = {
      type: 'unsubscribe',
      topics: topicList,
      timestamp: new Date().toISOString()
    };
    
    return sendMessage(unsubscribeMessage);
  }, [sendMessage]);
  
  // Start heartbeat
  const startHeartbeat = useCallback(() => {
    if (heartbeatIntervalRef.current) {
      clearInterval(heartbeatIntervalRef.current);
    }
    
    heartbeatIntervalRef.current = setInterval(() => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        sendMessage({ type: 'ping', timestamp: Date.now() });
      }
    }, configRef.current.heartbeatInterval);
  }, [sendMessage]);
  
  // Stop heartbeat
  const stopHeartbeat = useCallback(() => {
    if (heartbeatIntervalRef.current) {
      clearInterval(heartbeatIntervalRef.current);
      heartbeatIntervalRef.current = null;
    }
  }, []);
  
  // Connect to WebSocket
  const connect = useCallback(() => {
    if (!enabled) return;
    
    try {
      const wsUrl = getWebSocketUrl();
      console.log('Connecting to WebSocket:', wsUrl);
      
      setConnectionStatus('connecting');
      setError(null);
      
      wsRef.current = new WebSocket(wsUrl);
      
      wsRef.current.onopen = () => {
        console.log('WebSocket connected');
        setConnectionStatus('connected');
        reconnectAttemptsRef.current = 0;
        
        // Subscribe to initial topics
        if (topics.length > 0) {
          setTimeout(() => subscribe(topics), 100);
        }
        
        // Start heartbeat
        startHeartbeat();
        
        onConnect?.();
      };
      
      wsRef.current.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          
          // Handle different message types
          if (data.type === 'pong') {
            // Heartbeat response, no action needed
            return;
          }
          
          const message = {
            ...data,
            timestamp: data.timestamp || new Date().toISOString(),
            received_at: new Date().toISOString()
          };
          
          // Update messages array
          setMessages(prev => {
            const newMessages = [...prev, message];
            return newMessages.slice(-maxMessages); // Keep only recent messages
          });
          
          // Update last message
          setLastMessage(message);
          
          // Call custom message handler
          onMessage?.(message);
          
        } catch (err) {
          console.error('Failed to parse WebSocket message:', err, event.data);
        }
      };
      
      wsRef.current.onclose = (event) => {
        console.log('WebSocket disconnected:', event.code, event.reason);
        setConnectionStatus('disconnected');
        
        stopHeartbeat();
        
        // Attempt reconnection if enabled and not a normal closure
        if (autoReconnect && event.code !== 1000 && reconnectAttemptsRef.current < configRef.current.maxReconnectAttempts) {
          reconnectAttemptsRef.current += 1;
          setConnectionStatus('reconnecting');
          
          reconnectTimeoutRef.current = setTimeout(() => {
            connect();
          }, configRef.current.reconnectInterval);
        }
        
        onDisconnect?.(event);
      };
      
      wsRef.current.onerror = (err) => {
        console.error('WebSocket error:', err);
        const errorMessage = 'WebSocket connection error';
        setError(errorMessage);
        onError?.(err);
      };
      
    } catch (err) {
      console.error('Failed to create WebSocket connection:', err);
      setError(err.message);
      setConnectionStatus('error');
    }
  }, [enabled, getWebSocketUrl, topics, maxMessages, autoReconnect, subscribe, startHeartbeat, stopHeartbeat, onConnect, onMessage, onDisconnect, onError]);
  
  // Disconnect from WebSocket
  const disconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
    
    stopHeartbeat();
    
    if (wsRef.current) {
      wsRef.current.close(1000, 'Manual disconnect');
      wsRef.current = null;
    }
    
    setConnectionStatus('disconnected');
    reconnectAttemptsRef.current = 0;
  }, [stopHeartbeat]);
  
  // Reconnect
  const reconnect = useCallback(() => {
    disconnect();
    setTimeout(connect, 100);
  }, [disconnect, connect]);
  
  // Clear messages
  const clearMessages = useCallback(() => {
    setMessages([]);
    setLastMessage(null);
  }, []);
  
  // Initial connection
  useEffect(() => {
    if (enabled) {
      connect();
    }
    
    return () => {
      disconnect();
    };
  }, [enabled, connect, disconnect]);
  
  // Handle topic changes
  useEffect(() => {
    if (connectionStatus === 'connected' && topics.length > 0) {
      subscribe(topics);
    }
  }, [topics, connectionStatus, subscribe]);
  
  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      stopHeartbeat();
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [stopHeartbeat]);
  
  return {
    // Connection state
    connectionStatus,
    isConnected: connectionStatus === 'connected',
    isConnecting: connectionStatus === 'connecting',
    isReconnecting: connectionStatus === 'reconnecting',
    
    // Messages
    messages,
    lastMessage,
    messageCount: messages.length,
    
    // Error state
    error,
    
    // Actions
    connect,
    disconnect,
    reconnect,
    sendMessage,
    subscribe,
    unsubscribe,
    clearMessages,
    
    // Utils
    reconnectAttempts: reconnectAttemptsRef.current,
    maxReconnectAttempts: configRef.current.maxReconnectAttempts
  };
};