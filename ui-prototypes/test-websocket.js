#!/usr/bin/env node

/**
 * Test WebSocket connection to mock API server
 */

const WebSocket = require('ws');

const ws = new WebSocket('ws://localhost:8082');

ws.on('open', () => {
  console.log('✅ WebSocket connected');
  
  // Send a test message
  ws.send(JSON.stringify({
    type: 'test',
    message: 'Hello from test client'
  }));
});

ws.on('message', (data) => {
  const message = JSON.parse(data);
  console.log('📨 Received:', message);
  
  // If this is the initial connect message, test is successful
  if (message.event === 'connect') {
    console.log('✅ WebSocket test successful!');
    console.log('   Message:', message.payload.message);
    console.log('   Timestamp:', message.payload.timestamp);
  }
});

ws.on('error', (error) => {
  console.error('❌ WebSocket error:', error);
});

ws.on('close', () => {
  console.log('🔌 WebSocket disconnected');
  process.exit(0);
});

// Keep connection open for 10 seconds to receive updates
setTimeout(() => {
  console.log('⏰ Test complete, closing connection');
  ws.close();
}, 10000);